// Audit-only sampling of committed world state; no movement or commerce authority.
import {MATERIAL_ITEMS,ITEMS} from "../../src/game/economy.ts";
import {equipmentEffects} from "../../src/game/gearCatalog.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "../../src/game/dungeonPacing.ts";
const materials=new Set(MATERIAL_ITEMS.map(item=>item.id));
const same=(a,b)=>a.x===b.x&&a.z===b.z;
const sum=xs=>xs.reduce((n,x)=>n+x,0);
// Distinguish completed arena outcomes from physical return and later exposure.
// This is read-only and works unchanged on the pre-fix baseline.
export function createRetreatTelemetry(){
  const counts={fights:0,requests:0,arenaEscapes:0,heroDeathsAfterRequest:0,
    survivorEscapes:0,physicalSeparation:0,withoutSeparation:0,
    nextContact:0,samePackNextContact:0,samePackWithin100Ticks:0,samePackWithin600Ticks:0,
    shopBeforeNextContact:0,deathBeforeNextContact:0,
    partialKills:0,woundedEnemiesOnNonWin:0,damageToSurvivingEnemies:0,
    continuityChecks:0,continuityMismatches:0};
  const outcomes={},byParty={},seenFights=new Set(),seenParticipants=new Set(),pending=new Map(),priorPack=new Map();
  const inc=(o,k,n=1)=>o[k]=(o[k]??0)+n;
  const packKey=(floor,id,cycle)=>JSON.stringify([floor,id,cycle??0]);
  function observe(e){
    if(e.type==="shop-arrival"&&e.worldTick!==undefined&&e.id.endsWith(":shop-arrival:"+e.worldTick)){
      const p=pending.get(e.adventurerId);
      if(p&&e.worldTick>=p.tick){counts.shopBeforeNextContact++;pending.delete(e.adventurerId);}
    }
    const replay=e.dungeonReplay;
    if(e.type!=="dungeon-live"||!replay||replay.floor>=10||e.worldTick===undefined)return;
    for(const site of replay.encounters??[]){
      const fight=site.combat,pack=packKey(replay.floor,site.featureId,site.siteCycle);
      const key=JSON.stringify([e.day,e.worldTick,pack]);
      const heroes=fight.actors.filter(a=>a.team==="heroes"),monsters=fight.actors.filter(a=>a.team==="monsters");
      const last=fight.frames.at(-1),firstRequest=fight.cues.find(c=>c.kind==="retreat-start");
      if(!last||!heroes.length||!monsters.length)throw Error("Incomplete retreat observation "+key);
      if(!seenFights.has(key)){
        seenFights.add(key);counts.fights++;
        const row=byParty[heroes.length]??={fights:0,requests:0,arenaEscapes:0};
        row.fights++;
        if(firstRequest){counts.requests++;row.requests++;inc(outcomes,fight.outcome);
          counts.heroDeathsAfterRequest+=fight.cues.filter(c=>c.kind==="death"&&c.t>=firstRequest.t&&heroes.some(h=>h.id===c.actorId)).length;
        }
        if(fight.outcome==="retreat"){counts.arenaEscapes++;row.arenaEscapes++;}
        const old=priorPack.get(pack);
        if(old){
          counts.continuityChecks++;
          if(old.size!==monsters.length||monsters.some(a=>!old.has(a.id)||Math.abs(old.get(a.id)-a.hp)>.011))
            counts.continuityMismatches++;
        }
        if(fight.outcome==="heroes")priorPack.delete(pack);
        else {
          const surviving=new Map();
          for(const a of monsters){
            const final=last.actors.find(x=>x.id===a.id);
            if(!final)throw Error("Missing enemy final frame "+a.id);
            if(final.hp<=0)counts.partialKills++;
            else {surviving.set(a.id,final.hp);
              if(final.hp<a.hp){counts.woundedEnemiesOnNonWin++;counts.damageToSurvivingEnemies+=a.hp-final.hp;}
            }
          }
          if(surviving.size)priorPack.set(pack,surviving);else priorPack.delete(pack);
        }
      }
      const participant=JSON.stringify([key,e.adventurerId]);
      if(seenParticipants.has(participant))continue;
      seenParticipants.add(participant);
      if(fight.outcome==="retreat"&&heroes.some(h=>h.id===e.adventurerId)&&last.actors.some(a=>a.id===e.adventurerId&&a.hp>0)){
        counts.survivorEscapes++;
        const tail=replay.steps.at(-1);
        if(tail?.action==="walk"&&Math.abs(tail.x-site.x)+Math.abs(tail.z-site.z)===1)counts.physicalSeparation++;
        else counts.withoutSeparation++;
        pending.set(e.adventurerId,{tick:e.worldTick,pack});
      }
    }
  }
  function sample(state){
    for(const fight of state.liveDungeon.combats){
      if(!fight.encounter||fight.startedTick===undefined)continue;
      const key=packKey(fight.encounter.floor,fight.encounter.featureId,fight.encounter.siteCycle);
      for(const id of fight.heroIds){
        const p=pending.get(id);if(!p||fight.startedTick<=p.tick)continue;
        counts.nextContact++;
        if(key===p.pack){counts.samePackNextContact++;const dt=fight.startedTick-p.tick;
          if(dt<=100)counts.samePackWithin100Ticks++;if(dt<=600)counts.samePackWithin600Ticks++;
        }
        pending.delete(id);
      }
    }
    for(const h of state.adventurers)if(h.status==="dead"&&pending.delete(h.id))counts.deathBeforeNextContact++;
  }
  function report(){
    return {...counts,outcomesAfterRequest:outcomes,byParty,pendingFollowUps:pending.size,
      interpretation:"Completed ordinary fights deduplicated by settlement/site; cue-based requests and deaths. Physical separation and first subsequent contact/shop/death are per surviving hero escape; active fights observed at 50-tick boundaries. Continuity compares recorded survivor IDs and rounded HP at next completed encounter of the same generation (0.011 tolerance); no inference about unseen movement or censored follow-ups."};
  }
  return {observe,sample,report};
}

