import {Quaternion,Vector3} from "@babylonjs/core/Maths/math.vector.js";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Skeleton} from "@babylonjs/core/Bones/skeleton";
import {HqHeroSockets,hqTwoHandSpearFrame} from "./hqHeroSockets.ts";

const SIDES=["Right","Left"] as const;
type Side=typeof SIDES[number];
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export const HQ_SPEAR_WRIST_LIMIT=Math.PI/3;
/** Fade through perpendicular palms instead of a hard sign-choice jump.
 * Conservative correction, not full finger/arm IK. */
export function hqSpearWristDelta(from:Vector3,to:Vector3):Quaternion{
  if(from.lengthSquared()<1e-10||to.lengthSquared()<1e-10)return Quaternion.Identity();
  const a=from.normalizeToNew(),b=to.normalizeToNew(),d=clamp(Vector3.Dot(a,b),-1,1);
  if(d<0)b.negateInPlace();
  const x=clamp(Math.abs(d)/.2,0,1),fade=x*x*(3-2*x);
  const axis=Vector3.Cross(a,b),angle=Math.min(Math.acos(Math.abs(d)),HQ_SPEAR_WRIST_LIMIT)*fade;
  return angle>1e-6&&axis.lengthSquared()>1e-12?Quaternion.RotationAxis(axis.normalize(),angle):Quaternion.Identity();
}
export type HqSpearGripReport=Readonly<{before:readonly number[];after:readonly number[];angles:readonly number[];accepted:boolean;separation:number}>;
/** Only for the actual spear thrust. Restore actor-local corrections before
 * the next sampled animation and never overwrite a freshly authored pose. */
export class HqSpearSteering{
  private readonly nodes:Record<Side,TransformNode>;
  private readonly sockets:HqHeroSockets;
  private baseline:Quaternion[]|null=null;
  private applied:Quaternion[]|null=null;
  private current:HqSpearGripReport|null=null;
  constructor(skeleton:Skeleton,sockets:HqHeroSockets){
    this.sockets=sockets;
    const hand=(side:Side)=>{
      const node=skeleton.bones.find(b=>b.name==="mixamorig:"+side+"Hand")?.getTransformNode();
      if(!node||!node.parent||!node.rotationQuaternion)throw Error("Missing linked spear wrist "+side);
      return node;
    };
    this.nodes={Right:hand("Right"),Left:hand("Left")};
  }
  get report(){return this.current;}
  private matches(i:number){
    const q=this.nodes[SIDES[i]].rotationQuaternion;
    return !!(q&&this.applied&&Math.abs(Quaternion.Dot(q,this.applied[i]))>1-1e-8);
  }
  clear():void{
    if(this.baseline)for(let i=0;i<2;i++)if(this.matches(i)){
      const node=this.nodes[SIDES[i]];node.rotationQuaternion!.copyFrom(this.baseline[i]);node.computeWorldMatrix(true);
    }
    this.baseline=null;this.applied=null;this.current=null;
  }
  private sample(){
    const right=this.sockets.hand("Right"),left=this.sockets.hand("Left");
    if(!right||!left)return null;
    const shaft=hqTwoHandSpearFrame(right,left);if(!shaft)return null;
    return {right,left,shaft,alignment:[Math.abs(Vector3.Dot(shaft.axis,right.axis)),Math.abs(Vector3.Dot(shaft.axis,left.axis))],separation:Vector3.Distance(right.center,left.center)};
  }
  apply():void{
    if(this.applied&&this.matches(0)&&this.matches(1))return;
    this.clear();const before=this.sample();if(!before)return;
    const baseline=SIDES.map(side=>this.nodes[side].rotationQuaternion!.clone());
    const angles:number[]=[];
    for(const side of SIDES){
      const current=this.sample(),node=this.nodes[side],parent=node.parent;
      if(!current||!parent){angles.push(0);continue;}
      parent.computeWorldMatrix(true);
      const inverse=parent.getWorldMatrix().clone().invert();
      const palm=side==="Right"?current.right:current.left;
      const delta=hqSpearWristDelta(Vector3.TransformNormal(palm.axis,inverse),Vector3.TransformNormal(current.shaft.axis,inverse));
      node.rotationQuaternion!.copyFrom(delta.multiply(node.rotationQuaternion!).normalize());
      node.computeWorldMatrix(true);
      angles.push(2*Math.acos(clamp(Math.abs(delta.w),0,1)));
    }
    this.baseline=baseline;this.applied=SIDES.map(side=>this.nodes[side].rotationQuaternion!.clone());
    const end=this.sample(),accepted=!!end&&end.separation>.02&&Math.min(...end.alignment)>=Math.min(...before.alignment)-.015&&end.alignment.reduce((a,b)=>a+b,0)>=before.alignment.reduce((a,b)=>a+b,0)-.015;
    if(!accepted){
      this.clear();this.baseline=baseline;this.applied=baseline.map(q=>q.clone());
      this.current={before:before.alignment,after:before.alignment,angles:[0,0],accepted:false,separation:before.separation};
    }else this.current={before:before.alignment,after:end!.alignment,angles,accepted:true,separation:end!.separation};
  }
}
