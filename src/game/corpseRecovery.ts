import {galvikUnlockBlock} from "./galvikProgression.ts";
import type {GameState} from "./gameState.ts";
import {liveExpeditionLayout,dungeonDownStair,dungeonShortestPath,tileAt,type DungeonPoint} from "./dungeonLayout.ts";
import {employeeRoute,employeeSegmentClear,employeeCustomerSegmentClear,employeeWalkable} from "./employeeNavigation.ts";
import {shopPortalServicePoint,SHOP_PORTAL_OUTER_Z} from "./shopPortal.ts";
import {secretDoorFurnitureProblem} from "./bedroomFurniture.ts";
import {isCellarFloor,cellarGraveyardPose,graveyardApproaches} from "./cellarRoom.ts";
export {GRAVEYARD_POSITION} from "./cellarRoom.ts";
import {WORLD_TICK_SECONDS} from "./worldClock.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "./dungeonPacing.ts";
export const RECOVERY_PICKUP_TICKS=DUNGEON_STEP_INTERVAL_TICKS;
export const RECOVERY_DEPOSIT_TICKS=30;
import {relicDefinition} from "./uniqueRelics.ts";
import type {SpatialDungeonFloor} from "./spatialDungeonExploration.ts";
export interface GraveyardEntry{readonly heroId:string;readonly floor:SpatialDungeonFloor;readonly deliveredTick:number}
export type RecoveryPhase="to-portal"|"cross-out"|"search"|"pickup"|"carry"|"cross-in"|"to-cellar"|"deposit"|"delivered";
export interface CorpseRecovery{
 readonly heroId:string;readonly sourceFloor:SpatialDungeonFloor;readonly floor:SpatialDungeonFloor;readonly phase:RecoveryPhase;readonly x:number;readonly z:number;
 readonly startedTick:number;readonly dropX:number;readonly dropZ:number;
 /** Optional for existing v58 checkpoints; mandatory during a handling gesture. */
 readonly gestureTick?:number;
}
/** Request the gate early enough to clear the outbound worker and keep
 * it clear behind the returning worker until the body has passed. */
export function recoveryNeedsGate(state:GameState):boolean{
  const phase=state.corpseRecovery?.phase;
  return (phase==="cross-in"||phase==="cross-out")&&
    state.employees.some(worker=>worker.id==="tettel"&&worker.z>8.5);
}
export const recoveryInDungeon=(r:CorpseRecovery|null|undefined)=>r?.phase==="search"||r?.phase==="pickup"||r?.phase==="carry";
export const recoveryCarrying=(r:CorpseRecovery|null|undefined)=>r?.phase==="carry"||r?.phase==="cross-in"||r?.phase==="to-cellar"||r?.phase==="deposit";
export function recoveryGestureProgress(r:CorpseRecovery|null|undefined,tick:number):number{
 if(!r||(r.phase!=="pickup"&&r.phase!=="deposit")||r.gestureTick===undefined)return 0;
 return Math.max(0,Math.min(1,(tick-r.gestureTick)/(r.phase==="pickup"?RECOVERY_PICKUP_TICKS:RECOVERY_DEPOSIT_TICKS)));
}
const same=(a:DungeonPoint,b:DungeonPoint)=>a.x===b.x&&a.z===b.z;
const distance=(a:DungeonPoint,b:DungeonPoint)=>Math.hypot(a.x-b.x,a.z-b.z);
const portal=shopPortalServicePoint("leaving"),arrival=shopPortalServicePoint("entering");
/** A manual, exclusive assignment. No automatic hero corpse looting. */
export function startCorpseRecovery(state:GameState,heroId:string):{state:GameState;message:string}{
 const block=galvikUnlockBlock(state,"graveyard");
 if(block)return {state,message:block};
 if(state.corpseRecovery&&state.corpseRecovery.phase!=="delivered")return {state,message:"Tettel already has a recovery assignment."};
 const body=state.fallenHeroes.find(b=>b.heroId===heroId);
 if((state.graveyard??[]).some(b=>b.heroId===heroId))return {state,message:"This body is already in the Graveyard."};
 const worker=state.employees.find(e=>e.id==="tettel");
 if(!body||!worker)return {state,message:"No recoverable body at this location."};
 if(worker.restock)return {state,message:"Tettel must finish his current cargo first."};
 if(!state.cellarDoorOpen&&secretDoorFurnitureProblem(state.bedroomFurniture))
  return {state,message:"Clear the secret cellar door before sending Tettel."};
 const opened={...state,cellarDoorOpen:true};
 const drop=graveyardApproaches(cellarGraveyardPose(state)).find(p=>employeeWalkable(opened,p)&&employeeRoute(opened,arrival,p));
 if(!drop||!employeeRoute(opened,worker,portal))
  return {state,message:"Clear a connected route from the cellar to the shop portal."};
 return {state:{...opened,corpseRecovery:{heroId:body.heroId,sourceFloor:body.floor,floor:body.floor,phase:"to-portal",x:body.x,z:body.z,startedTick:state.worldClock.tick,dropX:drop.x,dropZ:drop.z},
  employees:state.employees.map(e=>e.id===worker.id?{...e,job:null,cashierReadySince:null,route:[],nextPlanTick:state.worldClock.tick,status:"idle"}:e)},message:"Tettel dispatched. Recovery in progress."};
}
/** The physical shop motor owns the walk to the real portal and back downstairs.
 * No tick catch-up, no inventory extraction, no additional world clock. */
