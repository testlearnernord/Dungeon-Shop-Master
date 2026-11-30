import {expect,test} from "@playwright/test";

test("measure one full day of actual black-screen sleep without skipping world ticks",async({page})=>{
  test.skip(process.env.FULL_DAY_SLEEP_AUDIT!=="1","Explicit timing audit only");
  test.setTimeout(300000);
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
  await expect.poll(async()=>page.evaluate(async()=>{
    try{(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtBed();return true;}catch{return false;}
  }),{timeout:30000}).toBe(true);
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
  let complete=true;
  try{await page.locator("#merchant-ledger").waitFor({state:"visible",timeout:180000});}
  catch{complete=false;}
  const elapsedMs=Date.now()-start;
  const after=await snapshot(),phases=await profile();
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
