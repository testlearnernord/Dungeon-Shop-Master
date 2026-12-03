import test from "node:test";
import assert from "node:assert/strict";
import {Matrix,Vector3} from "@babylonjs/core/Maths/math.vector.js";
import {solveTettelElbow} from "../../src/game/tettelArmPose.ts";
import {tettelCashierReachWeight,sampleTettelMotion} from "../../src/game/tettelMotion.ts";

test("arm pose chooses a reachable outward elbow on the owner's source rig",()=>{
  // Original Tripo mesh dimensions before the runtime 1.65x pivot:
  // left shoulder ~(.14,.79,-.06), right shoulder ~(-.11,.77,-.02)
  for(const [sign,start] of [
    [1,new Vector3(.139,.786,-.057)],
    [-1,new Vector3(-.109,.773,-.015)],
  ] as const){
    const target=new Vector3(sign*.08,.59,.22);
    const elbow=solveTettelElbow(start,target,.19,.188,
      new Vector3(sign,0,0));
    assert(Math.abs(Vector3.Distance(start,elbow)-.19)<.00001);
    assert(Math.abs(Vector3.Distance(elbow,target)-.188)<.00001);
    assert(elbow.x*sign>0,"elbows must stay outside the torso");
    assert(elbow.y<start.y);
    assert(elbow.y>.60);
  }
});
test("cashier reach is bounded, non-looping, and only uses the safe idle animation",()=>{
  for(const t of [-1,0,.08,1.15,10,NaN])assert.equal(tettelCashierReachWeight(t),0);
  assert(tettelCashierReachWeight(.5)>.95);
  assert(tettelCashierReachWeight(.99)>0);
  assert.equal(sampleTettelMotion("cashier",.5).clip,"idle_minimal");
});


test("reflected glTF ancestor maps both local grips to their true world sides",()=>{
  // The target/pole basis must be the imported Armature, NOT its ancestor
  // pivot. A -X glTF conversion mirrors the anatomical left/right world axis.
  const mirror=Matrix.Scaling(-1,1,1);
  const left=Vector3.TransformCoordinates(new Vector3(.08,.59,.22),mirror);
  const right=Vector3.TransformCoordinates(new Vector3(-.08,.59,.22),mirror);
  assert(left.x<0&&right.x>0);
  const leftPole=Vector3.TransformNormal(new Vector3(1,0,0),mirror);
  const rightPole=Vector3.TransformNormal(new Vector3(-1,0,0),mirror);
  assert(leftPole.x<0&&rightPole.x>0);
});


test("compact one-hand carrying and wide carrying have non-overlapping grip targets",async()=>{
  const {
    TETTEL_SMALL_ITEM_GRIP,TETTEL_WIDE_LEFT_GRIP,TETTEL_WIDE_RIGHT_GRIP,
    TETTEL_PAYMENT_RECEIVE,TETTEL_PAYMENT_OFFER,
  }=await import("../../src/game/tettelArmPose.ts");
  assert(TETTEL_SMALL_ITEM_GRIP.x<0);
  assert(TETTEL_WIDE_LEFT_GRIP.x>0);
  assert(TETTEL_WIDE_RIGHT_GRIP.x<0);
  assert(Vector3.Distance(TETTEL_WIDE_LEFT_GRIP,TETTEL_WIDE_RIGHT_GRIP)>.27);
  assert(Vector3.Distance(TETTEL_PAYMENT_RECEIVE,TETTEL_PAYMENT_OFFER)>.28);
  assert(TETTEL_PAYMENT_OFFER.y<.8);
});


test("Tettel scratch holds the wrist outside the real source scalp geometry",async()=>{
  const {tettelScratchTargets,tettelScratchFrame}=await import(
    "../../src/game/tettelArmPose.ts");
  // Source GLB: Head origin, plus outer side/back upper scalp geometry.
  const head=new Vector3(.048,.856,.120);
  const headRest=Matrix.Translation(head.x,head.y,head.z);
  const frame=tettelScratchFrame(headRest,Matrix.Identity());
  const shoulder=new Vector3(.135,.799,-.040);
  const {wrist,fingertips}=tettelScratchTargets(headRest,frame,0);
  assert(wrist.x>.23&&wrist.x<.27,"wrist stays outside the scalp");
  assert(fingertips.x>.13&&fingertips.x<.18,"fingers approach the rear hair");
  assert(fingertips.x<wrist.x);
  assert(wrist.y>.94,"wrist is above the former face-scratch target");
  assert(fingertips.z<.02,"scratch reaches behind the temple");
  assert(Vector3.Distance(shoulder,wrist)<.375,"wrist remains reachable");
  const high=tettelScratchTargets(headRest,frame,.012);
  assert(Math.abs(high.wrist.y-wrist.y-.012)<1e-8);
  // A mirrored rest rig must produce a mirrored scalp offset.
  const mirror=Matrix.Scaling(-1,1,1);
  const mirroredHead=Matrix.Translation(-head.x,head.y,head.z);
  const mirroredFrame=tettelScratchFrame(mirroredHead,mirror);
  const mirrored=tettelScratchTargets(mirroredHead,mirroredFrame,0);
  assert(Math.abs(mirrored.wrist.x+wrist.x)<1e-6);
  assert(Math.abs(mirrored.fingertips.x+fingertips.x)<1e-6);
});


