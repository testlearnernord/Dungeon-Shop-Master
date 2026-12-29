import {withUnlockedGalvik} from "../galvikFixture.ts";
import {craftAtCellarForge} from "../../src/game/cellarForge.ts";
import {checkoutQueueIndex,CHECKOUT_LINE_MAX_CUSTOMERS} from "../../src/game/checkoutQueue.ts";
import {lastWorldTickOfDay} from "../../src/game/worldClock.ts";
import {equipmentEffects} from "../../src/game/gearCatalog.ts";
import {serveForgeOrder,reconcileCommissions} from "../../src/game/forgeOrders.ts";
import {payReservedShopCart} from "../../src/game/shopCarts.ts";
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
function forgeFine(store:GameStore,id:string){
  const result=serveForgeOrder(store.state,id,output,"craft","Fine");
  store.restore(result.state);
  return result.message;
}
function fixture(ore=1){
  const base=withUnlockedGalvik(createStockedShopState(7351));
  const adventurers=base.adventurers.map((h,i)=>i>=3?h:{...h,role:"healer" as const,
    gold:i===2?0:price,equipment:{weapon:"Staff",weaponQuality:"Fine" as const,armor:"Leather Vest"},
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
  assert.match(forgeFine(store,id),/held for/);
  const crafted=store.state;
  assert.equal(crafted.shopEconomy.bag[output],1);
  assert.equal(crafted.shopEconomy.materialStorage.coal,0);
  assert.equal(store.shopRequestRemaining(second),80);
  forgeFine(store,id);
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
  store.restore(craftAtCellarForge(store.state,output,"Fine").state);
  assert.equal(availableForgeOrders(store.state)[0].action,"reserve");
  const ready=store.state;
  forgeFine(store,id);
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
  forgeFine(store,id);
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
  assert.match(forgeFine(store,id),/Not enough/);
  store.fulfilForgeOrder(id,"forged-spear","craft");
  assert.equal(store.state,before);
  for(const flag of [false,true]){
    const shopRequests=before.shopRequests.map(r=>({...r,forgeOrder:flag as true}));
    assert.throws(()=>serializeSave({...before,shopRequests}),/forgeOrder/);
  }
});

test("a second order cannot claim the same unit and unreserved surplus remains sellable",()=>{
  const {store,id,other,first,second,slot}=fixture(2);
  forgeFine(store,id);
  store.fulfilForgeOrder(other,output,"reserve");
  assert.equal(availableForgeOrders(store.state)[1].action,"craft");
  store.restore(craftAtCellarForge(store.state,output,"Fine").state);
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

test("accepted request survives the gate, real expedition return, counter reload and payment",()=>{
  const {store,second,id,other,reload}=fixture();
  store.enableLiveDungeon();
  const balance=store.state.shopEconomy.balance;
  store.answerCommission(id,true);
  store.answerCommission(id,true);
  store.answerCommission(other,false);
  assert.equal(store.state.shopRequests.length,0);
  assert.equal(store.state.commissions?.length,1);
  assert.equal(store.state.commissions![0].dueDay,2);
  reload();
  assert.ok(store.completePhysicalShopExit(second,13));
  store.restore(serveForgeOrder(store.state,id,output,"craft","Masterwork").state);
  assert.equal(unclaimedStock(store.state,output).freeBag,0);
  reload();
  for(let i=0;i<100&&!store.state.shopCarts.length;i++)store.advanceWorldTime(40);
  assert.equal(store.state.shopCarts[0]?.heroId,second);
  assert.equal(store.state.shopEconomy.balance,balance);
  reload();
  store.returnShopCart(second);
  assert.equal(store.state.shopCarts.length,1);
  store.payReservedCart(second);
  store.payReservedCart(second);
  assert.equal(store.state.shopEconomy.balance,balance+price);
  assert.equal(store.state.shopEconomy.bag[output],0);
  assert.equal(store.state.commissions?.length,0);
  assert.equal(store.state.adventurers[1].equipment.weapon,"Forged Staff");
  reload();
  assert.ok(store.completePhysicalShopExit(second,13));
  store.advanceWorldTime(420);
  const buyer=store.state.adventurers[1];
  assert.equal(buyer.status,"exploring");
  assert.equal(buyer.equipment.weaponQuality,"Masterwork");
  assert.equal(equipmentEffects(buyer.role,buyer.equipment).damage,7);
  reload();
});

test("protected premium unit survives bulk stocking, another order and a missed pickup",()=>{
  const {store,id,other,slot,reload}=fixture(2);
  store.enableLiveDungeon();
  store.answerCommission(id,true);
  store.answerCommission(other,true);
  store.restore(serveForgeOrder(store.state,id,output,"craft","Superior").state);
  store.restore(craftAtCellarForge(store.state,output,"Fine").state);
  store.transfer(slot,output,"stock",10);
  assert.equal(store.state.shopEconomy.slots[0].quantity,1);
  assert.deepEqual(store.state.shopEconomy.grades?.[output],["Superior"]);
  store.transfer(slot,output,"remove");
  store.fulfilForgeOrder(other,output,"reserve");
  assert.deepEqual(store.state.commissions?.map(c=>c.grade),["Superior","Fine"]);
  reload();
  const state=store.state;
  assert.throws(()=>serializeSave({...state,commissions:state.commissions!.map(c=>({...c,grade:"Fine"}))}));
  assert.throws(()=>serializeSave({...state,commissions:state.commissions!.map(c=>({...c,price:1}))}));
  const missed=reconcileCommissions({...state,day:4});
  assert.equal(missed.commissions?.length,0);
  assert.equal(unclaimedStock(missed,output).freeBag,2);
  assert.equal(missed.shopEconomy.balance,state.shopEconomy.balance);
});

test("sleep leaves the entire next day for delivery, overdue open orders expire",()=>{
  function sleep(){
    const s=store.state,tick=lastWorldTickOfDay(s.day);
    // Jump over uneventful hours with the entire fixture roster parked in the shop.
    store.restore({...s,worldClock:{...s.worldClock,tick,pending:[]},
      liveDungeon:{...s.liveDungeon,lastStepTick:tick},shopTraffic:{...s.shopTraffic,tick}});
    store.endDay();
  }
  const {store,id,other,reload}=fixture();
  store.restore({...store.state,populationConfig:{...store.state.populationConfig,dailyInflux:0},
    adventurers:store.state.adventurers.map(h=>({...h,status:"at-shop",floor:"shop"}))});
  store.enableLiveDungeon();
  store.answerCommission(id,true);
  store.answerCommission(other,true);
  sleep();
  reload();
  assert.equal(store.state.commissions?.length,2);
  forgeFine(store,id);
  sleep();
  reload();
  assert.deepEqual(store.state.commissions?.map(c=>c.eventId),[id]);
  sleep();
  reload();
  assert.equal(store.state.commissions?.length,0);
  assert.equal(unclaimedStock(store.state,output).freeBag,1);
});

test("a failed payment, death or changed need releases stock without a receipt",()=>{
  const {store,id,second}=fixture();
  store.enableLiveDungeon();
  store.answerCommission(id,true);
  forgeFine(store,id);
  const stage=(patch:object)=>({...store.state,adventurers:store.state.adventurers.map(h=>
    h.id===second?{...h,status:"at-shop" as const,...patch}:h)});
  const queued=reconcileCommissions(stage({}));
  assert.equal(queued.shopCarts.length,1);
  const broke={...queued,adventurers:stage({gold:0}).adventurers};
  assert.equal(payReservedShopCart(broke,second,false).state,broke);
  for(const s of [broke,stage({health:0}),stage({equipment:{weapon:"Forged Staff",weaponQuality:"Fine",armor:null}})]){
    const cancelled=reconcileCommissions(s);
    assert.equal(cancelled.commissions?.length,0);
    assert.equal(cancelled.shopCarts.length,0);
    assert.equal(unclaimedStock(cancelled,output).freeBag,1);
    assert.equal(cancelled.shopEconomy.balance,store.state.shopEconomy.balance);
  }
});

test("counter pickup waits behind a full line, survives reload and can be served by Tettel",()=>{
  const {store,id,other,second,reload}=fixture();
  store.enableLiveDungeon();
  store.answerCommission(id,true);
  store.answerCommission(other,false);
  forgeFine(store,id);
  assert.ok(store.completePhysicalShopExit(second,13));
  const s=store.state;
  const waiting=s.adventurers.slice(3,3+CHECKOUT_LINE_MAX_CUSTOMERS);
  const visitors=s.adventurers.map(h=>waiting.includes(h)?{...h,status:"at-shop" as const,floor:"shop" as const,gold:10}:h);
  const carts=waiting.map((h,i)=>({heroId:h.id,day:s.day,lines:[{
    slotId:s.shopEconomy.slots[i].id,itemId:"healing-herb" as const,quantity:1,subtotal:6}]}));
  store.restore({...s,adventurers:visitors,shopCarts:carts});
  for(let i=0;i<100&&store.state.shopCarts.length===waiting.length;i++)store.advanceWorldTime(40);
  assert.equal(checkoutQueueIndex(store.state.shopCarts,second),CHECKOUT_LINE_MAX_CUSTOMERS);
  reload();
  for(const hero of waiting)store.payReservedCart(hero.id);
  assert.equal(checkoutQueueIndex(store.state.shopCarts,second),0);
  reload();
  const paid=payReservedShopCart(store.state,second,false,"Tettel").state;
  assert.equal(paid.shopEconomy.balance,store.state.shopEconomy.balance+price);
  assert.equal(paid.galvikXpTenths,store.state.galvikXpTenths+price*5+80);
  assert.equal(paid.shopEconomy.bag[output],0);
  assert.equal(paid.shopCarts.length,0);
  parseSave(serializeSave(paid));
});

test("matched shelf demand distinguishes restock, minimum finish and direct purchase",()=>{
  for(const seed of [7351,42]){
    const s=withUnlockedGalvik(createStockedShopState(seed));
    for(const weapon of ["Staff","Forged Staff"])for(const grade of ["none","Common","Fine"]){
      const buyer=s.adventurers[1];
      const t={...s,adventurers:[{...buyer,role:"healer" as const,gold:price,
        inventory:{...buyer.inventory,bread:2,healing:1},equipment:{weapon,armor:"Ghoul Leather Vest",armorQuality:"Masterwork" as const}}],
        shopEconomy:{...s.shopEconomy,slots:s.shopEconomy.slots.map((slot,i)=>i||grade==="none"?slot:
          {...slot,itemId:output,quantity:1,qualities:grade==="Fine"?["Fine" as const]:undefined})}};
      const plan=forecastShoppingIntents(t).get(buyer.id)!;
      const next=startShopRequest(t,buyer.id,output,"unavailable");
      const offers=availableForgeOrders(next);
      const direct=grade==="Fine"||grade==="Common"&&weapon==="Staff";
      assert.equal(plan.items.length,Number(direct));
      assert.equal(next.shopRequests.length,Number(!direct));
      assert.equal(offers.length,Number(!direct&&weapon==="Forged Staff"));
      if(offers.length)assert.equal(offers[0].minimum,"Fine");
    }
  }
});

test("a below-grade craft remains sellable and cannot satisfy a durable commission",()=>{
  const {store,id,other,slot,reload}=fixture(2);
  store.enableLiveDungeon();
  store.answerCommission(other,false);
  store.answerCommission(id,true);
  assert.match(store.fulfilForgeOrder(id,output,"craft"),/still needs Fine/);
  reload();
  assert.equal(availableForgeOrders(store.state)[0].action,"craft");
  assert.equal(store.state.commissions![0].grade,undefined);
  assert.equal(unclaimedStock(store.state,output).freeBag,1);
  assert.throws(()=>serializeSave({...store.state,commissions:store.state.commissions!.map(c=>({...c,grade:"Common" as const}))}));
  store.transfer(slot,output,"stock");
  forgeFine(store,id);
  reload();
  assert.equal(store.state.commissions![0].grade,"Fine");
  assert.equal(store.state.shopEconomy.slots[0].quantity,1);
  assert.equal(store.state.shopEconomy.materialStorage.coal,0);
});

test("the next tier-two finish uses the same wallet, grade ladder and shopping slot",()=>{
  const {store,second,id,other}=fixture();
  store.answerCommission(other,false);
  const s=store.state;
  const intent=(quality:"Fine"|"Superior"|"Masterwork",gold:number)=>{
    const hero=s.adventurers[1];
    return forecastShoppingIntents({...s,shopRequests:[],adventurers:[{...hero,gold,
      equipment:{weapon:"Forged Staff",weaponQuality:quality,armor:"Ghoul Leather Vest",armorQuality:"Masterwork"}}]}).get(second)!;
  };
  assert.equal(intent("Fine",price).minimum,"Superior");
  assert.equal(intent("Superior",price).minimum,"Masterwork");
  assert.equal(intent("Masterwork",price).reason,"no-need");
  assert.equal(intent("Fine",price-1).reason,"no-need");
  store.answerCommission(id,true);
  const visiting={...store.state,adventurers:s.adventurers.map(h=>h.id===second?{...h,gold:2*price}:h)};
  assert.notEqual(forecastShoppingIntents(visiting).get(second)?.wantedItemId,output);
  const old=store.state.commissions!.map(({minimum,...c})=>c);
  const legacy=parseSave(serializeSave({...store.state,commissions:old}));
  assert.equal(serveForgeOrder(legacy,id,output,"craft").state.commissions![0].grade,"Common");
});
