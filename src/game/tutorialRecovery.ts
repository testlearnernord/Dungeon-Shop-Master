import type {GameState} from "./gameState.ts";
import {liveExpeditionLayout,dungeonShortestPath,tileAt,type DungeonPoint} from "./dungeonLayout.ts";
import {employeeRoute,employeeSegmentClear,employeeCustomerSegmentClear,employeeHome,employeeWalkable} from "./employeeNavigation.ts";
import {shopPortalServicePoint} from "./shopPortal.ts";
import {WORLD_TICK_SECONDS} from "./worldClock.ts";
export type RecoveryPhase="to-portal"|"search"|"carry"|"to-cellar"|"delivered";
export interface TutorialRecovery{
 readonly heroId:string;readonly phase:RecoveryPhase;readonly x:number;readonly z:number;
 readonly startedTick:number;readonly dropX:number;readonly dropZ:number;
}
export const recoveryInDungeon=(r:TutorialRecovery|null|undefined)=>r?.phase==="search"||r?.phase==="carry";
export const recoveryCarrying=(r:TutorialRecovery|null|undefined)=>r?.phase==="carry"||r?.phase==="to-cellar";
const same=(a:DungeonPoint,b:DungeonPoint)=>a.x===b.x&&a.z===b.z;
const distance=(a:DungeonPoint,b:DungeonPoint)=>Math.hypot(a.x-b.x,a.z-b.z);
const portal=shopPortalServicePoint("leaving");
/** A manual, exclusive assignment. No automatic hero corpse looting. */
export function startTutorialRecovery(state:GameState):{state:GameState;message:string}{
 if(state.tutorialRecovery)return {state,message:"Tettel already has a recovery record."};
 const relic=state.uniqueRelics?.find(r=>r.id==="forgotten-crystal"&&r.status==="carried");
 const body=state.fallenHeroes.find(b=>b.heroId===relic?.heroId&&b.floor===1);
 const worker=state.employees.find(e=>e.id==="tettel");
 if(!body||!worker)return {state,message:"No tutorial victim to recover."};
 if(worker.restock)return {state,message:"Tettel must finish his current cargo first."};
 if(!state.cellarDoorOpen)return {state,message:"Open the cellar door to allow Tettel to travel."};
 const drop=employeeHome(state);
 if(!drop||!employeeRoute(state,worker,portal)||!employeeRoute(state,portal,drop))
  return {state,message:"Clear a connected route from the cellar to the shop portal."};
 return {state:{...state,tutorialRecovery:{heroId:body.heroId,phase:"to-portal",x:body.x,z:body.z,startedTick:state.worldClock.tick,dropX:drop.x,dropZ:drop.z},
  employees:state.employees.map(e=>e.id===worker.id?{...e,job:null,cashierReadySince:null,route:[],nextPlanTick:state.worldClock.tick,status:"idle"}:e)},message:"Tettel dispatched. Recovery in progress."};
}
/** The physical shop motor owns the walk to the real portal and back downstairs.
 * No tick catch-up, no inventory extraction, no additional world clock. */
