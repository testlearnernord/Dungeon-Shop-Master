import "./galvikInterventionHud.css";
import type {DungeonViewer} from "./game/dungeonViewer.ts";
import type {GameStore} from "./game/gameStore.ts";
import type {WorldClockPacer} from "./game/worldClockPacer.ts";
import {GalvikInterventionSession} from "./game/galvikInterventionSession.ts";
import {selectLiveFloorSpectatorFrame} from "./game/liveFloorSpectator.ts";
import {heroProgression} from "./game/heroProgression.ts";
import {renderHeroPortrait} from "./heroCard.ts";

import {galvikSprite,type GalvikSprite} from "./galvikPowerSprites.ts";

// Prototype only: no spending, regeneration, save schema or gameplay economy yet.
const GALVIK_MANA_MAX=100;
const GALVIK_MANA_CURRENT=GALVIK_MANA_MAX;
const planned:readonly {name:string;sprite:GalvikSprite;description:string}[]=[
  {name:"Wallbreaker",sprite:"wall",description:"A possible way to open a passage through stone."},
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

/** One live-map overlay, not an additional Babylon scene or simulation. */
export function setupGalvikInterventionHud(
  viewer:DungeonViewer,store:GameStore,clock:WorldClockPacer,canEnter:()=>boolean,
  onModeChanged:(active:boolean)=>void=()=>{},
){
  const session=new GalvikInterventionSession(clock);
  const root=document.querySelector<HTMLElement>("#dungeon-hud")!;
  const toolbar=root.querySelector<HTMLElement>(".dungeon-toolbar")!;
  const actions=root.querySelector<HTMLElement>(".dungeon-actions")!;
  const title=node("div","galvik-title");
  const heading=node("div","galvik-heading");heading.append(node("strong","","The Power of Galvik"),node("small","","Divine intervention"));
  title.append(galvikSprite("eye"),heading);
  const frozen=node("div","galvik-frozen");frozen.append(galvikSprite("freeze"),node("strong","","Time frozen"));
  const mana=node("div","galvik-mana");const manaCopy=node("div","galvik-mana-copy");
  const manaLabel=node("div","galvik-mana-label");manaLabel.append(node("strong","","Mana"),node("small","galvik-mana-value",GALVIK_MANA_CURRENT+" / "+GALVIK_MANA_MAX));
  const manaTrack=node("div","galvik-mana-track");
  manaTrack.setAttribute("role","progressbar");manaTrack.setAttribute("aria-label","Mana");
  manaTrack.setAttribute("aria-valuemin","0");manaTrack.setAttribute("aria-valuemax",String(GALVIK_MANA_MAX));manaTrack.setAttribute("aria-valuenow",String(GALVIK_MANA_CURRENT));
  manaTrack.title="Prototype: mana is not consumed yet";
  const manaFill=node("div","galvik-mana-fill");manaFill.style.width=(100*GALVIK_MANA_CURRENT/GALVIK_MANA_MAX)+"%";manaTrack.append(manaFill);
  manaCopy.append(manaLabel,manaTrack);mana.append(galvikSprite("crystal"),manaCopy);
  const veil=node("div","galvik-veil");veil.setAttribute("aria-hidden","true");
  veil.append(node("div","galvik-veil-ring"),node("div","galvik-veil-pulse"));
  root.prepend(veil);
  const enter=node("button","galvik-enter","The Power of Galvik");
  const leave=node("button","galvik-leave","Return to observation");
  enter.type=leave.type="button";
  toolbar.firstElementChild!.prepend(title);
  actions.prepend(mana,frozen,leave,enter);
  enter.prepend(galvikSprite("eye"));
  const roster=node("aside","galvik-panel galvik-roster");
  const rosterTitle=node("h3","","Heroes on floor");
  const heroes=node("div","galvik-list");
  roster.append(rosterTitle,heroes);
  const encounters=node("aside","galvik-panel galvik-encounters");
  const encounterTitle=node("h3","","Active encounters");
  const fights=node("div","galvik-list");
  encounters.append(encounterTitle,fights);
  const powers=node("section","galvik-panel galvik-powers");
  powers.setAttribute("aria-label","Galvik powers");
  const current=node("button","galvik-power galvik-power-current");current.type="button";
  current.append(galvikSprite("freeze"),node("strong","","Time freeze"),node("small","","Active"));
  const future=node("div","galvik-future");
  const detail=node("aside","galvik-panel galvik-detail");
  const detailTitle=node("h3","","Time freeze");
  const detailDescription=node("p","","The living dungeon stands still. Observe and plan; time resumes when you leave this state.");
  const detailStatus=node("small","galvik-detail-status","Active · shared world clock");
  const detailArt=node("div","galvik-detail-art");detailArt.append(galvikSprite("freeze"));
  detail.append(detailArt,detailTitle,detailDescription,detailStatus);
  const buttons:HTMLButtonElement[]=[current];
  function inspectPower(button:HTMLButtonElement,name:string,sprite:GalvikSprite,description:string,active:boolean){
    for(const entry of buttons)entry.setAttribute("aria-pressed",String(entry===button));
    detailArt.replaceChildren(galvikSprite(sprite));detailTitle.textContent=name;detailDescription.textContent=description;
    detailStatus.textContent=active?"Active · shared world clock":"Concept only · not available";
  }
  const inspectFreeze=()=>inspectPower(current,"Time freeze","freeze","The living dungeon stands still. Observe and plan; time resumes when you leave this state.",true);
  current.addEventListener("click",inspectFreeze);
  for(const power of planned){
    const button=node("button","galvik-power");button.type="button";
    button.append(galvikSprite(power.sprite),node("strong","",power.name),node("small","","Concept"));
    button.title="Inspect concept — not castable";
    button.addEventListener("click",()=>inspectPower(button,power.name,power.sprite,power.description,false));
    future.append(button);buttons.push(button);
  }
  powers.append(current,future);
  const rail=node("div","galvik-right-rail");
  const minimap=root.querySelector<HTMLElement>(".dungeon-minimap-panel")!;
  const minimapParent=minimap.parentNode!;
  const minimapAnchor=document.createComment("Galvik minimap placement");minimapParent.insertBefore(minimapAnchor,minimap);
  rail.append(encounters,detail);
  root.append(roster,rail,powers);
  let presented=false;
  let previousState:typeof store.state|null=null;
  let previousFloor:number|null=null;
  const available=()=>viewer.galvikFloor!==null&&canEnter();
  function sync(){
    session.sync(available());
    const active=session.isActive;
    enter.hidden=active||!available();
    leave.hidden=frozen.hidden=title.hidden=mana.hidden=roster.hidden=rail.hidden=powers.hidden=!active;
    root.classList.toggle("galvik-intervention",active);
    document.body.classList.toggle("galvik-power-active",active);
    if(presented!==active){
      presented=active;
      if(active){rail.prepend(minimap);inspectFreeze();}
      else minimapParent.insertBefore(minimap,minimapAnchor.nextSibling);
      onModeChanged(active);
    }
    const floor=viewer.galvikFloor;
    if(!active||floor===null){previousState=null;previousFloor=null;return;}
    const state=store.state;
    if(previousFloor!==floor)viewer.fitGalvikMap(true);
    if(previousState===state&&previousFloor===floor)return;
    previousState=state;previousFloor=floor;
    const view=selectLiveFloorSpectatorFrame(state,floor);
    const list=view?.heroes??[];
    rosterTitle.textContent="Heroes on floor "+String(floor).padStart(2,"0")+" ("+list.length+")";
    heroes.replaceChildren();
    for(const hero of list){
      const row=node("button","galvik-hero");row.type="button";
      const info=node("div","galvik-hero-info");
      const max=heroProgression(hero).maxHealth;
      const meter=node("progress","galvik-hp");meter.max=Math.max(1,max);meter.value=Math.max(0,hero.health);
      meter.setAttribute("aria-label",hero.name+" health");
      info.append(node("strong","",hero.name+" · Lv "+hero.level),
        node("small","",hero.role+" · "+hero.activity+(hero.partyId?" · Party":" · Solo")),
        meter,node("small","",Math.ceil(hero.health)+" / "+max+" HP"));
      const dot=node("span","galvik-hero-dot");dot.dataset.activity=hero.activity;
      row.append(dot,renderHeroPortrait(hero),info);
      row.addEventListener("click",()=>viewer.focusGalvikHero(floor,hero.id));
      heroes.append(row);
    }
    if(!list.length)heroes.append(node("p","","No adventurers on this floor."));
    const entries=state.liveDungeon.combats.map(f=>({
      floor:f.encounter.floor,name:f.encounter.featureId,ids:f.heroIds,
    }));
    const boss=state.liveDungeon.partyBossCombat;
    const all=[...entries,...(boss?[{floor:10 as const,name:"Cave Troll",ids:boss.heroIds}]:[])];
    encounterTitle.textContent="Active encounters ("+all.length+")";
    fights.replaceChildren();
    for(const f of all){
      const row=node("button","galvik-encounter");row.type="button";
      const hero=state.adventurers.find(h=>h.id===f.ids[0]);
      if(hero)row.append(renderHeroPortrait(hero));else row.append(galvikSprite("summon"));
      const text=node("div","galvik-encounter-info");
      text.append(node("strong","","Floor "+String(f.floor).padStart(2,"0")+" · "+f.name.replace(/[-_]/g," ")),node("small","",f.ids.length+" adventurer"+(f.ids.length===1?"":"s")+" in combat"));
      row.append(text);
      row.addEventListener("click",()=>{viewer.focusGalvikHero(f.floor as NonNullable<DungeonViewer["galvikFloor"]>,f.ids[0]??null);sync();});
      fights.append(row);
    }
    if(!all.length)fights.append(node("p","","No active encounters."));
  }
  enter.addEventListener("click",()=>{
    if(!session.enter(available()))return;
    const floor=viewer.galvikFloor;
    if(floor!==null)viewer.focusGalvikHero(floor,null);
    sync();leave.focus();
  });
  leave.addEventListener("click",()=>{session.exit();sync();enter.focus();});
  sync();
  return {sync};
}
