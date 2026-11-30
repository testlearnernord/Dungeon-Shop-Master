import {expect,test} from "@playwright/test";

test("real bed sleep interleaves world, shopper and worker steps behind the black screen",async({page})=>{
  test.setTimeout(120000);
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  const fixture=await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {lastWorldTickOfDay}=await import("/Dungeon-Shop-Master/src/game/worldClock.ts");
    const {withStockedSmallShelf}=await import("/Dungeon-Shop-Master/tests/browserShelfFixture.ts");
    const {forecastShoppingIntents}=await import("/Dungeon-Shop-Master/src/game/shopperIntents.ts");
    const {pickUpShopItem,cartTotal}=await import("/Dungeon-Shop-Master/src/game/shopCarts.ts");
    const {frontCheckoutPoint}=await import("/Dungeon-Shop-Master/src/game/checkoutQueue.ts");
    const {counterDockPoint}=await import("/Dungeon-Shop-Master/src/game/shopLayout.ts");
    const base=withStockedSmallShelf(createGameState(7351)),tick=lastWorldTickOfDay(1)-160;
    const buyer=base.adventurers.find(h=>h.status==="at-shop")!;
    // Start at an actual reserved checkout, not a synthetic payment. Keep
    // other visitors off duty so their paths cannot change this short test.
    let state={...base,cellarDoorOpen:true,worldClock:{...base.worldClock,tick},
      shopTraffic:{...base.shopTraffic,tick},
      adventurers:base.adventurers.map(h=>h.id===buyer.id?
        {...h,gold:100,inventory:{...h.inventory,bread:0,healing:1}}:
        {...h,status:"off-duty" as const,floor:"away" as const,offDutyUntilTick:tick+1000,shopStayDays:0})};
    const plan=forecastShoppingIntents(state).get(buyer.id);
    const line=plan?.items.find(i=>i.itemId==="bread");
    if(!line)throw Error("Sleep fixture needs real stocked bread.");
    const held=pickUpShopItem(state,buyer.id,line.slotId).state;
    if(held===state)throw Error("Sleep fixture could not reserve the basket.");
    const point=frontCheckoutPoint(held.shopLayout,held.shopRoom);
    if(!point)throw Error("No physical checkout dock.");
    const dock=counterDockPoint(held.shopLayout,"staff");
    const cart=held.shopCarts[0],total=cartTotal(cart);
    await new CampaignStorage().saveGame({...held,
      shopTraffic:{...held.shopTraffic,initialized:true,actors:[{
        heroId:buyer.id,...point,yaw:0,slot:0,gateSide:"portal",phase:"queueing",
        shoppingPhase:"awaiting-checkout",shoppingReason:"interested",
        shoppingTargetSlot:null,checkoutQueueIndex:0,route:[],waypoint:0,
        toQueue:false,intentKey:"sleep-fixture",targetIndex:0,wait:0,elapsed:0,
        blockedSeconds:0,routeProgress:null,trafficReroutes:0,idleYieldCooldown:0,
        requestActive:false,roamLeg:0,restockSeconds:null,wishItem:null,
        walkSpeed:1.15,animationTime:0,performanceTime:0,browseSide:-1,
      }],claims:[{heroId:buyer.id,role:"checkout",point}]},
      employees:held.employees.map(e=>({...e,...dock,lastStepTick:tick,nextPlanTick:tick,
        priorities:{...e.priorities,cashier:1 as const}}))});
    return {buyer:buyer.id,balance:held.shopEconomy.balance,total};
  });
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Continued saved Day 1");
  await expect.poll(async()=>page.evaluate(async()=>{
    try{(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtBed();return true;}catch{return false;}
  }),{timeout:30000}).toBe(true);
  await expect(page.locator("#sleep-bed-prompt")).toBeVisible();
  const readProfile=()=>page.evaluate(()=>(window as Window&{__shopTestReadProfile:()=>Record<string,{calls:number}>}).__shopTestReadProfile());
  await readProfile();
  await page.keyboard.down("e");
  await expect(page.locator("#sleep-fade")).toHaveClass(/active/);
  await page.keyboard.up("e");
  await expect(page.locator("#merchant-ledger")).toBeVisible({timeout:60000});
  await expect(page.locator("#day")).toHaveText("Day 2");
  const profile=await readProfile();
  for(const phase of ["world-step","npc-step","employee-step"])
    expect(profile[phase]?.calls).toBe(160);
  await expect(page.locator("#sleep-fade")).not.toHaveClass(/active/);
  // Durable IndexedDB acknowledgement is still mandatory. Slow CI may
  // finish the transaction after the modal appears; no assertion is skipped.
  await expect(page.locator("#save-status")).toHaveText("Saved Day 2.",{timeout:20000});
  const saved=await page.evaluate(async(id)=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const state=await new CampaignStorage().loadGame();
    return {day:state?.day,tick:state?.worldClock.tick,dayStarts:state?.events.filter(e=>e.type==="day-started").length,
      balance:state?.shopEconomy.balance,gold:state?.adventurers.find(h=>h.id===id)?.gold,
      sales:state?.events.filter(e=>e.type==="sale"&&e.adventurerId===id).map(e=>({day:e.day,revenue:e.revenue,message:e.message})),
      tips:state?.events.filter(e=>e.type==="tip").length,carts:state?.shopCarts.length};
  },fixture.buyer);
  expect(saved).toMatchObject({day:2,tick:28800,dayStarts:1,
    balance:fixture.balance+fixture.total,gold:100-fixture.total,tips:0,carts:0});
  expect(saved.sales).toHaveLength(1);
  expect(saved.sales?.[0]).toMatchObject({day:1,revenue:fixture.total,message:expect.stringContaining("Served by Tettel.")});
  expect(errors).toEqual([]);
});
