import assert from "node:assert/strict";
import test from "node:test";
import {hasRoomPicture,lines,PROLOGUE_SECONDS,PrologueTime,prologueVoiceGap,prologueFrame,prologueAccent,shots} from "../../src/game/galvikPrologue.ts";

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
  assert.equal(prologueFrame(50).id,"forge");
  assert.equal(prologueFrame(60).id,"trap");
  assert.match(prologueFrame(60).caption,/spikes/);
  assert.equal(prologueAccent(60.8,61),"hero-death");
  assert.equal(prologueFrame(83.62).id,"wall");
  assert.match(prologueFrame(83.62).caption,/wall/);
  assert.equal(prologueAccent(83.52,83.8),"wall-raise");
  assert.equal(prologueFrame(74).id,"catacombs");
  assert.equal(prologueFrame(103).title,1);
});

test("the candle replaces both obsolete boot passages without silencing the adjacent lines",()=>{
  assert.equal(prologueFrame(10).id,"promise");
  assert.match(prologueFrame(13).caption,/candle/);
  for(const [a,b,text] of lines){
    assert.doesNotMatch(text,/boot/i);
    const silent=/Tettel I’d|candle|Leave a light/.test(text);
    assert.equal(prologueVoiceGap(a),silent);
    assert.equal(prologueVoiceGap(b),silent);
  }
});

test("lenses stay finite, reduced motion holds a live pose per shot, last dolly lands at spawn",()=>{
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

test("a delayed or buffering voice cannot be overtaken by the camera",()=>{
  const clock=new PrologueTime();
  assert.equal(clock.sample(200,0),0);
  assert.equal(clock.sample(7700,0),0);
  assert.equal(clock.sample(8200,.48),.48);
  clock.suspend();
  assert.equal(clock.sample(60500,.48),.48);
  assert.equal(clock.sample(62500,.48),.48);
  assert.equal(clock.sample(63500,1.48),1.48);
  assert.equal(clock.sample(64500,null),2.48);
  clock.suspend();
  assert.equal(clock.sample(98000,null),2.48);
  assert.equal(clock.sample(99000,2.4),2.48);
  assert.equal(clock.sample(100000,3.55),3.55);
  const silent=new PrologueTime();
  silent.sample(200,null);
  assert.ok(silent.sample(109000,null)>=PROLOGUE_SECONDS);
});

test("hammer and footsteps are crossed once and never batched after stalls",()=>{
  assert.equal(prologueAccent(49.74,49.92),"forge-hammer");
  assert.equal(prologueAccent(49.92,50.1),undefined);
  assert.equal(prologueAccent(90.3,90.68),"hero-step");
  assert.equal(prologueAccent(54,58.4),undefined);
});

test("the moving lens eases into and out of every cut without a held frame",()=>{
  for(const [i,shot] of shots.entries()){
    const end=shots[i+1]?.at??PROLOGUE_SECONDS;
    assert.ok(shot.fade>=1.5&&end-shot.at-shot.fade>4.5);
    assert.equal(prologueFrame(shot.at).fade,1);
    assert.equal(prologueFrame((shot.at+end)/2).fade,0);
    if(i>0)for(const sign of [-1,1]){
      assert.ok(Math.abs(prologueFrame(shot.at+sign*shot.fade/4).fade-.5)<.001);
    }
  }
  assert.equal(prologueFrame(PROLOGUE_SECONDS).fade,0);
});

test("isolated flames on the clear colour cannot pass for a rendered cellar",()=>{
  const pixels=new Uint8ClampedArray(24*14*4);
  for(let i=0;i<pixels.length;i+=4)pixels.set([14,11,10,255],i);
  assert.equal(hasRoomPicture(pixels),false);
  for(let i=0;i<60;i+=4)pixels.set([250,191,85,255],i);
  assert.equal(hasRoomPicture(pixels),false);
  // Bright GLB clock occupying the right third, but no wall, floor or door.
  for(let i=0;i<pixels.length;i+=4)if(i/4%24>=16)pixels.set([130,68,31,255],i);
  assert.equal(hasRoomPicture(pixels),false);
  for(let i=0;i<pixels.length;i+=12)pixels.set([33,25,20,255],i);
  assert.equal(hasRoomPicture(pixels),true);
});
