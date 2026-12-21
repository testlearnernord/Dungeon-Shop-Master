import {gradedLabel,premium,type Quality,type Grade} from "./gearQuality.ts";
import {craftAtCellarForge,isForgeOutput,type ForgeOutput} from "./cellarForge.ts";
import {ITEMS,unclaimedStock} from "./economy.ts";
import type {GameState} from "./gameState.ts";
import {walkOutWithoutPurchase} from "./shopWalkout.ts";
import {manuallyPaidVisitors} from "./npcVisitors.ts";
import {equipOwnedGear} from "./gearCatalog.ts";
import {matchesShopRequest,withoutRequest} from "./shopRuntime.ts";
import {forecastShoppingIntents} from "./shopperIntents.ts";

export type ForgeOrderAction="craft"|"reserve"|"release";
export interface Commission {
  readonly eventId:string;
  readonly heroId:string;
  readonly output:ForgeOutput;
  readonly price:number;
  readonly acceptedDay:number;
  readonly dueDay:number;
  readonly grade?:Grade;
}
export interface ForgeOrder {
  readonly dueDay?:number;
  readonly queued?:boolean;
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
  const orders:ForgeOrder[]=[];
  for(const c of state.commissions??[]){
    const hero=state.adventurers.find(h=>h.id===c.heroId);
    if(!hero)continue;
    const spare=unclaimedStock(state,c.output);
    orders.push({...c,customer:hero.name,dueTick:Number.MAX_SAFE_INTEGER,
      action:c.grade?"release":spare.freeBag?"reserve":"craft",
      grade:c.grade??(spare.freeBag?spare.bag[0]??"Common":undefined),
      awaitingPickup:!!c.grade,queued:state.shopCarts.some(cart=>cart.heroId===c.heroId&&cart.lines[0]?.slotId==="commission")});
  }
  if(!requests.length)return orders;
  const plans=forecastShoppingIntents(state);
  for(const entry of requests){
    const plan=plans.get(entry.heroId);
    if(state.commissions?.some(c=>c.heroId===entry.heroId)||!isForgeOutput(entry.itemId)||!matchesShopRequest(entry,plan))continue;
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
  if(order.queued)return {state,message:"Already at the counter."};
  let next=state;
  if(action==="craft"){
    const result=craftAtCellarForge(state,output,quality);
    if(result.state===state)return result;
    next=result.state;
  }
  const held:Grade=order.grade??quality??"Common";
  if(order.dueDay){
    const commissions=next.commissions!.map(c=>{
      if(c.eventId!==eventId)return c;
      const {grade,...contract}=c;
      return action==="release"?contract:{...contract,grade:held};
    });
    return {state:{...next,commissions},message:action==="release"?"Returned to stock.":
      held+" held for "+order.customer+" · Counter pickup"};
  }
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

export function answerCommission(state:GameState,id:string,accept:boolean):GameState{
  const offer=availableForgeOrders(state).find(o=>o.eventId===id&&!o.dueDay&&o.action!=="release");
  if(!offer)return state;
  const {heroId,output,customer}=offer;
  const item=ITEMS.find(i=>i.id===output)!;
  const price=item.salePrice;
  const dueDay=state.day+1;
  const leaving=walkOutWithoutPurchase(state,heroId,"interested",accept?
    customer+" ordered "+item.name+" for "+price+"g, due Day "+dueDay+".":customer+" left without placing an order.");
  if(leaving===state)return state;
  const next=withoutRequest(leaving,heroId);
  return accept?{...next,commissions:[...(state.commissions??[]),
    {heroId,output,eventId:id,price,acceptedDay:state.day,dueDay}]}:next;
}

// The counter ticket points to a protected bag unit until the till commits.
// A timely delivery gets a full extra travel day. Queued visitors keep their place.
export function reconcileCommissions(state:GameState):GameState{
  if(!state.commissions?.length)return state;
  let next=state;
  for(const c of state.commissions){
    const hero=next.adventurers.find(h=>h.id===c.heroId);
    const cart=next.shopCarts.find(t=>t.heroId===c.heroId);
    const queued=cart?.lines[0]?.slotId==="commission";
    if(!hero||hero.health<=0||hero.gold<c.price||!equipOwnedGear(hero,c.output,premium(c.grade))||
       (!queued&&state.day>c.dueDay+(c.grade?1:0))){
      next={...next,commissions:next.commissions!.filter(o=>o!==c),
        shopCarts:queued?next.shopCarts.filter(t=>t!==cart):next.shopCarts};
    }else if(c.grade&&!cart&&hero.status==="at-shop"&&!manuallyPaidVisitors(next.events,next.day).has(hero.id)){
      next=withoutRequest(next,hero.id);
      const quality=premium(c.grade);
      next={...next,shopCarts:[...next.shopCarts,{day:next.day,heroId:hero.id,
        lines:[{slotId:"commission",itemId:c.output,quantity:1,subtotal:c.price,...(quality?{quality}:{})}]}]};
    }
  }
  return next;
}
