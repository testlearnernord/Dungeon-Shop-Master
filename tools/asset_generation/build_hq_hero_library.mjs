/** #489 compact draft library. Does not publish or approve any production hero assets. */
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync} from "node:fs";
import {resolve,relative,isAbsolute} from "node:path";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {parseGlb,makeCandidates} from "./build_hq_hero_candidates.mjs";

function selectDraft(audit,draft,semantics){
  const assert=(ok,message)=>{if(!ok)throw Error(message);};
  assert(audit.schema===1&&draft.schema===1&&semantics.schema===1,"Unsupported HQ catalog schema");
  assert(audit.sourceCommit===draft.sourceCommit&&audit.sourceCommit===semantics.sourceCommit,"HQ catalog version mismatch");
  assert(audit.bodies.length===2&&new Set(audit.bodies.map(b=>b.body)).size===2&&audit.bodies.every(b=>["female","male"].includes(b.body)),"Unexpected body inventory");
  const source=audit.bodies.flatMap(b=>b.clips), ids=new Set(source.map(c=>c.id)), actions=new Set(semantics.actions.map(a=>a.id));
  assert(ids.size===source.length&&draft.records.length===ids.size,"Incomplete or duplicate source inventory");
  const seen=new Set(),selected=[];
  for(const record of draft.records){
    assert(ids.has(record.id)&&!seen.has(record.id),"Unknown or duplicate draft ID "+record.id);
    seen.add(record.id);
    assert(["ACCEPTED","REJECTED","REPAIR REQUIRED","DUPLICATE","MISSING"].includes(record.decision),"Unresolved or unknown disposition "+record.id);
    assert(typeof record.note==="string"&&record.note.trim(),"Missing disposition reason "+record.id);
    if(record.decision==="ACCEPTED"){
      assert(record.female==="ACCEPTED"&&record.male==="ACCEPTED"&&actions.has(record.action),"Invalid two-body selection "+record.id);
      selected.push({id:record.id,action:record.action});
    }
  }
  assert(selected.length>0&&selected.length<source.length,"Expected a nonempty curated subset");
  selected.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  return selected;
}

