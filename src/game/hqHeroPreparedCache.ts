import type {HqAnatomicalSource,HqPreparedAnatomical} from "./hqHeroAnatomicalPreparation.ts";
import type {HqAnatomicalAsset,HqOralAsset} from "./hqHeroAnatomicalHead.ts";
type Result={prepared:HqPreparedAnatomical;workerMs:number;source:"baked"|"worker";decodeMs:number;bakeError?:string};
type Entry<T>={promise:Promise<T>;bytes:number|null};
/** Bounded completed payloads; a failed preparation is never cached. */
export class HqPreparedPayloadCache<T>{
  private readonly entries=new Map<string,Entry<T>>();
  private readonly maxEntries:number;
  private readonly maxBytes:number;
  private readonly sizeOf:(value:T)=>number;
  constructor(maxEntries:number,maxBytes:number,sizeOf:(value:T)=>number){
    this.maxEntries=maxEntries;this.maxBytes=maxBytes;this.sizeOf=sizeOf;
  }
  get(key:string,load:()=>Promise<T>){
    let entry=this.entries.get(key);
    const status=entry?(entry.bytes===null?"pending-hit":"hit"):"miss";
    if(entry){this.entries.delete(key);this.entries.set(key,entry);}
    else{
      entry={promise:Promise.resolve().then(load),bytes:null};this.entries.set(key,entry);
      const current=entry;
      void current.promise.then(result=>{
        if(this.entries.get(key)===current){current.bytes=this.sizeOf(result);this.trim();}
      },()=>{if(this.entries.get(key)===current)this.entries.delete(key);});
    }
    return {promise:entry.promise,status};
  }
  private trim(){
    const ready=[...this.entries].filter(([,e])=>e.bytes!==null);
    let bytes=ready.reduce((sum,[,e])=>sum+(e.bytes??0),0),count=ready.length;
    for(const [key,e] of ready){
      if(count<=this.maxEntries&&bytes<=this.maxBytes)break;
      this.entries.delete(key);count--;bytes-=e.bytes??0;
    }
  }
}
const cache=new HqPreparedPayloadCache<Result>(8,128*1024*1024,result=>bytesOf(result.prepared));
let worker:Worker|null=null,nextId=0;
const pending=new Map<number,{resolve:(value:Result)=>void;reject:(reason:Error)=>void}>();
function reset(error:Error){
  worker?.terminate();worker=null;
  for(const request of pending.values())request.reject(error);
  pending.clear();
}
function getWorker(){
  if(worker)return worker;
  const instance=new Worker(new URL("./hqHeroAnatomicalWorker.ts",import.meta.url),{type:"module"});
  instance.onmessage=(event:MessageEvent<{id:number;prepared?:HqPreparedAnatomical;workerMs?:number;source?:"baked"|"worker";decodeMs?:number;bakeError?:string;error?:string}>)=>{
    const row=event.data,request=pending.get(row.id);if(!request)return;pending.delete(row.id);
    if(row.prepared&&typeof row.workerMs==="number"&&row.source&&typeof row.decodeMs==="number")request.resolve({prepared:row.prepared,workerMs:row.workerMs,source:row.source,decodeMs:row.decodeMs,bakeError:row.bakeError});
    else request.reject(Error(row.error??"Invalid anatomy worker result"));
  };
  instance.onerror=event=>{event.preventDefault();if(worker===instance)reset(Error(event.message||"Anatomy worker failed"));};
  instance.onmessageerror=()=>{if(worker===instance)reset(Error("Anatomy worker message failed"));};
  worker=instance;return instance;
}
function bytesOf(value:unknown,seen=new Set<object>()):number{
  if(typeof value==="number")return 8;
  if(typeof value==="string")return value.length*2;
  if(!value||typeof value!=="object"||seen.has(value))return 0;
  seen.add(value);
  if(ArrayBuffer.isView(value))return value.byteLength;
  if(Array.isArray(value)&&value.length>0&&typeof value[0]==="number")return value.length*8;
  return Object.values(value).reduce((sum:number,v)=>sum+bytesOf(v,seen),0);
}
function request(bodyUrl:string,source:HqAnatomicalSource,asset:HqAnatomicalAsset,oral:HqOralAsset){
  return new Promise<Result>((resolve,reject)=>{
    const id=++nextId;
    try{
      const instance=getWorker();pending.set(id,{resolve,reject});
      // Source buffers belong to the shared GLB; clone, never transfer them.
      instance.postMessage({id,bodyUrl,source,asset,oral});
    }catch(error){pending.delete(id);reject(error);}
  });
}
/** Page-lifetime CPU cache, shared across Shop, Dungeon and Combat scenes.
 * The key includes the content-addressed body GLB and canonical portrait.
 * Pending requests coalesce; completed entries are LRU/byte bounded. */
export async function prepareHqRuntimeHead(bodyUrl:string,source:HqAnatomicalSource,asset:HqAnatomicalAsset,oral:HqOralAsset){
  const key=bodyUrl+"|"+source.body+"|"+source.headIndex+"|"+asset.portrait;
  const start=performance.now();
  const entry=cache.get(key,()=>request(bodyUrl,source,asset,oral));
  const result=await entry.promise;
  return {...result,cache:entry.status,waitMs:performance.now()-start};
}
