import {buybackBudget,buybackReserve,DEFAULT_BUYBACK_RESERVE,MATERIAL_ITEMS} from "./game/economy.ts";
import {salvageLimit,salvagePrice} from "./game/dungeonBuyback.ts";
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
/** Manage automatic spending alongside its real receipts. Intake stays physical. */
export function setupHeroBuybackHud(store:GameStore){
  const trigger=document.querySelector<HTMLButtonElement>("#open-buyback-log")!;
  const modal=document.querySelector<HTMLElement>("#hero-buyback-hud")!;
  const budget=document.createElement("div");budget.className="hero-buyback-budget";
  const receipts=document.createElement("div");receipts.className="buyback-receipts";
  const relics=document.createElement("details");const relicTitle=document.createElement("summary");relicTitle.textContent="Relic collection";const relicContent=document.createElement("div");relics.append(relicTitle,relicContent);
  const settings=document.createElement("form");
  settings.className="buyback-settings";
  const label=document.createElement("label");
  const input=document.createElement("input");
  input.type="number";input.min="0";input.step="1";input.required=true;
  input.max=String(Number.MAX_SAFE_INTEGER);input.id="buyback-reserve";
  label.append("Keep in till ",input," g");
  const apply=document.createElement("button");
  apply.type="submit";apply.textContent="Set reserve";
  const available=document.createElement("strong");
  available.setAttribute("role","status");
  const note=document.createElement("small");
  settings.append(label,apply,available,note);
  settings.onsubmit=event=>{
    event.preventDefault();
    store.setBuybackReserve(input.valueAsNumber);
  };
  const salvage=document.createElement("section");
  salvage.className="buyback-salvage";
  const explanation=document.createElement("small");
  explanation.textContent="Low on cash? Sell stored materials to the supplier at half price until you reach "+
    DEFAULT_BUYBACK_RESERVE+"g. No XP. These materials leave the forge stock.";
  salvage.append(explanation);
  const offers=MATERIAL_ITEMS.map(item=>{
    const button=document.createElement("button");
    button.type="button";button.dataset.salvage=item.id;
    const caption=document.createElement("span");
    button.append(itemIcon(item.id),caption);
    salvage.append(button);
    let quantity=0;
    button.onclick=event=>{
      if(event.detail<=1)store.sellStoredMaterial(item.id,quantity);
    };
    return ()=>{
      quantity=salvageLimit(store.state.shopEconomy,item.id);
      button.hidden=!quantity;
      caption.textContent="Sell "+quantity+" "+item.name+" · +"+quantity*salvagePrice(item.id)+"g";
      return quantity;
    };
  });
  modal.append(settings,budget,salvage,relics,receipts);
  let previousEconomy:typeof store.state.shopEconomy|undefined;
  let previousEvents:typeof store.state.events|null=null;
  let previousOpen:boolean|undefined;
  const render=(force=false)=>{
    const s=store.state,r=s.shopEconomy.materialStorage;
    const economy=s.shopEconomy;
    if(!force&&previousEvents===s.events&&previousOpen===s.buybackChestOpen&&previousEconomy===economy)return;
    const resetInput=force||previousEconomy?.buybackReserve!==economy.buybackReserve;
    previousEconomy=economy;
    previousOpen=s.buybackChestOpen;
    if(force||previousEvents!==s.events){
      previousEvents=s.events;trigger.dataset.receipts=String(s.events.filter(e=>(e.type==="hero-buyback"||e.type==="discovery-buyback"||e.type==="relic-buyback")).length);
    }
    if(modal.hidden||!modal.closest("dialog[open]"))return;
    if(resetInput)input.value=String(buybackReserve(economy));
    const remaining=s.buybackChestOpen?buybackBudget(economy):0;
    available.textContent=remaining+"g available for automatic purchases";
    note.textContent="Materials and relics share the budget. Manual orders can use the reserve."+
      (buybackReserve(economy)<DEFAULT_BUYBACK_RESERVE?" Warning · Five Waybread cost "+DEFAULT_BUYBACK_RESERVE+"g.":"");
    salvage.hidden=!offers.map(update=>update()).some(Boolean);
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
