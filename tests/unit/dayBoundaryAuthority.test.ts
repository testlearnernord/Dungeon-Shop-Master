import assert from "node:assert/strict";
import test from "node:test";
import {createStockedShopState} from "./shopFixtures.ts";
import {advanceDay,type GameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {startShopRequest} from "../../src/game/shopRuntime.ts";
import {lastWorldTickOfDay,WORLD_TICKS_PER_DAY} from "../../src/game/worldClock.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";

test("store and pure callers use the same day boundary, including pending request expiry",()=>{
  const base=createStockedShopState(7351),id=base.adventurers[0].id;
  const tick=lastWorldTickOfDay(1)-10;
  const state:GameState={...base,worldClock:{...base.worldClock,tick},
    shopTraffic:{...base.shopTraffic,tick},
    adventurers:base.adventurers.map((h,i)=>i===0?{...h,gold:100,
      inventory:{...h.inventory,bread:0,healing:0},equipment:{weapon:null,armor:null}}:h),
    shopEconomy:{...base.shopEconomy,slots:base.shopEconomy.slots.map(s=>({...s,quantity:0}))}};
  const requested=startShopRequest(state,id,"bread","unavailable",5);
  assert.notStrictEqual(requested,state);
  for(const enabled of [false,true]){
    const store=new GameStore(requested);
    if(enabled)store.enableLiveDungeon();
    const before=store.state;
    const expected=advanceDay(before).state;
    let notifications=0;store.subscribe(()=>notifications++);
    store.endDay();
    assert.deepEqual(store.state,expected);
    assert.equal(notifications,1);
    assert.equal(store.state.day,2);
    assert.equal(store.state.worldClock.tick,WORLD_TICKS_PER_DAY);
    assert.equal(store.state.events.filter(e=>e.type==="shop-walkout"&&e.adventurerId===id).length,1);
    assert.equal(store.state.events.filter(e=>e.type==="day-started").length,1);
    assert.equal(store.state.shopRequests.length,0);
    assert.equal(store.state.shopEconomy.balance,before.shopEconomy.balance);
    assert.deepEqual(parseSave(JSON.stringify(createSave(store.state))),store.state);
  }
});
