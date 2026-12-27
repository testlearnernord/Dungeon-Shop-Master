// Branch a short, unscripted window from a diagnostic state. No shop commands
// are injected after capture. This never writes back into the campaign.
import {readFileSync} from "node:fs";
import {GameStore} from "../../src/game/gameStore.ts";
import {generateExpeditionLayout} from "../../src/game/dungeonLayout.ts";
import {dungeonSiteCooldownTicks} from "../../src/game/dungeonRegeneration.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "../../src/game/dungeonPacing.ts";
import {lastWorldTickOfDay} from "../../src/game/worldClock.ts";

const state=JSON.parse(readFileSync(process.argv[2],"utf8"));
const floor=Number(process.argv[3]??1);
const intervals=120;
const firstTick=state.worldClock.tick;
if(firstTick+intervals*DUNGEON_STEP_INTERVAL_TICKS>lastWorldTickOfDay(state.day))
  throw Error("Observation window would cross dawn");
const store=new GameStore(state);
const world=()=>store.state.dungeonWorlds.find(w=>w.floor===floor).world;
const layout=generateExpeditionLayout(state.seed,floor,world().openedWalls,
  state.galvik.ebbUntil>firstTick,state.galvik.lumenUntil>firstTick,world().terrain);
const sites=layout.features.filter(f=>world().resolvedFeatureIds.includes(f.id)).map(f=>{
  const record=world().siteCycles?.find(c=>c.id===f.id);
  return {id:f.id,x:f.x,z:f.z,startCycle:record?.cycle,
    dueTick:record?.resolvedTick===undefined?null:record.resolvedTick+dungeonSiteCooldownTicks(layout,f),
    occupied:0,firstVacant:null};
});
const heroes=state.adventurers.flatMap(h=>{
  if(h.health<=0||h.floor!==floor||h.status!=="exploring")return [];
  const target=state.liveDungeon.plans.find(p=>p.heroId===h.id&&p.floor===floor)?.surveyTarget;
  const site=sites.find(s=>s.x===target?.x&&s.z===target?.z);
  return site?[{id:h.id,site:site.id,path:[]}]:[];
});
for(let i=0;i<=intervals;i++){
  if(i)store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  const active=new Set(store.state.adventurers.filter(h=>
    h.health>0&&h.floor===floor&&h.status==="exploring").map(h=>h.id));
  const present=world().heroes.filter(h=>active.has(h.heroId));
  for(const s of sites){
    if(present.some(h=>h.x===s.x&&h.z===s.z))s.occupied++;
    else s.firstVacant??=i;
  }
  for(const h of heroes){
    const p=present.find(k=>k.heroId===h.id);
    h.path.push(p?[p.x,p.z].join(","):null);
  }
}
for(const s of sites)s.endCycle=world().siteCycles?.find(c=>c.id===s.id)?.cycle;
const traces=heroes.map(({id,site,path})=>{
  const locations=new Set(path.filter(p=>p!==null));
  const alternating=locations.size===2&&path.every((p,i)=>p!==null&&p!==path[i-1]&&(i<2||p===path[i-2]));
  return {id,site,alternating,tiles:locations.size,first:path.slice(0,5)};
});
console.log(JSON.stringify({floor,day:state.day,firstTick,lastTick:store.state.worldClock.tick,
  observations:intervals+1,matched:traces.length,alternating:traces.filter(t=>t.alternating).length,
  sites,traces},null,2));
