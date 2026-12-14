import {renderHeroPortrait} from "./heroCard.ts";
import {heroDisplayNames} from "./game/heroIdentity.ts";
import {UNIQUE_RELICS,ownsRelic} from "./game/uniqueRelics.ts";
import {renderRelicLedger} from "./relicLedger.ts";
import type {GameStore} from "./game/gameStore.ts";
import {itemIcon,goldIcon,uiIcon} from "./uiIcons.ts";
import {buybackRewardTokens,rewardTokenLabel,rewardAmount,type RewardToken} from "./game/rewardTokens.ts";
function tokenChip(token:RewardToken):HTMLElement{
  const chip=document.createElement("span");chip.className="buyback-token";
  chip.title=rewardTokenLabel(token);chip.setAttribute("aria-label",chip.title);
  chip.append(token.kind==="item"?itemIcon(token.itemId):token.kind==="gold"?goldIcon():uiIcon("book"),
    document.createTextNode(rewardAmount(token.amount)));
  return chip;
}
/** Read-only receipts; the physical chest is the only player-facing intake. */
export function setupHeroBuybackHud(store:GameStore){
  const trigger=document.querySelector<HTMLButtonElement>("#open-buyback-log")!;
  const modal=document.querySelector<HTMLElement>("#hero-buyback-hud")!;
  const budget=document.createElement("div");budget.className="hero-buyback-budget";
  const receipts=document.createElement("div");receipts.className="buyback-receipts";
  const relics=document.createElement("details");const relicTitle=document.createElement("summary");relicTitle.textContent="Relic collection";const relicContent=document.createElement("div");relics.append(relicTitle,relicContent);
  modal.append(budget,relics,receipts);
  let previousEvents:typeof store.state.events|null=null;
  let previousOpen:boolean|undefined;
  const render=(force=false)=>{
    const s=store.state,r=s.shopEconomy.materialStorage;
    if(!force&&previousEvents===s.events&&previousOpen===s.buybackChestOpen)return;
    previousOpen=s.buybackChestOpen;
    if(force||previousEvents!==s.events){
      previousEvents=s.events;trigger.dataset.receipts=String(s.events.filter(e=>(e.type==="hero-buyback"||e.type==="discovery-buyback"||e.type==="relic-buyback")).length);
    }
    if(modal.hidden||!modal.closest("dialog[open]"))return;
    budget.textContent=(s.buybackChestOpen?"Open":"Closed")+" · Iron Ore "+r["iron-ore"]+" · Coal "+r.coal+" · Ghoul Leather "+r["ghoul-leather"];
    budget.prepend(uiIcon("treasure"));
    relicTitle.textContent="Relics "+UNIQUE_RELICS.filter(d=>ownsRelic(s,d.id)).length+"/"+UNIQUE_RELICS.length;
    const names=heroDisplayNames(s.adventurers);
    relicContent.replaceChildren(renderRelicLedger(s));
    receipts.replaceChildren();
    for(const e of s.events.filter(e=>(e.type==="hero-buyback"||e.type==="discovery-buyback"||e.type==="relic-buyback")).slice(-30).reverse()){
      const row=document.createElement("article");row.className="buyback-receipt";
      const chips=document.createElement("div");chips.className="buyback-token-row";
      chips.append(...buybackRewardTokens([e]).map(tokenChip));
      const detail=document.createElement("small");const hero=s.adventurers.find(h=>h.id===e.adventurerId);
      detail.textContent=hero?names.get(hero.id)??hero.name:"Adventurer";
      row.title=e.message;
      if(hero)row.append(renderHeroPortrait(hero));
      row.append(detail,chips);receipts.append(row);
    }
    if(!receipts.children.length){const empty=document.createElement("p");empty.className="hero-buyback-empty";empty.textContent="No purchases recorded yet.";receipts.append(empty);}
  };
  store.subscribe(()=>render());render(true);
  return ()=>render(true);
}
