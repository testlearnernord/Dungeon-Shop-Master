import type {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import type {GameStore} from "./game/gameStore.ts";
import {liveRosterCards,rosterActivityLabel} from "./game/heroCardView.ts";
import {renderHeroCard} from "./heroCard.ts";
import type {WorldHeroCards} from "./worldHeroCards.ts";

/** World Wide Hero Cards replace the former handwritten roster data
 * rows. Existing Board filters, actions and keyboard
 * navigation are retained. The World Feed opens the same expanded card. */
export function setupRosterBoardHud(
  canvas:HTMLCanvasElement,camera:UniversalCamera,store:GameStore,
  watchLive:(heroId:string)=>boolean,heroCards?:WorldHeroCards,
):(heroId?:string)=>void {
  const dialog=document.querySelector<HTMLDialogElement>("#roster-dialog")!;
  const list=document.querySelector<HTMLElement>("#roster-detail-list")!;
  const totals=document.querySelector<HTMLElement>("#roster-totals")!;
  const filter=document.querySelector<HTMLSelectElement>("#roster-filter")!;
  const close=document.querySelector<HTMLButtonElement>("#close-roster")!;
  const openButton=document.querySelector<HTMLButtonElement>("#open-roster")!;
  // The detail pane belongs to its native disclosure. Keep it alongside
  // the visible rows even when the last hero is far below the fold.
  const alignProfile=()=>{
    const profile=list.querySelector<HTMLElement>("details[open] .roster-card-extended");
    if(!profile)return;
    const offset=dialog.getBoundingClientRect().top+16-list.getBoundingClientRect().top;
    const room=list.clientHeight-profile.offsetHeight;
    list.style.setProperty("--profile-inset",Math.max(0,Math.min(offset,room))+"px");
  };
  list.addEventListener("toggle",alignProfile,true);
  dialog.addEventListener("scroll",alignProfile,{passive:true});
  new ResizeObserver(alignProfile).observe(list);
  let filterValue:"active"|"fallen"="active";
  const cardSignatures=new WeakMap<HTMLDetailsElement,string>();
  function render():void {
    const state=store.state;
    const fallen=state.adventurers.filter(h=>h.status==="dead").length;
    totals.textContent=(state.adventurers.length-fallen)+" active · "+fallen+
      " fallen · Day "+state.day;
    const previous=new Map([...list.querySelectorAll<HTMLDetailsElement>(
      "details[data-hero-id]")].map(n=>[n.dataset.heroId,n]));
    const scrollTop=dialog.scrollTop;
    const all=new Map(state.adventurers.map(hero=>[hero.id,hero]));
    const heroes=liveRosterCards(state,filterValue,true);
    const cards=heroes.map(view=>{
      const hero=view;
      const current=all.get(hero.id);
      if(!current||!view)throw new Error("Roster projection lost a saved hero");
      const existing=previous.get(hero.id);
      const signature=JSON.stringify(view);
      if(existing&&cardSignatures.get(existing)===signature)return existing;
      const card=existing??document.createElement("details");
      card.name="shop-hero";card.className="roster-card";card.dataset.heroId=hero.id;
      card.dataset.status=view.status;
      cardSignatures.set(card,signature);
      const summary=document.createElement("summary");
      summary.append(renderHeroCard(view,"mini"));
      // The summary ALREADY renders our Mini card. A second floating
      // copy on hover was redundant (and obscured by the native dialog).
      const extended=document.createElement("div");
      extended.className="roster-card-extended";
      extended.append(renderHeroCard(view,"expanded"));
      const report=document.createElement("p");
      report.className="roster-known-report";
      report.textContent="LIVE · "+rosterActivityLabel(view)+(view.floor===null?"":" · Floor "+view.floor);
      extended.append(report);
      if(current.status==="exploring"||current.status==="expedition"){
        const watch=document.createElement("button");
        watch.type="button";watch.className="roster-watch-live merchant-primary";
        watch.textContent="Watch LIVE";
        watch.setAttribute("aria-label","Watch "+hero.name+" in real time");
        watch.addEventListener("click",()=>{
          closeRoster();
          if(watchLive(hero.id))return;
          openRoster();
          const restored=list.querySelector<HTMLDetailsElement>(
            'details[data-hero-id="'+hero.id+'"]');
          if(!restored)return;
          restored.open=true;
          const warning=document.createElement("p");
          warning.className="roster-watch-unavailable";
          warning.setAttribute("role","status");
          warning.textContent="LIVE observation unavailable: no current dungeon "+
            "position or fight checkpoint for this adventurer. Traveling and "+
            "off-duty heroes cannot be watched on a dungeon floor.";
          restored.querySelector(".roster-card-extended")?.append(warning);
        });
        extended.append(watch);
      }
      // Keep the details element and native open state across LIVE updates.
      card.replaceChildren(summary,extended);
      return card;
    });
    const wanted=new Set(cards);
    for(const child of [...list.children])
      if(!wanted.has(child as HTMLDetailsElement))child.remove();
    // Do not detach existing unchanged nodes or reset the scroll position.
    cards.forEach((card,index)=>{
      if(list.children[index]!==card)list.insertBefore(card,list.children[index]??null);
    });
    if(!heroes.length){
      const empty=document.createElement("p");
      empty.textContent=filterValue==="fallen"?
        "No confirmed extinguished life-signatures.":"No tracked signatures.";
      list.append(empty);
    }
    if(dialog.open)dialog.scrollTop=scrollTop;
  }
  function openRoster(heroId?:string):void {
    if(dialog.open||document.querySelector("dialog[open]"))return;
    const focused=heroId?store.state.adventurers.find(h=>h.id===heroId):null;
    if(focused){
      filterValue=focused.status==="dead"?"fallen":"active";
      filter.value=filterValue;
    }
    heroCards?.hideMini();
    if(document.pointerLockElement===canvas)void document.exitPointerLock();
    camera.detachControl();render();dialog.showModal();
    if(focused){
      const entry=list.querySelector<HTMLDetailsElement>(
        'details[data-hero-id="'+focused.id+'"]');
      if(entry){entry.open=true;entry.scrollIntoView({block:"nearest"});}
    }
  }
  function closeRoster():void{if(dialog.open)dialog.close();}
  dialog.addEventListener("close",()=>{
    if(!dialog.open&&!document.body.classList.contains("dungeon-active"))
      camera.attachControl(canvas,true);
  });
  close.addEventListener("click",closeRoster);
  openButton.addEventListener("click",()=>openRoster());
  filter.addEventListener("change",()=>{
    filterValue=filter.value==="fallen"?"fallen":"active";render();dialog.scrollTop=0;
  });
  window.addEventListener("keydown",event=>{
    if(event.code!=="KeyR"||event.repeat||
       event.ctrlKey||event.altKey||event.metaKey)return;
    if(document.body.classList.contains("blueprint-active"))return;
    if(event.target instanceof HTMLElement&&event.target.closest(
       "input, textarea, select, [contenteditable]"))return;
    if(dialog.open)closeRoster();
    else if(!document.querySelector("dialog[open]"))openRoster();
  });
  let priorDay=0,priorHeroes:typeof store.state.adventurers|null=null,
    priorEvents:typeof store.state.events|null=null,priorTick=-1;
  store.subscribe(()=>{
    const state=store.state;
    if(state.day===priorDay&&state.adventurers===priorHeroes&&
       state.events===priorEvents&&state.worldClock.tick>=priorTick&&state.worldClock.tick-priorTick<20)return;
    priorDay=state.day;priorHeroes=state.adventurers;
    priorEvents=state.events;priorTick=state.worldClock.tick;
    if(dialog.open)render();
  });
  render();return openRoster;
}
