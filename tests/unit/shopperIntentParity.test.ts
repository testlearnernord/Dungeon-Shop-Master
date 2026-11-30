import assert from "node:assert/strict";
import test from "node:test";
import {createStockedShopState} from "./shopFixtures.ts";
import {forecastShoppingIntents,type ShoppingInterest} from "../../src/game/shopperIntents.ts";
import {ITEMS,type ItemId} from "../../src/game/economy.ts";
import {historicalTradeProjection} from "./legacyTradeOracle.ts";
import {equipOwnedGear} from "../../src/game/gearCatalog.ts";
import {manuallyPaidVisitors} from "../../src/game/npcVisitors.ts";
import {pickUpShopItem,payReservedShopCart} from "../../src/game/shopCarts.ts";
import type {GameState} from "../../src/game/gameState.ts";

/** Independent pre-refactor oracle. Delete with the retired projection
 * after the measured parity checkpoint; no production dependency on it. */
function legacyChoices(state:GameState){
  const paid=manuallyPaidVisitors(state.events,state.day);
  const adventurers=state.adventurers.map(hero=>{
    if(paid.has(hero.id))return {...hero,status:"returning" as const,floor:"transit" as const,shopStayDays:0};
    const cart=state.shopCarts.find(c=>c.heroId===hero.id);
    if(!cart)return hero;
    let bread=hero.inventory.bread,healing=hero.inventory.healing,gold=hero.gold;
    let owner=hero;
    for(const line of cart.lines){
      const item=ITEMS.find(i=>i.id===line.itemId);
      if(!item)continue;
      gold-=line.subtotal;
      if(item.id==="bread")bread+=line.quantity;
      if(item.id==="healing-herb")healing+=line.quantity;
      owner=equipOwnedGear(owner,item.id)??owner;
    }
    return {...owner,gold,inventory:{...owner.inventory,bread,healing}};
  });
  const result=new Map<string,ShoppingInterest[]>();
  for(const e of historicalTradeProjection({...state,adventurers},state.day+1).events){
    if(e.type!=="sale"||!e.adventurerId||!e.itemId||!e.quantity||!e.revenue)continue;
    const lines=result.get(e.adventurerId)??[];
    lines.push({slotId:e.id.slice(e.id.lastIndexOf(":sale:")+6),itemId:e.itemId,
      quantity:e.quantity,subtotal:e.revenue});
    result.set(e.adventurerId,lines);
  }
  return result;
}
function assertParity(state:GameState){
  const copy=structuredClone(state);
  const expected=legacyChoices(state),actual=forecastShoppingIntents(state);
  for(const [id,intent] of actual){
    assert.deepEqual(intent.items,expected.get(id)??[]);
    assert.equal(intent.total,intent.items.reduce((sum,line)=>sum+line.subtotal,0));
  }
  for(const [id,lines] of expected)assert.deepEqual(actual.get(id)?.items,lines);
  assert.deepEqual(state,copy,"neither planning path may mutate authoritative state");
}
test("pure shopping choices preserve legacy decisions across class, health, budget, scarcity and competing visitors",()=>{
  const base=createStockedShopState(7351);
  const assortments:ItemId[][]=[
    ["bread","bread","healing-herb","iron-sword","spear","staff","leather-vest","mana-potion"],
    ["forged-sword-shield","forged-spear","forged-staff","ghoul-leather-vest","bread","healing-herb","leather-vest","bread"],
    ["bread","healing-herb","spear","iron-sword","staff","mana-potion","bread","healing-herb"],
  ];
  for(const gold of [0,4,8,9,14,25,60,100])
    for(const wounded of [false,true])
      for(const assortment of assortments){
        const state:GameState={...base,adventurers:base.adventurers.map((h,i)=>i<3?{
          ...h,role:(["tank","DPS","healer"] as const)[i],
          status:"at-shop",floor:"shop",gold:gold+i,
          health:wounded?1:h.health,inventory:{...h.inventory,bread:i%2,healing:0},
          equipment:{weapon:null,armor:null}}:h),
          shopEconomy:{...base.shopEconomy,slots:base.shopEconomy.slots.map((slot,i)=>({
            ...slot,itemId:assortment[i],quantity:i%3===0?1:2}))}};
        assertParity(state);
      }
});
test("parity also covers real reservations, other customers, paid visitors and immutable receipts",()=>{
  const base=createStockedShopState(7351),id=base.adventurers[0].id;
  let state:GameState={...base,adventurers:base.adventurers.map((h,i)=>i<3?
    {...h,gold:100,inventory:{...h.inventory,bread:0,healing:0}}:h)};
  assertParity(state);
  const first=forecastShoppingIntents(state).get(id)!.items[0];
  assert(first);
  state=pickUpShopItem(state,id,first.slotId).state;
  assert(state.shopCarts.some(c=>c.heroId===id));
  assertParity(state);
  const paid=payReservedShopCart(state,id).state;
  assert.notStrictEqual(paid,state);
  assert(!forecastShoppingIntents(paid).has(id));
  assertParity(paid);
});
