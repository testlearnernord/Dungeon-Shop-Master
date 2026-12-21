import {gradedLabel,premium,type Quality,type Grade} from "./gearQuality.ts";
import {craftAtCellarForge,isForgeOutput,type ForgeOutput} from "./cellarForge.ts";
import {ITEMS,unclaimedStock} from "./economy.ts";
import type {GameState} from "./gameState.ts";
import {matchesShopRequest} from "./shopRuntime.ts";
import {forecastShoppingIntents} from "./shopperIntents.ts";

export type ForgeOrderAction="craft"|"reserve"|"release";
export interface ForgeOrder {
  readonly eventId:string;
  readonly customer:string;
  readonly heroId:string;
  readonly output:ForgeOutput;
  readonly dueTick:number;
  readonly action:ForgeOrderAction;
  readonly awaitingPickup:boolean;
  readonly grade?:Grade;
}

/** A visitor can only commission the affordable upgrade they are physically
 * waiting for. There is no separate order clock or synthetic customer. */
export function availableForgeOrders(state:GameState):ForgeOrder[]{
  const requests=state.shopRequests.filter(r=>r.reason==="unavailable"&&
    r.dueTick>state.worldClock.tick&&isForgeOutput(r.itemId)&&
    !state.shopCarts.some(c=>c.heroId===r.heroId));
  if(!requests.length)return [];
  const plans=forecastShoppingIntents(state);
  const orders:ForgeOrder[]=[];
  for(const entry of requests){
    const plan=plans.get(entry.heroId);
    if(!isForgeOutput(entry.itemId)||!matchesShopRequest(entry,plan))continue;
    const customer=state.adventurers.find(h=>h.id===entry.heroId)!.name;
    const spare=unclaimedStock(state,entry.itemId);
    const action=entry.forgeOrder?"release":spare.freeBag?"reserve":"craft";
    const grade=entry.forgeOrder??(action==="reserve"?spare.bag[0]??"Common":undefined);
    orders.push({eventId:entry.eventId,heroId:entry.heroId,customer,output:entry.itemId,dueTick:entry.dueTick,
      action,grade,awaitingPickup:!!entry.forgeOrder&&!!plan?.items.length});
  }
  return orders.sort((a,b)=>a.dueTick-b.dueTick);
}

export function serveForgeOrder(state:GameState,eventId:string,output:ForgeOutput,action:ForgeOrderAction,quality?:Quality){
  const order=availableForgeOrders(state).find(o=>o.eventId===eventId&&o.output===output&&o.action===action);
  if(!order)return {state,message:"This order has changed. Check the current requests."};
  let next=state;
  if(action==="craft"){
    const result=craftAtCellarForge(state,output,quality);
    if(result.state===state)return result;
    next=result.state;
  }
  const held:Grade=order.grade??quality??"Common";
  const shopRequests=next.shopRequests.map(entry=>{
    if(entry.eventId!==eventId)return entry;
    const {forgeOrder,...request}=entry;
    return action==="release"?request:{...request,forgeOrder:held};
  });
  const item=ITEMS.find(i=>i.id===output)!;
  return {state:{...next,shopRequests},message:action==="release"?
    "Reservation released. The item stays in stock.":
    gradedLabel(item.name,premium(held))+" held for "+order.customer+". Stock it on a shelf before time runs out."};
}
