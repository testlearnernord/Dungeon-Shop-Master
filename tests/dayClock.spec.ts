import { expect, test } from "@playwright/test";
import { advanceTestDay } from "./advanceTestDay";

/** Startup now includes three baked 384px textures; do not inspect the Babylon
 * scene until the asynchronous shop initialization has finished. */
async function waitForWorld(page:import("@playwright/test").Page){
  await expect.poll(async()=>page.evaluate(async()=>{
    try{
      const scene=await import("/Dungeon-Shop-Master/tests/scene.ts");
      return scene.shopSceneReady()&&scene.inspectBedroom().exists;
    }catch{return false;}
  }),{timeout:15000}).toBe(true);
}

/** Functional bedtime smoke: use a valid late-day campaign, not an
 * accidental full-day performance benchmark with a 10s deadline.
 * The separate fullDaySleepAudit starts at tick zero and checks all
 * 28,800 interleaved physical/scheduler steps and replay persistence.
 * No tick after loading this fixture is skipped by the bed controller. */
async function startNearDawn(page:import("@playwright/test").Page){
  await page.goto("./?e2e-pause-world=1");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.",{timeout:30000});
  await waitForWorld(page);
  await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {lastWorldTickOfDay}=await import("/Dungeon-Shop-Master/src/game/worldClock.ts");
    const storage=new CampaignStorage();
    const saved=await storage.loadGame();
    if(!saved)throw Error("Missing initial campaign");
    const state=createGameState(saved.seed);
    const tick=lastWorldTickOfDay(1)-240;
    await storage.saveGame({...state,worldClock:{...state.worldClock,tick},
      shopTraffic:{...state.shopTraffic,tick}});
  });
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Continued saved Day 1",{timeout:30000});
  await waitForWorld(page);
  await expect.poll(()=>page.evaluate(()=>typeof (window as any).__shopTestEmployeeAuditSnapshot)).toBe("function");
  const actual=await page.evaluate(async()=>{
    const {lastWorldTickOfDay}=await import("/Dungeon-Shop-Master/src/game/worldClock.ts");
    const snapshot=(window as any).__shopTestEmployeeAuditSnapshot();
    return {day:snapshot.day,remaining:lastWorldTickOfDay(1)-snapshot.tick};
  });
  expect(actual).toEqual({day:1,remaining:240});
}

/** Observe the hold latch separately from real overnight simulation.
 * This distinguishes input/ray failures from a failed or slow sleep. */
async function finishBedHold(page:import("@playwright/test").Page){
  await page.keyboard.down("e");
  try{
    await expect(page.locator("#sleep-fade")).toHaveClass(/active/,{timeout:10000});
  }finally{await page.keyboard.up("e");}
  try{
    await expect(page.locator("#merchant-ledger")).toBeVisible({timeout:30000});
  }catch(error){
    const diagnostic=await page.evaluate(()=>({
      status:document.querySelector("#status")?.textContent,
      fade:document.querySelector("#sleep-fade")?.className,
      clock:document.querySelector("#sleep-clock")?.textContent,
      progress:document.querySelector<HTMLProgressElement>("#sleep-night-progress")?.value,
      snapshot:(window as any).__shopTestEmployeeAuditSnapshot?.(),
    }));
    console.log("BEDTIME_SMOKE_FAILURE "+JSON.stringify(diagnostic));
    throw error;
  }
  await expect(page.locator("#day")).toHaveText("Day 2");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 2.",{timeout:20000});
  const recap=await page.evaluate(()=>(window as any).__shopTestSleepEchoRecap());
  expect(recap).toMatchObject({startTick:28559,endTick:28800,completed:true});
}

async function moveToBed(page:import("@playwright/test").Page){
  await page.evaluate(async()=>{
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtBed();
  });
  await expect(page.locator("#sleep-bed-prompt")).toBeVisible();
}

