import type {HqAnatomicalSource,HqPreparedAnatomical} from "./hqHeroAnatomicalPreparation.ts";
import type {HqAnatomicalAsset,HqOralAsset} from "./hqHeroAnatomicalHead.ts";
type Result={prepared:HqPreparedAnatomical;workerMs:number};
type Entry={promise:Promise<Result>;bytes:number|null};
const cache=new Map<string,Entry>();
const MAX_ENTRIES=8,MAX_BYTES=128*1024*1024;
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
  instance.onmessage=(event:MessageEvent<{id:number;prepared?:HqPreparedAnatomical;workerMs?:number;error?:string}>)=>{
    const row=event.data,request=pending.get(row.id);if(!request)return;pending.delete(row.id);
    if(row.prepared&&typeof row.workerMs==="number")request.resolve({prepared:row.prepared,workerMs:row.workerMs});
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
function trim(){
  const ready=[...cache].filter(([,e])=>e.bytes!==null);
  let bytes=ready.reduce((sum,[,e])=>sum+(e.bytes??0),0),count=ready.length;
  for(const [key,e] of ready){
    if(count<=MAX_ENTRIES&&bytes<=MAX_BYTES)break;
    cache.delete(key);count--;bytes-=e.bytes??0;
  }
}
function request(source:HqAnatomicalSource,asset:HqAnatomicalAsset,oral:HqOralAsset){
  return new Promise<Result>((resolve,reject)=>{
    const id=++nextId;
    try{
      const instance=getWorker();pending.set(id,{resolve,reject});
      // Source buffers belong to the shared GLB; clone, never transfer them.
      instance.postMessage({id,source,asset,oral});
    }catch(error){pending.delete(id);reject(error);}
  });
}
/** Page-lifetime CPU cache, shared across Shop, Dungeon and Combat scenes.
 * The key includes the content-addressed body GLB and canonical portrait.
 * Pending requests coalesce; completed entries are LRU/byte bounded. */
export async function prepareHqRuntimeHead(bodyUrl:string,source:HqAnatomicalSource,asset:HqAnatomicalAsset,oral:HqOralAsset){
  const key=bodyUrl+"|"+source.body+"|"+source.headIndex+"|"+asset.portrait;
  const start=performance.now();
  let entry=cache.get(key);
  const status=entry?(entry.bytes===null?"pending-hit":"hit"):"miss";
  if(entry){cache.delete(key);cache.set(key,entry);}
  else{
    entry={promise:request(source,asset,oral),bytes:null};cache.set(key,entry);
    const current=entry;
    void current.promise.then(result=>{
      if(cache.get(key)===current){current.bytes=bytesOf(result.prepared);trim();}
    },()=>{if(cache.get(key)===current)cache.delete(key);});
  }
  const result=await entry.promise;
  return {...result,cache:status,waitMs:performance.now()-start};
}
