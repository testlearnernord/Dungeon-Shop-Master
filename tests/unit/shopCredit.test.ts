import {withUnlockedGalvik} from "../galvikFixture.ts";
import {createStockedShopState as createGameState} from "./shopFixtures.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { advanceDay } from "../../src/game/gameState.ts";
import { quoteBeggingRequest, issueShopCredit, DEBT_REPAYMENT_RESERVE } from "../../src/game/shopCredit.ts";
import { forecastShoppingIntents, shopperVisualAction } from "../../src/game/shopperIntents.ts";
import { createSave, parseSave } from "../../src/game/campaignSave.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {completeObservedShopExit} from "../../src/game/shopRotation.ts";
import {equipmentEffects,gearForItem} from "../../src/game/gearCatalog.ts";
import {ECONOMY,ITEMS} from "../../src/game/economy.ts";
import {craftAtCellarForge} from "../../src/game/cellarForge.ts";
import {pickUpShopItem,payReservedShopCart,cartTotal,returnShopCart} from "../../src/game/shopCarts.ts";
import type {GameState} from "../../src/game/gameState.ts";
import {summarizeLedger} from "../../src/game/merchantLedgerSummary.ts";

function hungryWithoutGold(){
  const original=createGameState(7351);
  const hero=original.adventurers[0];
  return {
    heroId:hero.id,
    state:{
      ...original,
      adventurers:original.adventurers.map(person=>person.id===hero.id
        ?{...person,gold:0,inventory:{...person.inventory,bread:0},
          equipment:{weapon:null,armor:null}}:person),
    },
  };
}

test("a penniless hero begs for needed bread rather than walking out or purchasing",()=>{
  const {state,heroId}=hungryWithoutGold();
  const plan=forecastShoppingIntents(state).get(heroId)!;
  assert.equal(plan.reason,"cannot-afford");
  assert.equal(plan.wantedItemId,"bread");
  assert.deepEqual(plan.items,[]);
  assert.equal(shopperVisualAction(plan,false),"beg");
  const quote=quoteBeggingRequest(state,heroId)!;
  assert.equal(quote.price,4);
  assert.equal(quote.gold,0);
  assert.equal(quote.previousDebt,0);
  assert.equal(quote.available,true);
});

test("credit costs exactly one real item and records debt, never cash or an automatic sale",()=>{
  const {state,heroId}=hungryWithoutGold();
  const before=structuredClone(state);
  const quote=quoteBeggingRequest(state,heroId)!;
  const oldShelf=state.shopEconomy.slots
    .filter(slot=>slot.itemId==="bread").reduce((sum,slot)=>sum+slot.quantity,0);
  const result=issueShopCredit(state,heroId);
  const hero=result.state.adventurers.find(entry=>entry.id===heroId)!;
  const newShelf=result.state.shopEconomy.slots
    .filter(slot=>slot.itemId==="bread").reduce((sum,slot)=>sum+slot.quantity,0);
  assert.deepEqual(state,before,"quoting and issuing credit must not mutate previous state");
  assert.equal(newShelf,oldShelf-1);
  assert.equal(hero.inventory.bread,1);
  assert.equal(hero.gold,0);
  assert.equal(hero.status,"returning");
  assert.equal(hero.floor,"transit");
  assert.equal(result.state.shopDebts[0].outstandingGold,quote.price);
  assert.equal(result.state.shopEconomy.balance,state.shopEconomy.balance);
  assert.deepEqual(result.state.shopEconomy.dailySales,state.shopEconomy.dailySales);
  assert.equal(result.state.events.filter(event=>event.type==="shop-credit").length,1);
  assert.equal(result.state.events.filter(event=>event.type==="sale").length,0);
  assert.equal(issueShopCredit(result.state,heroId).state,result.state,"request must not pay out twice");
  const saved=parseSave(JSON.stringify(createSave(result.state)));
  assert.deepEqual(saved,result.state);
  const nextDay=advanceDay(saved).state;
  assert.equal(nextDay.shopDebts[0].outstandingGold,quote.price);
  assert.equal(nextDay.events.filter(event=>event.type==="shop-credit").length,1);
});

test("no stock, held carts and paid/absent heroes cannot obtain credit",()=>{
  const {state,heroId}=hungryWithoutGold();
  const empty={...state,shopEconomy:{...state.shopEconomy,
    bag:{...state.shopEconomy.bag,bread:0},
    slots:state.shopEconomy.slots.map(slot=>slot.itemId==="bread"
      ?{...slot,itemId:null,quantity:0}:slot)}};
  assert.equal(quoteBeggingRequest(empty,heroId)?.available,false);
  assert.equal(issueShopCredit(empty,heroId).state,empty);
  const away={...state,adventurers:state.adventurers.map(hero=>hero.id===heroId
    ?{...hero,status:"returning" as const,floor:"transit" as const}:hero)};
  assert.equal(quoteBeggingRequest(away,heroId),null);
  const cart={...state,shopCarts:[{heroId,day:state.day,lines:[
    {slotId:"shelf-1-slot-2",itemId:"bread" as const,quantity:1,subtotal:4},
  ]}]};
  assert.equal(quoteBeggingRequest(cart,heroId),null);
});

