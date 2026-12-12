import {prepareHqAnatomical,hqPreparedTransfers,type HqAnatomicalSource} from "./hqHeroAnatomicalPreparation.ts";
import {decodeHqBaked,decodeHqBakedTransport,hqAnatomicalSourceSignature,parseHqBakedManifest,validateHqBakedPayload} from "./hqHeroBakedCodec.ts";
import type {HqAnatomicalAsset,HqOralAsset} from "./hqHeroAnatomicalHead.ts";
type Request={id:number;bodyUrl:string;source:HqAnatomicalSource;asset:HqAnatomicalAsset;oral:HqOralAsset};
const port=self as unknown as {onmessage:((event:MessageEvent<Request>)=>void)|null;postMessage(message:unknown,transfer?:Transferable[]):void};
const manifests=new Map<string,Promise<ReturnType<typeof parseHqBakedManifest>>>();
async function baked(data:Request){
  const bodyUrl=new URL(data.bodyUrl,self.location.origin+"/"),url=new URL("../hq-anatomy/manifest.json",bodyUrl).href;
  let manifest=manifests.get(url);
  if(!manifest){
    manifest=fetch(url,{cache:"no-cache"}).then(async response=>{
      if(!response.ok)throw Error("Baked manifest unavailable "+response.status);
      return parseHqBakedManifest(await response.json());
    });
    manifests.set(url,manifest);
  }
  const row=(await manifest).get(data.asset.portrait);
  if(!row||row.body!==data.source.body||row.bodyFile!==bodyUrl.pathname.split("/").pop()||row.sourceSignature!==await hqAnatomicalSourceSignature(data.source))throw Error("Baked rig signature mismatch");
  const response=await fetch(new URL(row.file,url));
  if(!response.ok)throw Error("Baked payload unavailable "+response.status);
  const downloaded=await response.arrayBuffer(),decodeStarted=performance.now();
  let raw:ArrayBuffer;
  try{raw=await decodeHqBakedTransport(downloaded,row);}
  catch(error){throw Error(String(error)+"; URL="+response.url+"; encoding="+response.headers.get("content-encoding")+"; type="+response.headers.get("content-type")+"; content-length="+response.headers.get("content-length"));}
  return {prepared:validateHqBakedPayload(decodeHqBaked(raw),row,data.source.headIndex),decodeMs:performance.now()-decodeStarted};
}
port.onmessage=({data})=>{void (async()=>{
  try{
    let bakeError:string|undefined;
    try{
      const result=await baked(data);
      port.postMessage({id:data.id,...result,source:"baked",workerMs:0},hqPreparedTransfers(result.prepared));
      return;
    }catch(error){bakeError=String(error);}
    // Development, corrupt/missing deployment or older cached asset: retain
    // worker preparation, never calculate the anatomy on the game thread.
    const start=performance.now(),prepared=prepareHqAnatomical(data.source,data.asset,data.oral);
    port.postMessage({id:data.id,prepared,source:"worker",workerMs:performance.now()-start,decodeMs:0,bakeError},hqPreparedTransfers(prepared));
  }catch(error){port.postMessage({id:data.id,error:String(error)});}
})();};
