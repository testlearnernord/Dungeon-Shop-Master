/** #488 offline candidate generation. No runtime asset or visual approval. */
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync} from "node:fs";
import {resolve,relative,isAbsolute} from "node:path";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
function parseGlb(bytes,decode) {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==bytes.length)throw Error("Invalid GLB header");
  let json,bin;
  for(let offset=12;offset<bytes.length;){
    if(offset+8>bytes.length)throw Error("Truncated chunk header");
    const length=view.getUint32(offset,true),type=view.getUint32(offset+4,true);
    if(length%4||offset+8+length>bytes.length)throw Error("Invalid GLB chunk");
    const data=bytes.subarray(offset+8,offset+8+length);
    if(type===0x4e4f534a){if(json||offset!==12)throw Error("Duplicate/misplaced JSON");json=JSON.parse(decode(data));}
    if(type===0x004e4942){if(bin)throw Error("Duplicate BIN");bin=data;}
    offset+=8+length;
  }
  if(!json||!bin||json.buffers?.length!==1||json.buffers[0].uri||json.buffers[0].byteLength>bin.length)throw Error("Expected embedded GLB");
  return {json,bin};
}

function packGlb(json,parts,encode) {
  const length=parts.reduce((s,p)=>s+p.length,0);
  json.buffers[0].byteLength=length;
  const raw=encode(JSON.stringify(json)),jsonLength=(raw.length+3)&~3,binLength=(length+3)&~3;
  const out=new Uint8Array(28+jsonLength+binLength),v=new DataView(out.buffer);
  v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,out.length,true);
  v.setUint32(12,jsonLength,true);v.setUint32(16,0x4e4f534a,true);
  out.fill(32,20,20+jsonLength);out.set(raw,20);
  v.setUint32(20+jsonLength,binLength,true);v.setUint32(24+jsonLength,0x004e4942,true);
  let cursor=28+jsonLength;for(const p of parts){out.set(p,cursor);cursor+=p.length;}
  return out;
}

function floatTrack(glb,index,components){
  const a=glb.json.accessors[index],v=glb.json.bufferViews[a?.bufferView];
  const type={1:"SCALAR",3:"VEC3",4:"VEC4"}[components];
  if(!a||!v||a.type!==type||a.componentType!==5126||a.sparse||v.buffer!==0||a.count<1)throw Error("Unsupported track accessor "+index);
  const offset=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??components*4;
  if(stride<components*4||offset<0||offset+(a.count-1)*stride+components*4>(v.byteOffset??0)+v.byteLength||(v.byteOffset??0)+v.byteLength>glb.json.buffers[0].byteLength)throw Error("Track out of bounds "+index);
  const data=new DataView(glb.bin.buffer,glb.bin.byteOffset,glb.bin.byteLength),out=new Float32Array(a.count*components);
  for(let k=0;k<a.count;k++)for(let q=0;q<components;q++){const value=data.getFloat32(offset+k*stride+q*4,true);if(!Number.isFinite(value))throw Error("Nonfinite track");out[k*components+q]=value;}
  return out;
}

function qnorm(q){const l=Math.hypot(...q);if(!Number.isFinite(l)||l<1e-12)throw Error("Invalid quaternion");return q.map(x=>x/l)}

function qinv(q){return [-q[0],-q[1],-q[2],q[3]]}

function qmul(a,b){const [x,y,z,w]=a,[X,Y,Z,W]=b;return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z]}

function qvec(q,v){return qmul(qmul(q,[...v,0]),qinv(q)).slice(0,3)}

