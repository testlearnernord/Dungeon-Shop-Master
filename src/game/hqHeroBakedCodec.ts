import type {HqAnatomicalSource,HqPreparedAnatomical} from "./hqHeroAnatomicalPreparation.ts";
export const HQ_BAKED_SCHEMA=1;
export const HQ_BAKED_PATH="assets/models/hq-anatomy/";
export const HQ_BAKED_MANIFEST="manifest.json";
const MAGIC=0x31415148; // HQA1, little endian
const MAX_RAW=96*1024*1024;
type Numeric=Float32Array|Float64Array|Uint16Array|Uint32Array;
type Kind="f32"|"f64"|"u16"|"u32"|"array";
type Slot={kind:Kind;offset:number;length:number};
const widths:Record<Kind,number>={f32:4,f64:8,u16:2,u32:4,array:8};
const align8=(n:number)=>Math.ceil(n/8)*8;
const littleEndian=new Uint8Array(new Uint16Array([1]).buffer)[0]===1;
function numericKind(v:unknown):Kind|null{
  if(v instanceof Float32Array)return "f32";
  if(v instanceof Float64Array)return "f64";
  if(v instanceof Uint16Array)return "u16";
  if(v instanceof Uint32Array)return "u32";
  return Array.isArray(v)&&v.length>=128&&v.every(n=>typeof n==="number"&&Number.isFinite(n))?"array":null;
}
/** Lossless mesh/morph buffer format. Plain numeric arrays remain plain arrays
 * after decoding, preserving the existing geometry and diagnostic contracts. */
export function encodeHqBaked(value:unknown):Uint8Array<ArrayBuffer>{
  if(!littleEndian)throw Error("Unsupported anatomy byte order");
  const slots:Slot[]=[],buffers:Numeric[]=[],seen=new Map<object,number>();
  let cursor=0;
  const json=JSON.stringify(value,(_key,v:unknown)=>{
    const kind=numericKind(v);
    if(kind){
      const object=v as object,existing=seen.get(object);
      if(existing!==undefined)return {$hqBuffer:existing};
      const data:Numeric=kind==="array"?Float64Array.from(v as number[]):v as Numeric;
      const id=slots.length;seen.set(object,id);cursor=align8(cursor);
      slots.push({kind,offset:cursor,length:data.length});buffers.push(data);cursor+=data.byteLength;
      return {$hqBuffer:id};
    }
    if(typeof v==="number"&&!Number.isFinite(v))throw Error("Nonfinite baked metadata");
    if(typeof v==="function")throw Error("Nonserializable baked metadata");
    return v;
  });
  const header=new TextEncoder().encode(JSON.stringify({schema:HQ_BAKED_SCHEMA,slots,json}));
  const start=align8(8+header.length),size=start+cursor;
  if(size>MAX_RAW)throw Error("Anatomy payload exceeds decoded byte budget");
  const out=new Uint8Array(size),view=new DataView(out.buffer);
  view.setUint32(0,MAGIC,true);view.setUint32(4,header.length,true);out.set(header,8);
  slots.forEach((s,i)=>out.set(new Uint8Array(buffers[i].buffer,buffers[i].byteOffset,buffers[i].byteLength),start+s.offset));
  return out;
}
export function decodeHqBaked(buffer:ArrayBuffer):unknown{
  if(!littleEndian||buffer.byteLength<16||buffer.byteLength>MAX_RAW)throw Error("Invalid baked payload size");
  const view=new DataView(buffer),size=view.getUint32(4,true),start=align8(8+size);
  if(view.getUint32(0,true)!==MAGIC||size<2||start>buffer.byteLength)throw Error("Invalid baked header");
  const header=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(new Uint8Array(buffer,8,size))) as {schema:number;slots:Slot[];json:string};
  if(header.schema!==HQ_BAKED_SCHEMA||!Array.isArray(header.slots)||header.slots.length>2000||typeof header.json!=="string")throw Error("Unsupported baked schema");
  let previous=0;
  const slots=header.slots.map(s=>{
    const width=widths[s.kind];
    if(!width||!Number.isSafeInteger(s.length)||s.length<0||!Number.isSafeInteger(s.offset)||s.offset!==align8(previous)||start+s.offset+s.length*width>buffer.byteLength)throw Error("Invalid baked buffer");
    previous=s.offset+s.length*width;
    const offset=start+s.offset;
    // Private standalone buffers are transferable to the main thread.
    const bytes=buffer.slice(offset,offset+s.length*width);
    switch(s.kind){
      case "f32":return new Float32Array(bytes);
      case "f64":return new Float64Array(bytes);
      case "u16":return new Uint16Array(bytes);
      case "u32":return new Uint32Array(bytes);
      case "array":return Array.from(new Float64Array(bytes));
    }
  });
  if(start+previous!==buffer.byteLength)throw Error("Unexpected trailing baked bytes");
  return JSON.parse(header.json,(_key,v:unknown)=>{
    if(v&&typeof v==="object"&&Object.hasOwn(v,"$hqBuffer")){
      const id=(v as {$hqBuffer:number}).$hqBuffer;
      if(!Number.isInteger(id)||id<0||id>=slots.length)throw Error("Invalid baked buffer reference");
      return slots[id];
    }
    return v;
  });
}
export async function hqSha256(buffer:ArrayBuffer){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer)),n=>n.toString(16).padStart(2,"0")).join("");
}
/** Exact rig compatibility: compare the bind-space data actually exposed by
 * Babylon, not only the filename or glTF vertex count. */
