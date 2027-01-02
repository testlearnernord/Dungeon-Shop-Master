/**
 * Validate the exact files that Vite will deploy to GitHub Pages.
 * Run only AFTER 'npm run build' produced dist/. Read-only, no network.
 */
import {existsSync,readFileSync,readdirSync,statSync} from "node:fs";
import {resolve,join,relative,sep} from "node:path";
import {pathToFileURL} from "node:url";
import {merchantAsset,verifyHqPreviewDeployment,HQ_PREVIEW_PATH} from "../asset_generation/hq_hero_preview_assets.mjs";
import {verifyHqBakedDeployment,HQ_ANATOMY_PATH} from "../asset_generation/hq_anatomical_release_assets.mjs";

import {thresholdCues} from "../../src/game/escapeVoiceCues.ts";

const BASE="/Dungeon-Shop-Master/";
const REQUIRED_MUSIC=[
  ...Object.keys(thresholdCues).map(room=>"voice/threshold-"+room+".mp3"),
  "the-long-way-home.mp3","a-hero-at-last.mp3","sfx/barley.mp3",
  "voice/lane.mp3","voice/bread.mp3","voice/slow.mp3","voice/hand.mp3","voice/tomorrow.mp3",
  "voice/boot.mp3","voice/penny.mp3","voice/ghoul.mp3","voice/glass.mp3",
  "a-road-through-snow.mp3","sfx/prison-cart.mp3","sfx/awake.mp3","a-penny-for-tomorrow.mp3","sfx/market-sparrows.mp3","sfx/market-lightning.mp3",
  "the-lean-season.mp3","beneath-the-surface.mp3",
  "no-safe-passage.mp3","desperate-measures.mp3",
  "the-things-that-remain.mp3","blood-on-credit.mp3",
  "behind-the-fifth-door-quiet-hours.mp3","beneath-the-threshold-v2.mp3",
  "a-place-to-return-reimagined.mp3","a-place-beneath-deep-below.mp3","a-place-to-die-reimagined-v10.mp3",
];
const REQUIRED_GENERATED_MODELS=[
  "ashen-tunnel-mauler-tripo-combat.glb","dungeon-ghoul-tripo.glb",
];

function requireFile(path,what){
  if(!existsSync(path)||!statSync(path).isFile())
    throw new Error(what+" missing: "+path);
  return path;
}
function listFiles(directory){
  if(!existsSync(directory))return [];
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>
    entry.isDirectory()?listFiles(join(directory,entry.name)):
      entry.isFile()?[join(directory,entry.name)]:[]).sort();
}
function verifyGlb(path){
  const header=readFileSync(path);
  if(header.length<20||header.toString("ascii",0,4)!=="glTF"||
     header.readUInt32LE(4)!==2||header.readUInt32LE(8)!==header.length)
    throw new Error("Invalid or truncated GLB in published build: "+path);
}
function checkMirrored(root,subdir){
  const original=resolve(root,"public",subdir);
  const deployed=resolve(root,"dist",subdir);
  const files=listFiles(original);
  if(!files.length)throw new Error("No source assets in "+subdir);
  let bytes=0;
  for(const path of files){
    const rel=relative(original,path);
    const copy=requireFile(join(deployed,rel),"Published "+subdir+" asset");
    const before=readFileSync(path),after=readFileSync(copy);
    if(!before.equals(after))
      throw new Error("Published asset differs from source bytes: "+subdir+"/"+rel);
    if(rel.endsWith(".glb"))verifyGlb(copy);
    bytes+=after.length;
  }
  return {count:files.length,bytes};
}
/** Purely checks an already built Vite deployment tree; never edits anything. */
export function verifyPagesDist(root){
  const project=resolve(root),dist=resolve(project,"dist");
  // The single release contains generated compact HQ assets, never raw
  // staged models in public/. Validate the published bytes and inventory.
  if(existsSync(resolve(project,"public",HQ_PREVIEW_PATH)))
    throw Error("HQ generated library leaked into public tree");
  const html=readFileSync(requireFile(join(dist,"index.html"),"Vite index"),"utf8");
  if(html.includes("/src/main.ts"))
    throw new Error("Vite left a development entrypoint in production HTML");
  const assets=[...html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/g)]
    .map(match=>match[1]);
  if(!assets.some(url=>url.split("?")[0].endsWith(".js"))||
     !assets.some(url=>url.split("?")[0].endsWith(".css")))
    throw new Error("Production HTML lacks emitted JS or CSS references");
  for(const url of assets){
    if(!url.startsWith(BASE))throw new Error("Wrong GitHub Pages base path: "+url);
    const local=url.slice(BASE.length).split("?")[0];
    if(local.includes("..")||local.startsWith("/")||!local)
      throw new Error("Unsafe production asset URL: "+url);
    requireFile(resolve(dist,local),"Vite HTML asset");
  }
  const audioDir=resolve(project,"public/audio");
  for(const music of REQUIRED_MUSIC)
    requireFile(join(audioDir,music),"Canonical soundtrack");
  requireFile(join(audioDir,"voice/galvik-prologue.mp3"),"Prologue narration");
  requireFile(join(audioDir,"voice/galvik-prologue-alric.mp3"),"The Price of Bread dialogue");
  const ghoul=listFiles(join(audioDir,"sfx/ghoul")).filter(x=>x.endsWith(".wav"));
  const troll=listFiles(join(audioDir,"sfx/cave-troll")).filter(x=>x.endsWith(".mp3"));
  if(ghoul.length!==21||troll.length!==11)
    throw new Error("Creature SFX catalog changed: "+
      ghoul.length+" Ghoul WAV, "+troll.length+" Troll MP3; review asset inventory");
  const modelDir=resolve(project,"public/assets/models");
  for(const name of ["ashen-tunnel-mauler-tripo.glb",...REQUIRED_GENERATED_MODELS])
    requireFile(join(modelDir,name),"Required curated/generated model");
  const audio=checkMirrored(project,"audio");
  const models=checkMirrored(project,"assets/models");
  const merchant=merchantAsset(project);
  const rig=requireFile(join(dist,"assets/models",merchant.name),"Galvik rig");
  verifyGlb(rig);
  if(!merchant.bytes.equals(readFileSync(rig)))throw Error("Published Galvik rig differs from the HQ bind skin");
  const hq=verifyHqPreviewDeployment(dist);
  if(existsSync(resolve(project,"public",HQ_ANATOMY_PATH)))throw Error("HQ baked library leaked into public tree");
  const anatomy=verifyHqBakedDeployment(dist,process.env.HQ_ANATOMY_BAKE==="required");
  return {base:BASE,htmlAssets:assets.length,audio,models,galvikBytes:merchant.bytes.length,hq,anatomy};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const result=verifyPagesDist(process.cwd());
  console.log("Verified deployed GitHub Pages dist/ assets: "+JSON.stringify(result));
}
