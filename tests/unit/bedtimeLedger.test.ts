import assert from "node:assert/strict";
import test from "node:test";
import { BED_HOLD_MS, sleepHoldProgress } from "../../src/bedtime.ts";
import { summarizeLedger,captureLedgerBoundary,restoreLedgerSummary } from "../../src/game/merchantLedgerSummary.ts";
import {createStockedShopState} from "./shopFixtures.ts";
import {lastWorldTickOfDay} from "../../src/game/worldClock.ts";
import {restoreSleepEchoRecap,sleepEchoReplayTarget} from "../../src/ledgerSleepEchoes.ts";
import type {WorldFeedEntry} from "../../src/game/worldFeedProjection.ts";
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
  const newlyBooked=after.events.filter(e=>!before.events.some(prior=>prior.id===e.id));
  assert.equal(summary.arrivals,newlyBooked.filter(e=>e.type==="shop-arrival").length);
  assert.equal(summary.departures,newlyBooked.filter(e=>e.type==="shop-departure").length);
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

test("completed sleep recap restores all canonical entries without reconstructing final-state deltas",()=>{
  const entry:WorldFeedEntry={id:"echo",category:"combat",priority:2,title:"Victory",
    detail:"Committed loot",target:{kind:"recorded-fight",eventId:"tape",featureId:"site",siteCycle:2}};
  const recap={startTick:100,endTick:28800,completed:true,
    echoes:Array.from({length:15},(_,i)=>({observedTick:101+i,entry:{...entry,id:"echo-"+i}}))};
  assert.deepEqual(restoreSleepEchoRecap(JSON.parse(JSON.stringify(recap)),2),recap);
  assert.equal(restoreSleepEchoRecap(recap,3),null);
  assert.equal(restoreSleepEchoRecap({...recap,completed:false},2),null);
  assert.equal(restoreSleepEchoRecap({...recap,echoes:[recap.echoes[0],recap.echoes[0]]},2),null);
  assert.equal(restoreSleepEchoRecap({...recap,echoes:[...recap.echoes].reverse()},2),null);
  assert.equal(restoreSleepEchoRecap({...recap,echoes:[{observedTick:28801,entry}]},2),null);
  assert.equal(restoreSleepEchoRecap({...recap,echoes:[{observedTick:101,entry:{...entry,target:{kind:"recorded-fight"}}}]},2),null);
  assert.equal(restoreSleepEchoRecap(undefined,2),null);
});

test("ledger never redirects a historical echo to a live or unrelated fight",()=>{
  const state=createGameState(7351);
  const target={kind:"recorded-fight",eventId:"tape",featureId:"site",siteCycle:2} as const;
  const tape={id:"tape",day:1,type:"dungeon-live",message:"Recorded victory",
    dungeonReplay:{encounters:[{featureId:"site",siteCycle:2,combat:{outcome:"heroes",frames:[{t:0}]}}]}} as unknown as typeof state.events[number];
  const recorded={...state,events:[...state.events,tape]};
  assert.deepEqual(sleepEchoReplayTarget(recorded,target),target);
  assert.equal(sleepEchoReplayTarget(state,target),null);
  assert.equal(sleepEchoReplayTarget(recorded,{...target,siteCycle:3}),null);
  assert.equal(sleepEchoReplayTarget(recorded,{...target,eventId:"other"}),null);
  assert.equal(sleepEchoReplayTarget(recorded,{kind:"combat",fightId:"site"}),null);
  assert.equal(sleepEchoReplayTarget(recorded,{kind:"hero",heroId:state.adventurers[0].id}),null);
});

test("the pending ledger names only the unlocks earned inside the overnight boundary",()=>{
  const before={...createGameState(42),galvikXpTenths:599};
  const dawn={...advanceDay(before).state,galvikXpTenths:2100};
  const marker=captureLedgerBoundary(before,dawn);
  const later={...dawn,galvikXpTenths:3300};
  const expected=["forge","fishing","water","graveyard"];
  assert.deepEqual(summarizeLedger(before,dawn).overnightUnlocks,expected);
  assert.deepEqual(restoreLedgerSummary(marker,later)?.overnightUnlocks,expected);
  assert.deepEqual(summarizeLedger(before,{...dawn,galvikXpTenths:599}).overnightUnlocks,[]);
  assert.equal(restoreLedgerSummary({...marker,afterXp:3301},later),null);
});
