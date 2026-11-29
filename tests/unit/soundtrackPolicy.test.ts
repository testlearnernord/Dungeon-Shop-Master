import test from "node:test";
import assert from "node:assert/strict";
import {SCENE_TRACKS,alignedAmbientTime,tableMusicNear,AMBIENT_FADE_MS,SCENE_FADE_MS} from "../../src/soundtrackPolicy.ts";

test("Alpha 005 defaults and original alternates remain explicitly selectable",()=>{
  assert.equal(SCENE_TRACKS.menu[0].title,"The Things That Remain");
  assert.equal(SCENE_TRACKS.shop[0].title,"Behind the Fifth Door – Quiet Hours");
  assert.equal(SCENE_TRACKS.dungeon[0].title,"Beneath the Threshold V2");
  assert.equal(SCENE_TRACKS.combat[0].title,"Blood on Credit");
  assert.equal(SCENE_TRACKS.boss[0].file,SCENE_TRACKS.combat[0].file);
  assert.deepEqual(["shop","dungeon","combat","boss"].map(s=>SCENE_TRACKS[s][1].title),
    ["The Lean Season","Beneath the Surface","No Safe Passage","Desperate Measures"]);
  assert(AMBIENT_FADE_MS>SCENE_FADE_MS);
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
