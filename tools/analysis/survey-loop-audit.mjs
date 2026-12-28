// Offline only. Synthetic floor knowledge isolates the production scheduler;
// no campaign state, AI override, balance changes or artificial time skipping.
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {generateExpeditionLayout,dungeonNeighbors} from "../../src/game/dungeonLayout.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {isBossExpeditionCandidate,selectKnownResourceSite} from "../../src/game/dungeonDecisions.ts";
import {chooseKnownSurveyTarget} from "../../src/game/spatialDungeonExploration.ts";
import {refreshDungeonSites,dungeonSiteCooldownTicks} from "../../src/game/dungeonRegeneration.ts";
import {pathToFileURL} from "node:url";

export function surveyProbe(floor,id,{waypoint="retained",openChest=false,steps=12,seed=42}={}){
  const layout=generateExpeditionLayout(seed,floor);
  const feature=layout.features.find(f=>f.id===id);
  if(!feature)throw Error("Missing test site");
  const target={x:feature.x,z:feature.z};
  const initial=createGameState(seed,{dailyInflux:0,maxActive:10});
  const base=initial.adventurers.find(h=>h.status==="exploring");
  const veteran=floor===9;
  const hero={...base,role:"DPS",floor,status:"exploring",traits:[],
    level:veteran?15:1,xp:veteran?1400:0,gold:0,
    equipment:veteran?{weapon:"Forged Spear",armor:"Ghoul Leather Vest"}:{weapon:null,armor:null},
    inventory:{...base.inventory,bread:2,healing:1,finds:veteran?{"iron-ore":20}:{}}};
  hero.health=heroProgression(hero).maxHealth;
  const visited=layout.tiles.flatMap((tile,i)=>tile==="wall"?[]:[i]);
  const start={heroId:hero.id,...target,visited};
  const world={heroes:[start],monsters:[],resolvedFeatureIds:layout.features
    .filter(f=>!openChest||f.id!=="treasure-0").map(f=>f.id)};
  const goal=veteran&&openChest?"loot-chest":veteran?"progress":"farm";
  const decisions=[],moves=[];
  const store=new GameStore({...initial,dungeonFloors:veteran?[{floor:10,cleared:true}]:[],
    adventurers:initial.adventurers.map(h=>h.id===hero.id?hero:{...h,status:"at-shop",floor:"shop",shopStayDays:0}),
    dungeonWorlds:[{floor,world}]},entry=>{
      if(entry.heroId!==hero.id)return;
      if(entry.stage==="movement")moves.push(entry.movement);
      if(entry.stage==="decision")decisions.push([entry.goal,entry.action,entry.reason]);
    });
  store.enableLiveDungeon();
  const live=store.state.liveDungeon;
  const alternative=chooseKnownSurveyTarget(layout,start);
  if(!alternative||!["retained","removed","next"].includes(waypoint))throw Error("Invalid survey control");
  // Paired control changes only the arrival fixture's already-reached waypoint.
  store.restore({...store.state,liveDungeon:{...live,plans:[{heroId:hero.id,floor,goal,action:"stay",
    updatedTick:0,...(waypoint==="removed"?{}:{surveyTarget:waypoint==="next"?alternative:target})}]}});
  const path=[target];
  for(let i=0;i<steps;i++){
    store.advanceWorldTime(50);
    const p=store.state.dungeonWorlds.find(w=>w.floor===floor)?.world.heroes.find(h=>h.heroId===hero.id);
    if(!p)break;
    path.push({x:p.x,z:p.z});
    if(store.state.liveDungeon.plans.some(p=>p.heroId===hero.id&&p.action==="shop"))break;
  }
  return {seed,floor,id,waypoint,bossReady:isBossExpeditionCandidate(hero),
    chest:selectKnownResourceSite(layout,start,world,"treasure",[hero])?.id??null,
    alternative,path,decisions,moves};
}

// Only evaluate the occupancy gate, holding cooldown and generation constant.
export function renewalProbe(floor,id){
  const layout=generateExpeditionLayout(42,floor),site=layout.features.find(f=>f.id===id);
  const due=dungeonSiteCooldownTicks(layout,site);
  const neighbor=dungeonNeighbors(layout,site).find(p=>!layout.features.some(f=>f.x===p.x&&f.z===p.z));
  if(!neighbor)throw Error("No non-site neighbor");
  const path=Array.from({length:13},(_,i)=>i%2?neighbor:site);
  const renew=heroes=>refreshDungeonSites({heroes,resolvedFeatureIds:[id],
    siteCycles:[{id,cycle:0,resolvedDay:1,resolvedTick:0}]},layout,1,due).siteCycles[0].cycle;
  return {occupied:renew([path[0]]),empty:renew([path[1]]),
    staggered:path.slice(1).map((p,i)=>renew([path[i],p]))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const [floor,id] of [[1,"monster-0"],[1,"treasure-0"],[9,"monster-1"]]){
    for(const waypoint of ["retained","removed","next"]){
      const {moves,...result}=surveyProbe(floor,id,{waypoint,openChest:floor===9});
      console.log(JSON.stringify({...result,decisions:result.decisions.slice(0,3),targets:moves.slice(0,3).map(m=>m.target)}));
    }
    console.log(JSON.stringify(renewalProbe(floor,id)));
  }
}