test("forged or inconsistent debt records fail save validation",()=>{
  const {state,heroId}=hungryWithoutGold();
  const credited=issueShopCredit(state,heroId).state;
  const forged=JSON.parse(JSON.stringify(createSave(credited)));
  forged.payload.shopDebts[0].outstandingGold+=1;
  assert.throws(()=>parseSave(JSON.stringify(forged)),/shopDebts/);
  const fake=JSON.parse(JSON.stringify(createSave(credited)));
  fake.payload.events.find((event:{type:string})=>event.type==="shop-credit").debtGold=1;
  assert.throws(()=>parseSave(JSON.stringify(fake)),/debtGold/);
});


test("LIVE shop credit uses the unnumbered shop until an observed physical exit",()=>{
  const {state,heroId}=hungryWithoutGold();
  const store=new GameStore(state);
  store.enableLiveDungeon();
  const credited=issueShopCredit(store.state,heroId);
  const customer=credited.state.adventurers.find(h=>h.id===heroId)!;
  assert.equal(customer.status,"departing");
  assert.equal(customer.floor,"shop");
  assert.equal(credited.state.events.filter(e=>e.type==="sale").length,0);
  assert.equal(credited.state.shopDebts.length,1);
  assert.equal(credited.state.shopEconomy.balance,state.shopEconomy.balance);
  assert.deepEqual(parseSave(JSON.stringify(createSave(credited.state))),credited.state);
  assert.strictEqual(completeObservedShopExit(credited.state,heroId,11),
    credited.state,"A pre-threshold credit customer cannot teleport away");
  const exited=completeObservedShopExit(credited.state,heroId,13);
  assert.notStrictEqual(exited,credited.state);
  const departed=exited.adventurers.find(h=>h.id===heroId)!;
  assert.equal(departed.status,"off-duty");
  assert.equal(departed.floor,"away");
  assert(departed.offDutyUntilTick!>exited.worldClock.tick);
  assert.deepEqual(parseSave(JSON.stringify(createSave(exited))),exited);
});
test("crafted gear credit uses canonical equipment for all roles without phantom revenue",()=>{
  for(const [role,weapon,output] of [
    ["tank","Iron Sword","forged-sword-shield"],
    ["DPS","Spear","forged-spear"],
    ["healer","Staff","forged-staff"],
  ] as const){
    const original=createGameState(7351);
    const hero={...original.adventurers[0],role,gold:0,
      inventory:{...original.adventurers[0].inventory,
        bread:ECONOMY.breadTarget,healing:ECONOMY.healingTarget},
      equipment:{weapon,armor:"Ghoul Leather Vest"}};
    const stocked={...original,adventurers:original.adventurers.map(h=>h.id===hero.id?hero:h),
      shopEconomy:{...original.shopEconomy,materialStorage:{"iron-ore":1,coal:1,"ghoul-leather":0}}};
    const crafted=craftAtCellarForge(withUnlockedGalvik(stocked),output).state;
    assert.equal(quoteBeggingRequest(crafted,hero.id)?.itemId,output);
    const credited=issueShopCredit(crafted,hero.id).state;
    const upgraded=credited.adventurers.find(h=>h.id===hero.id)!;
    assert.equal(upgraded.equipment.weapon,gearForItem(output)!.name);
    const previous=role==="tank"?"iron-sword":role==="DPS"?"spear":"staff";
    assert.equal(upgraded.inventory.finds?.[previous],1);
    assert.equal(credited.shopEconomy.bag[previous],crafted.shopEconomy.bag[previous]);
    assert(equipmentEffects(role,upgraded.equipment).damage>
      equipmentEffects(role,hero.equipment).damage);
    assert.equal(credited.shopEconomy.bag[output],0);
    assert.equal(credited.shopEconomy.balance,crafted.shopEconomy.balance);
    assert.equal(credited.shopDebts[0].outstandingGold,ITEMS.find(i=>i.id===output)!.salePrice);
    assert.deepEqual(parseSave(JSON.stringify(createSave(credited))),credited);
  }
});

/** Explicit repeat-visit receipt fixture, matching the existing shopCarts
 * visit regression. Real portal traversal has separate LIVE coverage. */
