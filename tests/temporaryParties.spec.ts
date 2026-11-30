import {expect,test} from "@playwright/test";

test("Temporary Party persists in committed events, roster and saved dungeon footage",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  await page.evaluate(async()=>{
    const {createGameState}=await import(
      "/Dungeon-Shop-Master/src/game/gameState.ts");
    const {generateExpeditionLayout,dungeonNeighbors}=await import(
      "/Dungeon-Shop-Master/src/game/dungeonLayout.ts");
    const {CampaignStorage}=await import(
      "/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const base=createGameState(7351);
    const map=generateExpeditionLayout(base.seed,1);
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {DUNGEON_STEP_INTERVAL_TICKS}=await import("/Dungeon-Shop-Master/src/game/dungeonPacing.ts");
    const site=map.features.find(f=>f.kind==="monster"&&dungeonNeighbors(map,f).length>0);
    if(!site)throw Error("Fixture requires a real Ghoul contact");
    const approach=dungeonNeighbors(map,site)[0];
    const visited=map.tiles.flatMap((t,i)=>t!=="wall"&&i!==site.z*map.width+site.x?[i]:[]);
    const pair=base.adventurers.slice(0,2).map(hero=>({
      ...hero,role:"tank" as const,status:"exploring" as const,floor:1 as const,
      health:hero.stats.maxHealth,shopStayDays:0,
      equipment:{weapon:"Iron Sword",armor:"Leather Vest"},
      traits:{...hero.traits,negative:"stubborn"},
    }));
    const world={resolvedFeatureIds:map.features.filter(f=>f.id!==site.id).map(f=>f.id),
      heroes:pair.map(hero=>({
        heroId:hero.id,...approach,visited,
      }))};
    const prepared={...base,
      adventurers:base.adventurers.map(hero=>
        pair.find(candidate=>candidate.id===hero.id)??{
          ...hero,status:"at-shop" as const,floor:"shop" as const,shopStayDays:0,
        }),
      dungeonWorlds:[{floor:1 as const,world}],
    };
    const store=new GameStore(prepared);
    store.enableLiveDungeon();
    store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
    if(!store.state.dungeonParties?.some(p=>p.memberIds.length===2))
      throw Error("Real movement must form a party");
    if(!store.state.liveDungeon.combats.some(f=>f.heroIds.length===2))
      throw Error("Real movement must enter the prepared encounter");
    await new CampaignStorage().saveGame(store.state);
  });
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  const joins=await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    return (await new CampaignStorage().loadGame())?.events.filter(e=>e.type==="temporary-party-join").length??0;
  });
  expect(joins).toBeGreaterThan(0);
  await page.locator("#open-roster").click();
  await expect(page.locator("#roster-totals")).toContainText("1 Temporary Parties");
  const members=page.locator("#roster-detail-list details[data-temporary-party='1']");
  await expect(members).toHaveCount(2);
  await expect(members.first().locator("summary")).toContainText("Temporary Party #1 (2)");
  await members.first().locator("summary").click();
  await expect(members.first().locator(".roster-party-details"))
    .toContainText("Temporary Party #1");
  await expect(members.first().locator(".roster-party-details li")).toHaveCount(1);
  await page.locator("#close-roster").click();

  // Advance only the actual shared scheduler until its real encounter
  // settles, then persist and reload the resulting immutable tapes.
  const recorded=await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const storage=new CampaignStorage(),state=await storage.loadGame();
    if(!state)throw Error("Missing saved active party");
    const store=new GameStore(state);
    const fight=state.liveDungeon.combats.find(f=>f.heroIds.length===2)!;
    for(let i=0;i<2400&&store.state.liveDungeon.combats.some(f=>f.id===fight.id);i++)
      store.advanceWorldTime(10);
    const tapes=store.state.events.filter(e=>e.dungeonReplay?.partyMemberIds?.length===2&&
      e.dungeonReplay.encounters.length>0);
    if(!tapes.length)throw Error("No committed party combat tape");
    await storage.saveGame(store.state);
    return tapes.map(e=>e.id);
  });
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("Continued saved Day 1.");
  await page.locator("#open-dungeon").click();
  await page.locator("#dungeon-open-archive").click();
  const options=page.locator("#dungeon-replay-select option");
  await expect(options.filter({hasText:"Temporary Party (2)"})).toHaveCount(recorded.length);
  await page.locator("#dungeon-replay-select").selectOption(recorded[0]);
  await expect(page.locator("#dungeon-temporary-party")).toBeVisible();
  await expect(page.locator("#dungeon-temporary-party-heading"))
    .toContainText("Temporary Party · 2 adventurers · Day 1");
  await expect(page.locator("#dungeon-temporary-party-members li")).toHaveCount(2);
  await expect(page.locator("#dungeon-temporary-party-members li[data-focused='true']"))
    .toHaveCount(1);
  const inspect=()=>page.evaluate(async()=>(
    await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectDungeonPlayback());
  const running=await inspect();
  expect(running.temporaryPartyCompanions).toHaveLength(1);
  expect(running.temporaryPartyCompanions[0]).toMatchObject({
    visible:true,weapon:"Iron Sword",armor:"Leather Vest",
    temporaryParty:true,
  });
  expect(running.temporaryPartyRings).toBe(2);
  // One model was historically recorded per member, not a sphere
  // masquerading as another character.
  await page.locator("#dungeon-timeline").evaluate(node=>{
    const slider=node as HTMLInputElement;
    slider.value="500";slider.dispatchEvent(new Event("input",{bubbles:true}));
  });
  const later=await inspect();
  expect(later.temporaryPartyCompanions).toHaveLength(1);
  expect(later.temporaryPartyCompanions[0].visible).toBe(true);
  await page.locator("#dungeon-replay-select").selectOption("preview");
  expect((await inspect()).temporaryPartyCompanions).toHaveLength(0);
  await expect(page.locator("#dungeon-temporary-party")).toBeHidden();
  await page.locator("#close-dungeon").click();
  await page.reload();
  await page.locator("#open-dungeon").click();
  await page.locator("#dungeon-open-archive").click();
  await page.locator("#dungeon-replay-select").selectOption(recorded[0]);
  await expect(page.locator("#dungeon-temporary-party")).toBeVisible();
  expect(errors).toEqual([]);
});

test("empty preview has no invented Temporary Party or join events",async({page})=>{
  await page.goto("./");
  await expect(page.locator("#world-event-feed .world-feed-toast[data-category='party']")).toHaveCount(0);
  await page.locator("#open-dungeon").click();
  await page.locator("#dungeon-open-archive").click();
  await expect(page.locator("#dungeon-temporary-party")).toBeHidden();
  const empty=await page.evaluate(async()=>(
    await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectDungeonPlayback());
  expect(empty.temporaryPartyCompanions).toHaveLength(0);
  expect(empty.temporaryPartyRings).toBe(0);
});
