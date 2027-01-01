import type {GameState} from "../src/game/gameState.ts";
import {surveyorPlanSource} from "../src/game/dungeonDiscovery.ts";
import {resolveDungeonSite} from "../src/game/dungeonRegeneration.ts";
import {buybackAtChest} from "../src/game/dungeonBuyback.ts";
import {BUYBACK_DOCK} from "../src/game/buybackChestPlacement.ts";

/** Explicit post-discovery test setup: canonical resolved chest provenance,
 * real existing visitor and the production paid transfer. Never relax
 * campaign validation or use a runtime unlock bypass. */
export function withPurchasedSurveyorPlan(state:GameState):GameState{
  if((state.uniqueRelics??[]).some(r=>r.id==="surveyor-plan"&&r.status==="purchased"))return state;
  if((state.uniqueRelics??[]).some(r=>r.id==="surveyor-plan"))throw Error("Expected an unclaimed discovery fixture");
  const source=surveyorPlanSource(state.seed);
  const hero=state.adventurers.find(h=>h.status==="at-shop"&&h.floor==="shop"&&h.health>0);
  if(!hero)throw Error("Fixture requires a living shop visitor");
  const prior=state.dungeonWorlds.find(w=>w.floor===source.floor);
  if(prior)throw Error("Fixture requires an untouched discovery floor");
  const staged:GameState={...state,shopEconomy:{...state.shopEconomy,buybackReserve:0},
    uniqueRelics:[...(state.uniqueRelics??[]),{id:"surveyor-plan",status:"carried",heroId:hero.id,cycle:0,foundDay:state.day}],
    dungeonWorlds:[...state.dungeonWorlds,{floor:source.floor,world:{
      heroes:[],resolvedFeatureIds:[source.siteId],
      siteCycles:resolveDungeonSite([],source.siteId,state.day),
    }}].sort((a,b)=>a.floor-b.floor),
  };
  const bought=buybackAtChest(staged,hero.id,BUYBACK_DOCK);
  if(!bought.uniqueRelics?.some(r=>r.id==="surveyor-plan"&&r.status==="purchased"))throw Error("Fixture purchase was rejected");
  return {...bought,shopEconomy:{...state.shopEconomy,balance:bought.shopEconomy.balance}};
}
