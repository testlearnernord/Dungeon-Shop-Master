import {expect,test} from "@playwright/test";

test("all three open doors lead back to the same shop across two full escape cycles",async({page},info)=>{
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
    await expect.poll(async()=>(await inspect()).walkZ).toBeCloseTo(kind==="ghoul"?-3:kind==="lastCustomer"?4.85:0,2);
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
      const side=index===cycle.length?-1:1;
      await page.evaluate(async s=>(await import("/Dungeon-Shop-Master/tests/scene.ts"))
        .poseThreshold(0,2.25,s*Math.PI/6),side);
    }
    await page.keyboard.down("w");
    if(index===0||index===2){
      await expect.poll(async()=>(await inspect()).walkZ??-1,{timeout:30000,intervals:[70,90]}).toBeGreaterThan(kind==="daylight"?9.25:6.25);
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
    if(kind==="choices"){
      expect(Math.hypot(back.x+4.25,back.z+4.5)).toBeLessThan(4.5);
      expect(Math.cos(back.yaw)*(-4.5-back.z)+Math.sin(back.yaw)*(-4.25-back.x)).toBeGreaterThan(0);
    }else{
      expect(back.z).toBeCloseTo(-4.5,1);
      expect(back.x).toBeLessThan(-4.25);
    }
    expect(back.collisions&&back.gravity).toBe(true);
    expect((await inspect()).scenes).toBe(count);
    if(kind==="choices"){
      const reply=page.locator(".ward-verdict");
      if(index===0)await expect(reply).toContainText("Alric");
      else if(index===cycle.length)await expect(reply).toContainText("our house");
      else await expect(reply).toBeHidden();
    }
    if(index<3)await still("return-"+kind);
  }
  await place(8);
  await expect(hint).toContainText("Open shop");
  await page.keyboard.press("o");
  await expect(hint).toContainText("Close shop");
  expect(errors).toEqual([]);
});
