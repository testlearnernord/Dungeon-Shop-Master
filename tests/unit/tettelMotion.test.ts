import assert from "node:assert/strict";
import test from "node:test";
import {
  sampleTettelMotion,advanceTettelWalkDistance,
  validTettelRenderStep,tettelServiceAgeSeconds,
  TETTEL_IDLE_PULSE_SECONDS,TETTEL_IDLE_SAFE_SECONDS,
  TETTEL_WALK_CYCLE_METRES,TETTEL_WORK_GESTURE_SECONDS,
} from "../../src/game/tettelMotion.ts";

test("Tettel's idle returns smoothly to the same pose without 0.6s snapping",()=>{
  const at=(t:number)=>sampleTettelMotion("idle",t);
  assert.equal(at(0).clip,"idle_minimal");
  assert.equal(at(0).progress,at(TETTEL_IDLE_PULSE_SECONDS).progress);
  assert.equal(at(0).progress,0);
  assert.equal(at(TETTEL_IDLE_PULSE_SECONDS/2).progress,
    TETTEL_IDLE_SAFE_SECONDS/4.958);
  const nearStart=at(.001).progress,nearEnd=at(TETTEL_IDLE_PULSE_SECONDS-.001).progress;
  assert(nearStart<1e-6&&nearEnd<1e-6);
  for(let t=0;t<10;t+=.037){
    const p=at(t).progress;
    assert(p>=0&&p<=TETTEL_IDLE_SAFE_SECONDS/4.958);
  }
  assert.notEqual(at(.36).progress,at(.72).progress);
});
test("walking samples progress from actual travel, not simulated time or idle clock",()=>{
  const first=sampleTettelMotion("move",0,.45);
  const later=sampleTettelMotion("move",99,.45);
  assert.equal(first.clip,"walk_quirky");
  assert.equal(first.progress,later.progress);
  assert.equal(first.progress,.45/TETTEL_WALK_CYCLE_METRES);
  assert(Math.abs(sampleTettelMotion("move",0,TETTEL_WALK_CYCLE_METRES).progress)<1e-10);
  assert.equal(advanceTettelWalkDistance(2,0),2);
  assert.equal(advanceTettelWalkDistance(2,.05),2.05);
  assert.equal(advanceTettelWalkDistance(2,100),2);
  assert.equal(advanceTettelWalkDistance(2,NaN),2);
});
test("Tettel's real restock stages select one authored gesture, never endlessly loop",()=>{
  for(const phase of ["collect","stock"] as const){
    const start=sampleTettelMotion(phase,0);
    const middle=sampleTettelMotion(phase,.55);
    assert.equal(start.clip,"pickup_restock_combo");
    assert.equal(start.workGesture,true);
    assert.equal(middle.clip,"pickup_restock_combo");
    assert(middle.progress>start.progress);
    const done=sampleTettelMotion(phase,TETTEL_WORK_GESTURE_SECONDS);
    assert.equal(done.clip,"idle_minimal");
    assert.equal(done.workGesture,false);
  }
  assert(sampleTettelMotion("collect",0).progress<sampleTettelMotion("stock",0).progress);
  assert.equal(sampleTettelMotion("idle",NaN).progress,0);
});

