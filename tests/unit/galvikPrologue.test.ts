import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hasRoomPicture,lines,PROLOGUE_SECONDS,PrologueTime,prologueFrame,prologueAccent,shots} from "../../src/game/galvikPrologue.ts";

test("the entire monologue has non-overlapping captions on the same timeline as the shots",()=>{
  let end=0;
  for(const [a,b,text] of lines){
    assert.ok(a>=end&&a<b&&b<=PROLOGUE_SECONDS);
    assert.equal(prologueFrame((a+b)/2).caption,text);
    assert.equal(prologueFrame(b).caption,"");
    end=b;
  }
  assert.equal(prologueFrame(34).id,"portrait");
  assert.equal(prologueFrame(64).id,"tettel");
  assert.equal(prologueFrame(56).id,"forge");
  assert.equal(prologueFrame(74).id,"catacombs");
  assert.equal(prologueFrame(93).title,1);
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
  assert.equal(prologueFrame(PROLOGUE_SECONDS).matte,0);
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
  assert.ok(silent.sample(99000,null)>=PROLOGUE_SECONDS);
});

test("hammer and footsteps are crossed once and never batched after stalls",()=>{
  assert.equal(prologueAccent(55,55.18),"forge-hammer");
  assert.equal(prologueAccent(55.18,55.29),undefined);
  assert.equal(prologueAccent(77,78.01),"hero-step");
  assert.equal(prologueAccent(54,58),undefined);
});

test("every cut has a long ease, a real WebP fallback and time to settle",()=>{
  for(const [i,shot] of shots.entries()){
    const end=shots[i+1]?.at??PROLOGUE_SECONDS;
    assert.ok(shot.dissolve>=1.5&&end-shot.at-shot.dissolve>4.5);
    assert.ok(prologueFrame(shot.at).dissolve>.999);
    assert.ok(Math.abs(prologueFrame(shot.at+shot.dissolve/2).dissolve-.5)<.001);
    assert.equal(prologueFrame(end-.5).dissolve,0);
    const data=readFileSync(new URL("../../public/assets/prologue/"+shot.id+".webp",import.meta.url));
    assert.equal(data.toString("ascii",8,12),"WEBP");
    assert.equal(data.readUInt32LE(4)+8,data.length);
  }
});

test("isolated flames on the clear colour cannot pass for a rendered cellar",()=>{
  const pixels=new Uint8ClampedArray(24*14*4);
  for(let i=0;i<pixels.length;i+=4)pixels.set([14,11,10,255],i);
  assert.equal(hasRoomPicture(pixels),false);
  for(let i=0;i<60;i+=4)pixels.set([250,191,85,255],i);
  assert.equal(hasRoomPicture(pixels),false);
  for(let i=0;i<pixels.length;i+=12)pixels.set([33,25,20,255],i);
  assert.equal(hasRoomPicture(pixels),true);
});
