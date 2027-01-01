import test from "node:test";
import assert from "node:assert/strict";
import {Vector3} from "@babylonjs/core/Maths/math.vector.js";
import {dragPose,DRAG_LENGTH} from "../../src/game/bodyDrag.ts";

test("Tettel keeps the shoulders on the floor and the boots at his wrist on both ramp headings",()=>{
  const floor=(z:number)=>Math.max(-4.4,Math.min(0,(z+12.1)*.55));
  for(const z of [-8,-12,-15,-19,-22])for(const yaw of [0,Math.PI,Math.PI/2]){
    const grip=new Vector3(1,floor(z)+.76,z);
    const {boots,shoulders,rotation}=dragPose(grip,yaw,floor);
    assert.ok(Math.abs(shoulders.y-floor(shoulders.z)-.19)<.012);
    assert.ok(Math.abs(Vector3.Distance(boots,shoulders)-DRAG_LENGTH)<1e-5);
    const projected=new Vector3(0,DRAG_LENGTH,0).applyRotationQuaternion(rotation).add(boots);
    assert.ok(Vector3.Distance(projected,shoulders)<1e-5);
    assert.equal(boots.y,grip.y-.12);
  }
});

test("a corner pulls the trailing shoulders gradually and a teleport discards stale heading",()=>{
  const floor=()=>0,grip=new Vector3(0,.63,0);
  const a=dragPose(grip,0,floor);
  const b=dragPose(new Vector3(.1,.63,0),Math.PI/2,floor,a.shoulders);
  assert.ok(Vector3.Distance(a.shoulders,b.shoulders)<.12);
  const c=dragPose(new Vector3(20,.63,0),Math.PI/2,floor,b.shoulders);
  assert.ok(c.shoulders.x<19&&Math.abs(c.shoulders.z)<.01);
});
