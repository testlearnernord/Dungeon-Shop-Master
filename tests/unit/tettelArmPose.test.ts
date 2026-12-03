import test from "node:test";
import assert from "node:assert/strict";
import {Vector3} from "@babylonjs/core/Maths/math.vector.js";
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
