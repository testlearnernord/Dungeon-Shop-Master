import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve,dirname} from "node:path";
import {verifyPagesDist} from "../../tools/maintenance/verify_pages_dist.mjs";
import {createHash} from "node:crypto";
import {merchantAsset,readHqPreviewAssets,HQ_PREVIEW_PATH,HQ_PREVIEW_MANIFEST} from "../../tools/asset_generation/hq_hero_preview_assets.mjs";
import {thresholdCues} from "../../src/game/escapeVoiceCues.ts";

const BASE="/Dungeon-Shop-Master/";
function fixture(){
  const root=mkdtempSync(resolve(tmpdir(),"dsm-pages-dist-"));
  const put=(name:string,bytes:string|Buffer)=>{
    const p=resolve(root,name);
    mkdirSync(dirname(p),{recursive:true});writeFileSync(p,bytes);
  };
  put("dist/index.html",
    '<script type="module" src="'+BASE+'assets/index-123.js"></script>'+
    '<link rel="stylesheet" href="'+BASE+'assets/index-123.css">');
  put("dist/assets/index-123.js","console.log('compiled')");
  put("dist/assets/index-123.css","body{color:inherit}");
  const audio=[
    "voice/galvik-prologue.mp3","voice/galvik-prologue-alric.mp3",
    ...Object.keys(thresholdCues).map(room=>"voice/threshold-"+room+".mp3"),
    "the-long-way-home.mp3","a-hero-at-last.mp3","sfx/barley.mp3",
    "voice/lane.mp3","voice/bread.mp3","voice/slow.mp3","voice/hand.mp3","voice/tomorrow.mp3",
    "voice/boot.mp3","voice/penny.mp3","voice/ghoul.mp3","voice/glass.mp3",
    "a-road-through-snow.mp3","sfx/prison-cart.mp3","sfx/awake.mp3","a-penny-for-tomorrow.mp3","sfx/market-sparrows.mp3","sfx/market-lightning.mp3",
    "the-lean-season.mp3","beneath-the-surface.mp3","no-safe-passage.mp3",
    "desperate-measures.mp3","the-things-that-remain.mp3",
    "behind-the-fifth-door-quiet-hours.mp3","beneath-the-threshold-v2.mp3","blood-on-credit.mp3",
    "a-place-to-return-reimagined.mp3","a-place-beneath-deep-below.mp3","a-place-to-die-reimagined-v10.mp3",
    ...Array.from({length:21},(_,i)=>"sfx/ghoul/ghoul-"+i+".wav"),
    ...Array.from({length:11},(_,i)=>"sfx/cave-troll/troll-"+i+".mp3"),
  ];
  for(const name of audio){
    put("public/audio/"+name,"music/foley-"+name);
    put("dist/audio/"+name,"music/foley-"+name);
  }
  const glb=Buffer.alloc(20);
  glb.write("glTF",0,"ascii");glb.writeUInt32LE(2,4);
  glb.writeUInt32LE(glb.length,8);
  for(const name of ["ashen-tunnel-mauler-tripo.glb",
    "ashen-tunnel-mauler-tripo-combat.glb","dungeon-ghoul-tripo.glb"]){
    put("public/assets/models/"+name,glb);
    put("dist/assets/models/"+name,glb);
  }
  const source="assets/tripo/source/muscular male 3d model (1).glb";
  put(source,readFileSync(new URL("../../"+source,import.meta.url)));
  const merchant=merchantAsset(root);
  put("dist/assets/models/"+merchant.name,merchant.bytes);
  const bodies=["female","male"].map(body=>{
    const sha256=createHash("sha256").update(glb).digest("hex");
    const file=body+"-hq-draft-"+sha256.slice(0,16)+".glb";
    put("stage/"+file,glb);
    return {body,file,sha256,bytes:glb.length};
  });
  put("stage/"+HQ_PREVIEW_MANIFEST,JSON.stringify({schema:1,status:"DRAFT_NOT_FOR_RUNTIME",bodies}));
  for(const [name,data] of readHqPreviewAssets(resolve(root,"stage")))put("dist/"+HQ_PREVIEW_PATH+name,data);
  return {root,put,bodies};
}
test("Pages dist contains correctly based JS/CSS, 32 creature sounds and all required GLBs",()=>{
  const {root}=fixture();
  try{
    const status=verifyPagesDist(root);
    assert.equal(status.base,BASE);
    assert.equal(status.htmlAssets,2);
    assert.equal(status.audio.count,63+Object.keys(thresholdCues).length);
    assert.equal(status.models.count,3);
    assert.equal(status.hq.count,12);
    assert.equal(status.audio.bytes>0,true);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test("broken Pages base and missing production files fail independently",()=>{
  const {root,put}=fixture();
  try{
    const html=readFileSync(resolve(root,"dist/index.html"),"utf8");
    put("dist/index.html",html.replaceAll(BASE,"/"));
    assert.throws(()=>verifyPagesDist(root),/base path/);
    put("dist/index.html",html);
    rmSync(resolve(root,"dist/assets/index-123.js"));
    assert.throws(()=>verifyPagesDist(root),/Vite HTML asset.*missing/);
    put("dist/assets/index-123.js","console.log('compiled')");
    const reel="audio/voice/threshold-market.mp3";
    rmSync(resolve(root,"dist/"+reel));
    assert.throws(()=>verifyPagesDist(root),/threshold-market/);
    put("dist/"+reel,readFileSync(resolve(root,"public/"+reel)));
    put("dist/audio/no-safe-passage.mp3","truncated audio");
    assert.throws(()=>verifyPagesDist(root),/differs from source/);
    rmSync(resolve(root,"public/audio/voice/galvik-prologue-alric.mp3"));
    assert.throws(()=>verifyPagesDist(root),/The Price of Bread dialogue missing/);
    rmSync(resolve(root,"public/audio/voice/galvik-prologue.mp3"));
    assert.throws(()=>verifyPagesDist(root),/Prologue narration missing/);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test("generated GLB corruption is detected despite a matching filename",()=>{
  const {root,put}=fixture();
  try{
    // Even if both source and published copies match, an invalid GLB cannot pass.
    put("public/assets/models/dungeon-ghoul-tripo.glb",Buffer.alloc(20));
    put("dist/assets/models/dungeon-ghoul-tripo.glb",Buffer.alloc(20));
    assert.throws(()=>verifyPagesDist(root),/Invalid or truncated GLB/);
  }finally{rmSync(root,{recursive:true,force:true});}
});

test("Pages requires the compact HQ inventory and rejects tampered bodies or stray assets",()=>{
  const {root,put,bodies}=fixture();
  try{
    const name="dist/"+HQ_PREVIEW_PATH+bodies[0].file;
    const original=readFileSync(resolve(root,name));
    put(name,Buffer.alloc(original.length));
    assert.throws(()=>verifyPagesDist(root),/HQ preview bytes mismatch/);
    put(name,original);
    put("dist/"+HQ_PREVIEW_PATH+"raw-candidates.glb",original);
    assert.throws(()=>verifyPagesDist(root),/Unexpected deployed HQ preview inventory/);
    rmSync(resolve(root,"dist/"+HQ_PREVIEW_PATH+"raw-candidates.glb"));
    rmSync(resolve(root,name));
    assert.throws(()=>verifyPagesDist(root),/ENOENT/);
    put(name,original);
    put("public/"+HQ_PREVIEW_PATH+"source.glb",original);
    assert.throws(()=>verifyPagesDist(root),/leaked into public/);
  }finally{rmSync(root,{recursive:true,force:true});}
});
