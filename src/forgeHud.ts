import type {Scene} from "@babylonjs/core/scene";
import {smithGrip} from "./game/smithGrip.ts";
import {galvikUnlockBlock} from "./game/galvikProgression.ts";
import {mountSmithing} from "./smithHud.ts";
import {itemIcon,uiIcon,setIconButton} from "./uiIcons.ts";
import {orderFinish,availableForgeOrders} from "./game/forgeOrders.ts";
import {WORLD_TICK_SECONDS} from "./game/worldClock.ts";
import type {GameStore} from "./game/gameStore.ts";
import {bagCapacity,bagCapacityLabel,ITEMS,MATERIAL_ITEMS} from "./game/economy.ts";
import {dungeonBuybackPrice} from "./game/dungeonBuyback.ts";
import {FORGE_OUTPUTS,FORGE_RECIPES,type ForgeOutput} from "./game/cellarForge.ts";

/** Physical interaction opens the forge; all decisions/consumption happen
 * in one existing GameStore. A visual DOM panel cannot grant inventory. */
export function setupCellarForgeHud(store:GameStore,onCrafted:(id:ForgeOutput)=>void=()=>{},scene?:Scene){
  let grip:ReturnType<typeof smithGrip>|undefined;
  const dialog=document.createElement("dialog");
  dialog.id="cellar-forge-dialog";
  dialog.className="cellar-forge-dialog";
  dialog.setAttribute("aria-label","Galvik's cellar forge");
  const heading=document.createElement("h2");
  heading.textContent="Cellar forge";
  const stock=document.createElement("p");stock.className="forge-reserve";
  const rows=document.createElement("div");rows.className="forge-recipes";
  const detail=document.createElement("section");detail.className="forge-detail";
  const cost=document.createElement("div");cost.className="forge-needs";
  const message=document.createElement("p");
  message.className="forge-result";message.setAttribute("role","status");
  const close=document.createElement("button");close.type="button";close.textContent="Close (Esc)";
  setIconButton(close,"close",true);close.addEventListener("click",()=>dialog.close());
  let selected:ForgeOutput=FORGE_OUTPUTS[0];
  const choices=FORGE_OUTPUTS.map(id=>{
    const row=document.createElement("button");
    row.type="button";row.className="forge-recipe";row.dataset.itemId=id;
    row.append(itemIcon(id,"forge-item-icon"),ITEMS.find(i=>i.id===id)!.name);
    row.onclick=()=>{selected=id;message.textContent="";render();};
    rows.append(row);
    return {row,id};
  });
  const craft=document.createElement("button");craft.type="button";
  craft.onclick=()=>{
    if(craft.disabled)return;
    const before=store.state;
    message.textContent=store.craftAtForge(selected);
    if(before!==store.state)onCrafted(selected);
    render();
  };
  const title=document.createElement("h3");
  const value=document.createElement("small");value.className="forge-recipe-value";
  const smith=document.createElement("button");smith.type="button";smith.className="merchant-primary";
  const actions=document.createElement("div");actions.className="forge-actions";
  craft.className="forge-quick";
  actions.append(smith,craft);
  detail.append(title,cost,value,actions);
  const orders=document.createElement("section");orders.className="forge-orders";
  orders.setAttribute("aria-label","Customer orders");
  dialog.append(heading,close,stock,orders,rows,detail,message);
  const start=mountSmithing(dialog,store,onCrafted,text=>{
    message.textContent=text;render();smith.focus({preventScroll:true});
  },()=>grip);
  smith.onclick=()=>start(selected);
  document.body.append(dialog);
  let previous:typeof store.state|undefined;
  const timers=new Map<HTMLElement,number>();
  function updateTimers(){
    for(const [label,dueTick] of timers){
      const seconds=Math.ceil(Math.max(0,dueTick-store.state.worldClock.tick)*WORLD_TICK_SECONDS);
      const time=seconds+"s";
      if(label.textContent!==time)label.textContent=time;
      label.classList.toggle("urgent",seconds<=10);
    }
  }
  function renderOrders(bagFull:boolean){
    const open=availableForgeOrders(store.state);
    orders.hidden=!open.length;
    orders.replaceChildren();
    timers.clear();
    if(!open.length)return;
    const label=document.createElement("h4");label.textContent="Customer orders";
    const list=document.createElement("div");list.className="forge-order-list";
    orders.append(label,list);
    for(const {customer,output,dueTick,dueDay,minimum,queued,eventId,action,grade,awaitingPickup} of open){
      const item=ITEMS.find(i=>i.id===output)!;
      const row=document.createElement("div");row.className="forge-order";
      const recipe=document.createElement("button");recipe.type="button";
      recipe.className="forge-order-recipe";
      const name=document.createElement("strong");name.textContent=customer;
      const description=document.createElement("span");
      description.append(name,item.name+orderFinish({minimum,grade,action})+" · "+item.salePrice+"g");
      recipe.append(itemIcon(output),description);
      recipe.title="Show recipe";
      recipe.onclick=()=>{selected=output;message.textContent="";render();};
      const time=document.createElement("span");
      if(dueDay)time.textContent=queued?"In queue":awaitingPickup?"Ready":"Day "+dueDay;
      else timers.set(time,dueTick);
      const button=document.createElement("button");button.type="button";
      const status=document.createElement("span");
      const unavailable=choices.find(c=>c.id===output)!.row.dataset.ready==="false";
      if(action==="release"){
        status.textContent=dueDay?(queued?"Checkout":"Held for pickup"):awaitingPickup?"Awaiting pickup":"Stock on shelf";
        button.textContent="Release";button.hidden=!!queued;
      }else if(action==="reserve"){
        status.textContent="In bag";
        button.textContent="Reserve";
      }else{
        button.disabled=unavailable;
        button.textContent="Forge & hold";
        if(unavailable)status.textContent=bagFull?"Bag full":"Need materials";
      }
      button.setAttribute("aria-label",button.textContent+" for "+customer);
      button.onclick=()=>{
        selected=output;
        if(action==="craft"){start(output,{eventId,customer,minimum});return;}
        message.textContent=store.fulfilForgeOrder(eventId,output,action);
        render();
      };
      row.append(recipe,time,status,button);
      list.append(row);
    }
    updateTimers();
  }
  function render(){
    previous=store.state;
    const economy=previous.shopEconomy;
    const used=Object.values(economy.bag).reduce((total,n)=>total+n,0);
    const reserve=economy.materialStorage;
    stock.replaceChildren(...MATERIAL_ITEMS.map(mat=>{
      const part=document.createElement("span");
      part.append(itemIcon(mat.id),mat.name+" "+reserve[mat.id]);return part;
    }),uiIcon("bag"),used+"/"+bagCapacityLabel(store.state));
    for(const {row,id} of choices){
      row.setAttribute("aria-pressed",String(selected===id));
      row.dataset.ready=String(used<bagCapacity(store.state)&&MATERIAL_ITEMS.every(mat=>
        reserve[mat.id]>=FORGE_RECIPES[id][mat.id]));
    }
    const item=ITEMS.find(i=>i.id===selected)!;
    title.replaceChildren(itemIcon(selected),item.name);
    cost.replaceChildren();
    let price=0,missing=false;
    for(const mat of MATERIAL_ITEMS){
      const need=FORGE_RECIPES[selected][mat.id];
      if(!need)continue;
      price+=need*dungeonBuybackPrice(mat.id);
      const part=document.createElement("span");
      part.append(itemIcon(mat.id),reserve[mat.id]+"/"+need);
      part.title=mat.name;
      if(reserve[mat.id]<need){missing=true;part.className="missing";}
      cost.append(part);
    }
    value.textContent=price+"g materials · "+item.salePrice+"g sell · +"+(item.salePrice-price)+"g margin";
    craft.disabled=used>=bagCapacity(store.state)||missing;
    craft.textContent=used>=bagCapacity(store.state)?"Bag full":missing?"Missing materials":"Quick forge · Common";
    smith.disabled=craft.disabled;
    smith.textContent=selected==="ghoul-leather-vest"?"Set the rivets":"Work the anvil";
    craft.setAttribute("aria-label","Forge 1 · "+craft.textContent);
    renderOrders(used>=bagCapacity(store.state));
  }
  store.subscribe(()=>{
    if(!dialog.open)return;
    if(previous?.shopEconomy!==store.state.shopEconomy||
      previous.commissions!==store.state.commissions||previous.shopCarts!==store.state.shopCarts||previous.shopRequests!==store.state.shopRequests)render();
    else updateTimers();
  });
  return {
    open():boolean{
      if(galvikUnlockBlock(store.state,"forge"))return false;
      if(dialog.open)return true;
      if(document.querySelector("dialog[open]"))return false;
      if(document.pointerLockElement)document.exitPointerLock();
      message.textContent="";
      if(scene)grip??=smithGrip(scene);
      render();dialog.showModal();
      return true;
    },
    close():void{if(dialog.open)dialog.close();},
  };
}
