import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createPulse,initializePulse} from "./campaign-pulse.mjs";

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

test("an audit claims a fresh pulse file and cannot append to another invocation",()=>{
  const dir=mkdtempSync(join(tmpdir(),"pulse-"));
  try{
    const path=join(dir,"campaign-pulse.jsonl");
    const pulse=initializePulse(path);
    const state={adventurers:[],dungeonWorlds:[]};
    pulse(state,"absent","passive",42).finish(state,{dayCompleted:1},{},1);
    pulse(state,"forge","passive",42).finish(state,{dayCompleted:1},{},1);
    const before=readFileSync(path,"utf8");
    assert.throws(()=>initializePulse(path),{code:"EEXIST"});
    assert.equal(readFileSync(path,"utf8"),before);
    assert.deepEqual(before.trim().split("\n").map(line=>JSON.parse(line).mode),["absent","forge"]);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
