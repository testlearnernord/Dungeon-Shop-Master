import {floodPowerBlock,lumenPowerBlock,manaAvailable,POWER_COST,type FloodPower} from "./game/galvikPowers.ts";
import {floodedHalls} from "./game/floodedHalls.ts";
import {WORLD_TICKS_PER_GAME_MINUTE} from "./game/worldClock.ts";
import "./galvikInterventionHud.css";
import {uiIcon,type InterfaceIcon} from "./uiIcons.ts";
import type {DungeonViewer} from "./game/dungeonViewer.ts";
import type {GameStore} from "./game/gameStore.ts";
import type {WorldClockPacer} from "./game/worldClockPacer.ts";
import {galvikManaCapacity,UNIQUE_RELICS,ownsRelic} from "./game/uniqueRelics.ts";
import {setupRelicLedgerDialog} from "./relicLedger.ts";
import {liveExpeditionLayout,tileAt,type PilotWallId} from "./game/dungeonLayout.ts";
import {GalvikInterventionSession} from "./game/galvikInterventionSession.ts";
import {renderMonsterPortrait} from "./monsterCard.ts";
import {renderHeroPortrait} from "./heroCard.ts";
import {galvikSprite,type GalvikSprite} from "./galvikPowerSprites.ts";
import {recoveryInDungeon} from "./game/corpseRecovery.ts";

type LiveDungeonMode="observation"|"intervention";
type RosterFilter="all"|"party"|"combat";

function node<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,label?:string):HTMLElementTagNameMap[K]{
  const el=document.createElement(tag);el.className=cls;
  if(label!==undefined)el.textContent=label;
  return el;
}
function action(name:string,sprite:GalvikSprite,caption:string,run:()=>void):HTMLButtonElement{
  const button=node("button","galvik-power");button.type="button";
  button.append(galvikSprite(sprite),node("strong","",name));
  button.title=caption;button.setAttribute("aria-label",name);
  button.addEventListener("click",run);return button;
}
/** Reuse the viewer's actual controls, never clone them. Restore their original
 * parents when opening the historical archive or the separate combat arena. */
function movable(el:HTMLElement){
  const parent=el.parentNode!,anchor=document.createComment("LIVE HUD original slot");
  parent.insertBefore(anchor,el);
  return {el,move(to:HTMLElement){if(el.parentNode!==to)to.append(el);},
    restore(){if(el.parentNode!==parent)parent.insertBefore(el,anchor.nextSibling);}};
}

/** One LIVE Dungeon Viewer shell with two presentation modules.
 * The viewer owns camera, projection, hero selection and combat; the session
 * owns only its independent world-clock pause. Mode switches never recreate
 * the shell or move the camera. */
