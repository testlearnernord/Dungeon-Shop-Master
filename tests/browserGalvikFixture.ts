import {expect,type Page} from "@playwright/test";

/** Seed the normal campaign at the current final milestone for focused browser
 * tests of facilities and spells. No Dev Mode / mana or economy bypass. */
export async function unlockGalvikForBrowserFixture(page:Page){
  await expect(page.locator("#save-status")).toHaveText(/Saved Day 1|Continued saved Day 1/i,{timeout:35000});
  await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {withUnlockedGalvik}=await import("/Dungeon-Shop-Master/tests/galvikFixture.ts");
    const storage=new CampaignStorage(),state=await storage.loadGame();
    if(!state)throw new Error("Missing normal campaign.");
    await storage.saveGame(withUnlockedGalvik(state));
  });
  await page.reload();
  await expect(page.locator("#galvik-progress-toggle")).toContainText("Lv 6",{timeout:35000});
}
