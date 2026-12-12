import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {fitHqAnatomicalHead,buildHqAnatomicalEye,fitHqOralParts,type HqAnatomicalAsset,type HqOralAsset} from "./hqHeroAnatomicalHead.ts";
import {hqAnatomicalIdentity,hqSkinColors,hqSkinUvs} from "./hqHeroAnatomicalIdentity.ts";
import {buildHqFacialExpressions,buildHqBilateralActions} from "./hqHeroFacialExpressions.ts";
import {buildHqAnatomicalGroom} from "./hqHeroAnatomicalGroom.ts";
import {clipHqAnatomicalNeck,stitchHqAnatomicalNeck,finishHqSagittalNeck,smoothHqFemaleNeckNormals} from "./hqHeroAnatomicalNeck.ts";

export type HqAnatomicalSource=Readonly<{body:HqHeroBody;headIndex:number;positions:ArrayLike<number>;normals:ArrayLike<number>;joints:ArrayLike<number>;weights:ArrayLike<number>;indices:ArrayLike<number>}>;
export type HqPreparedMesh=Readonly<{positions:Float32Array;normals:Float32Array;indices:Uint16Array|Uint32Array;colors:Float32Array;matricesIndices:Float32Array;matricesWeights:Float32Array;uvs?:Float32Array}>;
export type HqPreparedMorph=Readonly<{name:string;positions:Float32Array;normals:Float32Array}>;
function packed(vertex:VertexData):HqPreparedMesh{
  const positions=Float32Array.from(vertex.positions!);
  return {positions,normals:Float32Array.from(vertex.normals!),indices:positions.length/3>65536?Uint32Array.from(vertex.indices!):Uint16Array.from(vertex.indices!),
    colors:Float32Array.from(vertex.colors!),matricesIndices:Float32Array.from(vertex.matricesIndices!),matricesWeights:Float32Array.from(vertex.matricesWeights!),
    ...(vertex.uvs?{uvs:Float32Array.from(vertex.uvs)}:{})};
}

/** Pure CPU preparation, shared by synchronous Lab and runtime worker.
 * No Scene, GPU object, actor state, time or gameplay authority. */
