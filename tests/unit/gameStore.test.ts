import {createStockedShopState as createGameState} from "./shopFixtures.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { GameStore } from "../../src/game/gameStore.ts";

test("store processes a purchase request ID once without duplicate gold, items or notifications", () => {
  const initial = createGameState();
  const snapshot = structuredClone(initial);
  const store = new GameStore(initial);
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });
  assert.match(store.purchase("bread", 2, 100), /^Bought/);
  const purchased = store.state;
  assert.equal(purchased.shopEconomy.bag.bread, initial.shopEconomy.bag.bread + 2);
  assert.equal(purchased.shopEconomy.balance, initial.shopEconomy.balance - 4);
  assert.equal(notifications, 1);
  assert.match(store.purchase("bread", 2, 100), /already processed/);
  assert.equal(store.state, purchased);
  assert.equal(notifications, 1);
  assert.deepEqual(initial, snapshot);
});

test("rejected store purchases preserve state identity and never notify subscribers", () => {
  const initial = createGameState();
  const snapshot = structuredClone(initial);
  const store = new GameStore(initial);
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });
  assert.match(store.purchase("bread", 100, 1), /Not enough gold/);
  assert.match(store.purchase("bread", 0, 2), /positive whole quantity/);
  assert.match(store.purchase("bread", 100, 1), /already processed/);
  assert.equal(store.state, initial);
  assert.deepEqual(store.state, snapshot);
  assert.equal(notifications, 0);
});

test("store deduplicates discard requests and rejects empty discards without notification or refund", () => {
  const initial = createGameState();
  const store = new GameStore(initial);
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });
  assert.match(store.discard("bread", 100), /^Discarded/);
  const discarded = store.state;
  assert.equal(discarded.shopEconomy.bag.bread, initial.shopEconomy.bag.bread - 1);
  assert.equal(discarded.shopEconomy.balance, initial.shopEconomy.balance);
  assert.equal(notifications, 1);
  assert.match(store.discard("bread", 100), /already processed/);
  assert.match(store.purchase("bread", 1, 100), /already processed/);
  assert.equal(store.state, discarded);
  assert.equal(notifications, 1);
  const emptyInitial = {
    ...initial, shopEconomy: { ...initial.shopEconomy, bag: { ...initial.shopEconomy.bag, bread: 0 } },
  };
  const empty = new GameStore(emptyInitial);
  empty.subscribe(() => { notifications += 1; });
  assert.match(empty.discard("bread", 101), /out of/);
  assert.equal(empty.state, emptyInitial);
  assert.equal(notifications, 1);
});

test("one store endDay call advances exactly once and publishes one fully resolved state", () => {
  const initial = createGameState();
  const snapshot = structuredClone(initial);
  const store = new GameStore(initial);
  const observed: number[] = [];
  const unsubscribe = store.subscribe(() => { observed.push(store.state.day); });
  store.endDay();
  assert.equal(store.state.day, initial.day + 1);
  assert.equal(store.state.shopEconomy.dailySales.day, initial.day + 1);
  assert.deepEqual(observed, [2]);
  assert.equal(store.state.events.filter((event) => event.type === "day-started").length, 1);
  assert.deepEqual(initial, snapshot);
  unsubscribe();
  store.endDay();
  assert.equal(store.state.day, 3);
  assert.deepEqual(observed, [2]);
});

test("store shelf transfers notify only on success and share the authoritative economy", () => {
  const store = new GameStore(createGameState());
  const initial = store.state;
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });
  assert.match(store.transfer("shelf-1-slot-1", "healing-herb", "stock"), /^Placed/);
  assert.equal(store.state.shopEconomy.bag["healing-herb"], initial.shopEconomy.bag["healing-herb"] - 1);
  assert.equal(store.state.shopEconomy.slots[0].quantity, 1);
  assert.equal(notifications, 1);
  const stocked = store.state;
  store.transfer("shelf-1-slot-1", "bread", "stock");
  assert.equal(store.state, stocked);
  assert.equal(notifications, 1);
  assert.match(store.transfer("shelf-1-slot-1", "healing-herb", "remove"), /^Returned/);
  assert.equal(store.state.shopEconomy.slots[0].itemId,"healing-herb");
  assert.deepEqual(store.state.shopEconomy.bag,initial.shopEconomy.bag);
  assert.equal(notifications, 2);
  assert.match(store.assignShelfItem("shelf-1-slot-1",null),/cleared/);
  assert.deepEqual(store.state,initial);
  assert.equal(notifications,3);
});

test("restoring a campaign publishes once and resets transaction deduplication", () => {
  const store = new GameStore();
  store.purchase("bread", 1, 1);
  store.endDay();
  const fresh = createGameState();
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });
  store.restore(fresh);
  assert.equal(store.state, fresh);
  assert.equal(notifications, 1);
  assert.match(store.purchase("bread", 1, 1), /^Bought/);
  assert.equal(notifications, 2);
});

test("optional world profiling preserves committed state, notification order and scheduler ownership",()=>{
  const base=createGameState(7351);
  const control=new GameStore(base),observed=new GameStore(base);
  const phases:string[]=[];
  observed.setPerformanceProfiler((phase,work)=>{
    phases.push(phase);
    return work();
  });
  const a:number[]=[],b:number[]=[];
  control.subscribe(()=>a.push(control.state.worldClock.tick));
  observed.subscribe(()=>b.push(observed.state.worldClock.tick));
  control.enableLiveDungeon();observed.enableLiveDungeon();
  for(let i=0;i<101;i++){
    control.advanceWorldTime(1);
    observed.advanceWorldTime(1);
  }
  assert.deepEqual(observed.state,control.state);
  assert.deepEqual(a,b);
  assert.equal(phases.filter(p=>p==="world-scheduler").length,101);
  assert.equal(phases.filter(p=>p==="store-world-notify").length,101);
  assert(phases.includes("world-event-movement"));
  observed.setPerformanceProfiler(undefined);
  const count=phases.length;
  observed.advanceWorldTime(1);control.advanceWorldTime(1);
  assert.equal(phases.length,count);
  assert.deepEqual(observed.state,control.state);
  assert.deepEqual(a,b);
});
