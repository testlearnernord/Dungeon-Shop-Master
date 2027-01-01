import {expect,test} from "@playwright/test";

test("the full prologue holds the real opening tick and hands the running shop track to Day 1",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-main-menu");
  await expect(page.locator("#menu-prologue")).toBeHidden();
  await page.locator("#new-game").click();
  const reel=page.locator("#galvik-prologue");
  const tick=()=>page.evaluate(()=>(window as any).__shopTestEmployeeAuditSnapshot().tick);
  await expect(reel).toHaveAttribute("data-shot",/.+/,{timeout:30000});
  const opening=await tick();
  await page.keyboard.press("Space");
  await expect(page.locator("#pause-prologue")).toHaveText("Resume");
  await expect(reel.locator("audio")).toHaveJSProperty("paused",true);
  await page.keyboard.press("b");
  await page.keyboard.press("n");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.locator("#pause-prologue").click();
  await expect.poll(()=>reel.locator("audio").evaluate((a:HTMLAudioElement)=>a.currentTime),{timeout:20000}).toBeGreaterThan(1);
  await expect.poll(()=>reel.getAttribute("data-shot"),{timeout:60000}).toMatch(/portrait|tettel|forge|table|catacombs/);
  expect(await tick()).toBe(opening);
  await expect(reel).toBeHidden({timeout:100000});
  await expect(reel.locator("audio")).toHaveCount(0);
  await expect(page.locator(".first-day-hint")).toContainText("Press N",{timeout:15000});
  await expect.poll(tick).toBeGreaterThan(opening);
  expect(await page.locator("#music-shop-audio").evaluate((a:HTMLAudioElement)=>[a.paused,a.currentTime>85,a.volume])).toEqual([false,true,.35]);
  expect(errors).toEqual([]);
});

test("reduced motion and muted preview returns to the title without touching either save",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("./?e2e-main-menu");
  await expect(page.locator("#new-game")).toBeEnabled({timeout:30000});
  await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const storage=new CampaignStorage();
    await storage.saveGame(createGameState(42));
    await storage.saveGame(createGameState(7351));
    for(const key of ["music","sfx"])localStorage.setItem("dungeon-shop-master-"+key+"-v1",JSON.stringify({enabled:false}));
  });
  const saves=()=>page.evaluate(async()=>{
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const storage=new CampaignStorage();
    return [await storage.loadGame(),await storage.loadBackup()];
  });
  await page.reload();
  const before=await saves();
  expect(before.map(s=>s?.seed)).toEqual([7351,42]);
  // Simulate a driver that paints only additive lights after the door.
  // Leave the actual canvas, renderer, picture check and player input intact.
  await page.evaluate(()=>{
    const gl=WebGL2RenderingContext.prototype;
    const draw=gl.drawElements;
    gl.drawElements=function(...args){
      if((window as any).missingGeometry&&!this.isEnabled(this.BLEND))return;
      return draw.apply(this,args);
    };
  });
  await page.locator("#menu-prologue").click();
  const reel=page.locator("#galvik-prologue");
  await expect(reel).toHaveAttribute("data-shot",/.+/,{timeout:30000});
  await expect(reel.locator("audio")).toHaveCount(0);
  await expect(reel.locator("p")).not.toBeEmpty({timeout:20000});
  await expect(reel).toHaveAttribute("data-picture","live",{timeout:20000});
  await page.evaluate(()=>{(window as any).missingGeometry=true;});
  await expect(reel).not.toHaveAttribute("data-shot","threshold",{timeout:25000});
  await expect(reel).toHaveAttribute("data-picture","still",{timeout:15000});
  const still=reel.locator(".prologue-still:not([hidden])");
  await expect(still).toBeVisible();
  expect(await still.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(1000);
  await page.evaluate(()=>{(window as any).missingGeometry=false;});
  await expect(reel).toHaveAttribute("data-picture","live",{timeout:15000});
  await page.locator("#skip-prologue").click();
  await expect(page.locator("#menu-load")).toBeEnabled({timeout:30000});
  expect(await saves()).toEqual(before);
});