test("Galvik closes a day by holding E at his bed, then reads the ledger @ci-smoke",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  test.setTimeout(90000);
  await startNearDawn(page);
  await expect(page.locator("#day")).toHaveText("Day 1");
  await expect(page.locator("#end-day")).toHaveCount(0);
  await expect(page.locator("#day-confirmation")).toHaveCount(0);
  // N now intentionally enters shelf construction. Cancel the ghost before
  // interacting with the bed; building must not close the day by itself.
  await page.keyboard.press("n");
  await expect(page.locator("#blueprint-panel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#blueprint-panel")).toBeHidden();
  await page.keyboard.press("z");
  await expect(page.locator("#day")).toHaveText("Day 1");
  const bedroom=await page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectBedroom());
  expect(bedroom).toEqual({exists:true,collides:true,rearWall:true,oldWall:false});
  await moveToBed(page);
  await page.keyboard.down("e");
  await page.waitForTimeout(350);
  await expect.poll(async()=>Number(await page.locator("#sleep-progress-track").getAttribute("aria-valuenow")))
    .toBeGreaterThan(0);
  await page.keyboard.up("e");
  await expect.poll(async()=>Number(await page.locator("#sleep-progress-track").getAttribute("aria-valuenow"))).toBe(0);
  await page.waitForTimeout(250);
  await expect(page.locator("#day")).toHaveText("Day 1");

  await finishBedHold(page);
  await expect(page.locator("#day")).toHaveText("Day 2");
  await expect(page.locator("#ledger-heading")).toHaveText("The Reckoning");
  await expect(page.locator("#ledger-page-content")).toContainText("GOLD AT DAWN");
  const day2=await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    return (await new CampaignStorage().loadGame())?.day;
  });
  expect(day2).toBe(2);
  await page.keyboard.press("Escape");
  await expect(page.locator("#merchant-ledger")).toBeVisible();
  await page.locator("#ledger-next").click();
  await expect(page.locator("#ledger-heading")).toHaveText("Goods & Receipts");
  await expect(page.locator("#ledger-page-content")).toContainText("No receipts were posted");
  // The third chapter contains the captured sleep recap, not a second hero dashboard.
  await expect(page.locator("#ledger-pages")).toHaveText("02 / 03");
  await expect(page.locator("#ledger-chapters button")).toHaveCount(3);
  await expect(page.locator("#ledger-next")).toBeEnabled();
  await expect(page.locator(".ledger-hero-card,.ledger-record")).toHaveCount(0);
  await page.locator("#ledger-skip").click();
  await expect(page.locator("#ledger-skip")).toHaveAttribute("aria-pressed","true");
  await expect(page.locator("#ledger-skip")).toHaveText("Enable animations");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 2.");
  await page.reload();
  await expect(page.locator("#merchant-ledger")).toBeVisible();
  await expect(page.locator("#day")).toHaveText("Day 2");
  await expect(page.locator("#ledger-heading")).toHaveText("Goods & Receipts");
  await expect(page.locator("#ledger-pages")).toHaveText("02 / 03");
  await expect(page.locator("#ledger-skip")).toHaveAttribute("aria-pressed","true");
  await expect(page.locator("#ledger-page-content")).toHaveClass(/ledger-no-animation/);
  await page.reload();
  await expect(page.locator("#ledger-heading")).toHaveText("Goods & Receipts");
  await page.keyboard.press("Home");
  await expect(page.locator("#ledger-heading")).toHaveText("The Reckoning");
  await page.keyboard.press("End");
  await expect(page.locator("#ledger-heading")).toHaveText("While You Were Sleeping");
  await expect(page.locator("#ledger-pages")).toHaveText("03 / 03");
  await expect(page.locator("#ledger-next")).toBeDisabled();
  await page.locator("#ledger-chapters button").first().click();
  await expect(page.locator("#ledger-heading")).toHaveText("The Reckoning");
  await page.locator("#ledger-skip").click();
  await expect(page.locator("#ledger-skip")).toHaveText("Skip animations");
  await expect(page.locator("#ledger-skip")).toHaveAttribute("aria-pressed","false");
  await page.locator("#ledger-begin").click();
  await expect(page.locator("#merchant-ledger")).not.toBeVisible();
  await expect(page.locator("#day")).toHaveText("Day 2");
  // Repeated key taps cannot advance the day without another full bed hold.
  await page.keyboard.press("e");
  await expect(page.locator("#day")).toHaveText("Day 2");
  expect(errors).toEqual([]);
});