export function createProgressionLoopTelemetry(){
  const retreat=createRetreatTelemetry();
  let lastTick=null,previous=new Map(),eventCursor=null;
  const counts={samples:0,eligibleIntervals:0,stationaryIntervals:0,
    adjacentMoves:0,nonAdjacentChanges:0,newVisitedIntervals:0,reversals:0,
    repeatedReversals:0,returningReversals:0,portalArrivals:0,
    arrivalsWithFinds:0,arrivalsWithMaterials:0,carriedFindUnits:0,carriedMaterialUnits:0};
  const arrivalItems={},examples=[],individuals=new Map(),priorIndividuals=new Map();
  const starterWeaponPrice=ITEMS.find(i=>i.id==="iron-sword").salePrice;
  function observeIndividuals(state,tick){
    const members=new Set((state.dungeonParties??[]).flatMap(p=>p.memberIds));
    for(const hero of state.adventurers){
      const armed=!!equipmentEffects(hero.role,hero.equipment).weapon;
      const novice=hero.status==="exploring"&&hero.floor===1&&!armed&&hero.level===1;
      const current={tick,xp:hero.xp,novice,party:members.has(hero.id),gold:hero.gold};
      let row=individuals.get(hero.id);
      if(!row){
        row={heroId:hero.id,role:hero.role,traits:{...hero.traits},firstObservedTick:tick,
          firstArmedTick:null,firstArmorTick:null,firstXpTick:null,lastObservedTick:tick,
          noviceIntervals:0,novicePartyIntervals:0,noviceUnaffordableIntervals:0,
          noviceNoXpIntervals:0,longestNoviceNoXpTicks:0,currentNoviceNoXpTicks:0,
          portalArrivals:0,final:null};
        individuals.set(hero.id,row);
      }
      if(armed&&row.firstArmedTick===null)row.firstArmedTick=tick;
      if(hero.equipment.armor&&row.firstArmorTick===null)row.firstArmorTick=tick;
      if(hero.xp>0&&row.firstXpTick===null)row.firstXpTick=tick;
      const old=priorIndividuals.get(hero.id);
      if(old&&tick-old.tick===DUNGEON_STEP_INTERVAL_TICKS&&old.novice&&novice){
        row.noviceIntervals++;
        if(old.party&&current.party)row.novicePartyIntervals++;
        if(old.gold<starterWeaponPrice&&current.gold<starterWeaponPrice)
          row.noviceUnaffordableIntervals++;
        if(old.xp===current.xp){
          row.noviceNoXpIntervals++;
          row.currentNoviceNoXpTicks+=tick-old.tick;
          row.longestNoviceNoXpTicks=Math.max(row.longestNoviceNoXpTicks,row.currentNoviceNoXpTicks);
        }else row.currentNoviceNoXpTicks=0;
      }else row.currentNoviceNoXpTicks=0;
      row.lastObservedTick=tick;
      row.final={status:hero.status,floor:hero.floor,level:hero.level,xp:hero.xp,
        gold:hero.gold,health:hero.health,weapon:hero.equipment.weapon,armor:hero.equipment.armor};
      priorIndividuals.set(hero.id,current);
    }
  }
  function sample(state){
    const tick=state.worldClock.tick;
    if(lastTick!==null&&tick<lastTick)throw Error("Progression audit clock reversed");
    const heroes=new Map(state.adventurers.map(h=>[h.id,h]));
    // Initial customers are not returning expeditions. Consume only actual
    // clock-owned portal arrivals recorded since the previous observation.
    if(eventCursor===null)eventCursor=state.events.length;
    if(state.events.length<eventCursor)throw Error("Event ledger shrank during short audit");
    for(let i=eventCursor;i<state.events.length;i++){
      const e=state.events[i];
      retreat.observe(e);
      if(e.type!=="shop-arrival"||e.worldTick===undefined||
        !e.id.endsWith(":shop-arrival:"+e.worldTick))continue;
      const hero=heroes.get(e.adventurerId);
      if(!hero||hero.status!=="at-shop")throw Error("Portal arrival not sampled before scripted service: "+e.id);
      const finds=Object.entries(hero.inventory.finds??{}).filter(([,n])=>n>0);
      const all=sum(finds.map(([,n])=>n)),bulk=sum(finds.filter(([id])=>materials.has(id)).map(([,n])=>n));
      counts.portalArrivals++;
      const individual=individuals.get(hero.id);
      if(individual)individual.portalArrivals++;
      counts.arrivalsWithFinds+=Number(all>0);
      counts.arrivalsWithMaterials+=Number(bulk>0);
      counts.carriedFindUnits+=all;counts.carriedMaterialUnits+=bulk;
      for(const [id,n] of finds)arrivalItems[id]=(arrivalItems[id]??0)+n;
    }
    eventCursor=state.events.length;
    retreat.sample(state);
    if(tick===lastTick)return;
    observeIndividuals(state,tick);
    const combatants=new Set(state.liveDungeon.combats.flatMap(f=>f.heroIds));
    for(const id of state.liveDungeon.partyBossCombat?.heroIds??[])combatants.add(id);
    const returning=new Set(state.liveDungeon.returns.map(j=>j.heroId));
    const searching=new Set(state.fallenHeroes.flatMap(body=>body.search?[body.search.heroId]:[]));
    const current=new Map();
    for(const {floor,world} of state.dungeonWorlds){
      for(const point of world.heroes){
        const hero=heroes.get(point.heroId);
        if(hero?.status!=="exploring"||hero.floor!==floor||
          combatants.has(hero.id)||searching.has(hero.id))continue;
        const now={floor,x:point.x,z:point.z,visited:point.visited.length,
          returning:returning.has(hero.id),from:null,run:0};
        const old=previous.get(hero.id);
        if(old&&old.floor===floor&&tick-lastTick===DUNGEON_STEP_INTERVAL_TICKS){
          counts.eligibleIntervals++;
          if(now.visited>old.visited)counts.newVisitedIntervals++;
          const distance=Math.abs(now.x-old.x)+Math.abs(now.z-old.z);
          if(distance===0)counts.stationaryIntervals++;
          else if(distance===1){
            counts.adjacentMoves++;
            now.from={x:old.x,z:old.z};
            if(old.from&&same(now,old.from)){
              counts.reversals++;
              counts.returningReversals+=Number(now.returning||old.returning);
              now.run=old.run+1;
              if(now.run>=2){
                counts.repeatedReversals++;
                if(examples.length<12)examples.push({tick,floor,heroId:hero.id,
                  from:now.from,to:{x:now.x,z:now.z},run:now.run,returning:now.returning});
              }
            }
          }else counts.nonAdjacentChanges++;
        }
        current.set(hero.id,now);
      }
    }
    previous=current;lastTick=tick;counts.samples++;
  }
  function report(){return {...counts,retreat:retreat.report(),arrivalItems,examples,individuals:[...individuals.values()].map(({currentNoviceNoXpTicks,...row})=>row),
    individualInterpretation:"Consecutive 50-tick endpoint samples. Novice means living exploring level 1, Floor 1, no valid class weapon; party and unaffordable intervals require both endpoints. No-XP spans can include combat and legitimate travel and do not establish causality. First observed milestones are upper bounds, null means not observed. Portal arrivals exclude initial customers.",
    interpretation:"Per-hero sampled 50-tick intervals, not a reconstruction of tactical causes. Excludes combatants and remains searchers at sample boundaries. A reversal can be legitimate; repeated reversals are consecutive A-B-A-B edges. Carried finds can recur on multiple visits and are NOT newly produced loot. Actual buyback receipts measure sold units separately."};}
  return {sample,report};
}
