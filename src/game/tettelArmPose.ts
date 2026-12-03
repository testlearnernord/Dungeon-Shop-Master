import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Quaternion,Vector3,type Matrix} from "@babylonjs/core/Maths/math.vector.js";
import type {TettelCarryStyle} from "./tettelMotion.ts";

/** Presentation-only two-bone arm adjustment on the imported 66-joint rig.
 * The authored walk still drives hips, feet, shoulders, spine, and fingers.
 * Only the two upper-arm and forearm joints are adjusted after sampling it.
 * No object, inventory or work-state authority exists in this module.
 */
type Arm={
  upper:TransformNode;fore:TransformNode;hand:TransformNode;side:1|-1;
  fingerRoots:readonly TransformNode[];
};
export interface TettelArmInput {
  carryStyle:TettelCarryStyle;
  carryWeight:number;
  receiveWeight:number;
  offerWeight:number;
  receivePinch:number;
  scratchWeight:number;
  scratchStroke:number;
  headYaw:number;
  headNod:number;
}
export interface TettelArmPose {
  apply(input:TettelArmInput):number;
}
const UP=new Vector3(0,1,0);
const dot=(a:Vector3,b:Vector3)=>Vector3.Dot(a,b);
const point=(n:TransformNode)=>n.computeWorldMatrix(true).getTranslation();
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));

/** Geometrically correct elbow goal for two connected segments. The pole
 * keeps elbows outside the torso instead of letting the solver flip inward.
 */
export function solveTettelElbow(
  shoulder:Vector3,target:Vector3,upperLength:number,foreLength:number,
  poleDirection:Vector3,
):Vector3{
  const offset=target.subtract(shoulder);
  const reach=offset.length();
  if(reach<1e-5||upperLength<1e-5||foreLength<1e-5)
    return shoulder.add(new Vector3(0,-upperLength,0));
  const toward=offset.scale(1/reach);
  const d=clamp(reach,Math.abs(upperLength-foreLength)+1e-5,
    upperLength+foreLength-1e-5);
  const along=(upperLength*upperLength-foreLength*foreLength+d*d)/(2*d);
  const height=Math.sqrt(Math.max(0,upperLength*upperLength-along*along));
  let pole=poleDirection.subtract(toward.scale(dot(poleDirection,toward)));
  if(pole.lengthSquared()<1e-8){
    pole=Vector3.Cross(toward,new Vector3(0,0,1));
    if(pole.lengthSquared()<1e-8)pole=Vector3.Cross(toward,UP);
  }
  pole.normalize();
  return shoulder.add(toward.scale(along)).add(pole.scale(height));
}
function alignDirections(from:Vector3,to:Vector3):Quaternion{
  const a=from.normalizeToNew(),b=to.normalizeToNew();
  const cosine=clamp(dot(a,b),-1,1);
  if(cosine>.999999)return Quaternion.Identity();
  if(cosine<-.999999){
    let axis=Vector3.Cross(a,UP);
    if(axis.lengthSquared()<1e-8)axis=Vector3.Cross(a,new Vector3(1,0,0));
    return Quaternion.RotationAxis(axis.normalize(),Math.PI);
  }
  const cross=Vector3.Cross(a,b);
  return new Quaternion(cross.x,cross.y,cross.z,1+cosine).normalize();
}
function aimBone(node:TransformNode,target:Vector3,weight:number){
  const parent=node.parent as TransformNode|null;
  const original=node.rotationQuaternion;
  if(!parent||!original||weight<=0)return;
  const world=node.computeWorldMatrix(true);
  const axis=Vector3.TransformNormal(UP,world).normalize();
  const direction=target.subtract(world.getTranslation());
  if(direction.lengthSquared()<1e-10)return;
  // Babylon's glTF conversion uses a reflected ancestor when the scene is
  // left-handed. Decomposing that world matrix into a Quaternion drops its
  // mirror. Work in the bone's real parent-local basis instead.
  const inverseParent=parent.computeWorldMatrix(true).clone().invert();
  const localAxis=Vector3.TransformNormal(axis,inverseParent);
  const localDirection=Vector3.TransformNormal(direction,inverseParent);
  const localDelta=alignDirections(localAxis,localDirection);
  const final=localDelta.multiply(original);
  node.rotationQuaternion=Quaternion.Slerp(original,final,clamp(weight,0,1)).normalize();
  node.computeWorldMatrix(true);
}
function findArm(nodes:readonly TransformNode[],side:"Left"|"Right"):Arm|null{
  const find=(part:string)=>nodes.find(n=>n.name==="mixamorig:"+side+part);
  const upper=find("Arm"),fore=find("ForeArm"),hand=find("Hand");
  const fingerRoots=["Index1","Middle1","Ring1","Pinky1","Thumb1"]
    .map(part=>find("Hand"+part)).filter((n):n is TransformNode=>!!n);
  return upper&&fore&&hand?
    {upper,fore,hand,side:side==="Left"?1:-1,fingerRoots}:null;
}
/** Source-rig coordinates before the 1.65m visual pivot scaling.
 * Small merchandise rests in one hand; large merchandise uses separated
 * grips outside the torso rather than crossing both palms at its center.
 */
export const TETTEL_SMALL_ITEM_GRIP=new Vector3(-.075,.605,.22);
export const TETTEL_WIDE_LEFT_GRIP=new Vector3(.145,.595,.23);
export const TETTEL_WIDE_RIGHT_GRIP=new Vector3(-.145,.595,.23);
export const TETTEL_PAYMENT_RECEIVE=new Vector3(-.15,.62,.27);
export const TETTEL_PAYMENT_OFFER=new Vector3(.155,.60,.27);
/** Derived from the original checked-in Tettel GLB's rest-pose geometry:
 * head bone at roughly x=.048, head-weighted scalp ends near x=.145.
 * The old +.102 wrist offset placed the HAND ROOT virtually inside the
 * scalp (x~.150), leaving no room for fingers or the palm.
 * Keep the wrist ~.138 outside the mesh and direct the fingertips toward
 * a point ~.038 outside the hair; the hand is not an IK collision proxy.
 */
