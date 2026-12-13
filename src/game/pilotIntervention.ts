import type {GameState} from "./gameState.ts";
import {liveExpeditionLayout,tileAt,type PilotWallId} from "./dungeonLayout.ts";
import {dungeonWorldAt,setDungeonWorld} from "./dungeonWorldState.ts";
/** Only valid authored seals, monotonic committed overlay. Caller owns divine pause. */
export function openPilotWall(state:GameState,floor:number,id:PilotWallId):{state:GameState;message:string}{
  if(!state.liveDungeon.enabled||floor!==1)return {state,message:"Wallbreaker is only available on the pilot floor."};
  const layout=liveExpeditionLayout(state,1),wall=layout.pilot?.walls.find(w=>w.id===id);
  if(!wall||tileAt(layout,wall.x,wall.z)!=="wall")return {state,message:"No intact seal at this target."};
  if(state.liveDungeon.combats.some(c=>c.encounter.floor===1))return {state,message:"Wait until the active floor battle settles."};
  const world=dungeonWorldAt(state.dungeonWorlds,1);
  return {state:{...state,dungeonWorlds:setDungeonWorld(state.dungeonWorlds,1,{...world,openedWalls:[...(world.openedWalls??[]),id]})},message:id==="relic-seal"?"Secret chamber revealed.":"Crypt shortcut opened."};
}
