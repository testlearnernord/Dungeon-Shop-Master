import type {GameState} from "./gameState.ts";
import {gradedLabel} from "./gearQuality.ts";
import {ITEMS,MATERIAL_ITEMS,isWholesaleGood,type ItemId,type Slot} from "./economy.ts";

/** Live visual customer requests. Never inferred from long-term forecast:
 * a real visitor must still be present with a live 60-second petition timer.
 */
export interface LiveServiceRequest {
  readonly heroId:string;
  readonly itemId:ItemId;
  readonly reason:"unavailable"|"cannot-afford";
  readonly secondsRemaining:number;
}
export interface ServicePriority {
  readonly restock:LiveServiceRequest|null;
  readonly restockCount:number;
  readonly creditCount:number;
}

/** Nearest expiration first, stable hero ID tie-break, no invented urgency. */
export function prioritizeShopService(
  requests:readonly LiveServiceRequest[],
):ServicePriority {
  const active=requests.filter(item=>Number.isFinite(item.secondsRemaining)&&
    item.secondsRemaining>0&&ITEMS.some(i=>i.id===item.itemId));
  const restocks=active.filter(item=>item.reason==="unavailable");
  const earliest=[...restocks].sort((a,b)=>
    a.secondsRemaining-b.secondsRemaining||a.heroId.localeCompare(b.heroId))[0]??null;
  return {restock:earliest,restockCount:restocks.length,
    creditCount:active.length-restocks.length};
}
export interface ShelfFocusHint {
  readonly title:string;
  readonly instruction:string;
  readonly tone:"ready"|"warning"|"blocked";
}

/** Uses the actual picked physical slot, hotbar selection and unpaid carts.
 * This hint NEVER reserves or stocks merchandise on its own.
 */
export function describeShelfFocus(
  slot:Pick<Slot,"itemId"|"quantity"|"capacity"|"qualities">,
  selected:ItemId|null,
  bag:Readonly<Record<ItemId,number>>,
  heldByCustomer:boolean,bindings:readonly (ItemId|null)[]=[],
):ShelfFocusHint {
  const selectedItem=ITEMS.find(item=>item.id===selected);
  const item=ITEMS.find(entry=>entry.id===slot.itemId);
  const title=item
    ?gradedLabel(item.name,slot.qualities?.[0])+" · "+slot.quantity+"/"+slot.capacity
    :"Empty shelf slot · 0/"+slot.capacity;
  if(heldByCustomer)
    return {title,instruction:"Reserved stock · wait for checkout before changing this slot",
      tone:"blocked"};
  const assignmentHint=slot.quantity!==0?"":item&&(!selected||selected===item.id)
    ?" · Middle-click: clear assignment":selectedItem?" · Middle-click: assign "+selectedItem.name:"";
  if(slot.quantity===0&&item&&item.id!==selected){
    return {title,instruction:"Assigned · Select matching stock to refill"+assignmentHint,tone:"warning"};
  }
  if(item&&item.id!==selected){
    const index=bindings.indexOf(item.id);
    const select=index>=0?"Press "+(index+1)+" to select "+item.name:
      "TAB: assign "+item.name+" to your quickbar";
    return {title,instruction:select+
      " · Right-click: remove one · Shift+right-click: empty stock",tone:"warning"};
  }
  if(!selectedItem||!selected)return {title,instruction:"TAB: assign a quickbar item",tone:"warning"};
  if(slot.quantity>=slot.capacity)
    return {title,instruction:"Shelf full · Right-click: remove one · Shift+right-click: empty stock",
      tone:"blocked"};
  const inBag=bag[selected]??0;
  if(inBag<=0)
    return {title,instruction:"No "+selectedItem.name+" in bag · "+(isWholesaleGood(selected)?"B: Wholesale":"Forge in cellar")+
      (item&&slot.quantity>0?" · Right-click: remove one · Shift+right-click: empty stock":"")+assignmentHint,tone:"warning"};
  return {title,instruction:"Left-click: stock "+selectedItem.name+
    " ("+inBag+" in bag) · Shift+left-click: fill slot"+
    (item&&slot.quantity>0?" · Right-click: remove one · Shift+right-click: empty stock":"")+assignmentHint,tone:"ready"};
}

/** One contextual step, driven by the same live petition and physical queue
 * as the service brief. A completed sale ends the introductory sequence. */
export function firstDayHint(state:GameState,ready:boolean,wanted:ItemId|null):string|null{
  const e=state.shopEconomy;
  if(state.devMode||e.firstDayHintsDismissed||state.day!==1)return null;
  const paid=e.dailySales.units>0;
  if(ready&&!paid)return "A buyer is ready. Face the register and press E to take payment.";
  if(state.shopCarts.length&&!paid)return "The goods are reserved. Wait at the register for the buyer.";
  const requested=ITEMS.find(i=>i.id===wanted&&isWholesaleGood(i.id));
  const stocked=(id:ItemId)=>e.slots.some(slot=>slot.itemId===id&&slot.quantity>0);
  const supplies=["bread","healing-herb"] as const;
  const empty=!supplies.some(id=>e.bag[id]||stocked(id));
  if(paid&&(!empty||ready||state.shopCarts.length))return null;
  if(!state.shopLayout.shelves.length)
    return (requested?"A buyer wants "+requested.name+". ":"")+"Press N to build a shelf. Aim at clear floor and left-click.";
  const item=requested??ITEMS.find(i=>i.id===(supplies.find(id=>e.bag[id])??"bread"))!;
  if(!paid&&(stocked(item.id)||(!requested&&supplies.some(stocked))))
    return "Stock is ready. J opens Tettel’s tasks. G lets you watch heroes explore on their own.";
  if(!e.bag[item.id]){
    if(e.balance<item.wholesaleCost&&MATERIAL_ITEMS.some(i=>e.materialStorage[i.id]))
      return "Materials are tied up in storage. Press B and open Recovered to sell some for cash.";
    if(e.balance>=item.wholesaleCost)
      return "Out of "+item.name+". Press B to order more for "+item.wholesaleCost+"g each. Recovered sets the chest reserve.";
    return null;
  }
  return (requested?"Press F for "+item.name+". If the bag opens, choose a quickbar slot. ":
    "Press Tab to assign "+item.name+" to a quickbar slot. Select it with 1–6. ")+
    "Left-click a shelf slot to stock it.";
}
