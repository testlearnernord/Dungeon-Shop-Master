// One-day, read-only diagnostic of the post-#441 seed-42 retreat loop.
// All world changes are made by existing GameStore and storefront APIs.
import {GameStore} from "../../src/game/gameStore.ts";
import {createGameState} from "../../src/game/gameState.ts";
import {forecastShoppingIntents} from "../../src/game/shopperIntents.ts";
import {generateExpeditionLayout,dungeonNeighbors} from "../../src/game/dungeonLayout.ts";
import {chooseKnownReturnStep} from "../../src/game/spatialDungeonExploration.ts";
import {writeFileSync} from "node:fs";

import {lastWorldTickOfDay} from "../../src/game/worldClock.ts";
const seed=42,heroId="adventurer-7",limit=lastWorldTickOfDay(1);
let diagnostic=[];
const store=new GameStore(createGameState(seed),entry=>{
  if(entry.heroId===heroId||entry.memberIds?.includes(heroId))
    diagnostic.push(structuredClone(entry));
});
store.enableLiveDungeon();

// Match the absent treatment's actual idealized service, not an
// unattended shop with trapped customers. No new stock or credit.
function service(){
  for(const hero of store.state.adventurers.filter(h=>h.status==="at-shop")){
    const forecast=forecastShoppingIntents(store.state).get(hero.id);
    if(!forecast)continue;
    if(forecast.reason==="unavailable"&&forecast.wantedItemId)
      store.startShopRequest(hero.id,forecast.wantedItemId,"unavailable");
    else store.walkOutWithoutPurchase(hero.id,forecast.reason);
  }
  for(const hero of store.state.adventurers.filter(h=>h.status==="departing"))
    store.completePhysicalShopExit(hero.id,13);
}
function snapshot(){
  const s=store.state,h=s.adventurers.find(h=>h.id===heroId);
  const world=s.dungeonWorlds.find(w=>w.floor===h?.floor)?.world;
  const p=world?.heroes.find(p=>p.heroId===heroId);
  const layout=typeof h?.floor==="number"&&h.floor<10?generateExpeditionLayout(seed,h.floor):null;
  const fight=s.liveDungeon.combats.find(c=>c.heroIds.includes(heroId));
  return structuredClone({
    tick:s.worldClock.tick,day:s.day,
    hero:h?{floor:h.floor,status:h.status,hp:h.health,xp:h.xp,gold:h.gold,equipment:h.equipment}:null,
    position:p?{x:p.x,z:p.z,visited:p.visited.length}:null,
    neighbors:p&&layout?dungeonNeighbors(layout,p):[],
    normalReturnStep:p&&layout?chooseKnownReturnStep(layout,p):null,
    monsters:world?.monsters??[],
    plan:s.liveDungeon.plans.find(p=>p.heroId===heroId)??null,
    journey:s.liveDungeon.returns.find(j=>j.heroId===heroId)??null,
    fight:fight?{id:fight.id,site:fight.encounter.featureId,cycle:fight.encounter.siteCycle,
      startedTick:fight.startedTick,x:fight.encounter.x,z:fight.encounter.z}:null
  });
}
let cursor=store.state.events.length,previous=null,run=0,maxRun=0;
const examples=[],lastSteps=[];
let totalRetreats=0,zeroEffectRetreats=0;
const outcomes={},seen=new Set();
const exposure={fights:0,retreatRequests:0,retreatSuccess:0,retreatDeaths:0,retreatWithoutSeparation:0,partialKills:0,woundedSurvivors:0,damageToSurvivingGhouls:0};
const add=(o,k,n=1)=>o[k]=(o[k]??0)+n;
while(store.state.worldClock.tick<limit&&run<8){
  if(store.state.worldClock.tick%200===0)service();
  const before=snapshot();
  diagnostic=[];
  store.advanceWorldTime(Math.min(50,limit-before.tick));
  const after=snapshot();
  if(after.tick<=before.tick)throw Error("Trace clock failed to advance at "+before.tick);
  const context={before,after,diagnostic};
  lastSteps.push(context);
  if(lastSteps.length>4)lastSteps.shift();
  const events=store.state.events;
  if(events.length<cursor)throw Error("Event ledger shrank during trace");
  for(const e of events.slice(cursor)){
    if(!e.dungeonReplay)continue;
    for(const site of e.dungeonReplay.encounters??[]){
      const c=site.combat;
      const identity=JSON.stringify([e.day,e.worldTick,e.dungeonReplay.floor,site.featureId,site.siteCycle??0]);
      if(!seen.has(identity)){
        seen.add(identity);exposure.fights++;add(outcomes,c.outcome);
        const requested=c.cues.some(cue=>cue.kind==="retreat-start");
        if(requested)exposure.retreatRequests++;
        if(c.outcome==="retreat")exposure.retreatSuccess++;
        const last=c.frames.at(-1);
        if(requested)exposure.retreatDeaths+=c.actors.filter(a=>a.team==="heroes"&&(last.actors.find(x=>x.id===a.id)?.hp??1)<=0).length;
        if(c.outcome==="retreat"&&!(e.dungeonReplay.steps.at(-1)?.action==="walk"))exposure.retreatWithoutSeparation++;
        if(c.outcome!=="heroes")for(const a of c.actors.filter(a=>a.team==="monsters")){
          const hp=last.actors.find(x=>x.id===a.id)?.hp;
          if(hp===undefined)throw Error("Missing monster in final frame");
          if(hp<=0)exposure.partialKills++;
          else if(hp<a.hp){exposure.woundedSurvivors++;exposure.damageToSurvivingGhouls+=a.hp-hp;}
        }
      }
      if(e.adventurerId!==heroId||c.outcome!=="retreat")continue;
      totalRetreats++;
      const actor=c.actors.find(a=>a.id===heroId);
      const end=c.frames.at(-1),final=end?.actors.find(a=>a.id===heroId);
      if(!actor||!final)throw Error("Missing actual retreat participant");
      const effects=c.cues.filter(cue=>["hit","heal","attack","cast","landing","lava"].includes(cue.kind));
      if(actor.hp!==final.hp||effects.length){run=0;previous=null;continue;}
      zeroEffectRetreats++;
      const key=JSON.stringify([e.dungeonReplay.floor,site.featureId,site.siteCycle??0,site.x,site.z,actor.hp]);
      const same=previous?.key===key&&e.worldTick>previous.tick&&e.worldTick-previous.tick<=100;
      run=same?run+1:1;
      maxRun=Math.max(maxRun,run);
      previous={key,tick:e.worldTick};
      const row={tick:e.worldTick,floor:e.dungeonReplay.floor,featureId:site.featureId,siteCycle:site.siteCycle??0,
        at:{x:site.x,z:site.z},entryHp:actor.hp,exitHp:final.hp,seconds:end.t,run,
        actorStart:{x:actor.x,z:actor.z},actorEnd:{x:final.x,z:final.z},
        cues:c.cues.map(cue=>({kind:cue.kind,actorId:cue.actorId,targetId:cue.targetId,amount:cue.amount})),
        context:[...lastSteps]};
      if(examples.length<12)examples.push(row);
      else examples[11]=row;
    }
  }
  cursor=events.length;
}
const result={seed,heroId,mode:"absent",ticks:store.state.worldClock.tick,
  totalRetreats,zeroEffectRetreats,maxRun,reproduced:maxRun>=8,examples,outcomes,exposure,
  final:snapshot(),interpretation:"Exact committed replay participant and site; before/after observations are 50 ticks apart. Diagnostic movement decisions are emitted by the real scheduler. No inferred combat cause."};
writeFileSync("retreat-reentry-trace.json",JSON.stringify(result,null,2));
console.log("RETREAT_TRACE "+JSON.stringify({seed,heroId,ticks:result.ticks,totalRetreats,zeroEffectRetreats,maxRun,reproduced:result.reproduced,outcomes,exposure,
  last:examples.at(-1)?{tick:examples.at(-1).tick,featureId:examples.at(-1).featureId,at:examples.at(-1).at,seconds:examples.at(-1).seconds,
    movement:examples.at(-1).context.flatMap(c=>c.diagnostic).filter(d=>d.stage==="movement")}:null}));
