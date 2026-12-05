/** CPU-only independent GLB skinning probe for #488; not a Babylon/visual test. */
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {parseGlb,makeCandidates,floatTrack,qnorm} from "./build_hq_hero_candidates.mjs";

function readSkinAccessor(g,index,expected){
  const a=g.json.accessors[index],v=g.json.bufferViews[a?.bufferView],width={VEC3:3,VEC4:4,MAT4:16}[a?.type];
  const component={5121:[1,"getUint8"],5123:[2,"getUint16"],5126:[4,"getFloat32"]}[a?.componentType];
  if(!a||!v||!width||width!==expected||!component||a.sparse||v.buffer!==0||a.count<1)throw Error("Unsupported skin accessor "+index);
  const [size,method]=component,offset=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??size*width;
  if(stride<size*width||offset<0||offset+(a.count-1)*stride+size*width>(v.byteOffset??0)+v.byteLength||(v.byteOffset??0)+v.byteLength>g.json.buffers[0].byteLength)throw Error("Skin accessor bounds");
  const values=new Float64Array(a.count*width),d=new DataView(g.bin.buffer,g.bin.byteOffset,g.bin.byteLength);
  for(let i=0;i<a.count;i++)for(let q=0;q<width;q++){let x=d[method](offset+i*stride+q*size,true);if(a.normalized)x/=a.componentType===5121?255:a.componentType===5123?65535:1;if(!Number.isFinite(x))throw Error("Nonfinite skin sample");values[i*width+q]=x;}
  return values;
}

function multiply(a,b){const m=new Float64Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)m[c*4+r]=a[r]*b[c*4]+a[r+4]*b[c*4+1]+a[r+8]*b[c*4+2]+a[r+12]*b[c*4+3];return m}

function localMatrix(n){
  if(n.matrix)return n.matrix;
  const [x,y,z,w]=qnorm(n.rotation??[0,0,0,1]),[sx,sy,sz]=n.scale??[1,1,1],[tx,ty,tz]=n.translation??[0,0,0];
  return [(1-2*y*y-2*z*z)*sx,2*(x*y+z*w)*sx,2*(x*z-y*w)*sx,0,2*(x*y-z*w)*sy,(1-2*x*x-2*z*z)*sy,2*(y*z+x*w)*sy,0,2*(x*z+y*w)*sz,2*(y*z-x*w)*sz,(1-2*x*x-2*y*y)*sz,0,tx,ty,tz,1];
}

function worldMatrices(nodes){
  const parents=Array(nodes.length).fill(null),result=new Map(),active=new Set();
  for(let i=0;i<nodes.length;i++)for(const c of nodes[i].children??[]){if(parents[c]!==null)throw Error("Multiple parents");parents[c]=i;}
  function visit(i){if(result.has(i))return result.get(i);if(active.has(i))throw Error("Cycle");active.add(i);const local=localMatrix(nodes[i]),m=parents[i]===null?local:multiply(visit(parents[i]),local);active.delete(i);if(!Array.from(m).every(Number.isFinite))throw Error("Nonfinite matrix");result.set(i,m);return m;}
  return nodes.map((_,i)=>visit(i));
}

function sampleTrack(times,values,components,interpolation,t,rotation){
  let a=0,b=times.length-1;
  if(t<=times[a])b=a;
  else if(t>=times[b])a=b;
  else while(b-a>1){let m=(a+b)>>1;if(times[m]<=t)a=m;else b=m;}
  let x=Array.from(values.subarray(a*components,(a+1)*components)),y=Array.from(values.subarray(b*components,(b+1)*components));
  if(a===b||interpolation==="STEP")return rotation?qnorm(x):x;
  const u=(t-times[a])/(times[b]-times[a]);
  if(!rotation)return x.map((v,i)=>v+(y[i]-v)*u);
  x=qnorm(x);y=qnorm(y);let dot=x.reduce((s,v,i)=>s+v*y[i],0);if(dot<0){y=y.map(v=>-v);dot=-dot;}
  if(dot>.9995)return qnorm(x.map((v,i)=>v+(y[i]-v)*u));
  const theta=Math.acos(Math.min(1,dot)),s=Math.sin(theta);
  return qnorm(x.map((v,i)=>(Math.sin((1-u)*theta)*v+Math.sin(u*theta)*y[i])/s));
}

