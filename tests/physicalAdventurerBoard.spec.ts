import {expect,test} from "@playwright/test";

test("physical Adventurer Board paints empty and actual T1/T2 gear plus next-level EXP",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{if(message.text().startsWith("Physical board icon mismatch"))console.log(message.text());});
  // Seed the real IndexedDB checkpoint before booting any game or autosave.
  const fixtureRoute="**/Dungeon-Shop-Master/";
  await page.route(fixtureRoute,route=>route.fulfill({status:200,contentType:"text/html",
    body:"<!doctype html><html><head><title>Board fixture</title></head><body></body></html>"}));
  await page.goto("./");
  await page.unroute(fixtureRoute);
  const rows=await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {GEAR_BY_ITEM}=await import("/Dungeon-Shop-Master/src/game/gearCatalog.ts");
    const {settleHeroExperience}=await import("/Dungeon-Shop-Master/src/game/heroProgression.ts");
    const base=createGameState(7351);
    const rows:{weapon:string;armor:string;xp:number}[]=[];
    const adventurers=base.adventurers.map((h,index)=>{
      if(index>=3)return h;
      const tier=index===1?1:2;
      const weapon=index===0?null:Object.entries(GEAR_BY_ITEM).find(([,gear])=>gear.slot==="weapon"&&gear.role===h.role&&gear.tier===tier)!;
      const armor=index===0?null:index===1?"leather-vest":"ghoul-leather-vest";
      const xp=[0,37,199][index];
      rows.push({weapon:weapon?.[0]??"unarmed",armor:armor??"no-armor",xp:xp%100});
      return settleHeroExperience({...h,equipment:{weapon:weapon?.[1].name??null,armor:armor?GEAR_BY_ITEM[armor].name:null}},xp);
    });
    const store=new GameStore({...base,adventurers});store.enableLiveDungeon();
    await new CampaignStorage().saveGame(store.state);
    return rows;
  });
  await page.goto("./?e2e-pause-world=1");
  await expect(page.locator("#save-status")).toHaveText(/^(Continued saved|Saved) Day 1\.$/,{timeout:20000});
  await page.evaluate(async()=>{
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtRosterBoard();
  });
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  try{
    await expect.poll(()=>page.evaluate(async(rows)=>{
    const scene=await import("/Dungeon-Shop-Master/tests/scene.ts");
    return scene.inspectPhysicalBoardEquipment(rows);
    },rows),{timeout:20000}).toEqual(Array.from({length:3},()=>({slots:[true,true],xp:true,hp:true})));
  }finally{
    const texture=await page.evaluate(async()=>
      (await import("/Dungeon-Shop-Master/tests/scene.ts")).physicalAdventurerBoardTexture());
    if(texture)await test.info().attach("actual-board-texture",{body:Buffer.from(texture.split(",")[1],"base64"),contentType:"image/png"});
    await page.screenshot({path:test.info().outputPath("physical-adventurer-board.png")});
  }
  // The actual wall remains the same interactable object. The roster is
  // intentionally not redesigned by this PR.
  await page.keyboard.press("e");
  await expect(page.locator("#roster-dialog")).toBeVisible();
  expect(errors).toEqual([]);
});
