// Audit-only sampling of committed world state; no movement or commerce authority.
import {MATERIAL_ITEMS,ITEMS} from "../../src/game/economy.ts";
import {equipmentEffects} from "../../src/game/gearCatalog.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "../../src/game/dungeonPacing.ts";
const materials=new Set(MATERIAL_ITEMS.map(item=>item.id));
const same=(a,b)=>a.x===b.x&&a.z===b.z;
const sum=xs=>xs.reduce((n,x)=>n+x,0);
export function createProgressionLoopTelemetry(){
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
  function report(){return {...counts,arrivalItems,examples,individuals:[...individuals.values()].map(({currentNoviceNoXpTicks,...row})=>row),
    individualInterpretation:"Consecutive 50-tick endpoint samples. Novice means living exploring level 1, Floor 1, no valid class weapon; party and unaffordable intervals require both endpoints. No-XP spans can include combat and legitimate travel and do not establish causality. First observed milestones are upper bounds, null means not observed. Portal arrivals exclude initial customers.",
    interpretation:"Per-hero sampled 50-tick intervals, not a reconstruction of tactical causes. Excludes combatants and remains searchers at sample boundaries. A reversal can be legitimate; repeated reversals are consecutive A-B-A-B edges. Carried finds can recur on multiple visits and are NOT newly produced loot. Actual buyback receipts measure sold units separately."};}
  return {sample,report};
}
