import {expect,test} from "@playwright/test";

test("the crypt takes over shop input only while the Ghoul is present",async({page},info)=>{
  test.setTimeout(180000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await page.locator("#menu-dev").click();
  await expect(page.locator("#save-status")).toContainText("Dev Mode",{timeout:45000});
  const inspect=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectThreshold());
  await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer({x:-4,y:1.7,z:10.98}));
  const before=await inspect();
  await expect(page.locator(".ward-hint")).toBeVisible();
  await page.keyboard.press("e");
  await page.locator('[data-route="ghoul"]').click();
  const hud=page.locator("#threshold .combat-player");
  // One keydown before crossing. No browser key repeat during shader warmup.
  await page.keyboard.down("w");
  try{
    await expect(hud).toBeVisible({timeout:60000});
    await expect.poll(async()=>(await inspect()).walkZ,{timeout:30000}).toBeGreaterThan(-2.95);
  }finally{await page.keyboard.up("w");}
  await expect(hud).toContainText("1 / 3");
  const still=async(name:string)=>{
    if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath(name+".jpg"),quality:90});
  };
  if(!await page.evaluate(()=>!!document.pointerLockElement))await page.mouse.move(400,300);
  await page.mouse.down();
  await page.mouse.down({button:"right"});
  await page.mouse.up();
  await expect(hud.locator(".combat-wave span")).toHaveText("Guarding",{timeout:30000});
  // The left button is up. Right must remain held beyond the timed parry.
  await expect.poll(async()=>Number((await hud.locator("label").last().innerText()).split(" ").at(-1))).toBeLessThan(69);
  await still("guard");
  await page.mouse.up({button:"right"});
  await page.keyboard.down("a");
  try{
    await expect.poll(async()=>(await inspect()).walkX,{timeout:15000}).toBeLessThan(-.2);
    await page.keyboard.press("Space");
    await expect.poll(async()=>(await inspect()).walkX).toBeLessThan(-2);
  }finally{await page.keyboard.up("a");}
  await page.mouse.down();
  await expect(hud.locator(".combat-contact")).toHaveText(/Hit|Miss|−/,{timeout:20000});
  await still("fight");
  await page.keyboard.press("q");
  await page.mouse.up();
  await expect(hud).toHaveCount(0);
  await expect(page.locator(".ward-verdict")).toContainText("Back to work");
  const after=await inspect();
  expect(after.scenes).toBe(before.scenes);
  expect(after.walkZ).toBeNull();
  expect(errors).toEqual([]);
});
