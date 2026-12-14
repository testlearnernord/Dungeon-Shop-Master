import type {Page} from "@playwright/test";

/** Save a real encounter without assuming a specific monster tile, route
 * choice, animation or instantaneous combat on the first movement tick. */
export async function seedLiveBattle(page:Page){
  return page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {DUNGEON_STEP_INTERVAL_TICKS}=await import("/Dungeon-Shop-Master/src/game/liveDungeonRuntime.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    for(const seed of [7351,7352,7353]){
      const store=new GameStore(createGameState(seed));
      store.enableLiveDungeon();
      for(let step=0;step<180;step++){
        store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
        const fight=store.state.liveDungeon.combats[0];
        if(fight?.encounter.floor!==1||!fight.heroIds.length)continue;
        await new CampaignStorage().saveGame(store.state);
        return fight.heroIds[0];
      }
    }
    throw Error("No running floor 1 encounter in the bounded campaign sample");
  });
}
