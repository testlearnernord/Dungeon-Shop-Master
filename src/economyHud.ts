import {buybackReserve,DEFAULT_BUYBACK_RESERVE,MATERIAL_ITEMS,bagCapacity,bagCapacityLabel,SHELF_GOODS,WHOLESALE_GOODS} from "./game/economy";
import {gearForItem} from "./game/gearCatalog.ts";
import type {GameStore} from "./game/gameStore.ts";
import {goldIcon,itemIcon,uiIcon} from "./uiIcons.ts";
import {setupHeroBuybackHud} from "./heroBuybackHud.ts";

type Page="inventory-dialog"|"wholesale"|"hero-buyback-hud";
export interface TradeWindow {
  open:(page:Page)=>boolean;
  close:()=>void;
  toggleMarket:()=>void;
  onInventory:(render:()=>void)=>void;
}

/** One modal owns pointer lock, keyboard routing and focus for all three pages. */
export function setupEconomyHud(canvas:HTMLCanvasElement,store:GameStore,
  isShopActive:()=>boolean,onMenuChanged:(open:boolean)=>void):TradeWindow{
  const dialog=document.querySelector<HTMLDialogElement>("#trade")!;
  const tabs=Array.from(dialog.querySelectorAll<HTMLButtonElement>("[data-trade]"));
  const catalog=document.querySelector<HTMLElement>("#wholesale-catalog")!;
  const search=document.querySelector<HTMLInputElement>("#wholesale-search")!;
  const filter=document.querySelector<HTMLSelectElement>("#wholesale-category")!;
  const count=document.querySelector<HTMLElement>("#wholesale-count")!;
  const message=document.querySelector<HTMLElement>("#wholesale-message")!;
  const warning=document.createElement("small");
  warning.className="market-warning";
  dialog.querySelector("#market-item")!.append(warning);
  const focus=dialog.querySelector<HTMLElement>(".market-focus")!;
  const buy=dialog.querySelector<HTMLButtonElement>("#market-buy")!;
  const presets=Array.from(dialog.querySelectorAll<HTMLButtonElement>("[data-units]"));
  const gold=document.querySelector<HTMLElement>("#merchant-gold")!;
  const balance=document.querySelector<HTMLElement>("#wholesale-gold")!;
  const capacity=document.querySelector<HTMLElement>("#wholesale-bag-fill")!;
  const supplies=document.querySelector<HTMLElement>("#shelf-supplies")!;
  const reserve=document.querySelector<HTMLElement>("#material-reserve")!;
  const recovered=setupHeroBuybackHud(store);
  let inventory=()=>{};
  let orderId=0,preset="1";
  type Product=typeof WHOLESALE_GOODS[number];
  let selected:Product|undefined=WHOLESALE_GOODS.find(item=>item.id==="bread");
  const category=(item:Product)=>item.kind==="weapon"||item.kind==="armor"?"equipment":"supplies";
  const shelfUnits=(id:string)=>store.state.shopEconomy.slots.reduce((sum,slot)=>sum+(slot.itemId===id?slot.quantity:0),0);
  const used=()=>Object.values(store.state.shopEconomy.bag).reduce((sum,n)=>sum+n,0);
  const quote=(item:Product)=>{
    const free=bagCapacity(store.state)-used();
    const affordable=Math.floor(store.state.shopEconomy.balance/item.wholesaleCost);
    const units=preset==="max"?Math.min(free,affordable):Number(preset);
    const limit=free<Math.max(1,units)?"Not enough bag space.":affordable<Math.max(1,units)?"Not enough gold.":"";
    return {units,limit};
  };
  const rows=WHOLESALE_GOODS.map(item=>{
    const row=document.createElement("button");
    row.type="button";row.className="catalog-row";row.dataset.itemId=item.id;
    row.append(itemIcon(item.id),document.createTextNode(item.name),goldIcon(),String(item.wholesaleCost));
    row.addEventListener("click",()=>{
      selected=item;preset="1";message.textContent="";renderMarket();
    });
    catalog.append(row);
    return {item,row};
  });
  function renderMarket(){
    const term=search.value.toLowerCase().trim();
    const visible=rows.filter(({row,item})=>{
      row.hidden=(filter.value!=="all"&&category(item)!==filter.value)||
        !(item.name+" "+item.kind).toLowerCase().includes(term);
      return !row.hidden;
    });
    if(!visible.some(entry=>entry.item===selected)){
      selected=visible[0]?.item;preset="1";
    }
    count.textContent=visible.length?"":"No matching goods";
    for(const entry of rows)entry.row.setAttribute("aria-pressed",String(entry.item===selected));
    const item=selected;
    buy.hidden=presets[0].parentElement!.hidden=!item;
    focus.replaceChildren();
    if(!item)return;
    const gear=gearForItem(item.id);
    const title=document.createElement("h2");title.textContent=item.name;
    const price=document.createElement("span");
    const margin=document.createElement("b");margin.textContent=" +"+(item.salePrice-item.wholesaleCost)+"g";
    margin.title="Margin per item";
    price.append("Sell "+item.salePrice+"g · ",margin);
    const stock=document.createElement("small");
    stock.className="catalog-bag-amount";
    stock.textContent="Bag: "+store.state.shopEconomy.bag[item.id]+" · Shelf: "+shelfUnits(item.id);
    const art=itemIcon(item.id);
    focus.append(art,title,price,stock);
    const purpose=gear?(gear.role==="all"?"All classes":gear.role.toUpperCase())+" · T"+gear.tier:
      item.healing?"Restores "+item.healing+" HP":"Mana supply";
    title.title=purpose;
    const {units,limit}=quote(item);
    for(const option of presets)option.setAttribute("aria-pressed",String(preset===option.dataset.units));
    const economy=store.state.shopEconomy;
    const remaining=economy.balance-units*item.wholesaleCost;
    warning.textContent=economy.balance<Math.max(1,units)*item.wholesaleCost&&economy.balance<DEFAULT_BUYBACK_RESERVE&&MATERIAL_ITEMS.some(i=>economy.materialStorage[i.id])
      ?"Short of cash? Open Recovered to sell stored materials."
      :!limit&&remaining<Math.max(buybackReserve(economy),2)
        ?"Leaves "+remaining+"g in the till. The reserve only limits automatic buying.":"";
    buy.disabled=!!limit;
    buy.textContent=limit||"Buy "+units+"  ·  "+units*item.wholesaleCost+"g";
    buy.setAttribute("aria-label",limit||"Buy "+units+" "+item.name);
  }
  for(const option of presets)option.onclick=()=>{
    preset=option.dataset.units!;message.textContent="";renderMarket();
  };
  buy.onclick=event=>{
    if(event.detail>1||!selected)return;
    const {units,limit}=quote(selected);
    if(limit){renderMarket();return;}
    message.textContent=store.purchase(selected.id,units,++orderId);
  };
  filter.onchange=search.oninput=()=>{message.textContent="";renderMarket();};
  let previous:typeof store.state.shopEconomy|undefined;
  function refresh(){
    const e=store.state.shopEconomy;
    if(previous===e)return;
    previous=e;
    gold.replaceChildren(goldIcon(),"Merchant gold: "+e.balance+"g");
    gold.dataset.amount=e.balance+"g";
    gold.setAttribute("aria-label","Merchant gold: "+e.balance+"g");
    balance.replaceChildren(goldIcon(),String(e.balance));
    capacity.replaceChildren(uiIcon("bag"),used()+"/"+bagCapacityLabel(store.state));
    supplies.textContent=SHELF_GOODS.map(item=>item.name+" "+shelfUnits(item.id)).join(" · ");
    const r=e.materialStorage;
    reserve.textContent="Iron Ore "+r["iron-ore"]+" · Coal "+r.coal+" · Ghoul Leather "+r["ghoul-leather"];
    if(dialog.open&&dialog.dataset.page==="wholesale")renderMarket();
  }
  const close=()=>{if(dialog.open)dialog.close();};
  const open=(page:Page)=>{
    if(!dialog.open){
      if(!isShopActive()||document.querySelector("dialog[open]")||
          document.body.matches(".blueprint-active,.main-menu-active"))return false;
      if(document.pointerLockElement)void document.exitPointerLock();
      onMenuChanged(true);
    }
    dialog.dataset.page=page;
    const target=tabs.find(tab=>tab.dataset.trade===page)!;
    for(const tab of tabs){
      tab.setAttribute("aria-pressed",String(tab===target));
      document.getElementById(tab.dataset.trade!)!.hidden=tab!==target;
    }
    if(!dialog.open)dialog.showModal();
    if(page==="inventory-dialog")inventory();
    if(page==="hero-buyback-hud")recovered();
    if(page==="wholesale"){preset="1";message.textContent="";renderMarket();}
    target.focus();
    return true;
  };
  for(const tab of tabs)tab.onclick=()=>open(tab.dataset.trade as Page);
  const toggleMarket=()=>{
    if(dialog.open&&dialog.dataset.page==="wholesale")close();
    else open("wholesale");
  };
  document.querySelector("#open-wholesale")!.addEventListener("click",toggleMarket);
  document.querySelector("#open-buyback-log")!.addEventListener("click",()=>open("hero-buyback-hud"));
  document.querySelector("#close-wholesale")!.addEventListener("click",close);
  dialog.addEventListener("close",()=>{
    if(dialog.open)return;
    onMenuChanged(false);canvas.focus();
  });
  dialog.addEventListener("keydown",event=>{
    if(event.repeat&&["Enter","Space"].includes(event.code))event.preventDefault();
  });
  window.addEventListener("keydown",event=>{
    if(event.code!=="KeyB"||event.defaultPrevented||event.repeat||event.ctrlKey||event.altKey||event.metaKey||
       event.target instanceof HTMLElement&&event.target.closest("input,textarea,select,[contenteditable]"))return;
    event.preventDefault();toggleMarket();
  });
  store.subscribe(refresh);refresh();
  return {open,close,toggleMarket,onInventory:render=>{inventory=render;}};
}
