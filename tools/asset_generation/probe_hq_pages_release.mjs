/** Test the exact ordinary build destined for the one GitHub Pages site.
 * No preview flag, E2E mode, alternate save namespace or fixture build. */
import {preview} from "vite";
import {chromium} from "@playwright/test";
import {resolve,join} from "node:path";
import {mkdtempSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {verifyPagesDist} from "../maintenance/verify_pages_dist.mjs";

// Fast PR smoke exercises both real rigs; full shards retain every identity.
const args=process.argv.slice(2);
const scope=args.find(a=>a.startsWith("--scope="))?.split("=")[1]??"full";
const shardArg=args.find(a=>a.startsWith("--shard="));
const shard=shardArg===undefined?null:Number(shardArg.split("=")[1]);
const evidence=args.find(a=>a.startsWith("--evidence="))?.split("=")[1]??(scope==="fast"?"compact":"full");
if(args.some(a=>!/^--(?:scope|shard|evidence)=/.test(a))||
   new Set(args.map(a=>a.split("=")[0])).size!==args.length||
   !["fast","full","headwear"].includes(scope)||!["compact","full"].includes(evidence)||
   (shardArg!==undefined&&(!/^--shard=[0-5]$/.test(shardArg)||scope==="fast"||(scope==="headwear"&&shard>1))))
  throw Error("Usage: --scope=fast|full|headwear --shard=0..5 (full) or 0..1 (headwear) --evidence=compact|full");
const runLegacy=scope==="full"&&(shard===null||shard===0);
const started=Date.now();
console.log("HQ Pages probe",JSON.stringify({scope,shard,evidence,runLegacy}));
const root=resolve(import.meta.dirname,"../..");
const verified=verifyPagesDist(root);
const server=await preview({configFile:false,root,base:verified.base,
  build:{outDir:resolve(root,"dist")},
  preview:{host:"127.0.0.1",port:0,strictPort:true}});
let browser;
try{
  const address=server.httpServer.address();
  if(!address||typeof address==="string")throw Error("Missing Pages test server");
  browser=await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader"]});
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(30000);
  const errors=[];
  page.on("pageerror",error=>errors.push(String(error)));
  await page.goto("http://127.0.0.1:"+address.port+verified.base,{waitUntil:"load",timeout:120000});
  await page.locator("#new-game").click({timeout:60000});
  await page.waitForFunction(()=>document.body.dataset.hqShopPreview==="ready"&&
    window.__hqShopPreviewSnapshot?.().some(n=>n.visual?.visible&&!n.visual.legacyVisible),
    {},{timeout:90000});
  const result=await page.evaluate(()=>({
    visitors:window.__hqShopPreviewSnapshot(),
    noTestClock:typeof window.__shopTestAdvanceWorldTicks==="undefined",
    noTestDungeon:typeof window.__hqDungeonPreviewSnapshot==="undefined",
    title:document.title,
  }));
  if(!result.noTestClock||!result.noTestDungeon)throw Error("Test-only controls leaked into normal Pages");
  if(result.title!=="Dungeon Shop Master")throw Error("Unexpected production title");
  if(result.visitors.some(n=>n.visual?.visible&&n.visual.legacyVisible))
    throw Error("Duplicate HQ/legacy visitor");
  if(errors.length)throw Error(errors.join("; "));
  await page.goto("http://127.0.0.1:"+address.port+verified.base+"?appearance-lab",{waitUntil:"load",timeout:120000});
  const lab=page.locator("#hq-appearance-lab");
  await page.waitForFunction(()=>document.querySelector("#hq-appearance-lab")?.getAttribute("data-status")==="ready",{}, {timeout:90000});
  const expectedHumanPortraits=[26,27,29,31,33,37,41,42,43,45,49,50,52,54,55,57,58,59,62,65,67,68,70,71,73,74,76,77,80,81,82,86,87,88];
  const shownPortraits=await lab.locator("button[data-portrait]").evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute("data-portrait"))));
  if(JSON.stringify(shownPortraits)!==JSON.stringify(expectedHumanPortraits))throw Error("Unexpected active human portrait inventory "+JSON.stringify(shownPortraits));
  // Check real pixels, not merely the asynchronous actor-ready flag. A centered
  // head/body must cover part of the central viewport without any orbit input.
  const faceEvidence=mkdtempSync(join(tmpdir(),"dsm-hq-deployment-")),faceReports=[];
  const captureVisible=async(path=join(faceEvidence,"appearance-frame.png"))=>{
    const sample=async()=>{
      const png=await lab.locator("#appearance-3d").screenshot({path});
      return page.evaluate(async encoded=>{
      const image=new Image();image.src="data:image/png;base64,"+encoded;await image.decode();
      const c=document.createElement("canvas");c.width=160;c.height=100;
      const ctx=c.getContext("2d");ctx.drawImage(image,0,0,160,100);
      const data=ctx.getImageData(0,0,160,100).data,background=[data[0],data[1],data[2]];
      let central=0,all=0;
      for(let y=0;y<100;y++)for(let x=0;x<160;x++){
        const i=(y*160+x)*4;
        if(Math.abs(data[i]-background[0])+Math.abs(data[i+1]-background[1])+Math.abs(data[i+2]-background[2])<45)continue;
        all++;if(x>=40&&x<120&&y>=20&&y<80)central++;
      }
      return {central,all};
      },png.toString("base64"));
    };
    let coverage=await sample();
    // Rendering may settle after material compilation. No orbit or other user
    // interaction is allowed; the same strict visible-pixel threshold applies.
    const until=Date.now()+8000;
    while((coverage.central<150||coverage.central<coverage.all*.2)&&Date.now()<until){
      await page.waitForTimeout(200);coverage=await sample();
    }
    if(coverage.central<150||coverage.central<coverage.all*.2){
      const diagnostics=await lab.getAttribute("data-frame-report");
      writeFileSync(join(faceEvidence,"report.json"),JSON.stringify({failure:"Appearance subject absent or off-center",coverage,diagnostics,faces:faceReports},null,2));
      throw Error("Appearance subject absent or off-center: "+JSON.stringify({coverage,diagnostics}));
    }
    return coverage;
  };
  await captureVisible(join(faceEvidence,"initial-head.png"));
  if(scope==="headwear"){
    const rows=[[50,"male","hood"],[59,"male","hood"],[68,"female","wrap"],[71,"male","hood"],[76,"female","wrap"],[77,"male","hood"],[80,"male","hat"],[82,"female","wrap"],[86,"male","hood"],[88,"female","hood"]];
    const chosen=shard===null?rows:rows.slice(shard*5,shard*5+5);
    const reports=[];
    for(const [portrait,body,kind] of chosen){
      await lab.locator("[data-portrait='"+portrait+"']").click();
      await page.waitForFunction(({portrait,body})=>{const e=document.querySelector("#hq-appearance-lab");return e?.getAttribute("data-status")==="ready"&&e?.getAttribute("data-body")===body&&e?.getAttribute("data-portrait")===String(portrait);},{portrait,body},{timeout:90000});
      await lab.locator("#anatomical-preview").click();
      await page.waitForFunction(()=>["ready","failed"].includes(document.querySelector("#hq-appearance-lab")?.getAttribute("data-anatomical-state")),{},{timeout:90000});
      const raw=await lab.locator("#anatomical-report").textContent();
      if(await lab.getAttribute("data-anatomical-state")!=="ready")throw Error("Headwear anatomy failed "+portrait+": "+raw);
      const report=JSON.parse(raw),shape=report.groom?.headwearShape,hair=report.groom?.coveredHair;
      if(!hair||hair.retainedContactTriangles!==0||hair.retainedTriangles<=0||hair.retainedTriangles>=hair.inputTriangles||hair.removedZoneTriangles<=0||hair.retainedVertices!==report.groom.hairVertices)throw Error("Covered hair clearance failed "+portrait+" "+JSON.stringify(hair));
      if(report.portrait!==portrait||report.morphTargets!==37||!shape||shape.kind!==kind||shape.vertices!==report.groom.headwearVertices||shape.rimThickness<=0)throw Error("Headwear inventory failed "+raw);
      if(kind==="hood"){const s=shape.hoodSilhouette;if(s?.version!=="open-neck-v2"||s.lowerOpeningWidth<=s.eyeOpeningWidth||s.sideFall<1.6||s.hemClearance<.04||s.rimLength<3.2)throw Error("Hood silhouette gate failed "+JSON.stringify(s));}
      const snapshot=()=>JSON.parse(labSnapshot);
      let labSnapshot=await lab.getAttribute("data-anatomical-snapshot");
      const initial=snapshot();
      if(!initial.groomSkinBound||!initial.detailSkinBound||initial.groomModules<3)throw Error("Headwear binding failed "+portrait);
      const name="H"+String(portrait+1).padStart(3,"0"),views={};
      for(const view of ["front","side","back","oblique"]){
        await lab.locator("[data-view="+view+"]").click();
        views[view]=await captureVisible(join(faceEvidence,name+"-headwear-"+view+".png"));
      }
      const toggle=lab.locator("#anatomical-groom");
      await toggle.uncheck();labSnapshot=await lab.getAttribute("data-anatomical-snapshot");
      if(snapshot().groomModules!==0)throw Error("Headwear hide failed "+portrait);
      await toggle.check();labSnapshot=await lab.getAttribute("data-anatomical-snapshot");
      if(snapshot().groomModules!==initial.groomModules)throw Error("Headwear restoration failed "+portrait);
      reports.push({portrait,body,shape,hair,views,artApproved:false});
      writeFileSync(join(faceEvidence,"report.json"),JSON.stringify({scope,shard,reports},null,2));
      console.log("Headwear technical evidence",JSON.stringify({portrait,shape,hair,views}));
    }
    if(reports.length!==chosen.length||errors.length)throw Error("Incomplete headwear browser evidence "+errors.join("; "));
  }else{
  if(runLegacy){
  await lab.locator("[data-portrait='26']").click();
  await page.waitForFunction(()=>{const e=document.querySelector("#hq-appearance-lab");return e?.getAttribute("data-status")==="ready"&&e?.getAttribute("data-body")==="female"&&e?.getAttribute("data-portrait")==="26";},{},{timeout:90000});
  const shownFaceCandidates=await lab.locator("button[data-face-candidate='true']").evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute("data-portrait"))));
  if(JSON.stringify(shownFaceCandidates)!==JSON.stringify([26,29,33,37,43,45,54]))throw Error("Active human face candidate inventory incomplete "+JSON.stringify(shownFaceCandidates));
  const bakeFace=async(body,portrait)=>{
    const originalShape=await lab.getAttribute("data-identity-shape");
    if(!originalShape||await lab.getAttribute("data-identity-meshes")!=="0")throw Error("Unrestored identity before bake");
    await lab.locator("#face-bake").click();
    await page.waitForFunction(()=>["ready","failed"].includes(document.querySelector("#hq-appearance-lab")?.getAttribute("data-face-state")),{},{timeout:90000});
    const info=await lab.locator("#face-info").textContent();
    if(await lab.getAttribute("data-face-state")!=="ready")throw Error("Face preview failed: "+info);
    const report=JSON.parse(info.slice(info.indexOf("{")));
    if(report.changedPixels<=0||report.protectedPixels<=0||report.changedPixels>report.candidatePixels)throw Error("Invalid face report "+info);
    const coverage=await captureVisible(join(faceEvidence,body+"-face-"+portrait+".png"));
    if(!report.projection||!Array.isArray(report.featurePixels)||report.featurePixels.length!==3)throw Error("Missing projection evidence");
    const identity=report.identity,expectedBeard=portrait===29;
    if(!identity||identity.hairVertices<100||identity.shapeVertices<=0||
      !Number.isFinite(identity.shapeMaxDisplacement)||identity.shapeMaxDisplacement<=0||identity.shapeMaxDisplacement>.02||
      (expectedBeard?identity.beardVertices<100:identity.beardVertices!==0))throw Error("Invalid identity module report "+info);
    if(!report.sourceSkin||report.skinPixels<=0||report.skinBodyPixels<=0)throw Error("No coherent head/body skin coverage: "+info);
    if(await lab.getAttribute("data-identity-shape")===originalShape||
       await lab.getAttribute("data-identity-meshes")!==String(expectedBeard?2:1))throw Error("Identity geometry not active");
    const checkFit=async()=>{
      const fit=JSON.parse(await lab.getAttribute("data-identity-fit")??"[]");
      if(fit.length!==(expectedBeard?2:1)||fit.some(p=>!Number.isFinite(p.centerDistance)||!Number.isFinite(p.sizeRatio)||p.centerDistance>.75||p.sizeRatio<.12||p.sizeRatio>1.8))throw Error("Detached or invalid skinned identity geometry: "+JSON.stringify(fit));
      return fit;
    };
    const fit=await checkFit();
    faceReports.push({body,portrait,...report,coverage,fit});
    if([26,29,37,45].includes(portrait)){
      await lab.locator("[data-view=side]").click();await captureVisible(join(faceEvidence,body+"-identity-"+portrait+"-side.png"));
      await lab.locator("[data-view=back]").click();await captureVisible(join(faceEvidence,body+"-identity-"+portrait+"-back.png"));
      await lab.locator("[data-view=front]").click();
      await lab.locator("#appearance-action").selectOption("hero.walk");await checkFit();
      await lab.locator("#appearance-action").selectOption("hero.idle");await checkFit();
    }
    await lab.locator("#face-original").click();
    if(await lab.getAttribute("data-face-state")!=="original"||await lab.getAttribute("data-identity-shape")!==originalShape||
      await lab.getAttribute("data-identity-meshes")!=="0")throw Error("Original appearance restoration failed");
  };
  // Review every candidate using the currently canonical Lab body assignment.
  // Portrait 33 is deliberately exercised on the default female rig: do not
  // change saved portrait/name identity to hide a projection defect.
  for(const [portrait,body] of [[26,"female"],[33,"female"],[37,"female"],[45,"female"],[54,"female"],[29,"male"],[43,"male"]]){
    await lab.locator("[data-portrait='"+portrait+"']").click();
    await page.waitForFunction(({portrait,body})=>{const e=document.querySelector("#hq-appearance-lab");return e?.getAttribute("data-status")==="ready"&&e?.getAttribute("data-body")===body&&e?.getAttribute("data-portrait")===String(portrait);},{portrait,body},{timeout:90000});
    await bakeFace(body,portrait);
    if(portrait===26){
      await lab.locator("[data-view=body]").click();await captureVisible();
      await lab.locator("[data-view=head]").click();await captureVisible();
    }
    if(portrait===29){
      await lab.locator("[data-view=side]").click();await captureVisible();
      await lab.locator("[data-view=front]").click();await captureVisible();
    }
  }
  // A local transparent map exercises the neutral-art path without shipping
  // fabricated authored assets or bypassing the default face coverage checks.
  const neutralPng=await page.evaluate(()=>{
    const c=document.createElement("canvas");c.width=32;c.height=32;
    const ctx=c.getContext("2d");ctx.fillStyle="rgba(170,110,80,0.12)";ctx.fillRect(8,8,16,16);
    return c.toDataURL("image/png").split(",")[1];
  });
  await lab.locator("#identity-map").setInputFiles({name:"neutral-review.png",mimeType:"image/png",buffer:Buffer.from(neutralPng,"base64")});
  await page.waitForFunction(()=>document.querySelector("#identity-map-status")?.textContent?.startsWith("Neutral art ready"),{},{timeout:20000});
  await lab.locator("#face-bake").click();
  await page.waitForFunction(()=>["ready","failed"].includes(document.querySelector("#hq-appearance-lab")?.getAttribute("data-face-state")),{},{timeout:90000});
  const imported=await lab.locator("#face-info").textContent();
  if(await lab.getAttribute("data-face-state")!=="ready"||!JSON.parse(imported.slice(imported.indexOf("{"))).neutralMapUsed)throw Error("Neutral face art preview failed: "+imported);
  await lab.locator("#face-original").click();
  }
  // Anatomical pilots replace, rather than paint, the old head. Exercise
  // both actual rigs, shared skin, true eye meshes, expression deformation
  // and reversible replacement independently of the old eight-candidate gate.
  const anatomicalReports=[];
  const batchProfiles={27:{style:"warrior-braids",rest:[.12,.025],hoops:true},33:{style:"short-swept",rest:[.18,.018],hoops:true},43:{style:"youthful-dark-curls",rest:[.04,.032]},49:{style:"tied-dark-tendrils",rest:[.17,-.008]},52:{style:"bald-full-beard",rest:[.22,.006],beard:true},57:{style:"rugged-tied-back",rest:[.17,-.012],beard:true},31:{"style":"silver-veteran","rest":[0.19,0.035],"hoops":false,"beard":false,"braids":0,"cover":null},42:{"style":"copper-crown-braids","rest":[0.09,0.043],"hoops":true,"beard":false,"braids":2,"cover":null},45:{"style":"gray-coil-updo","rest":[0.22,0],"hoops":true,"beard":false,"braids":0,"cover":null},50:{"style":"ivory-hood-veteran","rest":[0.18,0.04],"hoops":false,"beard":true,"braids":0,"cover":"hood"},54:{"style":"copper-side-braid","rest":[0.12,0.038],"hoops":true,"beard":false,"braids":1,"cover":null},55:{"style":"gray-curtain","rest":[0.26,-0.052],"hoops":false,"beard":true,"braids":0,"cover":null},58:{"style":"golden-flow","rest":[0.11,0.065],"hoops":false,"beard":false,"braids":0,"cover":null},59:{"style":"brown-hood-elder","rest":[0.27,-0.052],"hoops":false,"beard":true,"braids":0,"cover":"hood"},62:{"style":"long-gold-banded-locks","rest":[0.14,0.055],"hoops":true,"beard":false,"braids":2,"cover":null},65:{"style":"rough-dark-wisps","rest":[0.2,-0.009],"hoops":false,"beard":false,"braids":0,"cover":null},67:{"style":"golden-youth-curls","rest":[0.06,0.04],"hoops":false,"beard":false,"braids":0,"cover":null},68:{"style":"brown-scarf-braids","rest":[0.23,-0.01],"hoops":false,"beard":false,"braids":2,"cover":"wrap"},70:{"style":"patterned-dark-side-locks","rest":[0.18,0.034],"hoops":true,"beard":false,"braids":0,"cover":null},71:{"style":"green-hood-veteran","rest":[0.25,-0.043],"hoops":false,"beard":true,"braids":0,"cover":"hood"},73:{"style":"dark-moustache-sweep","rest":[0.17,0.032],"hoops":false,"beard":true,"braids":0,"cover":null},74:{"style":"spring-copper-curls","rest":[0.05,0.043],"hoops":false,"beard":false,"braids":0,"cover":null},76:{"style":"purple-gold-wrap","rest":[0.16,0.014],"hoops":true,"beard":false,"braids":0,"cover":"wrap"},77:{"style":"blue-hood-white-beard","rest":[0.16,0.045],"hoops":false,"beard":true,"braids":0,"cover":"hood"},80:{"style":"weathered-wide-hat","rest":[0.29,-0.019],"hoops":false,"beard":false,"braids":0,"cover":"hat"},81:{"style":"rugged-heavy-beard","rest":[0.19,-0.005],"hoops":false,"beard":true,"braids":0,"cover":null},82:{"style":"red-scarf-curls","rest":[0.07,0.041],"hoops":false,"beard":false,"braids":0,"cover":"wrap"},86:{"style":"young-fringe-hood","rest":[0.23,-0.045],"hoops":false,"beard":false,"braids":0,"cover":"hood"},87:{"style":"swept-dark-marked-locks","rest":[0.19,0.055],"hoops":true,"beard":false,"braids":0,"cover":null},88:{"style":"green-hood-white-waves","rest":[0.11,0.02],"hoops":false,"beard":false,"braids":0,"cover":"hood"}};
  const roster=[[26,"female"],[29,"male"],[37,"female"],[41,"male"],[27,"female"],[33,"female"],[43,"male"],[49,"female"],[52,"male"],[57,"male"],[31,"female"],[42,"female"],[45,"female"],[50,"male"],[54,"female"],[55,"male"],[58,"female"],[59,"male"],[62,"female"],[65,"female"],[67,"male"],[68,"female"],[70,"female"],[71,"male"],[73,"male"],[74,"female"],[76,"female"],[77,"male"],[80,"male"],[81,"male"],[82,"female"],[86,"male"],[87,"female"],[88,"female"]];
  if(roster.length!==34||new Set(roster.map(([id])=>id)).size!==34||
      JSON.stringify(roster.map(([id])=>id).sort((a,b)=>a-b))!==JSON.stringify(expectedHumanPortraits))
    throw Error("Invalid full anatomical roster");
  const selected=scope==="fast"?roster.filter(([id])=>id===37||id===41):
    shard===null?roster:roster.slice(shard*6,(shard+1)*6);
  if(!selected.length||scope==="fast"&&selected.length!==2)throw Error("Invalid selected roster");
  // Compact mode retains actual rendered neutral/side/expression pixel gates.
  // Full evidence preserves every historical camera/state capture.
  const captureDiagnostic=async(path)=>{
    if(evidence==="full"||/-(anatomical-neutral|anatomical-side|anatomical-expression|headwear-front|headwear-side|headwear-back|headwear-oblique)\.png$/.test(path))
      await captureVisible(path);
  };
  for(const [portrait,body] of selected){
    const heroStarted=Date.now();
    console.log("HQ identity start",JSON.stringify({portrait,body,scope,shard}));
    const batch=batchProfiles[portrait],hasBeard=batch?!!batch.beard:body==="male";
    const evidenceName=batch?"H"+String(portrait+1).padStart(3,"0"):portrait===41?"male-contrast":portrait===37?"female-contrast":body;
    await lab.locator("[data-portrait='"+portrait+"']").click();
    await page.waitForFunction(({portrait,body})=>{const e=document.querySelector("#hq-appearance-lab");return e?.getAttribute("data-status")==="ready"&&e?.getAttribute("data-body")===body&&e?.getAttribute("data-portrait")===String(portrait);},{portrait,body},{timeout:90000});
    const original=Number(await lab.getAttribute("data-source-triangles"));
    await lab.locator("#anatomical-preview").click();
    await page.waitForFunction(()=>["ready","failed"].includes(document.querySelector("#hq-appearance-lab")?.getAttribute("data-anatomical-state")),{},{timeout:90000});
    const raw=await lab.locator("#anatomical-report").textContent();
    if(await lab.getAttribute("data-anatomical-state")!=="ready")throw Error("Anatomical pilot failed: "+raw);
    const report=JSON.parse(raw);
    const identity=report.identity,complexion=report.complexion;
    if(report.expressions?.length!==7||report.expressions.some(e=>e.minAreaRatio<.35||e.minNormalDot<.45||e.browOffset<.00006||!Number.isFinite(e.maxDisplacement)||!(e.blinkStrength>0)||e.blinkArea<.35||e.blinkNormal<.45))throw Error("Unsafe or missing facial expressions "+JSON.stringify(report.expressions));
    if(report.bilateralActions?.length!==20||report.bilateralActions.some(e=>e.minAreaRatio<.35||e.minNormalDot<.45||e.maxDisplacement<.00002))throw Error("Unsafe or missing independent actions "+JSON.stringify(report.bilateralActions));
    if(!identity||!complexion||complexion.detailSize!==64||complexion.pigmentRange<.025||complexion.seamColorGap>1e-7||complexion.seamUvGap>1e-7||
      (portrait===41?identity.basePortrait!==29||identity.strength<=0||identity.maxDisplacement<.0055||identity.minAreaRatio<.35||identity.minNormalDot<.45||!identity.regions||identity.regions.mouthSetback<.005||identity.regions.lipCompression<.00035||identity.regions.jawInset<.0015||identity.regions.noseInset<.0006||identity.regions.collarDisplacement>1e-10||identity.regions.mouthSamples<100||identity.regions.lipSamples<100||identity.regions.jawSamples<20||identity.regions.noseSamples<50:portrait===37?identity.basePortrait!==26||identity.strength<=0||identity.maxDisplacement<.0025||identity.minAreaRatio<.35||identity.minNormalDot<.45:batch?identity.basePortrait!==(body==="female"?26:29)||identity.strength<=0||identity.maxDisplacement<.0004||identity.minAreaRatio<.35||identity.minNormalDot<.45:identity.strength!==0||identity.maxDisplacement!==0))throw Error("Invalid independent geometry or shared complexion "+raw);
    const fc=identity.femaleContrast;
    if(!fc||(portrait===37?fc.strength<=0||fc.cheekSamples<10||fc.lipSamples<20||fc.jawSamples<10||
      fc.cheekProjection>-.0008||fc.lipProjection>-.0015||fc.chinProjection<.0005||fc.chinSamples<10||fc.jawExpansion>-.0008||fc.protectedDisplacement>1e-10:
      fc.strength!==0))throw Error("H038 female identity gate failed "+raw);
    const nr=identity.nasalRecovery;
    if(!nr||(portrait===41?nr.strength<=0||nr.wingSamples<70||nr.wingInset<.0007||
      nr.minAreaRatio<.35||nr.minNormalDot<.45||nr.protectedDisplacement>1e-10||nr.verticalDisplacement>1e-10||
      nr.profile.peakY<8.15||nr.profile.peakY>8.30||!nr.profile.descending||nr.profile.tipToDorsum<.002||
      nr.profile.dorsumToRoot<.002||nr.profile.samples.some(p=>p.count<5):
      nr.strength!==0||nr.wingInset!==0))throw Error("H042 nasal silhouette recovery failed "+raw);
    const snapshot=async()=>JSON.parse(await lab.getAttribute("data-anatomical-snapshot"));
    const check=async()=>{
      const s=await snapshot();
      if(!s||s.modules!==6+s.groomModules+s.detailModules||!s.detailSkinBound||!s.groomSkinBound||s.browMorphTargets!==37||!s.skinShared||!Number.isFinite(s.headDistance)||s.headDistance>.65||
        s.eyeDistances.length!==2||s.eyeDistances.some(n=>!Number.isFinite(n)||n>.65)||
        s.bodyTriangles!==original-report.removedTriangles||!Number.isFinite(s.posedSeamGap)||s.posedSeamGap>.00002)throw Error("Invalid anatomical attachment or animated seam "+JSON.stringify(s));
      if(s.clearance?.lids?.length!==2||s.clearance.lids.some(e=>e.samples!==11||!Number.isFinite(e.minRadius))||s.clearance.lipGaps?.some(n=>!Number.isFinite(n)))throw Error("Missing eyelid/lip clearance diagnostics "+JSON.stringify(s.clearance));
      return s;
    };
    if(report.headVertices<3000||report.headTriangles<6000||report.eyeMeshes!==2||report.morphTargets!==37||
      report.originalTriangles!==original||report.removedTriangles<=0||report.seamVertices<8||report.bridgeTriangles<=report.seamVertices||
      report.oralMeshes!==3||report.jawTravel<=.001||report.outwardScalpNormal<.35||
      report.oralMaskVertices!==(body==="female"?49:81)||report.frame.collarAnchorError>1e-7||
      !Number.isFinite(report.maxBridgeEdge)||report.maxBridgeEdge>.055||
      ![...report.bindHead,...report.bindNeck].every(Number.isFinite))throw Error("Invalid anatomical inventory or outward normals "+raw);
    const fairing=report.fairing;
    if(!fairing||fairing.validDirections<24||
      ![fairing.maxDisplacement,fairing.minAreaRatio,fairing.minNormalDot,fairing.profileBefore,fairing.profileAfter].every(Number.isFinite)||
      fairing.maxDisplacement>.0121||fairing.minAreaRatio<.15||fairing.minNormalDot<.15||
      !(fairing.strength>0&&fairing.bodyVertices>0&&fairing.headVertices>0&&fairing.maxDisplacement>1e-5)||
      !(fairing.profileAfter<fairing.profileBefore-1e-8))
      throw Error("Invalid bilateral neck profile refinement "+JSON.stringify(fairing));
    const finishing=report.finishing;
    if(!finishing||![finishing.profileBefore,finishing.profileAfter,finishing.outerBefore,finishing.outerAfter,finishing.upperRearBefore,finishing.upperRearAfter,finishing.lowerSideBefore,finishing.lowerSideAfter,finishing.maxDisplacement,finishing.minAreaRatio,finishing.minNormalDot].every(Number.isFinite)||
      finishing.profileAfter>finishing.profileBefore+1e-8||finishing.outerAfter>=finishing.outerBefore-1e-8||
      finishing.maxDisplacement>.0041||finishing.minAreaRatio<.15||finishing.minNormalDot<.15||
      !(finishing.strength>0&&finishing.maxDisplacement>1e-5&&finishing.headVertices>0&&finishing.bodyVertices>0))
      throw Error("No safe additional Pass 4 neck improvement "+JSON.stringify(finishing));
    const contour=report.contour;
    if(!contour||![contour.before.front,contour.before.rear,contour.before.side,contour.before.frontSpike,contour.before.frontRidge,contour.after.front,contour.after.rear,contour.after.side,contour.after.frontSpike,contour.after.frontRidge,contour.maxDisplacement,contour.minAreaRatio,contour.minNormalDot].every(Number.isFinite)||
      contour.before.frontSamples<12||contour.before.rearSamples<12||contour.before.sideSamples<12||contour.before.frontProfileSamples<20||contour.before.frontProfileSamples!==contour.after.frontProfileSamples||
      contour.before.frontSamples!==contour.after.frontSamples||contour.before.rearSamples!==contour.after.rearSamples||contour.before.sideSamples!==contour.after.sideSamples||
      contour.after.front>=contour.before.front-.0004||contour.after.rear>=contour.before.rear-.0004||
      (body==="male"&&contour.after.side>=contour.before.side-.0003)||
      contour.after.frontSpike>contour.before.frontSpike+.0001||contour.after.frontRidge>=contour.before.frontRidge-1e-7||
      contour.stages.some(s=>!(s.strength>0))||
      contour.maxDisplacement>.0061||contour.minAreaRatio<.15||contour.minNormalDot<.15||
      !(contour.strength>0&&contour.headVertices>0&&contour.bodyVertices>0))
      throw Error("No safe directional neck contour polish "+JSON.stringify(contour));
    const sagittal=report.sagittal;
    if(!sagittal||![sagittal.before.depth,sagittal.after.depth,sagittal.before.rearBend,sagittal.after.rearBend,sagittal.before.rearNotch,sagittal.after.rearNotch,sagittal.maxDisplacement,sagittal.maxFrontShift,sagittal.maxLateralShift,sagittal.minAreaRatio,sagittal.minNormalDot].every(Number.isFinite)||
      sagittal.before.depthSamples<15||sagittal.before.bendSamples<20||
      sagittal.before.depthSamples!==sagittal.after.depthSamples||sagittal.before.bendSamples!==sagittal.after.bendSamples||
      sagittal.after.rearBend>=sagittal.before.rearBend-1e-7||sagittal.after.rearNotch>sagittal.before.rearNotch+1e-7||
      (body==="female"?sagittal.after.depth<=sagittal.before.depth+.00015:Math.abs(sagittal.after.depth-sagittal.before.depth)>.002)||
      sagittal.maxFrontShift>.00015||sagittal.maxLateralShift>1e-9||sagittal.maxDisplacement>.0041||
      sagittal.minAreaRatio<.15||sagittal.minNormalDot<.15||!(sagittal.strength>0&&sagittal.headVertices>0&&sagittal.maxDisplacement>1e-5))
      throw Error("No safe sagittal neck finishing improvement "+JSON.stringify(sagittal));
    const shading=report.neckShading;
    if(body==="female"?(!shading||shading.bodyVertices<=0||shading.headVertices<=0||!Number.isFinite(shading.maxNormalChange)||shading.maxNormalChange<=1e-5||shading.maxSeamGap>1e-7):shading!==null)throw Error("Invalid female-only collar shading "+JSON.stringify(shading));
    const groom=report.groom;
    if(portrait===37&&(!groom||groom.hairLocks<70||groom.browStrands<85||groom.lashStrands!==60||
      groom.portraitGroom.hairHighestY<=8.2||groom.portraitGroom.faceIntrusions!==0||
      groom.portraitGroom.coilHeavySide<60||groom.portraitGroom.coilCroppedSide>20||
      groom.portraitGroom.coilHeavySide<4*groom.portraitGroom.coilCroppedSide||groom.portraitGroom.clippedFollicles<200||groom.portraitGroom.browSlitSkipped<9||
      groom.portraitGroom.earringCount!==2||groom.portraitGroom.earringVertices!==522||groom.portraitGroom.earringAnchorGap>=.025))
      throw Error("H038 dark coil groom gate failed "+JSON.stringify(groom));
    if(portrait===41){
      const pg=groom?.portraitGroom;
      if(!pg||pg.longLocks<40||pg.faceIntrusions!==0||pg.hairLowestY>=7.05||pg.hairHighestY<=9.7||
        groom.hairLocks<55||groom.browStrands<115||groom.beardRegions.chin<240||groom.beardRegions.cheek>260||
        groom.beardRegions.mustache<150||pg.mustacheMeanLength<.045||pg.mustacheColor[0]<170||pg.beardMeanLength<.038||pg.beardMaxLength>=.09)
        throw Error("H042 portrait-specific groom geometry failed "+JSON.stringify(groom));
    }
    if(!groom||groom.style!==(batch?batch.style:portrait===26?"auburn-side-wave":portrait===37?"asymmetric-dark-sidecut":portrait===41?"long-golden-waves":"short-dark-curls")||
      (portrait===52?(groom.hairLocks!==0||groom.hairVertices!==0):batch?.cover?(!groom.coveredHair||groom.coveredHair.retainedContactTriangles!==0||groom.coveredHair.retainedTriangles<=0||groom.coveredHair.removedZoneTriangles<=0||groom.coveredHair.retainedVertices!==groom.hairVertices):(groom.hairLocks<(portrait===37?70:portrait===29?100:40)||groom.hairVertices<2000))||groom.hairVertices>22000||
      groom.hairTriangles>40000||groom.scalpHits<groom.scalpSamples*.8||
      groom.browStrands<60||groom.browAnchors!==groom.browVertices||groom.browVertices>1500)
      throw Error("Invalid anatomical groom inventory "+JSON.stringify(groom));
    if(batch&&(groom.portraitGroom.earringCount!==(batch.hoops?2:0)||(groom.braidCount!==(portrait===27?2:batch.braids??0)||groom.braidBandCount!==2*(portrait===27?2:batch.braids??0)||groom.headwear!==(batch.cover??null)||(groom.headwearVertices>0)!==!!batch.cover)||groom.tiedBundle!==[49,57].includes(portrait)))throw Error("Batch-specific groom signature missing "+JSON.stringify(groom));
    if(groom.lashStrands<44||groom.lashVertices>1200||groom.lashBlinkTravel<=.001||
      (!hasBeard?groom.beardStrands!==0:groom.beardStrands<200||groom.beardVertices>=16256||groom.beardJawTravel<=.0005||Object.values(groom.beardRegions).some(n=>n<=5)||groom.beardProtectedVertices!==0||groom.beardMaxDiameter>.0053||groom.beardShadowVertices<25||groom.beardMaxShadow>.26))
      throw Error("Invalid facial detail inventory "+JSON.stringify(groom));
    const details=lab.locator("#anatomical-details"),expectedDetails=hasBeard?2:1;
    const initialDetails=await check();
    if(initialDetails.detailModules!==expectedDetails||(hasBeard&&initialDetails.beardShadowDelta<.02))throw Error("Facial detail meshes or stubble pigment missing");
    await details.uncheck();const bareDetails=await check();
    if(bareDetails.detailModules!==0||bareDetails.beardShadowDelta>1e-6)throw Error("Facial detail toggle failed to restore base skin");
    await captureDiagnostic(join(faceEvidence,evidenceName+"-without-facial-details.png"));
    const groomToggle=lab.locator("#anatomical-groom"),expectedGroom=(portrait===52?1:portrait===37||batch?.hoops||batch?.braids||portrait===27?3:2)+(batch?.cover?1:0);
    if(batch?.cover&&(!groom.headwearShape||groom.headwearShape.kind!==batch.cover||groom.headwearShape.vertices!==groom.headwearVertices||groom.headwearShape.rimThickness<=0))throw Error("Headwear geometry report missing "+portrait);
    if(batch?.cover==="hood"&&groom.headwearShape?.hoodSilhouette?.version!=="open-neck-v2")throw Error("Open-neck hood missing "+portrait);
    if((await check()).groomModules!==expectedGroom)throw Error("Groom modules missing");
    await groomToggle.uncheck();if((await check()).groomModules!==0)throw Error("Groom toggle did not hide both modules");
    await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-bare-comparison.png"));
    await groomToggle.check();if((await check()).groomModules!==expectedGroom)throw Error("Groom toggle failed restoration");
    await details.check();const restoredDetails=await check();
    if(restoredDetails.detailModules!==expectedDetails||Math.abs(restoredDetails.beardShadowDelta-initialDetails.beardShadowDelta)>1e-6)throw Error("Facial details restoration failed");
    await lab.locator("#appearance-action").selectOption("hero.idle");
    await lab.locator("#anatomical-gaze").selectOption("auto");
    await lab.locator("#anatomical-auto-blink").check();
    const rest=batch?.rest??(portrait===41?[.24,-.055]:portrait===37?[.28,-.018]:[0,0]);
    await page.waitForFunction(rest=>{const raw=document.querySelector("#hq-appearance-lab")?.getAttribute("data-anatomical-snapshot");if(!raw)return false;const s=JSON.parse(raw);return s.restingBlinkFloor===rest[0]&&s.restingGazeYOffset===rest[1];},rest);
    const resting=await check();
    if(resting.restingBlinkFloor!==rest[0]||resting.restingGazeYOffset!==rest[1]||resting.influences[0]<rest[0])throw Error("Invalid portrait resting expression "+JSON.stringify(resting));
    await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-resting.png"));
    await lab.locator("#anatomical-auto-blink").uncheck();
    await page.waitForFunction(()=>{const raw=document.querySelector("#hq-appearance-lab")?.getAttribute("data-anatomical-snapshot");if(!raw)return false;const s=JSON.parse(raw);return s.restingBlinkFloor===0&&s.restingGazeYOffset===0;});
    const neutral=await check();
    if(neutral.restingBlinkFloor!==0||neutral.restingGazeYOffset!==0)throw Error("Resting expression did not release for manual controls");
    await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-neutral.png"));
    const setRange=async(id,value)=>lab.locator("#"+id).evaluate((el,n)=>{el.value=String(n);el.dispatchEvent(new Event("input",{bubbles:true}));},value);
    await setRange("anatomical-blink",1);
    const closedEyes=await check();
    if(closedEyes.influences[0]<.95||closedEyes.morphDisplacement<.0005||closedEyes.lashMorphDisplacement<.001)throw Error("Blink did not deform actual head: "+JSON.stringify(closedEyes));
    await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-blink.png"));
    await setRange("anatomical-blink",0);await setRange("anatomical-smile",.65);await setRange("anatomical-open",.4);
    const expression=await check();
    if(expression.influences[1]<.6||expression.influences[2]<.35||expression.morphDisplacement<.0005||expression.jawDisplacement<.0005||(hasBeard&&expression.beardMorphDisplacement<.0002))throw Error("Mouth expression did not deform actual head and lower teeth: "+JSON.stringify(expression));
    await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-expression.png"));
    await setRange("anatomical-open",1);await check();await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-open-full.png"));
    await setRange("anatomical-open",0);await setRange("anatomical-smile",0);
    const emotionSelect=lab.locator("#anatomical-emotion"),emotionEvidence=[];
    await lab.locator("#anatomical-gaze").selectOption("center");
    for(const name of ["happy","sad","angry","surprised","fear","pain","disgust"]){
      await emotionSelect.selectOption(name);
      await page.waitForFunction(n=>{const raw=document.querySelector("#hq-appearance-lab")?.getAttribute("data-anatomical-snapshot");if(!raw)return false;const s=JSON.parse(raw);return s.emotion.name===n&&s.emotion.weight>.99&&s.emotionInfluence>.99;},name,{timeout:15000});
      const s=await check();
      if(s.morphDisplacement<.00015||s.browMorphDisplacement<.000035||s.influences.slice(3).filter(v=>v>1e-6).length!==1)throw Error("Emotion did not move actual face/brows "+name+" "+JSON.stringify(s));
      if((name==="surprised"||name==="fear")&&s.jawDisplacement<.0005)throw Error("Emotion jaw not synchronized "+name);
      emotionEvidence.push({name,snapshot:s});
      await captureDiagnostic(join(faceEvidence,evidenceName+"-emotion-"+name+".png"));
      if(name==="angry"||name==="surprised"){
        await setRange("anatomical-blink",1);
        const during=await check();
        if(during.influences[0]<.99||during.emotionInfluence<.99||during.influences.slice(10,17).filter(v=>v>.99).length!==1)throw Error("Blink erased the active emotion "+JSON.stringify(during));
        if(name==="surprised"&&Math.abs(during.jawDisplacement-s.jawDisplacement)>.00002)throw Error("Blink changed the expressive jaw "+JSON.stringify(during));
        emotionEvidence.push({name:name+"-blink",snapshot:during});
        await captureDiagnostic(join(faceEvidence,evidenceName+"-emotion-"+name+"-blink.png"));
        await setRange("anatomical-blink",0);
      }
    }
    await setRange("anatomical-emotion-intensity",.5);
    await page.waitForFunction(()=>{const s=JSON.parse(document.querySelector("#hq-appearance-lab")?.getAttribute("data-anatomical-snapshot")||"null");return s&&Math.abs(s.emotion.weight-.5)<.001;},{},{timeout:15000});
    await lab.locator("#anatomical-emotion-reset").click();
    await page.waitForFunction(()=>{const s=JSON.parse(document.querySelector("#hq-appearance-lab")?.getAttribute("data-anatomical-snapshot")||"null");return s&&s.emotion.name==="neutral"&&s.emotion.weight===0&&s.influences.every(v=>v===0);},{},{timeout:15000});
    const reset=await check();if(reset.morphDisplacement>1e-6)throw Error("Neutral expression did not restore original anatomy "+JSON.stringify(reset));
    await setRange("anatomical-custom-0",1);
    const independentLeft=await check();
    if(independentLeft.customMix.weights[0]<=0||independentLeft.customMix.weights[1]!==0||independentLeft.browMorphDisplacement<.000015)throw Error("Independent left brow failed "+JSON.stringify(independentLeft));
    await setRange("anatomical-custom-0",0);await setRange("anatomical-custom-1",1);
    const independentRight=await check();
    if(independentRight.customMix.weights[1]<=0||independentRight.customMix.weights[0]!==0||independentRight.browMorphDisplacement<.000015)throw Error("Independent right brow failed "+JSON.stringify(independentRight));
    await setRange("anatomical-custom-0",.7);
    const independentCombined=await check();
    if(independentCombined.customMix.weights.filter(v=>v>0).length!==2)throw Error("Bilateral combination failed "+JSON.stringify(independentCombined));
    await captureDiagnostic(join(faceEvidence,evidenceName+"-bilateral-brows.png"));
    await lab.locator("#anatomical-emotion-reset").click();if((await check()).morphDisplacement>1e-6)throw Error("Custom reset did not restore neutral");
    await lab.locator("[data-view=side]").click();await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-side.png"));
    await lab.locator("[data-view=back]").click();await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-back.png"));
    await lab.locator("[data-view=oblique]").click();await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-oblique.png"));
    if(batch?.cover){
      for(const view of ["front","side","back","oblique"]){
        await lab.locator("[data-view="+view+"]").click();await captureDiagnostic(join(faceEvidence,evidenceName+"-headwear-"+view+".png"));
      }
    }
    await lab.locator("[data-view=top]").click();await captureDiagnostic(join(faceEvidence,evidenceName+"-anatomical-top.png"));
    await lab.locator("[data-view=front]").click();
    const gaze=lab.locator("#anatomical-gaze");
    await gaze.selectOption("left");const left=await check();await captureDiagnostic(join(faceEvidence,evidenceName+"-gaze-left.png"));
    await gaze.selectOption("right");const right=await check();await captureDiagnostic(join(faceEvidence,evidenceName+"-gaze-right.png"));
    await gaze.selectOption("up");const up=await check();
    await gaze.selectOption("down");const down=await check();
    for(let i=0;i<2;i++){
      if(right.pupils[i][0]-left.pupils[i][0]<.001||up.pupils[i][1]-down.pupils[i][1]<.001||
        Math.hypot(...right.posedPupils[i].map((n,k)=>n-left.posedPupils[i][k]))<.001||
        [...left.gazeError,...right.gazeError,...up.gazeError,...down.gazeError].some(n=>!Number.isFinite(n)||n>.001))
        throw Error("Actual pupil movement or target tracking failed: "+JSON.stringify({left,right,up,down}));
    }
    await gaze.selectOption("center");
    await lab.locator("#appearance-action").selectOption("hero.walk");await check();
    await lab.locator("[data-view=side]").click();await captureDiagnostic(join(faceEvidence,evidenceName+"-neck-walk-side.png"));
    await lab.locator("#appearance-action").selectOption("shop.inspect");const inspect=await check();
    await lab.locator("[data-view=side]").click();await captureDiagnostic(join(faceEvidence,evidenceName+"-neck-inspect-side.png"));
    await lab.locator("[data-view=back]").click();await captureDiagnostic(join(faceEvidence,evidenceName+"-neck-inspect-back.png"));
    await lab.locator("[data-view=oblique]").click();await captureDiagnostic(join(faceEvidence,evidenceName+"-neck-inspect-oblique.png"));
    await lab.locator("[data-view=front]").click();
    await gaze.selectOption("right");const inspectRight=await check();
    if(inspectRight.posedPupils.some((p,i)=>Math.hypot(...p.map((n,k)=>n-inspect.posedPupils[i][k]))<.0005))throw Error("Posed inspect gaze did not move");
    await captureDiagnostic(join(faceEvidence,evidenceName+"-inspect-gaze.png"));
    // Action-aware acting: sample a real conversation clip at its own
    // duration, compare a speaker with a silent listener and aim at
    // fixed simulated world points through the actual posed head.
    await lab.locator("#appearance-action").selectOption("shop.conversation");
    const acting=lab.locator("#anatomical-action-face"),speech=lab.locator("#anatomical-speech-role"),side=lab.locator("#anatomical-attention-side");
    await acting.check();await speech.selectOption("speaker");
    let speaking=null,speakingProgress=0;
    for(const fraction of [.08,.17,.26,.35,.44,.53,.62,.71,.80,.89]){
      await setRange("appearance-progress",fraction);
      const s=await check();
      if(s.attention.mode==="world"&&s.influences[2]>.18&&s.jawDisplacement>.00015){speaking=s;speakingProgress=fraction;break;}
    }
    if(!speaking)throw Error("Conversation action did not articulate toward a reachable partner");
    await captureDiagnostic(join(faceEvidence,evidenceName+"-conversation-speaker.png"));
    await speech.selectOption("listener");
    const listening=await check();
    if(listening.influences[2]>1e-6||listening.jawDisplacement>1e-6||listening.attention.mode!=="world")throw Error("Listener unexpectedly speaking or missing gaze "+JSON.stringify(listening));
    await captureDiagnostic(join(faceEvidence,evidenceName+"-conversation-listener.png"));
    await side.selectOption("-1");const partnerLeft=await check();
    await side.selectOption("1");const partnerRight=await check();
    if(partnerLeft.attention.mode!=="world"||partnerRight.attention.mode!=="world"||
       Math.hypot(...partnerRight.attention.localTarget.map((v,i)=>v-partnerLeft.attention.localTarget[i]))<.01||
       partnerRight.posedPupils.every((p,i)=>Math.hypot(...p.map((v,k)=>v-partnerLeft.posedPupils[i][k]))<.00015))
      throw Error("Posed partner gaze did not track changed world point "+JSON.stringify({partnerLeft,partnerRight}));
    const headLeft=partnerLeft.headSteering,headRight=partnerRight.headSteering;
    if(!headLeft||!headRight||![headLeft.angle,headRight.angle].every(a=>Number.isFinite(a)&&a<=.43)||Math.abs(headLeft.yaw-headRight.yaw)<.01||Math.max(headLeft.angle,headRight.angle)<.005)throw Error("Actual linked head steering did not respond "+JSON.stringify({headLeft,headRight}));
    console.log("HQ linked head steering",JSON.stringify({portrait,left:headLeft,right:headRight,seam:[partnerLeft.posedSeamGap,partnerRight.posedSeamGap]}));
    await side.selectOption("0");await speech.selectOption("speaker");
    const beforePlayback=Number(await lab.locator("#appearance-progress").inputValue());
    await lab.locator("#appearance-play").check();
    await page.waitForFunction(p=>Math.abs(Number(document.querySelector("#appearance-progress")?.value)-p)>.03,beforePlayback,{timeout:10000});
    await lab.locator("#appearance-play").uncheck();
    await acting.uncheck();await lab.locator("#anatomical-emotion-reset").click();
    const actionEvidence={speakingProgress,speaking,listening,partnerLeft,partnerRight};
    if(portrait===37||portrait===41){
      const motions=[["hero.turn","derived-turn"],["combat.move.backstep","derived-backstep"],["combat.grapple.grabbed","derived-grabbed"],["combat.grapple.escape","derived-escape"],["dungeon.loot.search","derived-loot-search"],["dungeon.chest.open","derived-chest-open"],["combat.attack.spear","female-005"],["shop.pickup","female-028"]];
      const motionEvidence=[];
      await lab.locator("#appearance-role").selectOption("DPS");
      await lab.locator("#appearance-weapon").selectOption("Spear");
      for(const [action,clip] of motions){
        await lab.locator("#appearance-action").selectOption(action);
        const samples=[];
        for(const p of [.23,.52,.76]){
          await setRange("appearance-progress",p);
          const s=await check(),actual=await lab.getAttribute("data-motion-clip");
          const pose=JSON.parse(await lab.getAttribute("data-motion-pose")||"null");
          const weapons=JSON.parse(await lab.getAttribute("data-motion-weapons")||"[]");
          if(actual!==clip||pose?.length!==65||pose.some(q=>q&&(!q.every(Number.isFinite)||q.length!==4)))throw Error("Motion sampling failed "+JSON.stringify({action,actual,p}));
          if(action==="combat.attack.spear"){
            const spear=weapons.find(w=>w.part==="spear"),g=spear?.spearGrip;
            if(!spear?.enabled||!g||!Number.isFinite(g.separation)||g.separation<=0||g.angles.some(a=>!Number.isFinite(a)||a>Math.PI/3+1e-5))throw Error("Spear grip diagnostics missing "+JSON.stringify(weapons));
          }
          samples.push({progress:p,pose,seam:s.posedSeamGap,weapons});
        }
        if(JSON.stringify(samples[0].pose)===JSON.stringify(samples[2].pose))throw Error("Motion does not change linked joints "+action);
        motionEvidence.push({action,clip,samples});
      }
      console.log("HQ completion motion evidence",JSON.stringify({portrait,actions:motionEvidence.map(m=>({action:m.action,clip:m.clip,seams:m.samples.map(s=>s.seam),grip:m.action==="combat.attack.spear"?m.samples.map(s=>s.weapons.find(w=>w.part==="spear")?.spearGrip):undefined}))}));
      writeFileSync(join(faceEvidence,evidenceName+"-animation-completion.json"),JSON.stringify(motionEvidence,null,2));
      await lab.locator("#appearance-weapon").selectOption("");
      await lab.locator("#appearance-role").selectOption("tank");
    }
    await lab.locator("#appearance-action").selectOption("hero.idle");await check();
    await lab.locator("#anatomical-original").click();
    if(await lab.getAttribute("data-anatomical-state")!=="original"||Number(await lab.getAttribute("data-source-triangles"))!==original||
      await lab.getAttribute("data-anatomical-snapshot")!=="null")throw Error("Original head restoration failed");
    anatomicalReports.push({body,portrait,...report,neutral,closedEyes,expression,emotionEvidence,actionEvidence,left,right,up,down,inspect,inspectRight});
    writeFileSync(join(faceEvidence,"report.json"),JSON.stringify({scope,shard,evidence,completed:anatomicalReports.map(r=>r.portrait),faces:faceReports,anatomicalReports},null,2));
    console.log("HQ identity passed",JSON.stringify({portrait,seconds:Math.round((Date.now()-heroStarted)/1000),completed:anatomicalReports.length,total:selected.length}));
  }
  if(scope==="full"&&(shard===null||shard===0)){
  const originalMale=anatomicalReports.find(r=>r.portrait===29),contrastMale=anatomicalReports.find(r=>r.portrait===41);
  if(!originalMale||!contrastMale||originalMale.headVertices!==contrastMale.headVertices||
    JSON.stringify(originalMale.complexion.skin)===JSON.stringify(contrastMale.complexion.skin)||
    contrastMale.identity.profile.lipVolume>=0||contrastMale.identity.profile.jawWidth>=0||
    contrastMale.identity.maxDisplacement<.0055)throw Error("Contrasting male is not an independent facial identity");
  const originalFemale=anatomicalReports.find(r=>r.portrait===26),contrastFemale=anatomicalReports.find(r=>r.portrait===37);
  if(!originalFemale||!contrastFemale||originalFemale.headVertices!==contrastFemale.headVertices||
    JSON.stringify(originalFemale.complexion.skin)===JSON.stringify(contrastFemale.complexion.skin)||
    contrastFemale.identity.maxDisplacement<.0025||contrastFemale.groom.style===originalFemale.groom.style||
    contrastFemale.groom.beardStrands!==0)throw Error("Contrasting female is not an independent facial identity");
  }
  if(JSON.stringify(anatomicalReports.map(r=>r.portrait))!==JSON.stringify(selected.map(([id])=>id)))
    throw Error("Incomplete selected human roster regression");
  console.log("Verified selected anatomical identities: "+JSON.stringify(anatomicalReports.map(r=>r.portrait)));
  await lab.locator("[data-portrait='50']").click();
  await page.waitForFunction(()=>{const e=document.querySelector("#hq-appearance-lab");return e?.getAttribute("data-status")==="ready"&&e?.getAttribute("data-portrait")==="50";},{},{timeout:90000});
  if(!await lab.locator("#face-bake").isDisabled()||await lab.locator("#anatomical-preview").isDisabled())throw Error("H051 must support anatomical preview, not legacy face bake");
  writeFileSync(join(faceEvidence,"report.json"),JSON.stringify({scope,shard,evidence,faces:faceReports,neutralImport:runLegacy,anatomicalReports},null,2));
  console.log("Verified protected HQ face previews: "+JSON.stringify(faceReports.map(r=>r.portrait)));
  const missing=faceReports.filter(r=>r.featurePixels.some(n=>!Number.isFinite(n)||n<=0));
  if(missing.length)throw Error("Missing geometric eye/mouth coverage: "+JSON.stringify(missing));
  await lab.locator("#appearance-armor").selectOption("Ghoul Leather Vest");
  await lab.locator("#appearance-action").selectOption("hero.walk");
  await lab.locator("[data-view='head']").click();
  if(!(await lab.locator("#appearance-audit").textContent())?.includes("headBodyOverlap"))throw Error("Missing actual head audit");
  if(await page.evaluate(()=>typeof window.__hqShopPreviewSnapshot!=="undefined"||typeof window.__shopTestAdvanceWorldTicks!=="undefined"))throw Error("Campaign started inside Appearance Lab");
  if(errors.length)throw Error(errors.join("; "));
  console.log("Verified Appearance Lab scope",JSON.stringify({scope,shard,inventory:34,tested:anatomicalReports.length,evidence,seconds:Math.round((Date.now()-started)/1000),artApproved:false}));
  if(scope==="fast"&&process.env.HQ_RUNTIME_SMOKE==="1"){
    console.log("Verifying same-site anatomical runtime staging");
    // The earlier ordinary campaign may have autosaved. A fresh isolated
    // browser context avoids the New Game overwrite confirmation being
    // automatically dismissed by Playwright, without changing game storage.
    const stagedPage=await browser.newPage({viewport:{width:1280,height:720}});
    const stagedErrors=[];
    await stagedPage.addInitScript(()=>{
      window.__hqLoadLongTasks=[];
      try{new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__hqLoadLongTasks.push(entry.duration);}).observe({type:"longtask",buffered:true});}catch{}
    });
    stagedPage.on("pageerror",error=>stagedErrors.push(String(error)));
    stagedPage.on("console",message=>{
      if(message.type()==="warning"||message.type()==="error")
        console.log("Runtime staging console:",message.text().slice(0,1000));
    });
    try{
      await stagedPage.goto("http://127.0.0.1:"+address.port+verified.base+"?hq-anatomy=1",{waitUntil:"load",timeout:120000});
      await stagedPage.locator("#new-game").click({timeout:60000});
      await stagedPage.waitForFunction(()=>document.querySelector("#main-menu")?.hidden===true,{},{timeout:15000});
      await stagedPage.waitForFunction(()=>window.__hqShopPreviewSnapshot?.().some(n=>n.visual?.visible&&!n.visual.legacyVisible&&n.visual.anatomy==="ready"),{},{timeout:120000});
      const staged=await stagedPage.evaluate(()=>window.__hqShopPreviewSnapshot());
      if(staged.some(n=>n.visual?.anatomy==="failed"||n.visual?.visible&&n.visual.legacyVisible)||stagedErrors.length)throw Error("Anatomical staging fallback, duplicate body or page error: "+JSON.stringify({staged,stagedErrors}));
      const acting=staged.filter(n=>n.visual?.visible&&n.visual.anatomy==="ready").map(n=>n.visual.acting);
      if(!acting.length||acting.some(s=>!s||!Number.isFinite(s.time)||!Number.isFinite(s.intensity)||s.live!==true||s.speaking&&s.speechRole!=="speaker"))throw Error("Missing runtime acting diagnostics "+JSON.stringify(acting));
      console.log("HQ runtime acting sample",JSON.stringify(acting));
      const timings=staged.filter(n=>n.visual?.anatomy==="ready").map(n=>n.visual.anatomyPerformance);
      if(process.env.HQ_ANATOMY_BAKE==="required"&&(!verified.anatomy||timings.some(t=>t?.source!=="baked"||t.workerMs!==0)))throw Error("Runtime did not use offline-baked anatomy "+JSON.stringify(timings));
      if(!timings.length||timings.some(t=>!t||!Number.isFinite(t.workerMs)||!Number.isFinite(t.maxStepMs)||t.steps<5))throw Error("Missing staged load timing evidence "+JSON.stringify(timings));
      const bodyTimings=staged.filter(n=>n.visual?.anatomy==="ready").map(n=>n.visual.bodyPerformance);
      if(!bodyTimings.length||bodyTimings.some(t=>!t||["bodyTemplateMs","weaponTemplateMs","templateWaitMs","cloneMs","gearMs","garmentMs","queueMs","totalMs"].some(key=>!Number.isFinite(t[key])||t[key]<0)))throw Error("Missing actor body stage timings "+JSON.stringify(bodyTimings));
      const longTasks=await stagedPage.evaluate(()=>window.__hqLoadLongTasks??[]);
      console.log("HQ runtime load timings",JSON.stringify({timings,bodyTimings,longTasks:{count:longTasks.length,maxMs:Math.max(0,...longTasks),totalMs:longTasks.reduce((a,b)=>a+b,0)}}));
      console.log("Verified anatomical runtime shop staging");
    }catch(error){
      const diagnostics=await stagedPage.evaluate(()=>({url:location.href,menuHidden:document.querySelector("#main-menu")?.hidden,owner:document.body.dataset.hqShopPreview,visitors:window.__hqShopPreviewSnapshot?.()})).catch(()=>null);
      console.error("Runtime staging failure",JSON.stringify({diagnostics,stagedErrors}));
      await stagedPage.screenshot({path:join(faceEvidence,"runtime-staging-failure.png"),timeout:5000}).catch(()=>{});
      throw error;
    }finally{await stagedPage.close();}
  }
  }
  console.log("Verified single ordinary HQ Pages build: "+JSON.stringify({
    hq:verified.hq,visibleVisitors:result.visitors.filter(n=>n.visual?.visible).length,
    noTestClock:result.noTestClock,noTestDungeon:result.noTestDungeon,
  }));
}finally{
  try{await browser?.close();}finally{await new Promise((ok,fail)=>server.httpServer.close(e=>e?fail(e):ok()));}
}
