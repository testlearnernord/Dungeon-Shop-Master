import {applyTerrainEdits,dungeonDownStair,dungeonShortestPath,dungeonWalkable,isPilotSanctuary,liveExpeditionLayout,tileAt,type DungeonPoint,type TerrainEdit} from "./dungeonLayout.ts";
import {dungeonWorldAt,setDungeonWorld} from "./dungeonWorldState.ts";
import {changeMana,manaAvailable,POWER_COST} from "./galvikPowers.ts";
import {openPilotWall} from "./pilotIntervention.ts";
import type {GameState} from "./gameState.ts";
import {waterDepth} from "./floodedHalls.ts";

export type TerrainBrush="wall"|"water"|"light";
export type TerrainAction="wall-break"|"wall-raise"|"water-rise"|"water-drain"|"light-kindled"|"light-extinguished";
export const TERRAIN_COST={
  "wall-break":POWER_COST.wall,"wall-raise":10,
  "water-rise":5,"water-drain":5,"light-kindled":10,"light-extinguished":5,
} as const satisfies Record<TerrainAction,number>;
export interface TerrainResult {state:GameState;message:string;action?:TerrainAction;cost?:number}
const same=(a:DungeonPoint|undefined,b:DungeonPoint)=>!!a&&a.x===b.x&&a.z===b.z;

/** The preview and commit use the same validated, immutable world mutation.
 * No mana, occupancy, geometry or rewards are owned by the renderer. */
