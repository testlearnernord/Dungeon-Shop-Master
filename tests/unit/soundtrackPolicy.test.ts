import test from "node:test";
import assert from "node:assert/strict";
import {SCENE_TRACKS,alignedAmbientTime,tableMusicNear,AMBIENT_FADE_MS,SCENE_FADE_MS,sceneFadeMs,selectedTrackIndex,liveCombatEntryCue} from "../../src/soundtrackPolicy.ts";

test("The Things That Remain Reimagined defaults and both historical alternatives remain selectable",()=>{
  assert.equal(SCENE_TRACKS.menu[0].title,"The Things That Remain");
  assert.equal(SCENE_TRACKS.shop[0].title,"A Place to Return – Reimagined");
  assert.equal(SCENE_TRACKS.dungeon[0].title,"A Place Beneath – Deep Below");
  assert.equal(SCENE_TRACKS.combat[0].title,"A Place to Die – Reimagined V10");
  assert.deepEqual(SCENE_TRACKS.chase,[SCENE_TRACKS.combat[0]]);
  assert.equal(SCENE_TRACKS.boss[0].file,SCENE_TRACKS.combat[0].file);
  assert.deepEqual((["shop","dungeon","combat","boss"] as const).map(s=>SCENE_TRACKS[s][2].title),
    ["The Lean Season","Beneath the Surface","No Safe Passage","Desperate Measures"]);
  assert.deepEqual((["shop","dungeon","combat","boss"] as const).map(s=>SCENE_TRACKS[s][1].title),
    ["Behind the Fifth Door – Quiet Hours","Beneath the Threshold V2","Blood on Credit","Blood on Credit"]);
  assert(AMBIENT_FADE_MS>SCENE_FADE_MS);
});
test("track preferences preserve explicitly selected historical tracks",()=>{
  assert.equal(selectedTrackIndex("shop",undefined,true),2);
  assert.equal(selectedTrackIndex("shop",undefined,false),0);
  assert.equal(selectedTrackIndex("shop","behind-the-fifth-door-quiet-hours.mp3",true),1);
  assert.equal(selectedTrackIndex("menu","missing.mp3",true),0);
});
test("fight fades are asymmetric only when observing the dungeon",()=>{
  assert.equal(sceneFadeMs("dungeon","combat",false),450);
  assert.equal(sceneFadeMs("dungeon","boss",false),450);
  assert.equal(sceneFadeMs("combat","dungeon",false),1400);
  assert.equal(sceneFadeMs("boss","dungeon",false),1400);
  assert.equal(sceneFadeMs("shop","boss",false),SCENE_FADE_MS);
  assert.equal(sceneFadeMs("shop","dungeon",true),AMBIENT_FADE_MS);
});

test("ambient handoffs in both directions use the same timeline and wrap safely",()=>{
  assert.equal(alignedAmbientTime(47.25,"shop","dungeon",180),47.25);
  assert.equal(alignedAmbientTime(68.5,"dungeon","shop",180),68.5);
  assert.equal(alignedAmbientTime(190,"shop","dungeon",180),10);
  assert.equal(alignedAmbientTime(47.25,"shop","dungeon",NaN),47.25);
  assert.equal(alignedAmbientTime(NaN,"shop","dungeon",180),0);
});

test("physical table music follows the saved placement and cellar height with hysteresis",()=>{
  const table={x:3,z:-32},floor=-4.4;
  assert(tableMusicNear({x:3,y:-2.7,z:-29},table,floor,false));
  assert(!tableMusicNear({x:3,y:1.7,z:-29},table,floor,false));
  assert(!tableMusicNear({x:3,y:-2.7,z:-28.2},table,floor,false));
  assert(tableMusicNear({x:3,y:-2.7,z:-28.2},table,floor,true));
  assert(!tableMusicNear({x:3,y:-2.7,z:-27.7},table,floor,true));
  assert(!tableMusicNear({x:3,y:-2.7,z:-29},{x:-3,z:-32},floor,true));
});

test("V10 LIVE cue starts at the sustained energetic section; old scores retain their cues",()=>{
  assert.equal(liveCombatEntryCue(SCENE_TRACKS.combat[0].file,5.2),20);
  assert.equal(liveCombatEntryCue(SCENE_TRACKS.boss[0].file,13.5),20);
  assert.equal(liveCombatEntryCue(SCENE_TRACKS.combat[1].file,5.2),5.2);
  assert.equal(liveCombatEntryCue(SCENE_TRACKS.boss[2].file,13.5),13.5);
  assert.equal(selectedTrackIndex("shop","a-place-to-return.mp3",false),0);
  assert.equal(selectedTrackIndex("dungeon","a-place-beneath.mp3",false),0);
  assert.equal(selectedTrackIndex("combat","a-place-to-die.mp3",false),0);
  assert.equal(selectedTrackIndex("boss","a-place-to-die.mp3",false),0);
});
