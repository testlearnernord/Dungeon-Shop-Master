import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { hqHeroBodyForIdentity, HERO_FIRST_NAMES, heroNameGender, heroPortraitIndex, portraitGender, legacyHeroPortraitIndex } from "../../src/game/heroIdentity.ts";
import { HqHeroActionCatalog, HQ_HERO_ACTIONS } from "../../src/game/hqHeroActions.ts";

const read=(path:string)=>JSON.parse(readFileSync(new URL("../../"+path,import.meta.url),"utf8"));
const draft=read("assets/tripo/hq-heroes.curation-draft.json");
const semantics=read("assets/tripo/hq-heroes.semantics.json");
const selected=draft.records.filter((r:{decision:string})=>r.decision==="ACCEPTED") as {id:string;action:string}[];
selected.sort((a,b)=>a.id.localeCompare(b.id));
const inventory=selected.map(r=>r.id);
const entries=semantics.actions.map((a:{id:string})=>({id:a.id,clips:selected.filter(r=>r.action===a.id).map(r=>r.id)}));
test("all authored name categories keep their body across canonical and legacy portrait paths",()=>{
  for(const first of HERO_FIRST_NAMES)for(const id of ["adventurer-1","adventurer-26","lab-4"]){
    const name=first+" Stone";
    const body=hqHeroBodyForIdentity(id,name);
    assert.equal(body,heroNameGender(name));
    assert.equal(body,portraitGender(heroPortraitIndex(id,name)));
    assert.equal(body,portraitGender(legacyHeroPortraitIndex(id,name)));
    assert.equal(body,hqHeroBodyForIdentity(id,name+" #2"));
  }
  for(const id of ["adventurer-27","custom-1","lab-2"]){
    const body=hqHeroBodyForIdentity(id,"Unnamed custom hero");
    assert(["female","male"].includes(body!));
    assert.equal(body,hqHeroBodyForIdentity(id,"Other custom hero"));
    assert.equal(hqHeroBodyForIdentity(id,null),null);
    assert.equal(hqHeroBodyForIdentity(id,""),null);
  }
  assert.equal(hqHeroBodyForIdentity("","Ada Stone"),null);
});
test("manifest vocabulary and all 37 curated choices agree; gaps stay explicit",()=>{
  assert.deepEqual([...HQ_HERO_ACTIONS],entries.map((a:{id:string})=>a.id));
  const catalog=new HqHeroActionCatalog(entries,inventory);
  assert.equal(inventory.length,37);
  for(const entry of entries){
    for(let i=0;i<Math.max(1,entry.clips.length*2);i++){
      const selected=catalog.select(entry.id,i);
      if(!entry.clips.length)assert.equal(selected.status,"missing");
      else assert.deepEqual(selected,{status:"selected",action:entry.id,clip:entry.clips[i%entry.clips.length]});
    }
  }
  assert.equal(catalog.select("combat.attack.spear").status,"missing");
  assert.throws(()=>catalog.select("hero.idle",-1));
  assert.throws(()=>new HqHeroActionCatalog(entries.slice(1),inventory));
  assert.throws(()=>new HqHeroActionCatalog(entries,[...inventory,inventory[0]]));
  assert.throws(()=>new HqHeroActionCatalog(entries,inventory.slice(1)));
});
