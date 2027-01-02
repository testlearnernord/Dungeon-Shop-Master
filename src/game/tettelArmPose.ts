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
  embrace?:number;
  receiveWeight:number;
  offerWeight:number;
  receivePinch:number;
  scratchWeight:number;
  scratchStroke:number;
  apronWeight:number;
  fidgetWeight:number;
  headYaw:number;
  headNod:number;
  headPitch:number;
  /** Faded weight of actual physical player/hero gaze. */
  headAttentionBlend:number;
}
export interface TettelArmPose {
  dragGrip():Vector3;
  wave(blend:number,swing:number):void;
  apply(input:TettelArmInput):number;
}
const UP=new Vector3(0,1,0);
const dot=(a:Vector3,b:Vector3)=>Vector3.Dot(a,b);
const point=(n:TransformNode)=>n.computeWorldMatrix(true).getTranslation();
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));

/** Map a desired world-space rotation axis to Babylon's local quaternion
 * convention. A negative-determinant glTF parent reflects polar vectors
 * but changes the sign of axial vectors (rotation axes). The parity is
 * essential: without it a requested global yaw can become the wrong turn.
 */
/** An upward attention target requires a NEGATIVE world-right rotation;
 * the established positive nod convention remains downward.
 */
export function tettelHeadPitchRadians(nod:number,attentionPitch:number){
  return nod-attentionPitch;
}
/** Measured from the owner GLB's rest Head transform and the original +Z
 * face geometry. Unlike the tilted Mixamo Head bone +Z, this local vector
 * follows the visible face. Safe idle #1 has ~5 degrees of authored yaw.
 */
export const TETTEL_BIND_FACE_FORWARD_LOCAL=
  new Vector3(.39289661,.86803745,-.30355140);
export function tettelNeutralHeadYaw(headWorld:Matrix,rigWorld:Matrix){
  const face=Vector3.TransformNormal(TETTEL_BIND_FACE_FORWARD_LOCAL,headWorld);
  const forward=Vector3.TransformNormal(new Vector3(0,0,1),rigWorld);
  face.y=0;forward.y=0;
  if(face.lengthSquared()<1e-8||forward.lengthSquared()<1e-8)return 0;
  const facing=Math.atan2(face.x,face.z),body=Math.atan2(forward.x,forward.z);
  return Math.atan2(Math.sin(facing-body),Math.cos(facing-body));
}
export function tettelCenteredLookYaw(requestedYaw:number,neutralYaw:number,
  attentionWeight:number){
  const requested=Number.isFinite(requestedYaw)?requestedYaw:0;
  const neutral=Number.isFinite(neutralYaw)?neutralYaw:0;
  const weight=clamp(Number.isFinite(attentionWeight)?attentionWeight:0,0,1);
  // Source idle has a lateral face bias. Counterrotate only during a live
  // gaze, leaving the approved unattended authored pose untouched.
  return clamp(requested-neutral*weight,-.70,.70);
}
export function tettelWorldRotationAxis(parentWorld:Matrix,worldAxis:Vector3){
  const axis=Vector3.TransformNormal(worldAxis,
    parentWorld.clone().invert());
  if(parentWorld.determinant()<0)axis.scaleInPlace(-1);
  return axis.normalize();
}
export function rotateWorldAxis(node:TransformNode,worldAxis:Vector3,angle:number){
  const parent=node.parent as TransformNode|null;
  const original=node.rotationQuaternion;
  if(!parent||!original||!Number.isFinite(angle)||Math.abs(angle)<1e-5)return;
  const localAxis=tettelWorldRotationAxis(parent.computeWorldMatrix(true),worldAxis);
  if(localAxis.lengthSquared()<1e-8)return;
  const delta=Quaternion.RotationAxis(localAxis,angle);
  node.rotationQuaternion=delta.multiply(original).normalize();
  node.computeWorldMatrix(true);
}
/** Keep the neck and head aligned with actual vertical yaw, not the
 * imported Head's tilted local Y/Z. Splitting the angle preserves the
 * hunched silhouette and keeps the neck from snapping into a swivel.
 */
