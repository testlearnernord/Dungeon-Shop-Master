import assert from "node:assert/strict";
import test from "node:test";
import {sampleFishLanding,FISH_LANDING_SECONDS,FISH_LIFT_SECONDS} from "../../src/game/fishingLandingPose.ts";

test("the committed fish rises, swings and holds above the pond before cleanup",()=>{
  const start=sampleFishLanding(0),arc=sampleFishLanding(FISH_LIFT_SECONDS/2);
  const held=sampleFishLanding(FISH_LIFT_SECONDS),finish=sampleFishLanding(FISH_LANDING_SECONDS);
  assert.equal(start.travel,0);
  assert.equal(start.splash,1);
  assert(arc.travel>0&&arc.travel<1&&arc.arc>.4);
  assert(arc.rodLift>0);
  assert.equal(held.travel,1);
  assert.equal(held.pitch,-Math.PI/2);
  assert.equal(held.splash,0);
  assert.equal(finish.travel,1);
  assert(Math.abs(finish.tail)<.121);
  assert.equal(finish.rodLift,held.rodLift);
  assert.deepEqual(sampleFishLanding(-1),start);
  assert.deepEqual(sampleFishLanding(100),finish);
});
