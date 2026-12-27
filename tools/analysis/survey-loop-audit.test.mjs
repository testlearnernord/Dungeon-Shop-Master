import test from "node:test";
import assert from "node:assert/strict";
import {surveyProbe,renewalProbe} from "./survey-loop-audit.mjs";
import {summarizeSurveySites} from "./survey-loop-observations.mjs";

test("the day-end screen requires the actual floor, a site and a nearby explorer",()=>{
  const hero=(x,z,overrides={})=>({last:{floor:1,status:"exploring",position:{x,z},
    plan:{floor:1,goal:"farm",surveyTarget:{x:5,z:8}},...overrides}});
  const heroes=[hero(5,8),hero(5,7),hero(5,6),hero(4,7),hero(5,8,{floor:2}),
    hero(5,8,{status:"dead"}),hero(5,8,{position:null}),hero(5,8,{plan:null}),
    hero(12,3,{plan:{floor:1,goal:"farm",surveyTarget:{x:12,z:3}}})];
  const report={seed:42,mode:"absent",progression:{daily:[{day:1,heroes:[]},{day:100,heroes}]}};
  const before=structuredClone(report);
  const result=summarizeSurveySites(report);
  assert.equal(result.day,100);
  assert.deepEqual(result.sites,[{floor:1,site:"monster-0",goal:"farm",target:{x:5,z:8},on:1,adjacent:1}]);
  assert.deepEqual(report,before);
});

test("a known alternative can leave each contested room without a teleport",()=>{
  for(const [floor,id] of [[1,"monster-0"],[1,"treasure-0"],[9,"monster-1"]]){
    const {path,alternative}=surveyProbe(floor,id,{waypoint:"next",steps:6});
    assert.notDeepEqual(path[0],alternative);
    assert.ok(new Set(path.map(p=>p.x+","+p.z)).size>2);
    for(let i=1;i<path.length;i++)
      assert.ok(Math.abs(path[i].x-path[i-1].x)+Math.abs(path[i].z-path[i-1].z)<=1);
  }
});

test("a due site can renew if vacant and must wait while occupied",()=>{
  for(const [floor,id] of [[1,"monster-0"],[1,"treasure-0"],[9,"monster-1"]]){
    const result=renewalProbe(floor,id);
    assert.equal(result.occupied,0);
    assert.equal(result.empty,1);
    assert.deepEqual(result.staggered,Array(12).fill(0));
  }
});