export function terrainIntervention(state:GameState,floor:number,brush:TerrainBrush,point:DungeonPoint,reverse:boolean):TerrainResult{
  const blocked=(message:string):TerrainResult=>({state,message});
  const required=brush==="wall"?1:brush==="water"?2:3;
  if(floor!==required||!state.liveDungeon.enabled)return blocked("Power unavailable on this floor.");
  if(!Number.isSafeInteger(point.x)||!Number.isSafeInteger(point.z))return blocked("Aim at a dungeon tile.");
  const layout=liveExpeditionLayout(state,floor);
  const {x,z}=point,cell=z*layout.width+x;
  if(x<=0||z<=0||x>=layout.width-1||z>=layout.height-1)return blocked("The outer bedrock is protected.");
  const world=dungeonWorldAt(state.dungeonWorlds,required);
  const kind=tileAt(layout,x,z);
  if(state.liveDungeon.combats.some(c=>c.encounter.floor===floor))return blocked("Wait until the active floor battle settles.");
  const action:TerrainAction=brush==="wall"?(reverse?"wall-raise":"wall-break"):brush==="water"?(reverse?"water-drain":"water-rise"):(reverse?"light-extinguished":"light-kindled");
  const cost=TERRAIN_COST[action];
  if(manaAvailable(state)<cost)return blocked("Not enough mana ("+cost+").");
  const protectedSite=same(layout.entrance,point)||same(dungeonDownStair(layout),point);
  const feature=layout.features.find(f=>same(f,point));
  let value:TerrainEdit["value"];
  if(brush==="wall"){
    const seal=layout.pilot?.walls.find(w=>same(w,point));
    if(!reverse&&seal&&kind==="wall"){
      const result=openPilotWall(state,floor,seal.id);
      return result.state===state?result:{...result,action,cost};
    }
    if(isPilotSanctuary(layout,point)||protectedSite||feature)return blocked("A protected landmark cannot be changed.");
    if(reverse){
      if(kind==="wall")return blocked("Already solid stone.");
      // Preserve current saved historical paths and relic chamber identity.
      if(world.heroes.some(p=>p.visited.includes(cell)))return blocked("A recorded passage cannot yet be sealed.");
      if(layout.pilot?.walls.some(w=>w.opens.some(p=>same(p,point))))return blocked("An authored seal cannot be rebuilt.");
      value=0;
    }else{
      if(kind!=="wall")return blocked("There is no wall here.");
      const open=(dx:number,dz:number)=>dungeonWalkable(layout,{x:x+dx,z:z+dz});
      // No digging into structural bedrock or around the cursed seal.
      if(!(open(-1,0)&&open(1,0)||open(0,-1)&&open(0,1)))return blocked("Only a dividing wall can be broken.");
      value=1;
    }
  }else if(brush==="water"){
    if(kind==="wall"||protectedSite)return blocked("Choose an unprotected floor tile.");
    const depth=waterDepth(layout,point);
    if(reverse&&depth===0)return blocked("Already dry.");
    if(!reverse&&depth===2)return blocked("Maximum water depth.");
    value=(depth+(reverse?-1:1)) as TerrainEdit["value"];
    if(value===2&&feature?.kind==="monster")return blocked("A monster home must remain accessible.");
  }else{
    if(kind==="wall")return blocked("Choose an open passage for a light.");
    const hasSource=layout.gallery?.sources?.includes(cell);
    if(reverse&&!hasSource)return blocked("No light source here.");
    if(!reverse&&hasSource)return blocked("Already illuminated by this source.");
    value=reverse?0:1;
  }
  const closing=brush==="wall"&&reverse||brush==="water"&&value===2;
  const bodies=state.fallenHeroes.filter(b=>b.floor===floor);
  const worker=state.corpseRecovery?.floor===floor&&["search","pickup","carry"].includes(state.corpseRecovery.phase)?state.corpseRecovery:undefined;
  const positions=[...world.heroes,...(world.monsters??[]),...bodies,...(worker?[worker]:[])];
  if(closing&&positions.some(p=>same(p,point)))return blocked("A creature or remains occupy this tile.");
  if(closing&&brush==="wall"&&(world.monsters??[]).some(m=>same(m.target,point)||same(m.lastKnown,point)))return blocked("A live pursuit still uses this passage.");
  if(closing&&brush==="wall"&&state.liveDungeon.plans.some(p=>p.floor===floor&&p.threatMemory&&
      (same(p.threatMemory,point)||p.threatMemory.evasion?.recentCells.includes(cell)||p.threatMemory.evasion?.breakoutTarget===cell)))
    return blocked("A remembered pursuit still uses this passage.");
  const edits=[...(world.terrain??[]).filter(e=>e.cell!==cell),{cell,value}].sort((a,b)=>a.cell-b.cell);
  // Apply only the candidate to an already projected layout, so existing edits
  // are not replayed twice and the current base classification is retained.
  const nextLayout=applyTerrainEdits(layout,[{cell,value}]);
  if(closing){
    if(!dungeonShortestPath(nextLayout,nextLayout.entrance,dungeonDownStair(nextLayout)).length)
      return blocked("Keep at least one route between the stairs.");
    if([...world.heroes,...bodies,...(worker?[worker]:[])].some(p=>!dungeonShortestPath(nextLayout,p,nextLayout.entrance).length))
      return blocked("This would trap a resident or prevent corpse recovery.");
    if(brush==="wall"&&layout.features.some(f=>!dungeonShortestPath(nextLayout,nextLayout.entrance,f).length))
      return blocked("This would seal a landmark completely.");
  }
  const updated={...world,terrain:edits};
  const paid=changeMana(state,cost);
  const {salvageCell:_deposit,...withoutDeposit}=paid;
  const dredged=brush==="water"&&reverse&&state.galvik.salvage==="loose"&&state.galvik.salvageCell===cell;
  const next={...state,galvik:dredged?{...withoutDeposit,salvage:"pond" as const}:paid,dungeonWorlds:setDungeonWorld(state.dungeonWorlds,required,updated),
    // A changed illumination or wall invalidates a previously chosen survey
    // target, not the hero's actual memories or physical position.
    liveDungeon:{...state.liveDungeon,plans:state.liveDungeon.plans.map(plan=>{
      if(plan.floor!==floor||!plan.surveyTarget)return plan;
      const {surveyTarget:_obsolete,...rest}=plan;return rest;
    })}};
  return {state:next,action,cost,message:dredged?"Ore washed to the cellar pond. Land a fish to retrieve it.":action==="wall-break"?"Stone shattered":action==="wall-raise"?"Wall raised":action==="water-rise"?(value===2?"Deep water · impassable":"Shallow water · wading"):action==="water-drain"?(value===0?"Passage dried":"Water lowered"):action==="light-kindled"?"Light kindled":"Light extinguished"};
}
