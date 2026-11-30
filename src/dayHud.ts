import { GameStore,type StoreProfiler } from "./game/gameStore";
import {heroProgression} from "./game/heroProgression.ts";
import { type VisitorSnapshot } from "./game/npcVisitors";
import { heroDisplayNames } from "./game/heroIdentity.ts";
import {goldIcon} from "./uiIcons.ts";
import {liveRosterCards,rosterActivityLabel} from "./game/heroCardView.ts";

export function setupDayHud(
  canvas: HTMLCanvasElement,
  store: GameStore,
  onVisitorsChanged: (current: readonly VisitorSnapshot[], previous: readonly VisitorSnapshot[]) => void = () => {},
  onConfirmedDay: () => void = () => {},
  profiler?:StoreProfiler,
): {endDayFromBed:()=>void;setResting(active:boolean):void} {
  let resting=false;
  const day = document.querySelector<HTMLElement>("#day");
  const roster = document.querySelector<HTMLUListElement>("#adventurer-roster");
  const visitors = document.querySelector<HTMLElement>("#shop-visitors");
  const population = document.querySelector<HTMLElement>("#population-summary");
  if (!day || !roster || !visitors || !population) {
    throw new Error("The day clock HUD must exist before the game starts.");
  }

  const snapshotVisitors = (): readonly VisitorSnapshot[] => {
    const state = store.state;
     const names = heroDisplayNames(state.adventurers);
    return state.adventurers.filter(({ status }) => status !== "dead").map(hero => ({
      id:hero.id, name:hero.name, role:hero.role, level:hero.level,
      status:hero.status, equipment:hero.equipment, gold:hero.gold, health:hero.health,
      maxHealth:heroProgression(hero).maxHealth,
      displayName: names.get(hero.id) ?? hero.name,
      // Every customer shares Galvik's one physical cursed threshold.
      entranceGate:"portal" as const,
    }));
  };
  let previousVisitors: readonly VisitorSnapshot[] = [];
  const render = (): void => {
    const state = store.state;
    day.textContent = `Day ${state.day}`;
    const active=liveRosterCards(state,"active");
    const atShop=active.filter(hero=>hero.status==="at-shop"||hero.status==="departing");
    const fallen=state.adventurers.filter(h=>h.status==="dead").length;
    population.textContent="Adventurers: "+active.length+" active · "+fallen+" fallen";
    population.dataset.short=active.length+" active";
    population.setAttribute("aria-label",population.textContent);
    visitors.textContent="Shop visitors ("+atShop.length+"): "+
      (atShop.map(hero=>hero.name).join(", ")||"none");
    visitors.dataset.short=atShop.length+" in shop";
    visitors.title=visitors.textContent;
    visitors.setAttribute("aria-label",visitors.textContent);
    roster.replaceChildren(...active.map(hero=>{
      const entry=document.createElement("li");
      entry.dataset.adventurerId=hero.id;entry.dataset.status=hero.status;
      const summary=document.createElement("span");
      summary.className="hero-summary";
      summary.textContent=hero.name+" · "+hero.role+" · "+
        (hero.floor===null?"":("F"+hero.floor+" · "))+rosterActivityLabel(hero)+
        " · HP "+Math.round(hero.health??0)+"/"+hero.maxHealth;
      entry.append(summary);
      const current=state.adventurers.find(h=>h.id===hero.id);
      if(current?.status==="at-shop"){
        const cash=document.createElement("span");cash.className="hero-gold";
        cash.setAttribute("aria-label",current.gold+" gold");
        cash.append(goldIcon(),document.createTextNode(" "+current.gold+"g"));entry.append(cash);
      }
      return entry;
    }));
  };

  // This is only DOM painting. Never defer the visitor snapshots below:
  // they reconcile physical NPCs and are part of the shared tick path.
  function paint():void{
    if(resting)return;
    if(profiler)profiler("hud-day-render",render);
    else render();
  }

  let previousAdventurers = store.state.adventurers;
  let previousDay=store.state.day;
  store.subscribe(() => {
    const state=store.state;
    if (state.adventurers !== previousAdventurers) {
      const refreshVisitors=()=>{
        const currentVisitors=snapshotVisitors();
        onVisitorsChanged(currentVisitors,previousVisitors);
        previousVisitors=currentVisitors;
      };
      if(profiler)profiler("hud-visitor-reconcile",refreshVisitors);
      else refreshVisitors();
    }
    if(state.day!==previousDay||state.adventurers!==previousAdventurers){
      previousDay=state.day;
      previousAdventurers=state.adventurers;
      paint();
    }
  });
  paint();
  const initialVisitors = snapshotVisitors();
  onVisitorsChanged(initialVisitors, previousVisitors);
  previousVisitors = initialVisitors;
  return {
    setResting(active){
      if(active===resting)return;
      resting=active;
      if(!active)paint();
    },
    // Only the bed controller invokes this. The modal controls navigation
    // after settlement; neither navigation nor replay can trigger another day.
    endDayFromBed(){
      store.endDay();
      onConfirmedDay();
    },
  };
}
