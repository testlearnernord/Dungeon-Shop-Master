import { expect, test } from "@playwright/test";
import { ITEMS } from "../src/game/economy";

test("wholesale and physical stocking preserve stock and gold without modal input leaking", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {withStockedSmallShelf}=await import("/Dungeon-Shop-Master/tests/browserShelfFixture.ts");
    await new CampaignStorage().saveGame(withStockedSmallShelf(createGameState()));
  });
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  await expect(page.locator("#merchant-gold")).toHaveText("Merchant gold: 20g");
  await page.locator("#renderCanvas").click();
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe("renderCanvas");
  await page.keyboard.press("b");
  await expect(page.locator("#wholesale")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.pointerLockElement)).toBeNull();
  const buy = page.getByRole("button", { name: "Buy 1 Waybread", exact: true });
  await buy.dblclick();
  const bread = ITEMS.find((item) => item.id === "bread")!;
  await expect(page.locator("#merchant-gold")).toHaveText(`Merchant gold: ${20 - bread.wholesaleCost}g`);
  await expect(page.locator("#wholesale-message")).toContainText("Bought 1 Waybread");
  await expect(page.locator('.market-focus .catalog-bag-amount')).toContainText("Bag: 3");
  // Holding a native activation key must not place repeat orders.
  await buy.focus();
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(page.locator("#merchant-gold")).toHaveText(`Merchant gold: ${20 - 2 * bread.wholesaleCost}g`);
  await page.keyboard.press("n");
  await page.keyboard.press("y");
  await expect(page.locator("#day")).toHaveText("Day 1");
  await page.keyboard.press("Escape");
  await expect(page.locator("#wholesale")).toBeHidden();

  await page.locator("#population-summary").click();
  const frame = await page.evaluate(async () => {
    const modulePath = "/Dungeon-Shop-Master/tests/scene.ts";
    return (await import(modulePath)).aimAtShelfSlot();
  });
  await expect.poll(() => page.evaluate(async () => {
    const modulePath = "/Dungeon-Shop-Master/tests/scene.ts";
    return (await import(modulePath)).inspectPlayer().frame;
  })).toBeGreaterThan(frame + 2);
  await page.keyboard.press("Tab");
  await page.locator('#inventory-dialog [data-bag-item="bread"] .bag-item-pick')
    .dragTo(page.locator('#inventory-dialog [data-bind-slot="1"]'));
  await page.keyboard.press("Tab");
  await page.keyboard.press("1");
  await page.locator("#renderCanvas").click();
  await expect(page.locator("#status")).toContainText("Placed Waybread");
  await expect(page.locator("#shelf-supplies")).toContainText("Waybread 4");
  const balanceBeforeSale = 20 - 2 * bread.wholesaleCost;
  await expect(page.locator("#merchant-gold")).toHaveText(`Merchant gold: ${balanceBeforeSale}g`);
  // Stocking is not a paid transaction; the production register is covered
  // by cashierReceipt.spec.ts. The retired automatic day-sale expectation
  // was incompatible with actual carts and staffed checkout.
  await page.evaluate(() => document.exitPointerLock());
  await page.locator("#toggle-shop-status").click();
  await expect(page.locator("#sales-ledger")).toBeVisible();
  await page.locator("#sales-ledger-summary").click();
  await expect(page.locator("#sales-receipts .sales-receipt")).toHaveCount(0);
  await expect(page.locator("#merchant-gold")).toHaveText(`Merchant gold: ${balanceBeforeSale}g`);
  await expect(page.locator("#world-events, #day-history")).toHaveCount(0);
  await page.locator("#toggle-shop-status").click();

  // Verify wholesale and discard at a smaller laptop viewport too.
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.getByRole("button", { name: "Wholesale (B)", exact: true }).click();
  await buy.click();
  await expect(page.locator("#wholesale-message")).toContainText("Bought 1 Waybread");
  await expect(page.locator("#wholesale")).toBeInViewport();
  await page.locator("#close-wholesale").click();
  await page.keyboard.press("Tab");
  await page.locator('#inventory-dialog [data-bag-item="bread"] button').click();
  await page.getByRole("button",{name:"Discard 1 Waybread",exact:true}).click();
  await expect(page.locator("#inventory-dialog .bag-message")).toContainText("Discarded");
  await page.keyboard.press("Tab");
  expect(errors).toEqual([]);
});
