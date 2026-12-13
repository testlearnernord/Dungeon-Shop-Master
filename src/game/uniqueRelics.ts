import type {GameState} from "./gameState.ts";
import type {SpatialDungeonPartyTick} from "./spatialDungeonExploration.ts";
export interface RelicDefinition {readonly id:string;readonly name:string;readonly floor:number;readonly siteId:string;readonly price:number;readonly manaCapacity:number;readonly onPickup:"none"|"fatal-lightning";readonly acquisition:"buyback"|"graveyard" }
export const UNIQUE_RELICS=[{id:"forgotten-crystal",name:"The Forgotten Crystal",floor:1,siteId:"relic-forgotten-crystal",price:12,manaCapacity:25,onPickup:"fatal-lightning",acquisition:"graveyard"}] as const satisfies readonly RelicDefinition[];
export function relicAtSite(floor:number,siteId:string):RelicDefinition|undefined{return UNIQUE_RELICS.find(r=>r.floor===floor&&r.siteId===siteId);}
export function relicDefinition(id:string):RelicDefinition|undefined{return UNIQUE_RELICS.find(r=>r.id===id);}
export type UniqueRelicId=typeof UNIQUE_RELICS[number]["id"];
export interface OwnedRelic{readonly id:UniqueRelicId;readonly status:"carried"|"purchased"|"recovered";readonly heroId:string;readonly foundDay:number;readonly foundTick?:number}
/** Single ownership, actual contact, no regeneration or ordinary loot roll. */
export function claimUniqueRelics(previous:readonly OwnedRelic[],result:SpatialDungeonPartyTick,day:number,tick?:number):readonly OwnedRelic[]{
  let next=previous;
  for(const def of UNIQUE_RELICS){
    if(next.some(r=>r.id===def.id)||!result.world.resolvedFeatureIds.includes(def.siteId))continue;
    const definition:RelicDefinition=def;
    const owner=result.ticks.filter(t=>t.replay.floor===def.floor&&
      (definition.onPickup!=="fatal-lightning"||t.adventurer.health===0&&t.adventurer.status==="dead"&&
      t.replay.steps.some(s=>s.action==="death"&&s.featureId===def.siteId))&&
      !t.replay.resolvedAtStart?.includes(def.siteId)&&t.replay.steps.some(s=>s.action==="treasure"&&s.featureId===def.siteId))
      .sort((a,b)=>a.adventurer.id.localeCompare(b.adventurer.id))[0];
    if(owner)next=[...next,{id:def.id,status:"carried",heroId:owner.adventurer.id,foundDay:day,...(tick!==undefined?{foundTick:tick}:{})}];
  }
  return next;
}
export function availableRelicOffers(state:GameState,heroId:string):readonly OwnedRelic[]{
  const hero=state.adventurers.find(h=>h.id===heroId);
  if(!state.buybackChestOpen||!hero||hero.health<=0||hero.status!=="at-shop"||hero.floor!=="shop")return [];
  return (state.uniqueRelics??[]).filter(r=>r.status==="carried"&&r.heroId===heroId&&UNIQUE_RELICS.some(raw=>{const d:RelicDefinition=raw;return d.id===r.id&&d.acquisition==="buyback"&&d.price<=state.shopEconomy.balance&&hero.gold<=Number.MAX_SAFE_INTEGER-d.price;}));
}
export function galvikManaCapacity(state:GameState):number{
  return 100+UNIQUE_RELICS.reduce((n,d)=>n+((state.uniqueRelics??[]).some(r=>r.id===d.id&&(r.status==="purchased"||r.status==="recovered"))?d.manaCapacity:0),0);
}
