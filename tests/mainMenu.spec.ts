import {expect,test,type Page} from "@playwright/test";

const saved=async(page:Page)=>page.evaluate(async()=>{
  const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
  return new CampaignStorage().loadGame();
});

test("title menu starts no campaign until New Game / Load Game and preserves current save @ci-smoke",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>{errors.push(error.message);console.error("Browser startup error:",error.message);});
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  // Covers both bounded open attempts. A recovery prompt is not a clean boot.
  await expect(page.locator("#new-game")).toBeEnabled({timeout:15000});
  await expect(page.locator("#menu-status")).toHaveText("No saved campaign. Begin a new story.");
  await expect(page.locator("#main-menu")).toBeVisible();
  await expect(page.locator("#menu-load")).toBeDisabled();
  await expect(page.locator("#renderCanvas")).toBeHidden();
  await expect(page.locator("#music-track")).toHaveText("The Things That Remain");
  expect(await saved(page)).toBeNull();
  expect(await page.evaluate(()=>typeof (window as any).__shopTestTraffic)).toBe("undefined");
  await page.locator("#new-game").click();
  await expect(page.locator("#main-menu"),"New Game must leave title menu; page errors: "+errors.join("; ")).toBeHidden();
  await expect(page.locator("#galvik-prologue")).toBeVisible();
  await expect(page.locator("#hud")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator("#galvik-prologue")).toBeHidden({timeout:20000});
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  await expect(page.locator("#music-track")).toHaveText("A Place to Return – Reimagined");
  const original=await saved(page);expect(original).not.toBeNull();
  expect(original?.galvikXpTenths).toBe(0);
  const progression=page.locator("#galvik-progress-toggle");
  await expect(progression).toContainText("Lv 1");
  await expect(progression).toContainText("0 / 20 XP");
  await progression.click();
  const milestones=page.locator("#galvik-progress-details");
  await expect(milestones).toBeVisible();
  await expect(milestones.locator(".galvik-milestone")).toHaveCount(5);
  await expect(milestones).toContainText("Wallshaper");
  await expect(milestones).toContainText("Lightweaver");
  await expect(milestones).toContainText("Graveyard");
  await page.keyboard.press("Escape");
  await expect(milestones).toBeHidden();
  // The actual owner-supplied Tettel rig must load in the physical shop.
  // This is a read-only visual probe, not an employee simulation.
  await expect.poll(async()=>page.evaluate(async()=>{
    const probe=await import("/Dungeon-Shop-Master/tests/scene.ts");
    const e=probe.inspectEmployee();
    return e?.status==="loading"||!e?"loading":e.status;
  }),{timeout:45000}).not.toBe("loading");
  const tettel=await page.evaluate(async()=>{
    const probe=await import("/Dungeon-Shop-Master/tests/scene.ts");
    return probe.inspectEmployee();
  });
  // Include status and loader error in the actual CI assertion, never a silent
  // 90-second boolean timeout if a GLB import or rig validation failed.
  expect(tettel?.error,"Tettel GLB import error").toBeNull();
  expect(tettel).toMatchObject({
    ready:true,enabled:true,peaceful:true,
    status:"ready",visualId:"tripo-tettel",
    clip:"idle_minimal",geometryCount:1,
    height:1.65,
  });
  expect(tettel?.boneCount).toBeGreaterThanOrEqual(65);

  // Save & Main Menu must pause, persist and return without creating another game.
  await page.locator("#toggle-shop-status").click();
  await page.locator(".shop-management-details").evaluate((element:HTMLDetailsElement)=>element.open=true);
  await page.locator(".campaign-panel").evaluate((element:HTMLDetailsElement)=>element.open=true);
  await page.locator("#return-main-menu").click();
  await expect(page.locator("#main-menu")).toBeVisible();
  await expect(page.locator("#menu-load")).toHaveText("Load Game · Day 1");
  await expect(page.locator("#menu-load")).toBeEnabled();
  expect(await saved(page)).toEqual(original);
  page.once("dialog",dialog=>dialog.dismiss());
  await page.locator("#new-game").click();
  await expect(page.locator("#main-menu")).toBeVisible();
  expect(await saved(page)).toEqual(original);
  await page.locator("#menu-load").click();
  await expect(page.locator("#galvik-prologue")).toBeHidden();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  expect(await saved(page)).toEqual(original);
  expect(errors).toEqual([]);
});

test("Dev Mode starts stocked, permits a bulk order and leaves both saves intact",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await expect(page.locator("#menu-dev")).toBeEnabled({timeout:20000});
  const snapshot=()=>page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const storage=new CampaignStorage();
    return [await storage.loadGame(),await storage.loadBackup()];
  });
  await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const storage=new CampaignStorage();
    await storage.saveGame(createGameState(42));
    await storage.saveGame(createGameState(7351));
  });
  await page.reload();
  await expect(page.locator("#menu-load")).toBeEnabled({timeout:20000});
  const original=await snapshot();
  expect(original.map(s=>s?.seed)).toEqual([7351,42]);
  await page.locator("#menu-dev").hover();
  await expect(page.locator("#dev-hint")).toBeVisible();
  await page.locator("#menu-dev").click();
  await expect(page.locator("#galvik-prologue")).toBeHidden();
  await expect(page.locator("#save-status")).toContainText("Dev Mode",{timeout:30000});
  await expect(page.locator("#inventory .capacity")).toContainText("∞");
  await expect(page.locator("#galvik-progress-toggle")).toContainText("All unlocked");
  await expect(page.locator("#inventory [data-quickbar-slot][data-item-id]")).toHaveCount(6);
  await expect(page.locator("#export-save,#import-save,#recover-save")).toHaveCount(0);
  await page.keyboard.press("b");
  await expect(page.locator("#wholesale-bag-fill")).toContainText("∞");
  await expect(page.locator(".catalog-bag-amount")).toContainText("Shelf: 10");
  await page.locator('[data-units="5"]').click();
  await page.locator("#market-buy").click();
  await expect(page.locator("#wholesale-gold")).toHaveText("9990");
  await page.keyboard.press("Escape");
  await page.locator("#toggle-shop-status").click();
  await page.locator(".campaign-panel summary").click();
  await page.locator("#dev-refill").click();
  await expect(page.locator("#merchant-gold")).toHaveAttribute("data-amount","10000g");
  expect(await snapshot()).toEqual(original);
  await page.locator("#return-main-menu").click();
  await expect(page.locator("#menu-load")).toBeEnabled({timeout:20000});
  expect(await snapshot()).toEqual(original);
  await page.locator("#menu-load").click();
  await expect(page.locator("#galvik-prologue")).toBeHidden();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  await expect(page.locator("#inventory .capacity")).toContainText("/24");
  expect(errors).toEqual([]);
});
