import {mountCommissionHud} from "./commissionHud.ts";
import {galvikSprite} from "./galvikPowerSprites.ts";
import {uiIcon,setIconButtonLabel} from "./uiIcons.ts";
import {ITEMS,isWholesaleGood,type ItemId} from "./game/economy.ts";
import {firstDayHint,prioritizeShopService} from "./game/shopServiceFocus.ts";
import type {GameStore} from "./game/gameStore.ts";
import type {NpcVisualSystem} from "./game/npcVisualSystem.ts";
import type {Scene} from "@babylonjs/core/scene";
/** A compact default HUD. Live day and gold remain visible outside the
 * disclosure. Save failures are NEVER concealed behind its closed state. */
export function setupShopStatusToggle():void {
  const button=document.querySelector<HTMLButtonElement>("#toggle-shop-status");
  const content=document.querySelector<HTMLElement>("#shop-status-content");
  const save=document.querySelector<HTMLElement>("#save-status");
  const panel=document.querySelector<HTMLElement>(".day-panel");
  if(!button||!content||!save||!panel)return;
  const refresh=()=>{
    const message=save.textContent??"";
    const error=/\b(error|failed|invalid|corrupt|unavailable)\b/i.test(message);
    save.dataset.error=String(error);
    panel.classList.toggle("has-save-error",error);
  };
  new MutationObserver(refresh).observe(save,{childList:true,characterData:true,subtree:true});
  refresh();
  const show=(open:boolean)=>{
    button.setAttribute("aria-expanded",String(open));
    content.hidden=!open;
    if(open){
      const management=content.querySelector<HTMLDetailsElement>(".shop-management-details");
      if(management)management.open=true;
    }
    setIconButtonLabel(button,open?"Hide shop details":"Show shop details");
  };
  document.querySelector(".shop-title")!.prepend(galvikSprite("eye"));
  document.querySelector("#hud .controls summary")!.prepend(galvikSprite("controls"));
  document.querySelector("#service-ready-checkout")!.prepend(uiIcon("receipt"));
  const audio=document.querySelector<HTMLButtonElement>("#shop-audio")!;
  const mixer=document.querySelector("#music-panel")!;
  const controls=document.querySelector<HTMLDetailsElement>("#hud .controls")!;
  const people=document.querySelector<HTMLButtonElement>("#toggle-adventurer-details")!;
  const toggleAudio=(open:boolean)=>{
    document.body.classList.toggle("shop-audio-open",open);
    audio.setAttribute("aria-expanded",String(open));
  };
  audio.addEventListener("click",()=>toggleAudio(audio.getAttribute("aria-expanded")!=="true"));
  const progression=document.querySelector<HTMLButtonElement>("#galvik-progress-toggle")!;
  const milestones=document.querySelector<HTMLElement>("#galvik-progress-details")!;
  const showProgress=(open:boolean)=>{
    progression.setAttribute("aria-expanded",String(open));milestones.hidden=!open;
    if(open)show(false);
  };
  progression.addEventListener("click",()=>showProgress(!!milestones.hidden));
  const dismiss=(target:EventTarget|null)=>{
    const inside=(el:Element)=>target instanceof Node&&el.contains(target);
    if(!inside(mixer)&&!inside(audio))toggleAudio(false);
    if(!inside(button)&&!inside(content)&&!content.hidden)show(false);
    if(!inside(progression)&&!inside(milestones))showProgress(false);
    if(!inside(controls))controls.open=false;
    if(!inside(people)&&!inside(document.querySelector("#adventurer-details")!)&&
       people.getAttribute("aria-expanded")==="true")people.click();
  };
  document.addEventListener("pointerdown",e=>dismiss(e.target));
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&!document.querySelector("dialog[open]"))dismiss(null);
  });
  document.addEventListener("pointerlockchange",()=>{if(document.pointerLockElement)dismiss(null);});
  show(false);
  button.addEventListener("click",()=>show(button.getAttribute("aria-expanded")!=="true"));
}
/** World interaction prompts have a short lifetime. The full message remains
 * in the DOM for assistive tech and existing action status assertions. */
export function setupTransientStatus(status:HTMLElement):void{
  let timeout:number|undefined;
  const schedule=()=>{
    window.clearTimeout(timeout);
    status.classList.remove("is-stale");
    const message=status.textContent??"";
    const sticky=/error|invalid save|failed/i.test(message);
    timeout=window.setTimeout(()=>status.classList.add("is-stale"),
      sticky?11000:3500);
  };
  new MutationObserver(schedule).observe(status,{
    childList:true,characterData:true,subtree:true,
  });
  schedule();
}

/** Small, live service cue in the EXISTING compact HUD. Request bubbles
 * remain on NPCs. This is just a glanceable summary and a shortcut into the
 * existing hotbar, never a second customer or stocking system.
 */
