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
export function setupHeroBuybackHud(store:GameStore):void{
  const trigger=document.querySelector<HTMLButtonElement>("#open-buyback-log")!;
  trigger.textContent="Buyback log";
  const modal=document.createElement("dialog");modal.id="hero-buyback-hud";
  modal.setAttribute("aria-label","Recovered goods receipts");
  const header=document.createElement("header"),title=document.createElement("div"),h=document.createElement("h2"),note=document.createElement("p"),close=document.createElement("button");
  h.textContent="Recovered Goods";note.textContent="Adventurers sell workshop materials and unique recovered discoveries at the physical chest before shopping. Used equipment requires your explicit acceptance.";
  title.append(h,note);close.textContent="Close";close.onclick=()=>modal.close();header.append(title,close);
  const budget=document.createElement("div");budget.className="hero-buyback-budget";
  const receipts=document.createElement("div");receipts.className="buyback-receipts";
  const relics=document.createElement("details");const relicTitle=document.createElement("summary");relicTitle.textContent="Relic collection";const relicContent=document.createElement("div");relics.append(relicTitle,relicContent);
  modal.append(header,budget,relics,receipts);document.body.append(modal);
  let previousEvents:typeof store.state.events|null=null;
  const render=(force=false)=>{
    const s=store.state,r=s.shopEconomy.materialStorage;
    if(force||previousEvents!==s.events){
      previousEvents=s.events;trigger.dataset.receipts=String(s.events.filter(e=>(e.type==="hero-buyback"||e.type==="discovery-buyback"||e.type==="relic-buyback")).length);
    }
    if(!modal.open)return;
    budget.textContent=(s.buybackChestOpen?"Open":"Closed")+" · Galvik: "+s.shopEconomy.balance+"g · Workshop reserve: Iron Ore "+r["iron-ore"]+" · Coal "+r.coal+" · Ghoul Leather "+r["ghoul-leather"]+" · "+UNIQUE_RELICS.map(d=>d.name+": "+(ownsRelic(s,d.id)?"Owned":"Not recovered")).join(" · ");
    relicContent.replaceChildren(renderRelicLedger(s));
    receipts.replaceChildren();
    for(const e of s.events.filter(e=>(e.type==="hero-buyback"||e.type==="discovery-buyback"||e.type==="relic-buyback")).slice(-30).reverse()){
      const row=document.createElement("article");row.className="buyback-receipt";
      const chips=document.createElement("div");chips.className="buyback-token-row";
      chips.append(...buybackRewardTokens([e]).map(tokenChip));
      const detail=document.createElement("small");detail.textContent=e.message;
      row.append(chips,detail);receipts.append(row);
    }
    if(!receipts.children.length){const empty=document.createElement("p");empty.className="hero-buyback-empty";empty.textContent="No purchases recorded yet.";receipts.append(empty);}
  };
  trigger.onclick=()=>{if(modal.open)return;if(document.pointerLockElement)void document.exitPointerLock();modal.showModal();render(true);close.focus();};
  store.subscribe(()=>render());render(true);
}
