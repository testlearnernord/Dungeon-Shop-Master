import {test,expect} from "@playwright/test";

test("the fourteenth door gives the player a chase and a ride, then restores the till",async({page},info)=>{
  test.setTimeout(280000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-main-menu");
  await expect(page.locator("#new-game")).toBeEnabled({timeout:35000});
  await page.evaluate(async()=>{
    localStorage.setItem("dungeon-shop-master-music-v1",JSON.stringify({
      enabled:true,volume:.35,selected:{combat:"blood-on-credit.mp3"},
    }));
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    await new CampaignStorage().saveGame({...createGameState(7351),escapeAttempts:13,shopClosed:true});
  });
  await page.goto("./?e2e-pause-world=1");
  const inspect=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectThreshold());
  const ward=page.locator("#threshold"),music=page.locator("#music-track");
  await expect(page.locator("#merchant-gold")).toHaveAttribute("data-amount","20g",{timeout:55000});
  const before=await inspect();
  // Detached effects do not bubble media events through the document.
  await page.evaluate(()=>{
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      const src=this.src.split("/").pop();
      if(src==="awake.mp3"||src==="prison-cart.mp3")
        this.addEventListener("playing",()=>{
          if(this.volume>0)document.body.dataset[src==="awake.mp3"?"voice":"hooves"]="playing";
        },{once:true});
      return play.call(this);
    };
  });
  await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer({x:-4,y:1.7,z:10.98}));
  await expect(page.locator(".ward-hint")).toContainText("Open shop",{timeout:20000});
  await page.keyboard.press("e");
  await expect(ward).toHaveAttribute("data-journey","well",{timeout:45000});
  await page.keyboard.down("w");
  try{
    await expect.poll(async()=>(await inspect()).walkZ,{timeout:26000}).toBeCloseTo(2.24,2);
    await page.locator("#renderCanvas").dispatchEvent("pointerdown",{button:0});
    await page.evaluate(()=>new Promise<void>(resolve=>{
      let frames=0;
      function step(){if(++frames<6)requestAnimationFrame(step);else resolve();}
      requestAnimationFrame(step);
    }));
    expect((await inspect()).walkZ).toBeCloseTo(2.24,2);
    await expect(ward.locator("p")).toContainText("Jump");
  }finally{await page.keyboard.up("w");}
  await page.keyboard.press("e");
  await expect(ward.locator("p")).toContainText("Floor Ten",{timeout:47000});
  const chase=page.locator("#music-combat-audio");
  await expect(music).toHaveText("A Place to Die – Reimagined V10");
  await expect(chase).toHaveJSProperty("paused",false);
  expect(await chase.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBeGreaterThanOrEqual(19.99);
  await expect(page.locator("#hud .crosshair")).toBeVisible();
  await page.keyboard.down("d");
  try{
    await expect.poll(async()=>(await inspect()).walkX,{timeout:14000}).toBeGreaterThan(.27);
  }finally{await page.keyboard.up("d");}
  await expect(ward).toHaveAttribute("data-phase","impact",{timeout:53000});
  await expect(chase).toHaveJSProperty("paused",true);
  await expect(chase).toHaveJSProperty("volume",0);
  await expect(page.locator("#music-shop-audio")).toHaveJSProperty("paused",true);
  await expect(ward.locator("p")).toContainText("Bethesda presents",{timeout:20000});
  await expect(music).toHaveText("A Road Through Snow",{timeout:10000});
  await expect(page.locator("#music-shop-audio")).toHaveJSProperty("paused",true);
  await expect(page.locator("body")).toHaveAttribute("data-hooves","playing");
  await expect(ward.locator("p")).toContainText("finally awake",{timeout:60000});
  await expect(page.locator("body")).toHaveAttribute("data-voice","playing");
  await expect(ward).toHaveAttribute("data-phase","grin",{timeout:24000});
  await expect(ward.locator("p")).toBeEmpty();
  await expect(music).toHaveText("A Road Through Snow");
  // Software-rendered screenshots can take longer than the entire reveal.
  // The stepped fixture covers the individual frames. Capture only after the timed checks.
  if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath("reveal.jpg")});
  await expect(ward).not.toHaveAttribute("data-journey","well",{timeout:38000});
  await expect(music).toHaveText("A Place to Return – Reimagined");
  await expect(page.locator("#music-cart-audio")).toHaveJSProperty("paused",true);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("dungeon-shop-master-music-v1")!).selected.combat))
    .toBe("blood-on-credit.mp3");
  expect((await inspect()).scenes).toBe(before.scenes);
  expect((await inspect()).playerZ).toBeCloseTo(-4.5,1);
  expect(errors).toEqual([]);
});
