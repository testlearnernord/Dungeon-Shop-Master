import {rank as rankQuality,premium,qualityTag,type Quality} from "./gearQuality.ts";
import {isForgeOutput} from "./cellarForge.ts";
import {manuallyPaidVisitors} from "./npcVisitors.ts";
import { allocateOrders,type StockHold,ECONOMY, ITEMS, preferredShopItemOrder, type ItemId, type Slot } from "./economy.ts";
import {equipOwnedGear} from "./gearCatalog.ts";
import type { GameState } from "./gameState.ts";
import type { AdventurerState } from "./adventurers.ts";

/** Read-only shopping intent planning. Only real physical cart pickup and
 * staffed checkout can transfer stock, ownership, gold or receipts. */
export interface ShoppingInterest {
  readonly itemId: ItemId;
  readonly slotId: string;
  readonly quantity: number;
  readonly subtotal: number;
  readonly quality?:Quality;
}
export type ShoppingReason = "interested" | "cannot-afford" | "unavailable" | "no-need";
export interface ShoppingIntent {
  readonly heroId: string;
  readonly items: readonly ShoppingInterest[];
  readonly total: number;
  readonly reason: ShoppingReason;
  /** Requested sprite when unmet affordable needs have no stock. */
  readonly wantedItemId?: ItemId;
  readonly forgeOrder?: true;
}
function missingNeed(hero:AdventurerState,reason:"unavailable"|"cannot-afford"){
  // Restock/begging petitions represent urgent affordable necessities,
  // NOT the same budget trade-off as a funded purchase. Keep bread first
  // so a penniless hero asks Galvik for food instead of an 8g vest.
  // When supplies are stocked, paid gear follows the role-aware forecast.
  const priorities:readonly ItemId[]=["bread","healing-herb",
    ...preferredShopItemOrder(hero).filter(id=>
      id!=="bread"&&id!=="healing-herb")];
  return priorities.find(id=>{
    const item=ITEMS.find(entry=>entry.id===id)!;
    if(reason==="unavailable"&&hero.gold<item.salePrice)return false;
    if(id==="bread")return hero.inventory.bread<ECONOMY.breadTarget;
    if(id==="healing-herb")return hero.inventory.healing<ECONOMY.healingTarget;
    return equipOwnedGear(hero,id)!==null;
  });
}
/** Plan actual shelf choices in stable roster/slot order against a private
 * quantity budget. No fabricated day, economy, revenue or sale events.
 * Gear ownership and gold are projected locally only to bound the plan. */
function planShelfChoices(heroes:readonly AdventurerState[],slots:readonly Slot[],
  orders:ReadonlyMap<string,StockHold>):Map<string,ShoppingInterest[]>{
  const {free,held}=allocateOrders(slots,orders.values());
  const availableSlots=[...free.values()];
  const remaining=new Map(availableSlots.map(s=>[s.id,s.quantity]));
  const choices=new Map<string,ShoppingInterest[]>();
  for(const [heroId,{itemId,forgeOrder}] of orders){
    const slot=held.get(heroId);
    if(!slot)continue;
    const subtotal=ITEMS.find(i=>i.id===itemId)!.salePrice;
    choices.set(heroId,[{slotId:slot.id,itemId,quantity:1,subtotal,...qualityTag(premium(forgeOrder))}]);
  }
  for(const hero of heroes){
    if(orders.has(hero.id))continue;
    if(hero.status!=="at-shop"||hero.health<=0)continue;
    const preferences=preferredShopItemOrder(hero);
    const rank=(id:ItemId|null)=>{
      const index=id===null?-1:preferences.indexOf(id);
      return index<0?preferences.length:index;
    };
    let gold=hero.gold,bread=hero.inventory.bread,healing=hero.inventory.healing;
    let gearOwner=hero;
    const items:ShoppingInterest[]=[];
    const nextGrade=(s:Slot)=>s.qualities?.[s.quantity-remaining.get(s.id)!];
    for(const slot of [...availableSlots].sort((a,b)=>rank(a.itemId)-rank(b.itemId)||
      rankQuality(nextGrade(b))-rankQuality(nextGrade(a)))){
      const item=ITEMS.find(i=>i.id===slot.itemId);
      const available=remaining.get(slot.id)??0;
      if(!item||available<1)continue;
      const quality=nextGrade(slot);
      const upgrade=equipOwnedGear(gearOwner,item.id,quality);
      const need=item.id==="bread"?Math.max(0,ECONOMY.breadTarget-bread):
        item.id==="healing-herb"?Math.max(0,ECONOMY.healingTarget-healing):upgrade?1:0;
      const quantity=Math.min(need,available,Math.floor(gold/item.salePrice));
      if(quantity<=0)continue;
      const subtotal=quantity*item.salePrice;
      gold-=subtotal;
      if(item.id==="bread")bread+=quantity;
      if(item.id==="healing-herb")healing+=quantity;
      if(upgrade)gearOwner=upgrade;
      remaining.set(slot.id,available-quantity);
      items.push({slotId:slot.id,itemId:item.id,quantity,subtotal,...qualityTag(quality)});
    }
    if(items.length)choices.set(hero.id,items);
  }
  return choices;
}

