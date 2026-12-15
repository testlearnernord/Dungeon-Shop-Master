import type {AdventurerState} from "./adventurers.ts";
import type {DungeonDecisionReason,HeroFloorAction} from "./dungeonDecisions.ts";
import type {DungeonThreatAction} from "./dungeonThreatDecisions.ts";
import type {SpatialDungeonHeroProgress} from "./spatialDungeonExploration.ts";

/** Short-lived observations of committed steps. Keyed by the exact immutable
 * progress object, so neither replays nor a reloaded campaign inherit speech. */
export interface StepObservation {
  tick:number;
  loot?:ReturnType<typeof receivedTreasure>;
  warning?:"detour"|"cross";
  action?:DungeonThreatAction;
  sighted?:boolean;
  rally?:string;
  reason?:DungeonDecisionReason;
  changed:boolean;
  survivedAtOne?:boolean;
  joined?:boolean;
  needsPractice?:boolean;
  shortOnGold?:boolean;
  intended?:HeroFloorAction;
  companions:readonly string[];
}
const observations=new WeakMap<SpatialDungeonHeroProgress,StepObservation>();
export function observeStep(site:SpatialDungeonHeroProgress,fact:StepObservation):void{
  observations.set(site,fact);
}
export function stepObservation(site:SpatialDungeonHeroProgress,tick:number):StepObservation|undefined{
  const fact=observations.get(site);
  return fact&&tick>=fact.tick&&tick-fact.tick<50?fact:undefined;
}

/** Party chest counters and shared gold cannot identify the item recipient. */
export function receivedTreasure(before:AdventurerState,after:AdventurerState){
  const gear=after.equipment.weapon;
  if(gear&&gear!==before.equipment.weapon){
    if(gear.endsWith("Staff"))return "staff";
    if(gear.endsWith("Spear"))return "spear";
    return "sword";
  }
  if(!before.inventory.healing&&after.inventory.healing&&before.health<before.stats.maxHealth)return "herb";
  if(after.equipment.armor!==before.equipment.armor)return "vest";
  const {finds={}}=after.inventory;
  const gained=(Object.keys(finds) as (keyof typeof finds)[]).filter(key=>
    (finds[key]??0)>(before.inventory.finds?.[key]??0));
  if(gained.includes("spear")&&after.role==="healer")return "wrong-spear";
  if(gained.includes("staff")||gained.includes("forged-staff"))
    return gear?.endsWith("Staff")?"spare-staff":after.role!=="healer"?"wrong-staff":undefined;
  if(after.gold>before.gold&&after.inventory.healing===before.inventory.healing&&gained.length===1&&gained[0]==="coal"&&before.inventory.bread===after.inventory.bread)return "coal";
  return undefined;
}
