import {availableForgeOrders,type ForgeOrder} from "./game/forgeOrders.ts";
import {ITEMS,type ItemId} from "./game/economy.ts";
import type {GameStore} from "./game/gameStore.ts";
import {WORLD_TICK_SECONDS} from "./game/worldClock.ts";
import {renderHeroPortrait} from "./heroCard.ts";

export function mountCommissionHud(panel:HTMLElement,store:GameStore,ring:()=>void,select:(id:ItemId)=>void){
  const box=document.createElement("section");
  box.className="commission-brief";
  box.hidden=true;
  box.innerHTML=`<button type="button" aria-controls="commission-orders" aria-expanded="false">
    <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><path d="M1 8h11V5h18v6l-6 2c-4 2-4 7 0 9l4 2v3H8v-3l4-2c3-2 2-6 0-7C6 15 3 12 1 8Z"/><path d="M12 2h18v2H12Z"/></svg>
    <strong></strong><time></time><span aria-hidden="true">⌄</span></button>
    <span class="sr-only" role="status"></span><ol id="commission-orders" hidden></ol>`;
  panel.append(box);
  const toggle=box.querySelector("button")!,list=box.querySelector("ol")!;
  const title=box.querySelector("strong")!,timer=box.querySelector("time")!,status=box.querySelector<HTMLElement>("[role=status]")!;
  let pinned=false,until=0,signature="";
  const pending=new Set<string>();
  // Only a newly committed petition can ring. Restore, release, reopening
  // the HUD and changes of stock never re-announce a customer's order.
  store.subscribeCommitted((before,after,source)=>{
    if(source==="restore"){
      pending.clear();pinned=false;until=0;status.textContent="";signature="";
      return;
    }
    if(before.shopRequests===after.shopRequests)return;
    for(const id of pending)if(!after.shopRequests.some(r=>r.eventId===id))pending.delete(id);
    for(const r of after.shopRequests)if(r.reason==="unavailable"&&!before.shopRequests.some(b=>b.eventId===r.eventId))
      pending.add(r.eventId);
  });
  const expand=(open:boolean)=>{
    list.hidden=!open;
    toggle.setAttribute("aria-expanded",String(open));
    box.dataset.notice=String(open&&!pinned);
  };
  toggle.onclick=()=>{pinned=!!list.hidden;until=0;expand(pinned);};
  const seconds=(o:ForgeOrder)=>Math.ceil((o.dueTick-store.state.worldClock.tick)*WORLD_TICK_SECONDS);
  let atTill:string|null=null;
  const deadline=(o:ForgeOrder)=>!o.dueDay?seconds(o)+"s":o.queued?(o.heroId===atTill?"At till":"In queue"):o.awaitingPickup?"Ready":"Day "+o.dueDay;
  const item=(o:ForgeOrder)=>ITEMS.find(i=>i.id===o.output)!;
  function row(o:ForgeOrder){
    const li=document.createElement("li"),description=document.createElement("div");
    const name=document.createElement("strong"),product=document.createElement("span");
    const action=document.createElement("small"),left=document.createElement("time");
    name.textContent=o.customer;
    product.textContent=item(o).name+(o.grade?" · "+o.grade:"")+" · "+item(o).salePrice+"g";
    if(o.dueDay){
      action.textContent=o.queued?(o.heroId===atTill?"Collect payment at counter":"Waiting for checkout"):o.awaitingPickup?
        "Held for pickup · through Day "+(o.dueDay+1):o.action==="reserve"?
        "Cellar forge · Reserve from bag":"Cellar forge · Forge & hold";
    }else if(o.action!=="release"){
      const accept=document.createElement("button"),decline=document.createElement("button");
      accept.type=decline.type="button";
      accept.textContent="Accept · due Day "+(store.state.day+1);
      decline.textContent="Decline";
      accept.onclick=()=>store.answerCommission(o.eventId,true);
      decline.onclick=()=>store.answerCommission(o.eventId,false);
      action.append(accept,decline);
    }else if(!o.awaitingPickup){
      const stock=document.createElement("button");
      stock.type="button";stock.textContent="Select to stock on shelf";
      stock.onclick=()=>{
        if(availableForgeOrders(store.state).some(r=>r.eventId===o.eventId&&r.action==="release"&&!r.awaitingPickup))select(o.output);
      };
      action.append(stock);
    }else action.textContent="On shelf · awaiting pickup";
    description.append(name,product,action);
    li.append(renderHeroPortrait({id:o.heroId,name:o.customer}),description,left);
    return li;
  }
  return (readyHero:string|null=null)=>{
    atTill=readyHero;
    const orders=availableForgeOrders(store.state);
    box.hidden=!orders.length;
    if(!orders.length){
      if(!signature&&!list.childElementCount&&!status.textContent)return orders;
      pinned=false;until=0;signature="";list.replaceChildren();expand(false);status.textContent="";
      return orders;
    }
    const fresh=orders.filter(o=>pending.delete(o.eventId));
    if(fresh.length){
      until=performance.now()+6500;
      status.textContent=fresh.map(o=>"New commission from "+o.customer+", "+item(o).name+", "+item(o).salePrice+" gold").join(". ");
      ring();
    }
    const key=JSON.stringify([store.state.day,atTill,orders]);
    if(key!==signature){
      signature=key;
      title.textContent="Commissions · "+orders.length;
      list.replaceChildren(...orders.map(row));
    }
    timer.textContent=deadline(orders.find(o=>o.queued&&o.heroId===atTill)??orders[0]);
    timer.dataset.urgent=String(seconds(orders[0])<=15);
    orders.forEach((o,i)=>{
      const left=list.children[i].querySelector("time")!;
      left.textContent=deadline(o);left.dataset.urgent=String(seconds(o)<=15);
    });
    expand(pinned||performance.now()<until||list.contains(document.activeElement));
    return orders;
  };
}
