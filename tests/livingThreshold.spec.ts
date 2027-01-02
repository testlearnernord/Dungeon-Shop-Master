import {expect,test} from "@playwright/test";

test("the four passages share a shop, respect visibility and release their cameras",async({page},info)=>{
  test.setTimeout(240000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-pause-world=1");
  await expect(page.locator("#day")).toHaveText("Day 1",{timeout:45000});
  const ward=page.locator("#threshold");
  const inspect=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPassages());
  const pose=(x:number,z:number,yaw=0)=>page.evaluate(async a=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).poseThreshold(a.x,a.z,a.yaw),{x,z,yaw});
  const still=async(name:string)=>{
    if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath(name+".jpg"),quality:90});
  };
  await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts"))
    .inspectPlayer({x:-4,y:1.7,z:10.98}));
  const before=await inspect();
  await expect(page.locator(".ward-hint")).toBeVisible();
  await page.keyboard.press("o");
  await page.keyboard.press("e");
  await expect(ward).toHaveAttribute("data-journey","choices",{timeout:45000});
  expect((await inspect()).targets).toBe(0);
  await page.waitForTimeout(1000);
  await still("rotunda");
  await pose(0,6.6);
  await expect.poll(async()=>(await inspect()).windows).toEqual(["FREEDOM-view"]);
  await pose(0,0);
  await expect.poll(async()=>(await inspect()).targets).toBe(1);
  await still("one");
  await pose(-2.2,6,-.52);
  await expect.poll(async()=>(await inspect()).targets).toBe(2);
  expect((await inspect()).secret).toBe(false);
  await pose(2.2,6,.52);
  await expect.poll(async()=>(await inspect()).secret).toBe(true);
  await pose(0,0);
  await expect.poll(async()=>(await inspect()).windows).toEqual(["HOME-view","FREEDOM-view","MERCY-view"]);
  const all=await inspect();
  expect(all.active).toBe(before.active);
  expect(all.targets).toBe(3);
  expect(all.counters).toBe(0);
  await still("three");
  await pose(0,0,Math.PI);
  await expect.poll(async()=>(await inspect()).windows).toHaveLength(0);
  await still("resignation");
  await page.keyboard.down("w");
  try{
    await expect(ward).not.toHaveAttribute("data-journey","choices",{timeout:50000});
    await expect(page.locator(".ward-verdict")).toContainText("notice");
    const player=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer());
    const p=await player();
    await expect.poll(async()=>{const q=await player();return Math.hypot(q.x-p.x,q.z-p.z);}).toBeGreaterThan(.05);
    expect((await player()).collisions).toBe(true);
  }finally{await page.keyboard.up("w");}
  expect(await inspect()).toEqual(before);
  await expect(page.locator("body")).toHaveClass(/shop-closed/);
  expect(errors).toEqual([]);
});

