import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {parseHqHeroPreviewLibrary,HQ_HERO_PREVIEW_PATH} from "../../src/game/hqHeroPreviewLibrary.ts";
const read=(path:string)=>JSON.parse(readFileSync(new URL("../../assets/tripo/"+path,import.meta.url),"utf8"));
const draft=read("hq-heroes.curation-draft.json"),semantics=read("hq-heroes.semantics.json");
const selected=draft.records.filter((r:{decision:string})=>r.decision==="ACCEPTED").map((r:{id:string;action:string})=>({id:r.id,action:r.action}));
const manifest={
  schema:1,status:"DRAFT_NOT_FOR_RUNTIME",selected,
  actions:semantics.actions.map((a:{id:string})=>({id:a.id,clips:selected.filter((s:{action:string})=>s.action===a.id).map((s:{id:string})=>s.id)})),
  bodies:["female","male"].map((body,i)=>{const sha256=(i?"b":"a").repeat(64);return {body,sha256,file:body+"-hq-draft-"+sha256.slice(0,16)+".glb",bytes:100,clips:selected.length};}),
};
test("preview manifest resolves both cache-safe URLs under actual Pages base",()=>{
  const base="/Dungeon-Shop-Master/";
  const library=parseHqHeroPreviewLibrary(manifest,base);
  for(const body of manifest.bodies){
    const asset=library.assets[body.body as "female"|"male"];
    assert.equal(asset.url,base+HQ_HERO_PREVIEW_PATH+body.file);
    assert.equal(asset.clipIds.length,37);
  }
  assert.equal(library.catalog.select("combat.attack.spear").status,"missing");
  assert.throws(()=>parseHqHeroPreviewLibrary(manifest,"/missing-trailing-slash"));
});
test("preview loader rejects malformed, unsafe and inconsistent manifests",()=>{
  const mutations=[
    (m:typeof manifest)=>{m.status="APPROVED";},
    (m:typeof manifest)=>{m.bodies.pop();},
    (m:typeof manifest)=>{m.bodies[1].body="female";},
    (m:typeof manifest)=>{m.bodies[0].file="../outside.glb";},
    (m:typeof manifest)=>{m.bodies[0].clips++;},
    (m:typeof manifest)=>{m.selected[0].action="unknown";},
    (m:typeof manifest)=>{m.actions.pop();},
  ];
  for(const mutate of mutations){const copy=structuredClone(manifest);mutate(copy);assert.throws(()=>parseHqHeroPreviewLibrary(copy,"/Dungeon-Shop-Master/"));}
});


import {HQ_DERIVED_MOTIONS,hqRecipeSourceFrame,hqMotionUpperTrack} from "../../src/game/hqHeroDerivedMotion.ts";
test("six derived clips are separate from binary source inventory and explicit unresolved attack stays missing",()=>{
  const copy=structuredClone(manifest);
  copy.selected.push({id:"female-005",action:"combat.attack.spear"});
  copy.actions.find((a:any)=>a.id==="combat.attack.spear").clips.push("female-005");
  copy.bodies.forEach((b:any)=>b.clips++);
  const library=parseHqHeroPreviewLibrary(copy,"/");
  assert.equal(library.assets.female.clipIds.length,38);
  assert.equal(library.catalog.select("combat.attack.spear").status,"selected");
  assert.equal(library.catalog.select("combat.attack.melee.unresolved").status,"missing");
  for(const r of HQ_DERIVED_MOTIONS){
    assert.deepEqual(library.catalog.select(r.action),{status:"selected",action:r.action,clip:r.id});
    assert(!library.assets.male.clipIds.includes(r.id));
    assert(r.frames.every(p=>p>=0&&p<=1)&&r.seconds>0);
    assert.equal(hqRecipeSourceFrame(r.frames,0),r.frames[0]);
    assert.equal(hqRecipeSourceFrame(r.frames,1),r.frames.at(-1));
  }
  const back=HQ_DERIVED_MOTIONS.find(r=>r.id==="derived-backstep")!;
  assert(hqRecipeSourceFrame(back.frames,.1)>hqRecipeSourceFrame(back.frames,.9));
  assert(hqMotionUpperTrack("actor:mixamorig:LeftHandIndex1"));assert(!hqMotionUpperTrack("actor:mixamorig:Hips"));
});
