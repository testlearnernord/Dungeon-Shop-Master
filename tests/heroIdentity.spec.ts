import { expect, test } from "@playwright/test";
import { createGameState } from "../src/game/gameState";
import { heroDisplayNames, heroPortraitIndex,legacyHeroPortraitIndex } from "../src/game/heroIdentity";
import {portraitAssetPath} from "../src/game/portraitAtlas";

test("same hero has consistent original or expansion portrait, unique display name and level in HUD and 3D", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("./?e2e-pause-world=1");
  await expect(page.locator("#day")).toHaveText("Day 1");
  const inspect = () => page.evaluate(async () =>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectNpcVisuals());
  await expect.poll(async () => {
    const visitors=(await inspect()).visitors;
    return visitors.length===3&&visitors.every(v=>v.portraitReady);
  }).toBe(true);
  const state = createGameState();
  expect(state.adventurers.every(h=>heroPortraitIndex(h.id,h.name)>=25)).toBe(true);
  const names = heroDisplayNames(state.adventurers);
  for (const visitor of (await inspect()).visitors) {
    const hero = state.adventurers.find(h => h.id === visitor.id)!;
    expect(visitor.displayName).toBe(names.get(hero.id));
    expect(visitor.portraitIndex).toBe(heroPortraitIndex(hero.id,hero.name));
    expect(visitor.level).toBe(hero.level);
  }
  await page.keyboard.press("r");
  for (const hero of state.adventurers.filter(h => h.status === "at-shop")) {
    const card = page.locator('#roster-detail-list .roster-card[data-hero-id="' + hero.id + '"]');
    await expect(card.locator("summary .hero-card-name")).toContainText(names.get(hero.id)!);
    await expect(card.locator("summary .hero-card-name")).toContainText("Lv " + hero.level);
    const index=heroPortraitIndex(hero.id,hero.name);
    const portrait=card.locator("summary .roster-portrait");
    await expect(portrait).toHaveAttribute("data-portrait-id",String(index));
    expect(await portrait.evaluate(node=>node.style.backgroundImage)).toContain(portraitAssetPath(index));

  }
  await page.locator("#close-roster").click();
  await page.reload();
  // Campaign loading and Babylon scene creation are asynchronous after navigation.
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  await expect.poll(async () => {
    const visitors=(await inspect()).visitors;
    return visitors.length===3&&visitors.every(v=>v.portraitReady);
  }).toBe(true);
  for (const v of (await inspect()).visitors) {
    expect(v.portraitIndex).toBe(heroPortraitIndex(v.id,state.adventurers.find(h=>h.id===v.id)!.name));
    expect(v.displayName).toBe(names.get(v.id));
  }
  expect(errors).toEqual([]);
  // Exercise the real network-failure path on a fresh page load.
  await page.route("**/assets/hero-portraits-expansion.webp",route=>route.abort());
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  await expect.poll(async()=>{
    const visitors=(await inspect()).visitors;
    return visitors.length===3&&visitors.every(v=>v.portraitReady&&v.portraitIndex<25);
  }).toBe(true);
  await page.keyboard.press("r");
  for(const hero of state.adventurers.filter(h=>h.status==="at-shop")){
    const index=legacyHeroPortraitIndex(hero.id,hero.name);
    const portrait=page.locator('#roster-detail-list .roster-card[data-hero-id="'+hero.id+'"] summary .roster-portrait');
    await expect(portrait).toHaveAttribute("data-portrait-id",String(index));
    expect(await portrait.evaluate(node=>node.style.backgroundImage)).toContain(portraitAssetPath(index));
  }
  expect(errors).toEqual([]);
});
