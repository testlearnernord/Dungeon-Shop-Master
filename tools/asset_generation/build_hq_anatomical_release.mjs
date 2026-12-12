/** Build-only generation of the exact 34 accepted anatomy payloads.
 * Uses the same Babylon bind-space loader and CPU pipeline as the game. */
import {readFileSync,writeFileSync,mkdirSync,existsSync,rmSync,renameSync,cpSync,readdirSync,mkdtempSync} from "node:fs";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
import {availableParallelism} from "node:os";
import {Worker,isMainThread,workerData,parentPort} from "node:worker_threads";
import {gzipSync,gunzipSync} from "node:zlib";
import {isDeepStrictEqual} from "node:util";
import {NullEngine} from "@babylonjs/core/Engines/nullEngine.js";
import {Scene} from "@babylonjs/core/scene.js";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer.js";
import {loadAssetContainerAsync} from "@babylonjs/core/Loading/sceneLoader.js";
import "@babylonjs/loaders/glTF/2.0/index.js";
import {HQ_ANATOMICAL_PILOTS,parseHqAnatomicalAsset,parseHqOralAsset} from "../../src/game/hqHeroAnatomicalHead.ts";
import {hqAnatomicalSourcePortrait,hqContrastAnatomicalAsset} from "../../src/game/hqHeroAnatomicalIdentity.ts";
import {prepareHqAnatomical} from "../../src/game/hqHeroAnatomicalPreparation.ts";
import {encodeHqBaked,decodeHqBaked,hqAnatomicalSourceSignature,validateHqBakedPayload,HQ_BAKED_SCHEMA} from "../../src/game/hqHeroBakedCodec.ts";
import {verifyHqBakedDirectory} from "./hq_anatomical_release_assets.mjs";
const root=resolve(import.meta.dirname,"../..");
const digest=b=>createHash("sha256").update(b).digest("hex");
const sourceDir=join(root,"public/assets/hq-head-pilot");
const roster=Object.entries(HQ_ANATOMICAL_PILOTS).map(([id,body])=>({portrait:Number(id),body})).sort((a,b)=>a.portrait-b.portrait);
if(roster.length!==34)throw Error("Expected exactly 34 anatomical identities");
async function sourceFor(stage,row){
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const bytes=readFileSync(join(stage,row.file));
    if(digest(bytes)!==row.sha256)throw Error("Body digest mismatch");
    const container=await loadAssetContainerAsync(new Uint8Array(bytes),scene,{pluginExtension:".glb",pluginOptions:{gltf:{skipMaterials:true,loadNodeAnimations:false}}});
    const meshes=container.meshes.filter(m=>m.skeleton&&m.getTotalVertices()>0);
    if(meshes.length!==1||meshes[0].skeleton.bones.length!==65)throw Error("Unexpected bake rig");
    const mesh=meshes[0],read=kind=>{const a=mesh.getVerticesData(kind);if(!a)throw Error("Missing source "+kind);return Float32Array.from(a);};
    const headIndex=mesh.skeleton.bones.find(b=>b.name==="mixamorig:Head")?.getIndex()??-1,indices=mesh.getIndices();
    if(headIndex<0||!indices||mesh.numBoneInfluencers!==4)throw Error("Invalid bake skin");
    const source={body:row.body,headIndex,positions:read(VertexBuffer.PositionKind),normals:read(VertexBuffer.NormalKind),joints:read(VertexBuffer.MatricesIndicesKind),weights:read(VertexBuffer.MatricesWeightsKind),indices:Uint32Array.from(indices)};
    return {source,bodyFile:row.file,sourceSignature:await hqAnatomicalSourceSignature(source)};
  }finally{scene.dispose();engine.dispose();}
}
function bakeOne(task,directory){
  const start=performance.now(),{portrait,body,rig}=task,sourceIndex=hqAnatomicalSourcePortrait(portrait);
  const base=parseHqAnatomicalAsset(JSON.parse(readFileSync(join(sourceDir,"portrait-"+sourceIndex+".json"),"utf8")),sourceIndex,body);
  const oralBase=parseHqOralAsset(JSON.parse(readFileSync(join(sourceDir,"oral-"+sourceIndex+".json"),"utf8")),base);
  const asset=hqContrastAnatomicalAsset(base,portrait),oral={...oralBase,portrait};
  const prepared=prepareHqAnatomical(rig.source,asset,oral);
  const raw=encodeHqBaked(prepared);
  const compressed=gzipSync(raw,{level:4}),sha256=digest(compressed);
  const entry={portrait,body,bodyFile:rig.bodyFile,sourceSignature:rig.sourceSignature,file:"portrait-"+portrait+"-"+sha256.slice(0,16)+".hqa.bin",sha256,rawSha256:digest(raw),bytes:compressed.length,rawBytes:raw.length};
  // Every identity must round-trip losslessly, including all 37 targets.
  const uncompressed=gunzipSync(compressed);
  const decoded=validateHqBakedPayload(decodeHqBaked(uncompressed.buffer.slice(uncompressed.byteOffset,uncompressed.byteOffset+uncompressed.byteLength)),entry,rig.source.headIndex);
  if(!isDeepStrictEqual(decoded,prepared))throw Error("Lossy anatomical serialization "+portrait);
  writeFileSync(join(directory,entry.file),compressed);
  console.log("Baked HQ",portrait,body,compressed.length,"bytes",Math.round(performance.now()-start),"ms");
  return entry;
}
if(!isMainThread){
  const entries=workerData.tasks.map(task=>bakeOne(task,workerData.directory));
  parentPort.postMessage(entries);
}else{
  const [stageArg,outArg]=process.argv.slice(2);
  if(!stageArg||!outArg)throw Error("Usage: build_hq_anatomical_release.mjs BODY_STAGE OUTPUT");
  const stage=resolve(stageArg),out=resolve(outArg);
  const manifest=JSON.parse(readFileSync(join(stage,"hq-heroes.draft-manifest.json"),"utf8"));
  const hash=createHash("sha256");
  // Include all CPU/codec dependencies and exact compact rig digests.
  const inputs=["package-lock.json","tools/asset_generation/build_hq_anatomical_release.mjs","tools/asset_generation/hq_anatomical_release_assets.mjs",...readdirSync(join(root,"src/game")).filter(n=>/^hqHero(Anatomical.*|BakedCodec|FacialExpressions|PortraitBatchOne|IdentityProfile|HeadAudit)\.ts$/.test(n)).map(n=>"src/game/"+n),...readdirSync(sourceDir).filter(n=>n.endsWith(".json")).map(n=>"public/assets/hq-head-pilot/"+n)].sort();
  for(const path of inputs){hash.update(path);hash.update(readFileSync(join(root,path)));}
  for(const b of manifest.bodies)hash.update(b.body+":"+b.sha256);
  const key=hash.digest("hex"),cacheRoot=join(root,"node_modules/.cache/dsm-hq-anatomy"),cached=join(cacheRoot,key);
  mkdirSync(cacheRoot,{recursive:true});
  if(existsSync(cached)){
    try{verifyHqBakedDirectory(cached,manifest);cpSync(cached,out,{recursive:true});console.log("HQ offline bake cache hit",key);process.exit(0);}
    catch(error){console.warn("Invalid local anatomy cache; regenerating",String(error));rmSync(cached,{recursive:true,force:true});}
  }
  const work=mkdtempSync(join(cacheRoot,"build-"));
  try{
    const rigs=Object.fromEntries(await Promise.all(manifest.bodies.map(async row=>[row.body,await sourceFor(stage,row)])));
    const tasks=roster.map(row=>({...row,rig:rigs[row.body]}));
    const count=Math.max(1,Math.min(4,availableParallelism(),tasks.length));
    const groups=Array.from({length:count},(_,i)=>tasks.filter((_,j)=>j%count===i));
    const entries=(await Promise.all(groups.map(group=>new Promise((resolve,reject)=>{
      const worker=new Worker(new URL(import.meta.url),{workerData:{tasks:group,directory:work}});
      let result;
      worker.once("message",value=>{result=value;});
      worker.once("error",reject);
      worker.once("exit",code=>{if(code!==0||!result)reject(Error("Anatomy bake worker failed "+code));else resolve(result);});
    })))).flat().sort((a,b)=>a.portrait-b.portrait);
    writeFileSync(join(work,"manifest.json"),JSON.stringify({schema:HQ_BAKED_SCHEMA,entries},null,2)+"\n");
    const stats=verifyHqBakedDirectory(work,manifest);
    if(existsSync(cached))rmSync(cached,{recursive:true,force:true});
    renameSync(work,cached);cpSync(cached,out,{recursive:true});
    console.log("HQ offline bake complete",JSON.stringify(stats));
  }finally{rmSync(work,{recursive:true,force:true});}
}