export function applyTettelHeadLook(
  neck:TransformNode|null,head:TransformNode|null,
  rigOrigin:TransformNode,yaw:number,pitch:number,
  attentionBlend=0,
){
  if(!head)return;
  const rigWorld=rigOrigin.computeWorldMatrix(true);
  // Read the freshly sampled authored head BEFORE modifying Neck or Head.
  const neutral=tettelNeutralHeadYaw(head.computeWorldMatrix(true),rigWorld);
  const turn=tettelCenteredLookYaw(yaw,neutral,attentionBlend);
  const nod=clamp(Number.isFinite(pitch)?pitch:0,-.25,.25);
  const forward=Vector3.TransformNormal(new Vector3(0,0,1),rigWorld);
  const horizontal=new Vector3(forward.x,0,forward.z);
  const right=horizontal.lengthSquared()>1e-8
    ?Vector3.Cross(UP,horizontal.normalize()).normalize()
    :new Vector3(1,0,0);
  if(neck){
    rotateWorldAxis(neck,UP,turn*.62);
    rotateWorldAxis(neck,right,nod*.25);
  }
  rotateWorldAxis(head,UP,turn*(neck?.38:1));
  rotateWorldAxis(head,right,nod*(neck?.75:1));
}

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
export function aimBone(node:TransformNode,target:Vector3,weight:number){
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
export function findArm(nodes:readonly TransformNode[],side:"Left"|"Right"):Arm|null{
  const find=(part:string)=>nodes.find(n=>n.name.endsWith("mixamorig:"+side+part));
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
export const TETTEL_SCRATCH_WRIST_OFFSET=new Vector3(.200,.100,-.115);
export const TETTEL_SCRATCH_FINGERTIP_OFFSET=new Vector3(.110,.055,-.120);
/** The apron is near the belt line, below the head and outside the chest.
 * Use only a partial single-arm pose: this is an idle character beat, not
 * another work service or a physically attached cloth simulation. */
export const TETTEL_APRON_TUG_TARGET=new Vector3(-.13,.46,.15);
/** This rig's index-to-pinky cross finger-forward normal describes the
 * BACK of the hand. The actual palm faces the opposite direction. Earlier
 * animation versions mistakenly used the back normal as the palm, which
 * produced a visible outward-facing wave instead of scratching.
 * This source rig's RIGHT-hand knuckle cross is already palm-facing (+X),
 * unlike the LEFT-hand knuckle cross, which describes the back (+X).
 * Reflection changes the cross-product parity as well; account for BOTH
 * handedness and anatomical side before aiming a wrist.
 */
export function tettelPhysicalPalmNormal(
  wrist:Vector3,index:Vector3,pinky:Vector3,middle:Vector3,
  mirroredRig:boolean,side:1|-1=1,
):Vector3{
  const knuckleCross=Vector3.Cross(index.subtract(pinky),middle.subtract(wrist));
  const anatomicalSign=side===1?-1:1;
  return knuckleCross.scale(anatomicalSign*(mirroredRig?-1:1));
}
export function tettelPalmTwistRadians(
  fingerForward:Vector3,palmNormal:Vector3,targetNormal:Vector3,
):number{
  if(fingerForward.lengthSquared()<1e-8)return 0;
  const forward=fingerForward.normalizeToNew();
  const project=(v:Vector3)=>v.subtract(forward.scale(Vector3.Dot(v,forward)));
  const current=project(palmNormal),target=project(targetNormal);
  if(current.lengthSquared()<1e-8||target.lengthSquared()<1e-8)return 0;
  current.normalize();target.normalize();
  return Math.atan2(Vector3.Dot(Vector3.Cross(current,target),forward),
    Vector3.Dot(current,target));
}
/** Source GLB: the upper side/back scalp has hair at roughly
 * (x=.15,y=.91,z=-.03). Convert those offsets into Head LOCAL space
 * at bind pose, then follow the animated Head frame through any yaw/pitch.
 */
export interface TettelScratchFrame{
  readonly wrist:Vector3;
  readonly fingertips:Vector3;
  readonly vertical:Vector3;
  readonly palmInward:Vector3;
}
export function tettelScratchFrame(headRest:Matrix,rigRest:Matrix):TettelScratchFrame{
  const inverse=headRest.clone().invert();
  const toHead=(source:Vector3)=>Vector3.TransformNormal(
    Vector3.TransformNormal(source,rigRest),inverse);
  return {
    wrist:toHead(TETTEL_SCRATCH_WRIST_OFFSET),
    fingertips:toHead(TETTEL_SCRATCH_FINGERTIP_OFFSET),
    vertical:toHead(new Vector3(0,1,0)),
    palmInward:toHead(new Vector3(-1,0,0)),
  };
}
export function tettelScratchTargets(headPose:Matrix,
  frame:TettelScratchFrame,stroke:number){
  const origin=headPose.getTranslation();
  const shift=frame.vertical.scale(clamp(stroke,-.016,.016));
  const target=(offset:Vector3)=>origin.add(
    Vector3.TransformNormal(offset.add(shift),headPose));
  return {
    wrist:target(frame.wrist),
    fingertips:target(frame.fingertips),
    palmInward:Vector3.TransformNormal(frame.palmInward,headPose),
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

export function orientRigPalm(rigOrigin:TransformNode,arm:Arm,targetNormal:Vector3,blend:number,
  desiredFingertipDirection?:Vector3){
  const index=arm.fingerRoots.find(n=>n.name.endsWith("Index1"));
  const pinky=arm.fingerRoots.find(n=>n.name.endsWith("Pinky1"));
  const middle=arm.fingerRoots.find(n=>n.name.endsWith("Middle1"));
  const parent=arm.hand.parent as TransformNode|null;
  if(!index||!pinky||!middle||!parent||!arm.hand.rotationQuaternion||
    blend<=.001)return 0;
  const parentInverse=parent.computeWorldMatrix(true).clone().invert();
  // A palm cannot point UP if its fingers still hang DOWN. First pitch
  // the existing wrist so fingers extend over the carried object.
  if(desiredFingertipDirection){
    const forward=point(middle).subtract(point(arm.hand));
    const sourceLocal=Vector3.TransformNormal(forward,parentInverse);
    const targetLocal=Vector3.TransformNormal(desiredFingertipDirection,parentInverse);
    if(sourceLocal.lengthSquared()>1e-8&&targetLocal.lengthSquared()>1e-8){
      const correction=alignDirections(sourceLocal,targetLocal);
      const eased=Quaternion.Slerp(Quaternion.Identity(),correction,clamp(blend,0,1));
      arm.hand.rotationQuaternion=eased.multiply(arm.hand.rotationQuaternion).normalize();
      arm.hand.computeWorldMatrix(true);
    }
  }
  const wrist=point(arm.hand),forwardWorld=point(middle).subtract(wrist);
  const rigWorld=rigOrigin.computeWorldMatrix(true);
  const palmWorld=tettelPhysicalPalmNormal(wrist,point(index),point(pinky),
    point(middle),rigWorld.determinant()<0,arm.side);
  const forwardLocal=Vector3.TransformNormal(forwardWorld,parentInverse);
  const palmLocal=Vector3.TransformNormal(palmWorld,parentInverse);
  const targetLocal=Vector3.TransformNormal(targetNormal,parentInverse);
  const angle=tettelPalmTwistRadians(forwardLocal,palmLocal,targetLocal);
  if(forwardLocal.lengthSquared()<1e-8)return 0;
  const correction=Quaternion.RotationAxis(forwardLocal.normalize(),
    angle*clamp(blend,0,1));
  arm.hand.rotationQuaternion=correction.multiply(arm.hand.rotationQuaternion).normalize();
  arm.hand.computeWorldMatrix(true);
  return Math.abs(angle);
}

export function reachRigWrist(arm:Arm,goal:Vector3,pole:Vector3,blend=1){
  const shoulder=point(arm.upper),oldElbow=point(arm.fore),oldHand=point(arm.hand);
  const upperLength=Vector3.Distance(shoulder,oldElbow);
  const foreLength=Vector3.Distance(oldElbow,oldHand);
  if(upperLength<.05||foreLength<.05)return Infinity;
  const elbow=solveTettelElbow(shoulder,goal,upperLength,foreLength,pole);
  aimBone(arm.upper,elbow,blend);
  aimBone(arm.fore,goal,blend);
  return Vector3.Distance(point(arm.hand),goal);
}

export function createTettelArmPose(
  nodes:readonly TransformNode[],rigOrigin:TransformNode,
):TettelArmPose|null{
  const left=findArm(nodes,"Left"),right=findArm(nodes,"Right");
  if(!left||!right)return null;
  const head=nodes.find(node=>node.name==="mixamorig:Head")??null;
  const neck=nodes.find(node=>node.name==="mixamorig:Neck")??null;
  // This loader constructs the pose BEFORE starting authored clips.
  const scratchFrame=head?tettelScratchFrame(head.computeWorldMatrix(true),
    rigOrigin.computeWorldMatrix(true)):null;
  const palmUp=(arm:Arm,blend:number)=>{
    // Shallow tray: actual fingertips forward, physical palm toward world UP.
    // The true Armature root preserves Babylon's mirrored source coordinates.
    const sourceForward=new Vector3(-arm.side*.045,-.045,.24);
    const desired=Vector3.TransformNormal(sourceForward,
      rigOrigin.computeWorldMatrix(true));
    return orientRigPalm(rigOrigin,arm,UP,blend,desired);
  };
  const aim=(arm:Arm,localTarget:Vector3,blend:number)=>{
    if(blend<=.001)return 0;
    // The true Armature origin sits BELOW Babylon's reflected glTF root.
    // These grip targets are in source-rig coordinates, not pivot coordinates.
    const matrix=rigOrigin.computeWorldMatrix(true);
    const goal=Vector3.TransformCoordinates(localTarget,matrix);
    const pole=Vector3.TransformNormal(new Vector3(arm.side,0,0),matrix).normalize();
    return reachRigWrist(arm,goal,pole,blend);
  };
  return {
    dragGrip:()=>point(right.hand),
    wave(blend,swing){
      const matrix=rigOrigin.computeWorldMatrix(true);
      aim(right,new Vector3(-.34+.055*swing,.92,.19),blend);
      orientRigPalm(rigOrigin,right,Vector3.TransformNormal(new Vector3(0,0,1),matrix),blend,
        Vector3.TransformNormal(new Vector3(.38*swing,1,0),matrix));
    },
    apply(input:TettelArmInput){
      const carry=clamp(input.carryWeight,0,1);
      const receive=clamp(input.receiveWeight,0,1);
      const offer=clamp(input.offerWeight,0,1);
      const scratch=clamp(input.scratchWeight,0,1);
      const apron=clamp(input.apronWeight,0,1);
      const fidget=clamp(input.fidgetWeight,0,1);
      // The sampled authored animation remains the starting point each frame.
      // No extra animation group ever owns these joint transforms.
      applyTettelHeadLook(neck,head,rigOrigin,
        input.headYaw,tettelHeadPitchRadians(input.headNod,input.headPitch),
        input.headAttentionBlend);
      if(input.embrace){
        const weight=clamp(input.embrace,0,1);
        return Math.max(...[left,right].map(arm=>
          aim(arm,new Vector3(arm.side*(.39-.23*weight),.736,.36),weight)));
      }
      if(carry>.001){
        if(input.carryStyle==="one-hand"){
          const error=aim(right,TETTEL_SMALL_ITEM_GRIP,carry);
          palmUp(right,carry);
          curlFingers(right,.18*carry);
          return error;
        }
        if(input.carryStyle==="drag"){
          // Reach down and back alongside the hip. Leave his other arm
          // counterbalancing the pull in the authored walk.
          const error=aim(right,new Vector3(-.205,.39,-.19),carry);
          curlFingers(right,.43*carry);
          return error;
        }
        if(input.carryStyle==="two-hand"){
          const error=Math.max(
            aim(left,TETTEL_WIDE_LEFT_GRIP,carry),
            aim(right,TETTEL_WIDE_RIGHT_GRIP,carry));
          palmUp(left,carry);
          palmUp(right,carry);
          curlFingers(left,.16*carry);
          curlFingers(right,.16*carry);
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
      if(scratch>.001&&head&&scratchFrame){
        // Raise the wrist and move behind the temple; the fingertips land
        // near the rear-upper hair rather than the face. Both anchors and
        // the approved inward-facing palm follow the moving skull.
        const rigWorld=rigOrigin.computeWorldMatrix(true);
        const {wrist,fingertips,palmInward}=tettelScratchTargets(
          head.computeWorldMatrix(true),scratchFrame,input.scratchStroke);
        const localWrist=Vector3.TransformCoordinates(wrist,
          rigWorld.clone().invert());
        const error=aim(left,localWrist,scratch);
        aimBone(left.hand,fingertips,scratch*.82);
        orientRigPalm(rigOrigin,left,palmInward,scratch*.93);
        curlFingers(left,.17*scratch);
        return error;
      }
      if(apron>.001){
        const error=aim(right,TETTEL_APRON_TUG_TARGET,apron*.65);
        curlFingers(right,.11*apron);
        return error;
      }
      if(fidget>.001)curlFingers(right,.12*fidget);
      return 0;
    },
  };
}