function makeSkinProbe(g){
  const j=g.json,skin=j.skins[0],meshNode=j.nodes.findIndex(n=>n.skin===0),primitive=j.meshes[j.nodes[meshNode].mesh].primitives[0];
  if(j.meshes.length!==1||j.meshes[0].primitives.length!==1)throw Error("Unexpected mesh topology");
  const pos=readSkinAccessor(g,primitive.attributes.POSITION,3),joints=readSkinAccessor(g,primitive.attributes.JOINTS_0,4),weights=readSkinAccessor(g,primitive.attributes.WEIGHTS_0,4),ibm=readSkinAccessor(g,skin.inverseBindMatrices,16);
  const rest=worldMatrices(j.nodes),meshRest=rest[meshNode];
  function evaluate(world){
    const matrices=skin.joints.map((node,k)=>multiply(world[node],ibm.subarray(k*16,k*16+16)));
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let maxRestDisplacement=0;
    for(let i=0;i<pos.length/3;i++){
      const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2],point=[0,0,0];
      for(let k=0;k<4;k++){
        const w=weights[i*4+k];if(!w)continue;
        const m=matrices[joints[i*4+k]];if(!m)throw Error("Invalid joint reference");
        for(let q=0;q<3;q++)point[q]+=w*(m[q]*x+m[q+4]*y+m[q+8]*z+m[q+12]);
      }
      const baseline=Array.from({length:3},(_,q)=>meshRest[q]*x+meshRest[q+4]*y+meshRest[q+8]*z+meshRest[q+12]);
      for(let q=0;q<3;q++){if(!Number.isFinite(point[q]))throw Error("Nonfinite skinned vertex");min[q]=Math.min(min[q],point[q]);max[q]=Math.max(max[q],point[q]);}
      maxRestDisplacement=Math.max(maxRestDisplacement,Math.hypot(...point.map((v,q)=>v-baseline[q])));
    }
    const round=n=>Number(n.toFixed(6));return {min:min.map(round),max:max.map(round),maxRestDisplacement:round(maxRestDisplacement)};
  }
  function prepare(clip){
    const a=j.animations.find(x=>x.name===clip);if(!a)throw Error("Missing sample "+clip);
    const tracks=a.channels.map(c=>{const s=a.samplers[c.sampler],components=c.target.path==="rotation"?4:3;return {node:c.target.node,path:c.target.path,components,mode:s.interpolation??"LINEAR",times:floatTrack(g,s.input,1),values:floatTrack(g,s.output,components)};});
    const start=Math.min(...tracks.map(x=>x.times[0])),end=Math.max(...tracks.map(x=>x.times[x.times.length-1]));
    return {mode:a.extras.mode,pose(fraction){const t=start+fraction*(end-start),nodes=j.nodes.map(n=>({...n}));for(const tr of tracks){nodes[tr.node][tr.path]=sampleTrack(tr.times,tr.values,tr.components,tr.mode,t,tr.path==="rotation");}return {nodes,world:worldMatrices(nodes)};}};
  }
  const landmarks=["Hips","LeftFoot","RightFoot","LeftToeBase","RightToeBase","LeftHand","RightHand","Head"].map(name=>{
    const index=j.nodes.findIndex(n=>n.name==="mixamorig:"+name);if(index<0)throw Error("Missing landmark "+name);return {name,index};
  });
  const point=(world,index)=>Array.from(world[index].slice(12,15));
  const round=n=>Number(n.toFixed(6));
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(qnorm(a).reduce((s,v,i)=>s+v*qnorm(b)[i],0))))*180/Math.PI;
  return {vertices:pos.length/3,rest:evaluate(rest),sample(clip,fractions){
    const p=prepare(clip);return {clip,mode:p.mode,frames:fractions.map(fraction=>({fraction,...evaluate(p.pose(fraction).world)}))};
  },motion(clip,fractions){
    const p=prepare(clip);
    let first,last,previous,largestJointStep={degrees:0,joint:null,fraction:0};
    const toeTravel={LeftToeBase:0,RightToeBase:0};
    const frames=fractions.map(fraction=>{
      const pose=p.pose(fraction);
      const points=Object.fromEntries(landmarks.map(({name,index})=>[name,point(pose.world,index)]));
      if(!first)first={pose,points};last={pose,points};
      if(previous){
        for(const node of skin.joints){
          const degrees=angle(previous.pose.nodes[node].rotation??[0,0,0,1],pose.nodes[node].rotation??[0,0,0,1]);
          if(degrees>largestJointStep.degrees)largestJointStep={degrees,joint:j.nodes[node].name,fraction};
        }
        // Toe landmark travel while both sampled positions are near the floor.
        // This is a review hint, not a foot-contact solver or proof of sliding.
        for(const name of Object.keys(toeTravel)){
          const a=previous.points[name],b=points[name],index=landmarks.find(x=>x.name===name).index;
          const threshold=point(rest,index)[1]+.02;
          if(a[1]<=threshold&&b[1]<=threshold)toeTravel[name]+=Math.hypot(b[0]-a[0],b[2]-a[2]);
        }
      }
      previous={pose,points};
      return {fraction,...evaluate(pose.world),landmarks:Object.fromEntries(Object.entries(points).map(([name,v])=>[name,v.map(round)]))};
    });
    let seam={degrees:0,joint:null};
    for(const node of skin.joints){
      const degrees=angle(first.pose.nodes[node].rotation??[0,0,0,1],last.pose.nodes[node].rotation??[0,0,0,1]);
      if(degrees>seam.degrees)seam={degrees,joint:j.nodes[node].name};
    }
    const heights=frames.map(x=>x.min[1]);
    return {clip,mode:p.mode,frames,minMeshY:Math.min(...heights),maxMeshY:Math.max(...heights),
      endpointLandmarkDistance:Object.fromEntries(landmarks.map(({name})=>[name,round(distance(first.points[name],last.points[name]))])),
      sampledJointStep:{...largestJointStep,degrees:round(largestJointStep.degrees)},
      endpointJointRotation:{...seam,degrees:round(seam.degrees)},
      nearFloorToeTravel:Object.fromEntries(Object.entries(toeTravel).map(([name,v])=>[name,round(v)]))};
  }};
}

