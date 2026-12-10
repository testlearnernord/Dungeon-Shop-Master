import { expect, test } from "@playwright/test";
import { createGameState } from "../src/game/gameState";
import { heroDisplayNames, heroPortraitIndex,legacyHeroPortraitIndex } from "../src/game/heroIdentity";
import {isBaseGameHeroPortrait,isBaseGameLegacyPortrait} from "../src/game/heroPortraitCatalog";
import {portraitAssetPath} from "../src/game/portraitAtlas";

test("same hero has consistent original or expansion portrait, unique display name and level in HUD and 3D", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  const state = createGameState();
  const expectedVisitors=state.adventurers.filter(h=>h.status==="at-shop");
  expect(expectedVisitors).toHaveLength(3);
  const inspect = () => page.evaluate(async () =>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectNpcVisuals());
  // Software-rendered CI boot and decoding the larger atlas may exceed
  // Playwright's default five-second assertion window. Check exact IDs
  // and actual painted portrait metadata, not a vacuous every() predicate.
  const waitForPortraits=async(legacy=false)=>{
    await expect.poll(async()=>({
      visitors:(await inspect()).visitors.map(v=>({
        id:v.id,index:v.portraitIndex,ready:v.portraitReady,
      })).sort((a,b)=>a.id.localeCompare(b.id)),
      errors:[...errors],
    }),{timeout:30000,message:legacy?"Legacy atlas after failed expansion request":
      "Expansion atlas on all three real shop visitors"}).toEqual({
      visitors:expectedVisitors.map(hero=>({
        id:hero.id,index:legacy?legacyHeroPortraitIndex(hero.id,hero.name):
          heroPortraitIndex(hero.id,hero.name),ready:true,
      })).sort((a,b)=>a.id.localeCompare(b.id)),errors:[],
    });
  };
  await page.goto("./?e2e-pause-world=1");
  await expect(page.locator("#day")).toHaveText("Day 1");
  await waitForPortraits();
  expect(state.adventurers.every(h=>isBaseGameHeroPortrait(heroPortraitIndex(h.id,h.name)))).toBe(true);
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
  await waitForPortraits();
  for (const v of (await inspect()).visitors) {
    expect(v.portraitIndex).toBe(heroPortraitIndex(v.id,state.adventurers.find(h=>h.id===v.id)!.name));
    expect(v.displayName).toBe(names.get(v.id));
  }
  expect(errors).toEqual([]);
  // Exercise the real network-failure path on a fresh page load.
  await page.route("**/assets/hero-portraits-expansion.webp",route=>route.abort());
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  await waitForPortraits(true);
  await page.keyboard.press("r");
  for(const hero of state.adventurers.filter(h=>h.status==="at-shop")){
    const index=legacyHeroPortraitIndex(hero.id,hero.name);
    expect(isBaseGameLegacyPortrait(index)).toBe(true);
    const portrait=page.locator('#roster-detail-list .roster-card[data-hero-id="'+hero.id+'"] summary .roster-portrait');
    await expect(portrait).toHaveAttribute("data-portrait-id",String(index));
    expect(await portrait.evaluate(node=>node.style.backgroundImage)).toContain(portraitAssetPath(index));
  }
  expect(errors).toEqual([]);
});
