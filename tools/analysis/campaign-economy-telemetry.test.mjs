import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {BUYBACK_DOCK} from "../../src/game/buybackChestPlacement.ts";
import {surveyorPlanReceipt} from "../../src/game/dungeonDiscovery.ts";
import {gearEconomySnapshot,merchantStock,newBuybackMetrics,recordAuditBuyback,purchaseUsedGearForAudit} from "./campaign-economy-telemetry.mjs";

function fixture(){
  const initial=createGameState(7351);
  const h=initial.adventurers[0];
  return {...initial,shopEconomy:{...initial.shopEconomy,balance:60},
    adventurers:initial.adventurers.map(hero=>hero.id===h.id?
      {...hero,status:"at-shop",floor:"shop",role:"tank",equipment:{weapon:"Iron Sword",armor:null},
        inventory:{...hero.inventory,finds:{"iron-ore":1,"forged-sword-shield":2}}}:hero)};
}
test("material and real used T2 receipts are separately accounted, and the stock target is respected",()=>{
  const store=new GameStore(fixture()),id=store.state.adventurers[0].id;
  const metrics=newBuybackMetrics();
  const before=store.state;
  assert(store.buybackAtChest(id,BUYBACK_DOCK));
  recordAuditBuyback(metrics,before,store.state);
  assert.deepEqual(metrics.materialsBought,{"iron-ore":1});
  assert.equal(metrics.materialBuybackGold,2);
  const targets={"forged-sword-shield":1};
  purchaseUsedGearForAudit(store,metrics,targets,["forged-sword-shield"]);
  assert.deepEqual(metrics.usedGearBought,{"forged-sword-shield":1});
  assert.equal(metrics.usedGearGold,13);
  assert.equal(metrics.buybackGold,15);
  assert.equal(merchantStock(store.state,"forged-sword-shield").total,1);
  assert.equal(store.state.adventurers[0].inventory.finds["forged-sword-shield"],1);
  const after=store.state;
  purchaseUsedGearForAudit(store,metrics,targets,["forged-sword-shield"]);
  assert.strictEqual(store.state,after);
  const snapshot=gearEconomySnapshot(store.state);
  assert.equal(snapshot.items["forged-sword-shield"].livingFinds,1);
  assert(snapshot.items["forged-sword-shield"].livingUpgradeEligible>=1);
  assert.equal(snapshot.items["forged-sword-shield"].total,1);
});
test("discovery receipt classification is not a material or gear purchase",()=>{
  const before=fixture(),hero=before.adventurers[0];
  // Isolate receipt classification, not a forged production discovery claim.
  const receipt=surveyorPlanReceipt(hero,before.day);
  const after={...before,shopEconomy:{...before.shopEconomy,balance:before.shopEconomy.balance-receipt.cost},
    events:[...before.events,receipt]};
  const metrics=newBuybackMetrics();
  recordAuditBuyback(metrics,before,after);
  assert.equal(metrics.discoveryBuybackGold,12);
  assert.equal(metrics.discoveriesBought,1);
  assert.deepEqual(metrics.materialsBought,{});
  assert.deepEqual(metrics.usedGearBought,{});
});
test("current unique relic purchase is measured as discovery expense, not forge material",()=>{
  const base=fixture(),hero=base.adventurers[0],id=hero.id;
  const before={...base,uniqueRelics:[{id:"surveyor-plan",status:"carried",
    heroId:id,foundDay:base.day,cycle:0}],
    adventurers:base.adventurers.map(h=>h.id===id?{...h,inventory:{...h.inventory,finds:{}}}:h)};
  const store=new GameStore(before);
  assert(store.buybackAtChest(id,BUYBACK_DOCK));
  const receipt=store.state.events.at(-1);
  assert.equal(receipt.type,"relic-buyback");assert.equal(receipt.relicId,"surveyor-plan");
  const metrics=newBuybackMetrics();
  recordAuditBuyback(metrics,before,store.state);
  assert.equal(metrics.discoveriesBought,1);assert.equal(metrics.discoveryBuybackGold,12);
  assert.equal(metrics.buybackGold,12);
  assert.deepEqual(metrics.materialsBought,{});assert.deepEqual(metrics.usedGearBought,{});
});
test("unpaid carts remain merchant stock and dead gear is not living demand",()=>{
  const before=fixture(),dead=before.adventurers[1];
  const state={...before,adventurers:before.adventurers.map(h=>h.id===dead.id?
    {...h,status:"dead",health:0,equipment:{weapon:null,armor:"Ghoul Leather Vest"},
      inventory:{...h.inventory,finds:{"forged-sword-shield":3}}}:h),
    shopCarts:[{heroId:before.adventurers[0].id,day:before.day,
      lines:[{itemId:"forged-sword-shield",slotId:"audit-fixture",quantity:1,subtotal:26}]}]};
  assert.deepEqual(merchantStock(state,"forged-sword-shield"),{bag:0,shelf:0,unpaid:1,total:1});
  const gear=gearEconomySnapshot(state).items;
  assert.equal(gear["forged-sword-shield"].deadFinds,3);
  assert.equal(gear["ghoul-leather-vest"].deadEquipped,1);
  assert.equal(gear["forged-sword-shield"].livingFinds,2);
});

test("commission tickets point into the bag while ordinary carts own removed shelf units",()=>{
  const state=fixture();
  const itemId="forged-staff";
  const shopEconomy={...state.shopEconomy,bag:{...state.shopEconomy.bag,[itemId]:1}};
  const shopCarts=["commission","shelf-1-slot-1"].map(slotId=>({lines:[{itemId,slotId,quantity:1}]}));
  assert.deepEqual(merchantStock({...state,shopEconomy,shopCarts},itemId),{bag:1,shelf:0,unpaid:1,total:2});
});
