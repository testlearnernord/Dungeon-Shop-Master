import type {GameState} from "./gameState.ts";
import type {SpatialDungeonPartyTick} from "./spatialDungeonExploration.ts";
import {buybackBudget} from "./economy.ts";
import {surveyorPlanSource} from "./dungeonDiscovery.ts";
export interface RelicDefinition {
 readonly id:string;readonly name:string;readonly floor:number;readonly siteId:string;
 readonly sourcePolicy:"sealed-site"|"seeded-chest";
 readonly price:number;readonly manaCapacity:number;readonly expansionTier:number;
 readonly sprite:string;readonly description:string;
 readonly onPickup:"none"|"fatal-lightning";readonly acquisition:"buyback"|"graveyard"|"either";
}
export const UNIQUE_RELICS=[
 {id:"forgotten-crystal",name:"The Forgotten Crystal",floor:1,siteId:"relic-forgotten-crystal",sourcePolicy:"sealed-site",sprite:"forgotten-crystal",description:"A cursed crystal. The first collector is slain by lightning; recover the body to claim its power.",price:0,manaCapacity:25,expansionTier:0,onPickup:"fatal-lightning",acquisition:"graveyard"},
 {id:"surveyor-plan",name:"Surveyor's Plan",floor:0,siteId:"",sourcePolicy:"seeded-chest",sprite:"surveyor-plan",description:"An ancient survey of the underground complex. Acquire it through buyback or the Graveyard to unlock further shop excavation.",price:12,manaCapacity:0,expansionTier:2,onPickup:"none",acquisition:"either"},
] as const satisfies readonly RelicDefinition[];
export type UniqueRelicId=typeof UNIQUE_RELICS[number]["id"];
export interface OwnedRelic{readonly id:UniqueRelicId;readonly status:"carried"|"purchased"|"recovered";readonly heroId:string;readonly foundDay:number;readonly foundTick?:number;readonly cycle?:number}
export function relicAtSite(floor:number,siteId:string):RelicDefinition|undefined{return UNIQUE_RELICS.find(r=>r.floor===floor&&r.siteId===siteId);}
export function relicDefinition(id:string):RelicDefinition|undefined{return UNIQUE_RELICS.find(r=>r.id===id);}
export function relicSource(def:RelicDefinition,seed:number):{floor:number;siteId:string}{
 return def.sourcePolicy==="seeded-chest"?surveyorPlanSource(seed):{floor:def.floor,siteId:def.siteId};
}
export function ownsRelic(state:GameState,id:UniqueRelicId):boolean{
 return (state.uniqueRelics??[]).some(r=>r.id===id&&(r.status==="purchased"||r.status==="recovered"));
}
export function relicExpansionTier(state:GameState):number{return Math.max(0,...UNIQUE_RELICS.filter(d=>ownsRelic(state,d.id)).map(d=>d.expansionTier));}
/** One canonical collector per source. A renewable chest can still produce
 * ordinary loot; its campaign-unique relic never respawns or changes owner
 * merely because its collector died. */
export function claimUniqueRelics(previous:readonly OwnedRelic[],result:SpatialDungeonPartyTick,day:number,tick?:number,seed?:number):readonly OwnedRelic[]{
 let next=previous;
 for(const raw of UNIQUE_RELICS){
  const def:RelicDefinition=raw;
  if(next.some(r=>r.id===def.id)||def.sourcePolicy==="seeded-chest"&&seed===undefined)continue;
  if(def.sourcePolicy==="seeded-chest"&&!result.ticks.some(t=>t.replay.floor>=5&&t.replay.steps.some(s=>s.action==="treasure")))continue;
  const source=relicSource(def,seed??0);
  if(!result.world.resolvedFeatureIds.includes(source.siteId))continue;
  const cycle=result.world.siteCycles?.find(s=>s.id===source.siteId);
  if(!cycle||cycle.resolvedDay!==day)continue;
  const owner=result.ticks.filter(t=>t.replay.floor===source.floor&&
    (def.onPickup==="fatal-lightning"?t.adventurer.health===0&&t.adventurer.status==="dead"&&t.replay.steps.some(s=>s.action==="death"&&s.featureId===source.siteId):true)&&
    !t.replay.resolvedAtStart?.includes(source.siteId)&&t.replay.steps.some(s=>s.action==="treasure"&&s.featureId===source.siteId))
    .sort((a,b)=>a.adventurer.id.localeCompare(b.adventurer.id))[0];
  if(owner)next=[...next,{id:raw.id,status:"carried",heroId:owner.adventurer.id,foundDay:day,...(tick!==undefined?{foundTick:tick}:{}),...(cycle.cycle?{cycle:cycle.cycle}:{})}];
 }
 return next;
}
export function availableRelicOffers(state:GameState,heroId:string):readonly OwnedRelic[]{
 const hero=state.adventurers.find(h=>h.id===heroId);
 if(!state.buybackChestOpen||!hero||hero.health<=0||hero.status!=="at-shop"||hero.floor!=="shop")return [];
 return (state.uniqueRelics??[]).filter(r=>r.status==="carried"&&r.heroId===heroId&&UNIQUE_RELICS.some(raw=>{const d:RelicDefinition=raw;return d.id===r.id&&d.acquisition!=="graveyard"&&d.price<=buybackBudget(state.shopEconomy)&&hero.gold<=Number.MAX_SAFE_INTEGER-d.price;}));
}
export function galvikManaCapacity(state:GameState):number{return 100+UNIQUE_RELICS.reduce((n,d)=>n+(ownsRelic(state,d.id)?d.manaCapacity:0),0);}
