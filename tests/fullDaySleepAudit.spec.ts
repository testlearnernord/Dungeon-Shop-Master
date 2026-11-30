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
  // Importing the scene diagnostic can trigger Vite's one-time dependency
  // discovery and a full-page navigation. Catch evaluation failure OUTSIDE
  // the browser context as well as an unready scene inside it. Only accept
  // two consecutive ready observations of the same document, before timing.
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
        return performance.timeOrigin;
      });
      const status=await saveStatus.textContent({timeout:2000});
      const prompt=await page.locator("#sleep-bed-prompt").isVisible();
      if(documentStart===null||!prompt||!(/^(Saved Day 1\.|Continued saved Day 1)/.test(status??""))){
        readyDocument=null;return false;
      }
      const stable=readyDocument===documentStart;
      readyDocument=documentStart;
      return stable;
    }catch(error){
      if(!/Execution context was destroyed|Cannot find context|navigation|Target page, context or browser has been closed/.test(String(error)))throw error;
      readyDocument=null;return false;
    }
  },{timeout:30000,intervals:[250,500,1000]}).toBe(true);
  await expect(page.locator("#sleep-bed-prompt")).toBeVisible();
  const snapshot=()=>page.evaluate(()=>(window as Window&{__shopTestEmployeeAuditSnapshot:()=>any}).__shopTestEmployeeAuditSnapshot());
  const profile=()=>page.evaluate(()=>(window as Window&{__shopTestReadProfile:()=>Record<string,{ms:number;calls:number;maxMs:number}>}).__shopTestReadProfile());
  const before=await snapshot();
  expect(before.day).toBe(1);expect(before.tick).toBe(0);
  await profile();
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
  for(const name of ["world-step","npc-step","employee-step"])expect(phases[name]?.calls).toBe(28800);
  await expect(page.locator("#save-status")).toHaveText("Saved Day 2.",{timeout:20000});
  const saved=await page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const s=await new CampaignStorage().loadGame();
    return {day:s?.day,tick:s?.worldClock.tick,dayStarts:s?.events.filter(e=>e.type==="day-started").length};
  });
  expect(saved).toEqual({day:2,tick:28800,dayStarts:1});
});