test("bedtime includes the sleep recap; historical footage stays optional in the live timeline",async({page})=>{
  test.setTimeout(90000);
  await startNearDawn(page);
  await waitForWorld(page);
  await moveToBed(page);
  await finishBedHold(page);
  await expect(page.locator("#ledger-chapters button")).toHaveCount(3);
  await expect(page.locator(".ledger-record,.ledger-hero-card")).toHaveCount(0);
  await page.locator("#ledger-begin").click();
  await expect(page.locator("#merchant-ledger")).toBeHidden();
  await page.locator("#open-archive").click();
  await expect(page.locator("#archive-dialog")).toBeVisible();
  await expect(page.locator("#archive-summary")).toContainText("real highlights");
  await page.locator("#archive-close").click();
  await expect(page.locator("#day")).toHaveText("Day 2");
});

test("player can walk through former rear wall into the bedchamber",async({page})=>{
  await page.goto("./");
  // The shell can be visible before the asynchronous game scene is mounted.
  // Wait for game initialization before using the camera inspection helper.
  await expect(page.locator("#day")).toHaveText("Day 1");
  await page.evaluate(async()=>{
    (await import("/Dungeon-Shop-Master/tests/scene.ts"))
      .inspectPlayer({x:0,y:1.7,z:-6});
  });
  await page.locator("#renderCanvas").click();
  await page.keyboard.down("s");
  await page.waitForTimeout(1700);
  await page.keyboard.up("s");
  const pos=await page.evaluate(async()=>{
    return (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer();
  });
  expect(pos.z).toBeLessThan(-7.35);
  expect(pos.z).toBeGreaterThan(-12.1);
  expect(pos.collisions&&pos.gravity).toBe(true);
});

test("bedroom dressing preserves the collision-safe alcove and interactable bed",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  test.setTimeout(90000);
  await startNearDawn(page);
  await waitForWorld(page);
  const room=await page.evaluate(async()=>{
    return (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectBedroomAtmosphere();
  });
  // Parenting a movable bed uses Babylon's float32 world matrix; exact
  // decimal equality is not a meaningful placement invariant.
  expect(room.bed.x).toBeCloseTo(0.8,4);
  expect(room.bed.z).toBeCloseTo(-10.6,4);
  expect(room.bed).toMatchObject({collides:true,pickable:true,kind:"bed"});
  expect(room.entryClear).toBe(true);
  expect(room.entrancePiers).toBe(true);
  expect(room.wallSolid).toBe(true);
  expect(room.decorCount).toBeGreaterThan(0);
  expect(room.overlappingFloorSlabs).toBe(0);
  expect(room.decorInert).toBe(true);
  expect(room.furniture).toBe(true);
  expect(room.practicalLighting).toBe(true);
  await moveToBed(page);
  await finishBedHold(page);
  await expect(page.locator("#day")).toHaveText("Day 2");
  expect(errors).toEqual([]);
});

test("bedchamber entrance and bed interaction have separate, solid sightlines without the obsolete sign",async({page})=>{
  await page.goto("./");
  await waitForWorld(page);
  const probes=await page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectBedroomSightlines());
  expect(probes.rosterX).toBeCloseTo(-5.55,4);
  expect(probes.rightmostFrameX).toBeLessThan(-3.8);
  expect(probes.boardClearOfWall).toBe(true);
  expect(probes.obsoleteSignExists).toBe(false);
  expect(probes.furnitureHulls.map(hull=>hull.id)).toEqual([
    "chest","desk","candle-stool"]);
  expect(probes.furnitureHulls.every(hull=>
    hull.exists&&hull.solid&&hull.invisible&&hull.unpickable&&
    hull.width>=0.65)).toBe(true);
  expect(probes.wallLeftWidth).toBeGreaterThan(0.8);
  expect(probes.wallRightWidth).toBeGreaterThan(0.8);
  expect(probes.jambsSolid).toBe(true);
  expect(probes.lintelSolid).toBe(true);
  expect(probes.noteZ).toBeGreaterThan(probes.rearRockZ+0.2);

  await moveToBed(page);
  for(const name of ["bedroom-account-book","galvik-bed-chest","bed-candle"]){
    await page.evaluate(async(prop)=>
      (await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtBedroomProp(prop),name);
    await expect(page.locator("#sleep-bed-prompt")).toBeHidden();
  }
  await page.keyboard.down("e");
  await page.waitForTimeout(1700);
  await page.keyboard.up("e");
  await expect(page.locator("#day")).toHaveText("Day 1");
  await moveToBed(page);
  await expect(page.locator("#sleep-bed-prompt")).toBeVisible();
});

test("shop and sleeping cell reuse textured materials without changing collision or stocking",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  test.setTimeout(90000);
  await startNearDawn(page);
  await waitForWorld(page);
  await expect(page.locator("#day")).toHaveText("Day 1");
  const materials=await page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectDungeonSurfaces());
  expect(materials.textureCount).toBe(3);
  expect(materials.floorUVMax).toEqual({u:3.75,v:6.25});
  expect(materials.surfaceCount).toBe(materials.requestedCount);
  expect(materials.sharedWall).toBe(true);
  expect(materials.sharedTimber).toBe(true);
  expect(materials.sharedFloor).toBe(true);
  expect(materials.bedroomWallUVSpan).toBeGreaterThan(3);
  expect(materials.semanticShelf).toBeUndefined();
  expect(materials.hasPrebuiltShelf).toBe(false);
  expect(materials.solidWalls).toBe(true);
  expect(materials.idleDecor).toBe(true);
  await moveToBed(page);
  await finishBedHold(page);
  await expect(page.locator("#day")).toHaveText("Day 2");
  expect(errors).toEqual([]);
});