export function advanceRecoveryShop(state:GameState):GameState{
 const r=state.corpseRecovery;if(!r||r.phase==="delivered"||recoveryInDungeon(r))return state;
 const e=state.employees.find(e=>e.id==="tettel")!;
 const tick=state.worldClock.tick;if(e.lastStepTick>=tick)return state;
 if(r.phase==="deposit"){
   if(recoveryGestureProgress(r,tick)<1)return {...state,employees:state.employees.map(w=>w.id===e.id?{...w,lastStepTick:tick}:w)};
   const {gestureTick:_,...checkpoint}=r;
   return {...state,corpseRecovery:{...checkpoint,phase:"delivered"},
    employees:state.employees.map(w=>w.id===e.id?{...w,lastStepTick:tick,status:"idle",route:[]}:w),
    graveyard:[...(state.graveyard??[]),{heroId:r.heroId,floor:r.sourceFloor,deliveredTick:tick}],
    uniqueRelics:(state.uniqueRelics??[]).map(v=>v.heroId===r.heroId&&v.status==="carried"&&relicDefinition(v.id)?.acquisition!=="buyback"?{...v,status:"recovered" as const}:v)};
 }
 // The registered portal corridor is a straight, dedicated travel lane.
 // The shop planner intentionally ends at its staging point. Cross the
 // whole actual threshold, using the same traffic clearance, before
 // changing scenes; the employee checkpoint owns the physical pose.
 if(r.phase==="cross-out"||r.phase==="cross-in"){
   const outward=r.phase==="cross-out",lane=outward?portal:arrival;
   const goalZ=outward?SHOP_PORTAL_OUTER_Z:lane.z;
   const step=1.47*WORLD_TICK_SECONDS*(outward?1:.75);
   const z=e.z+Math.sign(goalZ-e.z)*Math.min(step,Math.abs(goalZ-e.z));
   const point={x:lane.x,z};
   const clear=employeeCustomerSegmentClear(state,e,point);
   const reached=clear&&Math.abs(z-goalZ)<1e-8;
   const next={...state,employees:state.employees.map(w=>w.id===e.id?{...e,...(clear?point:{}),yaw:outward?0:Math.PI,route:[],lastStepTick:tick,nextPlanTick:tick,status:(reached?"idle":clear?"walking":"blocked") as "idle"|"walking"|"blocked"}:w)};
   if(!reached)return next;
   return {...next,corpseRecovery:outward?{...r,phase:"search",...liveExpeditionLayout(state,r.sourceFloor).entrance}:{...r,phase:"to-cellar"}};
 }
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
   return {...next,corpseRecovery:{...r,phase:"cross-out"},
     employees:next.employees.map(w=>w.id===e.id?{...w,...portal}:w)};
 }
 return {...next,corpseRecovery:{...r,phase:"deposit",gestureTick:tick},
  employees:next.employees.map(w=>w.id===e.id?{...w,yaw:Math.atan2(cellarGraveyardPose(state).x-w.x,cellarGraveyardPose(state).z-w.z)}:w)};
}
/** Same scheduled floor movement as heroes. One adjacent tile per map tick.
 * Tettel is peaceful, invulnerable and never joins an encounter. */
