import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {test} from "node:test";
import {createHash} from "node:crypto";

test("soundtrack music is served from stable Vite public paths",()=>{
  for(const name of ["a-road-through-snow.mp3","sfx/prison-cart.mp3","sfx/awake.mp3","a-penny-for-tomorrow.mp3","sfx/market-sparrows.mp3","sfx/market-lightning.mp3",
    "the-lean-season.mp3","beneath-the-surface.mp3",
    "no-safe-passage.mp3","desperate-measures.mp3","the-things-that-remain.mp3",
    "behind-the-fifth-door-quiet-hours.mp3","beneath-the-threshold-v2.mp3","blood-on-credit.mp3",
    "a-place-to-return-reimagined.mp3","a-place-beneath-deep-below.mp3","a-place-to-die-reimagined-v10.mp3"]){
    assert.ok(existsSync(new URL("../../public/audio/"+name,import.meta.url)),name);
  }
  assert.equal(existsSync(new URL("../../No Safe Passage.mp3",import.meta.url)),false,
    "The canonical No Safe Passage track is already present in public/audio/");
});

test("reproducible generated Troll and Ghoul GLBs are gitignored",()=>{
  const ignore=readFileSync(new URL("../../.gitignore",import.meta.url),"utf8");
  for(const name of [
    "public/assets/models/ashen-tunnel-mauler-tripo-combat.glb",
    "public/assets/models/dungeon-ghoul-tripo.glb",
  ]){
    assert.ok(ignore.includes(name),name);
  }
});

test("new soundtrack exports preserve owner-approved exact Git blob identity",()=>{
  for(const [name,sha] of [["a-place-to-return-reimagined.mp3","7a279fd01e832c69b3ee92d7fe7c202bd93136da"],["a-place-beneath-deep-below.mp3","3e4e2b92bdfa6b6e3f859ba21bb231fe64cc953c"],["a-place-to-die-reimagined-v10.mp3","0b23a563dde211da6fb019fddab8eb3022ca6a56"]]){
    const bytes=readFileSync(new URL("../../public/audio/"+name,import.meta.url));
    assert.equal(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex"),sha,name);
  }
});

test("superseded direct predecessors and redundant root uploads are absent",()=>{
  for(const name of ["public/audio/a-place-to-return.mp3","A Place to Return.mp3","A Place to Return – Reimagined.mp3","public/audio/a-place-beneath.mp3","A Place Beneath(1).mp3","A Place Beneath – Deep Below.mp3","public/audio/a-place-to-die.mp3","A Place to Die.mp3","A Place to Die – Reimagined V10.mp3"]){
    assert.equal(existsSync(new URL("../../"+name,import.meta.url)),false,name);
  }
});
