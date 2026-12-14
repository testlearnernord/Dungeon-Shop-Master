import { expect, test } from "@playwright/test";
import { advanceTestDay } from "./advanceTestDay";

test("fresh shop has bare aisles, mounted torches and temporary sprint", async ({ page }) => {
  const errors:string[]=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.goto("./");
  await expect(page.locator("#day")).toHaveText("Day 1");
  const inspect=()=>page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectShopPolish());
  const before=await inspect();
  const room=await page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectDungeonSurfaces());
  expect(room.hasPrebuiltShelf).toBe(false);
  expect(before.torchFlames.every(s=>s.light&&s.flame&&s.bracket)).toBe(true);
  expect(before.torchFlames.filter(s=>Math.abs(s.x??0)>6)).toHaveLength(2);
  expect(before.speed).toBe(0.28);
  await page.keyboard.down("Shift");
  await expect.poll(async()=>(await inspect()).speed).toBe(0.52);
  await page.keyboard.up("Shift");
  await expect.poll(async()=>(await inspect()).speed).toBe(0.28);
  // Holding either Shift must keep sprint active until both are released.
  await page.evaluate(()=>{
    window.dispatchEvent(new KeyboardEvent("keydown",{code:"ShiftLeft",bubbles:true}));
    window.dispatchEvent(new KeyboardEvent("keydown",{code:"ShiftRight",bubbles:true}));
    window.dispatchEvent(new KeyboardEvent("keyup",{code:"ShiftLeft",bubbles:true}));
  });
  await expect.poll(async()=>(await inspect()).speed).toBe(0.52);
  await page.evaluate(()=>window.dispatchEvent(
    new KeyboardEvent("keyup",{code:"ShiftRight",bubbles:true})));
  await expect.poll(async()=>(await inspect()).speed).toBe(0.28);
  expect(errors).toEqual([]);
});

test("bulk wholesale purchases, always-readable roster and bed-based day advance",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.goto("./");
  await expect(page.locator("#day")).toHaveText("Day 1");
  await page.locator("#open-wholesale").click();
  await expect(page.locator("#wholesale")).toBeVisible();
  const bread=page.locator('.catalog-row').filter({hasText:"Waybread"});
  await bread.click();
  await page.locator('[data-units="5"]').click();
  await page.locator("#market-buy").click();
  await expect(page.locator("#merchant-gold")).toHaveText("Merchant gold: 10g");
  await expect(page.locator("#wholesale-message")).toContainText("Bought 5 Waybread");
  await page.locator('[data-units="max"]').click();
  await page.locator("#market-buy").click();
  await expect(page.locator("#merchant-gold")).toHaveText("Merchant gold: 0g");
  await expect(page.locator("#wholesale-message")).toContainText("Bought 5 Waybread");
  await expect(page.locator("#market-buy")).toBeDisabled();
  await expect(page.locator("#market-buy")).toContainText("Not enough gold");
  await page.locator("#close-wholesale").click();
  await page.locator("#open-roster").click();
  const first=page.locator('.roster-card[data-hero-id="adventurer-1"]');
  await expect(first.locator("summary .hero-card-portrait")).toBeVisible();
  await first.locator("summary").click();
  await expect(first.locator(".roster-card-extended")).toBeVisible();
  await expect(first.locator(".hero-card--expanded .hero-card-equipment")).toBeVisible();
  await page.locator("#close-roster").click();
  await page.keyboard.press("n");
  await page.keyboard.press("z");
  await expect(page.locator("#day")).toHaveText("Day 1");
  await advanceTestDay(page);
  await expect(page.locator("#day")).toHaveText("Day 2");
  expect(errors).toEqual([]);
});

test("hotbar shortcuts respect modifiers and keyboard activation keeps focus", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("#day")).toHaveText("Day 1");
  const selected = page.locator(".inventory-row[aria-pressed=true]");
  const initialItemId = await selected.getAttribute("data-quickbar-slot");
  await page.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", {
      code: "Digit2", ctrlKey: true, bubbles: true, cancelable: true,
    }));
    window.addEventListener("keydown", event => event.preventDefault(), { once: true, capture: true });
    document.dispatchEvent(new KeyboardEvent("keydown", {
      code: "Digit3", bubbles: true, cancelable: true,
    }));
  });
  await expect(selected).toHaveAttribute("data-quickbar-slot", initialItemId!);

  const slot = page.locator(".inventory-row").nth(1);
  const itemId = await slot.getAttribute("data-quickbar-slot");
  await slot.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".inventory-row[aria-pressed=true]")).toHaveAttribute("data-quickbar-slot", itemId!);
  await expect.poll(() => page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.dataset.quickbarSlot,
  )).toBe(itemId);
});

test("mobile day, hotbar and controls occupy separate vertical space", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(page.locator("#day")).toHaveText("Day 1");
  const bounds = await page.evaluate(() =>
    [".day-panel", ".controls", "#inventory"].map(selector => {
      const { top, bottom } = document.querySelector(selector)!.getBoundingClientRect();
      return { top, bottom };
    }),
  );
  expect(bounds[0].bottom).toBeLessThanOrEqual(bounds[1].top);
  expect(bounds[1].bottom).toBeLessThanOrEqual(bounds[2].top);
});