test("restarted indoor visitors do not jam the doorway after successive day ticks",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("./");
  await expect(page.locator("#day")).toHaveText("Day 1");
  // The visual-only positions came from the actual blocked day-3 browser trace.
  await page.evaluate(async()=>{
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).stageReturningNpcVisualsInsideShop();
  });
  const advance=()=>page.evaluate(()=>{
    const tick=(window as Window&{__shopTestAdvanceDay?:()=>void}).__shopTestAdvanceDay;
    if(!tick)throw new Error("Missing E2E day transition");
    tick();
  });
  await advance();
  await advance();
  await expect(page.locator("#day")).toHaveText("Day 3");
  const current=async()=>page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectNpcVisuals().visitors);
  const returning=(await current()).filter(v=>
    ["adventurer-1","adventurer-2"].includes(v.id)&&v.status==="at-shop");
  expect(returning.length).toBeGreaterThan(0);
  for(const npc of returning){
    expect(npc.z).toBeLessThan(4.5);
    if(npc.phase==="entering")expect(npc.shoppingPhase).toBe("resuming-in-shop");
  }
  await expect.poll(async()=> (await current()).filter(v=>
    returning.some(n=>n.id===v.id)).every(v=>v.phase!=="entering"),
    {timeout:8000}).toBe(true);
  expect((await current()).filter(v=>returning.some(n=>n.id===v.id))
    .every(v=>v.z<5.4)).toBe(true);
  expect(errors).toEqual([]);
});

