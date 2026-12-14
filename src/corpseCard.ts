import type {GameState} from "./game/gameState.ts";
import {liveHeroCard} from "./game/heroCardView.ts";
import {renderHeroPortrait} from "./heroCard.ts";
import {goldIcon,itemIcon,uiIcon} from "./uiIcons.ts";
import {ITEMS} from "./game/economy.ts";
import {GEAR_BY_ITEM} from "./game/gearCatalog.ts";
import {relicChip} from "./relicLedger.ts";
function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,content?:string){const e=document.createElement(tag);e.className=cls;if(content!==undefined)e.textContent=content;return e;}
export function renderCorpseCard(state:GameState,id:string):HTMLElement|null{
 const hero=state.adventurers.find(h=>h.id===id),view=liveHeroCard(state,id,{health:0,includeRecent:false});
 const body=state.fallenHeroes.find(b=>b.heroId===id);if(!hero||!view||!body)return null;
 const card=el("article","corpse-card");const head=el("div","corpse-card-head"),identity=el("div","");
 const status=el("small","corpse-dead-label","Fallen · F"+body.floor);status.prepend(uiIcon("skull"));status.title="Fallen on floor "+body.floor+" · Day "+body.day;
 identity.append(status,el("strong","",view.name),el("small","","Lv "+hero.level+" · "+hero.role));
 head.append(renderHeroPortrait(view),identity);card.append(head);
 const loot=el("div","corpse-loot-grid");
 const coin=el("span","corpse-loot-chip");coin.title=hero.gold+" Gold";coin.setAttribute("aria-label",coin.title);coin.tabIndex=0;coin.append(goldIcon(),document.createTextNode(String(hero.gold)));loot.append(coin);
 const add=(id:string,n:number)=>{if(!n)return;const chip=el("span","corpse-loot-chip");chip.title=(ITEMS.find(i=>i.id===id)?.name??id)+" ×"+n;chip.setAttribute("aria-label",chip.title);chip.tabIndex=0;chip.append(itemIcon(id),document.createTextNode("×"+n));loot.append(chip);};
 for(const [id,n] of [["bread",hero.inventory.bread],["healing-herb",hero.inventory.healing]] as const)add(id,n);
 for(const [id,n] of Object.entries(hero.inventory.finds??{}))if(n)add(id,n);
 for(const name of [hero.equipment.weapon,hero.equipment.armor])if(name){
  const found=Object.entries(GEAR_BY_ITEM).find(([,g])=>g.name===name);
  if(found){const chip=el("span","corpse-loot-chip corpse-gear-chip");chip.title=found[1].label;chip.setAttribute("aria-label",chip.title);chip.tabIndex=0;chip.append(itemIcon(found[0]));loot.append(chip);}
  else loot.append(el("small","",name));
 }
 const rel=(state.uniqueRelics??[]).filter(r=>r.heroId===id&&r.status==="carried");
 const recovery=el("small","corpse-dead-label",state.corpseRecovery?.heroId===id?"Tettel assigned":"Awaiting recovery");recovery.prepend(uiIcon("skull"));recovery.title="Recover bodies at the cellar Graveyard";
 card.append(el("small","corpse-section-label","Possessions"),loot,...rel.map(r=>relicChip(r.id)),recovery);
 return card;
}
