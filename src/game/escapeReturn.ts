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
// Both returns end in the exact pose that the threshold hands back.
export function emerge(context:EscapeContext,mimic:boolean){
  const scene=context.shop;
  const eye=new FreeCamera("back-in-the-shop",Vector3.Zero(),scene);
  eye.minZ=.025;eye.fov=.96;
  const rim=new TransformNode("way-back",scene);
  const lip=new Stonework(scene,mimic?"last-coin":"trap-rim"),{iron,bronze,gold,woodEdge}=shopFinish(scene);
  const dock=escapeLanding(context.state,"staff");
  const point=new Vector3(dock.x,dock.y,dock.z);
  const till=scene.getMeshByName("counter-top");
  if(mimic){
    // One last coin follows him out. Use the actual moved counter's top,
    // even when a blocked staff approach requires the foyer landing.
    lip.drum(gold,0,0,0,.112,.012,.112,32);
    lip.ring(bronze,0,.006,0,.083,.005).rotation.x=0;
    lip.block(bronze,0,.006,0,.009,.004,.046);
    lip.block(bronze,0,.006,-.022,.028,.004,.006);
    lip.block(bronze,.005,.006,.02,.016,.004,.006).rotation.y=.64;
    rim.setEnabled(!!till);
    if(till){
      till.computeWorldMatrix(true);
      rim.position.copyFrom(Vector3.TransformCoordinates(new Vector3(-.14,0,.18),till.getWorldMatrix()));
      rim.position.y=till.getBoundingInfo().boundingBox.maximumWorld.y+.006;
    }
  }else{
    for(const s of [-1,1]){
      lip.block(woodEdge,.44*s,0,0,.088,.26,.92);
      lip.block(woodEdge,0,0,.42*s,.88,.26,.088);
      lip.block(bronze,.44*s,.134,0,.08,.026,.92);
      lip.block(iron,0,.134,.42*s,.8,.026,.08);
    }
    rim.position.set(dock.x,.05,dock.z);
  }
  lip.finish(rim);rim.rotation.y=dock.yaw;
  const rest=rim.position.y;
  return {
    render(t:number,reduced:boolean){
      const lift=ease(t,0,mimic?.78:1.75);
      const bounce=mimic&&!reduced?.38*Math.sin(lift*Math.PI):0;
      eye.position.copyFrom(point);
      eye.position.y-=(mimic?.49:1.584)*(1-lift)-bounce;
      const inspect=mimic?ease(t,.57,1.26)*(1-ease(t,2.4,3.03)):0;
      eye.rotation.set(-.37*(1-lift)+dock.pitch*lift+.37*inspect,dock.yaw,bounce*.26);
      if(mimic){
        const drop=ease(t,.59,1.05),skip=ease(t,1.05,1.43);
        rim.position.y=rest+.69*(1-drop)+.065*Math.sin(Math.PI*skip);
        rim.rotation.x=reduced?0:Math.PI*2*(1-drop)+.7*Math.sin(Math.PI*skip);
      }
      const original=scene.activeCamera;
      try{scene.activeCamera=eye;scene.render();}finally{scene.activeCamera=original;}
    },
    dispose(){eye.dispose();rim.dispose();},
  };
}