test("source left palm is inward, not the outward-facing back of the hand",async()=>{
  const {tettelPalmTwistRadians,TETTEL_SCRATCH_WRIST_OFFSET,
    TETTEL_SCRATCH_FINGERTIP_OFFSET,TETTEL_APRON_TUG_TARGET
  }=await import("../../src/game/tettelArmPose.ts");
  // Actual bind-pose vectors from the original Tettel GLB: the left palm
  // normal points ~+X (outward) while the scratch needs it toward -X.
  const finger=new Vector3(.076,-.983,.168);
  // The actual palm faces inward (-X); the finger cross is the hand BACK.
  const palm=new Vector3(-.997,-.072,.026);
  const inward=new Vector3(-1,0,0);
  const roll=tettelPalmTwistRadians(finger,palm,inward);
  assert(Math.abs(roll)<.5,"the bind-pose anatomical palm already faces inward");
  const forward=finger.normalizeToNew();
  const normalAfter=Vector3.TransformNormal(palm,
    Matrix.RotationAxis(forward,roll));
  const goal=inward.subtract(forward.scale(Vector3.Dot(inward,forward))).normalize();
  const actual=normalAfter.subtract(forward.scale(Vector3.Dot(normalAfter,forward))).normalize();
  assert(Vector3.Dot(goal,actual)>.99,"palm must face the scalp after wrist roll");
  assert(TETTEL_SCRATCH_WRIST_OFFSET.y>TETTEL_SCRATCH_FINGERTIP_OFFSET.y,
    "wrist is raised above the hair while fingers curl down toward it");
  assert(TETTEL_SCRATCH_WRIST_OFFSET.z<-.09&&
    TETTEL_SCRATCH_FINGERTIP_OFFSET.z<-.09,
    "both targets are behind the former face-level scratch");
  assert(TETTEL_APRON_TUG_TARGET.y<.55);
  assert.equal(tettelPalmTwistRadians(Vector3.Zero(),palm,inward),0);
});


test("reflected glTF hierarchy preserves the true palm orientation",async()=>{
  const {tettelPhysicalPalmNormal}=await import("../../src/game/tettelArmPose.ts");
  // Original GLB left-hand joint bind positions (without the reflected root).
  const wrist=new Vector3(.2677,.4803,-.0338);
  const index=new Vector3(.275,.3609,.0134);
  const pinky=new Vector3(.2729,.3609,-.0683);
  const middle=new Vector3(.2771,.3578,-.0128);
  const source=tettelPhysicalPalmNormal(wrist,index,pinky,middle,false).normalize();
  assert(source.x<-.95,"unreflected physical palm faces toward the torso");
  const mirrored=Matrix.Scaling(-1,1,1);
  const mirrorPoint=(p:Vector3)=>Vector3.TransformCoordinates(p,mirrored);
  const reflected=tettelPhysicalPalmNormal(
    mirrorPoint(wrist),mirrorPoint(index),mirrorPoint(pinky),mirrorPoint(middle),
    mirrored.determinant()<0).normalize();
  assert(reflected.x>.95,"reflected palm normal must face the mirrored torso");
  const expected=Vector3.TransformNormal(source,mirrored).normalize();
  assert(Vector3.Dot(reflected,expected)>.999);
});


