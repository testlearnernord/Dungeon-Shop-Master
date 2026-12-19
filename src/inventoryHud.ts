import {gradedLabel} from "./game/gearQuality.ts";
import {bagCapacityLabel,SHELF_GOODS,WHOLESALE_GOODS,MATERIAL_ITEMS,isShelfGood,availableBagUnits,reservedBagUnits,type ItemId} from "./game/economy.ts";
import {Quickbar,QUICKBAR_SIZE,QUICKBAR_STORAGE_KEY} from "./game/quickbar.ts";
import type {GameStore} from "./game/gameStore.ts";
import type {TradeWindow} from "./economyHud.ts";
import {uiIcon,itemIcon} from "./uiIcons.ts";
export function loadQuickbar():unknown{
  try{return JSON.parse(localStorage.getItem(QUICKBAR_STORAGE_KEY)??"[]");}
  catch{return [];}
}
function persist(bar:Quickbar):void{
  try{localStorage.setItem(QUICKBAR_STORAGE_KEY,JSON.stringify(bar.slots));}
  catch{/* Optional local preference; bag remains authoritative. */}
}
const art=(id:ItemId)=>itemIcon(id,"item-pictogram");
const itemName=(id:ItemId)=>SHELF_GOODS.find(item=>item.id===id)!.name;
const element=<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,text?:string)=>{
  const el=document.createElement(tag);el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
};
const button=(cls:string,text:string)=>{
  const node=element("button",cls,text);node.type="button";return node;
};
type Drag={kind:"bag";item:ItemId}|{kind:"slot";index:number};
interface InventoryOptions {
  trade:TradeWindow;
  onSelection:(index:number)=>void;
  onBindingsChanged:()=>void;
}
/** Two views of one bar; native modal releases FPS mouse capture. */
export function setupInventoryHud(dock:HTMLElement,
  store:GameStore,bar:Quickbar,options:InventoryOptions){
  const dialog=document.querySelector<HTMLDialogElement>("#trade")!;
  const bag=document.querySelector<HTMLElement>("#inventory-dialog")!;
  const focus=element("aside","bag-focus");
  const grid=element("div","bag-grid");
  const reserve=element("section","bag-reserve");
  const editor=element("div","bag-quickbar");
  const message=element("p","bag-message");message.setAttribute("role","status");
  const help=element("button","bag-help");help.type="button";help.append(uiIcon("info"));
  help.title="Pick or drag any product to bind it. Swap slots by dragging. Right-click or Delete clears a slot.";
  help.setAttribute("aria-label",help.title);
  help.onclick=()=>{message.textContent=message.textContent===help.title?"":help.title;};
  const tools=element("div","bag-tools");
  const fill=button("bag-fill","Fill empty slots");
  fill.title="Bind available goods first, then common supplies. Keeps your current slots.";
  fill.onclick=()=>{
    const slots=bar.slots;
    const stocked=SHELF_GOODS.filter(item=>availableBagUnits(store.state,item.id)>0);
    const suggestions=[...new Set([...stocked,...WHOLESALE_GOODS].map(item=>item.id))]
      .filter(id=>!slots.includes(id));
    for(const [index,bound] of slots.entries()){
      if(bound)continue;
      const id=suggestions.shift();
      if(id)bar.bind(index,id);
    }
    message.textContent="Quickbar filled.";
    changed();
    editor.querySelector("button")?.focus({preventScroll:true});
  };
  tools.append(fill,message,help);
  bag.append(grid,focus,reserve,editor,tools);
  let picked:ItemId|null=null,drag:Drag|null=null,discardSequence=0;
  let previousEconomy=store.state.shopEconomy;
  let previousReservations=store.state.employees.map(e=>e.restock);
  const changed=()=>{
    if(!store.state.devMode)persist(bar);
    picked=null;options.onBindingsChanged();render();
  };
  const bind=(index:number,id:ItemId)=>{
    if(bar.bind(index,id)){message.textContent=itemName(id)+" assigned to slot "+(index+1)+".";changed();}
  };
  const drop=(index:number)=>{
    const source=drag;drag=null;
    if(source?.kind==="bag")bind(index,source.item);
    else if(source?.kind==="slot"&&bar.swap(source.index,index))changed();
  };
  const dragStart=(event:DragEvent,source:Drag)=>{
    drag=source;
    if(event.dataTransfer){
      event.dataTransfer.effectAllowed=source.kind==="bag"?"copyMove":"move";
      event.dataTransfer.setData("text/plain",source.kind==="bag"?source.item:String(source.index));
    }
  };
  function slot(index:number,edit:boolean){
    const id=bar.slots[index];
    const count=id?availableBagUnits(store.state,id):0;
    const node=button(edit?"bag-bind-slot":"inventory-row","");
    node.dataset[edit?"bindSlot":"quickbarSlot"]=String(index+1);
    if(id)node.dataset.itemId=id;
    node.classList.toggle("empty",!id||count===0);
    node.classList.toggle("selected",index===bar.selectedIndex);
    node.setAttribute("aria-pressed",String(index===bar.selectedIndex));
    node.setAttribute("aria-label",id?"Select "+itemName(id)+", "+count+" available":"Empty quickbar slot "+(index+1));
    node.title=id?String(index+1)+": "+itemName(id):"Slot "+(index+1)+" · TAB to assign";
    node.append(element("kbd","hotbar-key",String(index+1)));
    if(id)node.append(art(id),element("span","item-name",itemName(id)),element("strong","",String(count)));
    else node.append(element("span","empty-slot-mark","+"));
    node.addEventListener("click",()=>{
      if(edit&&picked){bind(index,picked);return;}
      options.onSelection(index);
    });
    if(edit){
      node.draggable=!!id;
      node.addEventListener("dragstart",event=>{if(id)dragStart(event,{kind:"slot",index});else event.preventDefault();});
      node.addEventListener("dragend",()=>{drag=null;});
      node.addEventListener("dragover",event=>{if(drag){event.preventDefault();node.classList.add("drop-target");}});
      node.addEventListener("dragleave",()=>node.classList.remove("drop-target"));
      node.addEventListener("drop",event=>{event.preventDefault();node.classList.remove("drop-target");drop(index);});
      node.addEventListener("contextmenu",event=>{event.preventDefault();bar.clear(index);changed();});
      node.addEventListener("keydown",event=>{if(event.key==="Delete"||event.key==="Backspace"){
        event.preventDefault();bar.clear(index);changed();
      }});
    }
    return node;
  }
  function render(){
    const economy=store.state.shopEconomy;
    const used=Object.values(economy.bag).reduce((sum,count)=>sum+count,0);
    const focusedSlot=document.activeElement instanceof HTMLElement&&dock.contains(document.activeElement)
      ?document.activeElement.dataset.quickbarSlot:undefined;
    dock.replaceChildren(...Array.from({length:QUICKBAR_SIZE},(_,i)=>slot(i,false)));
    const capacity=button("capacity","");capacity.setAttribute("aria-label","Open inventory, "+used+" of "+bagCapacityLabel(store.state)+" bag slots used");
    capacity.append(uiIcon("bag"),element("span","",used+"/"+bagCapacityLabel(store.state)),element("kbd","","TAB"));
    capacity.addEventListener("click",()=>open());dock.append(capacity);
    const selected=bar.selected;
    const selectedStatus=element("div","hotbar-selected",selected?itemName(selected)+" · "+availableBagUnits(store.state,selected)+" available"+(reservedBagUnits(store.state,selected)?" · "+reservedBagUnits(store.state,selected)+" reserved":""):"Empty slot · TAB inventory");
    selectedStatus.dataset.empty=String(!selected||economy.bag[selected]===0);dock.append(selectedStatus);
    if(focusedSlot&&!dialog.open)dock.querySelector<HTMLElement>('[data-quickbar-slot="'+focusedSlot+'"]')?.focus({preventScroll:true});
    if(!dialog.open||bag.hidden)return;
    const active=document.activeElement instanceof HTMLElement&&bag.contains(document.activeElement)?
      document.activeElement.closest<HTMLElement>("[data-bag-item],[data-bind-slot]")?.dataset:undefined;
    const current=picked??bar.selected??SHELF_GOODS[0].id;
    grid.replaceChildren();
    for(const item of SHELF_GOODS){
      const card=element("article","bag-item");card.dataset.bagItem=item.id;card.dataset.empty=String(economy.bag[item.id]===0);
      const choose=button("bag-item-pick","");choose.draggable=true;
      const grades=economy.grades?.[item.id]??[];
      const label=gradedLabel(item.name,grades[0]);
      choose.title=grades.length?item.name+" · "+grades.join(", ")+
        (grades.length<economy.bag[item.id]?" · "+(economy.bag[item.id]-grades.length)+" Common":""):item.name;
      choose.setAttribute("aria-pressed",String(current===item.id));
      choose.append(art(item.id),element("span","",label),element("strong","",String(economy.bag[item.id])));
      choose.addEventListener("dragstart",event=>dragStart(event,{kind:"bag",item:item.id}));
      choose.addEventListener("dragend",()=>{drag=null;});
      choose.addEventListener("click",()=>{
        picked=item.id;
        message.textContent="Choose a quickbar slot for "+item.name+".";
        render();
      });
      card.append(choose);grid.append(card);
    }
    const available=availableBagUnits(store.state,current);
    const held=reservedBagUnits(store.state,current);
    const assign=button("bag-assign","Assign");
    assign.prepend(uiIcon("grid"));
    assign.onclick=()=>{
      picked=current;message.textContent="Choose a slot for "+itemName(current)+".";
      editor.querySelector("button")?.focus();
    };
    const discard=button("bag-discard","");
    discard.append(uiIcon("trash"));
    discard.setAttribute("aria-label","Discard 1 "+itemName(current));
    discard.title="Discard one "+itemName(current)+" without refund";
    discard.disabled=!available;
    discard.onclick=event=>{
      if(event.detail>1)return;
      message.textContent=store.discard(current,--discardSequence);
    };
    focus.replaceChildren(art(current),element("h2","",itemName(current)),
      element("small","",available+" available"+(held?" · "+held+" reserved":"")),assign,discard);
    reserve.replaceChildren(element("h3","","Workshop"),
      ...MATERIAL_ITEMS.map(item=>{
        const chip=element("span","",String(economy.materialStorage[item.id]));
        chip.prepend(art(item.id));chip.title=item.name;chip.setAttribute("aria-label",item.name+" "+chip.textContent);
        return chip;
      }));
    fill.hidden=!bar.slots.includes(null);
    editor.replaceChildren(...Array.from({length:QUICKBAR_SIZE},(_,i)=>slot(i,true)));
    if(active?.bagItem)grid.querySelector<HTMLButtonElement>('[data-bag-item="'+active.bagItem+'"] button')?.focus({preventScroll:true});
    if(active?.bindSlot)editor.querySelector<HTMLButtonElement>('[data-bind-slot="'+active.bindSlot+'"]')?.focus({preventScroll:true});
  }
  grid.addEventListener("dragover",event=>{if(drag?.kind==="slot")event.preventDefault();});
  grid.addEventListener("drop",event=>{
    if(drag?.kind!=="slot")return;
    event.preventDefault();bar.clear(drag.index);drag=null;changed();
  });
  function open(requested?:ItemId):boolean{
    picked=requested&&isShelfGood(requested)?requested:null;
    message.textContent=picked?"Choose a slot for "+itemName(picked)+".":"";
    return options.trade.open("inventory-dialog");
  }
  options.trade.onInventory(render);
  dialog.addEventListener("close",()=>{picked=null;drag=null;message.textContent="";});
  window.addEventListener("keydown",event=>{
    if(event.code!=="Tab"||event.defaultPrevented||event.repeat||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(dialog.open){
      if(!bag.hidden){event.preventDefault();options.trade.close();}
    }else if(open())event.preventDefault();
  });
  store.subscribe(()=>{
    const reservations=store.state.employees.map(e=>e.restock);
    const changedReservations=reservations.some((r,i)=>r?.itemId!==previousReservations[i]?.itemId||r?.units!==previousReservations[i]?.units);
    if(store.state.shopEconomy===previousEconomy&&!changedReservations)return;
    const old=previousEconomy;previousEconomy=store.state.shopEconomy;previousReservations=reservations;
    if(changedReservations||old.bag!==previousEconomy.bag||dialog.open&&old.materialStorage!==previousEconomy.materialStorage)render();
  });
  render();
  return {open,refreshSelection:render};
}