export async function hqAnatomicalSourceSignature(source:HqAnatomicalSource){
  const arrays=[source.positions,source.normals,source.joints,source.weights,source.indices];
  const bytes=new ArrayBuffer(28+arrays.reduce((n,a)=>n+a.length*4,0)),v=new DataView(bytes);
  v.setUint32(0,source.body==="male"?1:0,true);v.setUint32(4,source.headIndex,true);
  let offset=28;
  arrays.forEach((a,i)=>{
    v.setUint32(8+i*4,a.length,true);
    for(let n=0;n<a.length;n++,offset+=4){
      if(!Number.isFinite(a[n]))throw Error("Nonfinite rig source");
      if(i===4)v.setUint32(offset,a[n],true);else v.setFloat32(offset,a[n],true);
    }
  });
  return hqSha256(bytes);
}
export type HqBakedEntry=Readonly<{portrait:number;body:"female"|"male";bodyFile:string;sourceSignature:string;file:string;sha256:string;rawSha256:string;bytes:number;rawBytes:number}>;
export function parseHqBakedManifest(value:unknown):ReadonlyMap<number,HqBakedEntry>{
  const m=value as {schema:number;entries:HqBakedEntry[]}|null;
  if(!m||m.schema!==HQ_BAKED_SCHEMA||!Array.isArray(m.entries)||m.entries.length!==34)throw Error("Invalid baked roster manifest");
  const entries=new Map<number,HqBakedEntry>();
  for(const e of m.entries){
    if(!Number.isSafeInteger(e.portrait)||e.portrait<26||e.portrait>88||entries.has(e.portrait)||!["female","male"].includes(e.body)||
      !/^(female|male)-hq-draft-[a-f0-9]{16}\.glb$/.test(e.bodyFile)||!e.bodyFile.startsWith(e.body+"-")||
      !/^[a-f0-9]{64}$/.test(e.sourceSignature)||!/^[a-f0-9]{64}$/.test(e.sha256)||!/^[a-f0-9]{64}$/.test(e.rawSha256)||
      e.file!=="portrait-"+e.portrait+"-"+e.sha256.slice(0,16)+".hqa.bin"||
      !Number.isSafeInteger(e.bytes)||e.bytes<=0||e.bytes>24*1024*1024||!Number.isSafeInteger(e.rawBytes)||e.rawBytes<=0||e.rawBytes>MAX_RAW)throw Error("Invalid baked roster entry");
    entries.set(e.portrait,e);
  }
  return entries;
}
export function validateHqBakedPayload(value:unknown,entry:HqBakedEntry,headIndex:number):HqPreparedAnatomical{
  const p=value as HqPreparedAnatomical|null;
  if(!p||p.portrait!==entry.portrait||p.body!==entry.body||p.headIndex!==headIndex||!p.meshes?.head||!p.meshes?.body||!p.meshes?.brows||!p.meshes?.lashes||!p.meshes?.["eye-0"]||!p.meshes?.["eye-1"]||
     !p.morphs||p.morphs.head?.length!==37||p.morphs.brows?.length!==37||p.morphs.lashes?.length!==37||
     !p.fit||!p.groom||!p.mouth||!Array.isArray(p.bilateral)||p.bilateral.length!==20)throw Error("Invalid baked anatomy inventory");
  if(p.groom.headwear!==!!p.meshes.headwear||p.groom.headwear!==!!p.groom.report.headwearShape)throw Error("Invalid baked headwear module");
  if(p.groom.headwear){
    if(p.groom.report.headwear==="hood"&&p.groom.report.headwearShape?.hoodSilhouette?.version!=="open-neck-v2")throw Error("Missing baked open-neck hood geometry");
    const h=p.groom.report.coveredHair;
    if(!h||!p.meshes.hair||h.retainedContactTriangles!==0||h.retainedVertices!==p.meshes.hair.positions.length/3||h.retainedTriangles!==p.meshes.hair.indices.length/3)throw Error("Missing baked covered hair clearance");
  }
  for(const mesh of Object.values(p.meshes)){
    if(!(mesh.positions instanceof Float32Array)||!(mesh.normals instanceof Float32Array)||mesh.normals.length!==mesh.positions.length||
      !(mesh.indices instanceof Uint16Array||mesh.indices instanceof Uint32Array)||!(mesh.colors instanceof Float32Array)||
      mesh.colors.length!==mesh.positions.length/3*4||!(mesh.matricesIndices instanceof Float32Array)||!(mesh.matricesWeights instanceof Float32Array)||
      mesh.matricesIndices.length!==mesh.colors.length||mesh.matricesWeights.length!==mesh.colors.length)throw Error("Invalid baked mesh buffers");
  }
  for(const [part,targets] of Object.entries(p.morphs))for(const t of targets){
    if(!p.meshes[part]||!(t.positions instanceof Float32Array)||!(t.normals instanceof Float32Array)||t.positions.length!==p.meshes[part].positions.length||t.normals.length!==t.positions.length)throw Error("Invalid baked morph buffers");
  }
  return p;
}

