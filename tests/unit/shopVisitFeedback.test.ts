import test from "node:test";
import assert from "node:assert/strict";
import type {WorldEvent} from "../../src/game/gameState.ts";
import {readShopVisitFeedback,additionalStarterRetryTicks} from "../../src/game/shopVisitFeedback.ts";
const event=(type:WorldEvent["type"],worldTick:number,extra:Partial<WorldEvent>={}):WorldEvent=>({
  id:type+worldTick,type,worldTick,day:Math.floor(worldTick/28800)+1,message:type,adventurerId:"a",...extra
});
const fail=(start:number)=>[event("shop-arrival",start),event("shop-walkout",start+1,{shopReason:"unavailable"}),event("shop-departure",start+2)];
test("feedback is visit-specific, bounded and reconstructed after JSON reload",()=>{
  const events=[...fail(10),...fail(10000),...fail(20000),...fail(30000)];
  const f=readShopVisitFeedback(events,"a",30002);
  assert.deepEqual(f,{atTick:30002,outcome:"unavailable",consecutiveUnavailable:3});
  assert.equal(additionalStarterRetryTicks(f),7200);
  assert.deepEqual(readShopVisitFeedback(JSON.parse(JSON.stringify(events)),"a",30002),f);
  assert.equal(readShopVisitFeedback(events,"b",30002),undefined);
  assert.equal(readShopVisitFeedback(events,"a",20002),undefined);
  assert.equal(readShopVisitFeedback([event("shop-departure",0)],"a",0),undefined);
  const served=[...events,event("shop-arrival",40000),event("sale",40001),event("shop-departure",40002)];
  assert.equal(additionalStarterRetryTicks(readShopVisitFeedback(served,"a",40002)),0);
  const reset=[...served,...fail(50000)];
  assert.equal(additionalStarterRetryTicks(readShopVisitFeedback(reset,"a",50002)),2400);
});