export function setupLiveDungeonHud(
  viewer:DungeonViewer,store:GameStore,clock:WorldClockPacer,canEnter:()=>boolean,
  onModeChanged:(active:boolean)=>void=()=>{},
){
  const session=new GalvikInterventionSession(clock);
  const root=document.querySelector<HTMLElement>("#dungeon-hud")!;
  const toolbar=root.querySelector<HTMLElement>(".dungeon-toolbar")!;
  const actions=root.querySelector<HTMLElement>(".dungeon-actions")!;
  const title=node("div","galvik-title");
  const emblem=galvikSprite("eye");
  const heading=node("div","galvik-heading");
  const headline=node("strong","","The Living Dungeon"),subtitle=node("small","","Observation");
  heading.append(headline,subtitle);title.append(emblem,heading);
  const status=node("div","galvik-frozen live-dungeon-status");
  const statusArt=node("span","live-dungeon-status-art");statusArt.append(uiIcon("play"));
  const statusText=node("strong","","Time flowing");status.append(statusArt,statusText);
  const mana=node("div","galvik-mana");const manaCopy=node("div","galvik-mana-copy");
  const MANA_MAX=galvikManaCapacity(store.state);
  const manaLabel=node("div","galvik-mana-label");manaLabel.append(node("strong","","Mana"),node("small","galvik-mana-value",MANA_MAX+" / "+MANA_MAX));
  const manaTrack=node("div","galvik-mana-track");manaTrack.setAttribute("role","progressbar");
  manaTrack.setAttribute("aria-label","Mana");manaTrack.setAttribute("aria-valuemin","0");manaTrack.setAttribute("aria-valuemax",String(MANA_MAX));manaTrack.setAttribute("aria-valuenow",String(MANA_MAX));
  mana.title="Recover 1 mana every 5 seconds of flowing time. Land a fish for 15 mana.";
  const fill=node("div","galvik-mana-fill");fill.style.width="100%";manaTrack.append(fill);manaCopy.append(manaLabel,manaTrack);mana.append(galvikSprite("crystal"),manaCopy);
  const veil=node("div","galvik-veil");veil.setAttribute("aria-hidden","true");veil.append(node("div","galvik-veil-ring"),node("div","galvik-veil-pulse"));root.prepend(veil);
  const toggle=node("button","galvik-enter live-dungeon-mode-toggle");toggle.type="button";
  const toggleText=node("span","","The Power of Galvik");
  toggle.append(galvikSprite("eye"),toggleText);toggle.setAttribute("aria-pressed","false");
  const relicDialog=setupRelicLedgerDialog(()=>store.state);
  const relicButton=node("button","galvik-relic-button");relicButton.type="button";relicButton.title="Relic collection";relicButton.setAttribute("aria-label","Relic collection");
  const relicCount=node("span","","Relics");relicButton.append(galvikSprite("crystal"),relicCount);
  relicButton.addEventListener("click",()=>relicDialog.open());
  toolbar.firstElementChild!.prepend(title);actions.prepend(mana,relicButton,status,toggle);

  // The actual existing hero strip becomes the roster in BOTH modules.
  const roster=node("aside","galvik-panel galvik-roster");
  const rosterTitle=node("h3","","Adventurers");
  const filterBar=node("div","live-roster-filters");filterBar.setAttribute("role","group");filterBar.setAttribute("aria-label","Adventurer filter");
  const rosterHeading=node("header","live-roster-heading");rosterHeading.append(rosterTitle,filterBar);
  const rosterSlot=node("div","live-roster-slot");
  const monsterSection=node("details","live-monster-section");monsterSection.open=true;
  const monsterTitle=node("summary","","Hostiles"),monsterList=node("div","live-monster-list");
  monsterSection.append(monsterTitle,monsterList);
  const recoverySection=node("section","live-recovery-section"),recoveryTitle=node("h3","","Recovery");
  const recoveryRow=node("button","live-monster-row live-tettel-row");recoveryRow.type="button";
  const portrait=node("img","live-tettel-portrait");portrait.src=import.meta.env.BASE_URL+"assets/ui/tettel-roster.svg";portrait.alt="Tettel";
  const recoveryInfo=node("span","live-monster-row-info"),recoveryStatus=node("small","",""),recoveryTarget=node("small","","");
  recoveryInfo.append(node("strong","","Tettel"),recoveryStatus,recoveryTarget);recoveryRow.append(portrait,recoveryInfo);
  recoveryRow.addEventListener("click",()=>viewer.focusLiveRecovery());
  recoverySection.append(recoveryTitle,recoveryRow);roster.append(rosterHeading,recoverySection,rosterSlot,monsterSection);
  function syncRecovery(){
    const r=store.state.corpseRecovery;
    recoverySection.hidden=!r||r.phase==="delivered";if(recoverySection.hidden||!r)return;
    const here=recoveryInDungeon(r),phase:Record<string,string>={"to-portal":"Walking to portal","cross-out":"Entering dungeon",search:"Searching for body",pickup:"Lifting body",carry:"Carrying body","cross-in":"Returning to shop","to-cellar":"Descending to cellar",deposit:"Laying body to rest"};
    const status=(phase[r.phase]??r.phase)+(here?" · Floor "+r.floor:" · Shop / portal");
    const target=(store.state.adventurers.find(h=>h.id===r.heroId)?.name??r.heroId)+" · Target floor "+r.sourceFloor;
    if(recoveryStatus.textContent!==status)recoveryStatus.textContent=status;if(recoveryTarget.textContent!==target)recoveryTarget.textContent=target;
    recoveryRow.disabled=!here;recoveryRow.title=here?"Locate Tettel on floor "+r.floor:"Tettel has not entered the dungeon yet";
  }
  let monsterSignature="";let lastMonsterCards:typeof viewer.liveMonsterCards|null=null,lastMonsterSelection:string|null=null;
  function syncMonsters(){
    const cards=viewer.liveMonsterCards,selected=viewer.liveMonsterSelection;
    if(cards===lastMonsterCards&&selected===lastMonsterSelection)return;lastMonsterCards=cards;lastMonsterSelection=selected;
    const signature=JSON.stringify([cards,selected]);if(signature===monsterSignature)return;monsterSignature=signature;
    monsterTitle.textContent="Hostiles · "+cards.length;monsterSection.hidden=cards.length===0;
    const old=new Map([...monsterList.querySelectorAll<HTMLButtonElement>("button[data-monster-key]")].map(b=>[b.dataset.monsterKey,b]));
    const wanted:HTMLElement[]=[];
    for(const card of cards){
      let row=old.get(card.key);
      if(!row){row=node("button","live-monster-row");row.type="button";row.dataset.monsterKey=card.key;
        row.addEventListener("click",()=>viewer.focusLiveMapMonster(card.key));}
      const content=JSON.stringify(card);if(row.dataset.identity!==content){
        row.dataset.identity=content;const info=node("span","live-monster-row-info");
        const health=node("progress","live-monster-row-hp");health.max=card.maxHealth;health.value=card.health;
        const sub=node("small","live-monster-meta","Lv "+card.level+" · "+card.activity);sub.title=card.activity+" · "+card.kills+" hero kills";
        health.title=Math.ceil(card.health)+" / "+card.maxHealth+" HP";
        info.append(node("strong","",card.name),sub,health);
        row.replaceChildren(renderMonsterPortrait(card),info);}
      row.setAttribute("aria-pressed",String(selected===card.key));wanted.push(row);
    }
     for(const child of [...monsterList.children])if(!wanted.includes(child as HTMLElement))child.remove();
    wanted.forEach((child,i)=>{if(monsterList.children[i]!==child)monsterList.insertBefore(child,monsterList.children[i]??null);});
  }
  const strip=movable(root.querySelector<HTMLElement>("#dungeon-hero-strip")!);
  const minimap=movable(root.querySelector<HTMLElement>(".dungeon-minimap-panel")!);
  const heroDetail=movable(root.querySelector<HTMLElement>("#dungeon-hero-detail")!);
  const counts=movable(root.querySelector<HTMLElement>("#dungeon-map-status")!);
  const archive=movable(root.querySelector<HTMLElement>("#dungeon-open-archive")!);
  const controls=movable(root.querySelector<HTMLElement>(".dungeon-bottom .spectator-help")!);
  const watch=movable(root.querySelector<HTMLButtonElement>("#dungeon-watch-live-combat")!);
  const archiveOriginal=[...archive.el.childNodes];
  const watchOriginal=()=>watch.el.textContent??"";
  const whole=root.querySelector<HTMLButtonElement>("#dungeon-whole-floor")!;
  const reset=root.querySelector<HTMLButtonElement>("#dungeon-reset-camera")!;
  const exit=root.querySelector<HTMLButtonElement>("#close-dungeon")!;
  const audioButton=node("button","live-audio-button");audioButton.type="button";audioButton.append(uiIcon("speaker"));audioButton.title="Audio settings";audioButton.setAttribute("aria-label","Audio settings");audioButton.setAttribute("aria-expanded","false");
  audioButton.addEventListener("click",()=>{const open=!document.body.classList.contains("live-audio-open");document.body.classList.toggle("live-audio-open",open);audioButton.setAttribute("aria-expanded",String(open));});
  actions.append(audioButton);
  const nativeActions=[{el:whole,icon:"map",label:"Whole floor"},{el:reset,icon:"rotate",label:"Reset camera (R)"},{el:exit,icon:"shop",label:"Return to shop (G / Esc)"}] as const;
  const nativeOriginal=nativeActions.map(a=>[...a.el.childNodes]);
  const nativeLabels=nativeActions.map(a=>({title:a.el.getAttribute("title"),aria:a.el.getAttribute("aria-label")}));
  function decorateNative(live:boolean){
    nativeActions.forEach((a,i)=>{
      if(live){a.el.replaceChildren(uiIcon(a.icon));if(a===nativeActions[2])a.el.append(node("span","live-native-label","Shop"));a.el.title=a.label;a.el.setAttribute("aria-label",a.label);a.el.classList.add("live-icon-action");}
      else{a.el.replaceChildren(...nativeOriginal[i]);a.el.classList.remove("live-icon-action");for(const [attr,value] of [["title",nativeLabels[i].title],["aria-label",nativeLabels[i].aria]] as const){if(value===null)a.el.removeAttribute(attr);else a.el.setAttribute(attr,value);}}
    });
  }

  const encounters=node("aside","galvik-panel galvik-encounters");
  const encounterTitle=node("h3","","Active encounters");
  const fights=node("div","galvik-list");encounters.append(encounterTitle,fights);
  const rail=node("div","galvik-right-rail");
  const context=node("aside","galvik-panel galvik-detail live-dungeon-context");
  const contextTabs=node("div","live-context-tabs");contextTabs.setAttribute("role","group");contextTabs.setAttribute("aria-label","Context information");
  const heroTab=node("button","live-context-tab","Hero");heroTab.type="button";
  const powerTab=node("button","live-context-tab","Power");powerTab.type="button";
  contextTabs.append(heroTab,powerTab);
  const heroContext=node("div","live-hero-context");
  const floorInfo=node("div","live-floor-info");
  const interventionContext=node("div","live-intervention-context");
  const detailTitle=node("h3","","Time freeze"),detailDescription=node("p","",""),detailStatus=node("small","galvik-detail-status","");
  const detailArt=node("div","galvik-detail-art");detailArt.append(galvikSprite("freeze"));
  interventionContext.append(detailArt,detailTitle,detailDescription,detailStatus);
  context.append(contextTabs,heroContext,interventionContext);
  const tutorial=node("aside","galvik-panel tutorial-recovery-panel");
  const tutorialTitle=node("h3","","The Forgotten Crystal");
  const tutorialText=node("p","","");
  tutorial.append(galvikSprite("crystal"),tutorialTitle,tutorialText);
  rail.append(context,encounters,tutorial);
  function syncTutorial(){
    const s=store.state,rel=s.uniqueRelics?.find(r=>r.id==="forgotten-crystal");
    const opened=s.dungeonWorlds.find(w=>w.floor===1)?.world.openedWalls?.includes("relic-seal");
    tutorial.hidden=viewer.liveMapFloor!==1||rel?.status==="recovered"||!!(rel&&s.corpseRecovery?.heroId===rel.heroId);
    if(tutorial.hidden)return;
     const heading=rel?"The Forgotten Crystal":opened?"A mysterious crystal":"A sealed chamber";
    if(tutorialTitle.textContent!==heading)tutorialTitle.textContent=heading;
    const text=rel?"Recover the body from the Graveyard.":opened?"Let a hero discover the crystal.":"Open the seal with Wallbreaker.";
    if(tutorialText.textContent!==text)tutorialText.textContent=text;
  }
  const bar=node("section","galvik-panel galvik-powers");bar.setAttribute("aria-label","LIVE dungeon tools");
  const observationBar=node("div","live-module-actions live-observation-actions");
  const interventionBar=node("div","live-module-actions live-intervention-actions");
  bar.append(observationBar,interventionBar);
  const controlSlot=node("div","live-dungeon-help");controlSlot.hidden=true;
  root.append(roster,rail,bar,controlSlot);

  const filters=new Map<RosterFilter,HTMLButtonElement>();
  function setFilter(next:RosterFilter){
    roster.dataset.filter=next;
     for(const [key,button] of filters)button.setAttribute("aria-pressed",String(key===next));
  }
  function rosterFilter(name:string,icon:InterfaceIcon,filter:RosterFilter){
    const button=node("button","live-filter-button");button.type="button";button.title=name;button.setAttribute("aria-label",name);
    button.append(uiIcon(icon));button.addEventListener("click",()=>setFilter(filter));filters.set(filter,button);return button;
  }
  filterBar.append(rosterFilter("All adventurers","users","all"),rosterFilter("Party members","shield","party"),rosterFilter("In combat","swords","combat"));setFilter("all");
  const history=archive.el;
  const help=action("Controls","controls","Camera and keyboard shortcuts",()=>{
    controlSlot.hidden=!controlSlot.hidden;
    if(!controlSlot.hidden)(controls.el as HTMLDetailsElement).open=true;
    help.setAttribute("aria-expanded",String(!controlSlot.hidden));
  });
  observationBar.append(help);
  const watchSlot=node("div","live-watch-slot");observationBar.append(watchSlot);
  let watchLabelBeforeMount="";
  const wallTargets=node("div","galvik-wall-targets");interventionContext.append(wallTargets);
  let selectedPower:GalvikSprite="freeze";let wallSignature="";
  let powerInspected=false;
  function castWall(id:PilotWallId){
    if(!session.isActive||viewer.liveMapFloor!==1||selectedPower!=="wall")return;
    detailStatus.textContent=store.castWallbreaker(1,id);wallSignature="";syncWalls();
  }
  root.addEventListener("galvik-wall-target",e=>castWall((e as CustomEvent<PilotWallId>).detail));
  function syncFloodPower(power:FloodPower){
    const floor=viewer.liveMapFloor;
    wallTargets.hidden=!session.isActive||floor!==2;
    if(wallTargets.hidden)return;
    const block=floodPowerBlock(store.state,2,power);
    const signature=power+":"+block;
    if(wallSignature===signature)return;
    wallSignature=signature;
    const cast=node("button","live-context-tab",power==="ebb"?"Lower water":"Send ore to pond");
    cast.type="button";cast.disabled=!!block;
    cast.addEventListener("click",()=>{
      if(!session.isActive||viewer.liveMapFloor!==2||selectedPower!==power)return;
      detailStatus.textContent=store.castFloodPower(2,power);
      syncWalls();
    });
    wallTargets.replaceChildren(cast);
    if(block)wallTargets.append(node("small","",block));
  }
  function syncLumen(){
    wallTargets.hidden=!session.isActive||viewer.liveMapFloor!==3;
    if(wallTargets.hidden)return;
    const block=lumenPowerBlock(store.state,3),signature="lumen:"+block;
    if(wallSignature===signature)return;
    wallSignature=signature;
    const cast=node("button","live-context-tab","Illuminate galleries");
    cast.type="button";cast.disabled=!!block;
    cast.addEventListener("click",()=>{
      if(!session.isActive||viewer.liveMapFloor!==3||selectedPower!=="lumen")return;
      detailStatus.textContent=store.castLumen(3);
      syncWalls();
    });
    wallTargets.replaceChildren(cast);
    if(block)wallTargets.append(node("small","",block));
  }
  function syncWalls(){
    if(selectedPower==="lumen")return syncLumen();
    if(selectedPower==="ebb"||selectedPower==="dredge")return syncFloodPower(selectedPower);
    const active=session.isActive&&selectedPower==="wall"&&viewer.liveMapFloor===1;
    wallTargets.hidden=!active;if(!active)return;
    const layout=liveExpeditionLayout(store.state,1);
    const remaining=layout.pilot!.walls.filter(w=>tileAt(layout,w.x,w.z)==="wall");
    const busy=store.state.liveDungeon.combats.some(c=>c.encounter.floor===1);
    const poor=manaAvailable(store.state)<POWER_COST.wall;
    const signature=remaining.map(w=>w.id).join(",")+":"+busy+":"+poor;
    if(signature===wallSignature)return;wallSignature=signature;
    wallTargets.replaceChildren(...remaining.map(w=>{const b=node("button","live-context-tab",w.id==="crypt-shortcut"?"Open crypt shortcut":"Break relic seal");b.type="button";b.disabled=busy||poor;b.addEventListener("click",()=>castWall(w.id));return b;}));
    if(!remaining.length)wallTargets.append(node("small","","All seals broken."));
    else if(poor)wallTargets.append(node("small","","Not enough mana."));
    else if(busy)wallTargets.append(node("small","","Wait until the floor battle is settled."));
    else wallTargets.append(node("small","","Select a seal on the map."));
  }
  const powerButtons:HTMLButtonElement[]=[];
  let contextChoice:"hero"|"power"="hero",lastSelectionRevision=-1;
  heroTab.addEventListener("click",()=>{contextChoice="hero";syncContext();});
  powerTab.addEventListener("click",()=>{contextChoice="power";syncContext();});
  function syncContext(){
    const active=session.isActive,hasHero=!heroDetail.el.hidden;
    heroTab.textContent=viewer.liveMonsterSelection?"Monster":heroDetail.el.querySelector(".corpse-card")?"Remains":"Hero";
    if(lastSelectionRevision!==viewer.liveHeroSelectionRevision){
      lastSelectionRevision=viewer.liveHeroSelectionRevision;
      contextChoice=hasHero?"hero":"power";
    }
    const showHero=hasHero&&(!active||contextChoice==="hero");
    contextTabs.hidden=!active||!hasHero;
    heroTab.setAttribute("aria-pressed",String(showHero));
    powerTab.setAttribute("aria-pressed",String(!showHero));
    heroContext.hidden=!showHero;
    // The toolbar already announces frozen time. Open the explanation on demand.
    const showPower=active&&!showHero&&(powerInspected||hasHero);
    context.hidden=!showPower&&!showHero;
    interventionContext.hidden=!showPower;
  }
  function inspectPower(button:HTMLButtonElement,name:string,sprite:GalvikSprite,description:string){
    powerInspected=true;
    for(const entry of powerButtons)entry.setAttribute("aria-pressed",String(entry===button));
    detailArt.replaceChildren(galvikSprite(sprite));detailTitle.textContent=name;detailDescription.textContent=description;
    selectedPower=sprite;wallSignature="";
    detailStatus.textContent=sprite==="wall"||sprite==="ebb"||sprite==="dredge"||sprite==="lumen"?POWER_COST[sprite]+" mana":"Active";
    detailStatus.hidden=sprite==="freeze";
    syncWalls();
    contextChoice="power";syncContext();
  }
  const inspectFreeze=()=>inspectPower(freeze,"Time frozen","freeze","Return to observation to resume time.");
  const freeze=action("Time freeze","freeze","Time is stopped",inspectFreeze);
  const wall=action("Wallbreaker","wall","Break a sealed wall",()=>inspectPower(wall,"Wallbreaker","wall","Shatter a sealed wall."));
  const ebb=action("Ebb","ebb","Lower the water for 60 seconds",()=>inspectPower(ebb,"Ebb","ebb",
    "Drain the sluice for 60 seconds. Heroes can cross deep water at full speed."));
  const dredge=action("Dredge","dredge","Recover ore from a disturbed deposit",()=>inspectPower(dredge,"Dredge","dredge",
    "Wash loose ore into the cellar pond. Your next catch delivers it to the forge."));
  const lumen=action("Lumen","lumen","Illuminate the galleries for 60 seconds",()=>inspectPower(lumen,"Lumen","lumen",
    "Illuminate dark passages for 60 seconds. Heroes and monsters regain normal sight."));
  powerButtons.push(freeze,wall,ebb,dredge,lumen);
  let powerFloor:number|null=null;

  let mounted=false,mode:LiveDungeonMode="observation",encounterSignature="";
  let lastLiveDungeon:typeof store.state.liveDungeon|null=null;
  let lastRosterFloor:number|null=null,lastRosterCount=-1;
  function mount(live:boolean){
    if(mounted===live)return;
    mounted=live;decorateNative(live);
    if(live){
      strip.move(rosterSlot);minimap.move(rail);rail.prepend(minimap.el);
      counts.move(floorInfo);minimap.el.append(floorInfo);heroDetail.move(heroContext);
      archive.move(observationBar);observationBar.insertBefore(history,help);
      history.classList.add("galvik-power","live-native-action");history.replaceChildren(galvikSprite("archive"),node("strong","","Archive"));
      watchLabelBeforeMount=watchOriginal();watch.move(watchSlot);watch.el.classList.add("galvik-power","live-native-action");
      watch.el.replaceChildren(galvikSprite("combat"),node("strong","","Watch fight"));
      controls.move(controlSlot);
    }else{
      strip.restore();counts.restore();floorInfo.remove();minimap.restore();heroDetail.restore();
      history.classList.remove("galvik-power","live-native-action");history.replaceChildren(...archiveOriginal);archive.restore();
      const restoredWatch=watch.el.querySelector("strong")?(watch.el.getAttribute("aria-label")??watchLabelBeforeMount):watch.el.textContent??watchLabelBeforeMount;
      watch.el.classList.remove("galvik-power","live-native-action");watch.el.removeAttribute("aria-label");watch.el.textContent=restoredWatch;watch.restore();controls.restore();
      document.body.classList.remove("live-audio-open");audioButton.setAttribute("aria-expanded","false");
      controlSlot.hidden=true;help.setAttribute("aria-expanded","false");encounterSignature="";lastLiveDungeon=null;
      lastRosterFloor=null;lastRosterCount=-1;lastSelectionRevision=-1;contextChoice="hero";setFilter("all");
    }
  }
  function applyMode(next:LiveDungeonMode){
    if(mode===next)return;
    mode=next;
    const active=mode==="intervention";
    if(active){
      inspectFreeze();powerInspected=false;
      contextChoice=heroDetail.el.hidden?"power":"hero";
    }
    else contextChoice="hero";
    controlSlot.hidden=true;help.setAttribute("aria-expanded","false");
    headline.textContent=active?"The Power of Galvik":"The Living Dungeon";
    subtitle.textContent=active?"Divine intervention":"Observation";
    statusText.textContent=active?"Time frozen":"Time flowing";
    statusArt.replaceChildren(active?galvikSprite("freeze"):uiIcon("play"));
    toggle.replaceChildren(galvikSprite(active?"observe":"eye"),toggleText);
    toggleText.textContent=active?"Return to observation":"The Power of Galvik";
    toggle.setAttribute("aria-pressed",String(active));onModeChanged(active);
  }
  function sync(){
    const floor=viewer.liveMapFloor,live=floor!==null;
    session.sync(live&&canEnter());
    mount(live);applyMode(session.isActive?"intervention":"observation");
    const active=session.isActive;
    root.classList.toggle("live-dungeon-unified",live);
    root.classList.toggle("galvik-intervention",active);
    document.body.classList.toggle("live-dungeon-unified-active",live);
    document.body.classList.toggle("galvik-power-active",active);
    title.hidden=mana.hidden=relicButton.hidden=status.hidden=toggle.hidden=roster.hidden=rail.hidden=bar.hidden=!live;
    audioButton.hidden=!viewer.isActive;
    if(!live)relicDialog.close();else{
      const count=UNIQUE_RELICS.filter(d=>ownsRelic(store.state,d.id)).length+"/"+UNIQUE_RELICS.length;
      if(relicCount.textContent!==count){relicCount.textContent=count;relicButton.title="Relic collection · "+count;}relicDialog.sync();
    }
    toggle.disabled=!active&&!canEnter();
    observationBar.hidden=active;
    interventionBar.hidden=!active;
    if(live){
      if(powerFloor!==floor){
        powerFloor=floor;
        interventionBar.replaceChildren(freeze,...(floor===2?[ebb,dredge]:floor===1?[wall]:floor===3?[lumen]:[]));
        if(active){inspectFreeze();powerInspected=false;}
      }
      const state=store.state;
      const left=Math.ceil((state.galvik.ebbUntil-state.worldClock.tick)/WORLD_TICKS_PER_GAME_MINUTE);
      const lumenLeft=Math.ceil((state.galvik.lumenUntil-state.worldClock.tick)/WORLD_TICKS_PER_GAME_MINUTE);
      const heading=floor===2?floodedHalls.title+(left>0?" · "+left+"s":""):floor===3?"The Lantern Galleries"+(lumenLeft>0?" · "+lumenLeft+"s":""):active?"Divine intervention":"Observation";
      if(subtitle.textContent!==heading)subtitle.textContent=heading;
      syncContext();syncWalls();
      const max=galvikManaCapacity(state),current=manaAvailable(state);
      const text=current+" / "+max,value=manaLabel.querySelector("small")!;
      if(value.textContent!==text){
        value.textContent=text;fill.style.width=current/max*100+"%";
        manaTrack.setAttribute("aria-valuemax",String(max));manaTrack.setAttribute("aria-valuenow",String(current));
      }
    }
    syncTutorial();
    if(!live||floor===null)return;
    syncRecovery();syncMonsters();
    const frame=viewer.liveMapFrame;
    if(frame&&(lastRosterFloor!==floor||lastRosterCount!==frame.heroes.length)){
      lastRosterFloor=floor;lastRosterCount=frame.heroes.length;
      rosterTitle.textContent="Adventurers · "+frame.heroes.length;
    }
    watchSlot.hidden=watch.el.hidden;
    const state=store.state;
    if(lastLiveDungeon===state.liveDungeon)return;
    lastLiveDungeon=state.liveDungeon;
    const entries=state.liveDungeon.combats.map(f=>({id:f.id,floor:f.encounter.floor,name:f.encounter.featureId,ids:f.heroIds}));
    const boss=state.liveDungeon.partyBossCombat;
    const list=[...entries,...(boss?[{id:boss.id,floor:10 as const,name:"Cave Troll",ids:boss.heroIds}]:[])];
    const signature=JSON.stringify(list);
    if(signature===encounterSignature)return;
    encounterSignature=signature;encounterTitle.textContent="Encounters · "+list.length;encounters.hidden=list.length===0;
    const old=new Map([...fights.querySelectorAll<HTMLButtonElement>("button[data-fight-id]")].map(b=>[b.dataset.fightId,b]));
    const wanted:HTMLElement[]=[];
    for(const f of list){
      const key=JSON.stringify(f);let row=old.get(f.id);
      if(!row||row.dataset.identity!==key){
        row=node("button","galvik-encounter");row.type="button";row.dataset.fightId=f.id;row.dataset.identity=key;
        const hero=state.adventurers.find(h=>h.id===f.ids[0]);
        if(hero)row.append(renderHeroPortrait(hero));else row.append(galvikSprite("summon"));
        const info=node("span","galvik-encounter-info");
        const label=f.floor===10?"Cave Troll":"Ghoul encounter";
        const title=node("strong","",label+" · F"+String(f.floor).padStart(2,"0"));
        const meta=node("small","",f.ids.length+" adventurer"+(f.ids.length===1?"":"s"));meta.prepend(uiIcon("swords"));info.append(title,meta);row.title="Focus "+label+" on floor "+f.floor;
        row.append(info);row.addEventListener("click",()=>viewer.focusLiveMapEncounter(f.floor as NonNullable<DungeonViewer["liveMapFloor"]>,f.id));
      }
      wanted.push(row);
    }
     for(const child of [...fights.children])if(!wanted.includes(child as HTMLElement))child.remove();
    wanted.forEach((child,i)=>{if(fights.children[i]!==child)fights.insertBefore(child,fights.children[i]??null);});
  }
  toggle.addEventListener("click",()=>{
    if(session.isActive)session.exit();else if(!session.enter(viewer.liveMapFloor!==null&&canEnter()))return;
    sync();
    document.querySelector<HTMLElement>("#renderCanvas")?.focus({preventScroll:true});
  });
  sync();return {sync};
}
