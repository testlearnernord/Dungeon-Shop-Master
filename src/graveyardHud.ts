import {galvikUnlockBlock} from "./game/galvikProgression.ts";
import type {GameStore} from "./game/gameStore.ts";
import type {Camera} from "@babylonjs/core/Cameras/camera";
import {cellarGraveyardPose} from "./game/cellarRoom.ts";
import {CELLAR_FLOOR_Y} from "./game/cellarRoom.ts";
import {renderHeroPortrait} from "./heroCard.ts";
import {GEAR_BY_ITEM} from "./game/gearCatalog.ts";
import {goldIcon,itemIcon,uiIcon,setIconButton} from "./uiIcons.ts";
import {relicChip,renderRelicLedger} from "./relicLedger.ts";
import "./graveyardHud.css";
export function setupGraveyardHud(store:GameStore,camera:Camera,shopActive:()=>boolean){
 const entry=document.createElement("button");entry.id="graveyard-interact";entry.type="button";entry.textContent="E · Graveyard";entry.hidden=true;
 const dialog=document.createElement("dialog");dialog.id="graveyard-dialog";dialog.setAttribute("aria-label","Graveyard");
 const title=document.createElement("h2");title.textContent="Graveyard";
 const status=document.createElement("p");const list=document.createElement("div");list.className="graveyard-list";
 const message=document.createElement("p");message.setAttribute("role","status");
 const close=document.createElement("button");close.textContent="Close (Esc)";close.type="button";setIconButton(close,"close",true);close.onclick=()=>dialog.close();
 const tabs=document.createElement("nav");tabs.className="graveyard-tabs";tabs.setAttribute("aria-label","Graveyard sections");
 let page:"fallen"|"stored"|"relics"="fallen";
 const buttons=(["fallen","stored","relics"] as const).map(id=>{const b=document.createElement("button");b.type="button";b.dataset.page=id;b.onclick=()=>{page=id;signature="";render();};tabs.append(b);return b;});
 dialog.append(title,status,tabs,list,message,close);document.body.append(entry,dialog);
 let signature="";
 function render(){
  const s=store.state,r=s.corpseRecovery,busy=!!r&&r.phase!=="delivered";
  const sig=JSON.stringify([s.fallenHeroes,s.graveyard,r?.phase,r?.heroId,r?.floor,s.employees[0]?.restock?.stage,s.uniqueRelics]);
  if(sig===signature)return;signature=sig;
  const phases:Record<string,string>={"to-portal":"Walking to portal","cross-out":"Entering dungeon",search:"Searching for body",pickup:"Lifting body",carry:"Returning with body","cross-in":"Returning to shop","to-cellar":"Descending to cellar",deposit:"Laying body to rest"};
  status.textContent=busy?"Tettel · "+(phases[r!.phase]??r!.phase)+" · Floor "+r!.floor:"Tettel available";
  buttons[0].textContent="Fallen ("+(s.fallenHeroes.length+(busy&&r&&!s.fallenHeroes.some(b=>b.heroId===r.heroId)?1:0))+")";
  buttons[1].textContent="Interred ("+(s.graveyard?.length??0)+")";buttons[2].textContent="Relics";
  buttons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.page===page)));
  list.replaceChildren();
  if(page==="relics"){list.append(renderRelicLedger(s));return;}
  const rows=[...s.fallenHeroes.map(b=>({heroId:b.heroId,floor:b.floor,stored:false})),...(s.graveyard??[]).map(b=>({heroId:b.heroId,floor:b.floor,stored:true}))];
  if(busy&&r&&!rows.some(b=>b.heroId===r.heroId))rows.unshift({heroId:r.heroId,floor:r.sourceFloor,stored:false});
  for(const row of rows.filter(row=>page==="stored"?row.stored:!row.stored)){
   const hero=s.adventurers.find(h=>h.id===row.heroId);if(!hero)continue;
   const card=document.createElement("article");card.className="graveyard-row";
   const body=document.createElement("div");body.className="graveyard-body";
   const name=document.createElement("strong");name.textContent=hero.name+" · Lv "+hero.level;
   const desc=document.createElement("small");desc.textContent=row.stored?"Resting in Graveyard":"Fallen on Floor "+row.floor;
   const loot=document.createElement("span");loot.className="graveyard-loot";loot.append(goldIcon(),document.createTextNode(String(hero.gold)));
   for(const [id,n] of [["bread",hero.inventory.bread],["healing-herb",hero.inventory.healing]] as const)if(n){const icon=itemIcon(id);icon.setAttribute("aria-label",id+" ×"+n);loot.append(icon,document.createTextNode("×"+n));}
   for(const [id,n] of Object.entries(hero.inventory.finds??{}))if(n){const icon=itemIcon(id);icon.setAttribute("aria-label",id+" ×"+n);loot.append(icon,document.createTextNode("×"+n));}
   const relics=(s.uniqueRelics??[]).filter(v=>v.heroId===row.heroId&&v.status!=="purchased");
   const equipment=[hero.equipment.weapon,hero.equipment.armor];
   for(const [id,gear] of Object.entries(GEAR_BY_ITEM)){
     if(!equipment.includes(gear.name))continue;
     const icon=itemIcon(id);icon.setAttribute("aria-label",gear.name);
     const slot=document.createElement("span");slot.title=gear.name;slot.append(icon);loot.append(slot);
   }
   name.prepend(uiIcon("skull"));
   body.append(name,desc,loot,...relics.map(v=>relicChip(v.id)));card.append(renderHeroPortrait(hero),body);
   if(!row.stored){const b=document.createElement("button");b.type="button";b.className="merchant-primary";b.textContent=busy&&r?.heroId===row.heroId?"Assigned":"Send Tettel";b.disabled=busy;b.onclick=()=>{message.textContent=store.dispatchCorpseRecovery(row.heroId);render();};card.append(b);}
   list.append(card);
  }
  if(!list.children.length)list.textContent=page==="stored"?"No bodies interred yet.":"No adventurers awaiting recovery.";
 }
 const open=()=>{if(entry.hidden||galvikUnlockBlock(store.state,"graveyard")||dialog.open||document.querySelector("dialog[open]"))return;if(document.pointerLockElement)document.exitPointerLock();signature="";message.textContent="";render();dialog.showModal();};
 entry.onclick=open;window.addEventListener("keydown",event=>{if(event.code==="KeyE"&&!event.repeat&&!entry.hidden&&!dialog.open&&!document.querySelector("dialog[open]")&&!(event.target instanceof HTMLElement&&event.target.matches("input,textarea,select,button"))){event.preventDefault();open();}},true);
 return {update(){entry.hidden=!shopActive()||dialog.open||Math.abs(camera.position.y-CELLAR_FLOOR_Y-1.6)>2||Math.hypot(camera.position.x-cellarGraveyardPose(store.state).x,camera.position.z-cellarGraveyardPose(store.state).z)>3;const block=galvikUnlockBlock(store.state,"graveyard");
   const label=block??"E · Graveyard";
   if(entry.textContent!==label)entry.textContent=label;entry.disabled=!!block;
   if(dialog.open)render();}};
}
