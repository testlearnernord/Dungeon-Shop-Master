import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {selectDraft,selectRuntimeCandidates} from "../../tools/asset_generation/build_hq_hero_library.mjs";

const root=resolve(import.meta.dirname,"../..");
const read=(file:string)=>JSON.parse(readFileSync(resolve(root,"assets/tripo",file),"utf8"));
const audit=read("hq-heroes.audit.json"),draft=read("hq-heroes.curation-draft.json"),semantics=read("hq-heroes.semantics.json");

test("HQ compact draft selects exactly the complete two-body accepted subset",()=>{
  const selected=selectDraft(audit,draft,semantics);
  assert.equal(selected.length,37);
  assert.deepEqual(selected.map((s:{id:string})=>s.id),draft.records.filter((r:{decision:string})=>r.decision==="ACCEPTED").map((r:{id:string})=>r.id).sort());
  assert.ok(!selected.some((s:{id:string})=>s.id==="female-005"),"Unrepaired spear must not enter the draft library");
});
test("HQ compact draft rejects partial, duplicate, stale and unilateral acceptance",()=>{
  const invalid=[
    (d:any)=>{d.records.pop();},
    (d:any)=>{d.records[1].id=d.records[0].id;},
    (d:any)=>{d.sourceCommit="stale";},
    (d:any)=>{d.records.find((r:any)=>r.decision==="ACCEPTED").male="UNREVIEWED";},
    (d:any)=>{d.records.find((r:any)=>r.decision==="ACCEPTED").action="unknown";},
    (d:any)=>{d.records[0].decision="UNREVIEWED";},
  ];
  for(const mutate of invalid){const copy=structuredClone(draft);mutate(copy);assert.throws(()=>selectDraft(audit,copy,semantics));}
});


test("runtime completion retains source rejection provenance and explicitly stages the spear repair candidate",()=>{
  const selected=selectRuntimeCandidates(audit,draft,semantics);
  assert.equal(selected.length,38);
  assert.deepEqual(selected.find((s:any)=>s.id==="female-005"),{id:"female-005",action:"combat.attack.spear",provenance:"REPAIR_CANDIDATE"});
  assert.equal(selectDraft(audit,draft,semantics).length,37);
});