export function forecastShoppingIntents(state: GameState): ReadonlyMap<string, ShoppingIntent> {
  // Treat unpaid carried items as a virtual part of their buyer's inventory
  // and budget, so the next forecast cannot sell the same need or gold twice.
  // This projection NEVER changes the authoritative hero or shop inventory.
  const paidHeroIds=manuallyPaidVisitors(state.events,state.day);
  const cartsByHero=new Map(state.shopCarts.map(cart=>[cart.heroId,cart]));
  const virtualHeroes = state.adventurers.map(hero => {
    const cart = cartsByHero.get(hero.id);
    const paid = paidHeroIds.has(hero.id);
    if (paid) return { ...hero, status: "returning" as const,
      floor: "transit" as const, shopStayDays: 0 };
    const order=state.commissions?.find(c=>c.heroId===hero.id);
    if(cart?.lines[0]?.slotId==="commission")return {...hero,gold:0,status:"returning" as const,floor:"transit" as const};
    if(order)hero={...equipOwnedGear(hero,order.output)??hero,gold:hero.gold-order.price};
    if (!cart) return hero;
    let bread = hero.inventory.bread;
    let healing = hero.inventory.healing;
    let gearOwner=hero;
    let reservedGold = 0;
    for (const line of cart.lines) {
      const item = ITEMS.find(entry => entry.id === line.itemId);
      if (!item) continue;
      reservedGold += line.subtotal;
      if (item.id === "bread") bread += line.quantity;
      if (item.id === "healing-herb") healing += line.quantity;
      gearOwner=equipOwnedGear(gearOwner,item.id,line.quality)??gearOwner;
    }
    return { ...gearOwner, gold: hero.gold - reservedGold,
      inventory: {...gearOwner.inventory, bread, healing} };
  });
  const orders=new Map<string,StockHold>();
  for(const request of state.shopRequests){
    if(!request.forgeOrder||request.reason!=="unavailable"||!isForgeOutput(request.itemId)||
      cartsByHero.has(request.heroId))continue;
    const hero=virtualHeroes.find(h=>h.id===request.heroId);
    if(hero?.status==="at-shop"&&hero.health>0&&missingNeed(hero,"unavailable")===request.itemId)
      orders.set(hero.id,request);
  }
  const byHero=planShelfChoices(virtualHeroes,state.shopEconomy.slots,orders);
  const results=new Map<string,ShoppingIntent>();
  for(const hero of state.adventurers){
    if(hero.status!=="at-shop"||hero.health<=0)continue;
    if(paidHeroIds.has(hero.id))continue;
    const items=byHero.get(hero.id)??[];
    // An unpaid held cart has already reserved a real portion of stock
    // and the customer's budget. Classify the remaining needs using
    // that same virtual inventory, not items already in the cart.
    const projectedHero=virtualHeroes.find(entry=>entry.id===hero.id)??hero;
    let reason:ShoppingReason="interested";
    if(!items.length){
      const needs=ITEMS.filter(item=>{
        if(item.id==="bread")return projectedHero.inventory.bread<ECONOMY.breadTarget;
        if(item.id==="healing-herb")return projectedHero.inventory.healing<ECONOMY.healingTarget;
        if(item.kind==="weapon"||item.kind==="armor")
          return equipOwnedGear(projectedHero,item.id)!==null;
        return false;
      });
      if(!needs.length)reason="no-need";
      else if(needs.some(item=>projectedHero.gold>=item.salePrice)){
        // Classify affordability against ALL unmet needs, not just goods
        // currently on shelves. A hero with 4g can afford sold-out Waybread
        // even if the only stocked product is a 9g sword. The empty forecast
        // then means the affordable need is unavailable (or sold to an
        // earlier buyer), so the 60-second restock wait must apply.
        reason="unavailable";
      }else reason="cannot-afford";
    }
    const wantedItemId=(reason==="unavailable"||reason==="cannot-afford")?
      missingNeed(projectedHero,reason):undefined;
    results.set(hero.id,{heroId:hero.id,items,total:items.reduce(
      (sum,item)=>sum+item.subtotal,0),reason,wantedItemId,
      ...(orders.has(hero.id)?{forgeOrder:true as const}:{})});
  }
  return results;
}

/** Intent classification only; no shop purchases happen by forecasting. */
export type ShopperVisualAction = "shop"|"checkout"|"wait-restock"|"beg"|"leave-unserved";
export function shopperVisualAction(
  intent: ShoppingIntent | null, hasUnpaidCart: boolean,
): ShopperVisualAction {
  if (hasUnpaidCart) return "checkout";
  if (intent?.items.length) return "shop";
  if (intent?.reason==="cannot-afford"&&intent.wantedItemId)return "beg";
  return intent?.reason==="unavailable"&&intent.wantedItemId
    ? "wait-restock":"leave-unserved";
}

/** Duration equivalent to 60 authoritative world ticks. Reroutes and UI
 * projections cannot extend a persisted request deadline. */
export const RESTOCK_WAIT_SECONDS=60;
export function restockWaitRemaining(previous:number,elapsed:number):number {
  if(!Number.isFinite(previous)||!Number.isFinite(elapsed)||elapsed<0)
    throw new RangeError("Restock timer must be finite and nonnegative.");
  return Math.max(0,previous-elapsed);
}
