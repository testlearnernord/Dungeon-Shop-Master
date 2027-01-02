/** Build-only staging contract for the compact, provisionally released HQ library.
 * The existing game uses this plugin; source models and the draft provenance
 * remain unchanged. No raw candidate files are published. */
import {readFileSync,readdirSync,statSync} from "node:fs";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
import {parseGlb} from "./build_hq_hero_candidates.mjs";
import {compactCandidate} from "./build_hq_hero_library.mjs";
import {generateGearModels} from "./build_gear_models.mjs";

export const HQ_PREVIEW_PATH="assets/models/hq-hero-preview/";
export const HQ_PREVIEW_MANIFEST="hq-heroes.draft-manifest.json";
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
export function readHqPreviewAssets(directory,{deployed=false}={}){
  const root=resolve(directory), manifestBytes=readFileSync(join(root,HQ_PREVIEW_MANIFEST));
  const manifest=JSON.parse(manifestBytes);
  if(manifest.schema!==1||manifest.status!=="DRAFT_NOT_FOR_RUNTIME"||manifest.bodies?.length!==2)
    throw Error("Unexpected HQ preview manifest");
  const files=new Map([[HQ_PREVIEW_MANIFEST,manifestBytes]]),bodies=new Set();
  for(const entry of manifest.bodies){
    const {body,file,sha256,bytes}=entry;
    if(!["female","male"].includes(body)||bodies.has(body)||!(/^[a-f0-9]{64}$/).test(sha256)||
      file!==body+"-hq-draft-"+sha256.slice(0,16)+".glb")
      throw Error("Invalid HQ preview body or filename");
    const data=readFileSync(join(root,file));
    if(data.length!==bytes||digest(data)!==sha256)throw Error("HQ preview bytes mismatch: "+file);
    if(data.length<20||data.toString("ascii",0,4)!=="glTF"||data.readUInt32LE(4)!==2||data.readUInt32LE(8)!==data.length)
      throw Error("Invalid HQ preview GLB: "+file);
    files.set(file,data);bodies.add(body);
  }
  if(!deployed&&readdirSync(root).sort().join("|")!==[...files.keys()].sort().join("|"))
    throw Error("Unexpected files in HQ preview staging directory");
  const weapons=[];
  for(const [id,model] of generateGearModels({wearable:true})){
    const sha256=digest(model.bytes),file=id+"-"+sha256.slice(0,16)+".glb";
    files.set(file,Buffer.from(model.bytes));weapons.push({id,file,sha256,bytes:model.bytes.length});
  }
  files.set("hq-gear-preview.json",Buffer.from(JSON.stringify({schema:1,status:"DRAFT_WEARABLE_WEAPONS",weapons},null,2)+"\n"));
  return files;
}

/** Only an explicitly constructed preview build/server receives these files. */
// Legacy dev servers have just one story actor that needs this library.
// Share a single materialization across simultaneous manifest requests.
export function lazyHqPreviewAssetsPlugin(load){
  let files;
  return modelPlugin("dsm-story-assets",HQ_PREVIEW_PATH,()=>files??=load());
}

export function hqPreviewAssetsPlugin(directory){
  return modelPlugin("dsm-hq-preview-assets",HQ_PREVIEW_PATH,readHqPreviewAssets(directory));
}

// The merchant needs the same weights and joints even in legacy NPC tests.
// Omit the roster's animation library, textures and unused material graph.
export function merchantAsset(root=process.cwd()){
  const input=readFileSync(resolve(root,"assets/tripo/source/muscular male 3d model (1).glb"));
  const {bytes}=compactCandidate(input,[],parseGlb,s=>Buffer.from(s),b=>new TextDecoder().decode(b),true);
  return {name:"galvik-"+digest(bytes).slice(0,16)+".glb",bytes:Buffer.from(bytes)};
}
export function merchantAssetPlugin(){
  const {name,bytes}=merchantAsset(),path="assets/models/";
  return {...modelPlugin("dsm-merchant",path,new Map([[name,bytes]])),
    config:()=>({define:{"import.meta.env.GALVIK_RIG":JSON.stringify(path+name)}})};
}
function modelPlugin(name,path,files){
  return {
    name,
    configureServer(server){
      const base=server.config.base;
      server.middlewares.use((req,res,next)=>{
        const url=(req.url??"").split("?")[0];
        const prefix=base+path;
        // Vite may strip its configured base before downstream middleware.
        const relative=url.startsWith(prefix)?url.slice(prefix.length):
          url.startsWith("/"+path)?url.slice(path.length+1):null;
        if(relative===null)return next();
        const data=(typeof files==="function"?files():files).get(relative);
        if(!data)return next();
        res.setHeader("Content-Type",relative.endsWith(".glb")?"model/gltf-binary":"application/json");
        res.setHeader("Content-Length",data.length);
        res.end(data);
      });
    },
    generateBundle(){
      if(typeof files==="function")return;
      for(const [name,source] of files)this.emitFile({type:"asset",fileName:path+name,source});
    },
  };
}

export function verifyHqPreviewDeployment(dist,directory){
  const target=join(dist,HQ_PREVIEW_PATH);
  // When validating an already-built release, verify the manifest's body
  // digests and regenerate the canonical weapons to compare exact bytes.
  const files=readHqPreviewAssets(directory??target,{deployed:directory===undefined});
  const names=readdirSync(target).sort();
  if(names.join("|")!==[...files.keys()].sort().join("|"))throw Error("Unexpected deployed HQ preview inventory");
  for(const [name,bytes] of files){
    const path=join(target,name);
    if(!statSync(path).isFile()||!bytes.equals(readFileSync(path)))throw Error("Deployed HQ preview mismatch: "+name);
  }
  return {count:files.size,bytes:[...files.values()].reduce((sum,b)=>sum+b.length,0)};
}