export function advanceRecoveryDungeon(state:GameState):GameState{
 const r=state.corpseRecovery;if(!r||!recoveryInDungeon(r))return state;
 const layout=liveExpeditionLayout(state,r.floor);
 const body=state.fallenHeroes.find(b=>b.heroId===r.heroId);
 if(r.phase==="pickup"){
   if(!body||recoveryGestureProgress(r,state.worldClock.tick)<1)return state;
   const {gestureTick:_,...checkpoint}=r;
   return {...state,corpseRecovery:{...checkpoint,phase:"carry"},fallenHeroes:state.fallenHeroes.filter(b=>b.heroId!==r.heroId)};
 }
 const goal=r.phase==="search"?body:layout.entrance;if(!goal)return state;
 const path=dungeonShortestPath(layout,r,goal);
 if(!path.length)return state;
 const at=path[1]??path[0];
 if(!same(at,goal))return {...state,corpseRecovery:{...r,...at}};
 if(r.phase==="search")return {...state,corpseRecovery:{...r,...at,phase:"pickup",gestureTick:state.worldClock.tick}};
 if(r.floor>1){
   const floor=(r.floor-1) as SpatialDungeonFloor;
   return {...state,corpseRecovery:{...r,floor,...dungeonDownStair(liveExpeditionLayout(state,floor))}};
 }
 return {...state,corpseRecovery:{...r,...at,phase:"cross-in"},
   employees:state.employees.map(e=>e.id==="tettel"?{...e,x:arrival.x,z:SHOP_PORTAL_OUTER_Z,yaw:Math.PI,route:[],nextPlanTick:state.worldClock.tick,status:"idle"}:e)};
}
export function corpseRecoveryProblem(state:GameState):string|null{
 const r=state.corpseRecovery,stored=state.graveyard??[];
 if(!Array.isArray(stored))return "Invalid Graveyard ledger";
 const seen=new Set<string>();
 for(const entry of stored){
  if(!entry||Object.keys(entry).length!==3||!Number.isInteger(entry.floor)||entry.floor<1||entry.floor>9||!Number.isSafeInteger(entry.deliveredTick)||entry.deliveredTick<0||entry.deliveredTick>state.worldClock.tick||seen.has(entry.heroId))return "Invalid or duplicate Graveyard entry";
  const hero=state.adventurers.find(h=>h.id===entry.heroId);
  if(!hero||hero.status!=="dead"||hero.health!==0||hero.floor!==entry.floor||state.fallenHeroes.some(b=>b.heroId===entry.heroId))return "Graveyard requires one exclusive dead owner";
  seen.add(entry.heroId);
 }
 for(const relic of state.uniqueRelics??[]){
  const def=relicDefinition(relic.id);if(!def)continue;
  const hero=state.adventurers.find(h=>h.id===relic.heroId);
  if(def.onPickup==="fatal-lightning"&&(!hero||hero.status!=="dead"||hero.health!==0||hero.floor!==def.floor))return "Fatal relic requires its dead collector";
  if(relic.status==="recovered"&&(def.acquisition==="buyback"||!seen.has(relic.heroId)))return "Recovered relic requires Graveyard delivery";
  if(def.acquisition==="graveyard"&&relic.status==="purchased")return "Relic requires recovery rather than purchase";
  if(relic.status==="carried"&&hero?.status==="dead"&&!state.fallenHeroes.some(b=>b.heroId===hero.id)&&r?.heroId!==hero.id&&!seen.has(hero.id))return "Dead relic owner lacks remains";
 }
 if(!r)return null;
 if(typeof r!=="object"||Object.keys(r).some(k=>!["heroId","sourceFloor","floor","phase","x","z","startedTick","dropX","dropZ","gestureTick"].includes(k))||!["heroId","sourceFloor","floor","phase","x","z","startedTick","dropX","dropZ"].every(k=>Object.hasOwn(r,k)))return "Invalid recovery fields";
 const hero=state.adventurers.find(h=>h.id===r.heroId);
 if(!hero||hero.status!=="dead"||hero.health!==0||hero.floor!==r.sourceFloor||!Number.isInteger(r.sourceFloor)||r.sourceFloor<1||r.sourceFloor>9||!Number.isInteger(r.floor)||r.floor<1||r.floor>r.sourceFloor)return "Recovery must own a real dead adventurer";
 if(!["to-portal","cross-out","search","pickup","carry","cross-in","to-cellar","deposit","delivered"].includes(r.phase)||!Number.isSafeInteger(r.startedTick)||r.startedTick<0||r.startedTick>state.worldClock.tick)return "Invalid recovery phase or clock";
 const handling=r.phase==="pickup"||r.phase==="deposit";
 if(handling?(r.gestureTick===undefined||!Number.isSafeInteger(r.gestureTick)||r.gestureTick<r.startedTick||r.gestureTick>state.worldClock.tick):r.gestureTick!==undefined)return "Invalid recovery gesture clock";
 const map=liveExpeditionLayout(state,r.floor);
 if(!Number.isInteger(r.x)||!Number.isInteger(r.z)||tileAt(map,r.x,r.z)==="wall")return "Recovery must occupy a real open tile";
 if(!Number.isFinite(r.dropX)||!Number.isFinite(r.dropZ)||r.dropZ>=-20.1||!isCellarFloor(state.cellarRoom,r.dropX,r.dropZ))return "Invalid cellar delivery point";
 const body=state.fallenHeroes.find(b=>b.heroId===hero.id);
 if((r.phase==="to-portal"||r.phase==="cross-out"||r.phase==="search"||r.phase==="pickup")!==!!body)return "Body must exist only until collected";
 if((r.phase==="delivered")!==seen.has(hero.id))return "Delivery must match Graveyard ledger";
 const e=state.employees.find(w=>w.id==="tettel");if(!e)return "Missing Tettel";
 if(r.phase==="cross-out"||r.phase==="cross-in"){
  const lane=r.phase==="cross-out"?portal:arrival;
  if(e.x!==lane.x||e.z<lane.z||e.z>SHOP_PORTAL_OUTER_Z||e.route.length)return "Invalid physical portal checkpoint";
 }else if(recoveryInDungeon(r)){
  if(e.x!==portal.x||e.z!==SHOP_PORTAL_OUTER_Z||e.route.length)return "Tettel must be absent at the outbound threshold";
 }
 return null;
}
