import assert from "node:assert/strict";
import test from "node:test";
import {advanceDay,type GameState,SIMULATION_VERSION} from "../../src/game/gameState.ts";
import {createStockedShopState} from "./shopFixtures.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {activateLiveDungeon} from "../../src/game/liveDungeonRuntime.ts";
import {lastWorldTickOfDay} from "../../src/game/worldClock.ts";
import {currentShopVisitEvents,manuallyPaidVisitors} from "../../src/game/npcVisitors.ts";
import {startShopRequest} from "../../src/game/shopRuntime.ts";
import {forecastShoppingIntents} from "../../src/game/shopperIntents.ts";
import {pickUpShopItem,payReservedShopCart} from "../../src/game/shopCarts.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {summarizeLedger} from "../../src/game/merchantLedgerSummary.ts";

function dusk():GameState{
  const base=createStockedShopState(7351),tick=lastWorldTickOfDay(1);
  return {...base,worldClock:{...base.worldClock,tick},shopTraffic:{...base.shopTraffic,tick},
    adventurers:base.adventurers.map((h,i)=>i===0?{...h,gold:100,health:1,
      inventory:{...h.inventory,bread:0,healing:1}}:
      {...h,status:"off-duty" as const,floor:"away" as const,offDutyUntilTick:tick+1000,shopStayDays:0})};
}
const roundTrip=(s:GameState)=>parseSave(JSON.stringify(createSave(s)));
test("dawn preserves wounded visitors, real reservations and a paid visit until observed exit",()=>{
  const start=activateLiveDungeon(dusk()),id=start.adventurers[0].id;
  const line=forecastShoppingIntents(start).get(id)!.items[0];
  const held=pickUpShopItem(start,id,line.slotId).state;
  assert.notStrictEqual(held,start);
  const morning=advanceDay(held).state;
  assert.deepEqual(morning.adventurers.find(h=>h.id===id),held.adventurers[0]);
  assert.deepEqual(morning.shopCarts,held.shopCarts.map(c=>({...c,day:2})));
  assert.deepEqual(morning.shopEconomy.slots,held.shopEconomy.slots);
  assert(!morning.events.some(e=>e.day===2&&e.type==="healed"));
  const paid=payReservedShopCart(roundTrip(morning),id).state;
  assert.notStrictEqual(paid,morning);
  assert.equal(paid.shopEconomy.balance,held.shopEconomy.balance+line.subtotal);
  assert.equal(summarizeLedger(held,paid).bookedRevenue,0);
  assert.equal(manuallyPaidVisitors(paid.events,2).has(id),true);
  assert.equal(currentShopVisitEvents(paid.events,2,id).at(-1)?.type,"shop-arrival");
  assert(manuallyPaidVisitors(paid.events,3).has(id));
  assert(!forecastShoppingIntents({...paid,day:3}).has(id));
  const later=[...paid.events,{day:3,type:"shop-departure",adventurerId:id}];
  assert(!manuallyPaidVisitors(later,3).has(id));
  assert.deepEqual(roundTrip(paid),paid);
});
test("request deadline survives midnight and expires once on its original scheduled tick",()=>{
  const start=activateLiveDungeon(dusk()),id=start.adventurers[0].id;
  const empty={...start,shopEconomy:{...start.shopEconomy,
    slots:start.shopEconomy.slots.map(s=>({...s,quantity:0}))}};
  const plan=forecastShoppingIntents(empty).get(id)!;
  const requested=startShopRequest(empty,id,plan.wantedItemId!,plan.reason,10);
  assert.notStrictEqual(requested,empty);
  const dawn=advanceDay(requested).state;
  assert.deepEqual(dawn.shopRequests,requested.shopRequests);
  const store=new GameStore(roundTrip(dawn));
  const due=requested.shopRequests[0].dueTick;
  store.advanceWorldTime(due-store.state.worldClock.tick-1);
  assert.equal(store.state.shopRequests.length,1);
  store.advanceWorldTime(1);
  assert.equal(store.state.shopRequests.length,0);
  assert.equal(store.state.events.filter(e=>e.type==="shop-walkout"&&e.adventurerId===id).length,1);
  assert.deepEqual(roundTrip(store.state),store.state);
});
test("previous alpha visit semantics cannot be silently loaded",()=>{
  const old=structuredClone(createSave(createStockedShopState(7351))) as any;
  assert.equal(old.simulationVersion,SIMULATION_VERSION);
  old.simulationVersion=SIMULATION_VERSION-1;old.payload.simulationVersion=SIMULATION_VERSION-1;
  assert.throws(()=>parseSave(JSON.stringify(old)),/incompatible/);
});