function rig(glb){
  const nodes=glb.json.nodes,skin=glb.json.skins[0],parents=Array(nodes.length).fill(null),map=new Map(),restWorld=new Map();
  for(let i=0;i<nodes.length;i++)for(const child of nodes[i].children??[]){if(parents[child]!==null)throw Error("Multiple parents");parents[child]=i;}
  function rotation(i){if(i===null)return [0,0,0,1];if(restWorld.has(i))return restWorld.get(i);if(nodes[i].matrix)throw Error("Matrix node unsupported");const q=qnorm(qmul(rotation(parents[i]),qnorm(nodes[i].rotation??[0,0,0,1])));restWorld.set(i,q);return q;}
  for(const index of skin.joints){const n=nodes[index];if(map.has(n.name))throw Error("Duplicate joint name");map.set(n.name,{index,name:n.name,parent:parents[index]===null?null:nodes[parents[index]].name,rotation:qnorm(n.rotation??[0,0,0,1]),translation:n.translation??[0,0,0],scale:n.scale??[1,1,1],world:rotation(index),parentWorld:rotation(parents[index])});}
  return map;
}

function restTransfer(source,destination,rotation){
  // Conjugate the local animation delta through the common global rest axes.
  // This is a deterministic candidate, not an IK solution or artistic approval.
  const delta=qmul(qinv(source.rotation),qnorm(rotation));
  const basis=qmul(qinv(destination.world),source.world);
  return qnorm(qmul(destination.rotation,qmul(qmul(basis,delta),qinv(basis))));
}

