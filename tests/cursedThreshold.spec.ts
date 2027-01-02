import {expect,test} from "@playwright/test";

test("all three false doors return to the till across two full escape cycles",async({page},info)=>{
  test.setTimeout(600000);
  const errors:string[]=[];
  page.on("pageerror",error=>{errors.push(error.message);console.error(error.message);});
  await page.goto("./?e2e-pause-world=1");
  const hint=page.locator(".ward-hint"),ward=page.locator("#threshold");
  const inspect=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectThreshold());
  const place=(z:number)=>page.evaluate(async z=>(await import("/Dungeon-Shop-Master/tests/scene.ts"))
    .inspectPlayer({x:-4,y:1.7,z}),z);
  const still=async(name:string)=>{
    if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath(name+".jpg"),quality:90});
  };
  await expect(page.locator("#day")).toHaveText("Day 1",{timeout:45000});
  await place(7.7);
  await expect(hint).toContainText("Close shop",{timeout:15000});
  await still("entrance");
  await page.keyboard.press("o");
  await expect(hint).toContainText("Open shop");
  const count=(await inspect()).scenes;
  const cycle=["choices","leash","daylight","trapdoor","ferry","wake","market","table","retirement","replacement","stairs","lastCustomer","mimic","well","boot","penny","ghoul","glass","credits","home"];
  const attempts=[...cycle,...cycle,"choices"];
  for(const [index,kind] of attempts.entries()){
    await place(10.98);
    await expect(hint).toBeVisible({timeout:15000});
    await page.keyboard.press("e");
    await expect(ward).toHaveAttribute("data-journey",kind,{timeout:25000});
    await expect.poll(async()=>(await inspect()).walkZ).toBe(0);
    await page.keyboard.press("p");
    await expect(page.locator("body")).not.toHaveClass(/blueprint-active/);
    if(index>=3&&kind!=="choices"){
      await page.keyboard.press("q");
      await expect(ward).not.toHaveAttribute("data-journey",kind);
      await expect(page.locator(".ward-verdict")).toContainText("Back to work");
      continue;
    }
    await page.waitForTimeout(780);
    if(index<3)await still(kind);
    if(index===cycle.length||index===2*cycle.length){
      const strafe=index===cycle.length?"a":"d";
      await page.keyboard.down(strafe);
      await expect.poll(async()=>Math.abs((await inspect()).walkX??0),
        {timeout:14000,intervals:[45]}).toBeGreaterThan(3.2);
      await page.keyboard.up(strafe);
    }
    await page.keyboard.down("w");
    if(index===0||index===2){
      await expect.poll(async()=>(await inspect()).walkZ??-1,{timeout:30000,intervals:[70,90]}).toBeGreaterThan(kind==="daylight"?9.25:5.35);
      await page.keyboard.up("w");
      await page.waitForTimeout(850);
      await still(kind+"-beyond");
      await page.keyboard.down("w");
      if(kind==="daylight"&&process.env.DSM_THRESHOLD_STILLS){
        await expect(page.locator("#threshold canvas")).toBeVisible({timeout:15000});
        await page.waitForTimeout(840);
        await still("ash");
      }
    }
    await expect(ward).not.toHaveAttribute("data-journey",kind,{timeout:50000});
    await page.keyboard.up("w");
    await expect.poll(async()=>(await inspect()).walkZ).toBeNull();
    const back=await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer());
    expect(back.z).toBeCloseTo(-4.5,1);
    expect(back.x).toBeLessThan(-4.25);
    expect(back.collisions&&back.gravity).toBe(true);
    expect((await inspect()).scenes).toBe(count);
    if(kind==="choices")await expect(page.locator(".ward-verdict")).toContainText(
      index===0?"Freedom":index===cycle.length?"Home":"Mercy");
    if(index<3)await still("return-"+kind);
  }
  await place(8);
  await expect(hint).toContainText("Open shop");
  await page.keyboard.press("o");
  await expect(hint).toContainText("Close shop");
  expect(errors).toEqual([]);
});
