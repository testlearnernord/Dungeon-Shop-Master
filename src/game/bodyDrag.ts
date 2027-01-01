import {Quaternion,Vector3} from "@babylonjs/core/Maths/math.vector.js";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {TettelVisual} from "./tettelVisual.ts";

export const DRAG_LENGTH=1.57;

/** The boots move with the pulling hand. Shoulders trail along the ground,
 * including the shop ramp. Preserve their previous heading through a corner
 * instead of swinging the entire body around the worker on an instantaneous turn. */
export function dragPose(grip:Vector3,yaw:number,ground:(z:number)=>number,previous?:Vector3){
  let dx=Math.sin(yaw),dz=Math.cos(yaw);
  if(previous){
    const x=grip.x-previous.x,z=grip.z-previous.z,d=Math.hypot(x,z);
    if(d>.15&&d<3&&x*dx+z*dz>-.15){
      dx=x/d;dz=z/d;
    }
  }
  const boots=grip.clone();
  boots.y=Math.max(ground(boots.z)+.18,boots.y-.12);
  let length=DRAG_LENGTH,drop=0;
  // Solve the sloped-floor constraint without oscillating at the lip.
  let lo=0,hi=DRAG_LENGTH;
  for(let i=0;i<12;i++){
    drop=Math.max(-1.35,Math.min(1.35,boots.y-ground(boots.z-dz*length)-.19));
    const next=Math.sqrt(DRAG_LENGTH**2-drop**2);
    if(Math.abs(length-next)<.001){length=next;break;}
    if(length>next)hi=length;else lo=length;
    length=i===11?next:(lo+hi)/2;
  }
  const rotation=Quaternion.RotationYawPitchRoll(Math.atan2(dx,dz),-Math.PI/2-Math.atan2(drop,length),0);
  return {boots,rotation,shoulders:new Vector3(boots.x-dx*length,boots.y-drop,boots.z-dz*length)};
}

export type BodyDragPose=ReturnType<typeof dragPose>;
export function createBodyDrag(ground:(z:number)=>number){
  let previous:Vector3|undefined,last:TransformNode|undefined;
  return {
    reset(){previous=last=undefined;},
    sample(worker:TettelVisual,body:TransformNode){
      const grip=worker.dragGrip();
      const pose=dragPose(grip,worker.root.rotation.y,ground,body===last?previous:undefined);
      previous=pose.shoulders;last=body;
      return pose;
    },
  };
}
