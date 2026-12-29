import assert from "node:assert/strict";
import test from "node:test";
import {FISHING_FLICKS,scoreFishingFlick,REQUIRED_FLICKS,
  FLICK_DISTANCE_BY_COUNTER,FLICK_SAMPLE_MS,FLICK_WINDOW_MS,fishingFlickDistanceFor,
  fishingFlickProgress,fishingDirectionFor} from "../../src/game/fishingSkill.ts";
import {createUnlockedGameState as createGameState} from "../galvikFixture.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";

test("three counters require increasing quick mouse sweeps, not tiny nudges",()=>{
  assert.deepEqual(FLICK_DISTANCE_BY_COUNTER,[300,420,540]);
  assert.equal(FLICK_SAMPLE_MS,550);
  assert.equal(FLICK_WINDOW_MS,2200);
  assert.deepEqual([0,1,2,3,4].map(fishingFlickDistanceFor),
    [300,420,540,540,540]);
  for(let index=0;index<REQUIRED_FLICKS;index++){
    const distance=fishingFlickDistanceFor(index);
    assert.equal(scoreFishingFlick(distance-1,0,100,{x:1,y:0},distance),
      "too-small");
    assert.equal(scoreFishingFlick(distance+2,0,FLICK_SAMPLE_MS,{x:1,y:0},distance),
      "good");
    assert.equal(scoreFishingFlick(distance*1.25,0,180,{x:1,y:0},distance),
      "perfect");
    assert.equal(scoreFishingFlick(-distance*1.3,0,180,{x:1,y:0},distance),
      "miss");
    assert.equal(scoreFishingFlick(distance*1.25,0,FLICK_SAMPLE_MS+1,{x:1,y:0},distance),
      "too-slow");
  }
  assert.equal(scoreFishingFlick(900,-900,190,{x:1,y:-1},945),"perfect");
  // Long but angled: raw travel exceeds the required distance, yet the
  // forward projection remains short of the marker. It must not score.
  assert.equal(scoreFishingFlick(900,450,290,{x:1,y:0},945),"too-small");
  // Enough projected travel and accurate direction is a proper good hit.
  assert.equal(scoreFishingFlick(950,150,290,{x:1,y:0},945),"good");
  assert.equal(FISHING_FLICKS.length,8);
  assert.equal(REQUIRED_FLICKS,3);
  assert.deepEqual(fishingDirectionFor(0,0),fishingDirectionFor(0,0));
});

test("visible pull progress measures forward movement, not side-to-side travel",()=>{
  assert.deepEqual(fishingFlickProgress(270,0,{x:1,y:0},540),
    {projected:270,ratio:.5});
  assert.deepEqual(fishingFlickProgress(0,400,{x:1,y:0},120),
    {projected:0,ratio:0});
  assert.deepEqual(fishingFlickProgress(-400,0,{x:1,y:0},120),
    {projected:0,ratio:0});
  assert.deepEqual(fishingFlickProgress(1000,0,{x:1,y:0},945),
    {projected:1000,ratio:1});
  const diagonal=fishingFlickProgress(320,320,{x:1,y:1},945);
  assert.ok(diagonal.ratio>.47&&diagonal.ratio<.49);
  assert.deepEqual(fishingFlickProgress(100,100,{x:0,y:0},945),
    {projected:0,ratio:0});
});

test("the open pool records real catches with no excavation or time change",()=>{
  const initial=createGameState(),store=new GameStore(initial);
  assert.deepEqual(initial.cellarRoom.excavatedCells,[]);
  assert.equal(store.recordCellarCatch(),"Cave fish caught! Total: 1.");
  assert.equal(store.state.cellarFishCaught,1);
  assert.equal(store.state.worldClock.tick,initial.worldClock.tick);
  const saved=parseSave(JSON.stringify(createSave(store.state)));
  assert.equal(saved.cellarFishCaught,1);
  const corrupt=createSave(store.state);
  (corrupt.payload as any).cellarFishCaught=-1;
  assert.throws(()=>parseSave(JSON.stringify(corrupt)),/cellarFishCaught/);
});