test("Tettel's palms-up carry needs forward fingers before its wrist roll",async()=>{
  const {tettelPalmTwistRadians,tettelPhysicalPalmNormal}=await import("../../src/game/tettelArmPose.ts");
  const wrist=new Vector3(.2677,.4803,-.0338),
    middle=new Vector3(.2771,.3578,-.0128),
    index=new Vector3(.275,.3609,.0134),
    pinky=new Vector3(.2729,.3609,-.0683);
  const originalForward=middle.subtract(wrist).normalize();
  const originalPalm=tettelPhysicalPalmNormal(wrist,index,pinky,middle,false).normalize();
  const desiredForward=new Vector3(-.045,-.045,.24).normalize();
  // Pure palm rolling alone cannot point a palm UP when fingers point DOWN.
  assert(Vector3.Dot(originalForward,Vector3.Up())<-.85);
  assert(Math.abs(Vector3.Dot(originalForward,Vector3.Up()))>
    Math.abs(Vector3.Dot(desiredForward,Vector3.Up()))+.6);
  const targetPalm=Vector3.Up();
  const angle=tettelPalmTwistRadians(desiredForward,originalPalm,targetPalm);
  assert(Number.isFinite(angle)&&Math.abs(angle)<=Math.PI);
  const normalAfter=Vector3.TransformNormal(originalPalm,
    Matrix.RotationAxis(desiredForward,angle));
  const project=(v:Vector3)=>v.subtract(desiredForward.scale(Vector3.Dot(v,desiredForward))).normalize();
  assert(Vector3.Dot(project(normalAfter),project(targetPalm))>.99);
  // A mirrored glTF root changes the side, not gravity.
  const mirrored=Matrix.Scaling(-1,1,1);
  const reflectedForward=Vector3.TransformNormal(desiredForward,mirrored);
  assert(reflectedForward.y<0&&reflectedForward.z>0);
});


test("world-up yaw rotates the neck toward the target without side tilting",async()=>{
  const {tettelWorldRotationAxis}=await import("../../src/game/tettelArmPose.ts");
  const reflectedParent=Matrix.Scaling(-1,1,1);
  const worldUp=Vector3.Up(),angle=.48;
  const localAxis=tettelWorldRotationAxis(reflectedParent,worldUp);
  const localForward=Vector3.TransformNormal(new Vector3(0,0,1),
    reflectedParent.clone().invert());
  const rotatedLocal=Vector3.TransformNormal(localForward,Matrix.RotationAxis(localAxis,angle));
  const result=Vector3.TransformNormal(rotatedLocal,reflectedParent);
  const expected=Vector3.TransformNormal(new Vector3(0,0,1),
    Matrix.RotationAxis(worldUp,angle));
  assert(Vector3.Distance(result,expected)<1e-6,
    "mirrored local quaternion must produce the requested WORLD yaw");
  assert(Math.abs(result.y)<1e-6,"yaw may not roll or pitch the look direction");
  const normalParent=Matrix.Identity();
  assert(Vector3.Distance(tettelWorldRotationAxis(normalParent,worldUp),worldUp)<1e-6);
});
test("actual wrist-index-pinky plane identifies the inward palm after mirroring",async()=>{
  const {tettelPhysicalPalmNormal,tettelPalmTwistRadians}=await import(
    "../../src/game/tettelArmPose.ts");
  const wrist=new Vector3(.2677,.4803,-.0338),
    middle=new Vector3(.2771,.3578,-.0128),
    index=new Vector3(.275,.3609,.0134),
    pinky=new Vector3(.2729,.3609,-.0683);
  const palm=tettelPhysicalPalmNormal(wrist,index,pinky,middle,false).normalize();
  const back=Vector3.Cross(index.subtract(pinky),middle.subtract(wrist)).normalize();
  assert(Vector3.Dot(palm,back)<-.999,
    "the prior version pointed the dorsal side toward Tettel's scalp");
  const target=new Vector3(-1,0,0);
  const angle=tettelPalmTwistRadians(middle.subtract(wrist),palm,target);
  assert(Math.abs(angle)<.5,"inward palm needs no 180-degree reversal at rest");
});