function makeCandidates(targetBody,sourceBodies,glbs,audit,encode){
  const target=glbs[targetBody],json=JSON.parse(JSON.stringify(target.json)),parts=[target.bin],targetRig=rig(target),sourceBody=sourceBodies.find(x=>x!==targetBody),source=glbs[sourceBody],sourceRig=rig(source);
  if(sourceRig.size!==targetRig.size)throw Error("Joint counts differ");
  for(const [name,j] of sourceRig){const t=targetRig.get(name);if(!t||j.parent!==t.parent)throw Error("Unmapped joint "+name);}
  const hips="mixamorig:Hips",sourceHip=sourceRig.get(hips),targetHip=targetRig.get(hips);
  const hipRatio=targetHip.translation[1]/sourceHip.translation[1];
  if(!Number.isFinite(hipRatio)||hipRatio<=0)throw Error("Invalid hips scale");
  // For these two audited exports, both hip parents are identity-scale armatures.
  for(const g of [source,target]){
    const p=g.json.nodes.find(n=>n.children?.includes(g.json.nodes.findIndex(n=>n.name===hips)));
    if(!p||p.matrix||(p.scale??[1,1,1]).some(x=>Math.abs(x-1)>1e-5))throw Error("Unsupported armature scale");
  }
  let cursor=target.bin.length;
  function addTrack(values,components){
    const data=new Uint8Array(values.length*4),v=new DataView(data.buffer);
    for(let i=0;i<values.length;i++)v.setFloat32(i*4,values[i],true);
    if(cursor%4)throw Error("Unaligned candidate track");
    const view=json.bufferViews.length;json.bufferViews.push({buffer:0,byteOffset:cursor,byteLength:data.length});parts.push(data);cursor+=data.length;
    const acc=json.accessors.length,entry={bufferView:view,componentType:5126,count:values.length/components,type:{1:"SCALAR",3:"VEC3",4:"VEC4"}[components]};
    if(components===1){entry.min=[values[0]];entry.max=[values[values.length-1]];}
    json.accessors.push(entry);return acc;
  }
  const timeMap=new Map(),candidateRecords=[];
  const own=audit.bodies.find(b=>b.body===targetBody),other=audit.bodies.find(b=>b.body===sourceBody);
  json.animations=target.json.animations.map((a,i)=>{
    const clip=own.clips[i];if(a.name!==clip.name)throw Error("Native provenance mismatch");
    candidateRecords.push({id:clip.id,sourceBody:targetBody,index:i,mode:"native",duration:clip.duration});
    return {...a,name:clip.id,extras:{...a.extras,sourceName:a.name,sourceBody:targetBody,sourceIndex:i,mode:"native"}};
  });
  let maxDiscardedNonRootTranslation=0,maxSourceScaleDeviation=0,convertedKeys=0;
  for(const [index,a] of source.json.animations.entries()){
    const clip=other.clips[index];if(a.name!==clip.name)throw Error("Cross provenance mismatch");
    const channels=[],samplers=[];
    for(const c of a.channels){
      const name=source.json.nodes[c.target.node].name,p=c.target.path,s=sourceRig.get(name),t=targetRig.get(name),sampler=a.samplers[c.sampler],interpolation=sampler.interpolation??"LINEAR",components=p==="rotation"?4:3;
      if(!s||!t||!["rotation","translation","scale"].includes(p)||!["LINEAR","STEP"].includes(interpolation))throw Error("Unresolved track "+name+"/"+p);
      const times=floatTrack(source,sampler.input,1),values=floatTrack(source,sampler.output,components);
      if(values.length!==times.length*components)throw Error("Key count mismatch");
      const converted=new Float32Array(values.length);let prev;
      for(let k=0;k<times.length;k++){
        const from=Array.from(values.subarray(k*components,(k+1)*components));let to;
        if(p==="rotation"){
          to=restTransfer(s,t,from);
          if(prev&&prev.reduce((d,x,i)=>d+x*to[i],0)<0)to=to.map(x=>-x);
          prev=to;
        }else if(p==="translation"){
          const delta=from.map((x,i)=>x-s.translation[i]);
          if(name===hips){
            const parentBasis=qmul(qinv(t.parentWorld),s.parentWorld);
            to=qvec(parentBasis,delta).map((x,i)=>t.translation[i]+hipRatio*x);
          }else{
            const deviation=Math.hypot(...delta);
            maxDiscardedNonRootTranslation=Math.max(maxDiscardedNonRootTranslation,deviation);
            if(deviation>1e-4)throw Error("Meaningful non-root translation requires explicit policy: "+clip.id+" "+name);
            to=t.translation;
          }
        }else{
          const ratios=from.map((x,i)=>x/s.scale[i]);
          maxSourceScaleDeviation=Math.max(maxSourceScaleDeviation,...ratios.map(x=>Math.abs(x-1)));
          if(ratios.some(x=>!Number.isFinite(x)||x<=0))throw Error("Invalid scale ratio");
          to=ratios.map((x,i)=>t.scale[i]*x);
        }
        if(!to.every(Number.isFinite))throw Error("Nonfinite retarget output");
        converted.set(to,k*components);
      }
      convertedKeys+=times.length;
      let input=timeMap.get(sampler.input);
      if(input===undefined){input=addTrack(times,1);timeMap.set(sampler.input,input);}
      const output=addTrack(converted,components),si=samplers.length;
      samplers.push({input,output,interpolation});
      channels.push({sampler:si,target:{node:t.index,path:p}});
    }
    json.animations.push({name:clip.id,channels,samplers,extras:{sourceName:a.name,sourceBody,sourceIndex:index,mode:"rest-axis-candidate"}});
    candidateRecords.push({id:clip.id,sourceBody,index,mode:"rest-axis-candidate",duration:clip.duration});
  }
  return {bytes:packGlb(json,parts,encode),stats:{targetBody,hipRatio,maxDiscardedNonRootTranslation,maxSourceScaleDeviation,convertedKeys,clips:candidateRecords}};
}

