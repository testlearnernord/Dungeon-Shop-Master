import type {GameStore} from "./game/gameStore.ts";
import {uiIcon,itemIcon,goldIcon,type InterfaceIcon} from "./uiIcons.ts";
import {rewardTokenAmount,rewardTokenName,type RewardToken} from "./game/rewardTokens.ts";
import {hoverHeroId,hideHeroHover} from "./worldHeroCards.ts";
import {renderHeroPortrait} from "./heroCard.ts";
import type {WorldFeedCategory,WorldFeedEntry,WorldFeedTarget}
  from "./game/worldFeedProjection.ts";
import {WORLD_FEED_CATEGORIES} from "./game/worldFeedProjection.ts";
import {createWorldFeedCollection,type WorldFeedBatch} from "./game/worldFeedCollection.ts";
import {createSleepEchoCapture,type SleepEchoRecap} from "./game/sleepEchoCapture.ts";

export type WorldFeedLevel="minimal"|"standard"|"detailed";
export type WorldFeedSeconds=5|7|10;
interface FeedSettings {level:WorldFeedLevel;seconds:WorldFeedSeconds;enabled:WorldFeedCategory[]}
const SETTING_KEY="dsm-world-feed-preferences-v1";
const CATEGORY_ICONS:Record<WorldFeedCategory,InterfaceIcon>={
  death:"skull",boss:"shield",combat:"swords",levelup:"spark",party:"users",
  treasure:"treasure",trap:"warning",depth:"map",travel:"shop",
};
function echoIcon(entry:WorldFeedEntry):InterfaceIcon{
  if(entry.category==="depth")return entry.title.endsWith("DESCENDED")?"arrow-down":"arrow-up";
  return CATEGORY_ICONS[entry.category];
}
function rewardPictogram(token:RewardToken):HTMLElement{
  const result=document.createElement("span");
  result.className="world-feed-reward";
  result.dataset.rewardKind=token.kind;
  result.dataset.negative=String(token.amount<0);
  const title=rewardTokenName(token);
  const icons:Record<Exclude<RewardToken["kind"],"item"|"gold">,InterfaceIcon>={
    xp:"spark",discovery:"map",debt:"receipt",hp:"heart",level:"arrow-up",fish:"food",
  };
  const icon=token.kind==="item"?itemIcon(token.itemId):
    token.kind==="gold"?goldIcon():uiIcon(icons[token.kind]);
  const amount=document.createElement("span");
  amount.textContent=token.amount===0?"0":rewardTokenAmount(token);
  // Units stay explicit for HP/XP. Item artwork uses the exact catalog
  // name on hover; the full canonical detail remains available below.
  if(token.kind==="xp"||token.kind==="hp")amount.textContent+=" "+title;
  result.title=title+" · "+amount.textContent;
  result.append(icon,amount);
  return result;
}
const LOAD_PRESETS:Record<WorldFeedLevel,readonly WorldFeedCategory[]>={
  minimal:["death","boss"],
  standard:["death","boss","combat","levelup","party","treasure","trap","depth"],
  detailed:WORLD_FEED_CATEGORIES,
};
const validSeconds=(v:unknown):v is WorldFeedSeconds=>v===5||v===7||v===10;
function loadSettings():FeedSettings{
  try{
    const raw=JSON.parse(localStorage.getItem(SETTING_KEY)??"null");
    const level:WorldFeedLevel=raw&&
      ["minimal","standard","detailed"].includes(raw.level)?raw.level:"standard";
    const selected=raw&&Array.isArray(raw.enabled)?
      WORLD_FEED_CATEGORIES.filter(category=>raw.enabled.includes(category)):
      [...LOAD_PRESETS[level]];
    // Upgrade old saved UI preferences once. Do not silently re-enable the
    // category after the player has consciously switched it off in v2.
    if(raw?.version!==2&&level!=="minimal"&&
       selected.includes("combat")&&!selected.includes("levelup"))
      selected.push("levelup");
    return {level,seconds:raw&&validSeconds(raw.seconds)?raw.seconds:7,
      enabled:selected};
  }catch{return {level:"standard",seconds:7,
    enabled:[...LOAD_PRESETS.standard]};}
}

/** One global overlay across shop, LIVE floor and both combat stages.
 * Does not mutate the GameStore or create a second reporting authority. */