export const TETTEL_SCRATCH_WRIST_OFFSET=new Vector3(.235,.040,.006);
export const TETTEL_SCRATCH_FINGERTIP_OFFSET=new Vector3(.135,.045,.009);
/** Rig-local outward displacement, transformed through the full mirrored
 * Armature matrix just like the carrying grips. Each target follows the
 * actual animated Head joint, not the static body origin. */
export function tettelScratchTargets(headWorld:Vector3,rigWorld:Matrix,stroke:number){
  const shift=clamp(stroke,-.016,.016);
  const target=(offset:Vector3)=>headWorld.add(Vector3.TransformNormal(
    new Vector3(offset.x,offset.y+shift,offset.z),rigWorld));
  return {
    wrist:target(TETTEL_SCRATCH_WRIST_OFFSET),
    fingertips:target(TETTEL_SCRATCH_FINGERTIP_OFFSET),
  };
}
function curlFingers(arm:Arm,amount:number){
  const curl=clamp(amount,0,.48);
  if(curl<.001)return;
  // The left and right Mixamo hand roots mirror their local flexion sign.
  for(const finger of arm.fingerRoots){
    const original=finger.rotationQuaternion;
    if(!original)continue;
    const adjustment=Quaternion.RotationAxis(new Vector3(1,0,0),
      curl*(arm.side===1?-1:1)*(finger.name.endsWith("Thumb1")?.6:1));
    finger.rotationQuaternion=original.multiply(adjustment).normalize();
  }
}

export function createTettelArmPose(
  nodes:readonly TransformNode[],rigOrigin:TransformNode,
):TettelArmPose|null{
  const left=findArm(nodes,"Left"),right=findArm(nodes,"Right");
  if(!left||!right)return null;
  const head=nodes.find(node=>node.name==="mixamorig:Head");
  const aim=(arm:Arm,localTarget:Vector3,blend:number)=>{
    if(blend<=.001)return 0;
    // The true Armature origin sits BELOW Babylon's reflected glTF root.
    // These grip targets are in source-rig coordinates, not pivot coordinates.
    const matrix=rigOrigin.computeWorldMatrix(true);
    const goal=Vector3.TransformCoordinates(localTarget,matrix);
    const pole=Vector3.TransformNormal(new Vector3(arm.side,0,0),matrix).normalize();
    const shoulder=point(arm.upper),oldElbow=point(arm.fore),oldHand=point(arm.hand);
    const upperLength=Vector3.Distance(shoulder,oldElbow);
    const foreLength=Vector3.Distance(oldElbow,oldHand);
    if(upperLength<.05||foreLength<.05)return Infinity;
    const elbow=solveTettelElbow(shoulder,goal,upperLength,foreLength,pole);
    aimBone(arm.upper,elbow,blend);
    aimBone(arm.fore,goal,blend);
    return Vector3.Distance(point(arm.hand),goal);
  };
  return {
    apply(input:TettelArmInput){
      const carry=clamp(input.carryWeight,0,1);
      const receive=clamp(input.receiveWeight,0,1);
      const offer=clamp(input.offerWeight,0,1);
      const scratch=clamp(input.scratchWeight,0,1);
      // The sampled authored animation remains the starting point each frame.
      // No extra animation group ever owns these joint transforms.
      if(head?.rotationQuaternion){
        const rotation=Quaternion.RotationYawPitchRoll(
          clamp(input.headYaw,-.12,.12),clamp(input.headNod,-.10,.10),0);
        head.rotationQuaternion=head.rotationQuaternion.multiply(rotation).normalize();
        head.computeWorldMatrix(true);
      }
      if(carry>.001){
        if(input.carryStyle==="one-hand"){
          const error=aim(right,TETTEL_SMALL_ITEM_GRIP,carry);
          curlFingers(right,.27*carry);
          return error;
        }
        if(input.carryStyle==="two-hand"){
          const error=Math.max(
            aim(left,TETTEL_WIDE_LEFT_GRIP,carry),
            aim(right,TETTEL_WIDE_RIGHT_GRIP,carry));
          curlFingers(left,.22*carry);
          curlFingers(right,.22*carry);
          return error;
        }
      }
      if(receive>.001||offer>.001){
        const error=Math.max(
          aim(right,TETTEL_PAYMENT_RECEIVE,receive),
          aim(left,TETTEL_PAYMENT_OFFER,offer));
        curlFingers(right,.37*clamp(input.receivePinch,0,1));
        // The second hand is open for giving change / a receipt.
        curlFingers(left,.08*offer);
        return error;
      }
      if(scratch>.001&&head){
        // The wrist stays CLEAR of the head: only the fingers should
        // approach the scalp. Earlier code aimed the wrist straight into
        // Tettel's face and the entire palm disappeared into the mesh.
        const rigWorld=rigOrigin.computeWorldMatrix(true);
        const {wrist,fingertips}=tettelScratchTargets(
          point(head),rigWorld,input.scratchStroke);
        const localWrist=Vector3.TransformCoordinates(wrist,
          rigWorld.clone().invert());
        const error=aim(left,localWrist,scratch);
        // Turn the hand itself so fingers point toward the outside of the
        // hair, rather than punching the whole fist through the head.
        aimBone(left.hand,fingertips,scratch*.82);
        curlFingers(left,.09*scratch);
        return error;
      }
      return 0;
    },
  };
}
