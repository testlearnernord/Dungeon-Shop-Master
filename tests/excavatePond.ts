import type {Page} from "@playwright/test";

/** Reveal the real pond in the saved campaign before reloading the scene. */
export async function excavatePond(page:Page){
  await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {excavateShopRoomCell}=await import("/Dungeon-Shop-Master/src/game/shopRoomGeometry.ts");
    const {POND_CELLS}=await import("/Dungeon-Shop-Master/src/game/cellarPond.ts");
    const storage=new CampaignStorage(),state=await storage.loadGame();
    if(!state)throw Error("Missing campaign.");
    let room=state.cellarRoom;
    for(const cell of POND_CELLS){
      const dug=excavateShopRoomCell(room,cell);
      if(!dug.ok)throw Error(dug.reason);
      room=dug.room;
    }
    await storage.saveGame({...state,cellarRoom:room});
  });
}
