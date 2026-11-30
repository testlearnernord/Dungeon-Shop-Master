import {expect,test,errors as playwrightErrors} from "@playwright/test";

test("measure one full day of actual black-screen sleep without skipping world ticks",async({page})=>{
  test.skip(process.env.FULL_DAY_SLEEP_AUDIT!=="1","Explicit timing audit only");
  test.setTimeout(330000);
  const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-pause-world");
  const saveStatus=page.locator("#save-status");
  // A fresh isolated runner can hit the application's bounded IndexedDB
  // open timeout during cold boot. Retry that specific startup failure
  // once, before the measurement, without changing production persistence,
  // deleting browser data or accepting an in-memory campaign.
  await expect(saveStatus).toHaveText(/^(Saved Day 1\.|Save error:)/,{timeout:30000});
  if((await saveStatus.textContent())?.includes("Opening campaign storage timed out")){
    console.log("FULL_DAY_SLEEP_BOOT_RETRY "+await saveStatus.textContent());
    await page.reload();
  }
  await expect(saveStatus).toHaveText(/^(Saved Day 1\.|Continued saved Day 1)/,{timeout:30000});
  // A cold Vite import can trigger a full reload. Import and observe
  // readiness in one document; do not make a short locator call between
  // two navigations. Missing DOM/hooks mean "not ready", not test failure.
  let readyDocument:number|null=null;
  await expect.poll(async()=>{
    try{
      const documentStart=await page.evaluate(async()=>{
        const scene=await import("/Dungeon-Shop-Master/tests/scene.ts");
        if(!scene.shopSceneReady())return null;
        const hooks=window as Window&{__shopTestEmployeeAuditSnapshot?:()=>unknown;
          __shopTestReadProfile?:()=>unknown};
        if(!hooks.__shopTestEmployeeAuditSnapshot||!hooks.__shopTestReadProfile)return null;
        scene.aimAtBed();
        const status=document.querySelector("#save-status")?.textContent??"";
        const prompt=document.querySelector<HTMLElement>("#sleep-bed-prompt");
        if(!/^(Saved Day 1\.|Continued saved Day 1)/.test(status)||
          !prompt||prompt.getClientRects().length===0||getComputedStyle(prompt).visibility==="hidden")
          return null;
        return performance.timeOrigin;
      });
      const stable=documentStart!==null&&readyDocument===documentStart;
      readyDocument=documentStart;
      return stable;
    }catch(error){
      if(!/Execution context was destroyed|Cannot find context|navigation/.test(String(error)))throw error;
      readyDocument=null;return false;
    }
  },{timeout:60000,intervals:[250,500,1000]}).toBe(true);
  await expect(page.locator("#sleep-bed-prompt")).toBeVisible();
  await expect(page.locator("#world-events, #day-history")).toHaveCount(0);
  await expect(page.locator("#world-event-feed")).toHaveCount(1);
  await expect(page.locator("#sales-ledger")).toHaveCount(1);
  const snapshot=()=>page.evaluate(()=>(window as Window&{__shopTestEmployeeAuditSnapshot:()=>any}).__shopTestEmployeeAuditSnapshot());
  const profile=()=>page.evaluate(()=>(window as Window&{__shopTestReadProfile:()=>Record<string,{ms:number;calls:number;maxMs:number}>}).__shopTestReadProfile());
  const before=await snapshot();
  expect(before.day).toBe(1);expect(before.tick).toBe(0);
  await profile();
  await page.evaluate(()=>{
    const root=document.querySelector<HTMLElement>("#world-event-feed")!;
    let resting=root.dataset.resting==="true",createdWhileResting=0;
    const observer=new MutationObserver(records=>{
      for(const record of records){
        if(record.type==="attributes")resting=record.oldValue!=="true";
        else if(resting)for(const node of record.addedNodes)
          if(node instanceof HTMLElement&&node.classList.contains("world-feed-toast"))
            createdWhileResting++;
      }
    });
    observer.observe(root,{subtree:true,childList:true,attributes:true,
      attributeFilter:["data-resting"],attributeOldValue:true});
    (window as Window&{__readSleepToastAudit?:()=>number}).__readSleepToastAudit=()=>{
      observer.disconnect();
      return createdWhileResting;
    };
  });
  await page.keyboard.down("e");
  await expect(page.locator("#sleep-fade")).toHaveClass(/active/);
  const start=Date.now();
  await page.keyboard.up("e");
  // A bounded audit must retain useful measurements even if it cannot
  // finish. Read counters in intervals, merge additive totals and maxima,
  // and never retry or restart the simulation during the timed period.
  const phases:Record<string,{ms:number;calls:number;maxMs:number}>={};
  const collect=async()=>{
    const sample=await profile();
    for(const [name,value] of Object.entries(sample)){
      const total=phases[name]??{ms:0,calls:0,maxMs:0};
      phases[name]={ms:total.ms+value.ms,calls:total.calls+value.calls,
        maxMs:Math.max(total.maxMs,value.maxMs)};
    }
  };
  let complete=false;
  const deadline=start+180000;
  while(Date.now()<deadline&&!complete){
    try{
      await page.locator("#merchant-ledger").waitFor({state:"visible",
        timeout:Math.min(15000,Math.max(1,deadline-Date.now()))});
      complete=true;
    }catch(error){
      if(!(error instanceof playwrightErrors.TimeoutError))throw error;
    }
    await collect();
    const progress=await snapshot();
    console.log("FULL_DAY_SLEEP_PROGRESS "+JSON.stringify({
      elapsedMs:Date.now()-start,tick:progress.tick,day:progress.day,
      complete,phases
    }));
  }
  const elapsedMs=Date.now()-start;
  const after=await snapshot();
  await collect();
  console.log("FULL_DAY_SLEEP_AUDIT "+JSON.stringify({
    scenario:"fresh campaign; default employee priorities",complete,elapsedMs,
    startTick:before.tick,endTick:after.tick,day:after.day,
    ticksPerSecond:(after.tick-before.tick)/(elapsedMs/1000),
    phases,errors
  }));
  expect(errors).toEqual([]);
  expect(complete,"180s measurement budget exhausted; inspect reported committed tick and phase timings").toBe(true);
  expect(after.tick).toBe(28800);expect(after.day).toBe(2);
  const echoes=await page.evaluate(()=>{
    const hooks=window as Window&{
      __shopTestSleepEchoRecap:()=>{startTick:number;endTick:number;completed:boolean;echoes:{observedTick:number;entry:{id:string}}[]};
      __readSleepToastAudit:()=>number;
    };
    return {recap:hooks.__shopTestSleepEchoRecap(),createdWhileResting:hooks.__readSleepToastAudit()};
  });
  expect(echoes.createdWhileResting).toBe(0);
  expect(echoes.recap).toMatchObject({startTick:0,endTick:28800,completed:true});
  expect(echoes.recap.echoes.length).toBeGreaterThan(0);
  const ids=echoes.recap.echoes.map(e=>e.entry.id);
  expect(new Set(ids).size).toBe(ids.length);
  const ticks=echoes.recap.echoes.map(e=>e.observedTick);
  expect(ticks.every(t=>t>=0&&t<=28800)).toBe(true);
  expect(ticks).toEqual([...ticks].sort((a,b)=>a-b));
  // Inclusive child timings are attributed separately. They overlap their
  // parent counters; do not sum them as independent elapsed phases.
  expect(phases["world-scheduler"]?.calls).toBe(28799);
  expect(phases["store-world-notify"]?.calls).toBe(28799);
  expect(phases["dawn-reducer"]?.calls).toBe(1);
  expect(phases["world-event-movement"]?.calls).toBeGreaterThan(0);
  // Only a final projection flush is needed behind the black screen.
  // An asynchronous portrait load during the initial fade may add a
  // pre-session board paint; it cannot repaint during the timed ticks.
  expect(phases["hud-day-render"]?.calls).toBe(1);
  expect(phases["roster-board-paint"]?.calls).toBeGreaterThanOrEqual(1);
  expect(phases["roster-board-paint"]?.calls).toBeLessThanOrEqual(2);
  expect(phases["hud-visitor-reconcile"]?.calls).toBeGreaterThan(0);
  for(const name of ["world-step","npc-step","employee-step"])expect(phases[name]?.calls).toBe(28800);
  await expect(page.locator("#save-status")).toHaveText("Saved Day 2.",{timeout:20000});
  const saved=await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const s=await new CampaignStorage().loadGame();
    return {day:s?.day,tick:s?.worldClock.tick,dayStarts:s?.events.filter(e=>e.type==="day-started").length};
  });
  expect(saved).toEqual({day:2,tick:28800,dayStarts:1});
  await page.locator("#ledger-chapters button").nth(2).click();
  await expect(page.locator("#ledger-heading")).toHaveText("While You Were Sleeping");
  const rows=page.locator(".ledger-echo");
  await expect(rows).toHaveCount(ids.length);
  expect(await rows.evaluateAll(nodes=>nodes.map(node=>(node as HTMLElement).dataset.echoId))).toEqual(ids);
  const displayed=await rows.allTextContents();
  // This fresh deterministic campaign must provide a genuine historical
  // recording. Resolve against the durable dawn checkpoint, not a fixture
  // tape or a guessed encounter. Prefer an ordinary recorded victory.
  const link=await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {sleepEchoReplayTarget}=await import("/Dungeon-Shop-Master/src/ledgerSleepEchoes.ts");
    const {findCommittedDeathFootage}=await import("/Dungeon-Shop-Master/src/game/deathFootage.ts");
    const state=await new CampaignStorage().loadGame();
    const recap=(window as Window&{__shopTestSleepEchoRecap:()=>import("../src/game/sleepEchoCapture.ts").SleepEchoRecap}).__shopTestSleepEchoRecap();
    if(!state)return null;
    const available=recap.echoes.filter(e=>sleepEchoReplayTarget(state,e.entry.target));
    const selected=available.find(e=>e.entry.target.kind==="recorded-fight")??available[0];
    if(!selected)return null;
    const target=selected.entry.target;
    const tape=target.kind==="death-footage"?findCommittedDeathFootage(state,target.heroId,target.signalId):target;
    return {echoId:selected.entry.id,tape};
  });
  expect(link,"Deterministic campaign must exercise a real recording link").not.toBeNull();
  const button=rows.filter({has:page.locator(".ledger-echo-watch")});
  expect(await button.count()).toBeGreaterThan(0);
  const watch=rows.locator(".ledger-echo-watch");
  const rowIds=await rows.evaluateAll(nodes=>nodes.filter(node=>node.querySelector(".ledger-echo-watch"))
    .map(node=>(node as HTMLElement).dataset.echoId));
  const linkIndex=rowIds.indexOf(link!.echoId);
  expect(linkIndex).toBeGreaterThanOrEqual(0);
  // Release the test's global pause: the real ledger and replay locks must
  // keep world time frozen without the E2E pause masking a regression.
  await page.evaluate(()=>(window as Window&{__shopTestPauseWorld:(paused:boolean)=>void}).__shopTestPauseWorld(false));
  const beforeWatch=await snapshot();
  await watch.nth(linkIndex).click();
  await expect(page.locator("#merchant-ledger")).not.toBeVisible();
  await expect(page.locator("#dungeon-hud")).toBeVisible();
  if(link!.tape.kind==="recorded-fight"||link!.tape.kind==="expedition-recording"){
    await expect(page.locator("#dungeon-replay-select")).toHaveValue(link!.tape.eventId);
  }else if(link!.tape.kind==="party-boss-recording"){
    await expect(page.locator("#dungeon-mode-description")).toContainText("ARCHIVED FLOOR 10");
  }else throw Error("Historical link resolved to a non-recording target");
  if(link!.tape.kind==="recorded-fight"){
    await expect(page.locator("#dungeon-return-from-combat")).toBeVisible();
  }
  // Allow enough real time for many 50ms world slices. A paused snapshot
  // observed only immediately after the click is not a meaningful guard.
  await page.waitForTimeout(1000);
  expect(await snapshot()).toEqual(beforeWatch);
  if(await page.locator("#dungeon-return-from-combat").isVisible())
    await page.locator("#dungeon-return-from-combat").click();
  if(await page.locator("#dungeon-hud").isVisible())
    await page.locator("#close-dungeon").click();
  await expect(page.locator("#merchant-ledger")).toBeVisible({timeout:15000});
  await expect(page.locator("#ledger-heading")).toHaveText("While You Were Sleeping");
  await expect(watch.nth(linkIndex)).toBeFocused();
  expect(await rows.allTextContents()).toEqual(displayed);
  expect(await snapshot()).toEqual(beforeWatch);
  expect(await page.locator(".world-feed-toast").evaluateAll(nodes=>nodes.map(node=>(node as HTMLElement).dataset.feedId))
    .then(active=>active.some(id=>id!==undefined&&ids.includes(id)))).toBe(false);
  await page.evaluate(()=>(window as Window&{__shopTestPauseWorld:(paused:boolean)=>void}).__shopTestPauseWorld(true));
  await page.reload();
  await expect(page.locator("#merchant-ledger")).toBeVisible({timeout:30000});
  await expect(page.locator("#ledger-heading")).toHaveText("While You Were Sleeping");
  expect(await rows.allTextContents()).toEqual(displayed);
  // A restored folio still owns its pending day transition. Closing it is
  // a UI action, not another day settlement. The normal clock must resume.
  expect((await snapshot()).tick).toBe(28800);
  await page.locator("#ledger-begin").click();
  await expect(page.locator("#merchant-ledger")).not.toBeVisible();
  expect(await page.evaluate(()=>sessionStorage.getItem("dungeon-shop:pending-merchant-ledger"))).toBeNull();
  await page.evaluate(()=>(window as Window&{__shopTestPauseWorld:(paused:boolean)=>void}).__shopTestPauseWorld(false));
  await expect.poll(async()=>(await snapshot()).tick,{timeout:15000}).toBeGreaterThan(28810);
  expect((await snapshot()).day).toBe(2);
  expect(errors).toEqual([]);
});
