import {galvikUnlockBlock} from "./galvikProgression.ts";
import {changeMana,manaAvailable,POWER_COST} from "./galvikPowers.ts";
import type {SpatialDungeonWorld} from "./spatialDungeonExploration.ts";
import {hasDungeonLineOfSight} from "./heroPerception.ts";

import type {GameState} from "./gameState.ts";
import {liveExpeditionLayout,tileAt,type PilotWallId} from "./dungeonLayout.ts";
import {dungeonWorldAt,setDungeonWorld} from "./dungeonWorldState.ts";
// Only observers of a newly committed opening can react. A load or a
// previously opened doorway is not an event.
const openings=new WeakMap<SpatialDungeonWorld,{tick:number;observers:Set<string>}>();
export function witnessedOpening(world:SpatialDungeonWorld,id:string,tick:number):boolean{
  const opening=openings.get(world);
  return !!opening&&opening.tick<=tick&&tick-opening.tick<16&&opening.observers.has(id);
}

/** Only valid authored seals, monotonic committed overlay. Caller owns divine pause. */
export function openPilotWall(state:GameState,floor:number,id:PilotWallId):{state:GameState;message:string}{
  const block=galvikUnlockBlock(state,"wall");
  if(block)return {state,message:block};
  if(!state.liveDungeon.enabled||floor!==1)return {state,message:"Wallbreaker is only available on the pilot floor."};
  const layout=liveExpeditionLayout(state,1),wall=layout.pilot?.walls.find(w=>w.id===id);
  if(!wall||tileAt(layout,wall.x,wall.z)!=="wall")return {state,message:"No intact seal at this target."};
  if(manaAvailable(state)<POWER_COST.wall)return {state,message:"Not enough mana."};
  const world=dungeonWorldAt(state.dungeonWorlds,1);
  const opened={...world,openedWalls:[...(world.openedWalls??[]),id]};
  const observers=new Set(world.heroes.filter(p=>state.adventurers.some(h=>
    h.id===p.heroId&&h.floor===1&&h.status==="exploring"&&h.health>0)&&
    hasDungeonLineOfSight(layout,p,wall)).map(p=>p.heroId));
  openings.set(opened,{tick:state.worldClock.tick,observers});
  return {state:{...state,galvik:changeMana(state,POWER_COST.wall),dungeonWorlds:setDungeonWorld(state.dungeonWorlds,1,opened)},message:id==="relic-seal"?"Secret chamber revealed.":"Crypt shortcut opened."};
}
