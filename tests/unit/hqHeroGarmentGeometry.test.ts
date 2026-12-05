import assert from "node:assert/strict";
import test from "node:test";
import {buildHqGarment,hqGarmentContains,hqGarmentOffset} from "../../src/game/hqHeroGarmentGeometry.ts";

test("garment surfaces compact source triangles and preserve exact skin influences",()=>{
  const pos=[0,.65,.05,.05,.65,.05,0,.7,.05,.4,.65,.05,.45,.65,.05,.4,.7,.05];
  const normal=Array.from({length:6},()=>[0,0,1]).flat();
  const joints=Array.from({length:6},(_,i)=>[i,1,2,3]).flat();
  const weights=Array.from({length:6},()=>[.5,.25,.125,.125]).flat();
  const before=JSON.stringify({pos,normal,joints,weights});
  for(const body of ["female","male"] as const){
    const g=buildHqGarment(body,"tunic",pos,normal,[0,1,2,3,4,5],joints,weights);
    assert.deepEqual(g.indices,[0,1,2]);assert.equal(g.positions.length,9);
    assert.deepEqual(g.matricesIndices,joints.slice(0,12));
    assert.deepEqual(g.matricesWeights,weights.slice(0,12));
    assert(Math.abs(g.positions[2]-.05-hqGarmentOffset("tunic"))<1e-10);
    assert.equal(hqGarmentContains(body,"trousers",0,.3),true);
    assert.equal(hqGarmentContains(body,"tunic",0,.93),false);
    assert(hqGarmentOffset("vest-t2")>hqGarmentOffset("vest-t1"));
    assert.throws(()=>buildHqGarment(body,"tunic",pos,normal,[3,4,5],joints,weights));
  }
  assert.equal(JSON.stringify({pos,normal,joints,weights}),before);
});
