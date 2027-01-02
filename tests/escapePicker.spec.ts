import {expect,test} from "@playwright/test";
import {journeys} from "../src/game/escapeJourney.ts";

test("the Dev Mode seal previews any room without advancing the ordered visits",async({page},info)=>{
  test.setTimeout(240000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await page.locator("#menu-dev").click();
  await expect(page.locator("#save-status")).toContainText("Dev Mode",{timeout:45000});
  const hint=page.locator(".ward-hint"),ward=page.locator("#threshold");
  const picker=page.getByRole("dialog",{name:"Choose an escape"});
  const routes=picker.locator("[data-route]"),next=picker.locator("footer button");
  const face=async(z:number)=>{
    await page.evaluate(async z=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer({x:-4,y:1.7,z}),z);
    await expect(hint).toContainText("Choose escape",{timeout:15000});
  };
  const open=async()=>{
    await page.keyboard.press("e");
    await expect(picker).toBeVisible();
  };
  const leave=async(kind:string)=>{
    await expect(ward).toHaveAttribute("data-journey",kind,{timeout:35000});
    await page.keyboard.press("q");
    await expect(ward).not.toHaveAttribute("data-journey",kind);
    await expect(page.locator(".ward-verdict")).toContainText("Back to work");
  };
  await face(7.7);
  await page.keyboard.press("o");
  await expect(hint).toContainText("Open shop");
  await open();
  expect(await routes.evaluateAll(rows=>rows.map(b=>b.getAttribute("data-route")))).toEqual([...journeys]);
  await expect(next).toContainText("Three Doors");
  if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath("picker.jpg")});
  await page.keyboard.press("o");
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(hint).toContainText("Open shop");
  const locked=()=>page.evaluate(()=>document.pointerLockElement?.id);
  await page.keyboard.press("m");
  await expect.poll(locked).toBe("renderCanvas");
  await open();
  await expect.poll(locked).toBeUndefined();
  await picker.getByRole("button",{name:/Trapdoor/}).click();
  await expect.poll(locked).toBe("renderCanvas");
  await expect(hint).toContainText("Trapdoor");
  await page.keyboard.press("e");
  await expect(hint).toContainText("Choose escape");
  await open();
  await page.keyboard.press("End");
  await expect(picker.locator('[data-route="home"]')).toBeFocused();
  // The narrow picker has a single column. Traverse visible rows in either layout.
  const columns=await routes.evaluateAll(rows=>rows.filter(r=>r.getBoundingClientRect().top===rows[0].getBoundingClientRect().top).length);
  for(let i=journeys.indexOf("home");i>journeys.indexOf("well");i-=columns)await page.keyboard.press("ArrowUp");
  await expect(picker.locator('[data-route="well"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(hint).toContainText("Troll & Cart");
  await page.keyboard.down("w");
  try{
    await expect(ward).toHaveAttribute("data-journey","well",{timeout:45000});
  }finally{await page.keyboard.up("w");}
  expect(await locked()).toBe("renderCanvas");
  await leave("well");
  await face(10.98);
  await open();
  await expect(picker.locator('[data-route="well"]')).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(ward).toHaveAttribute("data-journey","home",{timeout:45000});
  const score=page.locator("#music-home-audio");
  await expect.poll(()=>score.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
  await leave("home");
  await expect.poll(()=>score.evaluate(a=>(a as HTMLAudioElement).paused)).toBe(true);
  await face(10.98);
  await open();
  await picker.getByRole("button",{name:/Village Sweet Shop/}).click();
  await leave("market");
  await face(10.98);
  await open();
  await expect(next).toContainText("Three Doors");
  await next.click();
  await leave("choices");
  await face(10.98);
  await open();
  await expect(next).toContainText("Endless Tunnel");
  await picker.getByRole("button",{name:/Cancel/}).click();
  await expect(hint).toContainText("Open shop");
  expect(errors).toEqual([]);
});

test("a normal shop keeps the automatic door and never mounts the Dev Mode picker",async({page})=>{
  await page.goto("./?e2e-pause-world=1");
  await expect(page.locator("#merchant-gold")).toHaveAttribute("data-amount","20g",{timeout:45000});
  await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts"))
    .inspectPlayer({x:-4,y:1.7,z:10.98}));
  await expect(page.locator(".ward-hint")).toContainText("Try to leave",{timeout:20000});
  await page.keyboard.press("e");
  await expect(page.locator("#threshold")).toHaveAttribute("data-journey","choices",{timeout:35000});
  await expect(page.locator("#escape-picker")).toHaveCount(0);
});

test("the false victory rolls on the balcony, then the painted city rises",async({page},info)=>{
  test.setTimeout(160000);
  await page.goto("./?e2e-main-menu&e2e-pause-world");
  await page.locator("#menu-dev").click();
  await expect(page.locator("#save-status")).toContainText("Dev Mode",{timeout:45000});
  await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectPlayer({x:-4,y:1.7,z:10.98}));
  await expect(page.locator(".ward-hint")).toContainText("Choose escape",{timeout:20000});
  await page.keyboard.press("e");
  await page.getByRole("button",{name:/Congratulations/}).click();
  const ward=page.locator("#threshold"),roll=ward.locator(".credits-roll");
  await expect(ward).toHaveAttribute("data-journey","credits",{timeout:40000});
  await page.keyboard.down("w");
  try{
    await expect(roll).toContainText("continued employment",{timeout:35000});
  }finally{await page.keyboard.up("w");}
  await expect(page.locator("#music-track")).toHaveText("A Hero at Last");
  await expect(page.locator("#hud")).toBeHidden();
  await expect.poll(()=>roll.evaluate(p=>getComputedStyle(p).transform)).not.toBe("none");
  if(process.env.DSM_THRESHOLD_STILLS)await page.screenshot({path:info.outputPath("victory.jpg")});
  await expect(ward).toHaveAttribute("data-phase","curtain",{timeout:28000});
  await expect(page.locator(".ward-verdict")).toContainText("Can I pay you on the way back up?",{timeout:32000});
  await expect(page.locator("#music-credits-audio")).toHaveJSProperty("paused",true);
});
