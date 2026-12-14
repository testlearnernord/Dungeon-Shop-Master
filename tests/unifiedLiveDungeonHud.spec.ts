import {expect,test} from "@playwright/test";

test("LIVE Dungeon shares its roster, map and context across Observation and Galvik",async({page},testInfo)=>{
  // Keep the images outside the repository. No baseline comparison of the moving world.
  const previews=process.env.DSM_LIVE_PREVIEWS==="1";
  async function capture(mode:string){
    if(!previews)return;
    await page.mouse.move(660,380);
    await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
    const bounds=await page.locator("#dungeon-hud").evaluate(root=>{
      const panels=[".dungeon-toolbar",".galvik-roster",".galvik-right-rail",".galvik-powers"];
      return panels.map(selector=>{
        const el=root.querySelector<HTMLElement>(selector)!;
        const {x,y,width,height}=el.getBoundingClientRect();
        return [selector,...[x,y,width,height,el.scrollWidth-el.clientWidth].map(Math.round)];
      });
    });
    console.log("LIVE panel bounds",mode,JSON.stringify(bounds));
    await page.screenshot({path:testInfo.outputPath("live-"+mode+".jpg"),quality:90});
  }
  await page.setViewportSize({width:1600,height:900});
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#day")).toHaveText("Day 1",{timeout:15000});
  await expect.poll(()=>page.evaluate(()=>typeof (window as any).__shopTestAdvanceDungeonTick),{timeout:30000}).toBe("function");
  await page.evaluate(()=>{(window as any).__shopTestAdvanceDungeonTick();});
  await page.locator("#open-dungeon").click();
  const hud=page.locator("#dungeon-hud"),toggle=hud.locator(".live-dungeon-mode-toggle");
  await expect(hud).toHaveClass(/live-dungeon-unified/);
  await expect(hud.locator(".galvik-heading small")).toHaveText("Observation");
  await expect(hud.locator(".galvik-mana-value")).toHaveText("100 / 100");
  await expect(hud.locator(".galvik-roster #dungeon-hero-strip")).toBeVisible();
  await expect(hud.locator(".galvik-right-rail #dungeon-minimap")).toBeVisible();
  await expect(hud.locator(".live-roster-filters button")).toHaveCount(3);
  await expect(hud.locator(".live-observation-actions").getByRole("button",{name:"Controls"})).toBeVisible();
  await expect(hud.locator(".live-observation-actions").getByRole("button",{name:"Parties"})).toHaveCount(0);
  await expect(hud.locator("#dungeon-map-counts")).toBeVisible();
  await expect(hud.locator(".live-floor-info #dungeon-map-counts span")).toHaveCount(6);
  await expect(hud.locator(".live-observation-context")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveClass(/observation-transitioning/);
  const layout=await hud.evaluate(root=>{
    const box=(selector:string)=>root.querySelector(selector)!.getBoundingClientRect();
    const toolbar=box(".dungeon-toolbar"),roster=box(".galvik-roster"),rail=box(".galvik-right-rail");
    return {
      clearCenter:document.elementFromPoint(innerWidth/2,toolbar.top+toolbar.height/2)?.id,
      panelsBelowHeader:Math.min(roster.top,rail.top)>=toolbar.bottom,
      openWidth:(rail.left-roster.right)/innerWidth,
      dockHeight:box(".galvik-powers").height,
      mapCountersInteractive:getComputedStyle(root.querySelector("#dungeon-map-counts span")!).pointerEvents!=="none"
    };
  });
  expect(layout.clearCenter).toBe("renderCanvas");
  expect(layout.panelsBelowHeader).toBe(true);
  expect(layout.openWidth).toBeGreaterThan(.65);
  expect(layout.dockHeight).toBeLessThan(64);
  expect(layout.mapCountersInteractive).toBe(true);

  if(previews){
    await capture("observation");
    // Exercise the overlay against bright floor tiles, not just the black space around a distant map.
    await page.mouse.wheel(0,-600);
    for(const [width,height] of [[1280,720],[2560,1440],[1600,900]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      await capture("close-"+width);
    }
    await toggle.click();
    await expect(hud).toHaveClass(/galvik-intervention/);
    await expect(hud.locator(".live-dungeon-context")).toBeHidden();
    await capture("galvik");
    await hud.getByRole("button",{name:"Time freeze",exact:true}).click();
    await expect(hud.locator(".live-intervention-context")).toBeVisible();
    await toggle.click();
    await expect(hud).not.toHaveClass(/galvik-intervention/);
    await hud.locator("#dungeon-reset-camera").click();
  }
  const focus=()=>page.evaluate(async()=>{
    const probe=await import("/Dungeon-Shop-Master/tests/scene.ts");
    return probe.inspectFloorFocus();
  });
  const ghoul=hud.locator(".live-monster-row[data-monster-key]").first();
  await ghoul.click();
  await expect(ghoul).toHaveAttribute("aria-pressed","true");
  await expect(hud.locator("#dungeon-hero-detail .monster-card")).toBeVisible();
  await expect.poll(focus).toEqual({count:1,pickable:false});
  await toggle.click();
  await expect(hud.locator(".live-context-tabs")).toBeVisible();
  await expect(hud.locator(".live-context-tabs button").first()).toHaveText("Monster");
  await expect(hud.locator(".live-dungeon-status .galvik-sprite")).toBeVisible();
  if(previews){
    await page.mouse.move(800,450);
    await page.mouse.wheel(0,-600);
    await capture("galvik-monster");
  }
  await hud.locator("#dungeon-clear-hero").click();
  await expect.poll(focus).toEqual({count:0,pickable:false});
  await toggle.click();
  await hud.locator("#dungeon-reset-camera").click();
  const fold=page.locator(".world-feed-fold");
  await fold.click();await expect(fold).toHaveAttribute("aria-expanded","false");
  await fold.click();await expect(fold).toHaveAttribute("aria-expanded","true");
  await expect(page.locator("#music-panel")).toBeHidden();
  await hud.getByRole("button",{name:"Audio settings"}).click();
  await expect(page.locator("#music-panel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#music-panel")).toBeHidden();
  await expect(hud).toBeVisible();
  const map=await hud.locator("#dungeon-minimap").elementHandle();
  const roster=await hud.locator("#dungeon-hero-strip").elementHandle();
  const footprint=()=>hud.locator("#dungeon-camera-footprint polygon").getAttribute("points");
  const hero=hud.locator("#dungeon-hero-strip button[data-hero-id]").first();
  await expect(hero).toBeVisible();
  await hero.hover();
  await expect(page.locator("#world-hero-card-mini")).toBeVisible();
  await hero.click();
  await expect.poll(focus).toEqual({count:1,pickable:false});
  const profile=hud.locator("#dungeon-hero-detail");
  await expect(profile).toBeVisible();
  await expect(profile.locator(".dossier-tabs")).toBeVisible();
  await profile.getByRole("button",{name:"Loot",exact:true}).click();
  await expect(profile.locator(".dossier-deck")).toHaveAttribute("data-page","inventory");
  const id=await profile.locator(".hero-card").getAttribute("data-hero-id");
  const before=await footprint();
  await toggle.click();
  await expect(hud).toHaveClass(/galvik-intervention/);
  await expect(hud.locator(".live-dungeon-status strong")).toHaveText("Time frozen");
  await expect(hud.locator(".live-intervention-actions")).toBeVisible();
  await expect(hud.locator(".live-intervention-actions button")).toHaveCount(2);
  await expect(hud.locator(".live-intervention-actions").getByRole("button",{name:"Treasure"})).toHaveCount(0);
  await expect(hud.locator(".live-observation-actions")).toBeHidden();
  expect(await map!.evaluate(n=>n===document.querySelector("#dungeon-minimap"))).toBe(true);
  expect(await roster!.evaluate(n=>n===document.querySelector("#dungeon-hero-strip"))).toBe(true);
  expect(await footprint()).toBe(before);
  await expect(profile).toBeVisible();
  await expect(profile.locator(".hero-card")).toHaveAttribute("data-hero-id",id!);
  await expect(profile.locator(".dossier-deck")).toHaveAttribute("data-page","inventory");
  await capture("galvik-loot");
  await hud.locator(".live-intervention-actions").getByRole("button",{name:"Wallbreaker",exact:true}).click();
  await expect(hud.locator(".live-intervention-context")).toBeVisible();
  await capture("wallbreaker");
  await hud.locator(".live-context-tabs").getByRole("button",{name:"Hero",exact:true}).click();
  await expect(profile).toBeVisible();
  await page.locator("#renderCanvas").focus();
  await page.keyboard.press("Tab");
  if(await hud.locator("#dungeon-hero-strip button[data-hero-id]").count()>1){await expect(profile).toBeVisible();}
  else{await expect(hud.locator(".live-intervention-context")).toBeVisible();}
  await page.keyboard.press("Escape");
  await expect(hud).not.toHaveClass(/galvik-intervention/);
  await expect(hud.locator(".live-observation-actions")).toBeVisible();
  await expect(hud.locator(".live-dungeon-status strong")).toHaveText("Time flowing");
  await hud.locator("#dungeon-open-archive").click();
  await expect(hud).not.toHaveClass(/live-dungeon-unified/);
  await expect(hud.locator("#dungeon-archive-controls")).toBeVisible();
  await hud.locator("#dungeon-back-live").click();
  await expect(hud).toHaveClass(/live-dungeon-unified/);
  await expect(hud.locator("#dungeon-hero-strip")).toBeVisible();
  await hud.locator("#close-dungeon").click();
  await expect(hud).toBeHidden();
});

// Explicit preview runs share the existing artifact upload, with no extra boot on ordinary CI.
import {stampAtMarker} from "./stampAtMarker";
if(process.env.DSM_LIVE_PREVIEWS==="1"){
  test("shop, stock, people and register use one interface",async({page},testInfo)=>{
    test.setTimeout(180000);
    const errors:string[]=[];
    page.on("pageerror",error=>errors.push(error.message));
    const capture=async (name:string)=>{
      await page.mouse.move(1010,630);
      await page.screenshot({path:testInfo.outputPath("live-shop-"+name+".jpg"),quality:90});
    };
    await page.setViewportSize({width:1440,height:810});
    await page.goto("./?e2e-pause-world");
    await expect(page.locator("#day")).toHaveText("Day 1",{timeout:35000});
    await expect(page.locator(".inventory-row")).toHaveCount(6);
    await expect(page.locator("#music-panel")).toBeHidden();
    await capture("floor");
    await page.locator("#shop-audio").click();
    await expect(page.locator("#music-panel")).toBeVisible();
    await page.locator("#open-wholesale").click();
    await expect(page.locator("#wholesale")).toBeVisible();
    await expect(page.locator("#wholesale-catalog button")).toHaveCount(7);
    await page.locator('[data-units="5"]').click();
    await capture("market");
    const balance=Number(await page.locator("#wholesale-gold").textContent());
    await page.locator("#market-buy").dblclick();
    await expect(page.locator("#wholesale-message")).toContainText("Bought 5 Waybread");
    await expect(page.locator("#wholesale-gold")).toHaveText(String(balance-10));
    await page.locator('[data-trade="inventory-dialog"]').click();
    await page.locator('[data-bag-item="bread"] button').click();
    await capture("bag");
    await page.locator('[data-bind-slot="2"]').click();
    await expect(page.locator('[data-quickbar-slot="2"]')).toHaveAttribute("data-item-id","bread");
    await page.locator('[data-trade="hero-buyback-hud"]').click();
    await expect(page.locator(".hero-buyback-budget")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator("#open-employees").click();
    await expect(page.locator("#employee-list")).toBeVisible();
    await capture("staff");
    await page.locator("#close-employees").click();
    await page.locator("#open-roster").click();
    await page.locator(".roster-card summary").first().click();
    await expect(page.locator(".roster-card[open] .hero-card--expanded")).toBeVisible();
    await capture("board");
    await page.locator("#close-roster").click();
    await page.setViewportSize({width:390,height:844});
    await capture("mobile");
    await page.keyboard.press("Tab");
    await expect(page.locator("#inventory-dialog")).toBeVisible();
    await capture("compact");
    await page.keyboard.press("Tab");
    await expect(page.locator("#trade")).toBeHidden();
    await page.setViewportSize({width:1440,height:810});
    await page.evaluate(async()=>(
      await import("/Dungeon-Shop-Master/tests/cashierHarness.ts")).openCashierHarness("staff",1,true));
    await expect(page.locator(".cashier-meter")).toBeVisible();
    await capture("register");
    expect(await stampAtMarker(page)).toBe(true);
    expect(await stampAtMarker(page)).toBe(true);
    await expect(page.locator(".cashier-settlement")).toBeVisible();
    expect(errors).toEqual([]);
  });
}
