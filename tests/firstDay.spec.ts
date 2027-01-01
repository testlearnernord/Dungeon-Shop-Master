import {expect,test} from "@playwright/test";

test("first-day controls skip, persist and trade actual stored inputs for a restock",async({page})=>{
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await expect(page.locator("#new-game")).toBeEnabled({timeout:30000});
  await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const state=createGameState(42);
    await new CampaignStorage().saveGame({...state,shopEconomy:{...state.shopEconomy,
      balance:0,materialStorage:{"iron-ore":12,coal:3,"ghoul-leather":7},
      bag:{...state.shopEconomy.bag,bread:0,"healing-herb":0}}});
  });
  await page.goto("./?e2e-pause-world");
  const hint=page.locator(".first-day-hint");
  await expect(hint).toContainText("Press N",{timeout:35000});
  await page.getByRole("button",{name:"Skip first-day tips"}).click();
  await expect(hint).toBeHidden();
  await page.keyboard.press("b");
  await expect(page.locator("#market-buy")).toBeDisabled();
  await expect(page.locator(".market-warning")).toContainText("Recovered");
  await page.locator('[data-trade="hero-buyback-hud"]').click();
  const reserve=page.locator("#buyback-reserve");
  await expect(reserve).toHaveValue("10");
  await reserve.fill("5");
  await page.getByRole("button",{name:"Set reserve"}).click();
  await expect(page.locator(".buyback-settings")).toContainText("Warning");
  await page.locator('[data-salvage="iron-ore"]').click();
  await expect(page.locator(".hero-buyback-budget")).toContainText("Iron Ore 2");
  await expect(page.locator(".buyback-settings")).toContainText("5g available");
  await expect(page.locator(".buyback-salvage")).toBeHidden();
  await page.locator('[data-trade="wholesale"]').click();
  await page.locator('[data-units="5"]').click();
  await expect(page.locator(".market-warning")).toContainText("Leaves 0g");
  await page.locator("#market-buy").click();
  await expect(page.locator("#wholesale-message")).toContainText("Bought 5 Waybread");
  await page.locator("#close-wholesale").click();
  await page.evaluate(async()=>{await (window as any).__shopTestSaveTrafficNow();});
  await page.reload();
  await expect(page.locator("#galvik-progress-toggle")).toContainText("0 / 20 XP",{timeout:35000});
  await expect(hint).toBeHidden();
  await page.locator("#open-buyback-log").click();
  await expect(reserve).toHaveValue("5");
  await expect(page.locator(".hero-buyback-budget")).toContainText("Iron Ore 2");
  await page.locator('[data-trade="wholesale"]').click();
  await expect(page.locator(".catalog-bag-amount")).toContainText("Bag: 5");
});
