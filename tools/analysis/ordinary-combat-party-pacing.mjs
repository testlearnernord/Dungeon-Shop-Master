// Controlled ordinary-combat experiments. Run the exact production 60 Hz
// motor without saving a campaign or modifying any runtime combat profile.
// Every variant within a case uses identical actors, geometry and IDs.
import {pathToFileURL} from "node:url";
import {createGameState} from "../../src/game/gameState.ts";
import {generateAdventurer} from "../../src/game/adventurers.ts";
import {generateExpeditionLayout,dungeonNeighbors} from "../../src/game/dungeonLayout.ts";
import {prepareSpatialDungeonCombat} from "../../src/game/spatialDungeonExploration.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {createGroupCombat,stepGroupCombat} from "../../src/game/groupCombat.ts";
import {COMBAT_STEP_SECONDS} from "../../src/game/combatEncounter.ts";

export const compositions=[
  ["tank"],["DPS"],["healer"],["tank","DPS"],["tank","healer"],
  ["DPS","healer"],["tank","DPS","healer"],
];
export const profiles=[
  {name:"underprepared",tier:0,levelOffset:-2,hpRatio:.75,supplies:0},
  {name:"ordinary",tier:1,levelOffset:0,hpRatio:1,supplies:0},
  {name:"ordinary-injured",tier:1,levelOffset:0,hpRatio:.65,supplies:2},
  {name:"prepared",tier:2,levelOffset:2,hpRatio:1,supplies:2},
];
export const variants=[
  {name:"baseline",hp:1,damage:1},
  {name:"hp150",hp:1.5,damage:1},
  {name:"hp150-dmg85",hp:1.5,damage:.85},
  {name:"hp185-dmg80",hp:1.85,damage:.8},
];
const weapons={tank:["Iron Sword","Forged Sword & Shield"],
  DPS:["Spear","Forged Spear"],healer:["Staff","Forged Staff"]};