test("right-hand source knuckle cross is the palm, unlike the left hand",async()=>{
  const {tettelPhysicalPalmNormal}=await import("../../src/game/tettelArmPose.ts");
  // Actual RightHand/Index1/Pinky1/Middle1 bind positions from the user's GLB.
  const wrist=new Vector3(-.258021,.473355,.025524);
  const index=new Vector3(-.261279,.349523,.072233);
  const pinky=new Vector3(-.276487,.349523,.014662);
  const middle=new Vector3(-.273228,.346264,.046163);
  const rightPalm=tettelPhysicalPalmNormal(wrist,index,pinky,middle,false,-1).normalize();
  assert(rightPalm.x>.95,"the right palm must point inward toward the torso");
  const wronglyFlipped=tettelPhysicalPalmNormal(wrist,index,pinky,middle,false,1).normalize();
  assert(Vector3.Dot(rightPalm,wronglyFlipped)<-.999,
    "one anatomical sign cannot be used for both hands");
  const mirror=Matrix.Scaling(-1,1,1);
  const transform=(v:Vector3)=>Vector3.TransformCoordinates(v,mirror);
  const mirroredPalm=tettelPhysicalPalmNormal(transform(wrist),transform(index),
    transform(pinky),transform(middle),true,-1).normalize();
  assert(Vector3.Dot(mirroredPalm,Vector3.TransformNormal(rightPalm,mirror))>.999,
    "the corrected right palm must still respect mirrored glTF ancestry");
});
test("above-eye attention looks UP; an authored positive nod still looks DOWN",async()=>{
  const {tettelHeadPitchRadians}=await import("../../src/game/tettelArmPose.ts");
  const {sampleTettelAttention}=await import("../../src/game/tettelMotion.ts");
  const attention=sampleTettelAttention(
    {x:0,z:0,yaw:0,headY:1.43},[],{x:0,y:1.7,z:2});
  assert(attention.pitch>0,"player above Tettel supplies positive attention pitch");
  const corrected=tettelHeadPitchRadians(0,attention.pitch);
  assert(corrected<0,"negative world-right rotation raises the face");
  const forward=new Vector3(0,0,1);
  const aimed=Vector3.TransformNormal(forward,Matrix.RotationAxis(Vector3.Right(),corrected));
  assert(aimed.y>0,"head must face upward toward the higher player");
  assert(tettelHeadPitchRadians(.08,0)>.0,
    "positive authored nod retains its prior downward pitch convention");
});


test("bind-derived face forward centers equal left/right look angles",async()=>{
  const {tettelNeutralHeadYaw,tettelCenteredLookYaw,
    TETTEL_BIND_FACE_FORWARD_LOCAL}=await import("../../src/game/tettelArmPose.ts");
  // Column-major idle clip #1 t=.3 world head matrix, measured directly
  // from the owner's original Tripo GLB without any added look-at.
  const idleHead=Matrix.FromValues(
    -.830447,-.2031242,.5187463,0,
    .3160249,.5950747,.7389278,0,
    -.458787,.7775771,-.4299858,0,
    .0469902,.8556975,.0888813,1
  );
  const neutral=tettelNeutralHeadYaw(idleHead,Matrix.Identity());
  assert(neutral>.07&&neutral<.11,"idle facial bias should be about 5 degrees");
  const left=tettelCenteredLookYaw(-.52,neutral,1);
  const right=tettelCenteredLookYaw(.52,neutral,1);
  assert(Math.abs(left+neutral+.52)<1e-5);
  assert(Math.abs(right+neutral-.52)<1e-5,
    "equal gaze angles around body-forward must resolve symmetrically");
  assert.equal(tettelCenteredLookYaw(0,neutral,0),0,
    "unattended idle must remain authored, without a permanent correction");
  assert.equal(tettelCenteredLookYaw(0,neutral,.5),-neutral*.5);
  const mirror=Matrix.Scaling(-1,1,1);
  const mirrored=idleHead.multiply(mirror);
  const reflected=tettelNeutralHeadYaw(mirrored,mirror);
  assert(Math.abs(reflected+neutral)<1e-5,
    "the GLB mirror must invert the source facial bias symmetrically");
  assert(TETTEL_BIND_FACE_FORWARD_LOCAL.length()>.95);
});
test("scratch offsets follow head yaw and palm direction, not the room",async()=>{
  const {tettelScratchFrame,tettelScratchTargets}=await import(
    "../../src/game/tettelArmPose.ts");
  const headRest=Matrix.Translation(.048,.856,.120);
  const frame=tettelScratchFrame(headRest,Matrix.Identity());
  const initial=tettelScratchTargets(headRest,frame,0);
  const rotation=Matrix.RotationY(.42);
  // Rotation is about the head pivot, not the world origin.
  const headTurned=rotation.multiply(headRest);
  const rotated=tettelScratchTargets(headTurned,frame,0);
  const newOrigin=headTurned.getTranslation();
  const oldOrigin=headRest.getTranslation();
  const before=initial.fingertips.subtract(oldOrigin);
  const expected=Vector3.TransformNormal(before,rotation);
  const after=rotated.fingertips.subtract(newOrigin);
  assert(Vector3.Distance(after,expected)<1e-6,
    "fingertips must rotate with the animated head bone");
  assert(Vector3.Dot(rotated.palmInward.normalize(),
    initial.palmInward.normalize())<.999,
    "the established inward palm target must also rotate with the scalp");
});
