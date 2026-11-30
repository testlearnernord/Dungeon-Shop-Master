import {expect,test} from "@playwright/test";

test("real bed sleep interleaves world, shopper and worker steps behind the black screen",async({page})=>{
  test.setTimeout(120000);
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {lastWorldTickOfDay}=await import("/Dungeon-Shop-Master/src/game/worldClock.ts");
    const base=createGameState(7351),tick=lastWorldTickOfDay(1)-160;
    await new CampaignStorage().saveGame({...base,worldClock:{...base.worldClock,tick},
      shopTraffic:{...base.shopTraffic,tick}});
  });
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Continued saved Day 1");
  await expect.poll(async()=>page.evaluate(async()=>{
    try{(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtBed();return true;}catch{return false;}
  }),{timeout:30000}).toBe(true);
  await expect(page.locator("#sleep-bed-prompt")).toBeVisible();
  const readProfile=()=>page.evaluate(()=>(window as Window&{__shopTestReadProfile:()=>Record<string,{calls:number}>}).__shopTestReadProfile());
  await readProfile();
  await page.keyboard.down("e");
  await expect(page.locator("#sleep-fade")).toHaveClass(/active/);
  await page.keyboard.up("e");
  await expect(page.locator("#merchant-ledger")).toBeVisible({timeout:60000});
  await expect(page.locator("#day")).toHaveText("Day 2");
  const profile=await readProfile();
  for(const phase of ["world-step","npc-step","employee-step"])
    expect(profile[phase]?.calls).toBe(160);
  await expect(page.locator("#sleep-fade")).not.toHaveClass(/active/);
  await expect(page.locator("#save-status")).toHaveText("Saved Day 2.");
  const saved=await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const state=await new CampaignStorage().loadGame();
    return {day:state?.day,tick:state?.worldClock.tick,dayStarts:state?.events.filter(e=>e.type==="day-started").length};
  });
  expect(saved).toEqual({day:2,tick:28800,dayStarts:1});
  expect(errors).toEqual([]);
});
