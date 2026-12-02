import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";

test("the approved Tettel source keeps its 66-bone rig and 11 distinct clips",()=>{
  const bytes=readFileSync("assets/tripo/source/tripo_convert_eacb9990-b07c-4509-af44-a55dada97868.glb");
  assert.equal(bytes.toString("ascii",0,4),"glTF");
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  assert.equal(createHash("sha256").update(bytes).digest("hex"),
    "0182b995bfca811d7d18880829f0dc6dd39b810255bb2b2d73c0354873f09bfd");
  const document=JSON.parse(bytes.toString("utf8",20,20+bytes.readUInt32LE(12)));
  assert.equal(document.skins[0].joints.length,66);
  assert.equal(document.animations.length,11);
  const triangles=document.meshes.flatMap((m:{primitives:{indices:number}[]})=>m.primitives)
    .reduce((n:number,p:{indices:number})=>n+document.accessors[p.indices].count/3,0);
  assert.equal(triangles,36918);
  const expected=[
    [9,"A strange, friendly, hunched dungeon shop assistant stands"],
    [1,"A hunched dungeon shop assistant stands still"],
    [6,"A quirky fantasy shop assistant walks with short"],
    [0,"A quirky hunched fantasy shop worker carefully"],
    [7,"A quirky, hunched fantasy shop assistant performs a short"]
  ] as const;
  for(const [index,prefix] of expected){
    assert(document.animations[index].name.startsWith(prefix));
    assert(document.animations[index].channels.length>0);
  }
});
