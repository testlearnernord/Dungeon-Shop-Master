import {Matrix,Quaternion,Vector3} from "@babylonjs/core/Maths/math.vector.js";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import type {HqHeroAction} from "./hqHeroActions.ts";

export type HqHeadSteeringReport=Readonly<{mode:"rest"|"applied"|"unreachable"|"unsupported";yaw:number;pitch:number;angle:number}>;
const rest:HqHeadSteeringReport={mode:"rest",yaw:0,pitch:0,angle:0};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export const HQ_HEAD_YAW_LIMIT=.36;
export const HQ_HEAD_PITCH_LIMIT=.22;
/** Do not interfere with contact-critical attack, defense, death, grapple
 * or hand-to-item poses. Eyes remain available through their own policy. */
export function hqHeadActionGain(action:HqHeroAction):number{
  switch(action){
    case "shop.conversation":case "shop.request.attention":case "dungeon.party.gesture":return .65;
    case "shop.checkout.wait":case "shop.checkout.paid":case "shop.wait":case "hero.idle":return .55;
    case "shop.inspect":return .46;
    case "hero.walk":case "hero.run":case "shop.carry.one_hand":case "shop.carry.two_hand":return .25;
    case "combat.idle":return .35;
    default:return 0;
  }
}
export function hqHeadAngles(x:number,y:number,z:number,gain:number){
  if(![x,y,z,gain].every(Number.isFinite)||z<=.015||gain<=0)return null;
  const g=clamp(gain,0,1);
  return {yaw:clamp(Math.atan2(x,z)*g,-HQ_HEAD_YAW_LIMIT,HQ_HEAD_YAW_LIMIT),
    pitch:clamp(Math.atan2(y,Math.hypot(x,z))*g,-HQ_HEAD_PITCH_LIMIT,HQ_HEAD_PITCH_LIMIT)};
}
/** Actor-local additive correction to the real linked Head joint.
 * Reconstruct against the unmodified sampled animation on every update;
 * never accumulate offsets, rotate authoritative roots, or edit tracks.
 * The bind-mesh axes are transformed through actual skin and mesh matrices
 * into the joint parent's space, including imported rig orientation. */
export class HqHeadSteering{
  private readonly node;
  private baseline:Quaternion|null=null;
  private applied:Quaternion|null=null;
  private current:HqHeadSteeringReport=rest;
  private readonly actor:HqHeroActor;
  private readonly index:number;
  private readonly eyeCenter:Vector3;
  constructor(actor:HqHeroActor,index:number,eyeCenter:Vector3){
    this.actor=actor;this.index=index;this.eyeCenter=eyeCenter;
    this.node=actor.skeleton.bones.find(b=>b.getIndex()===index)?.getTransformNode()??null;
  }
  get report(){return this.applied&&!this.matches()?rest:this.current;}
  private matches(){
    const q=this.node?.rotationQuaternion;
    return !!(q&&this.applied&&Math.abs(Quaternion.Dot(q,this.applied))>1-1e-8);
  }
  needsRefresh(){return !!this.applied&&!this.matches();}
  clear():void{
    if(this.baseline&&this.node?.rotationQuaternion&&this.matches()){
      this.node.rotationQuaternion.copyFrom(this.baseline);
      this.node.computeWorldMatrix(true);
      this.actor.skeleton.prepare(true);
    }
    this.baseline=null;this.applied=null;this.current=rest;
  }
  apply(world:readonly [number,number,number]|undefined,gain:number):HqHeadSteeringReport{
    this.clear();
    if(!world||!Number.isFinite(gain)||gain<=0)return this.current;
    const node=this.node,base=node?.rotationQuaternion;
    if(!node||!base||!node.parent){this.current={...rest,mode:"unsupported"};return this.current;}
    if(!world.every(Number.isFinite)){this.current={...rest,mode:"unreachable"};return this.current;}
    const source=this.actor.mesh,skeleton=this.actor.skeleton;
    skeleton.prepare(true);
    const matrices=skeleton.getTransformMatrices(source);
    if(!matrices||matrices.length<(this.index+1)*16){this.current={...rest,mode:"unsupported"};return this.current;}
    const skin=Matrix.FromArray(matrices,this.index*16),meshWorld=source.computeWorldMatrix(true);
    const combined=skin.multiply(meshWorld);
    if(Math.abs(combined.determinant())<1e-10){this.current={...rest,mode:"unsupported"};return this.current;}
    const local=Vector3.TransformCoordinates(new Vector3(...world),combined.clone().invert()).subtract(this.eyeCenter);
    const angles=hqHeadAngles(local.x,local.y,local.z,gain);
    if(!angles){this.current={...rest,mode:"unreachable"};return this.current;}
    const {yaw,pitch}=angles;
    node.parent.computeWorldMatrix(true);
    const parent=node.parent.getWorldMatrix();
    if(Math.abs(parent.determinant())<1e-10){this.current={...rest,mode:"unsupported"};return this.current;}
    const toParent=combined.multiply(parent.clone().invert());
    const from=Vector3.TransformNormal(new Vector3(0,0,1),toParent).normalize();
    const to=Vector3.TransformNormal(new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),toParent).normalize();
    const axis=Vector3.Cross(from,to),angle=Math.acos(clamp(Vector3.Dot(from,to),-1,1));
    if(!Number.isFinite(angle)||angle<.0005||axis.lengthSquared()<1e-12)return this.current;
    const delta=Quaternion.RotationAxis(axis.normalize(),Math.min(.43,angle));
    this.baseline=base.clone();this.applied=delta.multiply(this.baseline).normalize();
    base.copyFrom(this.applied);
    node.computeWorldMatrix(true);skeleton.prepare(true);
    this.current={mode:"applied",yaw,pitch,angle:Math.min(.43,angle)};
    return this.current;
  }
}
