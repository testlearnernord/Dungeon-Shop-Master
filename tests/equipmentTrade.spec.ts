import { expect, test } from "@playwright/test";
import { ITEMS } from "../src/game/economy";

test("equipment appears in wholesale, can be bought, and autosaves its stock", async ({page}) => {
  const errors: string[] = [];
  page.on("pageerror", e=>errors.push(e.message));
  await page.goto("./");
  await expect(page.locator("#day")).toHaveText("Day 1");
  await page.locator("#open-wholesale").click();
  const sword = ITEMS.find(x=>x.id==="iron-sword")!;
  const vest = ITEMS.find(x=>x.id==="leather-vest")!;
  for(const item of [sword,vest]){
    await page.locator('#wholesale-catalog [data-item-id="'+item.id+'"]').click();
    await page.getByRole("button",{name:"Buy 1 "+item.name}).click();
  }
  await expect(page.locator("#merchant-gold")).toHaveText("Merchant gold: "+(20-sword.wholesaleCost-vest.wholesaleCost)+"g");
  await page.locator("#close-wholesale").click();
  await page.keyboard.press("Tab");
  await expect(page.locator('#inventory-dialog [data-bag-item="iron-sword"]').locator("strong")).toHaveText("1");
  await expect(page.locator('#inventory-dialog [data-bag-item="leather-vest"]').locator("strong")).toHaveText("1");
  await page.keyboard.press("Tab");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  await page.reload();
  await expect(page.locator("#day")).toHaveText("Day 1");
  await page.keyboard.press("Tab");
  await expect(page.locator('#inventory-dialog [data-bag-item="iron-sword"]').locator("strong")).toHaveText("1");
  await expect(page.locator('#inventory-dialog [data-bag-item="leather-vest"]').locator("strong")).toHaveText("1");
  expect(errors).toEqual([]);
});
