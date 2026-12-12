import {HqPreparedPayloadCache} from "./hqHeroPreparedCache.ts";
import {hqSha256} from "./hqHeroBakedCodec.ts";

/** Immutable embedded GLB transport only; never share GPU resources or
 * Babylon scene objects. Content-addressed URLs retain exact source bytes. */
export const HQ_GLB_BYTE_BUDGET=32*1024*1024;
const glbs=new HqPreparedPayloadCache<Uint8Array>(10,HQ_GLB_BYTE_BUDGET,value=>value.byteLength);
export function validateHqGlbBytes(bytes:Uint8Array):Uint8Array{
  if(bytes.byteLength<20||bytes.byteLength>HQ_GLB_BYTE_BUDGET)throw Error("Invalid HQ GLB size");
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.byteLength)throw Error("Invalid HQ GLB header");
  return bytes;
}
export async function hqRuntimeGlbBytes(url:string){
  const absolute=new URL(url,location.href);
  if(absolute.origin!==location.origin||!/-[a-f0-9]{16}\.glb$/.test(absolute.pathname))throw Error("Noncanonical HQ GLB URL");
  const entry=glbs.get(absolute.href,async()=>{
    const response=await fetch(absolute,{cache:"force-cache"});
    if(!response.ok)throw Error("HQ GLB request failed "+response.status);
    const declared=Number(response.headers.get("content-length"));
    if(declared>HQ_GLB_BYTE_BUDGET)throw Error("HQ GLB exceeds byte budget");
    const buffer=await response.arrayBuffer();
    const bytes=validateHqGlbBytes(new Uint8Array(buffer));
    const expected=absolute.pathname.slice(-20,-4);
    if(!(await hqSha256(buffer)).startsWith(expected))throw Error("HQ GLB content hash mismatch");
    return bytes;
  });
  return {bytes:await entry.promise,cache:entry.status};
}

/** One main-thread actor-construction slice at a time. Yield before each
 * slice, including in throttled tabs. A cancelled queued actor does no work. */
let tail:Promise<unknown>=Promise.resolve();
function nextPaint():Promise<void>{
  return new Promise(resolve=>{
    if(typeof requestAnimationFrame!=="function"||typeof document==="undefined"||document.hidden){setTimeout(resolve,0);return;}
    let done=false,frame=0;
    const finish=()=>{if(done)return;done=true;clearTimeout(timer);cancelAnimationFrame(frame);resolve();};
    const timer=setTimeout(finish,80);
    frame=requestAnimationFrame(()=>setTimeout(finish,0));
  });
}
export function hqActorLoadStage<T>(signal:AbortSignal,work:()=>T|Promise<T>):Promise<T>{
  const task=tail.then(async()=>{
    if(signal.aborted)throw Error("HQ actor stage cancelled");
    await nextPaint();
    if(signal.aborted)throw Error("HQ actor stage cancelled");
    return work();
  });
  tail=task.then(()=>{},()=>{});return task;
}

/** A single dormant selected-detail actor. Take the desired actor before
 * parking the outgoing one so A/B/A switching actually reuses A. */
export class HqLastDetail<T>{
  private row:{key:string;value:T}|null=null;
  private readonly release:(value:T)=>void;
  constructor(release:(value:T)=>void){this.release=release;}
  get count(){return this.row?1:0;}
  take(key:string):T|undefined{
    if(this.row?.key!==key)return undefined;
    const value=this.row.value;this.row=null;return value;
  }
  put(key:string,value:T){this.clear();this.row={key,value};}
  clear(){const row=this.row;this.row=null;if(row)this.release(row.value);}
}
export function hqDetailIdentityKey(identity:{id:string;name:string|null}){return JSON.stringify([identity.id,identity.name]);}