function debtorCart(){
  const {state,heroId}=hungryWithoutGold();
  const credited=issueShopCredit(state,heroId).state;
  assert.equal(credited.shopDebts[0].outstandingGold,4);
  const second:GameState={...credited,
    worldClock:{...credited.worldClock,tick:1000},
    shopTraffic:{...credited.shopTraffic,tick:1000},
    adventurers:credited.adventurers.map(h=>h.id===heroId?{
      ...h,status:"at-shop",floor:"shop",gold:100}:h),
    events:[...credited.events,{
      id:"day-1:"+heroId+":shop-departure:100",type:"shop-departure",day:1,
      worldTick:100,adventurerId:heroId,message:"Observed departure.",
    },{
      id:"day-1:"+heroId+":shop-arrival:1000",type:"shop-arrival",day:1,
      worldTick:1000,adventurerId:heroId,message:"Observed return.",
    }]};
  const item=forecastShoppingIntents(second).get(heroId)!.items[0];
  assert(item);
  const held=pickUpShopItem(second,heroId,item.slotId).state;
  assert.notStrictEqual(held,second);
  return {held,heroId,total:cartTotal(held.shopCarts[0])};
}
test("physical checkout repays only available surplus and preserves ordinary sales accounting",()=>{
  for(const [surplus,employee,expected] of [[2,false,2],[20,true,4],[0,false,0]] as const){
    const {held,heroId,total}=debtorCart();
    const tip=employee?0:Math.floor(total/10);
    const before:GameState={...held,adventurers:held.adventurers.map(h=>h.id===heroId?
      {...h,gold:total+tip+DEBT_REPAYMENT_RESERVE+surplus}:h)};
    const snapshot=structuredClone(before);
    const paid=payReservedShopCart(before,heroId,true,employee?"Tettel":undefined).state;
    assert.notStrictEqual(paid,before);
    assert.deepEqual(before,snapshot);
    assert.equal(paid.adventurers.find(h=>h.id===heroId)!.gold,DEBT_REPAYMENT_RESERVE+surplus-expected);
    assert.equal(paid.shopEconomy.balance-before.shopEconomy.balance,total+tip+expected);
    assert.equal(paid.shopEconomy.dailySales.revenue-before.shopEconomy.dailySales.revenue,total+tip);
    assert.equal(paid.shopDebts.find(d=>d.heroId===heroId)?.outstandingGold??0,4-expected);
    const receipts=paid.events.filter(e=>e.type==="debt-repayment");
    assert.equal(receipts.length,expected?1:0);
    if(expected){assert.equal(receipts[0].repaidGold,expected);assert(receipts[0].id.endsWith(":visit:1000"));}
    assert.equal(paid.shopCarts.length,0);
    assert.deepEqual(parseSave(JSON.stringify(createSave(paid))),paid);
    assert.strictEqual(payReservedShopCart(paid,heroId).state,paid);
    const report=summarizeLedger(paid,{...paid,day:2});
    assert.equal(report.repaidCreditGold,expected);
    assert.equal(report.bookedRevenue,total);
    assert.equal(report.outstandingCreditGold,4-expected);
  }
});
test("returning unpaid stock and absent or fallen debtors never repay",()=>{
  const {held,heroId}=debtorCart();
  const returned=returnShopCart(held,heroId).state;
  assert.equal(returned.shopEconomy.balance,held.shopEconomy.balance);
  assert.deepEqual(returned.shopDebts,held.shopDebts);
  assert(!returned.events.some(e=>e.type==="debt-repayment"));
  for(const status of ["dead","returning"] as const){
    const away:GameState={...held,adventurers:held.adventurers.map(h=>h.id===heroId?
      {...h,status,health:status==="dead"?0:h.health}:h)};
    assert.strictEqual(payReservedShopCart(away,heroId).state,away);
  }
});
test("strict saved principal history rejects excess, duplicate, missing sale and invented balance",()=>{
  const {held,heroId}=debtorCart();
  const paid=payReservedShopCart(held,heroId).state;
  const receipt=paid.events.find(e=>e.type==="debt-repayment")!;
  assert(receipt);
  assert.equal(paid.shopDebts.length,0);
  assert.throws(()=>createSave({...paid,events:paid.events.map(e=>e.id===receipt.id?
    {...e,repaidGold:5}:e)}),/principal|repayment/);
  assert.throws(()=>createSave({...paid,events:[...paid.events,receipt]}),/unique/);
  assert.throws(()=>createSave({...paid,events:paid.events.filter(e=>e.type!=="sale")}),/same-visit manual sale/);
  assert.throws(()=>createSave({...paid,shopDebts:[{heroId,outstandingGold:1}]}),/shopDebts/);
  const old=structuredClone(createSave(paid)) as any;
  old.simulationVersion=52;old.payload.simulationVersion=52;
  assert.throws(()=>parseSave(JSON.stringify(old)),/incompatible/);
});
