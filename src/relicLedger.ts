import type {GameState} from "./game/gameState.ts";
import {UNIQUE_RELICS,relicDefinition,ownsRelic,type UniqueRelicId} from "./game/uniqueRelics.ts";
import "./relicLedger.css";
export function relicSprite(id:string):HTMLElement{
 const def=relicDefinition(id);
 const frame=document.createElement("span");frame.className="relic-sprite";
 if(def){const image=document.createElement("img");image.src=import.meta.env.BASE_URL+"assets/ui/relics/"+def.sprite+".svg";image.alt=def.name;image.draggable=false;frame.title=def.name;frame.append(image);}
 else{frame.textContent="?";frame.setAttribute("aria-label","Unknown relic");}
 return frame;
}
export function relicChip(id:string):HTMLElement{
 const def=relicDefinition(id),chip=document.createElement("span");chip.className="relic-chip";
 chip.append(relicSprite(id),document.createTextNode(def?.name??"Unknown relic"));return chip;
}
/** Projection only, all discovery and acquisition uses the canonical ledger. */
export function renderRelicLedger(state:GameState):HTMLElement{
 const list=document.createElement("div");list.className="relic-ledger";
 for(const def of UNIQUE_RELICS){
  const owned=state.uniqueRelics?.find(r=>r.id===def.id),row=document.createElement("article");
  row.className="relic-ledger-row";row.dataset.relicId=def.id;
  const text=document.createElement("div"),name=document.createElement("strong"),status=document.createElement("small");
  const detail=document.createElement("p"),reward=document.createElement("small");
  if(!owned){
    row.dataset.state="undiscovered";name.textContent="Undiscovered relic";status.textContent="Unknown whereabouts";
    detail.textContent="Explore the living dungeon to uncover its identity.";
    row.append(relicSprite("unknown"),text);text.append(name,status,detail);
  }else{
    row.dataset.state=owned.status;name.textContent=def.name;
    const owner=state.adventurers.find(h=>h.id===owned.heroId);
    status.textContent=owned.status==="purchased"?"Acquired · Buyback":owned.status==="recovered"?"Acquired · Graveyard":owner?.status==="dead"?"Bound to fallen "+owner.name:"Carried by "+(owner?.name??"adventurer");
    detail.textContent=def.description;
    reward.textContent=(ownsRelic(state,def.id)?"Active · ":"Potential reward · ")+(def.manaCapacity?"+"+def.manaCapacity+" max mana":"Shop expansion tier "+def.expansionTier);
    reward.className="relic-reward";row.append(relicSprite(def.id),text);text.append(name,status,detail,reward);
  }
  list.append(row);
 }
 return list;
}
export function setupRelicLedgerDialog(getState:()=>GameState){
 const dialog=document.createElement("dialog");dialog.className="relic-ledger-dialog";dialog.setAttribute("aria-label","Relic collection");
 const heading=document.createElement("h2");heading.textContent="RELIC COLLECTION";
 const count=document.createElement("p"),content=document.createElement("div"),close=document.createElement("button");
 close.type="button";close.textContent="Close (Esc)";close.onclick=()=>dialog.close();dialog.append(heading,count,content,close);document.body.append(dialog);
 let signature="";
 function sync(){if(!dialog.open)return;const s=getState(),key=JSON.stringify(s.uniqueRelics??[])+":"+(s.uniqueRelics??[]).map(r=>s.adventurers.find(h=>h.id===r.heroId)?.status).join(",");
  if(key===signature)return;signature=key;count.textContent=UNIQUE_RELICS.filter(r=>ownsRelic(s,r.id)).length+" / "+UNIQUE_RELICS.length+" acquired";content.replaceChildren(renderRelicLedger(s));}
 return {open(){if(document.querySelector("dialog[open]"))return;if(document.pointerLockElement)document.exitPointerLock();signature="";dialog.showModal();sync();close.focus();},sync,close(){if(dialog.open)dialog.close();}};
}
