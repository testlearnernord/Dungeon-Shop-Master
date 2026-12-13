import test from "node:test";
import assert from "node:assert/strict";
import {recordedHqExplorationCast} from "../../src/game/dungeonReplayCast.ts";
import type {SpatialDungeonReplay} from "../../src/game/spatialDungeonExploration.ts";
const record:SpatialDungeonReplay={version:1,day:1,heroId:"adventurer-1",floor:1,
  appearance:{role:"tank",equipment:{weapon:"Iron Sword",armor:null}},
  partyMemberIds:["adventurer-1","adventurer-2","adventurer-3"],
  partyAppearances:[{id:"adventurer-2",role:"DPS",equipment:{weapon:"Spear",armor:null}}],
  steps:[{x:1,z:1,t:0,action:"enter",hp:10}],encounters:[],outcome:"exploring"};
test("archive HQ cast uses immutable names and captured start gear only",()=>{
  const names=new Map([["adventurer-1","Brigid Stone"],["adventurer-2","Leif Heron"],["adventurer-3","Mabel Finch"],["unrelated","Other Hero"]]);
  const before=JSON.stringify(record),actors=recordedHqExplorationCast(record,names);
  assert.deepEqual(actors.map(a=>[a.id,a.name,a.role,a.equipment.weapon]),[
    ["adventurer-1","Brigid Stone","tank","Iron Sword"],["adventurer-2","Leif Heron","DPS","Spear"]]);
  assert.equal(JSON.stringify(record),before);
  assert.deepEqual(recordedHqExplorationCast(record,new Map()),[]);
  assert.equal(recordedHqExplorationCast({...record,partyAppearances:undefined},names).length,1);
});