test("low-FPS catch-up does not reject legitimate multiple committed steps",()=>{
  // The world pacer may commit up to 8 ticks per frame, not just 1.
  assert.equal(validTettelRenderStep(.3675,5),true);
  assert.equal(validTettelRenderStep(.58,8),true);
  assert.equal(validTettelRenderStep(.50,5),false);
  assert.equal(validTettelRenderStep(.35,0),false);
  assert.equal(validTettelRenderStep(.1,9),false);
  assert.equal(validTettelRenderStep(.1,-1),false);
  assert.equal(advanceTettelWalkDistance(1,.3675,5),1.3675);
});
test("gait distance stays continuous across customer blockages and resumes",()=>{
  const before=advanceTettelWalkDistance(2,.0735,0);
  const blocked=advanceTettelWalkDistance(before,0,5);
  assert.equal(blocked,before);
  const resumed=advanceTettelWalkDistance(blocked,.3675,5);
  assert.equal(resumed,blocked+.3675);
  assert.equal(sampleTettelMotion("move",0,resumed).progress,
    (resumed%TETTEL_WALK_CYCLE_METRES)/TETTEL_WALK_CYCLE_METRES);
});
test("saved service age prevents replaying a completed placement gesture on reload",()=>{
  const age=tettelServiceAgeSeconds(100,40,0);
  assert.equal(age,3);
  assert(age>TETTEL_WORK_GESTURE_SECONDS);
  assert.equal(sampleTettelMotion("stock",age).clip,"idle_minimal");
  assert.equal(sampleTettelMotion("collect",age).workGesture,false);
  const active=tettelServiceAgeSeconds(100,90,.5);
  assert.equal(active,.525);
  assert.equal(sampleTettelMotion("stock",active).clip,"pickup_restock_combo");
  assert.equal(tettelServiceAgeSeconds(100,101),0);
  assert.equal(tettelServiceAgeSeconds(100,100,2),.05);
});


test("compact carried supplies use one hand while bulky equipment uses two",async()=>{
  const {tettelCarryStyle}=await import("../../src/game/tettelMotion.ts");
  assert.equal(tettelCarryStyle(null),"none");
  for(const id of ["bread","healing-herb","mana-potion"] as const)
    assert.equal(tettelCarryStyle(id),"one-hand");
  for(const id of ["iron-sword","spear","leather-vest","forged-staff"] as const)
    assert.equal(tettelCarryStyle(id),"two-hand");
});
test("occasional idle scratch has eased entry/exit and does not become an incessant loop",async()=>{
  const {sampleTettelAmbient,TETTEL_AMBIENT_CYCLE_SECONDS}=await import("../../src/game/tettelMotion.ts");
  const scratch=sampleTettelAmbient(11.9);
  assert(scratch.scratchWeight>.8);
  assert.equal(sampleTettelAmbient(0).scratchWeight,0);
  assert.equal(sampleTettelAmbient(5).scratchWeight,0);
  assert.equal(sampleTettelAmbient(15).scratchWeight,0);
  assert.equal(sampleTettelAmbient(TETTEL_AMBIENT_CYCLE_SECONDS).scratchWeight,0);
  assert(sampleTettelAmbient(11.01).scratchWeight<.001);
  assert(sampleTettelAmbient(12.74).scratchWeight<.01);
  assert(sampleTettelAmbient(11.9).lookYaw!==sampleTettelAmbient(0).lookYaw);
  assert(Number.isFinite(sampleTettelAmbient(NaN).headNod));
});
test("cashier transaction has separate receive and offer beats and ends before service finishes",async()=>{
  const {sampleTettelCashierGesture}=await import("../../src/game/tettelMotion.ts");
  const early=sampleTettelCashierGesture(.55);
  assert(early.receiveWeight>.9);
  assert.equal(early.offerWeight,0);
  assert(early.receivePinch>0);
  const later=sampleTettelCashierGesture(1.95);
  assert.equal(later.receiveWeight,0);
  assert(later.offerWeight>.9);
  assert.equal(later.receivePinch,0);
  for(const age of [-1,3,7,NaN,Infinity]){
    const none=sampleTettelCashierGesture(age);
    assert.equal(none.receiveWeight,0);
    assert.equal(none.offerWeight,0);
    assert.equal(none.receivePinch,0);
  }
  assert.equal(sampleTettelCashierGesture(3).headNod,0);
});


