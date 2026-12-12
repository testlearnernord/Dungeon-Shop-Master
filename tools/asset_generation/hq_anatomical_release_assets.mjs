import {readFileSync,readdirSync,statSync,existsSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
export const HQ_ANATOMY_PATH="assets/models/hq-anatomy/";
const roster=[26,27,29,31,33,37,41,42,43,45,49,50,52,54,55,57,58,59,62,65,67,68,70,71,73,74,76,77,80,81,82,86,87,88];
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
export function verifyHqBakedDirectory(directory,bodyManifest){
  const raw=readFileSync(join(directory,"manifest.json")),manifest=JSON.parse(raw);
  if(manifest.schema!==1||!Array.isArray(manifest.entries)||manifest.entries.length!==34||JSON.stringify(manifest.entries.map(e=>e.portrait))!==JSON.stringify(roster))throw Error("Incomplete HQ baked roster");
  const expected=new Set(["manifest.json"]),rigs=new Map(bodyManifest.bodies.map(b=>[b.body,b.file])),signatures=new Map();
  let bytes=raw.length,rawBytes=0;
  for(const e of manifest.entries){
    if(!rigs.has(e.body)||rigs.get(e.body)!==e.bodyFile||!/^[a-f0-9]{64}$/.test(e.sourceSignature)||!/^[a-f0-9]{64}$/.test(e.sha256)||!/^[a-f0-9]{64}$/.test(e.rawSha256)||e.file!=="portrait-"+e.portrait+"-"+e.sha256.slice(0,16)+".hqa.bin"||expected.has(e.file)||
       !Number.isSafeInteger(e.bytes)||e.bytes<=0||e.bytes>24*1024*1024||!Number.isSafeInteger(e.rawBytes)||e.rawBytes<=0||e.rawBytes>96*1024*1024)throw Error("Invalid HQ baked manifest row");
    if(signatures.has(e.body)&&signatures.get(e.body)!==e.sourceSignature)throw Error("Inconsistent baked rig source");
    signatures.set(e.body,e.sourceSignature);expected.add(e.file);
    const file=join(directory,e.file),data=readFileSync(file);
    if(!statSync(file).isFile()||data.length!==e.bytes||sha(data)!==e.sha256||data[0]!==31||data[1]!==139)throw Error("Baked anatomy digest mismatch "+e.file);
    bytes+=data.length;rawBytes+=e.rawBytes;
  }
  if(readdirSync(directory).sort().join("|")!==[...expected].sort().join("|"))throw Error("Unexpected baked anatomy inventory");
  // Keep the new downloadable library bounded well below Pages' site limit.
  if(bytes>384*1024*1024)throw Error("HQ baked release exceeds 384 MiB budget");
  return {count:34,bytes,rawBytes};
}
export function hqBakedAssetsPlugin(directory,bodyManifest){
  verifyHqBakedDirectory(directory,bodyManifest);
  const files=new Map(readdirSync(directory).map(name=>[name,readFileSync(join(directory,name))]));
  return {name:"dsm-hq-baked-anatomy",generateBundle(){
    for(const [name,source] of files)this.emitFile({type:"asset",fileName:HQ_ANATOMY_PATH+name,source});
  }};
}
export function verifyHqBakedDeployment(dist,required=false){
  const dir=join(dist,HQ_ANATOMY_PATH);
  if(!existsSync(dir)){if(required)throw Error("Required baked anatomy release missing");return null;}
  const bodyManifest=JSON.parse(readFileSync(join(dist,"assets/models/hq-hero-preview/hq-heroes.draft-manifest.json"),"utf8"));
  return verifyHqBakedDirectory(dir,bodyManifest);
}