function validateCandidates(output,original,source,audit,targetBody,decode){
  const loaded=parseGlb(output,decode),j=loaded.json,base=original.json,expected=audit.bodies.flatMap(x=>x.clips),expectedById=new Map(expected.map(x=>[x.id,x]));
  function assert(c,m){if(!c)throw Error(targetBody+": "+m)}
  for(const key of ["nodes","skins","meshes","materials","textures","images","scenes"])assert(JSON.stringify(j[key])===JSON.stringify(base[key]),"changed target "+key);
  assert(original.bin.every((v,i)=>loaded.bin[i]===v),"original binary prefix changed");
  assert(j.animations.length===expected.length,"candidate count");
  const ids=new Set(),jointSet=new Set(j.skins[0].joints),targetRig=rig(loaded),originRig=rig(source);
  let maxCrossQuaternionError=0,maxCrossNonRootTranslationError=0,allChannels=0;
  for(const a of j.animations){
    const clip=expectedById.get(a.name);assert(clip&&!ids.has(a.name),"missing/duplicate provenance");ids.add(a.name);
    const native=a.extras.mode==="native";
    assert(a.extras.sourceName===clip.name&&a.extras.sourceIndex===clip.index&&a.extras.sourceBody===clip.id.split("-")[0],"source mismatch");
    const raw=(native?original:source).json.animations[clip.index];
    const rawGlb=native?original:source;
    assert(a.channels.length===clip.channelCount&&a.channels.length===raw.channels.length,"channel count mismatch");
    const seen=new Set();let start=Infinity,end=-Infinity;
    for(const [ci,c] of a.channels.entries()){
      const n=j.nodes[c.target.node],p=c.target.path,s=a.samplers[c.sampler],rawChannel=raw.channels[ci],rawSampler=raw.samplers[rawChannel.sampler],key=n.name+"/"+p;
      assert(jointSet.has(c.target.node)&&!seen.has(key)&&["rotation","translation","scale"].includes(p),"illegal channel");seen.add(key);allChannels++;
      assert(rawGlb.json.nodes[rawChannel.target.node].name===n.name&&rawChannel.target.path===p,"mapping mismatch");
      assert((s.interpolation??"LINEAR")===(rawSampler.interpolation??"LINEAR"),"interpolation mismatch");
      const components=p==="rotation"?4:3,times=floatTrack(loaded,s.input,1),oldTimes=floatTrack(rawGlb,rawSampler.input,1),vals=floatTrack(loaded,s.output,components);
      assert(times.length===oldTimes.length&&times.every((t,i)=>t===oldTimes[i]&&(i===0||t>times[i-1]))&&vals.length===times.length*components,"key mismatch");
      start=Math.min(start,times[0]);end=Math.max(end,times[times.length-1]);
      if(native){assert(JSON.stringify(c)===JSON.stringify(rawChannel)&&JSON.stringify(s)===JSON.stringify(rawSampler),"native channel changed");continue;}
      const t=targetRig.get(n.name),srig=originRig.get(n.name);
      const originalValues=floatTrack(rawGlb,rawSampler.output,components);
      for(let k=0;k<times.length;k++){
        const q=Array.from(vals.subarray(k*components,(k+1)*components));
        if(p==="rotation"){
          maxCrossQuaternionError=Math.max(maxCrossQuaternionError,Math.abs(Math.hypot(...q)-1));
          const from=Array.from(originalValues.subarray(k*4,(k+1)*4));
          // Verify that source and target rest-relative rotation deltas
          // agree in the common global rest frame (up to quaternion sign).
          const sd=qmul(qmul(srig.world,qmul(qinv(srig.rotation),qnorm(from))),qinv(srig.world));
          const td=qmul(qmul(t.world,qmul(qinv(t.rotation),qnorm(q))),qinv(t.world));
          assert(Math.abs(Math.abs(qnorm(sd).reduce((d,x,i)=>d+x*qnorm(td)[i],0))-1)<1e-5,"rotation delta not preserved");
        }
        if(p==="translation"&&n.name!=="mixamorig:Hips")maxCrossNonRootTranslationError=Math.max(maxCrossNonRootTranslationError,Math.hypot(...q.map((v,i)=>v-t.translation[i])));
        if(p==="scale")assert(q.every(x=>x>0),"nonpositive scale");
      }
    }
    assert(Math.abs(end-start-clip.duration)<1e-5,"duration mismatch");
  }
  assert(maxCrossQuaternionError<1e-5&&maxCrossNonRootTranslationError<1e-5,"cross-body normalization/bone lengths");
  return {targetBody,clips:ids.size,native:j.animations.filter(a=>a.extras.mode==="native").length,retargeted:j.animations.filter(a=>a.extras.mode==="rest-axis-candidate").length,channels:allChannels,bytes:output.length,maxCrossQuaternionError:Number(maxCrossQuaternionError.toFixed(9)),maxCrossNonRootTranslationError:Number(maxCrossNonRootTranslationError.toFixed(9)),targetSkinAndOriginalBinaryPreserved:true,allKeyTimesPreserved:true,restAxisRotationDeltaValidated:true};
}

