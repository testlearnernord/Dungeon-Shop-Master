import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {execFileSync} from "node:child_process";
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

test("Tettel mesh has stable bounds for the 1.65 metre employee visual",()=>{
  const bytes=readFileSync("assets/tripo/source/tripo_convert_eacb9990-b07c-4509-af44-a55dada97868.glb");
  const doc=JSON.parse(bytes.toString("utf8",20,20+bytes.readUInt32LE(12)));
  const positions=doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
  const authoredHeight=positions.max[1]-positions.min[1];
  assert(authoredHeight>.90&&authoredHeight<1.10);
  const targetHeight=1.65,scale=targetHeight/authoredHeight;
  assert(Math.abs(authoredHeight*scale-targetHeight)<1e-6);
  assert.equal(doc.animations[1].name,"A hunched dungeon shop assistant stands still in a minimal idle");
  assert.equal(doc.animations[6].name,"A quirky fantasy shop assistant walks with short, quick alterna");
});

test("build-generated Tettel binary is byte-identical to the original archive",()=>{
  const folder=mkdtempSync(join(tmpdir(),"tettel-"));
  try{
    const output=join(folder,"visual.glb");
    execFileSync(process.execPath,[
      resolve("tools/asset_generation/copy_tripo_tettel.mjs"),output]);
    const original=readFileSync("assets/tripo/source/tripo_convert_eacb9990-b07c-4509-af44-a55dada97868.glb");
    assert.deepEqual(readFileSync(output),original);
  }finally{rmSync(folder,{recursive:true,force:true});}
});