function roleSources(seed){
  const initial=createGameState(seed);
  const sources=new Map(initial.adventurers.map(h=>[h.role,h]));
  let rng=initial.rngState,serial=initial.nextAdventurerId;
  // Some random starting rosters lack a class. Use the actual generator,
  // not a tank's base attributes mislabeled as a healer.
  for(let i=0;sources.size<3&&i<100;i++){
    const generated=generateAdventurer(serial++,rng);
    rng=generated.rngState;
    if(!sources.has(generated.adventurer.role))
      sources.set(generated.adventurer.role,generated.adventurer);
  }
  if(sources.size!==3)throw Error("Could not generate all three real class profiles");
  return sources;
}
function makeParty(sources,floor,roles,profile){
  const level=Math.max(1,floor+profile.levelOffset);
  return roles.map(role=>{
    const base=sources.get(role),tier=profile.tier;
    const hero={...base,floor,status:"exploring",level,xp:(level-1)*100,
      equipment:{weapon:tier?weapons[role][tier-1]:null,
        armor:tier===2?"Ghoul Leather Vest":tier===1?"Leather Vest":null},
      inventory:{...base.inventory,bread:0,healing:profile.supplies}};
    return {...hero,health:Math.max(1,Math.floor(heroProgression(hero).maxHealth*profile.hpRatio))};
  });
}
export function collectCases(seed,floor,selectedCompositions=compositions,selectedProfiles=profiles){
  const layout=generateExpeditionLayout(seed,floor),sources=roleSources(seed),cases=[];
  for(const roles of selectedCompositions){
    const sample=makeParty(sources,floor,roles,profiles[1]);
    const sites=new Map();
    for(const site of layout.features.filter(f=>f.kind==="monster")){
      for(const approach of dungeonNeighbors(layout,site)){
        let prepared;
        try{prepared=prepareSpatialDungeonCombat(sample,site,seed,layout,approach,0,true);}
        catch(error){
          if(error instanceof RangeError&&error.message==="Insufficient physical entry positions for this party")continue;
          throw error;
        }
        const count=prepared.options.actors.filter(a=>a.team==="monsters").length;
        if(!sites.has(count))sites.set(count,{site,approach});
      }
    }
    if(!sites.size)throw Error("No valid real encounters for "+seed+"/"+floor+"/"+roles.join("+"));
    for(const [pack,{site,approach}] of [...sites].sort((a,b)=>a[0]-b[0])){
      for(const profile of selectedProfiles){
        const party=makeParty(sources,floor,roles,profile);
        const {options,elite}=prepareSpatialDungeonCombat(party,site,seed,layout,approach,0,true);
        const actual=options.actors.filter(a=>a.team==="monsters").length;
        if(actual!==pack||elite)throw Error("Unexpected pack or elite in ordinary matrix");
        cases.push({key:[seed,floor,roles.join("+"),profile.name,pack,site.id,approach.x,approach.z].join("|"),
          seed,floor,composition:roles.join("+"),profile:profile.name,level:party[0].level,
          tier:profile.tier,hpRatio:profile.hpRatio,supplies:profile.supplies,pack,
          site:site.id,approach,options});
      }
    }
  }
  return cases;
}
export function variantOptions(options,variant){
  return {...options,actors:options.actors.map(actor=>{
    if(actor.team!=="monsters")return {...actor};
    const hp=Math.max(1,Math.round(actor.hp*variant.hp));
    return {...actor,hp,maxHp:Math.max(hp,Math.round(actor.maxHp*variant.hp)),
      damage:Math.max(1,Math.round(actor.damage*variant.damage))};
  })};
}
const round=n=>Math.round(n*1000)/1000;
export function observeFight(scenario,variant,horizonSeconds=90){
  const options=variantOptions(scenario.options,variant);
  const state=createGroupCombat(options);
  const heroIds=new Set(options.actors.filter(a=>a.team==="heroes").map(a=>a.id));
  const stats={heroAttacks:0,monsterAttacks:0,heroHits:0,monsterHits:0,
    damageDealt:0,damageTaken:0,healingReceived:0,heroParries:0,heroDodges:0,
    stalemates:0,retreatStarts:0};
  let lastProgress=0,longestGap=0,steps=0,monsterAliveFrames=0,monsterHurtFrames=0;
  // Censor long trials without turning an unresolved battle into a fake
  // draw. The observation horizon is NOT a new runtime fight limit.
  while(state.outcome==="fighting"&&steps<horizonSeconds*60){
    const cues=stepGroupCombat(state,COMBAT_STEP_SECONDS);
    steps++;
    for(const actor of state.actors)if(actor.team==="monsters"&&actor.hp>0){
      monsterAliveFrames++;
      if(actor.phase==="hurt")monsterHurtFrames++;
    }
    for(const cue of cues){
      const hero=heroIds.has(cue.actorId),targetHero=heroIds.has(cue.targetId);
      if(cue.kind==="attack"||cue.kind==="cast")stats[hero?"heroAttacks":"monsterAttacks"]++;
      if(cue.kind==="hit"){
        if(hero){stats.heroHits++;stats.damageDealt+=cue.amount??0;}
        else if(targetHero){stats.monsterHits++;stats.damageTaken+=cue.amount??0;}
      }
      if(cue.kind==="heal"&&targetHero)stats.healingReceived+=cue.amount??0;
      if(cue.kind==="parry"&&hero)stats.heroParries++;
      if(cue.kind==="dodge"&&hero)stats.heroDodges++;
      if(cue.kind==="stalemate")stats.stalemates++;
      if(cue.kind==="retreat-start")stats.retreatStarts++;
      if((cue.amount??0)>0&&["hit","heal","landing","lava"].includes(cue.kind)){
        longestGap=Math.max(longestGap,state.time-lastProgress);
        lastProgress=state.time;
      }
    }
  }
  longestGap=Math.max(longestGap,state.time-lastProgress);
  const heroes=state.actors.filter(a=>a.team==="heroes");
  const monsters=options.actors.filter(a=>a.team==="monsters");
  const {options:_options,...identity}=scenario;
  return {...identity,variant:variant.name,ghoulHp:monsters.map(a=>a.hp),
    ghoulDamage:monsters.map(a=>a.damage),seconds:round(state.time),
    outcome:state.outcome==="fighting"?"censored":state.outcome,
    heroDeaths:heroes.filter(a=>a.hp<=0).length,
    totalHeroes:heroes.length,exitHp:heroes.map(a=>({id:a.id,hp:round(a.hp)})),
    longestNoHpChangeSeconds:round(longestGap),monsterAliveFrames,monsterHurtFrames,
    monsterHurtShare:monsterAliveFrames?round(monsterHurtFrames/monsterAliveFrames):0,...stats};
}
export function summarize(rows){
  const percentile=(xs,p)=>{
    if(!xs.length)return null;
    const sorted=[...xs].sort((a,b)=>a-b);
    const at=(sorted.length-1)*p,lo=Math.floor(at),hi=Math.ceil(at);
    return round(sorted[lo]+(sorted[hi]-sorted[lo])*(at-lo));
  };
  const n=rows.length,complete=rows.filter(r=>r.outcome!=="censored");
  const durations=complete.map(r=>r.seconds);
  const avg=key=>n?round(rows.reduce((sum,r)=>sum+r[key],0)/n):null;
  const wins=complete.filter(r=>r.outcome==="heroes");
  return {cases:n,completed:complete.length,censored:n-complete.length,
    wins:wins.length,losses:complete.filter(r=>r.outcome==="monsters").length,
    retreats:complete.filter(r=>r.outcome==="retreat").length,
    draws:complete.filter(r=>r.outcome==="draw").length,
    casesWithDeath:rows.filter(r=>r.heroDeaths>0).length,
    heroDeaths:rows.reduce((n,r)=>n+r.heroDeaths,0),
    heroesExposed:rows.reduce((n,r)=>n+r.totalHeroes,0),
    p10:percentile(durations,.1),median:percentile(durations,.5),
    p90:percentile(durations,.9),winMedian:percentile(wins.map(r=>r.seconds),.5),
    meanDamageDealt:avg("damageDealt"),meanDamageTaken:avg("damageTaken"),
    meanHealing:avg("healingReceived"),meanHeroAttacks:avg("heroAttacks"),
    meanMonsterAttacks:avg("monsterAttacks"),
    meanMonsterHurtShare:avg("monsterHurtShare"),
    noMonsterAttackCases:rows.filter(r=>r.monsterAttacks===0).length,
    stalemates:rows.reduce((n,r)=>n+r.stalemates,0),
    p90NoHpChange:percentile(rows.map(r=>r.longestNoHpChangeSeconds),.9)};
}
export function runMatrix(seeds=[7351,42],floors=[1,4,8],selectedVariants=variants){
  const scenarios=seeds.flatMap(seed=>floors.flatMap(floor=>collectCases(seed,floor)));
  const rows=scenarios.flatMap(s=>selectedVariants.map(v=>observeFight(s,v)));
  const groups=new Map();
  for(const row of rows){
    for(const key of [
      [row.variant,row.floor,row.composition,row.profile,row.pack].join("|"),
      [row.variant,row.profile,row.totalHeroes===1?"solo":"party"].join("|"),
    ]){
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(row);
    }
  }
  return {contract:"Matched actual ordinary site/formation and 60Hz motor; hypothetical monster HP/damage only; 90s right-censor, no natural frequency claim.",
    scenarios:scenarios.length,rows,
    summaries:Object.fromEntries([...groups].map(([key,group])=>[key,summarize(group)]))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const seeds=process.argv[2]?[Number(process.argv[2])]:[7351,42];
  const floors=process.argv[3]?process.argv[3].split(",").map(Number):[1,4,8];
  if(seeds.some(s=>!Number.isSafeInteger(s)||s<0||s>0xffffffff)||
    floors.some(f=>!Number.isSafeInteger(f)||f<1||f>9))throw Error("Invalid seed/floor");
  const report=runMatrix(seeds,floors,process.env.DSM_PACING_PRODUCTION_ONLY==="1"?[variants[0]]:variants);
  for(const [key,value] of Object.entries(report.summaries)){
    if(key.split("|").length===3)console.error("PACING "+key+" "+JSON.stringify(value));
  }
  console.log(JSON.stringify(report));
}
