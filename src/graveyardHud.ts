import type {GameStore} from "./game/gameStore.ts";
import type {Camera} from "@babylonjs/core/Cameras/camera";
import {GRAVEYARD_POSITION} from "./game/corpseRecovery.ts";
import {CELLAR_FLOOR_Y} from "./game/cellarRoom.ts";
import {renderHeroPortrait} from "./heroCard.ts";
import {goldIcon,itemIcon} from "./uiIcons.ts";
import {relicDefinition} from "./game/uniqueRelics.ts";
import "./graveyardHud.css";
export function setupGraveyardHud(store:GameStore,camera:Camera,shopActive:()=>boolean){
 const entry=document.createElement("button");entry.id="graveyard-interact";entry.type="button";entry.textContent="E · Graveyard";entry.hidden=true;
 const dialog=document.createElement("dialog");dialog.id="graveyard-dialog";dialog.className="cellar-forge-dialog";dialog.setAttribute("aria-label","Graveyard");
 const title=document.createElement("h2");title.textContent="GALVIK'S GRAVEYARD";
 const status=document.createElement("p");const list=document.createElement("div");list.className="graveyard-list";
 const message=document.createElement("p");message.setAttribute("role","status");
 const close=document.createElement("button");close.textContent="Close (Esc)";close.type="button";close.onclick=()=>dialog.close();
 dialog.append(title,status,list,message,close);document.body.append(entry,dialog);
 let signature="";
 function render(){
  const s=store.state,r=s.corpseRecovery,busy=!!r&&r.phase!=="delivered";
  const sig=JSON.stringify([s.fallenHeroes,s.graveyard,r?.phase,r?.heroId,r?.floor,s.employees[0]?.restock?.stage,s.uniqueRelics]);
  if(sig===signature)return;signature=sig;
  status.textContent=busy?"Tettel · "+r!.phase.replaceAll("-"," ")+" · Floor "+r!.floor:"Tettel available · recover one body at a time";
  list.replaceChildren();
  const rows=[...s.fallenHeroes.map(b=>({heroId:b.heroId,floor:b.floor,stored:false})),...(s.graveyard??[]).map(b=>({heroId:b.heroId,floor:b.floor,stored:true}))];
  if(busy&&r&&!rows.some(b=>b.heroId===r.heroId))rows.unshift({heroId:r.heroId,floor:r.sourceFloor,stored:false});
  for(const row of rows){
   const hero=s.adventurers.find(h=>h.id===row.heroId);if(!hero)continue;
   const card=document.createElement("article");card.className="graveyard-row";
   const body=document.createElement("div");body.className="graveyard-body";
   const name=document.createElement("strong");name.textContent=hero.name+" · Lv "+hero.level;
   const desc=document.createElement("small");desc.textContent=row.stored?"Resting in Graveyard":"Fallen on Floor "+row.floor;
   const loot=document.createElement("span");loot.className="graveyard-loot";loot.append(goldIcon(),document.createTextNode(String(hero.gold)));
   for(const [id,n] of [["bread",hero.inventory.bread],["healing-herb",hero.inventory.healing]] as const)if(n){const icon=itemIcon(id);icon.setAttribute("aria-label",id+" ×"+n);loot.append(icon,document.createTextNode("×"+n));}
   for(const [id,n] of Object.entries(hero.inventory.finds??{}))if(n){const icon=itemIcon(id);icon.setAttribute("aria-label",id+" ×"+n);loot.append(icon,document.createTextNode("×"+n));}
   const relics=(s.uniqueRelics??[]).filter(v=>v.heroId===row.heroId).map(v=>relicDefinition(v.id)?.name??v.id);
   const info=document.createElement("small");info.textContent=[hero.equipment.weapon,hero.equipment.armor,...relics].filter(Boolean).join(" · ")||"No equipment or relics";
   body.append(name,desc,loot,info);card.append(renderHeroPortrait(hero),body);
   if(!row.stored){const b=document.createElement("button");b.type="button";b.textContent=busy&&r?.heroId===row.heroId?"Assigned":"Send Tettel";b.disabled=busy;b.onclick=()=>{message.textContent=store.dispatchCorpseRecovery(row.heroId);render();};card.append(b);}
   list.append(card);
  }
  if(!rows.length)list.textContent="No fallen adventurers. The Graveyard is empty.";
 }
 const open=()=>{if(entry.hidden||dialog.open||document.querySelector("dialog[open]"))return;if(document.pointerLockElement)document.exitPointerLock();signature="";message.textContent="";render();dialog.showModal();};
 entry.onclick=open;window.addEventListener("keydown",event=>{if(event.code==="KeyE"&&!event.repeat&&!entry.hidden&&!dialog.open&&!document.querySelector("dialog[open]")&&!(event.target instanceof HTMLElement&&event.target.matches("input,textarea,select,button"))){event.preventDefault();open();}},true);
 return {update(){entry.hidden=!shopActive()||dialog.open||Math.abs(camera.position.y-CELLAR_FLOOR_Y-1.6)>2||Math.hypot(camera.position.x-GRAVEYARD_POSITION.x,camera.position.z-GRAVEYARD_POSITION.z)>3;if(dialog.open)render();}};
}