function rotationSelfTest(){
  const s={rotation:qnorm([.3,.1,.2,.9]),world:qnorm([.1,.4,.5,.7])},t={rotation:qnorm([.2,.5,.1,.8]),world:qnorm([-.4,.1,.2,.8])};
  const equal=(a,b)=>Math.abs(Math.abs(a.reduce((sum,x,i)=>sum+x*b[i],0))-1)<1e-10;
  if(!equal(restTransfer(s,t,s.rotation),t.rotation)||!equal(restTransfer(s,s,t.rotation),t.rotation))throw Error("Rest/identity retarget self test failed");
}

export {parseGlb,makeCandidates,floatTrack,qnorm};

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
const root=resolve(import.meta.dirname,"../..");
const audit=JSON.parse(readFileSync(resolve(root,"assets/tripo/hq-heroes.audit.json"),"utf8"));
const encode=s=>new TextEncoder().encode(s),decode=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
const args=process.argv.slice(2);
if(args.length!==1)throw Error("Usage: node tools/asset_generation/build_hq_hero_candidates.mjs --verify OR OUTPUT_DIRECTORY");
const verify=args[0]==="--verify";
const glbs=Object.fromEntries(audit.bodies.map(b=>{const bytes=readFileSync(resolve(root,b.path));if(createHash("sha256").update(bytes).digest("hex")!==b.sha256)throw Error("Immutable source checksum mismatch: "+b.path);return [b.body,parseGlb(bytes,decode)];}));
rotationSelfTest();
const bodies=Object.keys(glbs),report=[];
let destination;
if(!verify){
  destination=resolve(args[0]);
  // Refuse to create output anywhere inside the repository, including symlink aliases.
  const inside=(parent,child)=>{const rel=relative(parent,child);return rel===""||(!rel.startsWith(".."+(process.platform==="win32"?"\\":"/"))&&rel!==".."&&!isAbsolute(rel));};
  if(inside(root,destination))throw Error("Candidate output must be outside repository");
  mkdirSync(destination,{recursive:true});destination=realpathSync(destination);
  if(inside(realpathSync(root),destination))throw Error("Candidate output must be outside repository");
}
for(const target of bodies){
  const result=makeCandidates(target,bodies,glbs,audit,encode);
  const validated=validateCandidates(result.bytes,glbs[target],glbs[bodies.find(x=>x!==target)],audit,target,decode);
  const rerun=makeCandidates(target,bodies,glbs,audit,encode);
  if(result.bytes.length!==rerun.bytes.length||!result.bytes.every((x,i)=>x===rerun.bytes[i]))throw Error("Nondeterministic output");
  report.push({...validated,deterministicByteRerun:true,hipRatio:result.stats.hipRatio,maxDiscardedNonRootTranslation:result.stats.maxDiscardedNonRootTranslation,maxSourceScaleDeviation:result.stats.maxSourceScaleDeviation,convertedKeys:result.stats.convertedKeys,availability:result.stats.clips});
  if(!verify){const path=resolve(destination,target+"-hq-candidates.glb");if(existsSync(path)){const previous=readFileSync(path);if(!previous.equals(result.bytes))throw Error("Refusing to overwrite differing candidate: "+path);}else writeFileSync(path,result.bytes,{flag:"wx"});}
}
const actual=JSON.stringify(report)+"\n",expected=readFileSync(resolve(root,"assets/tripo/hq-heroes.candidates.json"),"utf8");
if(actual!==expected)throw Error("Candidate evidence mismatch; investigate before release");
console.log("HQ candidate structural reload and deterministic rerun passed: "+report.map(x=>x.targetBody+" "+x.clips).join(", "));

}