/** Verify both transport and decoded content. Some HTTP servers transparently
 * decode gzip; accept raw HQA1 only when its own exact digest matches. */
export async function decodeHqBakedTransport(buffer:ArrayBuffer,row:Pick<HqBakedEntry,"bytes"|"rawBytes"|"sha256"|"rawSha256">):Promise<ArrayBuffer>{
  if(row.rawBytes<=0||row.rawBytes>MAX_RAW||!Number.isSafeInteger(row.rawBytes))throw Error("Invalid declared baked size");
  const actual=new Uint8Array(buffer);
  let raw:ArrayBuffer;
  if(actual[0]===31&&actual[1]===139){
    if(buffer.byteLength!==row.bytes||await hqSha256(buffer)!==row.sha256)throw Error("Baked compressed digest mismatch: received "+buffer.byteLength+", expected "+row.bytes);
    const reader=new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const output=new Uint8Array(row.rawBytes);let offset=0;
    try{for(;;){const step=await reader.read();if(step.done)break;if(offset+step.value.length>output.length)throw Error("Baked payload exceeds declared size");output.set(step.value,offset);offset+=step.value.length;}}
    finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
    if(offset!==output.length)throw Error("Baked payload decoded size mismatch");
    raw=output.buffer;
  }else if(buffer.byteLength>=4&&new DataView(buffer).getUint32(0,true)===MAGIC){raw=buffer;}
  else throw Error("Unexpected baked transport bytes: received "+buffer.byteLength+", expected compressed "+row.bytes+" or raw "+row.rawBytes);
  if(raw.byteLength!==row.rawBytes||await hqSha256(raw)!==row.rawSha256)throw Error("Baked raw digest mismatch: received "+raw.byteLength+", expected "+row.rawBytes);
  return raw;
}
