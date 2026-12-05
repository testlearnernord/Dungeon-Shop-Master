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