export function prepareHqAnatomical(input:HqAnatomicalSource,asset:HqAnatomicalAsset,oral:HqOralAsset){
  if(asset.body!==input.body||oral.portrait!==asset.portrait)throw Error("Mismatched anatomical preparation");
  const {headIndex,positions:sourcePositions,normals:sourceNormals,joints:sourceJoints,weights:sourceWeights,indices:oldIndices}=input;
  const body=clipHqAnatomicalNeck(input.body,sourcePositions,sourceNormals,sourceJoints,sourceWeights,oldIndices);
  const fitted=finishHqSagittalNeck(stitchHqAnatomicalNeck(fitHqAnatomicalHead(asset,sourcePositions,oral,body),body),body,input.body);
  const fit=hqAnatomicalIdentity(asset,fitted),mouth=fitHqOralParts(asset,oral,fit);
  const expressions=buildHqFacialExpressions(asset,fit),bilateral=buildHqBilateralActions(asset,fit);
  const extendedTargets=[...expressions.map(e=>({name:e.name,positions:e.positions})),...expressions.map(e=>({name:e.name+"-blink",positions:e.blinkPositions})),...bilateral];
  const expressionPositions=extendedTargets.map(e=>e.positions);
  // The two female pilots share a collar shading correction. Keep the
  // accepted male normal pipeline and all fitted geometry unchanged.
  const rawHeadNormals:number[]=[];
  const neckShading=input.body==="female"?(()=>{
    const oriented=fit.indices.slice();
    for(let i=0;i<oriented.length;i+=3)[oriented[i+1],oriented[i+2]]=[oriented[i+2],oriented[i+1]];
    VertexData.ComputeNormals(fit.positions,oriented,rawHeadNormals);
    return smoothHqFemaleNeckNormals(body,fit.positions,oriented,rawHeadNormals,fit.seamPairs,fit.frame.neckCenter);
  })():null;
  if(neckShading)body.normals=neckShading.bodyNormals;
  const bodyColors=hqSkinColors(body.positions),headColors=hqSkinColors(fit.positions,fit.colors);
  const bodyUvs=hqSkinUvs(body.positions),headUvs=hqSkinUvs(fit.positions);
  // Use the exact retained body color at each welded seam vertex.
  for(const {head,body} of fit.seamPairs)for(let k=0;k<4;k++)headColors[head*4+k]=bodyColors[body*4+k];
  fit.colors=headColors;
  let seamColorGap=0,seamUvGap=0;
  for(const {head,body} of fit.seamPairs){
    for(let k=0;k<4;k++)seamColorGap=Math.max(seamColorGap,Math.abs(headColors[head*4+k]-bodyColors[body*4+k]));
    for(let k=0;k<2;k++)seamUvGap=Math.max(seamUvGap,Math.abs(headUvs[head*2+k]-bodyUvs[body*2+k]));
  }
  let pigmentMin=1,pigmentMax=0;
  for(let i=0;i<bodyColors.length;i++)if(i%4!==3){pigmentMin=Math.min(pigmentMin,bodyColors[i]);pigmentMax=Math.max(pigmentMax,bodyColors[i]);}
  const pigmentRange=pigmentMax-pigmentMin;
  const seamMap=new Map(fit.seamPairs.map(p=>[p.head,p.body]));
  const influence=(p:number[],i:number,blend:number)=>{
    if(blend>=.999)return {joints:[headIndex,0,0,0],weights:[1,0,0,0]};
    const nearest=body.ring.map(n=>({n,d:(body.positions[n*3]-p[i*3])**2+(body.positions[n*3+1]-p[i*3+1])**2+(body.positions[n*3+2]-p[i*3+2])**2}))
      .sort((a,b)=>a.d-b.d).slice(0,6);
    const inverse=nearest.map(v=>1/Math.max(1e-7,v.d)),total=inverse.reduce((s,n)=>s+n,0);
    // Head influence rises smoothly with distance above the actual cut.
    const t=Math.max(0,Math.min(1,(p[i*3+1]-body.cut)/.038));
    const headBlend=Math.max(blend,t*t*(3-2*t));
    const all=new Map<number,number>([[headIndex,headBlend]]);
    for(let q=0;q<nearest.length;q++)for(let k=0;k<4;k++){
      const n=nearest[q].n,joint=body.joints[n*4+k],w=body.weights[n*4+k]*(1-headBlend)*inverse[q]/total;
      all.set(joint,(all.get(joint)??0)+w);
    }
    const top=[...all].sort((a,b)=>b[1]-a[1]).slice(0,4);
    while(top.length<4)top.push([0,0]);
    const sum=top.reduce((s,n)=>s+n[1],0);
    return {joints:top.map(n=>n[0]),weights:top.map(n=>n[1]/Math.max(sum,1e-8))};
  };
  const meshes:Record<string,HqPreparedMesh>={},morphs:Record<string,HqPreparedMorph[]>={};
  const meshFor=(part:string,data:{positions:number[];indices:number[];colors:number[]},blend?:number[])=>{
    const vertex=new VertexData(),normals:number[]=[];
    // MakeHuman OBJ winding is conventional right-handed outward. The
    // existing Babylon scene uses left-handed indices/normal computation.
    const oriented=data.indices.slice();
    for(let i=0;i<oriented.length;i+=3)[oriented[i+1],oriented[i+2]]=[oriented[i+2],oriented[i+1]];
    VertexData.ComputeNormals(data.positions,oriented,normals);
    if(part==="head"&&neckShading)for(let i=0;i<normals.length;i++)normals[i]=neckShading.headNormals[i];
    vertex.positions=data.positions;vertex.indices=oriented;vertex.normals=normals;vertex.colors=data.colors;
    if(part==="head")vertex.uvs=headUvs;
    const j:number[]=[],w:number[]=[];
    for(let i=0;i<data.positions.length/3;i++){
      const seam=part==="head"?seamMap.get(i):undefined;
      if(seam!==undefined){
        j.push(...body.joints.slice(seam*4,seam*4+4));w.push(...body.weights.slice(seam*4,seam*4+4));
        for(let k=0;k<3;k++)normals[i*3+k]=body.normals[seam*3+k];
      }else{
        const skin=influence(data.positions,i,blend?.[i]??1);j.push(...skin.joints);w.push(...skin.weights);
      }
    }
    vertex.matricesIndices=j;vertex.matricesWeights=w;
    meshes[part]=packed(vertex);
  };
  const morphFor=(part:string,entries:readonly (readonly [string,number[]])[])=>{
    morphs[part]=entries.map(([name,positions])=>{
      const normals:number[]=[];
      VertexData.ComputeNormals(positions,meshes[part].indices,normals);
      if(part==="head"){
        if(neckShading)for(let i=0;i<normals.length;i+=3){
          const d=[0,1,2].map(k=>neckShading.headNormals[i+k]-rawHeadNormals[i+k]);
          if(!d.some(v=>Math.abs(v)>1e-9))continue;
          const n=d.map((v,k)=>normals[i+k]+v),length=Math.hypot(...n);
          if(length>1e-8)for(let k=0;k<3;k++)normals[i+k]=n[k]/length;
        }
        for(const pair of fit.seamPairs)for(let k=0;k<3;k++)normals[pair.head*3+k]=body.normals[pair.body*3+k];
      }
      return {name,positions:Float32Array.from(positions),normals:Float32Array.from(normals)};
    });
  };
  meshFor("head",fit,fit.neckBlend);
  const groom=buildHqAnatomicalGroom(asset,fit,expressionPositions);
  if(groom.hair.positions.length)meshFor("hair",groom.hair);
  if(groom.headwear)meshFor("headwear",groom.headwear);
  if(groom.jewelry.positions.length)meshFor("portrait-earrings",groom.jewelry);
  for(const [part,data] of [["brows",groom.brows],["lashes",groom.lashes],["beard",groom.beard]] as const){
    if(!data.positions.length)continue;
    meshFor(part,data);
    morphFor(part,[["blink",data.blink],["smile",data.smile],["open",data.open],...extendedTargets.map((e,i)=>[e.name,data.emotions[i]] as const)]);
  }
  const eyeRest=fit.eyes.map((e,i)=>{
    const eye=buildHqAnatomicalEye(e.center,e.radii,asset.iris);
    meshFor("eye-"+i,eye);return eye.positions;
  });
  for(const part of mouth.parts){
    meshFor("oral-"+part.name,part);
    if(part.name!=="upper")morphFor("oral-"+part.name,[["jaw-open",part.open]]);
  }
  morphFor("head",[["blink",fit.blink],["smile",fit.smile],["open",fit.open],...extendedTargets.map(e=>[e.name,e.positions] as const)]);
  const bodyData=new VertexData();
  bodyData.positions=body.positions;bodyData.normals=body.normals;bodyData.indices=body.indices;
  bodyData.matricesIndices=body.joints;bodyData.matricesWeights=body.weights;bodyData.colors=bodyColors;bodyData.uvs=bodyUvs;
  meshes.body=packed(bodyData);
  // mapSource is used only while fitting/grooming and cannot cross a worker.
  const {mapSource,...preparedFit}=fit;
  return {portrait:asset.portrait,body:input.body,headIndex,fit:preparedFit,meshes,morphs,eyeRest,
    bodyReport:{removedTriangles:body.removedTriangles,triangles:body.indices.length/3,cut:body.cut,splitTriangles:body.splitTriangles},
    expressions:expressions.map(({name,jaw,report})=>({name,jaw,report})),bilateral,
    neckShading:neckShading?.report??null,seamColorGap,seamUvGap,pigmentRange,
    mouth:{parts:mouth.parts.map(({name,positions})=>({name,positions})),jawTravel:mouth.jawTravel},
    groom:{hair:groom.hair.positions.length>0,headwear:!!groom.headwear,jewelry:groom.jewelry.positions.length>0,brows:groom.brows.positions,lashes:groom.lashes.positions,beard:groom.beard.positions,beardShadow:groom.beardShadow,report:groom.report}};
}
export type HqPreparedAnatomical=ReturnType<typeof prepareHqAnatomical>;

/** Transfer GPU-ready buffers without copying or detaching actor inputs. */
export function hqPreparedTransfers(data:HqPreparedAnatomical):ArrayBuffer[]{
  const buffers=new Set<ArrayBuffer>();
  for(const mesh of Object.values(data.meshes))for(const value of Object.values(mesh))if(value)buffers.add(value.buffer as ArrayBuffer);
  for(const list of Object.values(data.morphs))for(const target of list){buffers.add(target.positions.buffer as ArrayBuffer);buffers.add(target.normals.buffer as ArrayBuffer);}
  return [...buffers];
}
