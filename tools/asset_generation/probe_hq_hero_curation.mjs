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
  // Sample the retained actual thrust on both bodies at 61 phases.
  // Report fit quality rather than confusing geometric correction with art approval.
  const wristAudit=await page.evaluate(()=>{
    const samples=[];
    for(let i=0;i<=60;i++){
      const fraction=i/60;
      const original=window.hqReviewCapture.sampleWristFit(fraction,false);
      const corrected=window.hqReviewCapture.sampleWristFit(fraction,true);
      const restored=window.hqReviewCapture.sampleWristFit(fraction,false);
      samples.push({fraction,original,corrected,restored});
    }
    const a=window.hqReviewCapture.sampleWristFit(.37,true);
    window.hqReviewCapture.sampleWristFit(.91,true);
    const b=window.hqReviewCapture.sampleWristFit(.37,true);
    return {samples,repeated:[a,b]};
  });
  const difference=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
  const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
  const metrics={};
  for(const body of ["female","male"]){
    const fits=[];
    for(const sample of wristAudit.samples){
      const original=sample.original.find(a=>a.body===body),corrected=sample.corrected.find(a=>a.body===body),
        restored=sample.restored.find(a=>a.body===body),fit=corrected.fit;
      assert(fit&&original.fit===null&&restored.fit===null,"Missing/retained wrist fit");
      assert(fit.wrists.every(w=>w.spent<=Math.PI/3+1e-6&&w.angle<=Math.PI/3+1e-5&&w.drift<1e-5&&w.correction.every(Number.isFinite)),"Wrist repair exceeded correction or pivot budget");
      assert(original.rotations.every((q,i)=>difference(q,restored.rotations[i])<1e-6),"Original wrist rotation not restored");
      assert(fit.before.every((v,i)=>Math.abs(v-(i===0?original.parts[0].spearFit.rightPalmAxisAlignment:original.parts[0].spearFit.leftPalmAxisAlignment))<1e-5),"Fit baseline differs from authored pose");
      assert([...fit.before,...fit.after,fit.separationBefore,fit.separationAfter,...fit.shaftDirection].every(Number.isFinite),"Nonfinite wrist fit");
      assert(corrected.parts[0].spearFit.leftAxisDistance<1e-5,"Corrected proxy lost shaft alignment");
      fits.push({...fit,leftWithinShaft:corrected.parts[0].spearFit.leftWithinShaft});
    }
    const mean=(key)=>fits.reduce((sum,f)=>sum+(f[key][0]+f[key][1])/2,0)/fits.length;
    const spread=key=>Math.max(...fits.map(f=>f[key]))-Math.min(...fits.map(f=>f[key]));
    let maxCorrectionJump=0;
    for(let i=1;i<fits.length;i++)for(let side=0;side<2;side++)
      maxCorrectionJump=Math.max(maxCorrectionJump,2*Math.acos(Math.min(1,Math.abs(dot(fits[i-1].wrists[side].correction,fits[i].wrists[side].correction)))));
    const first=wristAudit.repeated[0].find(a=>a.body===body),second=wristAudit.repeated[1].find(a=>a.body===body);
    assert(first.rotations.every((q,i)=>difference(q,second.rotations[i])<1e-6),"Wrist repair depends on seek direction");
    metrics[body]={samples:fits.length,meanAlignmentBefore:mean("before"),meanAlignmentAfter:mean("after"),
      minimumAlignmentAfter:Math.min(...fits.flatMap(f=>f.after)),separationSpreadBefore:spread("separationBefore"),
      separationSpreadAfter:spread("separationAfter"),leftOutsideShaft:fits.filter(f=>!f.leftWithinShaft).length,
      maxCorrectionJumpDegrees:maxCorrectionJump*180/Math.PI,maxWristCorrectionDegrees:Math.max(...fits.flatMap(f=>f.wrists.map(w=>w.angle)))*180/Math.PI};
    assert(fits.some(f=>f.wrists.some(w=>w.angle>.001)),"No actual wrist repair applied");
  }
  report.spearWristRepair=metrics;
  writeFileSync(join(evidence,"spear-wrist-fit.json"),JSON.stringify({metrics,...wristAudit},null,2)+"\n");
  await page.screenshot({path:join(evidence,"grip-spear-wrist-fit.png")});
  report.checks.push("Bounded two-wrist fit, 122 body/phase samples, restored source poses and reverse seek");
  // Independent half-step samples of the continuous profile, including
  // interpolation between its 61 construction knots. Record residual
  // grip and spacing errors rather than treating smoothness as art approval.
  const continuousAudit=await page.evaluate(()=>{
    const samples=[];
    for(let i=0;i<=120;i++){
      const fraction=i/120;
      const corrected=window.hqReviewCapture.sampleWristFit(fraction,"continuous");
      const restored=window.hqReviewCapture.sampleWristFit(fraction,false);
      samples.push({fraction,corrected,restored});
    }
    const a=window.hqReviewCapture.sampleWristFit(.371,"continuous");
    window.hqReviewCapture.sampleWristFit(.913,"continuous");
    const b=window.hqReviewCapture.sampleWristFit(.371,"continuous");
    return {samples,repeated:[a,b]};
  });
  const continuousMetrics={};
  const angleDegrees=(a,b)=>2*Math.acos(Math.min(1,Math.abs(dot(a,b))))*180/Math.PI;
  for(const body of ["female","male"]){
    const fits=[],rotations=[];
    for(const sample of continuousAudit.samples){
      const corrected=sample.corrected.find(a=>a.body===body),restored=sample.restored.find(a=>a.body===body),fit=corrected.fit;
      assert(fit&&restored.fit===null,"Missing continuous fit or retained correction");
      assert(fit.wrists.every(w=>w.angle<=Math.PI/3+1e-5&&w.drift<1e-5&&w.correction.every(Number.isFinite)),"Continuous wrist exceeded budget or moved pivot");
      assert(fit.before.every((v,i)=>Math.abs(v-(i===0?restored.parts[0].spearFit.rightPalmAxisAlignment:restored.parts[0].spearFit.leftPalmAxisAlignment))<1e-5),"Continuous fit changed authored pose");
      assert([...fit.before,...fit.after,fit.separationBefore,fit.separationAfter,...fit.shaftDirection].every(Number.isFinite),"Nonfinite continuous fit");
      assert(corrected.parts[0].spearFit.leftAxisDistance<1e-5,"Continuous shaft alignment lost");
      fits.push({...fit,leftWithinShaft:corrected.parts[0].spearFit.leftWithinShaft});
      rotations.push(corrected.rotations);
    }
    const mean=key=>fits.reduce((sum,f)=>sum+(f[key][0]+f[key][1])/2,0)/fits.length;
    const spread=key=>Math.max(...fits.map(f=>f[key]))-Math.min(...fits.map(f=>f[key]));
    let maxCorrectionJump=0,maxWristPoseJump=0;
    for(let i=1;i<fits.length;i++)for(let side=0;side<2;side++){
      maxCorrectionJump=Math.max(maxCorrectionJump,angleDegrees(fits[i-1].wrists[side].correction,fits[i].wrists[side].correction));
      maxWristPoseJump=Math.max(maxWristPoseJump,angleDegrees(rotations[i-1][side],rotations[i][side]));
    }
    const first=continuousAudit.repeated[0].find(a=>a.body===body),second=continuousAudit.repeated[1].find(a=>a.body===body);
    assert(first.rotations.every((q,i)=>difference(q,second.rotations[i])<1e-6),"Continuous profile depends on seek direction");
    assert(maxCorrectionJump<=5.001,"Continuous correction exceeded half-step rate cap "+body+": "+maxCorrectionJump);
    assert(fits.some(f=>f.wrists.some(w=>w.angle>.001)),"Continuous profile applied no correction");
    continuousMetrics[body]={samples:fits.length,meanAlignmentBefore:mean("before"),meanAlignmentAfter:mean("after"),
      minimumAlignmentAfter:Math.min(...fits.flatMap(f=>f.after)),separationSpreadBefore:spread("separationBefore"),
      separationSpreadAfter:spread("separationAfter"),leftOutsideShaft:fits.filter(f=>!f.leftWithinShaft).length,
      maxCorrectionJumpDegrees:maxCorrectionJump,maxWristPoseJumpDegrees:maxWristPoseJump,
      maxWristCorrectionDegrees:Math.max(...fits.flatMap(f=>f.wrists.map(w=>w.angle)))*180/Math.PI};
  }
  report.spearContinuousRepair=continuousMetrics;
  writeFileSync(join(evidence,"spear-wrist-continuous.json"),JSON.stringify({metrics:continuousMetrics,...continuousAudit},null,2)+"\n");
  await page.screenshot({path:join(evidence,"grip-spear-wrist-continuous.png")});
  report.checks.push("Continuous correction: 242 half-step body samples, 5 degree cap and deterministic reverse seek");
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
    // The retained spear is REPAIR REQUIRED, not part of the unreviewed list.
    specs.push(["female-005","spear-original",{weapon:"spear-two-hand"}],
      ["female-005","spear-wrist-fit",{weapon:"spear-wrist-fit"}],
      ["female-005","spear-wrist-continuous",{weapon:"spear-wrist-continuous"}]);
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