function runProbe(glbs,audit,encode,decode){
  const targets=Object.keys(glbs),samples=["female-027","female-005","female-028","male-011","male-007","male-038","male-025"],fractions=[0,.25,.5,.75,1],report=[];
  for(const targetBody of targets){
    const result=makeCandidates(targetBody,targets,glbs,audit,encode),g=parseGlb(result.bytes,decode),probe=makeSkinProbe(g);
    if(probe.rest.maxRestDisplacement>0.00005)throw Error("Rest mesh differs from bound source");
    const clips=samples.map(id=>probe.sample(id,fractions));
    report.push({targetBody,vertices:probe.vertices,rest:probe.rest,clips,poseCount:clips.length*fractions.length,vertexPoseSamples:probe.vertices*clips.length*fractions.length,allSkinnedVerticesFinite:true});
  }
  return report;
}

export {makeSkinProbe};

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
const root=resolve(import.meta.dirname,"../..");
const audit=JSON.parse(readFileSync(resolve(root,"assets/tripo/hq-heroes.audit.json"),"utf8"));
const encode=s=>new TextEncoder().encode(s),decode=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
const glbs=Object.fromEntries(audit.bodies.map(b=>{const bytes=readFileSync(resolve(root,b.path));if(createHash("sha256").update(bytes).digest("hex")!==b.sha256)throw Error("Source hash mismatch");return [b.body,parseGlb(bytes,decode)];}));
const actual=runProbe(glbs,audit,encode,decode);
const expected=JSON.parse(readFileSync(resolve(root,"assets/tripo/hq-heroes.skin-probe.json"),"utf8"));
// CPU floating-point roundoff may differ slightly across Node/V8 versions.
function compare(a,b,path="report"){
  if(typeof a==="number"&&typeof b==="number"){if(Math.abs(a-b)>1e-5)throw Error("Evidence mismatch at "+path);return;}
  if(a&&b&&typeof a==="object"&&typeof b==="object"){if(JSON.stringify(Object.keys(a))!==JSON.stringify(Object.keys(b)))throw Error("Evidence shape mismatch at "+path);for(const k of Object.keys(a))compare(a[k],b[k],path+"."+k);return;}
  if(a!==b)throw Error("Evidence mismatch at "+path);
}
compare(actual,expected);
console.log("HQ CPU skinning probe passed: "+actual.reduce((n,x)=>n+x.vertexPoseSamples,0)+" vertex/pose samples");

}