export interface WorldEventFeed {
  beginSleep(startTick:number):void;
  finishSleepCapture(endTick:number,completed:boolean):void;
  resumeAfterSleep():void;
  readonly lastSleep:SleepEchoRecap|null;
}

export function setupWorldEventFeed(
  store:GameStore,
  onJump:(target:WorldFeedTarget)=>boolean,
  onLiveEntries?:(entries:readonly WorldFeedEntry[])=>void,
):WorldEventFeed{
  const root=document.createElement("aside");
  root.id="world-event-feed";
  root.setAttribute("aria-label","Living World events and notification settings");
  const stack=document.createElement("div");
  stack.className="world-feed-stack";
  stack.setAttribute("aria-live","polite");
  stack.setAttribute("aria-relevant","additions");
  const footer=document.createElement("div");
  footer.className="world-feed-footer";
  const settingsButton=document.createElement("button");
  settingsButton.type="button";
  settingsButton.id="world-feed-toggle";
  const settingsCaption=document.createElement("span");
  settingsCaption.textContent="World Echoes";
  settingsButton.append(uiIcon("spark"),settingsCaption,uiIcon("settings"));
  settingsButton.setAttribute("aria-label","World Echoes settings");
  settingsButton.setAttribute("aria-controls","world-feed-settings");
  settingsButton.setAttribute("aria-expanded","false");
  const panel=document.createElement("div");
  panel.id="world-feed-settings";
  panel.hidden=true;
  const panelTitle=document.createElement("strong");
  panelTitle.className="world-feed-settings-title";
  panelTitle.append(uiIcon("settings"),document.createTextNode("Notifications"));
  const levelLabel=document.createElement("label");
  levelLabel.textContent="Announcements ";
  const level=document.createElement("select");
  level.id="world-feed-level";
  level.setAttribute("aria-label","World event importance");
  for(const [id,title] of [
    ["minimal","Critical only"],
    ["standard","Standard · important"],
    ["detailed","Detailed · discoveries too"],
  ]){
    level.add(new Option(title,id));
  }
  const durationLabel=document.createElement("label");
  durationLabel.textContent="Duration ";
  const duration=document.createElement("select");
  duration.id="world-feed-duration";
  duration.setAttribute("aria-label","World event duration");
  for(const value of [5,7,10])
    duration.add(new Option(value+" seconds",String(value)));
  let settings=loadSettings();
  level.value=settings.level;
  duration.value=String(settings.seconds);
  levelLabel.append(level);
  durationLabel.append(duration);
  const categories=document.createElement("fieldset");
  categories.className="world-feed-categories";
  const legend=document.createElement("legend");legend.textContent="Show events";
  categories.append(legend);
  const categoryInputs=new Map<WorldFeedCategory,HTMLInputElement>();
  const titles:Record<WorldFeedCategory,string>={
    death:"Deaths",boss:"Boss fights",combat:"Combat",
    levelup:"Hero level-ups",party:"Parties",
    treasure:"Chest loot",trap:"Traps",depth:"Ascend / descend",
    travel:"Shop returns",
  };
  for(const category of WORLD_FEED_CATEGORIES){
    const label=document.createElement("label");
    const checkbox=document.createElement("input");
    checkbox.type="checkbox";checkbox.dataset.category=category;
    checkbox.checked=settings.enabled.includes(category);
    checkbox.addEventListener("change",()=>saveSettings());
    const caption=document.createElement("span");
    caption.className="world-feed-filter-caption";
    caption.append(uiIcon(CATEGORY_ICONS[category]),document.createTextNode(titles[category]));
    label.append(checkbox,caption);
    categories.append(label);categoryInputs.set(category,checkbox);
  }
  const help=document.createElement("small");
  help.textContent="Death alerts stay until acknowledged.";
  panel.append(panelTitle,levelLabel,durationLabel,categories,help);
  const fold=document.createElement("button");fold.type="button";fold.className="world-feed-fold";fold.setAttribute("aria-label","Collapse World Echoes");fold.setAttribute("aria-expanded","true");fold.append(uiIcon("chevron"));
  const lane=document.createElement("div");lane.className="world-feed-lane";lane.append(settingsButton,fold);footer.append(lane,panel);
  fold.addEventListener("click",()=>{const folded=root.classList.toggle("world-feed-folded");fold.setAttribute("aria-expanded",String(!folded));fold.setAttribute("aria-label",folded?"Expand World Echoes":"Collapse World Echoes");fold.title=folded?"Expand World Echoes":"Collapse World Echoes";});
  root.append(stack,footer);
  document.body.append(root);

  const pending:WorldFeedEntry[]=[];
  const active=new Map<string,{node:HTMLElement;clear:()=>void;arm:()=>void}>();
  const capture=createSleepEchoCapture();
  let resting=false;
  const updateCount=()=>{const n=active.size+pending.length;settingsCaption.textContent=n?"World Echoes · "+n:"World Echoes";};
  const saveSettings=()=>{
    settings={level:level.value as WorldFeedLevel,
      seconds:Number(duration.value) as WorldFeedSeconds,
      enabled:WORLD_FEED_CATEGORIES.filter(category=>
        categoryInputs.get(category)?.checked)};
    try{localStorage.setItem(SETTING_KEY,JSON.stringify({...settings,version:2}));}
    catch{/* Browser storage may be disabled; settings still work this session. */}
    for(const [id,item] of [...active]){
      if(settings.enabled.includes(
        (item.node.dataset.category??"") as WorldFeedCategory))continue;
      item.clear();active.delete(id);item.node.remove();
    }
    for(let i=pending.length-1;i>=0;i--)if(!settings.enabled.includes(pending[i].category))pending.splice(i,1);
    drain();updateCount();
  };
  level.addEventListener("change",()=>{
    for(const category of WORLD_FEED_CATEGORIES)
      categoryInputs.get(category)!.checked=
        LOAD_PRESETS[level.value as WorldFeedLevel].includes(category);
    saveSettings();
  });
  duration.addEventListener("change",saveSettings);
  settingsButton.addEventListener("click",()=>{
    panel.hidden=!panel.hidden;
    settingsButton.setAttribute("aria-expanded",String(!panel.hidden));
  });

  function drain():void{
    if(resting)return;
    while(active.size<2&&pending.length){
      const item=pending.shift()!;
      if(!settings.enabled.includes(item.category))continue;
      const toast=document.createElement("article");
      toast.className="world-feed-toast";
      toast.dataset.category=item.category;
      toast.dataset.feedId=item.id;
      toast.setAttribute("role",item.category==="death"?"alert":"status");
      const action=document.createElement("button");
      action.type="button";
      action.className="world-feed-jump";
      action.setAttribute("aria-label","Jump to event: "+item.title+". "+item.detail);
      const portraits=document.createElement("span");
      portraits.className="world-feed-portraits";
      for(const participant of item.participants??[]){
        const portrait=renderHeroPortrait(participant);
        portrait.dataset.heroId=participant.id;
        portraits.append(portrait);
      }
      const emblem=document.createElement("span");
      emblem.className="world-feed-emblem";
      emblem.append(uiIcon(echoIcon(item)));
      const body=document.createElement("span");
      body.className="world-feed-body";
      const title=document.createElement("strong");
      const compactTitle=item.category==="death"?"Life signal lost":item.title.toLowerCase().replace(/^./,c=>c.toUpperCase());
      const caption=document.createElement("span");caption.textContent=compactTitle;
      title.append(emblem,caption);title.title=item.title;
      const detail=document.createElement("span");
      detail.className="world-feed-detail";
      detail.textContent=item.card?.summary??(item.category==="death"?(item.participants?.map(p=>p.name).join(" · ")||"Adventurer")+" · Life signal lost":item.detail);detail.title=item.detail;
      body.append(title,detail);
      const rewardLines=document.createElement("span");
      rewardLines.className="world-feed-reward-lines";
      if(item.card)for(const row of item.card.rows){
        const line=document.createElement("span");
        line.className="world-feed-reward-row";
        if(row.label){
          const label=document.createElement("span");label.className="world-feed-reward-owner";
          label.textContent=row.label;line.append(label);
        }
        line.append(...row.tokens.map(rewardPictogram));
        rewardLines.append(line);
      }
      if(rewardLines.childElementCount)body.append(rewardLines);
      const prompt=document.createElement("small");
      prompt.className="world-feed-prompt";
      const replay=item.target.kind==="recorded-fight"||item.target.kind==="party-boss-recording";
      const promptText=document.createElement("span");
      promptText.textContent=replay?"Replay":item.target.kind==="hero-profile"?"View hero":"Observe";
      prompt.title=promptText.textContent;prompt.setAttribute("aria-label",promptText.textContent);prompt.append(uiIcon(replay?"play":item.target.kind==="hero-profile"?"users":"map"),promptText);
      body.append(prompt);
      if(portraits.childElementCount)action.append(portraits);
      else action.classList.add("world-feed-jump--no-portrait");
      action.append(body);
      action.title=promptText.textContent+" · "+item.title;
      const close=document.createElement("button");
      close.type="button";
      close.className="world-feed-dismiss";
      close.setAttribute("aria-label","Dismiss "+item.title);
      close.append(uiIcon("close"));
      toast.append(action,close);
      {
        const disclosure=document.createElement("details");
        disclosure.className="world-feed-disclosure";
        const summary=document.createElement("summary");
        summary.append(uiIcon("info"));summary.title="Full event report";
        summary.setAttribute("aria-label","Full event report");
        const report=document.createElement("p");report.textContent=item.detail;
        disclosure.append(summary,report);toast.append(disclosure);
      }
      let timer:ReturnType<typeof setTimeout>|undefined;
      const stop=()=>{if(timer!==undefined)clearTimeout(timer);};
      const dispose=()=>{
        stop();active.delete(item.id);toast.remove();
        drain();updateCount();
      };
      const arm=()=>{
        stop();
        // Critical death warnings are meaningful until acknowledged.
        // A slow save reload cannot make the only death signal disappear.
        if(!resting&&item.category!=="death")
          timer=setTimeout(dispose,settings.seconds*1000);
      };
      toast.addEventListener("mouseenter",stop);
      toast.addEventListener("mouseleave",arm);
      toast.addEventListener("focusin",stop);
      toast.addEventListener("focusout",event=>{
        if(!toast.contains(event.relatedTarget as Node|null))arm();
      });
      const targetHeroId=item.target.kind==="hero-profile"||
        item.target.kind==="roster"||
        item.target.kind==="death-footage"||
        item.target.kind==="hero"?
          item.target.heroId:null;
      if(targetHeroId){
        action.addEventListener("pointerenter",e=>
          hoverHeroId(targetHeroId,e.clientX,e.clientY));
        action.addEventListener("pointermove",e=>
          hoverHeroId(targetHeroId,e.clientX,e.clientY));
        action.addEventListener("pointerleave",hideHeroHover);
      }
      action.addEventListener("click",()=>{
        hideHeroHover();
        if(onJump(item.target))dispose();
        else {
          prompt.classList.add("world-feed-unavailable");
          prompt.replaceChildren(uiIcon("info"),document.createTextNode("Event no longer live · Check the board"));
          arm();
        }
      });
      close.addEventListener("click",dispose);
      stack.prepend(toast);
      active.set(item.id,{node:toast,clear:stop,arm});
      arm();
    }
    updateCount();
  }
  function enqueue(entries:readonly WorldFeedEntry[]):void{
    for(const item of entries){
      if(!settings.enabled.includes(item.category))continue;
      pending.push(item);
    }
    // Keep the latest, highest-priority critical notices when a full
    // day-close batch arrives. Never fill the viewport with 20 cards.
    if(pending.length>10){
      const selected=pending.slice(-10);
      pending.splice(0,pending.length,...selected);
    }
    drain();updateCount();
  }
  const collection=createWorldFeedCollection(store.state);
  function present(batch:WorldFeedBatch):void{
    if(batch.reset){
      for(const item of active.values()){item.clear();item.node.remove();}
      active.clear();pending.length=0;updateCount();
    }
    const live=capture.route(batch);
    if(live.length){
      if(!resting&&!batch.reset)onLiveEntries?.(live);
      enqueue(live);
    }
  }
  present(collection.initial);
  store.subscribe(()=>present(collection.observe(store.state)));
  return {
    get lastSleep(){return capture.latest;},
    beginSleep(startTick){
      capture.begin(startTick);
      resting=true;
      root.dataset.resting="true";
      for(const item of active.values())item.clear();
    },
    finishSleepCapture(endTick,completed){
      const recap=capture.finish(endTick,completed);
      // Completed captures belong to the ledger, not the live toast queue.
      // Interrupted rests have no closing folio; keep their committed notices.
      if(recap&&!recap.completed)enqueue(recap.echoes.map(echo=>echo.entry));
    },
    resumeAfterSleep(){
      if(!resting)return;
      resting=false;
      root.dataset.resting="false";
      for(const item of active.values())item.arm();
      drain();
    },
  };
}
