import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {test} from "node:test";
import {createHash} from "node:crypto";

test("soundtrack music is served from stable Vite public paths",()=>{
  for(const name of ["the-lean-season.mp3","beneath-the-surface.mp3",
    "no-safe-passage.mp3","desperate-measures.mp3","the-things-that-remain.mp3",
    "behind-the-fifth-door-quiet-hours.mp3","beneath-the-threshold-v2.mp3","blood-on-credit.mp3",
    "a-place-to-return.mp3","a-place-beneath.mp3","a-place-to-die.mp3"]){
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
  for(const [name,sha] of [["a-place-to-return.mp3","5b99b1266f461fab009754a7a7144477b5c0a312"],["a-place-beneath.mp3","431842b89f98bc341d7bb2968cb57c1b82223db1"],["a-place-to-die.mp3","1a73591ae9d37ece9a25a60722a2a5adb6e2c3f1"]]){
    const bytes=readFileSync(new URL("../../public/audio/"+name,import.meta.url));
    assert.equal(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex"),sha,name);
  }
});
