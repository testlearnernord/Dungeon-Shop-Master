/** Test the exact ordinary build destined for the one GitHub Pages site.
 * No preview flag, E2E mode, alternate save namespace or fixture build. */
import {preview} from "vite";
import {chromium} from "@playwright/test";
import {resolve} from "node:path";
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
  await lab.locator("#appearance-body").selectOption("male");
  await page.waitForFunction(()=>{const e=document.querySelector("#hq-appearance-lab");return e?.getAttribute("data-status")==="ready"&&e?.getAttribute("data-body")==="male";},{},{timeout:90000});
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
