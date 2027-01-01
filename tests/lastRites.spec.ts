import {expect,test} from "@playwright/test";

test("the hatch, last ferry and wake play through from a saved valley visit",async({page},info)=>{
  test.setTimeout(280000);
  const errors:string[]=[];
  page.on("pageerror",error=>{errors.push(error.message);console.error(error.message);});
  await page.goto("./?e2e-main-menu");
  await expect(page.locator("#new-game")).toBeEnabled({timeout:35000});
  await page.evaluate(async()=>{
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    await new CampaignStorage().saveGame({...createGameState(7351),escapeAttempts:3,shopClosed:true});
  });
  await page.goto("./?e2e-pause-world=1");
  const hint=page.locator(".ward-hint"),ward=page.locator("#threshold");
  const inspect=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectThreshold());
  const position=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer());
  const still=async(name:string,delay=680)=>{
    if(!process.env.DSM_THRESHOLD_STILLS)return;
    await page.waitForTimeout(delay);
    await page.screenshot({path:info.outputPath(name+".jpg"),quality:90});
  };
  await expect.poll(async()=>page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).shopSceneReady()),{timeout:45000}).toBe(true);
  const count=(await inspect()).scenes;
  for(const kind of ["trapdoor","ferry","wake","market","choices"]){
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts"))
      .inspectPlayer({x:-4,y:1.7,z:10.98}));
    await expect(hint).toBeVisible({timeout:15000});
    await expect(hint).toContainText("Open shop");
    await page.keyboard.press("e");
    await expect(ward).toHaveAttribute("data-journey",kind,{timeout:35000});
    if(kind==="choices"||kind==="market"){
      await page.keyboard.press("q");
    }else{
      await still(kind,930);
      await page.keyboard.down("w");
      try{
        await expect(ward).toHaveAttribute("data-phase",/fall|crossing|vigil/,{timeout:32000});
      }finally{await page.keyboard.up("w");}
      if(kind==="trapdoor")await still("shaft",1040);
      const phases=kind==="trapdoor"?["blackout","entrance","arrival","drag","shop"]:
        kind==="ferry"?["bank"]:["refused"];
      for(const phase of phases){
        await expect(ward).toHaveAttribute("data-phase",phase,{timeout:35000});
        if(phase!=="blackout")await still(phase,phase==="refused"?2100:phase==="bank"?1300:730);
      }
    }
    await expect(ward).not.toHaveAttribute("data-journey",kind,{timeout:35000});
    await expect.poll(async()=>(await inspect()).scenes).toBe(count);
    const back=await position();
    expect(back.collisions&&back.gravity).toBe(true);
    if(kind==="trapdoor"){
      await still("cellar",1000);
      expect(back.y).toBeLessThan(-2.3);expect(back.z).toBeLessThan(-20);
      expect(await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts"))
        .inspectCellarGate())).toMatchObject({blocked:false,ramp:true});
      await page.locator("#renderCanvas").focus();
      await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimUpCellarStairs());
      await page.keyboard.down("w");
      try{
        await expect.poll(async()=>(await position()).z,{timeout:30000}).toBeGreaterThan(-12);
      }finally{await page.keyboard.up("w");}
    }else expect(back.z).toBeCloseTo(-4.5,1);
  }
  expect(errors).toEqual([]);
});
