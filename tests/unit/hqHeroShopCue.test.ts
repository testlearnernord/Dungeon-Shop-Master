import assert from "node:assert/strict";
import test from "node:test";
import {hqShopCue} from "../../src/game/hqShopCue.ts";
import {hqHeroGroundLift} from "../../src/game/hqHeroGroundLift.ts";
import type {NpcShopGestureInput} from "../../src/game/npcShopGestures.ts";

const base:NpcShopGestureInput={phase:"queueing",shoppingPhase:"awaiting-checkout",reason:"no-need",moving:false,time:2,slot:0,carrying:false,confirmedAction:null,confirmedSeconds:0,conversing:false};
const cue=(changes:Partial<NpcShopGestureInput>,gait=0)=>hqShopCue({...base,...changes},gait);
test("HQ shop projection follows committed gesture priority without claiming physical merchandise support",()=>{
  assert.equal(cue({}).status,"hq");
  assert.deepEqual(cue({moving:true},0),{status:"hq",action:"hero.walk",progress:0});
  assert.deepEqual(cue({confirmedAction:"paid",confirmedSeconds:.475}),{status:"hq",action:"shop.checkout.paid",progress:.5});
  assert.deepEqual(cue({confirmedAction:"pickup",confirmedSeconds:.5}),{status:"legacy",reason:"merchandise"});
  assert.deepEqual(cue({carrying:true,moving:true}),{status:"legacy",reason:"merchandise"});
  assert.deepEqual(cue({shoppingPhase:"selling-loot",phase:"considering"}),{status:"legacy",reason:"buyback"});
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

test("supported small committed stock uses walking carry and stationary hold only",()=>{
  assert.deepEqual(hqShopCue({...base,carrying:true,moving:true},0,true),{status:"hq",action:"shop.carry.one_hand",progress:0,occupied:"Right"});
  assert.deepEqual(hqShopCue({...base,carrying:true},0,true),{status:"hq",action:"shop.carry.two_hand",progress:.4,occupied:"Both"});
  assert.deepEqual(hqShopCue({...base,carrying:true,confirmedAction:"pickup",confirmedSeconds:.5},0,true),{status:"legacy",reason:"merchandise"});
  assert.deepEqual(hqShopCue({...base,carrying:true,conversing:true},0,true),{status:"legacy",reason:"merchandise"});
  assert.deepEqual(hqShopCue({...base,carrying:true,shoppingPhase:"selling-loot"},0,true),{status:"legacy",reason:"buyback"});
});
