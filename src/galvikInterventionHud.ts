import "./galvikInterventionHud.css";
import type {DungeonViewer} from "./game/dungeonViewer.ts";
import type {GameStore} from "./game/gameStore.ts";
import type {WorldClockPacer} from "./game/worldClockPacer.ts";
import {GalvikInterventionSession} from "./game/galvikInterventionSession.ts";
import {selectLiveFloorSpectatorFrame} from "./game/liveFloorSpectator.ts";
import {heroProgression} from "./game/heroProgression.ts";
import {renderHeroPortrait} from "./heroCard.ts";

const planned=["Wallbreaker","Treasure","Disarm","Summon","Decoy","Sanctuary"] as const;
function node<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,label?:string):HTMLElementTagNameMap[K]{
  const el=document.createElement(tag);el.className=cls;
  if(label!==undefined)el.textContent=label;
  return el;
}

/** One live-map overlay, not an additional Babylon scene or simulation. */
export function setupGalvikInterventionHud(
  viewer:DungeonViewer,store:GameStore,clock:WorldClockPacer,canEnter:()=>boolean,
){
  const session=new GalvikInterventionSession(clock);
  const root=document.querySelector<HTMLElement>("#dungeon-hud")!;
  const toolbar=root.querySelector<HTMLElement>(".dungeon-toolbar")!;
  const actions=root.querySelector<HTMLElement>(".dungeon-actions")!;
  const title=node("div","galvik-title","THE POWER OF GALVIK · DIVINE INTERVENTION");
  const frozen=node("strong","galvik-frozen","Ⅱ TIME FROZEN");
  const enter=node("button","galvik-enter","The Power of Galvik");
  const leave=node("button","galvik-leave","Return to observation");
  enter.type=leave.type="button";
  toolbar.firstElementChild!.prepend(title);
  actions.prepend(frozen,leave,enter);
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
  const current=node("div","galvik-current","TIME FREEZE · prototype");
  const future=node("div","galvik-future");
  for(const name of planned){
    const button=node("button","",name);button.type="button";button.disabled=true;
    button.title="Not implemented yet";future.append(button);
  }
  powers.append(current,future,node("small","galvik-note","Mana and additional powers are not enabled in this prototype."));
  root.append(roster,encounters,powers);
  let previousState:typeof store.state|null=null;
  let previousFloor:number|null=null;
  const available=()=>viewer.galvikFloor!==null&&canEnter();
  function sync(){
    session.sync(available());
    const active=session.isActive;
    enter.hidden=active||!available();
    leave.hidden=frozen.hidden=title.hidden=roster.hidden=encounters.hidden=powers.hidden=!active;
    root.classList.toggle("galvik-intervention",active);
    const floor=viewer.galvikFloor;
    if(!active||floor===null){previousState=null;previousFloor=null;return;}
    const state=store.state;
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
      row.append(renderHeroPortrait(hero),info);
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
      const row=node("button","galvik-encounter","Floor "+String(f.floor).padStart(2,"0")+" · "+f.name+" · "+f.ids.length+" heroes");
      row.type="button";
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
