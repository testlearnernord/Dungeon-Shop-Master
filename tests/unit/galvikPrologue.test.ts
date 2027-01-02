import assert from "node:assert/strict";
import test from "node:test";
import {hasRoomPicture,lines,PROLOGUE_SECONDS,PrologueTime,prologueFrame,prologueAccent,prologueMusicGain,shots} from "../../src/game/galvikPrologue.ts";

test("the score makes room for all three speakers, holds through replies and recovers in silence",()=>{
  for(const [a,b] of lines){
    assert.equal(prologueMusicGain(a,true),.52);
    assert.equal(prologueMusicGain(b,true),.52);
    assert.equal(prologueMusicGain((a+b)/2,false),1);
  }
  for(const t of [3.2,23.44,33.82,59.56,97.1])assert.equal(prologueMusicGain(t,true),.52);
  for(const t of [12,20,64,76,88,102])assert.equal(prologueMusicGain(t,true),1);
  assert.ok(prologueMusicGain(14.3,true)>prologueMusicGain(14.42,true));
  assert.ok(prologueMusicGain(62.5,true)<prologueMusicGain(62.86,true));
});

test("the prologue has non-overlapping captions on the same timeline as the shots",()=>{
  let end=0;
  for(const [a,b,text,speaker] of lines){
    assert.equal(prologueFrame((a+b)/2).speaker,speaker);
    assert.ok(a>=end&&a<b&&b<=PROLOGUE_SECONDS);
    assert.equal(prologueFrame((a+b)/2).caption,text);
    assert.equal(prologueFrame(b).caption,"");
    end=b;
  }
  assert.equal(lines.length,27);
  assert.equal(lines.filter(([, ,line])=>/bloody/i.test(line)).length,1);
  assert.equal(prologueFrame(34).id,"contract");
  assert.match(prologueFrame(34.4).caption,/Well, love/);
  assert.equal(prologueFrame(48).id,"forge");
  assert.equal(prologueFrame(53).id,"table");
  assert.equal(prologueFrame(60).id,"trap");
  assert.match(prologueFrame(60).caption,/spikes/);
  assert.equal(prologueAccent(62.1,62.3),"hero-death");
  assert.equal(prologueFrame(75).id,"tettel");
  assert.equal(prologueFrame(85.6).id,"wall");
  assert.equal(prologueAccent(85.4,85.6),"wall-raise");
  assert.equal(prologueFrame(103).title,1);
});

test("Alric spells his name on credit and Galvik remembers it at the grave",()=>{
  assert.equal(prologueFrame(5).id,"promise");
  assert.match(prologueFrame(5).caption,/burns down/);
  assert.equal(prologueFrame(31).id,"credit");
  assert.equal(prologueFrame(31).caption,"Alric. With a C.");
  assert.equal(prologueFrame(98).id,"marker");
  assert.equal(prologueFrame(98).caption,"With a C.");
  assert.equal(prologueFrame(98).speaker,"Galvik");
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

test("glass and footsteps are crossed once and never batched after stalls",()=>{
  assert.equal(prologueAccent(19.02,19.22),"copper-roll");
  assert.equal(prologueAccent(19.22,19.31),undefined);
  assert.equal(prologueAccent(102.7,103),"hero-step");
  assert.equal(prologueAccent(54,58.4),undefined);
});

test("the moving lens eases into and out of every cut without a held frame",()=>{
  for(const [i,shot] of shots.entries()){
    const end=shots[i+1]?.at??PROLOGUE_SECONDS;
    assert.ok(shot.fade>=.28&&end-shot.at-shot.fade>1.3);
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
