// Audit-only policy and accounting. Neither the browser nor the campaign
// scheduler imports this module. No provenance is invented for fungible gear.
import {ITEMS} from "../../src/game/economy.ts";
import {GEAR_BY_ITEM,equipOwnedGear} from "../../src/game/gearCatalog.ts";
import {availableUsedGear,wantsUsedGearVisit} from "../../src/game/dungeonBuyback.ts";
import {BUYBACK_DOCK} from "../../src/game/buybackChestPlacement.ts";

const gearIds=Object.keys(GEAR_BY_ITEM);
const catalog=new Map(ITEMS.map(item=>[item.id,item]));
const add=(counts,id,n)=>counts[id]=(counts[id]??0)+n;
const sum=(values,fn)=>values.reduce((n,value)=>n+fn(value),0);
export const USED_GEAR_CASH_RESERVE=5; // one wholesale bread + herb; experimental policy only

export function merchantStock(state,id){
  const bag=state.shopEconomy.bag[id]??0;
  const shelf=sum(state.shopEconomy.slots.filter(s=>s.itemId===id),s=>s.quantity);
  const unpaid=sum(state.shopCarts,cart=>sum(cart.lines.filter(l=>l.itemId===id&&l.slotId!=="commission"),l=>l.quantity));
  // Commission tickets and employee holds are already in the bag. Unpaid cart stock was
  // removed from the shelf and is still merchant-owned.
  return {bag,shelf,unpaid,total:bag+shelf+unpaid};
}

export function gearEconomySnapshot(state){
  const living=state.adventurers.filter(h=>h.status!=="dead");
  const dead=state.adventurers.filter(h=>h.status==="dead");
  return {day:state.day,living:living.length,dead:dead.length,
    treasury:state.shopEconomy.balance,materialReserve:{...state.shopEconomy.materialStorage},
    items:Object.fromEntries(gearIds.map(id=>{
      const gear=GEAR_BY_ITEM[id],item=catalog.get(id);
      const needs=living.filter(h=>equipOwnedGear(h,id)!==null);
      return [id,{tier:gear.tier,role:gear.role,...merchantStock(state,id),
        livingEquipped:living.filter(h=>h.equipment[gear.slot]===gear.name).length,
        deadEquipped:dead.filter(h=>h.equipment[gear.slot]===gear.name).length,
        livingFinds:sum(living,h=>h.inventory.finds?.[id]??0),
        deadFinds:sum(dead,h=>h.inventory.finds?.[id]??0),
        livingUpgradeEligible:needs.length,
        livingGrossAffordable:needs.filter(h=>h.gold>=item.salePrice).length}];
    }))};
}

export function newBuybackMetrics(){
  return {buybackGold:0,materialsBought:{},materialBuybackGold:0,
    usedGearBought:{},usedGearGold:0,discoveriesBought:0,discoveryBuybackGold:0};
}

export function recordAuditBuyback(metrics,before,after){
  const receipts=after.events.slice(before.events.length);
  const paid=before.shopEconomy.balance-after.shopEconomy.balance;
  if(paid!==sum(receipts,e=>e.cost??0))throw Error("Buyback payment mismatch");
  for(const receipt of receipts){
    if(receipt.type==="discovery-buyback"||receipt.type==="relic-buyback"){
      metrics.discoveriesBought++;
      metrics.discoveryBuybackGold+=receipt.cost;
    }else if(receipt.type==="hero-buyback"&&catalog.get(receipt.itemId)?.kind==="material"){
      add(metrics.materialsBought,receipt.itemId,receipt.quantity);
      metrics.materialBuybackGold+=receipt.cost;
    }else if(receipt.type==="hero-buyback"&&Object.hasOwn(GEAR_BY_ITEM,receipt.itemId)){
      add(metrics.usedGearBought,receipt.itemId,receipt.quantity);
      metrics.usedGearGold+=receipt.cost;
    }else throw Error("Unexpected buyback receipt "+receipt.id);
  }
  metrics.buybackGold+=paid;
  if(metrics.buybackGold!==metrics.materialBuybackGold+metrics.usedGearGold+metrics.discoveryBuybackGold)
    throw Error("Buyback expense split mismatch");
}

/** One explicit idealized acceptance per eligible hero per service sample.
 * The same target assortment is used in both compared treatments; buy only
 * shortages, keep a small cash reserve, and use the actual GameStore mutation.
 * This is not a claim about physical visitor timing or a human's choices. */
export function purchaseUsedGearForAudit(store,metrics,targets,eligible){
  for(const hero of store.state.adventurers){
    if(!wantsUsedGearVisit(store.state,hero.id))continue;
    const offer=availableUsedGear(store.state,hero.id).find(o=>
      eligible.includes(o.itemId)&&merchantStock(store.state,o.itemId).total<(targets[o.itemId]??0)&&
      store.state.shopEconomy.balance-o.price>=USED_GEAR_CASH_RESERVE);
    if(!offer)continue;
    const before=store.state;
    if(store.acceptUsedGearAtChest(hero.id,offer.itemId,BUYBACK_DOCK))
      recordAuditBuyback(metrics,before,store.state);
  }
}
