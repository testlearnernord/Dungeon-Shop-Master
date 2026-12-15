import test from "node:test";
import assert from "node:assert/strict";
import {createStockedShopState} from "./shopFixtures.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {ECONOMY,ITEMS,unclaimedStock} from "../../src/game/economy.ts";
import {forecastShoppingIntents} from "../../src/game/shopperIntents.ts";
import {availableForgeOrders} from "../../src/game/forgeOrders.ts";
import {startShopRequest} from "../../src/game/shopRuntime.ts";
import {parseSave,serializeSave} from "../../src/game/campaignSave.ts";
import {customerBark} from "../../src/game/npcCustomerBarks.ts";

const output="forged-staff";
const price=ITEMS.find(i=>i.id===output)!.salePrice;
function fixture(ore=1){
  const base=createStockedShopState(7351);
  const adventurers=base.adventurers.map((h,i)=>i>=3?h:{...h,role:"healer" as const,
    gold:i===2?0:price,equipment:{weapon:"Staff",armor:"Leather Vest"},
    inventory:{...h.inventory,bread:ECONOMY.breadTarget,healing:ECONOMY.healingTarget}});
  const initial={...base,adventurers,shopEconomy:{...base.shopEconomy,
    materialStorage:{"iron-ore":ore,coal:ore,"ghoul-leather":0},
    slots:base.shopEconomy.slots.map(slot=>({...slot,itemId:null,quantity:0}))}};
  const [first,second,poor]=adventurers.map(h=>h.id);
  const state=startShopRequest(startShopRequest(initial,first,output,"unavailable",120),
    second,output,"unavailable",80);
  const store=new GameStore(state);
  const slot=state.shopEconomy.slots[0].id;
  const [order,other]=availableForgeOrders(state);
  assert.equal(order?.customer,adventurers[1].name);
  assert.equal(other?.customer,adventurers[0].name);
  const reload=()=>store.restore(parseSave(serializeSave(store.state)));
  return {store,first,second,poor,slot,id:order.eventId,other:other.eventId,reload};
}

test("a named order beats roster priority for one unit only, then pickup and payment own the sale",()=>{
  const {store,first,second,slot,id,reload}=fixture();
  const money=store.state.shopEconomy.balance;
  const buyer=()=>store.state.adventurers[1];
  assert.match(store.fulfilForgeOrder(id,output,"craft"),/held for/);
  const crafted=store.state;
  assert.equal(crafted.shopEconomy.bag[output],1);
  assert.equal(crafted.shopEconomy.materialStorage.coal,0);
  assert.equal(store.shopRequestRemaining(second),80);
  store.fulfilForgeOrder(id,output,"craft");
  assert.equal(store.state,crafted);
  reload();
  assert.match(store.transfer(slot,output,"stock"),/Placed/);
  reload();
  const plans=forecastShoppingIntents(store.state);
  assert.equal(plans.get(first)?.items.length,0);
  assert.equal(plans.get(second)?.items[0].quantity,1);
  assert.equal(availableForgeOrders(store.state)[0].awaitingPickup,true);
  const stocked=store.state;
  store.pickUpShopItem(first,slot);
  assert.equal(store.state,stocked);
  assert.match(store.pickUpShopItem(second,slot),/picked up/);
  assert.equal(store.shopRequestRemaining(second),null);
  assert(!store.state.worldClock.pending.some(e=>e.id===id));
  reload();
  assert.equal(store.state.shopEconomy.balance,money);
  assert.equal(buyer().gold,price);
  assert.equal(buyer().equipment.weapon,"Staff");
  assert.match(store.payReservedCart(second),/paid/);
  assert.equal(store.state.shopEconomy.balance,money+price);
  assert.equal(buyer().equipment.weapon,"Forged Staff");
  assert.equal(buyer().gold,0);
  assert.equal(store.state.events.filter(e=>e.type==="sale").length,1);
});

test("stock on hand costs no extra ore, stays protected from credit and discard and can be released",()=>{
  const {store,id,slot,poor,first,second}=fixture(2);
  store.craftAtForge(output);
  assert.equal(availableForgeOrders(store.state)[0].action,"reserve");
  const ready=store.state;
  store.fulfilForgeOrder(id,output,"craft");
  assert.equal(store.state,ready);
  store.fulfilForgeOrder(id,output,"reserve");
  assert.equal(store.state.shopEconomy.materialStorage.coal,1);
  const reserved=store.state;
  assert.match(store.discard(output,11),/reserved/);
  assert.equal(store.quoteBeggingRequest(poor)?.available,false);
  store.issueShopCredit(poor);
  assert.equal(store.state,reserved);
  store.transfer(slot,output,"stock");
  assert.equal(store.quoteBeggingRequest(poor)?.available,false);
  store.fulfilForgeOrder(id,output,"release");
  assert.equal(store.quoteBeggingRequest(poor)?.available,true);
  assert.equal(store.shopRequestRemaining(second),80);
  assert.equal(forecastShoppingIntents(store.state).get(first)?.items[0].itemId,output);
});

test("expiry releases the real item without a sale or a material refund and rejects stale presses",()=>{
  const {store,id,second}=fixture();
  store.fulfilForgeOrder(id,output,"craft");
  store.advanceWorldTime(80);
  assert.equal(store.shopRequestRemaining(second),null);
  assert.equal(unclaimedStock(store.state,output).freeBag,1);
  assert.equal(store.state.shopEconomy.materialStorage.coal,0);
  assert(!store.state.events.some(e=>e.type==="sale"));
  const expired=store.state;
  store.fulfilForgeOrder(id,output,"reserve");
  assert.equal(store.state,expired);
});

test("insufficient materials, wrong recipe, forged flags and oversubscribed saves are rejected",()=>{
  const {store,id}=fixture(0);
  const before=store.state;
  assert.match(store.fulfilForgeOrder(id,output,"craft"),/Not enough/);
  store.fulfilForgeOrder(id,"forged-spear","craft");
  assert.equal(store.state,before);
  for(const flag of [false,true]){
    const shopRequests=before.shopRequests.map(r=>({...r,forgeOrder:flag as true}));
    assert.throws(()=>serializeSave({...before,shopRequests}),/forgeOrder/);
  }
});

test("a second order cannot claim the same unit and unreserved surplus remains sellable",()=>{
  const {store,id,other,first,second,slot}=fixture(2);
  store.fulfilForgeOrder(id,output,"craft");
  store.fulfilForgeOrder(other,output,"reserve");
  assert.equal(availableForgeOrders(store.state)[1].action,"craft");
  store.craftAtForge(output);
  store.transfer(slot,output,"stock",2);
  const plans=forecastShoppingIntents(store.state);
  assert.equal(plans.get(first)?.items[0].quantity,1);
  assert.equal(plans.get(second)?.items[0].quantity,1);
  assert.equal(store.state.shopRequests.length,1);
  assert.equal(store.state.shopRequests[0].heroId,second);
});

test("forge lines ask for the wanted upgrade and acknowledge only an order pickup",()=>{
  const context={heroId:"buyer",role:"healer" as const,itemId:output};
  assert.match(customerBark({...context,kind:"restock"}),/T2 Staff/);
  assert.match(customerBark({...context,kind:"order-pickup"}),/T2 Staff|set this aside/);
});
