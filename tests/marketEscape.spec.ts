import {expect,test} from "@playwright/test";

test("the seventh door takes two dream orders and returns to the real shop after the claw strike",async({page},info)=>{
  test.setTimeout(300000);
  const errors:string[]=[];
  page.on("pageerror",error=>{errors.push(error.message);console.error(error.message);});
  await page.goto("./?e2e-main-menu");
  await expect(page.locator("#new-game")).toBeEnabled({timeout:35000});
  await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    await new CampaignStorage().saveGame({...createGameState(7351),escapeAttempts:6,shopClosed:true});
  });
  await page.goto("./?e2e-pause-world=1");
  const hint=page.locator(".ward-hint"),ward=page.locator("#threshold"),line=ward.locator("p");
  const inspect=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectThreshold());
  const snap=async(name:string)=>{
    if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath(name+".jpg"),quality:90});
  };
  await expect.poll(async()=>page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).shopSceneReady()),{timeout:50000}).toBe(true);
  const gold=page.locator("#merchant-gold");
  await expect(gold).toHaveAttribute("data-amount","20g",{timeout:30000});
  const before=await inspect();
  await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer({x:-4,y:1.7,z:10.98}));
  await expect(hint).toContainText("Open shop",{timeout:15000});
  await page.keyboard.press("e");
  await expect(ward).toHaveAttribute("data-journey","market",{timeout:40000});
  await expect(line).toContainText("One meat pie",{timeout:35000});
  await expect(page.locator("#music-track")).toHaveText("A Penny for Tomorrow");
  await expect(page.locator("#hud .crosshair")).toBeVisible();
  expect((await inspect()).fov).toBe(before.fov);
  await snap("pie");
  await page.keyboard.press("e");
  await page.keyboard.press("e");
  await expect(line).toContainText("honey drops",{timeout:35000});
  await snap("sweets");
  await page.mouse.click(400,300);
  await expect(ward).toHaveAttribute("data-phase","tomorrow",{timeout:35000});
  await snap("tomorrow");
  await expect(ward).toHaveAttribute("data-phase","lightning",{timeout:35000});
  await expect(ward).toHaveAttribute("data-phase","ashes",{timeout:35000});
  await snap("fire");
  await expect(line).toContainText("It’s cold.",{timeout:35000});
  await snap("cold");
  await expect(ward).toHaveAttribute("data-phase","claw",{timeout:55000});
  await expect(ward).not.toHaveAttribute("data-journey","market",{timeout:30000});
  await expect(page.locator("#music-track")).toHaveText("A Place to Return – Reimagined");
  await expect(gold).toHaveAttribute("data-amount","20g");
  await expect(page.locator("#music-market-audio")).toHaveJSProperty("paused",true);
  expect((await inspect()).scenes).toBe(before.scenes);
  expect((await inspect()).playerZ).toBeCloseTo(-4.5,1);
  expect(errors).toEqual([]);
});
