import assert from "node:assert/strict";
import test from "node:test";
import {buildSpearCorrectionProfile,sampleSpearCorrectionProfile,SPEAR_CORRECTION_LIMIT,SPEAR_STEP_LIMIT,SPEAR_PROFILE_STEPS} from "../fixtures/hqHeroSpearCorrectionProfile.mjs";

const angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.reduce((sum,v,i)=>sum+v*b[i],0))));
const q=(degrees)=>[Math.sin(degrees*Math.PI/360),0,0,Math.cos(degrees*Math.PI/360)];

test("continuous correction handles abrupt sign flips without changing the source",()=>{
  const raw=Array.from({length:61},(_,i)=>q(i>=18&&i<25?-60:60));
  const copy=structuredClone(raw);
  const profile=buildSpearCorrectionProfile(raw);
  assert.deepEqual(raw,copy);
  const points=Array.from({length:121},(_,i)=>sampleSpearCorrectionProfile(profile,i/120));
  for(let i=0;i<points.length;i++){
    assert(Math.abs(Math.hypot(...points[i])-1)<1e-10);
    assert(angle(points[i],[0,0,0,1])<=SPEAR_CORRECTION_LIMIT+1e-9);
    if(i)assert(angle(points[i-1],points[i])<=SPEAR_STEP_LIMIT/2+1e-9);
  }
  assert.deepEqual(sampleSpearCorrectionProfile(profile,.37),sampleSpearCorrectionProfile(buildSpearCorrectionProfile(copy),.37));
  assert(angle(sampleSpearCorrectionProfile(profile,0),q(60))<1e-7);
});
test("constant profiles, antipodal quaternions and malformed samples",()=>{
  const raw=Array.from({length:SPEAR_PROFILE_STEPS+1},(_,i)=>q(25).map(v=>i%2?-v:v));
  const profile=buildSpearCorrectionProfile(raw);
  assert(angle(sampleSpearCorrectionProfile(profile,.123),q(25))<1e-7);
  assert.throws(()=>buildSpearCorrectionProfile(raw.slice(1)),/inventory/);
  assert.throws(()=>buildSpearCorrectionProfile(raw.map(()=>q(90))),/budget/);
  assert.throws(()=>sampleSpearCorrectionProfile(profile,1.1),/sample/);
});