export function setupShopServiceBrief(
  scene:Scene,store:GameStore,visitors:NpcVisualSystem,
  isShopActive:()=>boolean,selectRequested:(itemId:ItemId)=>void,
  ring:()=>void,
):void{
  const panel=document.querySelector<HTMLElement>("#shop-service-brief");
  const register=document.querySelector<HTMLElement>("#service-ready-checkout");
  const restock=document.querySelector<HTMLButtonElement>("#service-restock");
  const credit=document.querySelector<HTMLElement>("#service-credit");
  const label=document.querySelector<HTMLElement>("#service-restock-label");
  const icon=document.querySelector<SVGUseElement>("#service-restock-icon");
  if(!panel||!register||!restock||!credit||!label||!icon)return;
  const commissions=mountCommissionHud(panel,store,ring,selectRequested);
  const guide=document.createElement("div"),step=document.createElement("span");
  guide.className="first-day-hint";guide.hidden=true;
  const skip=document.createElement("button");
  skip.type="button";skip.textContent="Skip";skip.setAttribute("aria-label","Skip first-day tips");
  skip.onclick=()=>{store.dismissFirstDayHints();guide.hidden=true;};
  const copy=document.createElement("div"),title=document.createElement("strong");
  copy.append(title,step);
  guide.append(galvikSprite("eye"),copy,skip);panel.append(guide);
  let urgentItem:ItemId|null=null;
  let lastText="";
  const update=()=>{
    const active=isShopActive()&&!document.querySelector("dialog[open]")&&
      !document.body.classList.contains("blueprint-active");
    if(!active){
      urgentItem=null;
      panel.hidden=true;
      return;
    }
    const readyHero=visitors.readyCheckoutHeroId();
    const orders=commissions(readyHero);
    const summary=prioritizeShopService(visitors.activeServiceRequests().filter(r=>
      !orders.some(o=>o.heroId===r.heroId&&o.output===r.itemId)));
    const ready=readyHero!==null;
    urgentItem=summary.restock?.itemId??orders.find(o=>!o.dueDay&&o.action==="release"&&!o.awaitingPickup)?.output??null;
    register.hidden=!ready;
    credit.hidden=summary.creditCount===0;
    restock.hidden=!summary.restock;
    if(summary.creditCount)
      credit.textContent="Credit · "+summary.creditCount;
    if(summary.restock){
      const wanted=ITEMS.find(item=>item.id===summary.restock!.itemId)!;
      const count=store.state.shopEconomy.bag[wanted.id];
      const seconds=Math.ceil(summary.restock.secondsRemaining);
      const text=wanted.name+
        " · "+seconds+"s";
      if(text!==lastText){
        label.textContent=text;
        lastText=text;
      }
      restock.dataset.itemId=wanted.id;
      restock.dataset.urgent=String(seconds<=15);
      restock.title=count>0
        ?"F (when not aiming at a hero) or click: select "+wanted.name+" or open inventory to assign it"
        :"No "+wanted.name+" in bag. "+(isWholesaleGood(wanted.id)?"B opens wholesale.":"Craft it in the cellar forge.");
      icon.setAttribute("href",import.meta.env.BASE_URL+
        "assets/ui-item-icons.svg#"+wanted.id);
    }
    const hint=firstDayHint(store.state,ready,summary.restock?.itemId??null);
    if(hint&&step.textContent!==hint){
      title.textContent=store.state.shopEconomy.dailySales.units?"Replenish supplies":"Day I · First sale";
      const words=hint.split(/\b(Tab|1–6|[NBEFGJ])\b/g);
      step.replaceChildren(...words.map((word,i)=>{
        if(i%2===0)return word;
        const key=document.createElement("kbd");key.textContent=word;return key;
      }));
    }
    guide.hidden=!hint;
    panel.hidden=!hint&&!orders.length&&!ready&&!summary.restock&&!summary.creditCount;
  };
  restock.addEventListener("click",()=>{
    if(urgentItem&&isShopActive()&&
       !document.querySelector("dialog[open]"))
      selectRequested(urgentItem);
  });
  window.addEventListener("keydown",event=>{
    if(event.code!=="KeyF"||event.repeat||event.defaultPrevented||
      event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||
      !urgentItem||!isShopActive()||document.querySelector("dialog[open]")||
      document.body.classList.contains("blueprint-active")||
      (event.target instanceof HTMLElement&&(
        event.target.isContentEditable||
        ["INPUT","TEXTAREA","SELECT"].includes(event.target.tagName))))return;
    event.preventDefault();
    selectRequested(urgentItem);
  });
  // Query the live NPC visuals four times per second, never every render
  // frame. No pathfinding, store mutation or repeated DOM tree replacement.
  let nextUpdate=0;
  scene.onBeforeRenderObservable.add(()=>{
    const now=performance.now();
    if(now<nextUpdate)return;
    nextUpdate=now+250;
    update();
  });
  update();
}
