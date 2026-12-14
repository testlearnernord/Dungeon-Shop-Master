import {echoIcon} from "./echoIcons.ts";
import {heroDisplayNames} from "./game/heroIdentity.ts";
import {renderHeroPortrait} from "./heroCard.ts";
import {goldIcon,itemIcon,uiIcon,setIconButtonLabel} from "./uiIcons.ts";
import {restoreLedgerView} from "./ledgerViewState.ts";
import type {SleepEchoRecap} from "./game/sleepEchoCapture.ts";
import type {WorldFeedTarget} from "./game/worldFeedProjection.ts";
import {restoreSleepEchoRecap} from "./ledgerSleepEchoes.ts";
import {WORLD_TICKS_PER_DAY,WORLD_TICKS_PER_GAME_MINUTE} from "./game/worldClock.ts";
import type { GameState, WorldEvent } from "./game/gameState.ts";
import { ITEMS } from "./game/economy.ts";
import type { SaleReceipt } from "./game/saleView.ts";

/**
 * The merchant's book is a read-only projection of authoritative events.
 * The transition from day N to N+1 happens outside this module, exactly once.
 */
export interface LedgerSummary {
  readonly closingDay: number;
  readonly morningDay: number;
  readonly beforeGold: number;
  readonly afterGold: number;
  readonly overnightChange: number;
  readonly bookedRevenue: number;
  readonly soldUnits: number;
  /** Loaned goods are a receivable, NOT sales revenue or gold in the till. */
  readonly newCreditGold: number;
  readonly outstandingCreditGold: number;
  readonly credits: readonly WorldEvent[];
  readonly repayments: readonly WorldEvent[];
  readonly repaidCreditGold: number;
  /** Physical goods Galvik purchased from returning adventurers. */
  readonly buybacks: readonly WorldEvent[];
  readonly buybackCost: number;
  readonly receipts: readonly SaleReceipt[];
  readonly visited: number;
  readonly arrivals: number;
  readonly departures: number;
}

export function summarizeLedger(before: GameState, after: GameState): LedgerSummary {
  if (after.day !== before.day + 1) throw new RangeError("A ledger requires one settled day transition.");
  const priorIds = new Set(before.events.map(event => event.id));
  const newlyBooked = after.events.filter(event => !priorIds.has(event.id));
  // Receipts belong to their actual committed day, including overnight
  // work. A sale at the first tick of dawn belongs to tomorrow's folio.
  const closingEvents=after.events.filter(e=>e.day===before.day);
  const sales=closingEvents.filter(e=>e.type==="sale");
  const credits=closingEvents.filter(e=>e.type==="shop-credit");
  const repayments=closingEvents.filter(e=>e.type==="debt-repayment");
  const buybacks=closingEvents.filter(e=>e.type==="hero-buyback"||e.type==="discovery-buyback"||e.type==="relic-buyback");
  const outstandingCreditGold=after.shopDebts.reduce(
    (sum,debt)=>sum+debt.outstandingGold,0);
  const names=heroDisplayNames(after.adventurers);
  const receipts = sales.flatMap((event): SaleReceipt[] => {
    if (!event.itemId || !event.adventurerId || event.quantity === undefined ||
        event.revenue === undefined) return [];
    const item = ITEMS.find(i => i.id === event.itemId);
    if (!item) return [];
    return [{
      id:event.id,day:event.day,heroId:event.adventurerId,
      heroName:names.get(event.adventurerId) ?? "Adventurer",
      itemId:item.id,itemName:item.name,
      quantity:event.quantity,revenue:event.revenue,
    }];
  });
  return {
    closingDay:before.day,morningDay:after.day,
    beforeGold:before.shopEconomy.balance,afterGold:after.shopEconomy.balance,
    overnightChange:after.shopEconomy.balance-before.shopEconomy.balance,
    bookedRevenue:receipts.reduce((sum,r)=>sum+r.revenue,0),
    soldUnits:receipts.reduce((sum,r)=>sum+r.quantity,0),
    newCreditGold:credits.reduce((sum,event)=>sum+(event.debtGold??0),0),
    outstandingCreditGold,credits,buybacks,repayments,
    repaidCreditGold:repayments.reduce((sum,e)=>sum+(e.repaidGold??0),0),
    buybackCost:buybacks.reduce((sum,event)=>sum+(event.cost??0),0),receipts,
    visited:before.adventurers.filter(h=>h.status==="at-shop").length,
    arrivals:newlyBooked.filter(e=>e.type==="shop-arrival").length,
    departures:newlyBooked.filter(e=>e.type==="shop-departure").length,
  };
}

