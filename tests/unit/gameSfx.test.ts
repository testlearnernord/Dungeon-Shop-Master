import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SFX_CATALOG,SFX_OWNERS,SFX_FAMILIES,blankSfxDebugFilters,passesSfxDebugFilter,
} from "../../src/sfxCatalog.ts";

test("every registered effect has one explicit owner and audible category",()=>{
  // Check the release inventory alongside the actual routing. Size alone
  // cannot establish which controls mute a commission.
  assert.equal(SFX_CATALOG.find(e=>e.id==="forge-hammer")?.owner,"world");
  assert.equal(SFX_CATALOG.find(e=>e.id==="forge-leather")?.family,"environment");
  assert.equal(SFX_CATALOG.find(e=>e.id==="portal-lock")?.family,"environment");
  assert.equal(SFX_CATALOG.find(e=>e.id==="curse-recoil")?.family,"magic");
  assert.equal(SFX_CATALOG.find(e=>e.id==="stone-impact")?.family,"environment");
  assert.equal(SFX_CATALOG.find(e=>e.id==="mimic-bite")?.family,"environment");
  assert.equal(SFX_CATALOG.find(e=>e.id==="tower-echo")?.family,"movement");
  assert.equal(SFX_CATALOG.find(e=>e.id==="market-fire")?.family,"environment");
  for(const name of ["seal-stamp","supper-spoon","auction-bell","ovation"]){
    const effect=SFX_CATALOG.find(e=>e.id===name);
    assert.equal(effect?.owner,"world");assert.equal(effect?.family,"environment");
  }
  assert.equal(SFX_CATALOG.length,66);
  const anvil=SFX_CATALOG.find(e=>e.id==="forge-hammer")!;
  assert.equal(anvil.family,"environment");
  assert.equal(passesSfxDebugFilter(anvil.owner,anvil.family,
    {...blankSfxDebugFilters(),mutedOwners:new Set(["world"] as const)}),false);
  assert.equal(new Set(SFX_CATALOG.map(entry=>entry.id)).size,SFX_CATALOG.length);
  for(const entry of SFX_CATALOG){
    assert.ok(SFX_OWNERS.some(o=>o.id===entry.owner),entry.id+" owner");
    assert.ok(SFX_FAMILIES.some(f=>f.id===entry.family),entry.id+" family");
    assert.ok(entry.label.includes(" · "),entry.id+" readable audition label");
  }
  assert.equal(SFX_CATALOG.find(entry=>entry.id==="projectile")?.family,"ranged");
  assert.equal(SFX_CATALOG.find(entry=>entry.id==="troll-impact")?.family,"melee");
  assert.equal(SFX_CATALOG.find(entry=>entry.id==="lava-burn")?.owner,"world");
});

test("source solo and type mute/solo intersect without mutating game state",()=>{
  const all=blankSfxDebugFilters();
  assert.ok(SFX_CATALOG.every(entry=>
    passesSfxDebugFilter(entry.owner,entry.family,all)));
  const soloTroll={...all,soloOwner:"troll" as const};
  assert.equal(passesSfxDebugFilter("hero","melee",soloTroll),false);
  assert.equal(passesSfxDebugFilter("troll","melee",soloTroll),true);
  const meleeOnly={...soloTroll,soloFamily:"melee" as const};
  assert.equal(passesSfxDebugFilter("troll","voice",meleeOnly),false);
  assert.equal(passesSfxDebugFilter("troll","melee",meleeOnly),true);
  const noMelee={...meleeOnly,mutedFamilies:new Set(["melee"] as const)};
  assert.equal(passesSfxDebugFilter("troll","melee",noMelee),false);
  const noWorld={...all,mutedOwners:new Set(["world"] as const)};
  assert.equal(passesSfxDebugFilter("world","environment",noWorld),false);
  assert.equal(passesSfxDebugFilter("hero","ranged",noWorld),true);
});