test("a paid physical visitor crosses dawn, exits exactly once and cannot respawn on reload",async({page})=>{
  test.setTimeout(90000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  // Start paused and obtain an actual initialized actor checkpoint. Do not
  // race the initial autosave or accept a missing mesh as proof of departure.
  await page.goto("./?e2e-pause-world=1");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  await waitForWorld(page);
  await expect.poll(()=>page.evaluate(()=>typeof (window as any).__shopTestSaveTrafficNow)).toBe("function");
  const fixture=await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {withStockedSmallShelf}=await import("/Dungeon-Shop-Master/tests/browserShelfFixture.ts");
    const {forecastShoppingIntents}=await import("/Dungeon-Shop-Master/src/game/shopperIntents.ts");
    const {pickUpShopItem,payReservedShopCart}=await import("/Dungeon-Shop-Master/src/game/shopCarts.ts");
    const {lastWorldTickOfDay}=await import("/Dungeon-Shop-Master/src/game/worldClock.ts");
    const {shopPortalTravelLane,SHOP_PORTAL_OUTER_Z}=await import("/Dungeon-Shop-Master/src/game/shopPortal.ts");
    const {postShopRecoveryTicks}=await import("/Dungeon-Shop-Master/src/game/shopRotation.ts");
    const storage=new CampaignStorage();
    const checkpoint=await (window as any).__shopTestSaveTrafficNow() as import("../src/game/shopTraffic.ts").ShopTrafficCheckpoint;
    const saved=await storage.loadGame();
    if(!saved||!checkpoint.initialized||!checkpoint.actors.length)throw Error("Missing physical shop fixture");
    const actor=checkpoint.actors[0];
    const base=withStockedSmallShelf(createGameState(saved.seed));
    const tick=lastWorldTickOfDay(1)-1;
    const initial={...base,worldClock:{...base.worldClock,tick},
      adventurers:base.adventurers.map(h=>h.id===actor.heroId?
        {...h,status:"at-shop" as const,floor:"shop" as const,shopStayDays:0,
          gold:100,health:h.stats.maxHealth,inventory:{...h.inventory,bread:0,healing:0}}:
        {...h,status:"off-duty" as const,floor:"away" as const,offDutyUntilTick:tick+4800,shopStayDays:0}),
      shopTraffic:{...checkpoint,day:1,tick,actors:[],claims:[],shelfOwners:[]}};
    const line=forecastShoppingIntents(initial).get(actor.heroId)?.items[0];
    if(!line)throw Error("Fixture shopper has no available purchase");
    const held=pickUpShopItem(initial,actor.heroId,line.slotId).state;
    const paid=payReservedShopCart(held,actor.heroId).state;
    if(paid===held)throw Error("Fixture checkout failed");
    const hero=paid.adventurers.find(h=>h.id===actor.heroId)!;
    const x=shopPortalTravelLane("leaving"),z=SHOP_PORTAL_OUTER_Z-.8;
    // Explicit late-dusk fixture: already paid, physically walking out.
    // The following live movement, exit receipt and recovery are NOT staged.
    await storage.saveGame({...paid,shopTraffic:{...paid.shopTraffic,
      actors:[{...actor,x,z,phase:"leaving",shoppingPhase:"walking-out",
        route:[{x,z:SHOP_PORTAL_OUTER_Z}],waypoint:0,routeProgress:null,
        blockedSeconds:0,wait:0,requestActive:false,restockSeconds:null,
        wishItem:null,checkoutQueueIndex:-1,shoppingTargetSlot:null,toQueue:false}],
      doorY:{portal:3.8}}});
    return {id:hero.id,recovery:postShopRecoveryTicks(hero)};
  });
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Continued saved Day 1");
  await expect.poll(()=>page.evaluate(()=>typeof (window as any).__shopTestAdvanceDay)).toBe("function");
  const read=()=>page.evaluate(async id=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const s=await new CampaignStorage().loadGame();
    if(!s)return null;
    const hero=s.adventurers.find(h=>h.id===id);
    return {day:s.day,status:hero?.status,floor:hero?.floor,
      until:hero?.offDutyUntilTick,lastExit:hero?.lastShopExitTick,
      actor:s.shopTraffic.actors.find(a=>a.heroId===id)??null,
      sales:s.events.filter(e=>e.type==="sale"&&e.adventurerId===id),
      exits:s.events.filter(e=>e.type==="shop-departure"&&e.adventurerId===id),
      stays:s.events.filter(e=>e.type==="shop-stay"&&e.adventurerId===id&&e.day===2)};
  },fixture.id);
  const before=await read();
  expect(before).toMatchObject({day:1,status:"at-shop",actor:{phase:"leaving"},exits:[]});
  expect(before?.sales).toHaveLength(1);
  // Only the accounting boundary runs while the real physical clock is paused.
  await page.evaluate(()=>{(window as any).__shopTestAdvanceDay();});
  await expect(page.locator("#day")).toHaveText("Day 2");
  await expect.poll(read,{timeout:15000}).toMatchObject({
    day:2,status:"at-shop",floor:"shop",actor:{phase:"leaving"},exits:[],stays:[]});
  await page.evaluate(()=>{(window as any).__shopTestPauseWorld(false);});
  await expect.poll(async()=>(await read())?.exits.length,{timeout:20000}).toBe(1);
  await page.evaluate(async()=>{
    (window as any).__shopTestPauseWorld(true);
    await (window as any).__shopTestSaveTrafficNow();
  });
  const departed=await read();
  expect(departed).toMatchObject({day:2,status:"off-duty",floor:"away",actor:null,stays:[]});
  expect(departed?.sales).toEqual(before?.sales);
  expect(departed?.exits[0].day).toBe(2);
  expect(departed?.lastExit).toBe(departed?.exits[0].worldTick);
  expect(departed?.until).toBe(departed!.lastExit!+fixture.recovery);
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Continued saved Day 2");
  await waitForWorld(page);
  expect(await read()).toEqual(departed);
  const visible=await page.evaluate(async id=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectNpcVisuals()
      .visitors.some(h=>h.id===id),fixture.id);
  expect(visible).toBe(false);
  expect(errors).toEqual([]);
});
