import {expect,test} from "@playwright/test";

test("the shop controller keeps a held step, mouse look and the same reticle through the seal",async({page},info)=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-pause-world=1");
  const inspect=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectThreshold());
  const ward=page.locator("#threshold"),canvas=page.locator("#renderCanvas");
  const reticle=page.locator("#hud .crosshair");
  await expect(page.locator("#day")).toHaveText("Day 1",{timeout:45000});
  await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts"))
    .inspectPlayer({x:-4,y:1.7,z:9.55}));
  await expect(page.locator(".ward-hint")).toBeVisible({timeout:15000});
  const center=await reticle.boundingBox();
  await canvas.click({position:{x:350,y:250}});
  const locked=()=>page.evaluate(()=>document.pointerLockElement?.id);
  await expect.poll(locked).toBe("renderCanvas");
  const turn=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).turnAtThreshold());
  const initial=await inspect();
  const input=await turn();
  expect(input.x).toBeGreaterThan(0);
  expect(input.y).toBeGreaterThan(0);
  await expect.poll(async()=>Math.abs((await inspect()).yaw-initial.yaw),{timeout:15000}).toBeGreaterThan(.005);
  await page.waitForTimeout(900);
  const turned=await inspect();
  await page.keyboard.press("e");
  await page.keyboard.down("w");
  try{
    await expect(ward).toHaveAttribute("data-journey","choices",{timeout:30000});
    await expect.poll(async()=>(await inspect()).walkZ??0,{timeout:20000,intervals:[50]}).toBeGreaterThan(.12);
  }finally{await page.keyboard.up("w");}
  await expect(reticle).toBeVisible();
  expect(await reticle.boundingBox()).toEqual(center);
  await expect(page.locator("#day")).toBeVisible();
  await expect(page.locator("#inventory")).toBeVisible();
  await expect(ward).not.toContainText(/W A S D|Q · Return|Walk through the seal/);
  expect(await locked()).toBe("renderCanvas");
  const walk=await inspect();
  expect(walk.yaw).toBeCloseTo(turned.yaw,2);
  expect(walk.pitch).toBeCloseTo(turned.pitch,2);
  expect(walk.fov).toBe(initial.fov);
  expect(await turn()).toEqual(input);
  await expect.poll(async()=>Math.abs((await inspect()).yaw-walk.yaw)).toBeGreaterThan(.005);
  await page.waitForTimeout(900);
  const looking=await inspect();
  expect(looking.yaw).toBeCloseTo(looking.playerYaw,5);
  expect(looking.pitch).toBeCloseTo(looking.playerPitch,5);
  expect(looking.playerZ).toBe(walk.playerZ);
  if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath("walk.jpg"),quality:90});
  await page.keyboard.down("Shift");
  expect((await inspect()).speed).toBe(.52);
  await page.keyboard.up("Shift");
  expect((await inspect()).speed).toBe(initial.speed);
  await page.keyboard.press("m");
  await expect.poll(locked).toBeUndefined();
  await canvas.click({position:{x:350,y:250}});
  await expect.poll(locked).toBe("renderCanvas");
  await page.keyboard.press("q");
  await expect(page.locator("#hud")).not.toHaveAttribute("inert","");
  await expect(reticle).toBeVisible();
  const back=await inspect();
  expect(back.walkZ).toBeNull();
  expect(back.scenes).toBe(initial.scenes);
  expect(await turn()).toEqual(input);
  await expect.poll(async()=>Math.abs((await inspect()).yaw-back.yaw)).toBeGreaterThan(.005);
  expect(errors).toEqual([]);
});

test("the abandoned shop reverses the entrance, keeps WASD and cancels back to the real till",async({page})=>{
  test.setTimeout(155000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await page.locator("#menu-dev").click();
  await expect(page.locator("#save-status")).toContainText("Dev Mode",{timeout:50000});
  const inspect=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectThreshold());
  const ward=page.locator("#threshold"),before=await inspect();
  await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer({x:-4,y:1.7,z:10.98}));
  await expect(page.locator(".ward-hint")).toContainText("Choose escape",{timeout:20000});
  await page.keyboard.press("e");
  await page.getByRole("button",{name:/The Last Customer/}).click();
  await expect(ward).toHaveAttribute("data-journey","lastCustomer",{timeout:45000});
  const start=await inspect();
  expect(Math.cos(start.yaw-start.playerYaw)).toBeCloseTo(-1);
  await page.keyboard.down("w");
  try{await expect.poll(async()=>(await inspect()).walkZ).toBeLessThan(4);}
  finally{await page.keyboard.up("w");}
  await page.keyboard.down("s");
  try{await expect.poll(async()=>(await inspect()).walkZ).toBeGreaterThan(4.5);}
  finally{await page.keyboard.up("s");}
  await page.keyboard.press("q");
  await expect(ward).not.toHaveAttribute("data-journey","lastCustomer");
  await expect.poll(async()=>(await inspect()).scenes).toBe(before.scenes);
  expect((await inspect()).playerZ).toBeCloseTo(-4.5,1);
  expect(errors).toEqual([]);
});
