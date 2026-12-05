/** Focused #489 review-tool UI smoke. No artistic approval is inferred. */
import {spawn,execFileSync} from "node:child_process";
import {resolve,join} from "node:path";
import {mkdtempSync,writeFileSync,readFileSync,mkdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {chromium} from "@playwright/test";
const root=resolve(import.meta.dirname,"../..");
const evidence=mkdtempSync(join(tmpdir(),"dsm-hq-curation-"));
const url="http://127.0.0.1:5178/tests/fixtures/hqHeroCuration.html";
const captureAll=process.argv.includes("--capture-all");
const captureMotion=process.argv.includes("--motion-shortlist");
const projectDraft=JSON.parse(readFileSync(join(root,"assets/tripo/hq-heroes.curation-draft.json"),"utf8"));
const initialCount=projectDraft.records.filter(x=>x.decision!=="UNREVIEWED").length;
const child=spawn(process.execPath,[join(root,"tools/asset_generation/serve_hq_hero_curation.mjs")],{cwd:root,stdio:["ignore","pipe","pipe"]});
let browser,page,serverLog="";
child.stdout.on("data",chunk=>{serverLog+=chunk;process.stdout.write(chunk);});
child.stderr.on("data",chunk=>{serverLog+=chunk;process.stderr.write(chunk);});
const closed=new Promise(resolve=>child.once("close",resolve));
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error("Review server startup timed out")),120_000);
  child.once("error",error=>{clearTimeout(timer);reject(error);});
  child.once("exit",code=>{clearTimeout(timer);reject(Error("Review server exited: "+code));});
  child.stdout.on("data",()=>{if(serverLog.includes("HQ Hero Curation: "+url)){clearTimeout(timer);resolve();}});
});
const assert=(x,m)=>{if(!x)throw Error(m)};
const report={scope:"Curation UI smoke, not visual acceptance",checks:[],errors:[]};
try{
  await ready;
  browser=await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader"]});
  page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
  page.on("pageerror",error=>report.errors.push(String(error)));
  await page.goto(url+"?capture=1",{waitUntil:"load",timeout:120_000});
  await page.waitForFunction(n=>document.querySelector("#status").textContent===n+" / 135 decisions recorded",initialCount,{timeout:120_000});
  assert(await page.locator("#list option").count()===135,"Missing source clips");
  report.checks.push("All 135 source clips loaded; both rigs initialized");
  for(const id of ["female-025","male-025"]){
    await page.locator("#search").fill(id);
    const matches=await page.locator("#list option").evaluateAll(options=>options.map(o=>o.value));
    assert(matches.length===1&&matches[0]===id,"Exact ID search failed: "+id+" => "+matches.join(", "));
  }
  await page.locator("#list").selectOption("male-025");
  // Playwright requires canonical numeric strings for range inputs.
  await page.locator("#scrub").fill("0.5");
  assert(Number(await page.locator("#scrub").inputValue())===.5,"Scrub failed");
  await page.locator("#speed").selectOption(".5");
  await page.locator("#play").click();
  await page.waitForFunction(()=>Number(document.querySelector("#scrub").value)>.51);
  await page.locator("#play").click();
  for(const name of ["side","back","front"])await page.locator('[data-camera="'+name+'"]').click();
  await page.locator("#skeleton").check();await page.locator("#root").check();
  await page.waitForTimeout(300);
  await page.screenshot({path:join(evidence,"review-overlays.png")});
  await page.locator("#skeleton").uncheck();await page.locator("#root").uncheck();
  report.checks.push("Search, selection, synchronized scrub/play, speed, camera presets and overlays");
  assert(await page.locator("#decision").inputValue()===projectDraft.records.find(x=>x.id==="male-025").decision,"Checked-in death disposition not loaded");
  await page.locator("#search").fill("female-005");
  await page.locator("#list").selectOption("female-005");
  await page.locator("#scrub").fill("0.15");
  for(const [kind,count] of [["sword-shield",2],["spear",1],["staff",1]]){
    await page.locator("#weapon").selectOption(kind);
    const snapshot=()=>page.evaluate(()=>window.hqReviewCapture.gripSnapshot());
    await page.waitForFunction(count=>window.hqReviewCapture.gripSnapshot().every(a=>a.parts.length===count&&a.parts.every(p=>p.enabled&&p.gripError!==null&&p.gripError<.0001&&p.position.every(Number.isFinite)&&p.rotation.every(Number.isFinite))),count);
    const first=await snapshot();
    await page.locator("#scrub").fill("0.75");
    await page.waitForFunction(first=>window.hqReviewCapture.gripSnapshot().every((a,i)=>a.parts.some((p,k)=>Math.hypot(...p.position.map((v,q)=>v-first[i].parts[k].position[q]))>.0001)&&a.parts.every(p=>p.enabled&&p.gripError!==null&&p.gripError<.0001)),first);
    await page.screenshot({path:join(evidence,"grip-"+kind+".png")});
    await page.locator("#scrub").fill("0.15");
  }
  const spearFit=[];
  for(const fraction of ["0.15","0.5","0.75"]){
    await page.locator("#scrub").fill(fraction);
    const pair={fraction:Number(fraction)};
    for(const kind of ["spear","spear-two-hand"]){
      await page.locator("#weapon").selectOption(kind);
      await page.waitForFunction(()=>window.hqReviewCapture.gripSnapshot().every(a=>a.parts.length===1&&a.parts[0].enabled&&a.parts[0].spearFit!==null&&a.parts[0].gripError!==null&&a.parts[0].gripError<.0001));
      pair[kind]=await page.evaluate(()=>window.hqReviewCapture.gripSnapshot());
    }
    assert(pair["spear-two-hand"].every(a=>a.parts[0].spearFit.leftAxisDistance<.0001),"Two-hand shaft alignment failed");
    spearFit.push(pair);
  }
  report.spearFit=spearFit;
  await page.screenshot({path:join(evidence,"grip-spear-two-hand.png")});
  await page.locator("#weapon").selectOption("none");
  assert((await page.evaluate(()=>window.hqReviewCapture.gripSnapshot())).every(a=>a.parts.length===0),"Grip proxy did not clear");
  report.checks.push("Provisional weapon sockets follow animated hands on both bodies");
  // Choose a real draft record independently of the grip probe so the smoke
  // remains valid as the shortlist is progressively accepted or rejected.
  const smokeRecord=projectDraft.records.find(x=>x.decision==="UNREVIEWED")??projectDraft.records[0];
  const smokeCount=initialCount+(smokeRecord.decision==="UNREVIEWED"?1:0);
  await page.locator("#search").fill(smokeRecord.id);
  await page.locator("#list").selectOption(smokeRecord.id);
  await page.locator("#female").selectOption("UNREVIEWED");
  await page.locator("#male").selectOption("UNREVIEWED");
  await page.locator("#decision").selectOption("ACCEPTED");
  await page.locator("#save").click();
  assert((await page.locator("#saved").textContent()).includes("Acceptance requires"),"Unvalidated acceptance allowed");
  await page.locator("#female").selectOption("REPAIR REQUIRED");
  await page.locator("#male").selectOption("REPAIR REQUIRED");
  await page.locator("#decision").selectOption("REPAIR REQUIRED");
  await page.locator("#note").fill("Smoke fixture only; not a curation verdict");
  await page.locator("#save").click();
  assert((await page.locator("#status").textContent()).startsWith(smokeCount+" / 135"),"Record not saved");
  const download=page.waitForEvent("download");await page.locator("#export").click();await (await download).saveAs(join(evidence,"smoke-draft.json"));
  await page.reload({waitUntil:"load"});await page.waitForFunction(n=>document.querySelector("#status").textContent===n+" / 135 decisions recorded",smokeCount,{timeout:120_000});
  await page.locator("#list").selectOption(smokeRecord.id);
  assert(await page.locator("#note").inputValue()==="Smoke fixture only; not a curation verdict","Saved record lost");
  report.checks.push("Validated draft decision, export and reload persistence");
  await page.locator("#search").fill("female-063");await page.locator("#list").selectOption("female-063");
  await page.locator("#scrub").fill("0.666");
  const baseline=await page.evaluate(()=>window.hqReviewCapture.repairSnapshot());
  assert(baseline.actors.every(a=>a.y===0),"Unexpected default repair");
  await page.locator("#roll-repair").check();
  const repaired=await page.evaluate(()=>window.hqReviewCapture.repairSnapshot());
  assert(repaired.actors.every((a,i)=>a.y>0&&a.x===baseline.actors[i].x&&a.z===baseline.actors[i].z),"Repair should only raise the presentation anchor");
  assert(Object.values(repaired.report.bodies).every(b=>b.validatedSamples===121&&b.correctedMinimum>b.originalMinimum&&b.maxLift<=.09),"Invalid numerical repair evidence");
  writeFileSync(join(evidence,"roll-repair.json"),JSON.stringify(repaired.report,null,2)+"\n");
  report.rollRepair=Object.fromEntries(Object.entries(repaired.report.bodies).map(([k,{profile,...v}])=>[k,v]));
  await page.screenshot({path:join(evidence,"roll-repair-preview.png")});
  await page.locator("#roll-repair").uncheck();
  assert((await page.evaluate(()=>window.hqReviewCapture.repairSnapshot())).actors.every(a=>a.y===0),"Repair did not reset");
  report.checks.push("Bounded roll height preview, independent interpolation evidence and reset");
  await page.locator("#search").fill("");

  const sheetIds=await page.locator("#list option").evaluateAll(options=>options.map(o=>o.value));
  assert(sheetIds.length===135,"Incomplete contact-sheet inventory");
  const captureIds=captureAll?sheetIds:["male-025"];
  for(const [index,id] of captureIds.entries()){
    const png=await page.evaluate(id=>window.hqReviewCapture.capture(id),id);
    assert(png.startsWith("data:image/png;base64,")&&png.length>10000,"Missing rendered contact sheet "+id);
    writeFileSync(join(evidence,"sheet-"+id+".png"),Buffer.from(png.split(",")[1],"base64"));
    if((index+1)%15===0)console.log("HQ contact sheets: "+(index+1)+"/"+captureIds.length);
  }
  report.capturedIds=captureIds;
  if(captureMotion){
    // Capture only the explicitly selected, unresolved project candidates.
    // The smoke fixture's local edits must not change this inventory.
    const weaponForAction={
      "combat.attack.melee.unresolved":"sword-shield",
      "combat.attack.sword_shield":"sword-shield",
      "combat.defend.parry":"sword-shield",
      "combat.defend.block":"sword-shield",
      "combat.attack.spear":"spear-two-hand",
      "combat.cast.offensive":"staff",
    };
    const specs=projectDraft.records
      .filter(x=>x.decision==="UNREVIEWED"&&x.action)
      .map(x=>[x.id,x.id,{weapon:weaponForAction[x.action]??"none"}]);
    report.motionRequested=specs.map(([id,,options])=>({id,...options}));
    console.log("HQ targeted motion candidates: "+specs.length);
    report.motion=[];
    for(const [id,label,options] of specs){
      const meta=await page.evaluate(({id,options})=>window.hqReviewCapture.prepareMotion(id,options),{id,options});
      const frames=Math.max(2,Math.ceil(meta.duration*24)+1),folder=join(evidence,"frames-"+label);
      mkdirSync(folder);
      try{
        for(let i=0;i<frames;i++){
          const png=await page.evaluate(f=>window.hqReviewCapture.motionFrame(f),i/(frames-1));
          assert(png.startsWith("data:image/png;base64,")&&png.length>10000,"Missing motion frame "+id);
          writeFileSync(join(folder,String(i).padStart(4,"0")+".png"),Buffer.from(png.split(",")[1],"base64"));
        }
        execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y","-framerate",String((frames-1)/meta.duration),"-i",join(folder,"%04d.png"),"-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",join(evidence,"motion-"+label+".mp4")],{timeout:120_000});
        report.motion.push({...meta,label,frames});
        console.log("HQ motion preview: "+label+" "+frames+" frames");
      }finally{rmSync(folder,{recursive:true,force:true});}
    }
    assert(report.motion.length===specs.length,"Incomplete targeted motion inventory");
    report.checks.push("Targeted motion frame sequences encoded: "+report.motion.length+" / "+specs.length);
  }
  report.checks.push("Deterministic front/side contact sheets; static samples only");
  await page.screenshot({path:join(evidence,"review-ui.png")});
  assert(report.errors.length===0,"Browser exceptions: "+report.errors.join("; "));
  report.status="passed";
}catch(error){report.status="failed";report.error=String(error?.stack??error);if(page)try{await page.screenshot({path:join(evidence,"failure.png"),timeout:5000});}catch{}throw error;}
finally{
  writeFileSync(join(evidence,"report.json"),JSON.stringify(report,null,2)+"\n");
  console.log("HQ curation smoke evidence: "+evidence);
  await browser?.close();
  child.kill("SIGTERM");await closed;
}
