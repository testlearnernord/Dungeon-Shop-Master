import {renderHeroPortrait} from "./heroCard.ts";
import type { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import type { GameStore } from "./game/gameStore.ts";
import { ITEMS } from "./game/economy.ts";
import {itemIcon,uiIcon,goldIcon} from "./uiIcons.ts";
import { heroDisplayNames } from "./game/heroIdentity.ts";

/** The bedroom account book is the only merchant-facing credit register.
 * It reads, but never changes, the authoritative debt and credit events.
 * Transactions remain tied to hero IDs and persist on dead heroes.
 */
export function setupDebtBookHud(
  canvas:HTMLCanvasElement,camera:UniversalCamera,store:GameStore,
):{open:()=>void;close:()=>void;readonly isOpen:boolean}{
  const dialog=document.createElement("dialog");
  dialog.id="debt-book-dialog";
  dialog.setAttribute("aria-labelledby","debt-book-title");
  dialog.innerHTML=`<div class="debt-book-pages">
    <header class="debt-book-heading">
      <div><small>GALVIK'S PRIVATE ACCOUNTS</small>
        <h2 id="debt-book-title">Book of Debts</h2>
        <p>Every favor has a price.</p>
      </div>
      <button type="button" id="debt-book-close" aria-label="Close the book">Close</button>
    </header>
    <div class="debt-book-totals" id="debt-book-totals"></div>
    <div class="debt-book-tools"><label for="debt-book-filter">Accounts</label>
      <select id="debt-book-filter">
        <option value="all">All outstanding</option>
        <option value="settled">Settled accounts</option>
        <option value="living">Living debtors</option>
        <option value="dead">Fallen debtors</option>
      </select></div>
    <div id="debt-book-entries" class="debt-book-entries"></div>
    <p class="debt-book-footnote">Debtors can repay after checkout.</p>
  </div>`;
  document.body.append(dialog);
  const totals=dialog.querySelector<HTMLElement>("#debt-book-totals")!;
  const entries=dialog.querySelector<HTMLElement>("#debt-book-entries")!;
  const filter=dialog.querySelector<HTMLSelectElement>("#debt-book-filter")!;
  const close=():void=>{if(dialog.open)dialog.close();};
  const money=(value:number)=>new Intl.NumberFormat("en-US").format(value)+"g";
  let previous="";
  const render=():void=>{
    if(!dialog.open)return;
    const state=store.state;
    const key=JSON.stringify([filter.value,state.shopDebts,state.events.length,
      state.adventurers.map(h=>[h.id,h.name,h.status==="dead"])]);
    if(previous===key)return;
    previous=key;
    const expanded=new Set([...entries.querySelectorAll<HTMLDetailsElement>("details[open]")].map(el=>el.dataset.heroId));
    const focused=document.activeElement?.closest("details")?.dataset.heroId;
    const heroes=new Map(state.adventurers.map(hero=>[hero.id,hero]));
    const displayNames=heroDisplayNames(state.adventurers);
    const total=state.shopDebts.reduce((sum,debt)=>sum+debt.outstandingGold,0);
    const dead=state.shopDebts.filter(debt=>heroes.get(debt.heroId)?.status==="dead");
    const badDebt=dead.reduce((sum,debt)=>sum+debt.outstandingGold,0);
    const summary=(name:string,value:string,caption:string)=>{
      const block=document.createElement("div");
      const label=document.createElement("span");label.textContent=name;
      const amount=document.createElement("strong");amount.textContent=value;if(value.endsWith("g"))amount.prepend(goldIcon());
      block.title=caption;
      block.append(label,amount);return block;
    };
    const accountHistory=state.events.filter(e=>e.type==="shop-credit"||e.type==="debt-repayment");
    const recovered=accountHistory.reduce((sum,e)=>sum+(e.repaidGold??0),0);
    totals.replaceChildren(
      summary("Outstanding",money(total),"Recorded obligations, not gold"),
      summary("Debtors",String(state.shopDebts.length),"Unique heroes"),
      summary("Fallen",money(badDebt),dead.length+" uncollectable for now"),
      summary("Repaid",money(recovered),"Principal actually received"),
    );
    const accounts=[...new Set([...state.shopDebts.map(d=>d.heroId),...accountHistory.map(e=>e.adventurerId!)])].map(heroId=>
      ({heroId,outstandingGold:state.shopDebts.find(d=>d.heroId===heroId)?.outstandingGold??0}));
    const filtered=accounts
      .filter(debt=>filter.value==="settled"?debt.outstandingGold===0:
        debt.outstandingGold>0&&(filter.value==="all"||
        (filter.value==="dead")===(heroes.get(debt.heroId)?.status==="dead")))
      .slice().sort((a,b)=>b.outstandingGold-a.outstandingGold||a.heroId.localeCompare(b.heroId));
    entries.replaceChildren();
    if(!filtered.length){
      const blank=document.createElement("p");
      blank.className="debt-book-empty";
      blank.textContent=accounts.length===0
        ?"No debts entered. Galvik is either rich or insufficiently gullible."
        :"No accounts match this page.";
      entries.append(blank);return;
    }
    for(const debt of filtered){
      const hero=heroes.get(debt.heroId);
      const section=document.createElement("details");
      section.className="debt-book-account";section.dataset.heroId=debt.heroId;
      section.open=expanded.has(debt.heroId);
      const heading=document.createElement("summary");
      const identity=document.createElement("span");
      const display=document.createElement("strong");
      display.textContent=displayNames.get(debt.heroId)??hero?.name??"Unknown adventurer";
      const condition=document.createElement("small");
      const isDead=hero?.status==="dead";
      condition.textContent=debt.outstandingGold===0?"SETTLED":
        isDead?"FALLEN · DEBT UNPAID":"ACTIVE · DEBT UNPAID";
      condition.className=isDead&&debt.outstandingGold>0?"debt-book-dead":"";
      identity.append(display,condition);
      const balance=document.createElement("b");balance.textContent=money(debt.outstandingGold);balance.prepend(goldIcon());
      if(hero)heading.append(renderHeroPortrait(hero));
      if(isDead)display.prepend(uiIcon("skull"));
      heading.append(identity,balance);
      section.append(heading);
      const history=document.createElement("ol");
      const creditEvents=accountHistory.filter(event=>event.adventurerId===debt.heroId);
      for(const event of creditEvents){
        const item=ITEMS.find(product=>product.id===event.itemId);
        const line=document.createElement("li");
        const detail=document.createElement("span");
        const repayment=event.type==="debt-repayment";
        detail.textContent="Day "+event.day+" · "+(repayment?"Principal repaid":
          (item?.name??event.itemId??"Supplies")+" ×"+(event.quantity??1));
        const cost=document.createElement("strong");cost.textContent=(repayment?"−":"+")+
          money(repayment?event.repaidGold??0:event.debtGold??0);cost.prepend(goldIcon());
        line.append(item?itemIcon(item.id,"ui-item-icon"):uiIcon("receipt"),detail,cost);
        history.append(line);
      }
      if(!creditEvents.length){
        const note=document.createElement("li");note.textContent="Balance carried from an earlier record.";
        history.append(note);
      }
      section.append(history);entries.append(section);
      if(debt.heroId===focused)heading.focus({preventScroll:true});
    }
  };
  const open=():void=>{
    if(dialog.open||document.querySelector("dialog[open]"))return;
    if(document.pointerLockElement===canvas)document.exitPointerLock();
    camera.detachControl();
    previous="";dialog.showModal();render();
  };
  filter.addEventListener("change",render);
  dialog.querySelector<HTMLButtonElement>("#debt-book-close")!.addEventListener("click",close);
  dialog.addEventListener("close",()=>{camera.attachControl(canvas,true);canvas.focus();});
  store.subscribe(render);
  return {open,close,get isOpen(){return dialog.open;}};
}