test("ambient variants remain exclusive, repeat predictably, and never scratch while apron is touched",async()=>{
  const {sampleTettelAmbient,TETTEL_AMBIENT_CYCLE_SECONDS}=await import("../../src/game/tettelMotion.ts");
  const scratch=sampleTettelAmbient(11.9);
  const apron=sampleTettelAmbient(TETTEL_AMBIENT_CYCLE_SECONDS+18.9);
  const fidget=sampleTettelAmbient(TETTEL_AMBIENT_CYCLE_SECONDS*2+13.9);
  assert(scratch.scratchWeight>.8&&scratch.apronWeight===0&&scratch.fidgetWeight===0);
  assert(apron.apronWeight>.8&&apron.scratchWeight===0&&apron.fidgetWeight===0);
  assert(fidget.fidgetWeight>.8&&fidget.scratchWeight===0&&fidget.apronWeight===0);
  assert.equal(sampleTettelAmbient(TETTEL_AMBIENT_CYCLE_SECONDS*3).scratchWeight,0);
});
test("Tettel head follows only nearby front-facing live shoppers",async()=>{
  const {sampleTettelNearbyLook}=await import("../../src/game/tettelMotion.ts");
  const tettel={x:0,z:0,yaw:0};
  assert(sampleTettelNearbyLook(tettel,[{x:1,z:2,phase:"browsing"}])>0);
  assert(sampleTettelNearbyLook(tettel,[{x:-1,z:2,phase:"browsing"}])<0);
  assert.equal(sampleTettelNearbyLook(tettel,[{x:0,z:-2,phase:"browsing"}]),0);
  assert.equal(sampleTettelNearbyLook(tettel,[{x:1,z:2,phase:"leaving"}]),0);
  assert.equal(sampleTettelNearbyLook(tettel,[{x:0,z:4,phase:"browsing"}]),0);
  assert.equal(sampleTettelNearbyLook(tettel,[]),0);
  assert.equal(sampleTettelNearbyLook({x:NaN,z:0,yaw:0},[{x:0,z:1,phase:"browsing"}]),0);
  const near=sampleTettelNearbyLook(tettel,[
    {x:2,z:2,phase:"queueing"},{x:-.7,z:1.5,phase:"entering"},
  ]);
  assert(near<0,"nearer visitor should win without changing saved AI");
});


test("Tettel looks toward the actual player or physical heroes at comparable range",async()=>{
  const {sampleTettelAttention}=await import("../../src/game/tettelMotion.ts");
  const employee={x:0,z:0,yaw:0,headY:1.43};
  const heroes=[{x:1.5,z:2,phase:"browsing",y:1.45}];
  const heroOnly=sampleTettelAttention(employee,heroes);
  assert.equal(heroOnly.kind,"hero");
  assert(heroOnly.yaw>.29&&heroOnly.yaw<=.52);
  assert(Math.abs(heroOnly.pitch)<.02);
  const player=sampleTettelAttention(employee,heroes,{x:-1.2,y:1.7,z:1.9});
  assert.equal(player.kind,"player","prefer the player at a comparable distance");
  assert(player.yaw<-.2);
  assert(player.pitch>.04&&player.pitch<.17);
  assert.equal(sampleTettelAttention(employee,heroes,{x:0,y:8,z:2}).kind,"hero",
    "never track the player through floors");
  assert.equal(sampleTettelAttention(employee,[],{x:0,y:1.7,z:-2}).kind,null,
    "never turn the head backward");
  assert.equal(sampleTettelAttention(employee,[],{x:2,y:1.7,z:3}).kind,"player");
  assert.equal(sampleTettelAttention(employee,[],{x:0,y:1.7,z:6}).kind,null);
  assert.equal(sampleTettelAttention(employee,[{x:-1,z:2,phase:"leaving",y:1.4}]).kind,null);
  assert.equal(sampleTettelAttention(employee,[],{x:NaN,y:1.7,z:1}).kind,null);
  assert.equal(sampleTettelAttention(employee,[],{x:1,y:1.7,z:1}).yaw,.52);
});
test("Tettel prefers the nearest hero unless the player is comparably close",async()=>{
  const {sampleTettelAttention}=await import("../../src/game/tettelMotion.ts");
  const employee={x:0,z:0,yaw:0,headY:1.43};
  assert.equal(sampleTettelAttention(employee,[{x:-.7,z:1.4,phase:"queueing"}],
    {x:2.5,y:1.7,z:3}).kind,"hero");
  assert.equal(sampleTettelAttention(employee,[{x:1.3,z:1.5,phase:"browsing"}],
    {x:-1.2,y:1.7,z:1.5}).kind,"player");
});
