import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {changedPaths,readInventory,selectScope} from "./ci_scope.mjs";
const inventory=readInventory(JSON.parse(readFileSync(new URL("../../package.json",import.meta.url),"utf8")));
const plan=(paths,opts)=>selectScope(paths,inventory,opts);
const spec=n=>"tests/"+n+".spec.ts";
test("docs and analysis have a real lightweight unit gate, no browser install",()=>{
  for(const paths of [["README.md","docs/ROADMAP.md"],["tools/analysis/campaign-economy-telemetry.mjs"]]){
    const p=plan(paths);
    assert.equal(p.core,false);assert.equal(p.browser,false);assert(p.unitFiles.includes("tests/unit/worldClock.test.ts"));
  }
  assert(plan(["tools/analysis/campaign-economy-telemetry.mjs"]).unitFiles.includes("tools/analysis/campaign-economy-telemetry.test.mjs"));
});
test("specific audio and commerce scopes include their cross-system consumers",()=>{
  const audio=plan(["src/soundtrack.ts"]);
  assert(!audio.full&&!audio.core&&audio.browser);
  for(const n of ["soundtrack","mainMenu","liveCombatArena","cashierReceipt"])assert(audio.smokeFiles.includes(spec(n)));
  const commerce=plan(["src/game/shopCredit.ts"]);
  assert(commerce.core&&!commerce.full);
  for(const n of ["cashierReceipt","employees","heroBuyback","cellarForge","shopTrafficReload","mainMenu"])assert(commerce.smokeFiles.includes(spec(n)));
});
test("mixed paths union their scopes; shared state, unknown files, and deletions run broad",()=>{
  const mixed=plan(["src/soundtrack.ts","src/game/shopCredit.ts"]);
  assert(mixed.core&&mixed.smokeFiles.includes(spec("soundtrack"))&&mixed.smokeFiles.includes(spec("employees")));
  for(const path of ["src/main.ts","src/game/gameState.ts","src/game/campaignSave.ts","public/audio/song.mp3",
    "package-lock.json",".github/workflows/ci.yml","tests/scene.ts","src/futureModule.ts"]){
    const p=plan([path]);assert(p.full&&p.core);assert.deepEqual(p.smokeFiles,[...inventory.smoke].sort());
  }
  assert(plan(["src/soundtrack.ts"],{fileExists:()=>false}).full);
  assert(plan(["README.md"],{forceFull:true}).full);
});
test("changed test files run directly even if not in canonical smoke or core",()=>{
  const p=plan(["tests/soundtrack.spec.ts","tests/fishing.spec.ts","tests/unit/fishingSkill.test.ts"]);
  assert.deepEqual(p.extraBrowser,["tests/fishing.spec.ts","tests/soundtrack.spec.ts"]);
  assert(p.unitFiles.includes("tests/unit/fishingSkill.test.ts"));
  assert.equal(p.smokeFiles.length,0);
  assert(plan(["tests/unit/shopFixtures.ts"]).full);
});
test("the tested PR merge tree diff is used and missing ancestry fails broad",()=>{
  const calls=[];
  const result=changedPaths((command,args)=>{
    calls.push([command,args]);
    return args[0]==="rev-list"?"merge base head\n":"src/main.ts\0docs/ROADMAP.md\0";
  });
  assert.deepEqual(result,{paths:["src/main.ts","docs/ROADMAP.md"],forceFull:false});
  assert.deepEqual(calls[1][1],["diff","--name-only","--no-renames","-z","base","merge","--"]);
  assert(changedPaths(()=> "single parent\n").forceFull);
  assert(changedPaths(()=>{throw Error("missing object")}).forceFull);
});
test("all previously required files remain in the forced full gate",()=>{
  const p=plan([],{forceFull:true});
  assert(p.core&&p.full&&p.browser);
  assert.deepEqual(p.smokeFiles,[...inventory.smoke].sort());
  assert.equal(p.extraBrowser.length,0);
});
