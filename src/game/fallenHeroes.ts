import type {AdventurerState} from "./adventurers.ts";
import type {SpatialDungeonPartyTick,SpatialDungeonFloor} from "./spatialDungeonExploration.ts";
import type {SurveyorPlan} from "./dungeonDiscovery.ts";
import {MATERIAL_ITEMS,ECONOMY} from "./economy.ts";
import {GEAR_BY_ITEM,needsGearUpgrade} from "./gearCatalog.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "./dungeonPacing.ts";

export const REMAINS_LOOT_TICKS=2*DUNGEON_STEP_INTERVAL_TICKS;
/** #577: frozen at campaign start. Keep transfer logic for a possible future unlock. */
export const AUTONOMOUS_HERO_REMAINS_RECOVERY:boolean=false;

export interface FallenHero {
  readonly heroId:string;
  readonly floor:SpatialDungeonFloor;
  readonly x:number;
  readonly z:number;
  readonly day:number;
  /** One exclusive physical search, saved across viewing and reloads. */
  readonly search?:{readonly heroId:string;readonly startedTick:number};
}

/** Cancel legacy in-flight searches without moving any possessions. */
export function cancelFallenHeroSearches(fallen:readonly FallenHero[]):readonly FallenHero[]{
  if(!fallen.some(body=>body.search))return fallen;
  return fallen.map(body=>{if(!body.search)return body;const {search:_,...rest}=body;return rest;});
}

/** Death settlement, not a render event or a retained replay lookup.
 * The last real death step locates the remains even after tape expiry. */
export function recordFallenHeroes(
  existing:readonly FallenHero[],result:SpatialDungeonPartyTick,day:number,
):readonly FallenHero[]{
  let next=existing;
  for(const entry of result.ticks){
    if(entry.adventurer.status!=="dead"||entry.adventurer.health!==0||
      next.some(f=>f.heroId===entry.adventurer.id))continue;
    const death=[...entry.replay.steps].reverse().find(s=>s.action==="death"&&s.hp===0);
    if(!death||entry.replay.floor>9)continue;
    next=[...next,{heroId:entry.adventurer.id,floor:entry.replay.floor,
      x:death.x,z:death.z,day}];
  }
  return next;
}

/** The dead roster remains the sole owner of unclaimed possessions.
 * Recover only from the actual occupied tile, never copy or roll new loot.
 * Supplies refill existing targets; recovered and replaced gear is carried
 * in the existing finds inventory until a real merchant transaction. */
export function recoverFallenAt(
  fallen:readonly FallenHero[],roster:ReadonlyMap<string,AdventurerState>,
  hero:AdventurerState,point:{x:number;z:number},plan:SurveyorPlan|null,
):{hero:AdventurerState;plan:SurveyorPlan|null;deceased:readonly AdventurerState[]}{
  const deceased:AdventurerState[]=[];
  if(hero.status!=="exploring"||hero.health<=0||typeof hero.floor!=="number")
    return {hero,plan,deceased};
  for(const body of fallen.filter(f=>f.floor===hero.floor&&f.x===point.x&&f.z===point.z)
    .sort((a,b)=>a.heroId.localeCompare(b.heroId))){
    if(body.search&&body.search.heroId!==hero.id)continue;
    const dead=roster.get(body.heroId);
    if(!dead||dead.status!=="dead"||dead.health!==0)continue;
    const gold=Math.min(dead.gold,Number.MAX_SAFE_INTEGER-hero.gold);
    const finds={...hero.inventory.finds},remaining={...dead.inventory.finds};
    let capacity=1000-Object.values(finds).reduce((sum,n)=>sum+(n??0),0);
    let changed=gold>0;
    for(const item of MATERIAL_ITEMS){
      const count=Math.max(0,Math.min(capacity,remaining[item.id]??0));
      if(!count)continue;
      finds[item.id]=(finds[item.id]??0)+count;
      capacity-=count;
      const left=(remaining[item.id]??0)-count;
      if(left)remaining[item.id]=left;else delete remaining[item.id];
      changed=true;
    }
    if(plan?.status==="carried"&&plan.heroId===dead.id)
      plan={...plan,heroId:hero.id};
    const bread=Math.min(dead.inventory.bread,Math.max(0,ECONOMY.breadTarget-hero.inventory.bread));
    const healing=Math.min(dead.inventory.healing,Math.max(0,ECONOMY.healingTarget-hero.inventory.healing));
    const overflowBread=Math.max(0,Math.min(remaining.bread??0,ECONOMY.breadTarget-hero.inventory.bread-bread));
    const overflowHerbs=Math.max(0,Math.min(remaining["healing-herb"]??0,ECONOMY.healingTarget-hero.inventory.healing-healing));
    for(const [id,count] of [["bread",overflowBread],["healing-herb",overflowHerbs]] as const){
      if(!count)continue;
      const left=(remaining[id]??0)-count;
      if(left)remaining[id]=left;else delete remaining[id];
      changed=true;
    }
    const equipment={...hero.equipment},leftEquipment={...dead.equipment};
    for(const [id] of Object.entries(GEAR_BY_ITEM)){
      const itemId=id as keyof typeof GEAR_BY_ITEM;
      const count=Math.max(0,Math.min(capacity,remaining[itemId]??0));
      if(!count)continue;
      finds[itemId]=(finds[itemId]??0)+count;
      capacity-=count;
      const left=(remaining[itemId]??0)-count;
      if(left)remaining[itemId]=left;else delete remaining[itemId];
      changed=true;
    }
    for(const slot of ["weapon","armor"] as const){
      const entry=Object.entries(GEAR_BY_ITEM).find(([,gear])=>gear.name===dead.equipment[slot]&&gear.slot===slot);
      if(!entry)continue;
      const id=entry[0] as keyof typeof GEAR_BY_ITEM;
      const upgrade=needsGearUpgrade(hero.role,equipment,id);
      const old=Object.entries(GEAR_BY_ITEM).find(([,gear])=>gear.name===equipment[slot]);
      const carried=upgrade?old?.[0] as keyof typeof GEAR_BY_ITEM|undefined:id;
      if(upgrade&&equipment[slot]&&!old)continue;
      if(carried&&capacity<1)continue;
      if(carried){finds[carried]=(finds[carried]??0)+1;capacity--;}
      if(upgrade)equipment[slot]=entry[1].name;
      leftEquipment[slot]=null;
      changed=true;
    }
    if(!changed&&!bread&&!healing)continue;
    hero={...hero,gold:hero.gold+gold,equipment,inventory:{...hero.inventory,finds,
      bread:hero.inventory.bread+bread+overflowBread,healing:hero.inventory.healing+healing+overflowHerbs}};
    deceased.push({...dead,gold:dead.gold-gold,equipment:leftEquipment,inventory:{...dead.inventory,finds:remaining,
      bread:dead.inventory.bread-bread,healing:dead.inventory.healing-healing}});
  }
  return {hero,plan,deceased};
}
