import type {GameState} from "./game/gameState.ts";
import {liveHeroCard} from "./game/heroCardView.ts";
import {renderHeroPortrait} from "./heroCard.ts";
import {goldIcon,itemIcon} from "./uiIcons.ts";
import {relicChip} from "./relicLedger.ts";
function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,content?:string){const e=document.createElement(tag);e.className=cls;if(content!==undefined)e.textContent=content;return e;}
export function renderCorpseCard(state:GameState,id:string):HTMLElement|null{
 const hero=state.adventurers.find(h=>h.id===id),view=liveHeroCard(state,id,{health:0,includeRecent:false});
 const body=state.fallenHeroes.find(b=>b.heroId===id);if(!hero||!view||!body)return null;
 const card=el("article","corpse-card");const head=el("div","corpse-card-head"),identity=el("div","");
 identity.append(el("small","corpse-dead-label","FALLEN · FLOOR "+body.floor),el("strong","",view.name),el("small","","Level "+hero.level+" · "+hero.role+" · Day "+body.day));
 head.append(renderHeroPortrait(view),identity);card.append(head);
 const loot=el("div","corpse-loot-grid");
 const coin=el("span","corpse-loot-chip");coin.title=hero.gold+" Gold";coin.append(goldIcon(),document.createTextNode(String(hero.gold)));loot.append(coin);
 const add=(id:string,n:number)=>{if(!n)return;const chip=el("span","corpse-loot-chip");chip.title=id+" ×"+n;chip.append(itemIcon(id),document.createTextNode("×"+n));loot.append(chip);};
 for(const [id,n] of [["bread",hero.inventory.bread],["healing-herb",hero.inventory.healing]] as const)add(id,n);
 for(const [id,n] of Object.entries(hero.inventory.finds??{}))if(n)add(id,n);
 const gear=el("div","corpse-gear");for(const name of [hero.equipment.weapon,hero.equipment.armor])if(name)gear.append(el("small","",name));
 const rel=(state.uniqueRelics??[]).filter(r=>r.heroId===id&&r.status==="carried");
 card.append(el("small","corpse-section-label","POSSESSIONS"),loot,gear,...rel.map(r=>relicChip(r.id)),el("small","corpse-dead-label",state.corpseRecovery?.heroId===id?"Tettel assigned":"Recovery available at the Graveyard"));
 return card;
}
