/** Test the exact ordinary build destined for the one GitHub Pages site.
 * No preview flag, E2E mode, alternate save namespace or fixture build. */
import {preview} from "vite";
import {chromium} from "@playwright/test";
import {resolve,join} from "node:path";
import {mkdtempSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {verifyPagesDist} from "../maintenance/verify_pages_dist.mjs";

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
  if(await lab.locator("[data-portrait]").count()!==64)throw Error("Appearance portrait inventory incomplete");
  await lab.locator("[data-portrait='26']").click();
  await page.waitForFunction(()=>{const e=document.querySelector("#hq-appearance-lab");return e?.getAttribute("data-status")==="ready"&&e?.getAttribute("data-body")==="female"&&e?.getAttribute("data-portrait")==="26";},{},{timeout:90000});
  if(await lab.locator("[data-face-candidate='true']").count()!==8)throw Error("Face candidate inventory incomplete");
  const faceEvidence=mkdtempSync(join(tmpdir(),"dsm-hq-deployment-")),faceReports=[];
  const bakeFace=async(body,portrait)=>{
    await lab.locator("#face-bake").click();
    await page.waitForFunction(()=>["ready","failed"].includes(document.querySelector("#hq-appearance-lab")?.getAttribute("data-face-state")),{},{timeout:90000});
    const info=await lab.locator("#face-info").textContent();
    if(await lab.getAttribute("data-face-state")!=="ready")throw Error("Face preview failed: "+info);
    const report=JSON.parse(info.slice(info.indexOf("{")));
    if(report.changedPixels<=0||report.protectedPixels<=0||report.changedPixels>report.candidatePixels)throw Error("Invalid face report "+info);
    faceReports.push({body,portrait,...report});
    await lab.locator("#appearance-3d").screenshot({path:join(faceEvidence,body+"-face-"+portrait+".png")});
    await lab.locator("#face-original").click();
    if(await lab.getAttribute("data-face-state")!=="original")throw Error("Source albedo restoration failed");
  };
  await bakeFace("female",26);
  await lab.locator("#appearance-body").selectOption("male");
  await page.waitForFunction(()=>{const e=document.querySelector("#hq-appearance-lab");return e?.getAttribute("data-status")==="ready"&&e?.getAttribute("data-body")==="male";},{},{timeout:90000});
  await lab.locator("[data-portrait='29']").click();
  await page.waitForFunction(()=>{const e=document.querySelector("#hq-appearance-lab");return e?.getAttribute("data-status")==="ready"&&e?.getAttribute("data-portrait")==="29";},{},{timeout:90000});
  await bakeFace("male",29);
  await lab.locator("[data-portrait='32']").click();
  await page.waitForFunction(()=>document.querySelector("#hq-appearance-lab")?.getAttribute("data-status")==="ready",{},{timeout:90000});
  if(!await lab.locator("#face-bake").isDisabled())throw Error("Occluded portrait offered a face bake");
  writeFileSync(join(faceEvidence,"report.json"),JSON.stringify({scope:"Experimental face bake, not artistic approval",faces:faceReports},null,2));
  console.log("Verified protected HQ face previews: "+JSON.stringify(faceReports));
  await lab.locator("#appearance-armor").selectOption("Ghoul Leather Vest");
  await lab.locator("#appearance-action").selectOption("hero.walk");
  await lab.locator("[data-view='head']").click();
  if(!(await lab.locator("#appearance-audit").textContent())?.includes("headBodyOverlap"))throw Error("Missing actual head audit");
  if(await page.evaluate(()=>typeof window.__hqShopPreviewSnapshot!=="undefined"||typeof window.__shopTestAdvanceWorldTicks!=="undefined"))throw Error("Campaign started inside Appearance Lab");
  if(errors.length)throw Error(errors.join("; "));
  console.log("Verified appearance lab: 64 portraits, both rigs, actual UV audit, pose/armor and no campaign startup.");
  console.log("Verified single ordinary HQ Pages build: "+JSON.stringify({
    hq:verified.hq,visibleVisitors:result.visitors.filter(n=>n.visual?.visible).length,
    noTestClock:result.noTestClock,noTestDungeon:result.noTestDungeon,
  }));
}finally{
  try{await browser?.close();}finally{await new Promise((ok,fail)=>server.httpServer.close(e=>e?fail(e):ok()));}
}
