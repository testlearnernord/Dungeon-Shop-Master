import type {GameState} from "./gameState.ts";
import {appendedReceipts} from "./shopRewardProjection.ts";
import {dungeonRewardTokens,type RewardToken} from "./rewardTokens.ts";
import {REMAINS_LOOT_TICKS} from "./fallenHeroes.ts";
import type {FloorRewardFeedback} from "./worldFeedProjection.ts";

/** Local visual-only rewards, not additional World Echo notices. Require a
 * real floor position and a completed physical search or healing receipt. */
export function supplementalDungeonRewards(before:GameState,after:GameState):FloorRewardFeedback[]{
  const result:FloorRewardFeedback[]=[];
  if(before.adventurers===after.adventurers)return result;
  const at=(heroId:string,tokens:readonly RewardToken[],label:string)=>{
    const hero=after.adventurers.find(h=>h.id===heroId);
    if(!hero||hero.health<=0||typeof hero.floor!=="number")return;
    const pos=after.dungeonWorlds.find(w=>w.floor===hero.floor)?.world.heroes.find(h=>h.heroId===heroId);
    if(pos&&tokens.length)result.push({heroId,floor:hero.floor,x:pos.x,z:pos.z,tokens,label});
  };
  for(const body of before.fallenHeroes){
    const search=body.search;
    if(!search||after.worldClock.tick-search.startedTick<REMAINS_LOOT_TICKS)continue;
    const next=after.fallenHeroes.find(f=>f.heroId===body.heroId);
    if(!next||next.search)continue;
    const dead=before.adventurers.find(h=>h.id===body.heroId),remaining=after.adventurers.find(h=>h.id===body.heroId);
    const movedPlan=(before.uniqueRelics??[]).some(old=>old.heroId===body.heroId&&(after.uniqueRelics??[]).some(next=>next.id===old.id&&next.heroId===search.heroId));
    if(!dead||!remaining||(!movedPlan&&dead===remaining))continue;
    // The deceased must have actually relinquished ownership. Merely
    // interrupting a finished-looking search must not play a loot effect.
    if(!movedPlan&&dead.gold===remaining.gold&&dead.inventory===remaining.inventory&&dead.equipment===remaining.equipment)continue;
    const pos=after.dungeonWorlds.find(w=>w.floor===body.floor)?.world.heroes.find(h=>h.heroId===search.heroId);
    if(!pos||pos.x!==body.x||pos.z!==body.z)continue;
    at(search.heroId,dungeonRewardTokens(before,after,search.heroId),"REMAINS RECOVERED");
  }
  for(const e of appendedReceipts(before,after)){
    if(e.type!=="healed"||!e.adventurerId||!e.itemId)continue;
    const old=before.adventurers.find(h=>h.id===e.adventurerId),hero=after.adventurers.find(h=>h.id===e.adventurerId);
    if(!old||!hero||hero.health<=old.health)continue;
    at(hero.id,[{kind:"item",itemId:e.itemId,amount:-(e.quantity??1)},
      {kind:"hp",amount:hero.health-old.health}],"RECOVERED HP");
  }
  return result;
}