/** A tab-scoped read-only accounting marker. Store only scalar boundaries;
 * never serialize a second campaign or reconstruct cash from merchandise. */
export interface LedgerBoundary {
  seed:number;day:number;beforeGold:number;visitorCount:number;
  afterGold:number;outstandingCreditGold:number;beforeEvents:number;afterEvents:number;
}
export function captureLedgerBoundary(before:GameState,after:GameState):LedgerBoundary{
  return {seed:after.seed,day:after.day,beforeGold:before.shopEconomy.balance,
    visitorCount:before.adventurers.filter(h=>h.status==="at-shop").length,
    afterGold:after.shopEconomy.balance,
    outstandingCreditGold:after.shopDebts.reduce((sum,d)=>sum+d.outstandingGold,0),
    beforeEvents:before.events.length,afterEvents:after.events.length};
}
export function restoreLedgerSummary(marker:unknown,current:GameState):LedgerSummary|null{
  if(!marker||typeof marker!=="object")return null;
  const p=marker as Partial<LedgerBoundary>;
  const safe=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
  if(p.seed!==current.seed||p.day!==current.day||current.day<2||
    !safe(p.beforeGold)||!safe(p.afterGold)||!safe(p.visitorCount)||
    !safe(p.outstandingCreditGold)||!safe(p.beforeEvents)||!safe(p.afterEvents)||
    p.beforeEvents>p.afterEvents||p.afterEvents>current.events.length||
    current.events[p.afterEvents-1]?.day!==current.day)return null;
  const prior:GameState={...current,day:current.day-1,
    events:current.events.slice(0,p.beforeEvents),
    shopEconomy:{...current.shopEconomy,balance:p.beforeGold}};
  const dawn:GameState={...current,events:current.events.slice(0,p.afterEvents),
    shopEconomy:{...current.shopEconomy,balance:p.afterGold}};
  return {...summarizeLedger(prior,dawn),visited:p.visitorCount,
    outstandingCreditGold:p.outstandingCreditGold};
}

export interface MerchantLedger {
  open(before: GameState, after: GameState,recap:SleepEchoRecap|null): void;
  close(): void;
  get isOpen(): boolean;
  /** True while a spectator recording is active and the ledger is suspended. */
  get isSuspended(): boolean;
  resumeIfReady(): void;
  /** Restore an unfinished book after reload, without another day tick. */
  resumePending(current:GameState):boolean;
}

const LEDGER_SESSION_KEY="dungeon-shop:pending-merchant-ledger";
const labels=["The Reckoning","Goods & Receipts","While You Were Sleeping"] as const;
const motifs=["✧","◈","✦"] as const;

