/** Opt-in #488 renderer verification. No gameplay, Pages assets or required CI changes. */
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve,join} from "node:path";
import {createServer} from "vite";
import {chromium} from "@playwright/test";

const root=resolve(import.meta.dirname,"../..");
const output=mkdtempSync(join(tmpdir(),"dsm-hq-babylon-"));
const candidates=join(output,"candidates");
const args=process.argv.slice(2);
if(args.length>1||(args.length===1&&args[0]!=="--compact"))throw Error("Expected optional --compact");
const compact=args[0]==="--compact";
let clips=["female-027","female-005","female-028","male-011","male-007","male-038","male-025"],config;
let allowedFiles=["female-hq-candidates.glb","male-hq-candidates.glb"];
const report={schema:1,scope:"Babylon browser playback and instance isolation; not artistic approval",clips:[],browserErrors:[]};
let server,browser,page;
try {
  execFileSync(process.execPath,[join(root,"tools/asset_generation",compact?"build_hq_hero_library.mjs":"build_hq_hero_candidates.mjs"),candidates],{cwd:root,stdio:"inherit",timeout:120_000});
  if(compact){
    const manifest=JSON.parse(readFileSync(join(candidates,"hq-heroes.draft-manifest.json"),"utf8"));
    if(manifest.status!=="DRAFT_NOT_FOR_RUNTIME")throw Error("Unexpected compact library status");
    clips=manifest.selected.map(s=>s.id);
    allowedFiles=manifest.bodies.map(b=>b.file);
    config={ids:clips,actions:manifest.actions,files:Object.fromEntries(manifest.bodies.map(b=>[b.body,b.file]))};
    report.manifest=manifest;
  }
  server=await createServer({
    root,configFile:false,base:"/",cacheDir:join(output,"vite-cache"),
    server:{host:"127.0.0.1",port:0,strictPort:true},
    optimizeDeps:{entries:["tests/fixtures/hqHeroPlayback.html"]},
  });
  await server.listen();
  const address=server.httpServer.address();
  if(!address||typeof address==="string") throw Error("No HTTP server address");
  browser=await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader"]});
  page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on("pageerror",error=>report.browserErrors.push(String(error)));
  await page.route("**/__hq_candidates__/*.glb",async route=>{
    const name=new URL(route.request().url()).pathname.split("/").at(-1);
    if(!allowedFiles.includes(name))return route.abort();
    await route.fulfill({path:join(candidates,name),contentType:"model/gltf-binary"});
  });
  await page.goto("http://127.0.0.1:"+address.port+"/tests/fixtures/hqHeroPlayback.html",{waitUntil:"load",timeout:120_000});
  await page.waitForFunction(()=>!!window.hqProbe,{},{timeout:120_000});
  report.initialization=await page.evaluate(config=>window.hqProbe.initialize(config),config);
  if(compact){
    const heads=await page.evaluate(()=>window.hqProbe.headAudit());
    report.headAudit=heads.map(({uvPng,...head})=>{
      writeFileSync(join(output,head.body+"-head-uv.png"),Buffer.from(uvPng.split(",")[1],"base64"));
      console.log("HQ head audit: "+JSON.stringify(head));
      return head;
    });
  }
  for(const id of clips){
    const records=await page.evaluate(id=>window.hqProbe.play(id),id);
    report.clips.push(...records);
    if(!compact||["female-004","female-017","female-020","female-028","female-042","female-056","male-027"].includes(id))await page.screenshot({path:join(output,id+".png")});
    console.log("Babylon playback: "+id+" on both bodies; paused peers isolated");
  }
  report.disposal=await page.evaluate(()=>window.hqProbe.dispose());
  if(report.browserErrors.length)throw Error("Browser exceptions: "+report.browserErrors.join("; "));
  if(report.clips.length!==clips.length*2)throw Error("Incomplete representative coverage");
  report.status="passed";
}catch(error){
  report.status="failed";
  report.error=String(error?.stack??error);
  if(page)try{await page.screenshot({path:join(output,"failure.png"),timeout:5000});}catch{}
  throw error;
}finally{
  writeFileSync(join(output,"report.json"),JSON.stringify(report,null,2)+"\n");
  console.log("HQ Babylon evidence: "+output);
  try{await browser?.close();}finally{
    try{await server?.close();}finally{rmSync(candidates,{recursive:true,force:true});rmSync(join(output,"vite-cache"),{recursive:true,force:true});}
  }
}
