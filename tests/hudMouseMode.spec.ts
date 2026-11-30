import { expect, test } from "@playwright/test";

test("management reports can be opened by pointer without the HUD swallowing clicks", async ({ page }) => {
  await page.goto("./");
  const management = page.locator(".shop-management-details");
  await expect(page.locator("#shop-status-content")).toBeHidden();
  await page.locator("#toggle-shop-status").click();
  await expect(page.locator("#shop-status-content")).toBeVisible();
  await expect(management).toHaveAttribute("open", "");
  await expect(page.locator("#sales-ledger")).toBeVisible();
  await expect(page.locator("#world-events, #day-history")).toHaveCount(0);
  await expect(page.locator("#world-event-feed")).toHaveCount(1);
  // A persistent death notice in the global lane must not intercept the
  // explicit management interaction even at the default 800x600 viewport.
  await page.evaluate(()=>{
    const stack=document.querySelector("#world-event-feed .world-feed-stack")!;
    const toast=document.createElement("article");
    toast.className="world-feed-toast";toast.dataset.category="death";
    toast.dataset.testOverlay="true";
    const button=document.createElement("button");button.className="world-feed-jump";
    button.textContent="Persistent test notification";
    const summary=document.querySelector(".shop-management-details > summary")!;
    const rect=summary.getBoundingClientRect();
    Object.assign(toast.style,{position:"fixed",left:rect.left+"px",top:rect.top+"px",
      width:rect.width+"px",height:rect.height+"px"});
    toast.append(button);stack.append(toast);
  });
  await management.locator(":scope > summary").click();
  await expect(management).not.toHaveAttribute("open", "");
  await page.locator("[data-test-overlay]").evaluate(node=>node.remove());
});

test("M releases captured shop mouse for UI interaction", async ({ page }) => {
  await page.goto("./");
  await page.locator("#renderCanvas").click({ position: { x: 300, y: 300 } });
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe("renderCanvas");
  await page.keyboard.press("m");
  await expect.poll(() => page.evaluate(() => document.pointerLockElement)).toBeNull();
  await page.locator("#toggle-shop-status").click();
  await expect(page.locator("#shop-status-content")).toBeVisible();
  await expect(page.locator(".shop-management-details")).toHaveAttribute("open", "");
});
