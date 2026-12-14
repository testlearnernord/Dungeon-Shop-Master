import "./galvikInterventionHud.css";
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
const MANA_MAX=100; // approved non-consuming prototype
const planned:readonly {name:string;sprite:GalvikSprite;description:string}[]=[
  {name:"Wallbreaker",sprite:"wall",description:"Break an authored stone seal on the pilot floor. The opening persists in the living dungeon."},
  {name:"Treasure",sprite:"chest",description:"A possible way to tempt adventurers toward a location."},
  {name:"Disarm",sprite:"trap",description:"A possible way to neutralize a hazard."},
  {name:"Summon",sprite:"summon",description:"A possible way to introduce a new threat."},
  {name:"Decoy",sprite:"decoy",description:"A possible way to distract or redirect adventurers."},
  {name:"Sanctuary",sprite:"sanctuary",description:"A possible way to offer shelter or recovery."},
];
function node<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,label?:string):HTMLElementTagNameMap[K]{
  const el=document.createElement(tag);el.className=cls;
  if(label!==undefined)el.textContent=label;
  return el;
}
function action(name:string,sprite:GalvikSprite,caption:string,run:()=>void):HTMLButtonElement{
  const button=node("button","galvik-power");button.type="button";
  button.append(galvikSprite(sprite),node("strong","",name),node("small","",caption));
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
  const statusArt=node("span","live-dungeon-status-art");statusArt.append(galvikSprite("eye"));
  const statusText=node("strong","","Time flowing");status.append(statusArt,statusText);
  const mana=node("div","galvik-mana");const manaCopy=node("div","galvik-mana-copy");
  const manaLabel=node("div","galvik-mana-label");manaLabel.append(node("strong","","Mana"),node("small","galvik-mana-value",MANA_MAX+" / "+MANA_MAX));
  const manaTrack=node("div","galvik-mana-track");manaTrack.setAttribute("role","progressbar");
  manaTrack.setAttribute("aria-label","Mana");manaTrack.setAttribute("aria-valuemin","0");manaTrack.setAttribute("aria-valuemax",String(MANA_MAX));manaTrack.setAttribute("aria-valuenow",String(MANA_MAX));
  manaTrack.title="Prototype: mana is not consumed yet";
  const fill=node("div","galvik-mana-fill");fill.style.width="100%";manaTrack.append(fill);manaCopy.append(manaLabel,manaTrack);mana.append(galvikSprite("crystal"),manaCopy);
  const veil=node("div","galvik-veil");veil.setAttribute("aria-hidden","true");veil.append(node("div","galvik-veil-ring"),node("div","galvik-veil-pulse"));root.prepend(veil);
  const toggle=node("button","galvik-enter live-dungeon-mode-toggle");toggle.type="button";
  const toggleArt=galvikSprite("eye"),toggleText=node("span","","The Power of Galvik");
  toggle.append(toggleArt,toggleText);toggle.setAttribute("aria-pressed","false");
  const relicDialog=setupRelicLedgerDialog(()=>store.state);
  const relicButton=node("button","galvik-relic-button");relicButton.type="button";relicButton.title="Relic collection";relicButton.setAttribute("aria-label","Relic collection");
  const relicCount=node("span","","Relics");relicButton.append(galvikSprite("crystal"),relicCount);
  relicButton.addEventListener("click",()=>relicDialog.open());
  toolbar.firstElementChild!.prepend(title);actions.prepend(mana,relicButton,status,toggle);

  // The actual existing hero strip becomes the roster in BOTH modules.
  const roster=node("aside","galvik-panel galvik-roster");
  const rosterTitle=node("h3","","Heroes on floor");
  const rosterFilterLabel=node("small","live-roster-filter-label","All adventurers");
  const rosterSlot=node("div","live-roster-slot");
  const monsterSection=node("details","live-monster-section");monsterSection.open=true;
  const monsterTitle=node("summary","","Monsters on floor"),monsterList=node("div","live-monster-list");
  monsterSection.append(monsterTitle,monsterList);
  const recoverySection=node("section","live-recovery-section"),recoveryTitle=node("h3","","Recovery");
  const recoveryRow=node("button","live-monster-row live-tettel-row");recoveryRow.type="button";
  const portrait=node("img","live-tettel-portrait");portrait.src=import.meta.env.BASE_URL+"assets/ui/tettel-roster.svg";portrait.alt="Tettel";
  const recoveryInfo=node("span","live-monster-row-info"),recoveryStatus=node("small","",""),recoveryTarget=node("small","","");
  recoveryInfo.append(node("strong","","Tettel · Recovery"),recoveryStatus,recoveryTarget);recoveryRow.append(portrait,recoveryInfo);
  recoveryRow.addEventListener("click",()=>viewer.focusLiveRecovery());
  recoverySection.append(recoveryTitle,recoveryRow);roster.append(rosterTitle,rosterFilterLabel,recoverySection,rosterSlot,monsterSection);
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
    monsterTitle.textContent="Monsters on floor ("+cards.length+")";
    const old=new Map([...monsterList.querySelectorAll<HTMLButtonElement>("button[data-monster-key]")].map(b=>[b.dataset.monsterKey,b]));
    const wanted:HTMLElement[]=[];
    for(const card of cards){
      let row=old.get(card.key);
      if(!row){row=node("button","live-monster-row");row.type="button";row.dataset.monsterKey=card.key;
        row.addEventListener("click",()=>viewer.focusLiveMapMonster(card.key));}
      const content=JSON.stringify(card);if(row.dataset.identity!==content){
        row.dataset.identity=content;const info=node("span","live-monster-row-info");
        const health=node("progress","live-monster-row-hp");health.max=card.maxHealth;health.value=card.health;
        info.append(node("strong","",card.name),node("small","","Lv "+card.level+" · "+card.activity),health,node("small","",Math.ceil(card.health)+" HP · "+card.kills+" kills"));
        row.replaceChildren(renderMonsterPortrait(card),info);}
      row.setAttribute("aria-pressed",String(selected===card.key));wanted.push(row);
    }
    if(!wanted.length)wanted.push(node("small","live-monster-empty","No living monsters observed."));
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
  const observationContext=node("div","live-observation-context");
  const floorInfo=node("div","live-floor-info");floorInfo.append(node("h3","","Floor intelligence"));
  const focus=node("p","live-floor-focus","");floorInfo.append(focus);
  observationContext.append(floorInfo);
  const interventionContext=node("div","live-intervention-context");
  const detailTitle=node("h3","","Time freeze"),detailDescription=node("p","",""),detailStatus=node("small","galvik-detail-status","");
  const detailArt=node("div","galvik-detail-art");detailArt.append(galvikSprite("freeze"));
  interventionContext.append(detailArt,detailTitle,detailDescription,detailStatus);
  context.append(contextTabs,observationContext,heroContext,interventionContext);
  const tutorial=node("aside","galvik-panel tutorial-recovery-panel");
  const tutorialTitle=node("h3","","The Forgotten Crystal");
  const tutorialText=node("p","","");
  tutorial.append(tutorialTitle,tutorialText);
  rail.append(tutorial,encounters,context);
  function syncTutorial(){
    const s=store.state,rel=s.uniqueRelics?.find(r=>r.id==="forgotten-crystal");
    const opened=s.dungeonWorlds.find(w=>w.floor===1)?.world.openedWalls?.includes("relic-seal");
    tutorial.hidden=viewer.liveMapFloor!==1||rel?.status==="recovered";
    if(tutorial.hidden)return;
    const rec=s.corpseRecovery?.heroId===rel?.heroId?s.corpseRecovery:null;
    const heading=rel?"The Forgotten Crystal":opened?"A mysterious crystal":"A sealed chamber";
    if(tutorialTitle.textContent!==heading)tutorialTitle.textContent=heading;
    const text=rel?(rec?"Tettel is recovering the fallen adventurer.":"The crystal is bound to the fallen adventurer. Visit the Graveyard in your cellar to dispatch Tettel."):opened?"Resume time and let the adventurers discover the chamber.":"Enter Galvik's Power and select Wallbreaker to open the ancient seal.";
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
    rosterFilterLabel.textContent=next==="all"?"All adventurers":next==="party"?"Party members only":"Adventurers in combat";
    for(const [key,button] of filters)button.setAttribute("aria-pressed",String(key===next));
  }
  const overview=action("Whole floor","map","Reset view",()=>{setFilter("all");whole.click();reset.click();});
  const all=action("Heroes","heroes","All",()=>setFilter("all"));
  const parties=action("Parties","party","Roster filter",()=>setFilter("party"));
  const fighting=action("Combat","combat","Roster filter",()=>setFilter("combat"));
  const history=archive.el;
  const help=action("Controls","controls","Camera & keys",()=>{
    controlSlot.hidden=!controlSlot.hidden;
    if(!controlSlot.hidden)(controls.el as HTMLDetailsElement).open=true;
    help.setAttribute("aria-expanded",String(!controlSlot.hidden));
  });
  filters.set("all",all);filters.set("party",parties);filters.set("combat",fighting);setFilter("all");
  observationBar.append(overview,all,parties,fighting,help);
  const watchSlot=node("div","live-watch-slot");
  const unavailable=node("div","galvik-power live-watch-unavailable");
  unavailable.append(galvikSprite("combat"),node("strong","","Watch fight"),node("small","","No encounter"));
  watchSlot.append(unavailable);observationBar.append(watchSlot);
  let watchLabelBeforeMount="";
  const watchCaption=node("small","","3D arena");
  const wallTargets=node("div","galvik-wall-targets");interventionContext.append(wallTargets);
  let selectedPower:GalvikSprite="freeze";let wallSignature="";
  function castWall(id:PilotWallId){
    if(!session.isActive||viewer.liveMapFloor!==1||selectedPower!=="wall")return;
    detailStatus.textContent=store.castWallbreaker(1,id);wallSignature="";syncWalls();
  }
  root.addEventListener("galvik-wall-target",e=>castWall((e as CustomEvent<PilotWallId>).detail));
  function syncWalls(){
    const active=session.isActive&&selectedPower==="wall"&&viewer.liveMapFloor===1;
    wallTargets.hidden=!active;if(!active)return;
    const layout=liveExpeditionLayout(store.state,1);
    const remaining=layout.pilot!.walls.filter(w=>tileAt(layout,w.x,w.z)==="wall");
    const busy=store.state.liveDungeon.combats.some(c=>c.encounter.floor===1);
    const signature=remaining.map(w=>w.id).join(",")+":"+busy;
    if(signature===wallSignature)return;wallSignature=signature;
    wallTargets.replaceChildren(...remaining.map(w=>{const b=node("button","live-context-tab",w.id==="crypt-shortcut"?"Open crypt shortcut":"Break relic seal");b.type="button";b.disabled=busy;b.addEventListener("click",()=>castWall(w.id));return b;}));
    if(!remaining.length)wallTargets.append(node("small","","All seals broken."));
    else if(busy)wallTargets.append(node("small","","Wait until the floor battle is settled."));
    else wallTargets.append(node("small","","Choose a seal here or click its gold marker on the map."));
  }
  const powerButtons:HTMLButtonElement[]=[];
  let contextChoice:"hero"|"power"="hero",lastSelectionRevision=-1;
  heroTab.addEventListener("click",()=>{contextChoice="hero";syncContext();});
  powerTab.addEventListener("click",()=>{contextChoice="power";syncContext();});
  function syncContext(){
    const active=session.isActive,hasHero=!heroDetail.el.hidden;
    heroTab.textContent=viewer.liveMonsterSelection?"Monster":"Hero";
    if(lastSelectionRevision!==viewer.liveHeroSelectionRevision){
      lastSelectionRevision=viewer.liveHeroSelectionRevision;
      contextChoice=hasHero?"hero":"power";
    }
    const showHero=hasHero&&(!active||contextChoice==="hero");
    contextTabs.hidden=!active||!hasHero;
    heroTab.setAttribute("aria-pressed",String(showHero));
    powerTab.setAttribute("aria-pressed",String(!showHero));
    heroContext.hidden=!showHero;
    observationContext.hidden=active||showHero;
    interventionContext.hidden=!active||showHero;
  }
  function inspectPower(button:HTMLButtonElement,name:string,sprite:GalvikSprite,description:string,active:boolean){
    for(const entry of powerButtons)entry.setAttribute("aria-pressed",String(entry===button));
    detailArt.replaceChildren(galvikSprite(sprite));detailTitle.textContent=name;detailDescription.textContent=description;
    selectedPower=sprite;wallSignature="";
    detailStatus.textContent=sprite==="wall"?"Choose a seal · no mana cost yet":active?"Active · shared world clock":"Concept only · not available";
    syncWalls();
    contextChoice="power";syncContext();
  }
  const inspectFreeze=()=>inspectPower(freeze,"Time freeze","freeze","The living dungeon stands still. Observe and plan; time resumes when you leave this state.",true);
  const freeze=action("Time freeze","freeze","Active",inspectFreeze);
  powerButtons.push(freeze);interventionBar.append(freeze);
  for(const power of planned){
    const button=action(power.name,power.sprite,power.sprite==="wall"?"Cast":"Concept",()=>inspectPower(button,power.name,power.sprite,power.description,false));
    button.title=power.sprite==="wall"?"Open an authored pilot seal":"Inspect concept — not castable";powerButtons.push(button);interventionBar.append(button);
  }

  let mounted=false,mode:LiveDungeonMode="observation",encounterSignature="";
  let lastLiveDungeon:typeof store.state.liveDungeon|null=null;
  let lastRosterFloor:number|null=null,lastRosterCount=-1;
  function mount(live:boolean){
    if(mounted===live)return;
    mounted=live;
    if(live){
      strip.move(rosterSlot);minimap.move(rail);rail.prepend(minimap.el);
      counts.move(floorInfo);heroDetail.move(heroContext);
      archive.move(observationBar);observationBar.insertBefore(history,help);
      history.classList.add("galvik-power","live-native-action");history.replaceChildren(galvikSprite("archive"),node("strong","","Archive"),node("small","","Expeditions"));
      watchLabelBeforeMount=watchOriginal();watch.move(watchSlot);watch.el.classList.add("galvik-power","live-native-action");
      watch.el.replaceChildren(galvikSprite("combat"),node("strong","","Watch fight"),watchCaption);
      controls.move(controlSlot);
    }else{
      strip.restore();minimap.restore();counts.restore();heroDetail.restore();
      history.classList.remove("galvik-power","live-native-action");history.replaceChildren(...archiveOriginal);archive.restore();
      const restoredWatch=watch.el.querySelector("strong")?(watch.el.getAttribute("aria-label")??watchLabelBeforeMount):watch.el.textContent??watchLabelBeforeMount;
      watch.el.classList.remove("galvik-power","live-native-action");watch.el.removeAttribute("aria-label");watch.el.textContent=restoredWatch;watch.restore();controls.restore();
      controlSlot.hidden=true;help.setAttribute("aria-expanded","false");encounterSignature="";lastLiveDungeon=null;
      lastRosterFloor=null;lastRosterCount=-1;lastSelectionRevision=-1;contextChoice="hero";setFilter("all");
    }
  }
  function applyMode(next:LiveDungeonMode){
    if(mode===next)return;
    mode=next;
    const active=mode==="intervention";
    if(active){inspectFreeze();contextChoice=heroDetail.el.hidden?"power":"hero";}
    else contextChoice="hero";
    controlSlot.hidden=true;help.setAttribute("aria-expanded","false");
    headline.textContent=active?"The Power of Galvik":"The Living Dungeon";
    subtitle.textContent=active?"Divine intervention":"Observation";
    statusText.textContent=active?"Time frozen":"Time flowing";
    statusArt.replaceChildren(galvikSprite(active?"freeze":"eye"));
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
    if(!live)relicDialog.close();else{
      const count="Relics "+UNIQUE_RELICS.filter(d=>ownsRelic(store.state,d.id)).length+"/"+UNIQUE_RELICS.length;
      if(relicCount.textContent!==count)relicCount.textContent=count;relicDialog.sync();
    }
    toggle.disabled=!active&&!canEnter();
    observationBar.hidden=active;
    interventionBar.hidden=!active;
    if(live){syncContext();syncWalls();const max=galvikManaCapacity(store.state);const text=max+" / "+max;const value=manaLabel.querySelector("small")!;if(value.textContent!==text)value.textContent=text;manaTrack.setAttribute("aria-valuemax",String(max));manaTrack.setAttribute("aria-valuenow",String(max));}
    syncTutorial();
    if(!live||floor===null)return;
    syncRecovery();syncMonsters();
    const frame=viewer.liveMapFrame;
    if(frame&&(lastRosterFloor!==floor||lastRosterCount!==frame.heroes.length)){
      lastRosterFloor=floor;lastRosterCount=frame.heroes.length;
      rosterTitle.textContent="Heroes on floor "+String(floor).padStart(2,"0")+" ("+frame.heroes.length+")";
    }
    const focusText=root.querySelector("#dungeon-focus")?.textContent??"";
    if(focus.textContent!==focusText)focus.textContent=focusText;
    unavailable.hidden=watch.el.hidden===false;
    const state=store.state;
    if(lastLiveDungeon===state.liveDungeon)return;
    lastLiveDungeon=state.liveDungeon;
    const entries=state.liveDungeon.combats.map(f=>({id:f.id,floor:f.encounter.floor,name:f.encounter.featureId,ids:f.heroIds}));
    const boss=state.liveDungeon.partyBossCombat;
    const list=[...entries,...(boss?[{id:boss.id,floor:10 as const,name:"Cave Troll",ids:boss.heroIds}]:[])];
    const signature=JSON.stringify(list);
    if(signature===encounterSignature)return;
    encounterSignature=signature;encounterTitle.textContent="Active encounters ("+list.length+")";
    const old=new Map([...fights.querySelectorAll<HTMLButtonElement>("button[data-fight-id]")].map(b=>[b.dataset.fightId,b]));
    const wanted:HTMLElement[]=[];
    for(const f of list){
      const key=JSON.stringify(f);let row=old.get(f.id);
      if(!row||row.dataset.identity!==key){
        row=node("button","galvik-encounter");row.type="button";row.dataset.fightId=f.id;row.dataset.identity=key;
        const hero=state.adventurers.find(h=>h.id===f.ids[0]);
        if(hero)row.append(renderHeroPortrait(hero));else row.append(galvikSprite("summon"));
        const info=node("span","galvik-encounter-info");
        info.append(node("strong","","Floor "+String(f.floor).padStart(2,"0")+" · "+f.name.replace(/[-_]/g," ")),node("small","",f.ids.length+" adventurer"+(f.ids.length===1?"":"s")+" in combat"));
        row.append(info);row.addEventListener("click",()=>viewer.focusLiveMapEncounter(f.floor as NonNullable<DungeonViewer["liveMapFloor"]>,f.id));
      }
      wanted.push(row);
    }
    if(!wanted.length)wanted.push(node("p","","No active encounters."));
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
