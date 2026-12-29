import {unlockGalvikForBrowserFixture} from "./browserGalvikFixture";
import {writeFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {seedLiveBattle} from "./seedLiveBattle";
import {expect,test,type Page} from "@playwright/test";
import {stampAtMarker} from "./stampAtMarker";

const subject=process.env.GITHUB_EVENT_NAME==="pull_request"?
    spawnSync("git",["log","-1","--format=%s","HEAD^2"],{encoding:"utf8"}).stdout??"":"";

const shopPreview=process.env.DSM_SHOP_PREVIEWS==="1"||subject.includes("[shop-preview]");
async function checkMixer(page:Page,scene:"shop"|"dungeon"|"combat"){
  const panel=page.locator("#music-panel"),select=panel.locator("#music-variant");
  await expect(select).toBeVisible();
  await expect.poll(()=>panel.evaluate(p=>{
    const box=p.getBoundingClientRect();
    return [...p.querySelectorAll("button,input,select")].every(control=>{
      const r=control.getBoundingClientRect();
      return r.width>0&&r.left>=Math.max(0,box.left)&&r.right<=Math.min(innerWidth,box.right)+.5&&
        r.top>=Math.max(0,box.top)&&r.bottom<=Math.min(innerHeight,box.bottom)+.5&&
        control.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
  })).toBe(true);
  const original=await select.inputValue();
  const next=original==="0"?"1":"0";
  const title=await select.locator('option[value="'+next+'"]').innerText();
  await select.selectOption(next);
  await expect(panel.locator("#music-track")).toHaveText(title);
  await expect(select).toHaveValue(next);
  if(shopPreview){
    const variant=next==="1"?"-previous":"";
    const scenes=scene==="combat"?["combat","boss"]:[scene];
    const player=panel.locator(scenes.map(s=>"#music-"+s+variant+"-audio").join(","));
    await expect.poll(()=>player.evaluateAll(elements=>elements.some(el=>{
      const audio=el as HTMLAudioElement;
      return !audio.paused&&!audio.error&&audio.currentTime>0&&audio.volume>0;
    })),{timeout:12000}).toBe(true);
  }
  await select.selectOption(original);
}

if(shopPreview){
  test("shop surfaces render, the open cellar works and audio stays reachable",async({page},testInfo)=>{
    test.setTimeout(240000);
    const errors:string[]=[];
    page.on("pageerror",error=>errors.push(error.message));
    const capture=(name:string)=>page.screenshot({path:testInfo.outputPath("live-shop-"+name+".jpg"),quality:90});
    const checkSurface=async(target:"hall"|"forge"|"table")=>{
      const pixels=await page.evaluate(async target=>
        (await import("/Dungeon-Shop-Master/tests/scene.ts")).visibleShopPixels(target),target);
      console.log(target,"visible surface pixels",pixels);
      expect(pixels,target).toBeGreaterThan(100);
    };
    await page.setViewportSize({width:1280,height:720});
    await page.goto("./?e2e-pause-world");
    await unlockGalvikForBrowserFixture(page);
    await expect(page.locator("#save-status")).toContainText("Continued saved Day 1",{timeout:35000});
    await page.evaluate(()=>{(window as any).__shopTestAdvanceDungeonTick();});
    await expect.poll(()=>page.evaluate(async()=>
      (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectShopDressing().clock),{timeout:35000}).toBe(true);
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectShopAngle("entrance"));
    await capture("hall");
    await checkSurface("hall");
    await page.locator("#shop-audio").click();
    await checkMixer(page,"shop");
    await capture("mixer");
    await page.setViewportSize({width:390,height:640});
    await checkMixer(page,"shop");
    await capture("compact");
    await page.setViewportSize({width:1280,height:720});
    await page.locator("#shop-audio").click();
    await page.locator("#renderCanvas").focus();
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectShopAngle("forge"));
    await capture("hearth");
    await checkSurface("forge");
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtCellarForge());
    await capture("anvil");
    await page.keyboard.press("e");
    await expect(page.locator("#cellar-forge-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator("#renderCanvas").focus();
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtFishingPond());
    await page.keyboard.press("u");
    await expect(page.locator("#mining-mode-indicator")).toBeHidden();
    await capture("pond");
    await page.keyboard.press("e");
    await expect(page.locator("#fishing-hud")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#fishing-hud")).toBeHidden();
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtGalviksTable());
    // The first complete miniature frame can exceed five seconds on
    // software WebGL. Check the real geometry and the selected floor together.
    await expect.poll(()=>page.evaluate(async()=>{
      const table=(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectGalviksLiveTable();
      return {floor:table.observedFloor,width:table.layoutWidth,height:table.layoutHeight,
        ready:table.dioramaEnabled&&table.wallInstances>50};
    }),{timeout:30000}).toEqual({floor:1,width:25,height:23,ready:true});
    await checkSurface("table");
    await expect(page.locator("#observation-table-hint")).toBeVisible();
    await expect(page.locator("#furniture-look-prompt")).toBeVisible();
    const observe=await page.locator("#observation-table-hint").boundingBox();
    const move=await page.locator("#furniture-look-prompt").boundingBox();
    expect(observe!.y+observe!.height).toBeLessThanOrEqual(move!.y);
    await capture("table");
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtGalviksTable(1.16));
    await capture("miniature");
    await page.locator("#open-arena").click();
    await page.locator("#lab-audio").click();
    await expect(page.locator("#furniture-look-prompt")).toBeHidden();
    await checkMixer(page,"combat");
    await capture("combat-mixer");
    expect(errors).toEqual([]);
  });
}

test("LIVE Dungeon shares its roster, map and context across Observation and Galvik",async({page},testInfo)=>{
  // Keep the images outside the repository. No baseline comparison of the moving world.
  const previews=process.env.DSM_LIVE_PREVIEWS==="1";
  const voicePreview=subject.includes("[voice-preview]");
  // Like the HUD preview, this is an explicit opt-in on the PR head.
  // Keep the five room shots independent of the shop and combat galleries.
  const motion=process.env.DSM_CHAMBER_MOTION==="1"||subject.includes("[chamber-motion]");
  const roomShots=motion||process.env.DSM_CHAMBER_PREVIEWS==="1"||subject.includes("[chamber-preview]");
  if(motion)test.setTimeout(330000);
  else if(shopPreview)test.setTimeout(230000);
  async function film(theme:string){
    if(!motion)return;
    // Batch the GPU readbacks in the browser so that transport and trace
    // overhead do not cost a second software render for every single frame.
    for(let first=0;first<50;first+=10){
      const frames=await page.evaluate(async()=>{
        const {chamberFrame}=await import("/Dungeon-Shop-Master/tests/scene.ts");
        const frames:string[]=[];
        for(let i=0;i<10;i++){
          (window as any).__shopTestAdvanceWorldTicks(1);
          frames.push(await chamberFrame());
        }
        return frames;
      });
      for(const [offset,data] of frames.entries()){
        const name="live-motion-"+theme+"-"+String(first+offset).padStart(3,"0")+".jpg";
        await writeFile(testInfo.outputPath(name),Buffer.from(data,"base64"));
      }
    }
  }
  async function capture(mode:string){
    if(!previews&&!roomShots&&!(voicePreview&&["observation","close-1280"].includes(mode)))return;
    if(mode.startsWith("chamber-")){
      // Keep inspection cards off the floor motif in the art review shots.
      await page.mouse.move(4,4);
      await expect(page.locator("#dungeon-hover-tooltip")).toBeHidden();
    }else await page.mouse.move(660,380);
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
    await unlockGalvikForBrowserFixture(page);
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

  const chambers=()=>page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectChamberLighting());
  const effects=()=>page.evaluate(async()=>
    (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectAtmosphere());
  await expect.poll(effects).toMatchObject({count:1,passive:true,ready:true});
  const all=await effects();
  expect(all.indices).toBeGreaterThan(0);
  const whole=await chambers();
  expect(whole).toMatchObject({themes:["hall","crypt","guardroom","vault","hall"],
    tiles:145,lit:5,visible:5,scoped:true,unpickable:true});
  // The paused starter seed has just formed a real two-person party.
  const voice=page.locator("#dungeon-hero-voice");
  await expect(voice).toBeVisible();
  await expect(voice).toHaveAttribute("data-kind","join");
  await expect(voice).toHaveCSS("pointer-events","none");
  await capture("observation");
  if(previews||voicePreview){
    // Exercise the overlay against bright floor tiles, not just the black space around a distant map.
    await page.mouse.wheel(0,-600);
    for(const [width,height] of [[1280,720],[2560,1440],[1600,900]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      if(width===1280){
        await expect(voice).toBeVisible();
        await expect.poll(()=>voice.evaluate(el=>el.getBoundingClientRect().bottom+8<
          document.querySelector(".live-dungeon-unified .galvik-powers")!.getBoundingClientRect().top)).toBe(true);
      }
      await capture("close-"+width);
    }
    await toggle.click();
    await expect(hud).toHaveClass(/galvik-intervention/);
    await expect(hud.locator(".live-dungeon-context")).toBeHidden();
    await capture("galvik");
    await hud.getByRole("button",{name:"Time freeze",exact:true}).click();
    await expect(hud.locator(".live-intervention-context")).toBeHidden();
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
  await expect(hud.locator(".live-context-tabs")).toBeHidden();
  await expect(hud.locator("#dungeon-hero-detail .monster-card")).toBeVisible();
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
  await checkMixer(page,"dungeon");
  if(shopPreview)await page.screenshot({path:testInfo.outputPath("live-shop-dungeon-mixer.jpg"),quality:90});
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
  const personal=await chambers();
  expect((await effects()).indices).toBeLessThan(all.indices);
  expect(personal.visible).toBeLessThan(whole.visible);
  expect(personal.lit).toBeLessThan(whole.lit);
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
  const frozen=(await effects()).light;
  await capture("galvik-loot");
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  expect((await effects()).light).toBe(frozen);
  await hud.locator(".live-intervention-actions").getByRole("button",{name:"Wallshaper",exact:true}).click();
  await expect(hud.locator(".live-intervention-context")).toBeHidden();
  await capture("wallbreaker");
  await expect(hud.locator(".galvik-brush-status")).toContainText("RMB Raise");
  await expect(profile).toBeVisible();
  await page.locator("#renderCanvas").focus();
  await page.keyboard.press("Tab");
  if(await hud.locator("#dungeon-hero-strip button[data-hero-id]").count()>1){await expect(profile).toBeVisible();}
  else{await expect(hud.locator(".live-intervention-context")).toBeHidden();}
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
  if(subject.includes("[flood-preview]")){
    await page.setViewportSize({width:1440,height:810});
    const water=()=>page.evaluate(async()=>
      (await import("/Dungeon-Shop-Master/tests/scene.ts")).visibleFloodTiles());
    await hud.locator('#dungeon-floor-controls [data-floor="2"]').click();
    await expect(hud.locator(".galvik-heading small")).toHaveText("The Flooded Halls");
    await expect.poll(water).toBeGreaterThan(0);
    await page.mouse.move(4,4);
    await page.screenshot({path:testInfo.outputPath("live-flood-water.jpg"),quality:90});
    await toggle.click();
    await hud.getByRole("button",{name:"Tideweaver",exact:true}).click();
    await expect(hud.locator(".galvik-brush-status")).toContainText("RMB Drain");
    await expect(hud.locator(".live-intervention-context")).toBeHidden();
    await page.screenshot({path:testInfo.outputPath("live-flood-tideweaver.jpg"),quality:90});
    await toggle.click();
    await hud.locator('#dungeon-floor-controls [data-floor="1"]').click();
    await expect.poll(water).toBe(0);
  }
  if(subject.includes("[lumen-preview]")){
    await page.setViewportSize({width:1440,height:810});
    await hud.locator('#dungeon-floor-controls [data-floor="3"]').click();
    await expect(hud.locator(".galvik-heading small")).toHaveText("The Lantern Galleries");
    await toggle.click();
    await hud.getByRole("button",{name:"Lightweaver",exact:true}).click();
    await expect(hud.locator(".galvik-brush-status")).toContainText("RMB Extinguish");
    await expect(hud.locator(".live-intervention-context")).toBeHidden();
    await page.screenshot({path:testInfo.outputPath("live-gallery-lightweaver.jpg"),quality:90});
    await toggle.click();
    await hud.locator('#dungeon-floor-controls [data-floor="1"]').click();
  }
  if(roomShots){
    await page.setViewportSize({width:1360,height:765});
    const portrait=async (theme:string,detail=false)=>{
      expect(await page.evaluate(async ({theme,detail})=>
        (await import("/Dungeon-Shop-Master/tests/scene.ts")).frameChamber(theme,detail),{theme,detail})).toBe(true);
      await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      await capture("chamber-"+theme+(detail?"-detail":""));
      if(theme==="crypt"&&!detail){
        const contrast=await page.evaluate(async()=>
          (await import("/Dungeon-Shop-Master/tests/scene.ts")).cryptFloorContrast());
        expect(contrast).toBeLessThan(.04);
      }
    };
    await hud.locator('#dungeon-floor-controls [data-floor="1"]').click();
    expect(await chambers()).toEqual(whole);
    expect((await effects()).indices).toBe(all.indices);
    for(const theme of ["hall","crypt","vault","guardroom"])await portrait(theme);
    await portrait("crypt",true);
    await film("crypt");
    const tick=()=>page.evaluate(()=>(window as any).__shopTestAdvanceWorldTicks(4));
    const intensity=async()=>(await effects()).light;
    const initial=await intensity();
    await tick();
    await expect.poll(intensity).not.toBe(initial);
    const moving=await intensity();
    await page.emulateMedia({reducedMotion:"reduce"});
    await expect.poll(intensity).not.toBe(moving);
    const still=await intensity();
    await tick();
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    expect(await intensity()).toBe(still);
    await page.emulateMedia({reducedMotion:"no-preference"});
    // Only show a workshop on a deep floor that actually contains one.
    for(let floor=5;floor<=9;floor++){
      await hud.locator('#dungeon-floor-controls [data-floor="'+floor+'"]').click();
      if((await chambers()).themes.includes("workshop")){
        await portrait("workshop");
        await portrait("workshop",true);
        await film("workshop");
        break;
      }
    }
  }
  if(shopPreview)await hud.locator('#dungeon-floor-controls [data-floor="6"]').click();
  await hud.locator("#close-dungeon").click();
  await expect(hud).toBeHidden();
  await expect(voice).toBeHidden();
  if(shopPreview){
    await page.setViewportSize({width:1280,height:720});
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtGalviksTable(1.16));
    await expect.poll(()=>page.evaluate(async()=>
      (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectGalviksLiveTable()),{timeout:20000})
      .toMatchObject({observedFloor:6,layoutWidth:31,layoutHeight:31,dioramaEnabled:true});
    await page.screenshot({path:testInfo.outputPath("live-shop-floor-06.jpg"),quality:90});
  }
});

// Explicit preview runs share the existing artifact upload, with no extra boot on ordinary CI.
if(process.env.DSM_LIVE_PREVIEWS==="1"){
  test("stage controls separate training, LIVE and recorded frames",async({page},testInfo)=>{
    test.setTimeout(255000);
    const errors:string[]=[];
    page.on("pageerror",error=>errors.push(error.message));
    const capture=async (name:string)=>{
      await page.mouse.move(900,480);
      await page.screenshot({path:testInfo.outputPath("live-battle-"+name+".jpg"),quality:90});
    };
    const ready=()=>expect(page.locator("#save-status")).toHaveText(/(?:Saved|Continued saved) Day [12]/,{timeout:35000});
    // Keep headless software rasterization bounded while exercising the
    // desktop controls. The dedicated environment shots use full resolution.
    await page.setViewportSize({width:1120,height:630});
    await page.goto("./?e2e-pause-world");
    await ready();
    await page.locator("#open-arena").click();
    await expect(page.locator("#arena-lab-panel")).toBeHidden();
    await page.locator("#lab-pause").click();
    await page.locator("#lab-cinematics-toggle").click();
    await expect(page.locator(".group-combat-cinematic")).toBeHidden();
    await page.locator("#lab-step").click();
    await expect(page.locator("#lab-status")).toContainText("0.02s");
    await page.locator("#lab-setup").click();
    await expect(page.locator("#lab-mode")).toBeVisible();
    await capture("setup");
    await page.locator("#lab-start").click();
    await expect(page.locator("#arena-lab-panel")).toBeHidden();
    await expect(page.locator("#arena-hero-party-roster .hero-card").first()).toBeVisible();
    const verifyArt=async(lava:boolean)=>{
      const art=await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectArenaDressing());
      expect(art).toMatchObject({textured:true,interactive:[],inlaid:true,magma:lava});
      expect(art.rockTextures.sort()).toEqual(["arena-rock-colour","arena-rock-relief"]);
      if(lava){
        expect(art.radius).toBeCloseTo(16.8,3);
        expect([art.floorX,art.floorZ]).toEqual([0,0]);
      }
    };
    const detail=async(name:string)=>{
      if(process.env.DSM_LIVE_PREVIEWS!=="1")return;
      await page.evaluate(async()=>{
        (await import("/Dungeon-Shop-Master/tests/scene.ts")).frameArenaDetail();
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
      });
      await capture(name);
    };
    // Hold the opening pose while the rig streams in. Capturing the proxy
    // gives a misleading view of both the lighting and the hero framing.
    await page.locator("#lab-pause").click();
    await expect.poll(()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts"))
      .inspectBossArena().tripoStatus),{timeout:35000}).toBe("ready");
    await capture("training");
    await verifyArt(true);
    await detail("foundry");
    await page.locator("#close-arena").click();
    await seedLiveBattle(page);
    await page.reload();
    await ready();
    await page.locator("#open-dungeon").click();
    await page.locator("#dungeon-watch-live-combat").click({timeout:20000});
    const hud=page.locator("#dungeon-hud");
    await expect(hud).toHaveAttribute("data-live-combat-mode","arena");
    await expect(hud.locator(".battle-title")).toHaveAttribute("data-source","live");
    await expect(hud.locator("#dungeon-playback-controls")).toBeHidden();
    await expect(hud.locator("#dungeon-fight-cinematic")).toBeHidden();
    await expect(hud.locator(".dungeon-minimap-panel")).toBeHidden();
    await expect(hud.locator(".hero-card-combat-phase").first()).toBeVisible();
    await expect(hud.locator(".arena-actor-plate").first()).toBeAttached();
    // GLBs can resolve after a paused frame. Check real rendering, including
    // the two plates that projected on top of one another in this encounter.
    const waitForCast=async()=>{
      await expect.poll(()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts"))
        .inspectDungeonPlayback().ghoulActors.some(g=>g.visible)),{timeout:35000}).toBe(true);
      const plates=hud.locator(".arena-actor-plate:visible");
      await expect(plates.first()).toBeVisible();
      const bounds=await plates.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
      expect(bounds.length).toBeGreaterThan(1);
      expect(bounds.some((a,i)=>bounds.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))).toBe(false);
    };
    await waitForCast();
    await capture("live");
    await verifyArt(false);
    await detail("crypt");
    await hud.locator(".hero-card-inspect").first().click();
    await expect(page.locator("#world-hero-card")).toBeVisible();
    await page.locator("#world-hero-card-close").click();
    await hud.locator("#dungeon-return-from-combat").click();
    await expect(hud).toHaveClass(/live-dungeon-unified/);
    await hud.locator("#close-dungeon").click();

    // Complete a real simulation interval through the existing save boundary.
    await page.evaluate(async()=>{
      const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
      const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
      const storage=new CampaignStorage();
      const state=await storage.loadGame();
      if(!state)throw Error("Missing world state");
      const store=new GameStore(state);
      store.enableLiveDungeon();
      for(let i=0;i<30&&!store.state.events.some(e=>e.dungeonReplay);i++)store.advanceWorldTime(600);
      if(!store.state.events.some(e=>e.dungeonReplay))throw Error("No recorded expedition");
      await storage.saveGame(store.state);
    });
    await page.reload();
    await ready();
    await page.locator("#open-archive").click();
    await expect(page.locator("#archive-entries .archive-entry").first()).toBeVisible();
    await capture("archive");
    await page.locator("#archive-close").click();
    await page.locator("#open-dungeon").click();
    await hud.locator("#dungeon-open-archive").click();
    await expect(hud.locator("#dungeon-playback-controls")).toBeVisible();
    if(await hud.locator("#dungeon-play").getAttribute("aria-label")==="Pause (Space)")await hud.locator("#dungeon-play").click();
    await expect(hud.locator("#dungeon-play")).toHaveAccessibleName("Play (Space)");
    await hud.locator("#dungeon-speed").selectOption("2");
    await hud.locator("#dungeon-timeline").evaluate((el:HTMLInputElement)=>{
      el.value="375";el.dispatchEvent(new Event("input",{bubbles:true}));
    });
    await expect(hud.locator("#dungeon-timeline")).toHaveValue("375");
    await expect(hud.locator("#dungeon-hero-detail")).toBeHidden();
    await hud.locator("#dungeon-replay-profile").click();
    await expect(hud.locator("#dungeon-hero-detail")).toBeVisible();
    await hud.locator("#dungeon-clear-hero").click();
    await expect(hud.locator("#dungeon-hero-detail")).toBeHidden();
    const party=await hud.locator("#dungeon-temporary-party").boundingBox();
    const summary=await hud.locator("#dungeon-live-combat-summary").boundingBox();
    if(party&&summary)expect(party.y+party.height).toBeLessThanOrEqual(summary.y);
    await capture("replay");
    const mark=await page.evaluate(async()=>{
      const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
      const {buildDungeonPlayback}=await import("/Dungeon-Shop-Master/src/game/dungeonReplayPlayback.ts");
      const state=await new CampaignStorage().loadGame();
      const id=(document.querySelector("#dungeon-replay-select") as HTMLSelectElement).value;
      const record=state?.events.find(e=>e.id===id)?.dungeonReplay;
      if(!record)return null;
      const tape=buildDungeonPlayback(record);
      const fight=tape.segments.find(seg=>seg.kind==="combat");
      return fight?Math.round(500*(fight.start+fight.end)/tape.duration):null;
    });
    if(mark!==null){
      await hud.locator("#dungeon-timeline").evaluate((el:HTMLInputElement,value)=>{
        el.value=String(value);el.dispatchEvent(new Event("input",{bubbles:true}));
      },mark);
      await hud.locator("#dungeon-watch-live-combat").click();
      await expect(hud.locator(".battle-title")).toHaveAttribute("data-source","recorded");
      await page.keyboard.press("Space");
      await expect(hud.locator("#dungeon-playback-controls")).toBeVisible();
      await waitForCast();
      await capture("recorded");
      await verifyArt(false);
      await hud.locator("#dungeon-return-from-combat").click();
    }
    await hud.locator("#dungeon-restart").click();
    await expect(hud.locator("#dungeon-play")).toHaveAccessibleName("Pause (Space)");
    await hud.locator("#dungeon-back-live").click();
    await expect(hud.locator("#dungeon-playback-controls")).toBeHidden();
    await page.goto("./?e2e-main-menu&e2e-pause-world");
    await expect(page.locator("#menu-load")).toBeEnabled({timeout:30000});
    await capture("title");
    await page.locator("#menu-audio").click();
    await expect(page.locator("#music-panel")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#music-panel")).toBeHidden();
    await page.setViewportSize({width:390,height:844});
    await capture("title-compact");
    expect(errors).toEqual([]);
  });

  test("shop, stock, people and register use one interface",async({page},testInfo)=>{
    test.setTimeout(180000);
    page.setDefaultTimeout(20000);
    const errors:string[]=[];
    page.on("pageerror",error=>errors.push(error.message));
    const capture=async (name:string)=>{
      console.log("Shop review",name);
      await page.mouse.move(1005,580);
      await page.screenshot({path:testInfo.outputPath("live-shop-"+name+".jpg"),quality:90});
    };
    await page.setViewportSize({width:1440,height:810});
    await page.goto("./?e2e-pause-world");
    await expect(page.locator("#day")).toHaveText("Day 1",{timeout:35000});
    await expect(page.locator(".inventory-row")).toHaveCount(6);
    await expect(page.locator("#music-panel")).toBeHidden();
    const dressing=()=>page.evaluate(async()=>
      (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectShopDressing());
    await expect.poll(dressing,{timeout:30000}).toMatchObject({
      clock:true,relief:3,inert:true,till:true,desk:true,shelf:false,
    });
    await capture("floor");
    await page.setViewportSize({width:1120,height:630});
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
    await page.locator(".bag-fill").click();
    await expect(page.locator("[data-bind-slot][data-item-id]")).toHaveCount(6);
    await expect(page.locator('[data-bind-slot="2"]')).toHaveAttribute("data-item-id","bread");
    await page.locator('[data-trade="hero-buyback-hud"]').click();
    await expect(page.locator(".hero-buyback-budget")).toBeVisible();
    await page.keyboard.press("Escape");
    await capture("stocked");
    await page.locator("#open-employees").click();
    await expect(page.locator("#employee-list")).toBeVisible();
    await capture("staff");
    await page.locator("#close-employees").click();
    await page.locator("#open-roster").click();
    await page.locator(".roster-card summary").first().click();
    await expect(page.locator(".roster-card[open] .hero-card--expanded")).toBeVisible();
    await capture("board");
    await page.locator(".roster-card summary").last().click();
    await expect(page.locator(".roster-card[open]")).toHaveCount(1);
    await expect(page.locator(".roster-card[open] .hero-card--expanded")).toBeInViewport();
    await page.locator("#close-roster").click();
    await page.setViewportSize({width:390,height:844});
    await capture("mobile");
    await page.keyboard.press("Tab");
    await expect(page.locator("#inventory-dialog")).toBeVisible();
    await capture("compact");
    await page.keyboard.press("Tab");
    await expect(page.locator("#trade")).toBeHidden();
    await page.setViewportSize({width:1120,height:630});
    await page.evaluate(async()=>(
      await import("/Dungeon-Shop-Master/tests/cashierHarness.ts")).openCashierHarness("staff",1,true));
    await expect(page.locator(".cashier-meter")).toBeVisible();
    await capture("register");
    expect(await stampAtMarker(page)).toBe(true);
    expect(await stampAtMarker(page)).toBe(true);
    await expect(page.locator(".cashier-settlement")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("the staff side of the register and the four shelf bays follow saved shop geometry",async({page},testInfo)=>{
    const errors:string[]=[];
    page.on("pageerror",error=>errors.push(error.message));
    const capture=async (name:string)=>{
      console.log("Furniture review",name);
      await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      await page.screenshot({path:testInfo.outputPath("live-shop-"+name+".jpg"),quality:90});
    };
    // Persist the same production fixture in this test's own origin before boot.
    await page.goto("./?e2e-main-menu&e2e-pause-world");
    await expect(page.locator("#new-game")).toBeEnabled({timeout:30000});
    await page.evaluate(async()=>{
      const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
      const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
      const {withStockedSmallShelf}=await import("/Dungeon-Shop-Master/tests/browserShelfFixture.ts");
      await new CampaignStorage().saveGame(withStockedSmallShelf(createGameState(97319)));
    });
    await page.setViewportSize({width:1440,height:810});
    await page.goto("./?e2e-pause-world");
    await expect(page.locator("#save-status")).toContainText("Continued saved Day 1",{timeout:35000});
    const stock=await page.evaluate(async()=>{
      const scene=await import("/Dungeon-Shop-Master/tests/scene.ts");
      await scene.waitForShelfSlotMesh();
      await scene.waitForShopStockAssets();
      scene.inspectShopAngle("shelves");
      return scene.inspectRenderedShopStock();
    });
    expect(stock.map(item=>item.units)).toEqual([0,3,2,0]);
    expect(stock.every(item=>item.padPickable&&item.padCollision&&!item.modelsPickable)).toBe(true);
    const dressing=()=>page.evaluate(async()=>
      (await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectShopDressing());
    await expect.poll(dressing,{timeout:25000}).toMatchObject({clock:true,shelf:true,inert:true,numbers:[true,false,false,true]});
    await capture("shelves");
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectShopAngle("entrance"));
    await capture("entrance");
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectShopAngle("till"));
    await capture("till");
    expect(errors).toEqual([]);
  });

  test("cellar tools, fishing cues and night book preview",async({page},testInfo)=>{
    test.setTimeout(150000);
    const errors:string[]=[];
    page.on("pageerror",error=>errors.push(error.message));
    const capture=(name:string)=>page.screenshot({path:testInfo.outputPath("live-shop-"+name+".jpg"),quality:90});
    await page.setViewportSize({width:960,height:540});
    await page.goto("./?e2e-pause-world");
    await unlockGalvikForBrowserFixture(page);
    await expect(page.locator("#save-status")).toHaveText(/Saved Day 1|Continued saved Day 1/,{timeout:35000});
    await page.setViewportSize({width:1440,height:810});
    await page.reload();
    await expect(page.locator("#save-status")).toContainText("Continued saved Day 1",{timeout:35000});
    await page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectShopAngle("forge"));
    await capture("hearth");
    await page.setViewportSize({width:1120,height:630});
    await page.evaluate(async()=>(
      await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtCellarForge());
    await page.keyboard.press("e");
    const forge=page.locator("#cellar-forge-dialog");
    await expect(forge).toBeVisible({timeout:10000});
    await expect(forge.locator(".forge-recipe")).toHaveCount(4);
    await forge.locator(".forge-recipe").filter({hasText:"T2 Spear"}).click();
    await expect(forge.locator("h3")).toContainText("T2 Spear");
    await capture("forge");
    await page.keyboard.press("Escape");
    await expect(forge).toBeHidden();
    await page.locator("#renderCanvas").focus();
    await page.setViewportSize({width:1440,height:810});
    await page.evaluate(async()=>(
      await import("/Dungeon-Shop-Master/tests/scene.ts")).aimAtFishingPond());
    await capture("basin");
    await page.setViewportSize({width:1120,height:630});
    await page.keyboard.press("e");
    await expect(page.locator("#fishing-hud")).toBeVisible();
    await page.locator("#fishing-cast").click();
    await expect(page.locator("#fishing-reel")).toBeVisible({timeout:12000});
    await page.mouse.click(420,340,{button:"left"});
    await expect(page.locator(".fishing-mouse")).toHaveAttribute("data-next","right");
    await capture("fishing");
    await page.keyboard.press("Escape");
    await expect(page.locator("#fishing-hud")).toBeHidden();

    // Separate presentation from the full-day timing audit. This preview
    // does not advance the campaign or post a transaction.
    await page.evaluate(async()=>{
      const {setupMerchantLedger}=await import("/Dungeon-Shop-Master/src/merchantLedger.ts");
      const {firstWorldTickOfDay}=await import("/Dungeon-Shop-Master/src/game/worldClock.ts");
      const {CampaignStorage}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
      const state=await new CampaignStorage().loadGame();
      if(!state)throw Error("Missing campaign");
      document.querySelector("#merchant-ledger:not([open])")?.remove();
      const book=setupMerchantLedger(()=>{},()=>false,()=>false);
      const day=state.day+1,endTick=firstWorldTickOfDay(day);
      const heroes=state.adventurers.slice(0,2);
      book.open(state,{...state,day},{completed:true,startTick:endTick-1000,endTick,
        echoes:heroes.map((hero,index)=>({
          observedTick:endTick-(2-index)*400,
          entry:{id:"preview"+index,category:"travel",priority:1,title:hero.name+" returned to the shop.",
            detail:"Floor 1",target:{kind:"hero",heroId:hero.id}},
        }))});
    });
    await expect(page.locator(".ledger-metric")).toHaveCount(3);
    await expect(page.locator(".ledger-highlights .ledger-echo")).toHaveCount(2);
    await capture("ledger");
    await page.locator("#ledger-next").click();
    await expect(page.locator("#ledger-heading")).toHaveText("Goods & Receipts");
    await page.locator("#ledger-next").click();
    await expect(page.locator(".ledger-echo-detail")).toHaveCount(2);
    await page.locator("#ledger-begin").click();
    await expect(page.locator("#merchant-ledger")).toBeHidden();
    expect(errors).toEqual([]);
  });
}

if(subject.includes("[forge-preview]")||process.env.DSM_FORGE_PREVIEWS==="1"){
  test("smith a named order with real inputs and keep the result in stock",async({page},testInfo)=>{
    test.setTimeout(150000);
    await page.setViewportSize({width:1280,height:800});
    await page.goto("./?e2e-pause-world");
    await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
    // The test owns a separate deterministic store. Production HUD, input
    // and crafting run unchanged, without injecting any campaign rewards.
    await page.evaluate(async()=>{
      const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
      const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
      const {setupCellarForgeHud}=await import("/Dungeon-Shop-Master/src/forgeHud.ts");
      const {withUnlockedGalvik}=await import("/Dungeon-Shop-Master/tests/galvikFixture.ts");
    const s=withUnlockedGalvik(createGameState(7351));
      const store=new GameStore({...s,adventurers:s.adventurers.map((h,i)=>i!==1?h:{
        ...h,gold:30,role:"healer",inventory:{bread:2,healing:1},equipment:{weapon:"Staff",weaponQuality:"Fine",armor:null}}),
        shopEconomy:{...s.shopEconomy,materialStorage:{"iron-ore":1,coal:1,"ghoul-leather":2}}});
      store.startShopRequest(s.adventurers[1].id,"forged-staff","unavailable");
      document.querySelector("#cellar-forge-dialog")!.remove();
      if(!setupCellarForgeHud(store).open())throw Error("Forge did not open");
    });
    const panel=page.locator("#cellar-forge-dialog");
    const save=(name:string)=>page.screenshot({path:testInfo.outputPath("live-forge-"+name+".jpg"),quality:93});
    await expect(panel.locator(".forge-order")).toContainText("T2 Staff");
    await save("orders");
    await panel.getByRole("button",{name:/Forge & hold/}).click();
    const canvas=panel.locator("canvas");
    await expect(canvas).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(canvas).toBeHidden();
    await expect(panel.locator(".forge-reserve")).toContainText("Coal 1");
    await panel.getByRole("button",{name:/Forge & hold/}).click();
    const warm=async()=>{
      await page.keyboard.down("w");
      await expect.poll(async()=>parseInt(await panel.locator("output").innerText()),{intervals:[60]}).toBeGreaterThan(68);
      await page.keyboard.up("w");
    };
    await warm();
    await save("anvil");
    for(const [i,target] of [.24,.5,.75,.49,.75,.24].entries()){
      if(i===3){
        await panel.locator(".smith-turn").click();
        await warm();
      }
      await page.waitForTimeout(470);
      if(parseInt(await panel.locator("output").innerText())<45)await warm();
      const bounds=(await canvas.boundingBox())!;
      await page.mouse.click(bounds.x+bounds.width*(132+636*target)/900,bounds.y+bounds.height*.563);
      await expect(panel.locator(".smith-score")).toContainText((i+1)+" / 6");
    }
    await expect(panel.locator(".smith-reward")).toBeVisible();
    await page.waitForTimeout(1100);
    await save("result");
    await panel.getByRole("button",{name:"Done"}).click();
    await expect(panel.locator(".forge-reserve")).toContainText("Coal 0");
    await expect(panel.locator(".forge-order")).toContainText("Stock on shelf");
    await page.setViewportSize({width:420,height:720});
    await save("compact");
    expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await panel.locator('.forge-recipe[data-item-id="ghoul-leather-vest"]').click();
    await panel.getByRole("button",{name:"Set the rivets"}).click();
    await expect(canvas).toBeVisible();
    await save("leather");
    expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  });
}

test("Galvik terrain brushes use real left and right clicks without a confirmation rail",async({page},testInfo)=>{
  await page.setViewportSize({width:1440,height:810});
  await page.goto("./?e2e-pause-world");
    await unlockGalvikForBrowserFixture(page);
  await expect.poll(()=>page.evaluate(()=>typeof (window as any).__shopTestAdvanceDungeonTick),{timeout:30000}).toBe("function");
  await page.evaluate(()=>{(window as any).__shopTestAdvanceDungeonTick();});
  await page.locator("#open-dungeon").click();
  const hud=page.locator("#dungeon-hud"),toggle=hud.locator(".live-dungeon-mode-toggle"),mana=hud.locator(".galvik-mana-value");
  const targets=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).terrainPointerTargets());
  const hover=page.locator("#dungeon-hover-tooltip");
  type Target=Awaited<ReturnType<typeof targets>>[number];
  const target=async(left:string,right?:string,allow:(p:Target)=>boolean=p=>!p.name.startsWith("dungeon-wall"))=>{
    await expect.poll(async()=>(await targets()).filter(allow).length).toBeGreaterThan(0);
    for(const p of await targets()){
      if(!allow(p))continue;
      await page.mouse.move(p.x,p.y);
      const hint=await hover.textContent();
      if(await hover.isVisible()&&hint?.includes("LMB · "+left)&&(!right||hint.includes("RMB · "+right)))return p;
    }
    throw new Error("No render-visible terrain target for "+left);
  };
  await hud.locator('#dungeon-floor-controls [data-floor="2"]').click();
  await toggle.click();
  await hud.getByRole("button",{name:"Tideweaver",exact:true}).click();
  const wet=await target("Shallow water · wading","Already dry.");
  await page.mouse.click(wet.x,wet.y);
  await expect(mana).toHaveText("95 / 100");
  await expect(hud.locator(".galvik-brush-status")).toHaveText("Shallow water · wading");
  await page.screenshot({path:testInfo.outputPath("live-tide-rise.jpg"),quality:90});
  await page.mouse.click(wet.x,wet.y,{button:"right"});
  await expect(mana).toHaveText("90 / 100");
  await expect(hud.locator(".galvik-brush-status")).toHaveText("Passage dried");
  await expect(hud.locator(".live-intervention-context")).toBeHidden();
  await toggle.click();
  await hud.locator('#dungeon-floor-controls [data-floor="3"]').click();
  await toggle.click();
  await hud.getByRole("button",{name:"Lightweaver",exact:true}).click();
  const gallery=()=>page.evaluate(async()=>(await import("/Dungeon-Shop-Master/tests/scene.ts")).inspectGalleryObserverLighting());
  await expect.poll(async()=>(await gallery()).lit).toBeGreaterThan(0);
  const initialGallery=await gallery();
  expect(initialGallery.ambient).toBeGreaterThan(.25);
  expect(initialGallery.ambient).toBeLessThan(.4);
  expect(initialGallery.dark).toBeGreaterThan(0);
  expect(initialGallery.sourceMismatch).toEqual([]);
  expect(initialGallery.batches).toBeLessThan(initialGallery.tileCount);
  await page.screenshot({path:testInfo.outputPath("live-gallery-overview.jpg"),quality:90});
  const light=await target("Light kindled");
  await expect(hover).toHaveClass(/terrain-brush-caption/);
  const rect=await hover.boundingBox();
  expect(rect!.y).toBeGreaterThan(810*.76);
  await page.mouse.click(light.x,light.y);
  await expect(mana).toHaveText("80 / 100");
  await expect.poll(async()=>(await gallery()).lanterns).toBe(initialGallery.lanterns+1);
  expect((await gallery()).sourceMismatch).toEqual([]);
  await page.screenshot({path:testInfo.outputPath("live-gallery-light.jpg"),quality:90});
  await page.mouse.click(light.x,light.y,{button:"right"});
  await expect(mana).toHaveText("75 / 100");
  await expect(hud.locator(".galvik-brush-status")).toHaveText("Light extinguished");
  await expect.poll(async()=>(await gallery()).lanterns).toBe(initialGallery.lanterns);
  // Real camera orbit: screenshots verify the lamp, stone and exposed walls
  // are also readable outside the overhead view.
  await page.mouse.move(740,420);
  await page.mouse.down();await page.mouse.move(804,500,{steps:10});await page.mouse.up();
  await page.mouse.move(1180,720);
  await page.screenshot({path:testInfo.outputPath("live-gallery-oblique.jpg"),quality:90});
  await toggle.click();
  await hud.locator('#dungeon-floor-controls [data-floor="1"]').click();
  await toggle.click();
  await hud.getByRole("button",{name:"Wallshaper",exact:true}).click();
  const wall=await target("There is no wall here.","Wall raised",p=>!p.name.startsWith("dungeon-wall")&&p.opposite);
  await page.mouse.click(wall.x,wall.y,{button:"right"});
  await expect(mana).toHaveText("65 / 100");
  await expect(hud.locator(".galvik-brush-status")).toHaveText("Wall raised");
  const raised=await target("Stone shattered",undefined,p=>p.name.startsWith("dungeon-wall")&&p.tileX===wall.tileX&&p.tileZ===wall.tileZ);
  await page.screenshot({path:testInfo.outputPath("live-wall-raised.jpg"),quality:90});
  await page.mouse.click(raised.x,raised.y);
  await expect(mana).toHaveText("45 / 100");
  await expect(hud.locator(".galvik-brush-status")).toHaveText("Stone shattered");
  await expect(hud.locator(".live-intervention-context")).toBeHidden();
});

test("the shop announces named commissions once and keeps them distinct on reload",async({page},testInfo)=>{
  await page.setViewportSize({width:1280,height:800});
  await page.goto("./?e2e-pause-world");
  await expect(page.locator("#save-status")).toHaveText("Saved Day 1.");
  // Isolate a real store and the service rail from the running campaign.
  const result=await page.evaluate(async()=>{
    const {GameStore}=await import("/Dungeon-Shop-Master/src/game/gameStore.ts");
    const {createGameState}=await import("/Dungeon-Shop-Master/src/game/gameState.ts");
    const {mountCommissionHud}=await import("/Dungeon-Shop-Master/src/commissionHud.ts");
    const {serializeSave,parseSave}=await import("/Dungeon-Shop-Master/src/game/campaignSave.ts");
    const {withUnlockedGalvik}=await import("/Dungeon-Shop-Master/tests/galvikFixture.ts");
    const s=withUnlockedGalvik(createGameState(7351));
    const store=new GameStore({...s,adventurers:s.adventurers.map((h,i)=>i!==1&&i!==2?h:{
      ...h,status:"at-shop",floor:"shop",gold:30,role:"healer",inventory:{...h.inventory,bread:2,healing:1},equipment:{weapon:"Staff",weaponQuality:"Fine",armor:null}})});
    const panel=document.createElement("aside");panel.id="shop-service-brief";
    document.getElementById(panel.id)!.replaceWith(panel);
    let cues=0;
    const update=mountCommissionHud(panel,store,()=>cues++,()=>{});
    for(const i of [1,2]){
      store.startShopRequest(s.adventurers[i].id,"forged-staff","unavailable");
      update();update();
    }
    const names=update().map(o=>o.customer);
    const expanded=panel.querySelector("button")!.getAttribute("aria-expanded");
    store.restore(parseSave(serializeSave(store.state)));update();
    store.subscribe(update);
    return {names,cues,expanded};
  });
  expect(result.cues).toBe(2);
  expect(result.expanded).toBe("true");
  expect(new Set(result.names).size).toBe(2);
  const brief=page.locator(".commission-brief");
  await expect(brief.locator("ol")).toBeHidden();
  await brief.getByRole("button",{name:/Commissions/}).click();
  await expect(brief.locator("li")).toHaveCount(2);
  for(const name of result.names)await expect(brief).toContainText(name);
  await expect(brief).toContainText("T2 Staff · 25g · Fine+");
  await brief.getByRole("button",{name:/Accept · due Day 2/}).first().click();
  await expect(brief).toContainText("Cellar forge");
  await expect(brief.getByRole("button",{name:"Decline"})).toHaveCount(1);
  await page.screenshot({path:testInfo.outputPath("live-commissions.jpg"),quality:90});
  await page.setViewportSize({width:390,height:780});
  expect(await brief.evaluate(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth+1)).toBe(true);
});