test("previewing the ferry lands just inside the locked entrance and a rescue leaves the cellar lock alone",async({page},info)=>{
  test.setTimeout(240000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await page.locator("#menu-dev").click();
  await expect(page.locator("#save-status")).toContainText("Dev Mode",{timeout:45000});
  const hint=page.locator(".ward-hint"),ward=page.locator("#threshold");
  // Observe actual decoded speech starts, including the line back at the
  // till. A successful response alone does not establish audible playback.
  await page.evaluate(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    const stop=AudioBufferSourceNode.prototype.stop;
    const played=new WeakMap<AudioBufferSourceNode,number>();
    const offsets:number[]=[],stopped:number[]=[];
    AudioBufferSourceNode.prototype.start=function(when,offset,duration){
      if(this.buffer&&this.buffer.duration>10&&duration&&offset&&this.context.state==="running"){
        played.set(this,Math.round(offset*1000));
        offsets.push(Math.round(offset*1000));
      }
      start.call(this,when,offset,duration);
    };
    AudioBufferSourceNode.prototype.stop=function(when){
      const offset=played.get(this);
      if(offset!==undefined)stopped.push(offset);
      stop.call(this,when);
    };
    (window as any).playedOffsets=offsets;
    (window as any).stoppedOffsets=stopped;
  });
  const gate=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectCellarGate());
  const before=await gate();
  for(const kind of ["ferry","trapdoor"]){
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer({x:-4,y:1.7,z:10.98}));
    await expect(hint).toBeVisible();
    if(kind==="ferry")await page.keyboard.press("o");
    await page.keyboard.press("e");
    await expect(page.locator("#escape-picker footer button")).toContainText("Three Doors");
    await page.locator('[data-route="'+kind+'"]').click();
    await expect(ward).toHaveAttribute("data-journey",kind,{timeout:45000});
    await page.keyboard.down("w");
    try{await expect(ward).toHaveAttribute("data-phase",/.+/,{timeout:30000});}
    finally{await page.keyboard.up("w");}
    await expect(ward).not.toHaveAttribute("data-journey",kind,{timeout:110000});
    expect(await gate()).toEqual(before);
    if(kind==="ferry"){
      await expect(page.locator(".ward-verdict")).toContainText("Of my own front door.");
      const {thresholdCues}=await import("../src/game/escapeVoiceCues.ts");
      for(const key of ["ferry.board","ferry.paid","ferry.bank","ferry.return"] as const){
        const offset=thresholdCues.ferry![key]![0];
        await expect.poll(()=>page.evaluate(()=>(window as any).playedOffsets)).toContain(offset);
      }
      // The ferry returns facing away from the door. Q still owns this
      // reply unless another shop control is using the key.
      const guarded=await page.evaluate(()=>{
        const input=document.createElement("input"),dialog=document.createElement("dialog");
        document.body.append(input,dialog);
        const q=(target:EventTarget)=>target.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyQ",cancelable:true,bubbles:true}));
        const inputFree=q(input);
        dialog.show();const dialogFree=q(window);dialog.remove();input.remove();
        document.body.classList.add("blueprint-active");
        const blueprintFree=q(window);document.body.classList.remove("blueprint-active");
        return inputFree&&dialogFree&&blueprintFree;
      });
      expect(guarded).toBe(true);
      await expect(page.locator(".ward-verdict")).toBeVisible();
      await page.keyboard.press("q");
      await expect(page.locator(".ward-verdict")).toBeHidden();
      expect(await page.evaluate(()=>(window as any).stoppedOffsets)).toContain(thresholdCues.ferry!["ferry.return"]![0]);
      const p=await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer());
      expect(p.x).toBeCloseTo(-4);expect(p.z).toBeCloseTo(10.3);expect(Math.cos(p.yaw)).toBeCloseTo(-1);
      await expect(hint).toBeHidden();
      await expect(page.locator("body")).toHaveClass(/shop-closed/);
      if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath("inside.jpg")});
    }
  }
  expect(errors).toEqual([]);
});

test("the same buyer is drawn through different doors at a relocated till",async({page},info)=>{
  test.setTimeout(150000);
  await page.route("**/empty.html",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto("./empty.html");
  await page.exposeFunction("saveFrame",async(name:string,src:string)=>{
    if(!process.env.DSM_THRESHOLD_STILLS)return;
    const {writeFile}=await import("node:fs/promises");
    await writeFile(info.outputPath(name+".jpg"),Buffer.from(src.split(",")[1],"base64"));
  });
  const result=await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/escapeFixture.ts"))
    .inspectLivingShop(window.saveFrame));
  console.log("Shop passage measurements",result);
  expect(result.views.sort()).toEqual(["FREEDOM-eye","HOME-eye","MERCY-eye"]);
  expect(result.wrist).toBeGreaterThan(1.3);
  expect(result.waved).toContain("MERCY-eye");
  expect(result.carried).toBe(true);
  expect(result.extra).toBe(0);
  expect(result.restored).toBe(true);
  expect(result.id).toBe(1);
  expect(result.arrival?.x).toBeCloseTo(2.07);
  expect(result.arrival?.z).toBeCloseTo(-2.27);
});
