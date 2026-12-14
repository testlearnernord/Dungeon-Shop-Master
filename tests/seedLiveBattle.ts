import type {Page} from "@playwright/test";

export async function seedLiveBattle(page:Page){
  // Use the existing genuine saved world-clock fight fixture, not fabricated
  // poses or a second engine. An already discovered neighboring monster is
  // the only unknown adjacent location for this actual explorer.
  return page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {DUNGEON_STEP_INTERVAL_TICKS}=await import("/Dungeon-Shop-Master/src/game/liveDungeonRuntime.ts");
    const {generateExpeditionLayout,dungeonNeighbors}=
      await import("/Dungeon-Shop-Master/src/game/dungeonLayout.ts");
    const {emptySpatialDungeonWorld}=await import("/Dungeon-Shop-Master/src/game/spatialDungeonExploration.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const initial=createGameState(7351);
    const map=generateExpeditionLayout(7351,1);
    const monster=map.features.find(f=>f.kind==="monster"&&
      dungeonNeighbors(map,f).length>0);
    if(!monster)throw Error("Missing seeded dungeon monster");
    const approach=dungeonNeighbors(map,monster)[0];
    const monsterIndex=monster.z*map.width+monster.x;
    const visited=map.tiles.flatMap((tile,index)=>
      tile!=="wall"&&index!==monsterIndex?[index]:[]);
    const hero=initial.adventurers.find(h=>h.status==="exploring"&&h.floor===1);
    if(!hero)throw Error("Missing real explorer");
    // Match the genuine active-fight unit fixture: a prepared explorer
    // and only the selected site still active, so resource priorities do
    // not redirect this presentation test toward an unrelated chest.
    const {heroProgression}=await import("/Dungeon-Shop-Master/src/game/heroProgression.ts");
    const armed={...hero,role:"tank" as const,equipment:{weapon:"Iron Sword",armor:"Leather Vest"},
      traits:["brave","quiet","stubborn"] as const};
    const ready={...armed,health:heroProgression(armed).maxHealth};
    const store=new GameStore({...initial,
      adventurers:initial.adventurers.map(h=>h.id===hero.id?ready:
        {...h,status:"at-shop" as const,floor:"shop" as const,shopStayDays:0}),
      dungeonWorlds:[{floor:1 as const,world:{
        ...emptySpatialDungeonWorld(),
        resolvedFeatureIds:map.features.filter(f=>f.id!==monster.id).map(f=>f.id),
        heroes:[{heroId:hero.id,...approach,visited}],
      }}],
    });
    store.enableLiveDungeon();
    // One spatial step reaches the known monster; the 10-tick event records
    // an authentic combat frame without accidentally finishing the duel.
    store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS+10);
    if(!store.state.liveDungeon.combats.some(f=>f.heroIds.includes(hero.id)))
      throw Error("Expected authentic running fight");
    await new CampaignStorage().saveGame(store.state);
    return hero.id;
  });
}
