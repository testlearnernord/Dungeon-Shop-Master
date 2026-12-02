import assert from "node:assert/strict";
import test from "node:test";
import {
  sampleTettelMotion,advanceTettelWalkDistance,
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
