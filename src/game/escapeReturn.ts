import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {staffLanding,type Passage} from "./escapePassage.ts";
import {SHOP_PORTAL_DOOR_Z,SHOP_PORTAL_X} from "./shopPortal.ts";
import {CELLAR_ENTRY_X,CELLAR_FLOOR_Y} from "./cellarRoom.ts";
import {portraitLanding} from "./escapeHome.ts";
import type {GameState} from "./gameState.ts";
import {ease} from "./escapeJourney.ts";
import type {EscapeContext} from "./escapeStage.ts";

/** Destination and heading are resolved together, before revealing the shop.
 * The physical door is in the protected tunnel outside the editable floor. */
export function escapeLanding(state:GameState,place:"staff"|"door"|"cellar"|"portrait"){
  if(place==="door")return {x:SHOP_PORTAL_X,y:1.7,z:SHOP_PORTAL_DOOR_Z-1.4,yaw:Math.PI,pitch:.05};
  if(place==="cellar"&&state.cellarDoorOpen)
    return {x:CELLAR_ENTRY_X,y:CELLAR_FLOOR_Y+1.7,z:-20.56,yaw:Math.PI,pitch:.12};
  if(place==="portrait"){
    const p=portraitLanding(state);
    if(p)return {x:p.x,y:p.y,z:p.z,yaw:Math.PI,pitch:-.12};
  }
  return {...staffLanding(state),y:1.7,pitch:.26};
}

export interface Crossing extends Passage {y:number;pitch:number}

// The last few seconds take place in the live shop, even with moved furniture.
// Only the borrowed camera and the little rim at its feet belong to the dream.
export function emerge(context:EscapeContext,fromChest:boolean){
  const scene=context.shop;
  const eye=new FreeCamera("back-in-the-shop",Vector3.Zero(),scene);
  eye.minZ=.025;eye.fov=.96;
  const rim=new TransformNode("way-back",scene);
  const lip=new Stonework(scene,"trap-rim"),{iron,bronze,woodEdge}=shopFinish(scene);
  for(const s of [-1,1]){
    lip.block(woodEdge,.44*s,0,0,.088,.26,.92);
    lip.block(woodEdge,0,0,.42*s,.88,.26,.088);
    lip.block(bronze,.44*s,.134,0,.08,.026,.92);
    lip.block(iron,0,.134,.42*s,.8,.026,.08);
  }
  lip.finish(rim);
  const dock=staffLanding(context.state);
  const chest=scene.getMeshByName("bed-chest-lid"),lock=scene.getMeshByName("bed-chest-lock");
  if(fromChest&&chest&&lock){
    rim.position.copyFrom(chest.getAbsolutePosition());
    rim.position.y+=.09;
    const direction=lock.getAbsolutePosition().subtract(rim.position);
    rim.rotation.y=Math.atan2(direction.x,direction.z);
    rim.scaling.z=.68;
  }else{
    rim.position.set(dock.x,.05,dock.z);
    rim.rotation.y=dock.yaw;
  }
  return {
    render(t:number,reduced:boolean){
      const lift=ease(t,0,fromChest?.69:1.75);
      const bounce=fromChest&&!reduced?.65*Math.sin(lift*Math.PI):0;
      eye.position.copyFrom(rim.position);
      eye.position.y+=.066+(fromChest?.91:1.64)*lift+bounce;
      eye.rotation.set(-.37+.7*lift,rim.rotation.y,reduced?0:bounce*.28);
      const original=scene.activeCamera;
      try{scene.activeCamera=eye;scene.render();}finally{scene.activeCamera=original;}
    },
    dispose(){eye.dispose();rim.dispose();},
  };
}
