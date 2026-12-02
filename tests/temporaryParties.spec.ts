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
      traits:["brave","quiet","stubborn"] as const,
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
  const group=await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const state=await new CampaignStorage().loadGame();
    const party=state?.dungeonParties?.find(p=>p.memberIds.length===2);
    return {ids:party?.memberIds??[],joins:state?.events.filter(e=>
      e.type==="temporary-party-join"&&party?.memberIds.includes(e.adventurerId??""))
      .map(e=>e.adventurerId)??[]};
  });
  expect(group.ids).toHaveLength(2);
  expect([...new Set(group.joins)].sort()).toEqual([...group.ids].sort());
  await page.locator("#open-roster").click();
  // The shared expanded Hero Card is the current party presentation.
  for(const id of group.ids){
    const card=page.locator('#roster-detail-list details[data-hero-id="'+id+'"]');
    await expect(card).toHaveCount(1);
    await card.locator("summary").click();
    await expect(card.locator('.hero-card--expanded .hero-card-chip[title="Party · 2"]')).toBeVisible();
  }
  await expect(page.locator('#roster-detail-list .hero-card--expanded .hero-card-chip[title="Party · 2"]')).toHaveCount(2);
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
  // Pause local playback before seeking to a real non-combat frame and
  // then to the middle of the recorded combat. The abstract map must not
  // render a second set of fighting actors during the encounter.
  if((await page.locator("#dungeon-play").textContent())?.includes("Pause"))
    await page.locator("#dungeon-play").click();
  const times=await page.evaluate(async(eventId)=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {buildDungeonPlayback}=await import("/Dungeon-Shop-Master/src/game/dungeonReplayPlayback.ts");
    const state=await new CampaignStorage().loadGame();
    const tape=state?.events.find(e=>e.id===eventId)?.dungeonReplay;
    if(!tape)throw Error("Missing selected tape");
    const timeline=buildDungeonPlayback(tape);
    const combat=timeline.segments.find(s=>s.kind==="combat");
    if(!combat)throw Error("Missing real combat segment");
    return {before:Math.floor(combat.start/timeline.duration*1000/2),
      during:Math.round((combat.start+combat.end)/2/timeline.duration*1000),
      hasApproach:combat.start>0,companionId:tape.partyMemberIds?.find(id=>id!==tape.heroId)};
  },recorded[0]);
  const seek=async(value:number)=>page.locator("#dungeon-timeline").evaluate((node,v)=>{
    const slider=node as HTMLInputElement;
    slider.value=String(v);slider.dispatchEvent(new Event("input",{bubbles:true}));
  },value);
  if(times.hasApproach){
    await seek(times.before);
    const running=await inspect();
    expect(running.temporaryPartyCompanions).toHaveLength(1);
    expect(running.temporaryPartyCompanions[0]).toMatchObject({
      heroId:times.companionId,visible:true,weapon:"Iron Sword",armor:"Leather Vest",
    });
    expect(running.temporaryPartyRings).toBe(2);
  }
  await seek(times.during);
  const later=await inspect();
  expect(later.temporaryPartyCompanions).toHaveLength(1);
  expect(later.temporaryPartyCompanions[0]).toMatchObject({
    heroId:times.companionId,visible:false,weapon:"Iron Sword",armor:"Leather Vest",
  });
  expect(later.abstractMarkers).toBeGreaterThan(0);
  expect(later.combatRenderMeshes).toBe(0);
  await expect(page.locator("#dungeon-temporary-party-members li")).toHaveCount(2);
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
