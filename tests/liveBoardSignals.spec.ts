import {expect,test} from "@playwright/test";

test("a real lethal dungeon step raises ONE global world-feed warning and opens the fallen hero @ci-smoke",async({page})=>{
  test.setTimeout(95000);
  const errors:string[]=[];
  page.on("pageerror",err=>errors.push(err.message));
  // Seed IndexedDB in a same-origin HTML shell WITHOUT booting the game.
  // The previous harness saved from a second GameStore while the real shop
  // was already running and autosaving, racing away the seeded death signal.
  const fixtureRoute="**/Dungeon-Shop-Master/";
  await page.route(fixtureRoute,route=>route.fulfill({
    status:200,contentType:"text/html",
    body:"<!doctype html><html><head><title>Fixture Host</title></head><body></body></html>",
  }));
  await page.goto("./");
  await page.unroute(fixtureRoute);
  const heroId=await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {generateExpeditionLayout,dungeonNeighbors}=
      await import("/Dungeon-Shop-Master/src/game/dungeonLayout.ts");
    const {emptySpatialDungeonWorld}=
      await import("/Dungeon-Shop-Master/src/game/spatialDungeonExploration.ts");
    const initial=createGameState(7351);
    const layout=generateExpeditionLayout(7351,1);
    const trap=layout.features.find(f=>f.kind==="trap"&&
      dungeonNeighbors(layout,f).length>0);
    if(!trap)throw new Error("No real reachable trap in fixture.");
    const position=dungeonNeighbors(layout,trap)[0];
    const tile=trap.z*layout.width+trap.x;
    const visited=layout.tiles.flatMap((cell,i)=>
      cell==="wall"||i===tile?[]:[i]);
    const hero=initial.adventurers.find(h=>h.status==="exploring");
    if(!hero)throw new Error("Missing real explorer.");
    const game=new GameStore({...initial,
      adventurers:initial.adventurers.map(h=>
        h.id===hero.id?{...h,health:1,floor:1 as const,
          status:"exploring" as const}
        :h.status==="exploring"?{...h,floor:4 as const}:h),
      dungeonWorlds:[{floor:1 as const,world:{
        ...emptySpatialDungeonWorld(),heroes:[{heroId:hero.id,...position,visited}],
      }}],
    });
    game.enableLiveDungeon();
    game.advanceWorldTime(200);
    if(game.state.events.filter(e=>e.type==="hero-death-signal").length!==1)
      throw new Error("The actual trap must extinguish one signature.");
    await new CampaignStorage().saveGame(game.state);
    return hero.id;
  });
  // Boot ONE authoritative game process against the saved lethal step.
  // Pause the real world clock before its first tick: this checks restored
  // death acknowledgement, not unrelated events from advancing expeditions.
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#day")).toHaveText("Day 1");
  // "Day 1" can be shown before the Babylon scene and asynchronous saved
  // World Feed have finished bootstrapping, especially on the CI GPU.
  // Wait for the actual notification owner, not an unrelated HUD label.
  await expect(page.locator("#world-event-feed")).toHaveCount(1,{timeout:20000});
  const alert=page.locator('#world-event-feed .world-feed-toast[data-category="death"]');
  await expect(page.locator("#live-death-signal")).toHaveCount(0);
  const snapshot=await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const state=await new CampaignStorage().loadGame();
    return {day:state?.day,deathSignals:state?.events.filter(e=>
      e.type==="hero-death-signal").map(e=>({id:e.id,day:e.day})),
      visibleFeed:Array.from(document.querySelectorAll<HTMLElement>("#world-event-feed .world-feed-toast"),
        node=>({id:node.dataset.feedId,category:node.dataset.category})),
      feedRoot:!!document.querySelector("#world-event-feed")};
  });
  console.log("Reloaded authoritative death-signal UI diagnostic",JSON.stringify(snapshot));
  await expect(alert).toBeVisible({timeout:20000});
  await expect(alert).toContainText("LIFE-SIGNATURE EXTINGUISHED");
  await expect(alert).not.toContainText(/trap|spikes|floor [0-9]|loot|killer/i);
  await expect(alert).toHaveAttribute("role","alert");
  await expect(alert.locator(".world-feed-emblem use")).toHaveAttribute("href",/#skull$/);
  const portrait=alert.locator(".world-feed-portraits .hero-card-portrait");
  await expect(portrait).toHaveCount(1);
  await expect(portrait).toHaveAttribute("data-hero-id",heroId);
  await expect(portrait).toHaveCSS("background-image",/hero-portraits(?:-expansion)?\.webp/);
  await expect(alert.locator(".world-feed-jump")).not.toHaveAttribute("title",/.+/);
  await alert.locator(".world-feed-jump").hover();
  await expect(alert.locator(".world-feed-jump")).toHaveCSS("outline-style","none");
  await expect(alert.locator(".world-feed-prompt")).toHaveText("Observe");
  await expect(alert.locator(".world-feed-jump")).toHaveAccessibleName(/magical signal/);
  await expect(alert).toHaveCount(1);
  expect(snapshot.deathSignals).toHaveLength(1);
  await expect(alert).toHaveAttribute("data-feed-id",snapshot.deathSignals![0].id);
  await expect(page.locator("#world-event-feed .world-feed-toast")).toHaveCount(1);
  const recording=await page.evaluate(async(heroId)=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const save=await new CampaignStorage().loadGame();
    return save?.events.find(event=>event.adventurerId===heroId&&
      (event.dungeonReplay??event.level7Replay)?.steps.some(step=>
        step.hp<=0&&(step.action==="trap"||step.action==="death")))?.id??null;
  },heroId);
  expect(recording).toBeTruthy();
  await alert.locator(".world-feed-jump").click();
  // The fatal TRAP was not a combat, so show its authentic expedition
  // footage. A genuine Ghoul-fight death jumps directly into the arena.
  await expect(page.locator("#dungeon-hud")).toBeVisible();
  await expect(page.locator("#dungeon-replay-select")).toHaveValue(recording!);
  await expect(page.locator("#dungeon-playback-controls")).toBeVisible();
  await page.locator("#close-dungeon").click();
  await expect(alert).toHaveCount(0);
  await page.reload();
  await expect(alert).toBeVisible();
  await page.locator("#world-feed-toggle").click();
  await expect(page.locator("#world-feed-settings")).toBeVisible();
  await page.locator("#world-feed-level").selectOption("minimal");
  await page.locator("#world-feed-duration").selectOption("5");
  const combat=page.locator('#world-feed-settings input[data-category="combat"]');
  await expect(combat).not.toBeChecked();
  await combat.check();
  await expect(combat).toBeChecked();
  await page.reload();
  await expect(alert).toBeVisible();
  await page.locator("#world-feed-toggle").click();
  await expect(combat).toBeChecked();
  await expect(page.locator("#world-feed-duration")).toHaveValue("5");
  expect(errors).toEqual([]);
});
