import {expect,test} from "@playwright/test";

test("the full prologue holds the real opening tick and hands the running shop track to Day 1",async({page},info)=>{
  test.setTimeout(240000);
  const errors:string[]=[];
  let release!:()=>void;
  const download=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/audio/voice/galvik-prologue.mp3*",async route=>{
    await download;await route.continue();
  });
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-main-menu");
  await expect(page.locator("#menu-prologue")).toBeHidden();
  await page.locator("#new-game").click();
  const reel=page.locator("#galvik-prologue");
  const tick=()=>page.evaluate(()=>(window as any).__shopTestEmployeeAuditSnapshot().tick);
  await expect(reel).toHaveAttribute("data-picture","live",{timeout:45000});
  await expect(page.locator("#prologue-status")).toContainText("Loading");
  await page.waitForTimeout(1700);
  await expect(reel).not.toHaveAttribute("data-shot",/.+/);
  expect(await page.locator("#music-shop-audio").evaluate((a:HTMLAudioElement)=>a.currentTime)).toBe(0);
  release();
  await expect(reel).toHaveAttribute("data-shot","threshold",{timeout:25000});
  await expect(reel.locator("img, canvas")).toHaveCount(0);
  const opening=await tick();
  const camera=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPrologueCamera());
  await page.keyboard.press("Space");
  await expect(page.locator("#pause-prologue")).toHaveText("Resume");
  await expect(reel.locator("audio")).toHaveJSProperty("paused",true);
  const held=await camera();
  const sampled=await page.evaluateHandle(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).observePrologueAction());
  expect(held.lights).toBeLessThanOrEqual(8);
  await page.keyboard.press("b");
  await page.keyboard.press("n");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.locator("#pause-prologue").click();
  await expect.poll(()=>reel.locator("audio").evaluate((a:HTMLAudioElement)=>a.currentTime),{timeout:20000}).toBeGreaterThan(1);
  await expect.poll(async()=>(await camera()).z,{timeout:15000}).not.toEqual(held.z);
  await expect(reel).toHaveAttribute("data-shot","promise",{timeout:25000});
  await expect(reel.locator("audio")).toHaveJSProperty("muted",true);
  await expect(reel).toContainText(/Tettel I’d|candle burned/);
  if(process.env.DSM_THRESHOLD_STILLS){
    await page.keyboard.press("Space");
    await page.screenshot({path:info.outputPath("promise.jpg")});
    await page.keyboard.press("Space");
  }
  await expect.poll(()=>reel.getAttribute("data-shot"),{timeout:60000}).toMatch(/portrait|tettel|forge|table|catacombs/);
  expect(await tick()).toBe(opening);
  const audio=await reel.locator("audio").evaluate((v:HTMLAudioElement)=>({
    audible:!v.muted&&!v.paused&&v.volume>0,seconds:v.currentTime,decoded:(v as any).webkitAudioDecodedByteCount,
  }));
  expect(audio.audible).toBe(true);
  expect(audio.seconds).toBeGreaterThan(25);
  expect(audio.decoded).toBeGreaterThan(0);
  await expect(reel).not.toHaveAttribute("data-lighting","simple");
  await expect(reel).toBeHidden({timeout:100000});
  await expect(reel.locator("audio")).toHaveCount(0);
  await expect(reel).not.toHaveAttribute("data-lighting","simple");
  const action=await sampled.evaluate(stop=>stop());
  expect(action.seen,action.frames.join(", ")).toEqual(["drag","fight","spikes","wall"]);
  expect(await camera()).toMatchObject({lantern:false,stage:false});
  await expect.poll(async()=>(await camera()).clock,{timeout:15000}).toBe(true);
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
  // Keep actual camera, geometry and GL context. Suppress only lit
  // programs, the same symptom as a driver rejecting the light blocks.
  await page.evaluate(()=>{
    const gl=WebGL2RenderingContext.prototype;
    const draw=gl.drawElements;
    const lit=new WeakMap<WebGLProgram,boolean>();
    gl.drawElements=function(...args){
      if((window as any).missingGeometry){
        const program=this.getParameter(this.CURRENT_PROGRAM);
        if(program&&!lit.has(program))lit.set(program,this.getUniformBlockIndex(program,"Light0")!==this.INVALID_INDEX);
        if(lit.get(program))return;
      }
      return draw.apply(this,args);
    };
  });
  await page.locator("#menu-prologue").click();
  const reel=page.locator("#galvik-prologue");
  await expect(reel).toHaveAttribute("data-shot","threshold",{timeout:45000});
  await expect(page.locator("#voice-prologue")).toHaveText("Voice off");
  await expect(reel.locator("audio")).not.toHaveAttribute("src",/.+/);
  await expect(reel.locator("p")).not.toBeEmpty({timeout:20000});
  await expect(reel).not.toHaveAttribute("data-lighting","simple");
  await page.evaluate(()=>{(window as any).missingGeometry=true;});
  await expect(reel).toHaveAttribute("data-lighting","simple",{timeout:20000});
  await expect(reel).toHaveAttribute("data-picture","live",{timeout:20000});
  await expect(reel).not.toHaveAttribute("data-shot","threshold",{timeout:30000});
  await expect(reel.locator("img, canvas")).toHaveCount(0);
  await page.locator("#voice-prologue").click();
  await expect.poll(()=>reel.locator("audio").evaluate((a:HTMLAudioElement)=>!a.paused&&a.currentTime>14&&a.volume>0),{timeout:20000}).toBe(true);
  await page.locator("#skip-prologue").click();
  await expect(page.locator("#menu-load")).toBeEnabled({timeout:30000});
  expect(await saves()).toEqual(before);
});


test("a rejected narration start offers a real user gesture and resumes from the opening",async({page})=>{
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    let reject=true;
    HTMLMediaElement.prototype.play=function(){
      if(reject&&this.src.includes("galvik-prologue")){
        reject=false;
        return Promise.reject(new DOMException("Gesture required","NotAllowedError"));
      }
      return play.call(this);
    };
  });
  await page.goto("./?e2e-main-menu");
  await page.locator("#new-game").click();
  const reel=page.locator("#galvik-prologue");
  await expect(page.locator("#voice-prologue")).toHaveText("Play voice",{timeout:45000});
  await expect(reel).not.toHaveAttribute("data-shot",/.+/);
  await page.locator("#voice-prologue").click();
  await expect(reel).toHaveAttribute("data-shot","threshold",{timeout:20000});
  await expect.poll(()=>reel.locator("audio").evaluate((v:HTMLAudioElement)=>v.currentTime)).toBeGreaterThan(1);
  await page.keyboard.press("Escape");
  await expect(reel).toBeHidden({timeout:10000});
});
