import assert from "node:assert/strict";
import test from "node:test";
import {
  sampleTettelMotion,advanceTettelWalkDistance,
  validTettelRenderStep,tettelServiceAgeSeconds,
  TETTEL_IDLE_PULSE_SECONDS,TETTEL_IDLE_SAFE_SECONDS,
  TETTEL_WALK_CYCLE_METRES,TETTEL_WORK_GESTURE_SECONDS,
} from "../../src/game/tettelMotion.ts";

test("Tettel's idle returns smoothly to the same pose without 0.6s snapping",()=>{
  const at=(t:number)=>sampleTettelMotion("idle",t);
  assert.equal(at(0).clip,"idle_minimal");
  assert.equal(at(0).progress,at(TETTEL_IDLE_PULSE_SECONDS).progress);
  assert.equal(at(0).progress,0);
  assert.equal(at(TETTEL_IDLE_PULSE_SECONDS/2).progress,
    TETTEL_IDLE_SAFE_SECONDS/4.958);
  const nearStart=at(.001).progress,nearEnd=at(TETTEL_IDLE_PULSE_SECONDS-.001).progress;
  assert(nearStart<1e-6&&nearEnd<1e-6);
  for(let t=0;t<10;t+=.037){
    const p=at(t).progress;
    assert(p>=0&&p<=TETTEL_IDLE_SAFE_SECONDS/4.958);
  }
  assert.notEqual(at(.36).progress,at(.72).progress);
});
test("walking samples progress from actual travel, not simulated time or idle clock",()=>{
  const first=sampleTettelMotion("move",0,.45);
  const later=sampleTettelMotion("move",99,.45);
  assert.equal(first.clip,"walk_quirky");
  assert.equal(first.progress,later.progress);
  assert.equal(first.progress,.45/TETTEL_WALK_CYCLE_METRES);
  assert(Math.abs(sampleTettelMotion("move",0,TETTEL_WALK_CYCLE_METRES).progress)<1e-10);
  assert.equal(advanceTettelWalkDistance(2,0),2);
  assert.equal(advanceTettelWalkDistance(2,.05),2.05);
  assert.equal(advanceTettelWalkDistance(2,100),2);
  assert.equal(advanceTettelWalkDistance(2,NaN),2);
});
test("Tettel's real restock stages select one authored gesture, never endlessly loop",()=>{
  for(const phase of ["collect","stock"] as const){
    const start=sampleTettelMotion(phase,0);
    const middle=sampleTettelMotion(phase,.55);
    assert.equal(start.clip,"pickup_restock_combo");
    assert.equal(start.workGesture,true);
    assert.equal(middle.clip,"pickup_restock_combo");
    assert(middle.progress>start.progress);
    const done=sampleTettelMotion(phase,TETTEL_WORK_GESTURE_SECONDS);
    assert.equal(done.clip,"idle_minimal");
    assert.equal(done.workGesture,false);
  }
  assert(sampleTettelMotion("collect",0).progress<sampleTettelMotion("stock",0).progress);
  assert.equal(sampleTettelMotion("idle",NaN).progress,0);
});

test("low-FPS catch-up does not reject legitimate multiple committed steps",()=>{
  // The world pacer may commit up to 8 ticks per frame, not just 1.
  assert.equal(validTettelRenderStep(.3675,5),true);
  assert.equal(validTettelRenderStep(.58,8),true);
  assert.equal(validTettelRenderStep(.50,5),false);
  assert.equal(validTettelRenderStep(.35,0),false);
  assert.equal(validTettelRenderStep(.1,9),false);
  assert.equal(validTettelRenderStep(.1,-1),false);
  assert.equal(advanceTettelWalkDistance(1,.3675,5),1.3675);
});
test("gait distance stays continuous across customer blockages and resumes",()=>{
  const before=advanceTettelWalkDistance(2,.0735,0);
  const blocked=advanceTettelWalkDistance(before,0,5);
  assert.equal(blocked,before);
  const resumed=advanceTettelWalkDistance(blocked,.3675,5);
  assert.equal(resumed,blocked+.3675);
  assert.equal(sampleTettelMotion("move",0,resumed).progress,
    (resumed%TETTEL_WALK_CYCLE_METRES)/TETTEL_WALK_CYCLE_METRES);
});
test("saved service age prevents replaying a completed placement gesture on reload",()=>{
  const age=tettelServiceAgeSeconds(100,40,0);
  assert.equal(age,3);
  assert(age>TETTEL_WORK_GESTURE_SECONDS);
  assert.equal(sampleTettelMotion("stock",age).clip,"idle_minimal");
  assert.equal(sampleTettelMotion("collect",age).workGesture,false);
  const active=tettelServiceAgeSeconds(100,90,.5);
  assert.equal(active,.525);
  assert.equal(sampleTettelMotion("stock",active).clip,"pickup_restock_combo");
  assert.equal(tettelServiceAgeSeconds(100,101),0);
  assert.equal(tettelServiceAgeSeconds(100,100,2),.05);
});