export function setupMerchantLedger(
  onNextMorning:()=>void,
  canWatch:(target:WorldFeedTarget)=>boolean,
  onWatch:(target:WorldFeedTarget)=>boolean,
  soundEnabled:()=>boolean=()=>false,
  soundVolume:()=>number=()=>0,
):MerchantLedger {
  const dialog=document.createElement("dialog");
  dialog.id="merchant-ledger";
  dialog.setAttribute("aria-labelledby","ledger-heading");
  dialog.innerHTML=`
    <div class="ledger-shell">
      <header class="ledger-top">
        <span class="ledger-brand"><span class="ledger-brand-mark">✦</span> GALVIK'S PRIVATE ACCOUNTS</span>
        <span class="ledger-volume" id="ledger-volume"></span>
        <button type="button" class="ledger-skip" id="ledger-skip"
          aria-pressed="false" title="Turn ledger page animations on or off">Skip animations</button>
      </header>
      <div class="ledger-interior">
        <nav class="ledger-index" aria-label="Ledger chapters">
          <div class="ledger-chapters" id="ledger-chapters"></div>

        </nav>
        <div class="ledger-paper">
          <div class="ledger-paper-inner">
            <div class="ledger-page-overline" id="ledger-overline"></div>
            <h2 id="ledger-heading" tabindex="-1"></h2>

            <div id="ledger-page-content" class="ledger-page-content" role="region" aria-labelledby="ledger-heading"></div>
            <div class="ledger-paper-foot"><span>GALVIK'S LEDGER</span><span id="ledger-folio"></span></div>
          </div>
        </div>
      </div>
      <footer class="ledger-bottom">
        <div class="ledger-navigation">
          <button type="button" id="ledger-previous">Previous</button>
          <span id="ledger-pages" aria-live="polite">01 / 02</span>
          <button type="button" id="ledger-next">Next</button>
        </div>
        <button type="button" id="ledger-begin" class="ledger-begin">Begin Next Day</button>
      </footer>
    </div>`;
  document.body.append(dialog);
  const find=<T extends HTMLElement>(selector:string):T=>{
    const result=dialog.querySelector<T>(selector);
    if(!result)throw Error("Missing merchant ledger control: "+selector);
    return result;
  };
  const content=find<HTMLDivElement>("#ledger-page-content");
  const chapters=find<HTMLDivElement>("#ledger-chapters");
  const heading=find<HTMLElement>("#ledger-heading");
  const overline=find<HTMLElement>("#ledger-overline");
  const folio=find<HTMLElement>("#ledger-folio");
  const pages=find<HTMLElement>("#ledger-pages");
  const next=find<HTMLButtonElement>("#ledger-next");
  const previous=find<HTMLButtonElement>("#ledger-previous");
  const begin=find<HTMLButtonElement>("#ledger-begin");
  const skip=find<HTMLButtonElement>("#ledger-skip");
  let summary:LedgerSummary|null=null;
  let identities:GameState["adventurers"]=[];
  let names:ReadonlyMap<string,string>=new Map();
  let sleepRecap:SleepEchoRecap|null=null;
  let replayFocus:HTMLButtonElement|null=null;
  let page=0;
  let suspended=false;
  let restoreFocus:HTMLElement|null=null;
  let animationSkipped=false;
  let soundContext:AudioContext|null=null;
  /** Snapshot the accounting boundary once; navigating the book must not
   * require rerunning a day or inventing a pre-sleep GameState. */
  let pendingBoundary:LedgerBoundary|null=null;
  function persistPending():void {
    if(!pendingBoundary||!summary)return;
    try{
      sessionStorage.setItem(LEDGER_SESSION_KEY,JSON.stringify({
        ...pendingBoundary,
        page,animationSkipped,sleepRecap,
      }));
    }catch{ /* Session recovery is best effort if browser storage is denied. */ }
  }
  function syncAnimationToggle():void{
    setIconButtonLabel(skip,animationSkipped?"Enable animations":"Skip animations");
    skip.setAttribute("aria-pressed",String(animationSkipped));
    skip.title=animationSkipped?"Restore page animations":"Disable page animations";
  }
  function clearPending():void {
    try{sessionStorage.removeItem(LEDGER_SESSION_KEY);}catch{ /* storage unavailable */ }
  }

  function sound(kind:"page"|"coin"):void {
    if(!soundEnabled())return;
    try{
      soundContext??=new AudioContext();
      if(soundContext.state==="suspended")void soundContext.resume();
      const oscillator=soundContext.createOscillator();
      const gain=soundContext.createGain();
      const start=soundContext.currentTime;
      oscillator.type=kind==="coin"?"sine":"triangle";
      oscillator.frequency.setValueAtTime(kind==="coin"?740:170,start);
      oscillator.frequency.exponentialRampToValueAtTime(kind==="coin"?1080:95,start+0.13);
      gain.gain.setValueAtTime(Math.max(0.001,Math.min(0.045,soundVolume()*0.07)),start);
      gain.gain.exponentialRampToValueAtTime(0.001,start+0.16);
      oscillator.connect(gain).connect(soundContext.destination);
      oscillator.start(start);
      oscillator.stop(start+0.17);
    }catch{ /* SFX are optional where WebAudio is unavailable. */ }
  }
  const node=(tag:string,className="",value=""):HTMLElement=>{
    const e=document.createElement(tag);
    if(className)e.className=className;
    e.textContent=value;
    return e;
  };
  const gold=(value:number):string=>new Intl.NumberFormat("en-US").format(value)+"g";
  function empty(message:string):HTMLElement {
    return node("p","ledger-empty",message);
  }
  function metric(label:string,value:string,sub:string):HTMLElement {
    const tile=node("div","ledger-metric");
    const valueNode=node("strong","ledger-metric-value",value);
    if(/g$/.test(value))valueNode.prepend(goldIcon());
    tile.title=sub;
    tile.append(node("span","ledger-metric-label",label),valueNode);
    return tile;
  }
  function line(label:string,value:string,tag=""):HTMLElement{
    const row=node("div","ledger-line");
    const money=node("strong","ledger-line-value",value);
    if(/g$/.test(value))money.prepend(goldIcon());
    row.append(node("span","ledger-line-label",label),node("span","ledger-line-dots"),
      money);
    if(tag)row.title=tag;
    return row;
  }
  function itemLedgerLine(itemId:string,label:string,value:string,tag=""):HTMLElement{
    const row=line(label,value,tag);
    const caption=row.querySelector<HTMLElement>(".ledger-line-label");
    if(caption){
      caption.classList.add("ledger-item-label");
      caption.prepend(itemIcon(itemId,"ledger-receipt-item-icon"));
    }
    return row;
  }
  function watch(target:WorldFeedTarget,button:HTMLButtonElement):void{
    if(!summary||suspended)return;
    if(!canWatch(target)){
      button.disabled=true;button.textContent="Recording no longer available";return;
    }
    suspended=true;replayFocus=button;
    persistPending();
    dialog.close();
    let opened=false;
    try{opened=onWatch(target);}
    finally{
      if(!opened){
        suspended=false;replayFocus=null;
        dialog.showModal();
        button.disabled=true;button.textContent="Recording could not be opened";
        heading.focus({preventScroll:true});
      }
    }
  }
  function clock(tick:number):string{
    const minutes=Math.floor((tick%WORLD_TICKS_PER_DAY)/WORLD_TICKS_PER_GAME_MINUTE);
    return String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");
  }
  function echoRow(echo:SleepEchoRecap["echoes"][number],compact=false):HTMLElement{
    const entry=echo.entry,target=entry.target;
    const row=node("article","ledger-echo");row.dataset.echoId=entry.id;
    const hero="heroId" in target?identities.find(person=>person.id===target.heroId):undefined;
    row.append(hero?renderHeroPortrait(hero):uiIcon(echoIcon(entry)));
    const copy=node("div","ledger-echo-copy");
    copy.append(node("small","ledger-echo-meta",clock(echo.observedTick)+" · "+entry.category.toUpperCase()),
      node("strong","ledger-echo-title",entry.title));
    if(compact)row.title=entry.detail;
    else copy.append(node("p","ledger-echo-detail",entry.detail));
    row.append(copy);
    if(canWatch(target)){
      const button=document.createElement("button");
      button.type="button";button.className="ledger-echo-watch";
      button.title="Watch recording";button.setAttribute("aria-label","Watch recording");
      button.append(uiIcon("play"));button.addEventListener("click",()=>watch(target,button));
      row.append(button);
    }
    return row;
  }
  function jump(label:string,to:number):HTMLButtonElement{
    const button=document.createElement("button");
    button.type="button";button.className="ledger-jump";
    button.append(label,uiIcon("arrow-right"));button.onclick=()=>changePage(to);
    return button;
  }
  function renderPage():void{
    if(!summary)return;
    pages.textContent=String(page+1).padStart(2,"0")+" / "+String(labels.length).padStart(2,"0");
    previous.disabled=page===0;
    next.disabled=page===labels.length-1;
    heading.textContent=labels[page];
    syncAnimationToggle();
    overline.textContent=`NIGHT ${summary.closingDay}    ◇    DAWN OF DAY ${summary.morningDay}`;
    folio.textContent="FOLIO "+String(page+1).padStart(3,"0");
    chapters.replaceChildren(...labels.map((label,index)=>{
      const button=document.createElement("button");
      button.type="button";
      button.className="ledger-chapter"+(index===page?" active":"");
      button.setAttribute("aria-current",index===page?"page":"false");
      button.textContent=`${motifs[index]}  ${String(index+1).padStart(2,"0")}   ${label}`;
      button.addEventListener("click",()=>changePage(index));
      return button;
    }));
    content.replaceChildren();
    dialog.dataset.chapter=String(page);
    if(page===0){
      const account=node("section","ledger-account");
      const highlights=node("section","ledger-highlights");
      content.append(account,highlights);
      const metrics=node("div","ledger-metrics");
      metrics.append(
        metric("At rest",gold(summary.beforeGold),"Before accelerated world time"),
        metric("Overnight",(summary.overnightChange>=0?"+":"")+gold(summary.overnightChange),"Transactions during rest"),
        metric("At dawn",gold(summary.afterGold),"Before new-day physical services"));
      account.append(metrics);
      account.append(node("h3","ledger-subhead","THE FINAL TALLY"));
      account.append(line("Receipts entered",String(summary.receipts.length)));
      account.append(line("Goods sold",String(summary.soldUnits)+" units"));
      account.append(line("Recorded sales",gold(summary.bookedRevenue),"Includes daytime manual sales"));
      account.append(line("Dungeon goods bought",gold(summary.buybackCost),"Gold paid to returning adventurers"));
      account.append(line("New goods issued on credit",gold(summary.newCreditGold),"No gold received"));
      account.append(line("Principal repaid",gold(summary.repaidCreditGold),"Cash received, not sales"));
      account.append(line("Total outstanding hero debt",gold(summary.outstandingCreditGold),"Unpaid receivables"));
      account.append(line("Visitors at closing",String(summary.visited)));
      account.append(jump("Goods & Receipts",1));
      highlights.append(node("h3","ledger-subhead","Night World Echoes"));
      const echoes=sleepRecap?.echoes??[];
      if(!echoes.length)highlights.append(empty("No echoes recorded."));
      for(const echo of [...echoes].sort((a,b)=>b.entry.priority-a.entry.priority||b.observedTick-a.observedTick).slice(0,4))
        highlights.append(echoRow(echo,true));
      if(echoes.length)highlights.append(jump("All echoes · "+echoes.length,2));
      sound("coin");
    }else if(page===1){
      if(!summary.receipts.length)content.append(empty("No receipts were posted during this closing cycle."));
      else{
        const grouped=new Map<string,{name:string;units:number;revenue:number}>();
        for(const receipt of summary.receipts){
          const entry=grouped.get(receipt.itemId)??{
            name:receipt.itemName,units:0,revenue:0};
          entry.units+=receipt.quantity;entry.revenue+=receipt.revenue;
          grouped.set(receipt.itemId,entry);
        }
        content.append(node("h3","ledger-subhead","SALES BY GOOD"));
        for(const [id,value] of grouped)
          content.append(itemLedgerLine(id,value.name,
            `${value.units} ×   ${gold(value.revenue)}`));
        content.append(node("h3","ledger-subhead","CUSTOMER RECEIPTS"));
        const scroll=node("div","ledger-receipts");
        for(const receipt of summary.receipts)
          scroll.append(itemLedgerLine(receipt.itemId,
            `${receipt.heroName} · ${receipt.itemName} ×${receipt.quantity}`,
            "+"+gold(receipt.revenue)));
        content.append(scroll);
      }
      if(summary.buybacks.length){
        content.append(node("h3","ledger-subhead","ADVENTURER BUYBACK · PAID GOODS"));
        const purchaseRows=node("div","ledger-receipts");
        for(const event of summary.buybacks){
          const item=ITEMS.find(entry=>entry.id===event.itemId);
          const description=names.get(event.adventurerId??"")??"Adventurer";
          purchaseRows.append(item&&event.itemId?itemLedgerLine(
            event.itemId,description+" · "+item.name,
            "-"+gold(event.cost??0),"PURCHASED"):line(
            event.type==="relic-buyback"?description+" · "+(event.relicId??"Relic"):event.type==="discovery-buyback"?description+" · Surveyor\u0027s Plan":description,"-"+gold(event.cost??0),"PURCHASED"));
        }
        content.append(purchaseRows);
      }
      if(summary.repayments.length){
        content.append(node("h3","ledger-subhead","DEBT REPAYMENTS · PRINCIPAL RECEIVED"));
        const rows=node("div","ledger-receipts");
        for(const event of summary.repayments)
          rows.append(line(event.message,"+"+gold(event.repaidGold??0),"REPAID"));
        content.append(rows);
      }
      if(summary.credits.length){
        content.append(node("h3","ledger-subhead","ITEMS LOANED · GALVIK'S DEBT BOOK"));
        const creditRows=node("div","ledger-receipts");
        for(const event of summary.credits){
          const item=ITEMS.find(entry=>entry.id===event.itemId);
          creditRows.append(item&&event.itemId?itemLedgerLine(
            event.itemId,
            (names.get(event.adventurerId??"")??"Adventurer")+" · "+item.name,
            gold(event.debtGold??0),"UNPAID"):line(
            names.get(event.adventurerId??"")??"Adventurer",
            gold(event.debtGold??0),"UNPAID"));
        }
        content.append(creditRows);
      }
    }else if(page===2){
      if(!sleepRecap){
        content.append(empty("No captured sleep report is available for this folio."));
      }else{
        content.append(node("p","ledger-footnote",
          "Rest interval · "+clock(sleepRecap.startTick)+" – dawn · "+
          sleepRecap.echoes.length+" echoes"));
        if(!sleepRecap.echoes.length)content.append(empty("No World Echoes were recorded during this rest."));
        const list=node("div","ledger-echoes");
        for(const echo of sleepRecap.echoes)list.append(echoRow(echo));
        content.append(list);
      }
    }
    if(animationSkipped){
      content.classList.add("ledger-no-animation");
      content.classList.remove("ledger-page-enter");
    }else{
      content.classList.remove("ledger-no-animation","ledger-page-enter");
      void content.offsetWidth; // restart the parchment reveal on each new page
      content.classList.add("ledger-page-enter");
    }
  }
  function changePage(to:number):void{
    if(!summary||to<0||to>=labels.length||page===to)return;
    page=to;
    renderPage();
    // A long register can scroll the whole modal; the next folio should
    // open at its heading, not halfway down the previous one.
    dialog.scrollTop=0;
    persistPending();
    sound("page");
    heading.focus({preventScroll:true});
  }
  next.addEventListener("click",()=>changePage(page+1));
  previous.addEventListener("click",()=>changePage(page-1));
  skip.addEventListener("click",()=>{
    animationSkipped=!animationSkipped;
    syncAnimationToggle();
    // Do not destroy and recreate the current page: scroll position,
    // selected text, and replay buttons should all remain in place.
    content.classList.toggle("ledger-no-animation",animationSkipped);
    if(animationSkipped)content.classList.remove("ledger-page-enter");
    persistPending();
  });
  begin.addEventListener("click",()=>{
    if(!summary||suspended)return;
    dialog.close();
    summary=null;
    sleepRecap=null;replayFocus=null;
    pendingBoundary=null;
    clearPending();
    onNextMorning();
    restoreFocus?.focus({preventScroll:true});
    restoreFocus=null;
  });
  dialog.addEventListener("cancel",event=>event.preventDefault());
  dialog.addEventListener("keydown",event=>{
    if(event.code==="Escape"){event.preventDefault();return;}
    if(event.code==="ArrowRight"){event.preventDefault();changePage(page+1);}
    if(event.code==="ArrowLeft"){event.preventDefault();changePage(page-1);}
    if(event.code==="Home"){event.preventDefault();changePage(0);}
    if(event.code==="End"){event.preventDefault();changePage(labels.length-1);}
  });
  return {
    open(before,after,recap){
      dialog.scrollTop=0;
      identities=after.adventurers;names=heroDisplayNames(identities);
      summary=summarizeLedger(before,after);
      sleepRecap=restoreSleepEchoRecap(recap,after.day);
      replayFocus=null;
      pendingBoundary=captureLedgerBoundary(before,after);
      page=0;
      suspended=false;
      restoreFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
      find<HTMLElement>("#ledger-volume").textContent=`DAY ${summary.closingDay} · ACCOUNTS CLOSED`;
      persistPending();
      renderPage();
      if(!dialog.open)dialog.showModal();
      heading.focus({preventScroll:true});
    },
    close(){
      suspended=false;summary=null;
      sleepRecap=null;replayFocus=null;
      pendingBoundary=null;
      clearPending();
      if(dialog.open)dialog.close();
    },
    get isOpen(){return dialog.open;},
    get isSuspended(){return suspended;},
    resumeIfReady(){
      if(!suspended||!summary)return;
      suspended=false;
      if(!dialog.open)dialog.showModal();
      (replayFocus??heading).focus({preventScroll:true});
      replayFocus=null;
    },
    resumePending(current){
      let data:unknown;
      try{
        const raw=sessionStorage.getItem(LEDGER_SESSION_KEY);
        if(!raw)return false;
        data=JSON.parse(raw);
      }catch{return false;}
      if(!data||typeof data!=="object")return false;
      const pending=data as LedgerBoundary&{page?:unknown;animationSkipped?:unknown;sleepRecap?:unknown};
      const rebuilt=restoreLedgerSummary(pending,current);
      if(!rebuilt){clearPending();return false;}
      identities=current.adventurers;names=heroDisplayNames(identities);
      summary=rebuilt;
      sleepRecap=restoreSleepEchoRecap(pending.sleepRecap,current.day);
      replayFocus=null;
      pendingBoundary={seed:pending.seed,day:pending.day,beforeGold:pending.beforeGold,
        afterGold:pending.afterGold,visitorCount:pending.visitorCount,
        outstandingCreditGold:pending.outstandingCreditGold,
        beforeEvents:pending.beforeEvents,afterEvents:pending.afterEvents};
      const view=restoreLedgerView(pending.page,pending.animationSkipped,labels.length);
      page=view.page;
      animationSkipped=view.animationSkipped;
      suspended=false;
      restoreFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
      find<HTMLElement>("#ledger-volume").textContent=`DAY ${summary.closingDay} · ACCOUNTS CLOSED`;
      persistPending();
      renderPage();
      if(!dialog.open)dialog.showModal();
      heading.focus({preventScroll:true});
      return true;
    },
  };
}
