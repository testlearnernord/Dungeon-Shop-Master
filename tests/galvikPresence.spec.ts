import {expect,test} from "@playwright/test";

test("Galvik has grounded feet and unpickable animated first-person hands",async({page})=>{
  await page.goto("./");
  await expect(page.locator("#day")).toHaveText("Day 1");
  const inspect=()=>page.evaluate(async()=>(
    await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectGalvikBody());
  await expect.poll(async()=> (await inspect()).bodyVisible).toBe(true);
  const before=await inspect();
  expect(before.hands).toBe(2);
  expect(before.boots).toBe(2);
  expect(before.allUnpickable).toBe(true);
  expect(before.pickaxeVisible).toBe(false);
  expect(before.bodyVisible).toBe(true);
  expect(Math.abs((before.bodyHeight??0)+1.7-(before.cameraHeight??0))).toBeLessThan(.03);
  const moving=await page.evaluate(async()=>(
    await import("/Dungeon-Shop-Master/tests/scene.ts")).sampleGalvikStep());
  expect((moving.leftKnee!-before.leftKnee!)*(moving.rightKnee!-before.rightKnee!)).toBeLessThan(-.0001);
  await expect.poll(async()=> (await inspect()).leftKnee).toBeCloseTo(before.leftKnee!,3);
});