export function advanceRecoveryShop(state:GameState):GameState{
 const r=state.tutorialRecovery;if(!r||r.phase==="delivered"||recoveryInDungeon(r))return state;
 const e=state.employees.find(e=>e.id==="tettel")!;
 const tick=state.worldClock.tick;if(e.lastStepTick>=tick)return state;
 const goal=r.phase==="to-portal"?portal:{x:r.dropX,z:r.dropZ};
 let route=e.route,planTick=e.nextPlanTick;
 if(tick>=planTick){planTick=tick+20;
  if(!route.length||distance(route.at(-1)!,goal)>.08||!employeeSegmentClear(state,e,route[0]))
    route=employeeRoute(state,e,goal,true)?.waypoints??[];
 }
 const target=route[0];let point={x:e.x,z:e.z},yaw=e.yaw;
 if(target){const d=distance(e,target),step=1.47*WORLD_TICK_SECONDS*(r.phase==="to-cellar"?.75:1);
  const next=d<=step?target:{x:e.x+(target.x-e.x)*step/d,z:e.z+(target.z-e.z)*step/d};
  if(employeeSegmentClear(state,e,next)&&employeeCustomerSegmentClear(state,e,next)){point=next;yaw=Math.atan2(target.x-e.x,target.z-e.z);if(d<=step)route=route.slice(1);}
  else route=[];
 }
 const arrived=distance(point,goal)<.08;
 const next={...state,employees:state.employees.map(w=>w.id===e.id?{...e,...point,yaw,route:arrived?[]:route,lastStepTick:tick,nextPlanTick:planTick,status:(arrived?"idle":route.length?"walking":"blocked") as "idle"|"walking"|"blocked"}:w)};
 if(!arrived)return next;
 if(r.phase==="to-portal"){
   const entrance=liveExpeditionLayout(state,1).entrance;
   return {...next,tutorialRecovery:{...r,phase:"search",...entrance}};
 }
 return {...next,tutorialRecovery:{...r,phase:"delivered"},
  uniqueRelics:(state.uniqueRelics??[]).map(v=>v.heroId===r.heroId&&v.id==="forgotten-crystal"?{...v,status:"recovered" as const}:v)};
}
/** Same scheduled floor movement as heroes. One adjacent tile per map tick.
 * Tettel is peaceful, invulnerable and never joins an encounter. */
export function advanceRecoveryDungeon(state:GameState):GameState{
 const r=state.tutorialRecovery;if(!r||!recoveryInDungeon(r))return state;
 const layout=liveExpeditionLayout(state,1);
 const body=state.fallenHeroes.find(b=>b.heroId===r.heroId);
 const goal=r.phase==="search"?body:layout.entrance;if(!goal)return state;
 const path=dungeonShortestPath(layout,r,goal);
 if(!path.length)return state;
 const at=path[1]??path[0];
 if(!same(at,goal))return {...state,tutorialRecovery:{...r,...at}};
 if(r.phase==="search")return {...state,tutorialRecovery:{...r,...at,phase:"carry"},
   fallenHeroes:state.fallenHeroes.filter(b=>b.heroId!==r.heroId)};
 return {...state,tutorialRecovery:{...r,...at,phase:"to-cellar"},
   employees:state.employees.map(e=>e.id==="tettel"?{...e,...portal,route:[],nextPlanTick:state.worldClock.tick,status:"idle"}:e)};
}
export function tutorialRecoveryProblem(state:GameState):string|null{
 const r=state.tutorialRecovery,crystal=state.uniqueRelics?.find(v=>v.id==="forgotten-crystal");
 if(!r)return crystal?.status==="recovered"?"Recovered crystal requires cellar delivery":null;
 if(typeof r!=="object"||Object.keys(r).length!==7||!["heroId","phase","x","z","startedTick","dropX","dropZ"].every(k=>Object.hasOwn(r,k)))return "Invalid recovery fields";
 const hero=state.adventurers.find(h=>h.id===r.heroId);
 if(!hero||hero.status!=="dead"||hero.health!==0||hero.floor!==1||crystal?.heroId!==hero.id)return "Recovery must own the real dead collector";
 if(!["to-portal","search","carry","to-cellar","delivered"].includes(r.phase)||!Number.isSafeInteger(r.startedTick)||r.startedTick<0||r.startedTick>state.worldClock.tick)return "Invalid recovery phase or clock";
 const map=liveExpeditionLayout(state,1);
 if(!Number.isInteger(r.x)||!Number.isInteger(r.z)||tileAt(map,r.x,r.z)==="wall")return "Recovery must occupy a real open tile";
 if(!Number.isFinite(r.dropX)||!Number.isFinite(r.dropZ)||r.dropZ>=-20.1||!employeeWalkable(state,{x:r.dropX,z:r.dropZ}))return "Invalid cellar delivery point";
 const body=state.fallenHeroes.find(b=>b.heroId===hero.id);
 if((r.phase==="to-portal"||r.phase==="search")!==!!body)return "Body must exist only until collected";
 if((r.phase==="delivered")!==(crystal.status==="recovered"))return "Crystal unlock must match delivery";
 if(r.phase!=="delivered"&&crystal.status!=="carried")return "Crystal stays attached to body";
 return null;
}
