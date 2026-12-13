import assert from "node:assert/strict";
import test from "node:test";
import {hqShopCue,HQ_SHOP_WALK_SECONDS,HQ_SHOP_CARRY_WALK_SECONDS} from "../../src/game/hqShopCue.ts";
import {npcLocomotion} from "../../src/game/npcLocomotion.ts";
import {readFileSync} from "node:fs";
import {hqHeroGroundLift} from "../../src/game/hqHeroGroundLift.ts";
import type {NpcShopGestureInput} from "../../src/game/npcShopGestures.ts";

const base:NpcShopGestureInput={phase:"queueing",shoppingPhase:"awaiting-checkout",reason:"no-need",moving:false,time:2,slot:0,carrying:false,confirmedAction:null,confirmedSeconds:0,conversing:false};
const cue=(changes:Partial<NpcShopGestureInput>,gait=0)=>hqShopCue({...base,...changes},gait);
test("HQ shop projection follows committed gesture priority without claiming physical merchandise support",()=>{
  assert.equal(cue({}).status,"hq");
  assert.deepEqual(cue({moving:true},0),{status:"hq",action:"hero.walk",progress:0});
  assert.deepEqual(cue({confirmedAction:"paid",confirmedSeconds:.475}),{status:"hq",action:"shop.checkout.paid",progress:.5});
  assert.deepEqual(cue({confirmedAction:"pickup",confirmedSeconds:.5}),{status:"hq",action:"shop.pickup",progress:1-.5/1.15});
  assert.deepEqual(cue({carrying:true,moving:true}),{status:"hq",action:"shop.carry.one_hand",progress:0});
  assert.deepEqual(cue({shoppingPhase:"selling-loot",phase:"considering"}),{status:"hq",action:"shop.inspect",progress:.5});
  const expired=cue({confirmedAction:"paid",confirmedSeconds:0});
  assert.equal(expired.status==="hq"&&expired.action,"shop.checkout.wait");
  const conversation=cue({conversing:true,moving:true});
  assert.equal(conversation.status==="hq"&&conversation.action,"shop.conversation");
  const browsing=cue({phase:"considering",shoppingPhase:"considering-item"});
  assert.equal(browsing.status==="hq"&&browsing.action,"shop.inspect");
  const attention=cue({shoppingPhase:"waiting-for-credit",time:1});
  assert.equal(attention.status==="hq"&&attention.action,"shop.request.attention");
  const waiting=cue({shoppingPhase:"waiting-for-restock",time:5});
  assert.equal(waiting.status==="hq"&&waiting.action,"shop.wait");
});
test("sampled lifts are small and never flatten run, death, roll or grapple",()=>{
  for(const body of ["female","male"] as const){
    for(const id of ["female-000","female-001","female-008","female-012","female-013","female-020","female-030","female-041","female-047"]){
      assert(hqHeroGroundLift(body,id)>0&&hqHeroGroundLift(body,id)<=.025);
    }
    for(const id of ["female-004","female-042","female-058","male-027","female-061","unknown","__proto__"])
      assert.equal(hqHeroGroundLift(body,id),0);
  }
});

test("Committed cart uses walking carry and stationary hold through ordinary interactions",()=>{
  assert.deepEqual(hqShopCue({...base,carrying:true,moving:true},0,true),{status:"hq",action:"shop.carry.one_hand",progress:0,occupied:"Right"});
  assert.deepEqual(hqShopCue({...base,carrying:true},0,true),{status:"hq",action:"shop.carry.two_hand",progress:.4,occupied:"Both"});
  assert.deepEqual(hqShopCue({...base,carrying:true,confirmedAction:"pickup",confirmedSeconds:.5},0,true),{status:"hq",action:"shop.pickup",progress:1-.5/1.15,occupied:"Right"});
  assert.deepEqual(hqShopCue({...base,carrying:true,conversing:true},0,true),{status:"hq",action:"shop.carry.two_hand",progress:.4,occupied:"Both"});
  assert.deepEqual(hqShopCue({...base,carrying:true,shoppingPhase:"selling-loot"},0,true),{status:"hq",action:"shop.carry.two_hand",progress:.4,occupied:"Both"});
});

test("HQ shop uses full authored walk and carry duration instead of the fast legacy leg cycle",()=>{
  const audit=JSON.parse(readFileSync(new URL("../../assets/tripo/hq-heroes.audit.json",import.meta.url),"utf8"));
  const female=audit.bodies.find(b=>b.body==="female");
  assert.equal(HQ_SHOP_WALK_SECONDS,female.clips.find(c=>c.id==="female-020").duration);
  assert.equal(HQ_SHOP_CARRY_WALK_SECONDS,female.clips.find(c=>c.id==="female-007").duration);
  const walking={...base,moving:true};
  const carry={...walking,carrying:true};
  for(const [input,period,supported,action] of [
    [walking,HQ_SHOP_WALK_SECONDS,false,"hero.walk"],
    [carry,HQ_SHOP_CARRY_WALK_SECONDS,true,"shop.carry.one_hand"],
  ] as const){
    const sample=(seconds:number)=>hqShopCue(input,seconds,supported);
    const quarter=sample(period/4);
    assert(quarter.status==="hq");
    assert.equal(quarter.action,action);
    assert(Math.abs(quarter.progress-.25)<1e-8);
    const repeat=sample(period);
    assert(repeat.status==="hq"&&Math.abs(repeat.progress)<1e-8);
    const nominal=npcLocomotion({x:0,z:0},{x:2.1,z:0},1);
    const slower=npcLocomotion({x:0,z:0},{x:1.05,z:0},1);
    const atNominal=sample(nominal.strideScale),atHalf=sample(slower.strideScale);
    assert(atNominal.status==="hq"&&atHalf.status==="hq");
    assert(Math.abs(atNominal.progress-1/period)<1e-8);
    assert(Math.abs(atHalf.progress-atNominal.progress/2)<1e-8);
    assert(atNominal.progress<.5,"Full clip must not complete in under two nominal seconds");
  }
  assert.deepEqual(hqShopCue({...base,carrying:true},100,true),
    {status:"hq",action:"shop.carry.two_hand",progress:.4,occupied:"Both"});
});

test("missing stock mesh and buyback never force a ready HQ body into legacy",()=>{
  assert.deepEqual(hqShopCue({...base,carrying:true},0),{status:"hq",action:"shop.carry.two_hand",progress:.4});
  assert.deepEqual(hqShopCue({...base,shoppingPhase:"selling-loot",moving:true},0),{status:"hq",action:"hero.walk",progress:0});
});