function compactCandidate(candidateBytes,selected,parseGlb,encode,decode,bindOnly=false){
  const assert=(ok,message)=>{if(!ok)throw Error(message);};
  const source=parseGlb(candidateBytes,decode),j=JSON.parse(JSON.stringify(source.json));
  if(bindOnly){
    assert(!selected.length&&j.skins.length===1&&j.skins[0].joints.length===65,"Expected the HQ bind rig");
    for(const key of ["images","textures","samplers","materials"])delete j[key];
    for(const mesh of j.meshes)for(const primitive of mesh.primitives){
      delete primitive.material;
      delete primitive.attributes.TEXCOORD_0;
    }
  }
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const bytesEqual=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
  // The audited Tripo format uses only core glTF references; fail closed on new extensions.
  function noExtensions(value){
    if(!value||typeof value!=="object")return;
    for(const [key,child] of Object.entries(value)){
      assert(!["extensions","extensionsUsed","extensionsRequired"].includes(key),"Unsupported glTF extension in compact library");
      if(key!=="extras")noExtensions(child);
    }
  }
  noExtensions(j);
  assert(j.buffers.length===1&&!j.buffers[0].uri,"Expected one embedded buffer");
  const sourceAnimations=new Map(j.animations.map(a=>[a.name,a]));
  assert(sourceAnimations.size===j.animations.length,"Duplicate candidate animation ID");
  assert(new Set(selected.map(s=>s.id)).size===selected.length,"Duplicate selected ID");
  j.animations=selected.map(s=>{
    const a=sourceAnimations.get(s.id);
    assert(a,"Missing selected candidate "+s.id);
    return a;
  });
  if(bindOnly)delete j.animations;
  const expected=JSON.parse(JSON.stringify(j));
  const oldAccessors=j.accessors,oldViews=j.bufferViews,accessorMap=new Map(),viewMap=new Map();
  const accessors=[],views=[],chunks=[];let cursor=0;
  function view(index){
    assert(Number.isInteger(index)&&oldViews[index],"Invalid bufferView reference "+index);
    if(viewMap.has(index))return viewMap.get(index);
    const v=oldViews[index],offset=v.byteOffset??0;
    assert(v.buffer===0&&Number.isSafeInteger(offset)&&offset>=0&&Number.isSafeInteger(v.byteLength)&&v.byteLength>0&&offset+v.byteLength<=source.json.buffers[0].byteLength,"Invalid embedded bufferView "+index);
    const pad=(4-cursor%4)%4;
    if(pad){chunks.push(new Uint8Array(pad));cursor+=pad;}
    const next=views.length;
    viewMap.set(index,next);views.push({...v,byteOffset:cursor});
    chunks.push(source.bin.subarray(offset,offset+v.byteLength));cursor+=v.byteLength;
    return next;
  }
  function accessor(index){
    assert(Number.isInteger(index)&&oldAccessors[index],"Invalid accessor reference "+index);
    if(accessorMap.has(index))return accessorMap.get(index);
    const a=oldAccessors[index];
    assert(!a.sparse&&a.bufferView!==undefined,"Unsupported sparse or implicit accessor "+index);
    const next=accessors.length;
    accessorMap.set(index,next);accessors.push({...a,bufferView:view(a.bufferView)});
    return next;
  }
  function remapAttributes(attributes){for(const key of Object.keys(attributes))attributes[key]=accessor(attributes[key]);}
  for(const mesh of j.meshes??[])for(const p of mesh.primitives){
    remapAttributes(p.attributes);
    if(p.indices!==undefined)p.indices=accessor(p.indices);
    for(const target of p.targets??[])remapAttributes(target);
  }
  for(const skin of j.skins??[])if(skin.inverseBindMatrices!==undefined)skin.inverseBindMatrices=accessor(skin.inverseBindMatrices);
  for(const image of j.images??[]){
    assert(image.bufferView!==undefined&&!image.uri,"Expected embedded image");
    image.bufferView=view(image.bufferView);
  }
  for(const animation of j.animations??[])for(const sampler of animation.samplers){
    sampler.input=accessor(sampler.input);sampler.output=accessor(sampler.output);
  }
  j.accessors=accessors;j.bufferViews=views;j.buffers[0].byteLength=cursor;
  const raw=encode(JSON.stringify(j)),jsonLength=Math.ceil(raw.length/4)*4,binLength=Math.ceil(cursor/4)*4;
  const bytes=new Uint8Array(28+jsonLength+binLength),header=new DataView(bytes.buffer);
  header.setUint32(0,0x46546c67,true);header.setUint32(4,2,true);header.setUint32(8,bytes.length,true);
  header.setUint32(12,jsonLength,true);header.setUint32(16,0x4e4f534a,true);
  bytes.fill(32,20,20+jsonLength);bytes.set(raw,20);
  header.setUint32(20+jsonLength,binLength,true);header.setUint32(24+jsonLength,0x004e4942,true);
  let offset=28+jsonLength;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const reloaded=parseGlb(bytes,decode);
  assert(equal(reloaded.json,j),"Compact JSON did not round-trip");
  for(const [oldIndex,newIndex] of viewMap){
    const a=oldViews[oldIndex],b=reloaded.json.bufferViews[newIndex];
    const start=a.byteOffset??0,end=b.byteOffset??0;
    assert(equal({...a,byteOffset:end},b)&&bytesEqual(source.bin.subarray(start,start+a.byteLength),reloaded.bin.subarray(end,end+b.byteLength)),"Changed referenced bytes "+oldIndex);
  }
  // Reverse all remapped references to prove the exact selected graph is preserved.
  const inverseA=new Map([...accessorMap].map(([a,b])=>[b,a])),inverseV=new Map([...viewMap].map(([a,b])=>[b,a]));
  const restored=JSON.parse(JSON.stringify(reloaded.json));
  const undoAttributes=a=>{for(const key of Object.keys(a))a[key]=inverseA.get(a[key]);};
  for(const mesh of restored.meshes??[])for(const p of mesh.primitives){
    undoAttributes(p.attributes);if(p.indices!==undefined)p.indices=inverseA.get(p.indices);
    for(const target of p.targets??[])undoAttributes(target);
  }
  for(const skin of restored.skins??[])if(skin.inverseBindMatrices!==undefined)skin.inverseBindMatrices=inverseA.get(skin.inverseBindMatrices);
  for(const image of restored.images??[])image.bufferView=inverseV.get(image.bufferView);
  for(const animation of restored.animations??[])for(const sampler of animation.samplers){
    sampler.input=inverseA.get(sampler.input);sampler.output=inverseA.get(sampler.output);
  }
  for(const [oldIndex,newIndex] of accessorMap){
    const a=restored.accessors[newIndex];
    assert(equal({...a,bufferView:inverseV.get(a.bufferView)},oldAccessors[oldIndex]),"Changed accessor "+oldIndex);
  }
  for(const key of Object.keys(expected))if(!["accessors","bufferViews","buffers"].includes(key))assert(equal(restored[key],expected[key]),"Changed retained glTF graph "+key);
  assert(bytes.length<candidateBytes.length&&accessors.length<oldAccessors.length&&views.length<oldViews.length,"No actual compacting");
  return {bytes,stats:{candidateBytes:candidateBytes.length,bytes:bytes.length,clips:j.animations?.length??0,accessors:accessors.length,removedAccessors:oldAccessors.length-accessors.length,bufferViews:views.length,removedBufferViews:oldViews.length-views.length,retainedGraphAndBytesVerified:true}};
}

