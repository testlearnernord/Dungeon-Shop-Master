import test from "node:test";
import assert from "node:assert/strict";
import {hqTableNear,hqTableAdmission,HQ_TABLE_LIMIT,HQ_TABLE_PENDING} from "../../src/game/hqTableMiniatures.ts";

test("table HQ near budget has hysteresis and respects cellar vertical distance",()=>{
  assert.equal(hqTableNear(false,2.8,1.9),true);
  assert.equal(hqTableNear(false,3.2,1.9),false);
  assert.equal(hqTableNear(true,3.2,1.9),true);
  assert.equal(hqTableNear(true,3.51,1.9),false);
  assert.equal(hqTableNear(true,1,2.51),false);
  assert.equal(HQ_TABLE_LIMIT,3);
  assert.equal(HQ_TABLE_PENDING,1);
});
test("table admission retains existing actors within cap, rejects missing identity and duplicates",()=>{
  const rows=["10","2","3","4","2","5"].map((id,i)=>({identity:{id:"adventurer-"+id,name:i===5?null:"Hero"}}));
  const result=hqTableAdmission(rows,new Set(["adventurer-10","adventurer-4"]));
  assert.deepEqual(result.map(r=>r.identity.id),["adventurer-4","adventurer-10","adventurer-2"]);
  assert.deepEqual(hqTableAdmission(rows,new Set()).map(r=>r.identity.id),["adventurer-2","adventurer-3","adventurer-4"]);
});
