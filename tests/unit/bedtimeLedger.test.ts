import assert from "node:assert/strict";
import test from "node:test";
import { BED_HOLD_MS, sleepHoldProgress } from "../../src/bedtime.ts";
import { summarizeLedger,captureLedgerBoundary,restoreLedgerSummary } from "../../src/merchantLedger.ts";
import {createStockedShopState} from "./shopFixtures.ts";
import {lastWorldTickOfDay} from "../../src/game/worldClock.ts";
import {forecastShoppingIntents} from "../../src/game/shopperIntents.ts";
import {pickUpShopItem,payReservedShopCart} from "../../src/game/shopCarts.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import { createGameState, advanceDay } from "../../src/game/gameState.ts";

test("rest can only complete after an uninterrupted hold in reach",()=>{
  const start=100;
  assert.equal(sleepHoldProgress(start,start+100,true,true),100/BED_HOLD_MS);
  assert.equal(sleepHoldProgress(start,start+1499,true,true)<1,true);
  assert.equal(sleepHoldProgress(start,start+1500,true,true),1);
  assert.equal(sleepHoldProgress(start,start+5000,false,true),0);
  assert.equal(sleepHoldProgress(start,start+5000,true,false),0);
  assert.equal(sleepHoldProgress(start,Infinity,true,true),0);
  assert.equal(sleepHoldProgress(start,start-500,true,true),0);
});

test("ledger exactly reconciles one authoritative day without mutating the save",()=>{
  const before=createGameState(7351);
  const after=advanceDay(before).state;
  const snapshot=JSON.stringify(after);
  const summary=summarizeLedger(before,after);
  assert.equal(summary.closingDay,1);
  assert.equal(summary.morningDay,2);
  assert.equal(summary.beforeGold,before.shopEconomy.balance);
  assert.equal(summary.afterGold,after.shopEconomy.balance);
  assert.equal(summary.overnightChange,after.shopEconomy.balance-before.shopEconomy.balance);
  assert.equal(summary.soldUnits,summary.receipts.reduce((n,r)=>n+r.quantity,0));
  assert.equal(summary.bookedRevenue,summary.receipts.reduce((n,r)=>n+r.revenue,0));
  assert.equal(summary.relevantEvents.length,after.events.length-before.events.length);
  assert(summary.safeChronicle.every(e=>!["dungeon-exploration","level7-exploration","dungeon-outcome"]
    .includes(e.type)));
  assert.equal(JSON.stringify(after),snapshot,"Rendering the book cannot alter GameState");
  assert.throws(()=>summarizeLedger(before,before),RangeError);
});

test("same-world simulation and ledger report are deterministic",()=>{
  const start=createGameState(7351),first=advanceDay(start).state;
  const same=advanceDay(createGameState(7351)).state;
  assert.deepEqual(summarizeLedger(start,first),summarizeLedger(start,same));
});

test("a real day-two checkout cannot rewrite the prior folio after reload",()=>{
  const base=createStockedShopState(7351),id=base.adventurers[0].id,tick=lastWorldTickOfDay(1);
  const ready={...base,worldClock:{...base.worldClock,tick},shopTraffic:{...base.shopTraffic,tick},
    adventurers:base.adventurers.map(h=>h.id===id?{...h,gold:100}:h)};
  const line=forecastShoppingIntents(ready).get(id)!.items[0];
  const held=pickUpShopItem(ready,id,line.slotId).state;
  assert.notStrictEqual(held,ready);
  const dawn=advanceDay(held).state;
  const marker=captureLedgerBoundary(held,dawn);
  const closing=summarizeLedger(held,dawn);
  const paid=payReservedShopCart(dawn,id,false,"Tettel").state;
  assert.equal(paid.shopEconomy.balance,dawn.shopEconomy.balance+line.subtotal);
  assert.equal(paid.shopEconomy.dailySales.revenue,line.subtotal);
  assert.equal(closing.bookedRevenue,0);
  assert.equal(closing.overnightChange,0);
  const loaded=parseSave(JSON.stringify(createSave(paid)));
  assert.deepEqual(restoreLedgerSummary(marker,loaded),closing);
  assert.equal(restoreLedgerSummary({...marker,afterEvents:loaded.events.length+1},loaded),null);
  assert.equal(restoreLedgerSummary({...marker,seed:marker.seed+1},loaded),null);
});