// Preserve the 37 accepted source decisions. The previously reviewed spear
// thrust enters the opt-in completion candidate with repair provenance,
// not a rewritten artistic acceptance.
export function selectRuntimeCandidates(audit,draft,semantics){
  const selected=selectDraft(audit,draft,semantics);
  const spear=draft.records.find(r=>r.id==="female-005");
  if(spear?.decision!=="REPAIR REQUIRED"||spear.action!=="combat.attack.spear")throw Error("Unexpected spear repair provenance");
  return [...selected,{id:spear.id,action:spear.action,provenance:"REPAIR_CANDIDATE"}].sort((a,b)=>a.id.localeCompare(b.id));
}
export {selectDraft,compactCandidate};

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const root=resolve(import.meta.dirname,"../..");
  const read=p=>JSON.parse(readFileSync(resolve(root,p),"utf8"));
  const sha=b=>createHash("sha256").update(b).digest("hex");
  const audit=read("assets/tripo/hq-heroes.audit.json"),draft=read("assets/tripo/hq-heroes.curation-draft.json"),semantics=read("assets/tripo/hq-heroes.semantics.json");
  const selected=selectRuntimeCandidates(audit,draft,semantics);
  const encode=s=>new TextEncoder().encode(s),decode=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
  const args=process.argv.slice(2);
  if(args.length!==1)throw Error("Usage: node tools/asset_generation/build_hq_hero_library.mjs --verify OR EXTERNAL_OUTPUT_DIRECTORY");
  const verify=args[0]==="--verify";
  let destination;
  if(!verify){
    const inside=(parent,child)=>{const rel=relative(parent,child);return rel===""||(!rel.startsWith(".."+(process.platform==="win32"?"\\":"/"))&&rel!==".."&&!isAbsolute(rel));};
    destination=resolve(args[0]);
    if(inside(root,destination))throw Error("Draft library must remain outside repository");
    // Check existing ancestor before mkdir so a symlink cannot write inside the checkout.
    let ancestor=destination;
    while(!existsSync(ancestor))ancestor=resolve(ancestor,"..");
    if(inside(realpathSync(root),realpathSync(ancestor)))throw Error("Draft library must remain outside repository");
    mkdirSync(destination,{recursive:true});destination=realpathSync(destination);
    if(inside(realpathSync(root),destination))throw Error("Draft library must remain outside repository");
  }
  const glbs=Object.fromEntries(audit.bodies.map(b=>{
    const bytes=readFileSync(resolve(root,b.path));
    if(sha(bytes)!==b.sha256)throw Error("Immutable source checksum mismatch: "+b.path);
    return [b.body,parseGlb(bytes,decode)];
  }));
  const bodies=Object.keys(glbs),outputs=[];
  const manifest={schema:1,status:"DRAFT_NOT_FOR_RUNTIME",sourceCommit:audit.sourceCommit,draftSha256:sha(readFileSync(resolve(root,"assets/tripo/hq-heroes.curation-draft.json"))),sources:audit.bodies.map(b=>({body:b.body,path:b.path,sha256:b.sha256})),selected,actions:semantics.actions.map(a=>({id:a.id,clips:selected.filter(s=>s.action===a.id).map(s=>s.id)})),bodies:[]};
  for(const body of bodies){
    const candidate=makeCandidates(body,bodies,glbs,audit,encode);
    const first=compactCandidate(candidate.bytes,selected,parseGlb,encode,decode);
    const second=compactCandidate(candidate.bytes,selected,parseGlb,encode,decode);
    if(!first.bytes.every((x,i)=>x===second.bytes[i])||first.bytes.length!==second.bytes.length)throw Error("Nondeterministic compact output");
    const digest=sha(first.bytes),file=body+"-hq-draft-"+digest.slice(0,16)+".glb";
    manifest.bodies.push({body,file,sha256:digest,...first.stats,deterministicByteRerun:true});
    outputs.push({file,bytes:first.bytes});
  }
  if(!verify){
    outputs.push({file:"hq-heroes.draft-manifest.json",bytes:encode(JSON.stringify(manifest,null,2)+"\n")});
    // Refuse to overwrite any existing differing file.
    for(const {file,bytes} of outputs){
      const path=resolve(destination,file);
      if(existsSync(path)&&!readFileSync(path).equals(bytes))throw Error("Refusing to overwrite differing draft output: "+path);
    }
    for(const {file,bytes} of outputs){const path=resolve(destination,file);if(!existsSync(path))writeFileSync(path,bytes,{flag:"wx"});}
  }
  console.log(JSON.stringify(manifest,null,2));
}
