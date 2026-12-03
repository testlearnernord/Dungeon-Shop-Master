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
