/** Isolated, opt-in build and genuine Pages-base browser preview.
 * Never writes HQ draft bytes to public/, normal dist/ or Git. */
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {build,preview,createServer} from "vite";
import {chromium} from "@playwright/test";
import {hqPreviewAssetsPlugin,verifyHqPreviewDeployment,HQ_PREVIEW_PATH,HQ_PREVIEW_MANIFEST,readHqPreviewAssets} from "./hq_hero_preview_assets.mjs";

import {measureHqPreviewGround} from "./measure_hq_preview_ground.mjs";

const root=resolve(import.meta.dirname,"../..");
const output=mkdtempSync(join(tmpdir(),"dsm-hq-deployment-"));
const stage=join(output,"stage"),dist=join(output,"dist"),base="/Dungeon-Shop-Master/";
const fixture="tests/fixtures/hqHeroPlayback.html";
const mode=process.argv[2]??"--verify";
if(process.argv.length>3||!["--verify","--dev"].includes(mode))throw Error("Expected --verify or --dev");
let server,browser;
const report={scope:"Isolated draft deployment; not production approval",status:"failed"};
try{
  execFileSync(process.execPath,[join(root,"tools/asset_generation/build_hq_hero_library.mjs"),stage],{cwd:root,stdio:"inherit",timeout:120_000});
  // Existing mandatory production asset generation; no HQ draft enters public/.
  execFileSync(process.execPath,[join(root,"tools/asset_generation/merge_tripo_grab_throw.mjs")],{cwd:root,stdio:"inherit",timeout:120_000});
  execFileSync(process.execPath,[join(root,"tools/asset_generation/consolidate_tripo_ghoul.mjs"),"public/assets/models/dungeon-ghoul-tripo.glb"],{cwd:root,stdio:"inherit",timeout:120_000});
  execFileSync(process.execPath,[join(root,"tools/asset_generation/copy_tripo_tettel.mjs"),"public/assets/models/tettel-tripo.glb"],{cwd:root,stdio:"inherit",timeout:120_000});
  const config={configFile:false,root,base,plugins:[hqPreviewAssetsPlugin(stage)],cacheDir:join(output,"cache"),
    define:{"import.meta.env.VITE_HQ_SHOP_PREVIEW":JSON.stringify("1"),
      ...(mode==="--verify"?{"import.meta.env.VITE_E2E":JSON.stringify("1")}:{})}};
  if(mode==="--dev"){
    server=await createServer({...config,server:{host:"127.0.0.1",port:5179,strictPort:true}});
    await server.listen();
    console.log("Playable isolated HQ shop: http://127.0.0.1:5179"+base);
    console.log("Separate browser origin/save slot; do not import your main campaign unless you intend to use a copy.");
    console.log("Press Ctrl+C to close; normal public/ and dist/ are untouched.");
    await new Promise(resolve=>{process.once("SIGINT",resolve);process.once("SIGTERM",resolve);});
  }else{
    // Build both the actual game and fixture into the external preview tree.
    // The normal Pages build never receives this compile-time opt-in.
    await build({...config,build:{outDir:dist,emptyOutDir:true,rollupOptions:{input:{game:join(root,"index.html"),fixture:join(root,fixture)}}}});
    report.deployment=verifyHqPreviewDeployment(dist,stage);
    const ground=measureHqPreviewGround(stage);
    writeFileSync(join(output,"ground-report.json"),JSON.stringify(ground,null,2)+"\n");
    report.ground={totalPoses:ground.totalPoses,bodyCount:ground.bodies.length,deepPenetrationPairs:ground.bodies.reduce((sum,b)=>sum+b.clips.filter(c=>c.deepPenetration).length,0)};
    server=await preview({...config,build:{outDir:dist},preview:{host:"127.0.0.1",port:0,strictPort:true}});
    const address=server.httpServer.address();
    if(!address||typeof address==="string")throw Error("No preview server address");
    const origin="http://127.0.0.1:"+address.port;
    browser=await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[],requested=[];
    page.on("pageerror",error=>errors.push(String(error)));
    page.on("response",response=>{if(response.url().includes(HQ_PREVIEW_PATH))requested.push({url:response.url(),status:response.status()});});
    await page.goto(origin+base+fixture,{waitUntil:"load",timeout:120_000});
    await page.waitForFunction(()=>!!window.hqProbe,{},{timeout:120_000});
    report.initialization=await page.evaluate(base=>window.hqProbe.initializeDeployed(base),base);
    const corrections=[];
    for(const body of ground.bodies)for(const clip of body.clips){
      const lift=report.initialization.groundLifts[body.body][clip.id];
      if(!Number.isFinite(lift)||lift<0||lift>.025)throw Error("Invalid ground lift "+body.body+"/"+clip.id);
      if(!lift)continue;
      if(!clip.nominalGroundContact||clip.action==="hero.run")throw Error("Unexpected lift for authored vertical motion "+clip.id);
      const residual=clip.minY+lift;
      if(residual< -1e-6||residual>.002)throw Error("Ground evidence changed "+body.body+"/"+clip.id+" residual "+residual);
      corrections.push({body:body.body,id:clip.id,lift,residual});
    }
    if(corrections.length!==18)throw Error("Incomplete ground correction coverage");
    report.ground.corrections=corrections;
    await page.evaluate(base=>window.hqProbe.showGarmentReview(base,"hero.idle",.25),base);
    await page.screenshot({path:join(output,"garments-idle.png")});
    await page.evaluate(base=>window.hqProbe.showGarmentReview(base,"hero.walk",.55),base);
    await page.screenshot({path:join(output,"garments-walk.png")});
    await page.evaluate(base=>window.hqProbe.showGarmentReview(base,"hero.idle",.25,"side"),base);
    await page.screenshot({path:join(output,"garments-side.png")});
    await page.evaluate(()=>window.hqProbe.closeGarmentReview());
    report.playback=await page.evaluate(()=>window.hqProbe.play("female-020"));
    await page.screenshot({path:join(output,"deployment.png")});
    report.disposal=await page.evaluate(()=>window.hqProbe.dispose());
    await page.close();
    // E2E verification defaults to direct boot. Explicitly exercise the
    // real title screen in every fresh campaign, including the paused map.
    // Fresh Playwright storage: actual title-screen selection and live game,
    // no fabricated hero or direct economic/traffic state mutation.
    const game=await browser.newPage({viewport:{width:1280,height:720}});
    game.on("pageerror",error=>errors.push(String(error)));
    await game.goto(origin+base+"?e2e-main-menu",{waitUntil:"load",timeout:120_000});
    await game.locator("#new-game").click({timeout:60_000});
    await game.waitForFunction(()=>document.body.dataset.hqShopPreview==="ready",{},{timeout:90_000});
    await game.waitForFunction(()=>window.__hqShopPreviewSnapshot?.().some(n=>n.visual?.visible&&!n.visual.legacyVisible),{},{timeout:90_000});
    const live=await game.evaluate(()=>window.__hqShopPreviewSnapshot());
    if(live.some(n=>n.visual?.visible&&n.visual.legacyVisible))throw Error("Duplicate live shop visual");
    report.liveShop={day:await game.locator("#day").textContent(),visitors:live};
    await game.screenshot({path:join(output,"live-shop.png")});
    // Real V Lab entrypoint and the actual production group motor. No
    // synthetic encounter events, direct simulation access or pose injection.
    await game.locator("#open-arena").click();
    await game.locator("#lab-setup").click();
    await game.locator("#arena-lab-panel").waitFor({state:"visible"});
    await game.locator("#lab-mode").selectOption("custom");
    await game.locator("#lab-hero-count").selectOption("2");
    await game.locator("#lab-hero-slot").selectOption("1");
    await game.locator("#lab-hero-role").selectOption("healer");
    await game.locator("#lab-hero-weapon").selectOption("2");
    if(await game.locator("#lab-cinematics-toggle").getAttribute("aria-pressed")==="true")
      await game.locator("#lab-cinematics-toggle").click();
    const combatChecks=[];
    report.combatLab=combatChecks;
    // Preserve the original two full fights. Add an actual unarmed tank /
    // spear DPS / T1 healer encounter to exercise class/gear-specific cues
    // without synthesizing damage or replay frames.
    const encounters=[
      {enemy:"ghoul",arena:"crypt",name:"ghoul",heroes:2},
      {enemy:"cave-troll",arena:"cave-troll",name:"cave-troll",heroes:2},
      {enemy:"ghoul",arena:"crypt",name:"ghoul-mixed-equipment",heroes:3},
    ];
    for(const {enemy,arena,name,heroes} of encounters){
      if(heroes===3){
        await game.locator("#lab-setup").click();
        await game.locator("#lab-hero-count").selectOption("3");
        for(const [slot,role,weapon,armor] of [["0","tank","0","2"],["1","DPS","2","1"],["2","healer","1","0"]]){
          await game.locator("#lab-hero-slot").selectOption(slot);
          await game.locator("#lab-hero-role").selectOption(role);
          await game.locator("#lab-hero-weapon").selectOption(weapon);
          await game.locator("#lab-hero-armor-tier").selectOption(armor);
        }
      }
      await game.locator("#lab-enemy").selectOption(enemy);
      const count=game.locator("#lab-enemy-count");
      if(enemy==="cave-troll"){
        // The real Lab deliberately locks boss count to one.
        if(!await count.isDisabled()||await count.inputValue()!=="1")
          throw Error("Troll Lab must enforce exactly one opponent");
      }else{
        await count.selectOption("1");
      }
      await game.locator("#lab-arena").selectOption(arena);
      await game.locator("#lab-start").click();
      await game.locator("#lab-pause").click();
      await game.waitForFunction(expected=>{
        const actors=window.__hqCombatPreviewSnapshot?.()??[];
        return actors.length===expected&&actors.every(a=>a.visual?.status==="ready"&&a.visual.visible&&!a.visual.legacyVisible);
      },heroes,{timeout:90000});
      const before=await game.evaluate(()=>window.__hqCombatPreviewSnapshot());
      if(new Set(before.map(a=>a.visual.body)).size!==2)throw Error("Combat Lab did not cover both body rigs");
      await game.locator("#lab-step").click();
      const after=await game.evaluate(()=>window.__hqCombatPreviewSnapshot());
      if(after.some(a=>a.visual?.visible&&a.visual.legacyVisible))throw Error("Duplicate HQ/legacy combat body");
      const encounter={enemy,name,heroes,before,after,status:await game.locator("#lab-status").textContent(),
        samples:0,phases:{},visualCues:{},fallbackReasons:{},outcome:"fighting",last:null,
        maxAnchorError:0,maxGripError:0,physicalSamples:0};
      combatChecks.push(encounter);
      await game.screenshot({path:join(output,"hq-combat-"+name+".png")});
      // Advance the already running, paused production Lab in bounded
      // batches of 10Hz checkpoints. No synthetic damage, phases or poses.
      const captured=new Set();
      for(let batch=0;batch<45&&encounter.outcome==="fighting";batch++){
        const samples=await game.evaluate(()=>window.__hqCombatPreviewAdvance(20));
        if(!samples.length)throw Error("Paused combat evidence made no progress");
        for(const sample of samples){
          encounter.samples++;
          encounter.outcome=sample.outcome;
          encounter.last={t:sample.frame.t,hits:sample.hits,actors:sample.frame.actors};
          for(const hero of sample.visuals){
            const actor=sample.frame.actors.find(a=>a.id===hero.id),visual=hero.visual;
            if(!actor||!visual||visual.status!=="ready"||hero.phase!==actor.phase)
              throw Error("Combat visual lost committed hero/phase: "+hero.id);
            if(visual.visible===visual.legacyVisible)
              throw Error("Expected exactly one visible combat body: "+hero.id+"/"+actor.phase);
            const phase=actor.phase;
            if(["move","roll","parry","grabbed","thrown"].includes(phase)&&!visual.visible)
              throw Error("Ready hero lost HQ body during supported locomotion/defense: "+hero.id+"/"+phase+"/"+visual.cue);
            if(phase==="roll"&&visual.cue!=="combat.defend.roll")
              throw Error("Actual dodge did not sample the cropped HQ roll");
            if(visual.visible){
              if(!Number.isFinite(visual.blendWeight)||visual.blendWeight<0||visual.blendWeight>1||
                (["grabbed","thrown","roll","strike","hurt","dead"].includes(phase)&&visual.blendWeight!==1))
                throw Error("Invalid HQ combat transition weight: "+hero.id+"/"+phase);
              const physical=phase==="grabbed"?"held":phase==="thrown"?"flight":null;
              if(visual.physical!==physical||!visual.placement?.every(Number.isFinite))
                throw Error("Invalid HQ physical phase/placement: "+hero.id+"/"+phase);
              if(physical){
                encounter.physicalSamples++;
                if(physical==="held"){
                  if(visual.cue!=="grapple-held-provisional"||!Number.isFinite(visual.gripError)||visual.gripError>.005)
                    throw Error("HQ held torso missed existing grip target: "+hero.id+"/"+visual.gripError);
                  encounter.maxGripError=Math.max(encounter.maxGripError,visual.gripError);
                }else if(visual.cue!=="combat.grapple.thrown")
                  throw Error("HQ flight did not use the retained fall clip");
              }else if(Math.hypot(...visual.placement)>1e-6)
                throw Error("Physical placement leaked into normal combat: "+hero.id);
            }
            encounter.phases[phase]=(encounter.phases[phase]??0)+1;
            const key=visual.cue;
            const counts=visual.visible?encounter.visualCues:encounter.fallbackReasons;
            counts[key]=(counts[key]??0)+1;
            if(visual.visible){
              const p=visual.position;
              const error=Math.hypot(p[0]-actor.x,p[2]-actor.z);
              encounter.maxAnchorError=Math.max(encounter.maxAnchorError,error);
              if(!p.every(Number.isFinite)||!Number.isFinite(visual.heading)||error>1e-5||
                 Math.abs(Math.sin((visual.heading-actor.heading)/2))>1e-5)
                throw Error("HQ animation moved authoritative combat anchor: "+hero.id);
            }
          }
        }
        // Capture the real displayed last checkpoint of this batch,
        // never pose a screenshot independently of the motor.
        const last=samples.at(-1);
        for(const hero of last.visuals){
          const phase=hero.phase;
          if(!["windup","strike","cast","heal","parry","roll","grabbed","thrown","hurt","dead"].includes(phase)||
             captured.has(phase))continue;
          captured.add(phase);
          await game.screenshot({path:join(output,"hq-combat-"+name+"-"+phase+".png")});
        }
      }
      encounter.status=await game.locator("#lab-status").textContent();
      if(encounter.outcome==="fighting")
        throw Error("Configured Lab encounter did not reach natural outcome within 90 simulated seconds: "+enemy);
      if(!encounter.samples||!encounter.last?.hits)
        throw Error("No actual committed combat contact in "+enemy);
      await game.screenshot({path:join(output,"hq-combat-"+name+"-result.png")});
    }
    await game.locator("#close-arena").click();
    const disposedCombat=await game.evaluate(()=>window.__hqCombatPreviewSnapshot());
    if(disposedCombat.length)throw Error("Combat Lab actors leaked on close");
    report.combatLab=combatChecks;
    await game.close();
    // Fresh paused campaign: only the existing E2E clock hook advances the
    // real scheduler; the viewer itself must leave that tick unchanged.
    // These hooks are compiled into --verify only, not the playable server.
    const liveMap=await browser.newPage({viewport:{width:1280,height:720}});
    liveMap.on("pageerror",error=>errors.push(String(error)));
    await liveMap.goto(origin+base+"?e2e-main-menu&e2e-pause-world",{waitUntil:"load",timeout:120_000});
    await liveMap.locator("#new-game").click({timeout:60_000});
    await liveMap.waitForFunction(()=>typeof window.__hqDungeonPreviewSnapshot==="function"&&typeof window.__shopTestAdvanceDungeonTick==="function",{},{timeout:90000});
    await liveMap.evaluate(()=>window.__shopTestPauseWorld(true));
    await liveMap.evaluate(()=>window.__shopTestAdvanceDungeonTick());
    await liveMap.locator("#open-dungeon").click();
    await liveMap.locator("#dungeon-floor-controls").waitFor({state:"visible"});
    const read=()=>liveMap.evaluate(()=>window.__hqDungeonPreviewSnapshot());
    let chosen=null,chosenFloor=null;
    for(let step=0;step<3&&!chosen;step++){
      for(const floor of [1,2,3,4]){
        await liveMap.locator('#dungeon-floor-controls button[data-floor="'+floor+'"]').click();
        const snapshot=await read();
        if(snapshot.detail?.count!==0||snapshot.mapResources.activeHqAnchors!==0)
          throw Error("Neutral floor unexpectedly allocated HQ detail");
        if(snapshot.candidates.length){chosen=snapshot.candidates[0];chosenFloor=floor;break;}
      }
      if(!chosen&&step<2)await liveMap.evaluate(()=>window.__shopTestAdvanceDungeonTick());
    }
    if(!chosen)throw Error("No eligible LIVE explorer in initial bounded campaign");
    const baseline=await read();
    report.liveDungeon={chosen,floor:chosenFloor,baseline,cycles:[]};
    // RAF cadence is a software-renderer diagnostic, not hardware FPS.
    const cadence=()=>liveMap.evaluate(()=>new Promise(resolve=>{
      const samples=[];let prior=performance.now();
      const sample=now=>{samples.push(now-prior);prior=now;
        if(samples.length<12)requestAnimationFrame(sample);
        else{const sorted=samples.slice(1).sort((a,b)=>a-b);
          resolve({samples:sorted.length,medianMs:sorted[Math.floor(sorted.length/2)],maxMs:sorted.at(-1)});}};
      requestAnimationFrame(sample);
    }));
    report.liveDungeon.neutralCadence=await cadence();
    for(let i=0;i<2;i++){
      await liveMap.locator('#dungeon-hero-strip button[data-hero-id="'+chosen.id+'"]').click();
      await liveMap.waitForFunction(id=>{
        const s=window.__hqDungeonPreviewSnapshot?.();
        return s?.detail?.selected===id&&s.detail.status==="ready"&&s.detail.visible&&!s.detail.legacyVisible;
      },chosen.id,{timeout:90000});
      const selected=await read();
      if(selected.detail.count!==1||selected.mapResources.activeHqAnchors!==1||selected.worldTick!==baseline.worldTick)
        throw Error("Selected LIVE detail violated resource/clock boundary");
      if(i===0){
        report.liveDungeon.selectedCadence=await cadence();
        await liveMap.screenshot({path:join(output,"hq-live-dungeon.png")});
      }
      await liveMap.locator("#dungeon-whole-floor").click();
      const neutral=await read();
      if(neutral.detail.count!==0||neutral.mapResources.activeHqAnchors!==0||neutral.worldTick!==baseline.worldTick)
        throw Error("Deselect failed to release active HQ rig");
      report.liveDungeon.cycles.push({selected,neutral});
    }
    const [warm,repeat]=report.liveDungeon.cycles.map(c=>c.neutral.mapResources);
    for(const key of ["meshes","skeletons","transforms","groups"])
      if(repeat[key]>warm[key])throw Error("Repeated LIVE selection leaked "+key);
    await liveMap.locator('#dungeon-floor-controls button[data-floor="'+(chosenFloor===1?2:1)+'"]').click();
    const switched=await read();
    if(switched.detail.count!==0||switched.mapResources.activeHqAnchors!==0||switched.worldTick!==baseline.worldTick)
      throw Error("Floor switch retained selected HQ detail");
    await liveMap.locator("#close-dungeon").click();
    const closed=await read();
    if(closed.active||closed.mapResources!==null||closed.detail!==null||closed.worldTick!==baseline.worldTick)
      throw Error("Closing LIVE viewer did not release its scene");
    report.liveDungeon.switched=switched;report.liveDungeon.closed=closed;
    await liveMap.close();
    const fallback=await browser.newPage({viewport:{width:1280,height:720}});
    fallback.on("pageerror",error=>errors.push(String(error)));
    await fallback.route("**/"+HQ_PREVIEW_MANIFEST,route=>route.fulfill({status:503,body:"Intentional preview test failure"}));
    await fallback.goto(origin+base+"?e2e-main-menu",{waitUntil:"load",timeout:120_000});
    await fallback.locator("#new-game").click({timeout:60_000});
    await fallback.waitForFunction(()=>document.body.dataset.hqShopPreview==="fallback"&&window.__hqShopPreviewSnapshot?.().length>0,{},{timeout:90_000});
    const fallbackVisitors=await fallback.evaluate(()=>window.__hqShopPreviewSnapshot());
    if(fallbackVisitors.some(n=>n.visual!==null))throw Error("Failed preview still injected HQ visuals");
    report.liveShopFallback={visitors:fallbackVisitors.length};
    await fallback.close();
    report.requests=requested;
    report.errors=errors;
    for(const name of readHqPreviewAssets(stage).keys()){
      if(!requested.some(r=>r.url===origin+base+HQ_PREVIEW_PATH+name&&r.status===200))throw Error("Missing actual deployment request: "+name);
    }
    if(errors.length)throw Error(errors.join("; "));
    report.status="passed";
  }
}catch(error){
  report.error=String(error?.stack??error);throw error;
}finally{
  writeFileSync(join(output,"report.json"),JSON.stringify(report,null,2)+"\n");
  console.log("HQ deployment evidence: "+output);
  try{await browser?.close();}finally{
    try{if(server){if(mode==="--dev")await server.close();else await new Promise((resolve,reject)=>server.httpServer.close(e=>e?reject(e):resolve()));}}finally{
      for(const path of [stage,dist,join(output,"cache")])rmSync(path,{recursive:true,force:true});
    }
  }
}
