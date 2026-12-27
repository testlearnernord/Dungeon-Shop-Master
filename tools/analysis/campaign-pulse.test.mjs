import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createPulse} from "./campaign-pulse.mjs";

test("daily pack samples reset and survivors use the actual opening cohort",()=>{
  const cwd=process.cwd(),dir=mkdtempSync(join(tmpdir(),"pulse-"));
  try{
    process.chdir(dir);
    const hero=id=>({id,status:"exploring",equipment:{},inventory:{}});
    const pulse=createPulse({adventurers:[hero("original")]},"forge","passive",42);
    const state={adventurers:[hero("original"),hero("new")],dungeonWorlds:[{world:{monsters:[
      {mode:"CHASING",packXp:[100,200]},{mode:"IDLE"}]}}]};
    const before=structuredClone(state);
    pulse.sample(state);
    pulse.sample(state);
    pulse.finish(state,{dayCompleted:1},{salesRevenue:{bread:4}},4);
    pulse.sample({dungeonWorlds:[]});
    pulse.finish({...state,adventurers:[hero("new")]},{dayCompleted:2},{salesRevenue:{bread:8}},5);
    const [a,b]=readFileSync("campaign-pulse.jsonl","utf8").trim().split("\n").map(line=>JSON.parse(line));
    assert.deepEqual(state,before);
    assert.deepEqual(a.ghouls,{modes:{CHASING:2,IDLE:2},active:2,samples:2,maxLevel:3});
    assert.equal(a.originalLiving,1);
    assert.equal(b.originalLiving,0);
    assert.equal(b.salesRevenue.bread,8);
    assert.deepEqual(b.ghouls,{modes:{},active:0,samples:1,maxLevel:1});
  }finally{process.chdir(cwd);rmSync(dir,{recursive:true,force:true});}
});
