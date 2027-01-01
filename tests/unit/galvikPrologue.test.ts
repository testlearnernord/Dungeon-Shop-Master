import assert from "node:assert/strict";
import test from "node:test";
import {lines,PROLOGUE_SECONDS,PrologueTime,prologueFrame,prologueAccent,shots} from "../../src/game/galvikPrologue.ts";

test("the entire monologue has non-overlapping captions on the same timeline as the shots",()=>{
  let end=0;
  for(const [a,b,text] of lines){
    assert.ok(a>=end&&a<b&&b<=PROLOGUE_SECONDS);
    assert.equal(prologueFrame((a+b)/2).caption,text);
    assert.equal(prologueFrame(b).caption,"");
    end=b;
  }
  assert.equal(prologueFrame(22).id,"portrait");
  assert.equal(prologueFrame(28).id,"tettel");
  assert.equal(prologueFrame(34).id,"forge");
  assert.equal(prologueFrame(44).id,"catacombs");
  assert.equal(prologueFrame(56).title,1);
});

test("lenses stay finite, reduced motion holds a still per shot, last dolly lands at spawn",()=>{
  const pose=(t:number,reduced=false)=>{
    const f=prologueFrame(t,reduced);
    assert.ok(f.fov>0&&Math.hypot(f.x-f.aimX,f.y-f.aimY,f.z-f.aimZ)>.2);
    return [f.x,f.y,f.z,f.aimX,f.aimY,f.aimZ,f.fov];
  };
  shots.forEach(({at,id},i)=>{
    const end=shots[i+1]?.at??PROLOGUE_SECONDS;
    assert.equal(prologueFrame(at).id,id);
    assert.deepEqual(pose(at,true),pose(end-.01,true));
    assert.notDeepEqual(pose(at),pose(end-.01));
  });
  const last=pose(PROLOGUE_SECONDS);
  [0,1.7,-4.6,0,1.7,0,.8].forEach((v,i)=>assert.ok(Math.abs(last[i]-v)<1e-6));
  assert.equal(prologueFrame(61).matte,0);
});

test("playhead tracks audio and ignores background time, stalls, bad seeks and missing media",()=>{
  const clock=new PrologueTime();
  assert.equal(clock.sample(200,null),0);
  assert.equal(clock.sample(700,.48),.48);
  clock.suspend();
  assert.equal(clock.sample(60500,.48),.48);
  assert.ok(clock.sample(61500,.48)>.48);
  assert.ok(clock.sample(62500,.48)>2);
  assert.ok(clock.sample(63500,null)>3);
  const silent=new PrologueTime();
  silent.sample(200,null);
  assert.equal(silent.sample(700,300),.5);
  assert.equal(silent.sample(1200,0),1);
  assert.ok(silent.sample(62000,null)>=PROLOGUE_SECONDS);
});

test("hammer and footsteps are crossed once and never batched after stalls",()=>{
  assert.equal(prologueAccent(31.7,31.76),"forge-hammer");
  assert.equal(prologueAccent(31.76,31.87),undefined);
  assert.equal(prologueAccent(50,51.42),"hero-step");
  assert.equal(prologueAccent(30,34),undefined);
});
