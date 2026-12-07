import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {Geometry} from "@babylonjs/core/Meshes/geometry";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {PBRMaterial} from "@babylonjs/core/Materials/PBR/pbrMaterial";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {MorphTarget} from "@babylonjs/core/Morph/morphTarget";
import {MorphTargetManager} from "@babylonjs/core/Morph/morphTargetManager";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import {HQ_HEAD_NECK_Y} from "./hqHeroHeadAudit.ts";
import {fitHqAnatomicalHead,hqAnatomicalBodyIndices,buildHqAnatomicalEye,hqAnatomicalExpression,type HqAnatomicalAsset} from "./hqHeroAnatomicalHead.ts";

export interface HqAnatomicalPreview{
  readonly report:{readonly portrait:number;readonly headVertices:number;readonly headTriangles:number;readonly removedTriangles:number;
    readonly originalTriangles:number;readonly bodyTriangles:number;readonly eyeMeshes:number;readonly morphTargets:number;
    readonly frame:ReturnType<typeof fitHqAnatomicalHead>["frame"];readonly source:HqAnatomicalAsset["source"]};
  setExpression(time:number,smile:number,open:number,auto:boolean,manualBlink:number):void;
  snapshot():{readonly modules:number;readonly skinShared:boolean;readonly influences:number[];readonly headDistance:number;readonly eyeDistances:number[];readonly bodyTriangles:number;readonly morphDisplacement:number};
  dispose():void;
}
/** Reversible Lab-only replacement. A private copy excludes the old head
 * triangles; a genuinely different sculpted mesh is skinned to the same actor.
 * The body and head share a neutral skin material beneath the existing garments.
 * This intentionally isolates anatomy before authored skin/hair art. */
export function createHqAnatomicalPreview(actor:HqHeroActor,asset:HqAnatomicalAsset):HqAnatomicalPreview{
  const source=actor.mesh;
  if(!(source instanceof Mesh)||!source.geometry||asset.body!==actor.body)throw Error("Invalid anatomical actor");
  const original=source.geometry,originalMaterial=source.material,originalColors=source.useVertexColors,scene=source.getScene();
  const read=(kind:string)=>{const a=source.getVerticesData(kind);if(!a)throw Error("Missing source "+kind);return a;};
  const sourcePositions=read(VertexBuffer.PositionKind),sourceJoints=read(VertexBuffer.MatricesIndicesKind),sourceWeights=read(VertexBuffer.MatricesWeightsKind);
  const oldIndices=source.getIndices();
  if(!oldIndices||source.numBoneInfluencers!==4)throw Error("Unsupported anatomical source skin");
  const headBone=actor.skeleton.bones.find(b=>b.name==="mixamorig:Head");
  if(!headBone||headBone.getIndex()<0)throw Error("Missing anatomical Head joint");
  const headIndex=headBone.getIndex(),fit=fitHqAnatomicalHead(asset,sourcePositions),body=hqAnatomicalBodyIndices(actor.body,sourcePositions,oldIndices);
  const modules:Mesh[]=[],materials:PBRMaterial[]=[],geometries:Geometry[]=[];
  let privateBody:Geometry|null=null,manager:MorphTargetManager|null=null,closed=false;
  const dispose=()=>{
    if(closed)return;closed=true;
    for(const mesh of modules){mesh.morphTargetManager=null;mesh.dispose(false,false);}
    manager?.dispose();manager=null;
    for(const geo of geometries)geo.dispose();
    if(!source.isDisposed()){
      if(privateBody&&source.geometry===privateBody)original.applyToMesh(source);
      source.material=originalMaterial;source.useVertexColors=originalColors;
    }
    privateBody?.dispose();
    for(const mat of materials)mat.dispose();
  };
  const makeMaterial=(part:string,color:Color3,roughness:number)=>{
    const mat=new PBRMaterial(actor.name+":anatomical:"+part,scene);materials.push(mat);
    mat.albedoColor=color;mat.metallic=0;mat.roughness=roughness;
    mat.backFaceCulling=false;mat.twoSidedLighting=true;return mat;
  };
  const neckVertices:number[]=[];
  for(let i=0;i<sourcePositions.length;i+=3)if(sourcePositions[i+1]>=HQ_HEAD_NECK_Y[actor.body]-.025&&sourcePositions[i+1]<=HQ_HEAD_NECK_Y[actor.body]+.006)neckVertices.push(i/3);
  const influence=(p:number[],i:number,blend:number)=>{
    if(blend>=.999||!neckVertices.length)return {joints:[headIndex,0,0,0],weights:[1,0,0,0]};
    let best=neckVertices[0],distance=Infinity;
    for(const n of neckVertices){const d=(sourcePositions[n*3]-p[i*3])**2+(sourcePositions[n*3+1]-p[i*3+1])**2+(sourcePositions[n*3+2]-p[i*3+2])**2;if(d<distance){distance=d;best=n;}}
    const all=new Map<number,number>([[headIndex,blend]]);
    for(let k=0;k<4;k++){const joint=sourceJoints[best*4+k],w=sourceWeights[best*4+k]*(1-blend);all.set(joint,(all.get(joint)??0)+w);}
    const top=[...all].sort((a,b)=>b[1]-a[1]).slice(0,4);
    while(top.length<4)top.push([0,0]);
    const sum=top.reduce((s,n)=>s+n[1],0);
    return {joints:top.map(n=>n[0]),weights:top.map(n=>n[1]/Math.max(sum,1e-8))};
  };
  const meshFor=(part:string,data:{positions:number[];indices:number[];colors:number[]},mat:PBRMaterial,blend?:number[])=>{
    const mesh=source.clone(actor.name+":anatomical:"+part,source.parent,true);
    if(!mesh)throw Error("Could not clone anatomical module");
    modules.push(mesh);
    const vertex=new VertexData(),normals:number[]=[];
    VertexData.ComputeNormals(data.positions,data.indices,normals);
    vertex.positions=data.positions;vertex.indices=data.indices;vertex.normals=normals;vertex.colors=data.colors;
    const j:number[]=[],w:number[]=[];
    for(let i=0;i<data.positions.length/3;i++){const skin=influence(data.positions,i,blend?.[i]??1);j.push(...skin.joints);w.push(...skin.weights);}
    vertex.matricesIndices=j;vertex.matricesWeights=w;
    geometries.push(new Geometry(mesh.name+":geometry",scene,vertex,false,mesh));
    mesh.skeleton=actor.skeleton;mesh.numBoneInfluencers=4;mesh.material=mat;mesh.useVertexColors=true;mesh.hasVertexAlpha=false;
    mesh.isPickable=false;mesh.checkCollisions=false;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(true);
    return mesh;
  };
  const worldCenter=(mesh:Mesh)=>{
    const p=mesh.getPositionData(true,true);if(!p)throw Error("Missing posed anatomical surface");
    const matrix=mesh.computeWorldMatrix(true),low=new Vector3(Infinity,Infinity,Infinity),high=new Vector3(-Infinity,-Infinity,-Infinity),v=new Vector3(),w=new Vector3();
    for(let i=0;i<p.length;i+=3){v.set(p[i],p[i+1],p[i+2]);Vector3.TransformCoordinatesToRef(v,matrix,w);low.minimizeInPlace(w);high.maximizeInPlace(w);}
    return {center:low.add(high).scale(.5),extent:high.subtract(low).length()};
  };
  try{
    const skin=makeMaterial("skin",Color3.FromInts(asset.skin[0],asset.skin[1],asset.skin[2]).toLinearSpace(),.82);
    const eyeMaterial=makeMaterial("eye",Color3.White(),.38);
    // Build private modules before editing the source index buffer.
    const head=meshFor("head",fit,skin,fit.neckBlend);
    const eyes=fit.eyes.map((e,i)=>meshFor("eye-"+i,buildHqAnatomicalEye(e.center,e.radii,asset.iris),eyeMaterial));
    manager=new MorphTargetManager(scene);
    const targets=[["blink",fit.blink],["smile",fit.smile],["open",fit.open]] as const;
    for(const [name,positions] of targets){
      const target=new MorphTarget(name,0,scene),normals:number[]=[];
      VertexData.ComputeNormals(positions,fit.indices,normals);
      target.setPositions(Float32Array.from(positions));target.setNormals(Float32Array.from(normals));manager.addTarget(target);
    }
    head.morphTargetManager=manager;
    privateBody=original.copy(actor.name+":anatomical-body");
    privateBody.applyToMesh(source);source.setIndices(body.indices);source.material=skin;source.useVertexColors=false;
    const setExpression=(time:number,smile:number,open:number,auto:boolean,manualBlink:number)=>{
      if(closed||!manager)return;
      const e=hqAnatomicalExpression(time,smile,open,auto);
      manager.getTarget(0).influence=Math.max(e.blink,Math.max(0,Math.min(1,manualBlink)));
      manager.getTarget(1).influence=e.smile;manager.getTarget(2).influence=e.open;
    };
    return {report:{portrait:asset.portrait,headVertices:fit.positions.length/3,headTriangles:fit.indices.length/3,
      removedTriangles:body.removed,originalTriangles:oldIndices.length/3,bodyTriangles:body.indices.length/3,eyeMeshes:eyes.length,morphTargets:targets.length,frame:fit.frame,source:asset.source},
      setExpression,snapshot:()=>{
        const h=worldCenter(head);
        // Original unrendered head vertices remain available for independent
        // attachment checks even though the old head triangles are excluded.
        const p=source.getPositionData(true,false);if(!p)throw Error("Missing posed source");
        const matrix=source.computeWorldMatrix(true),low=new Vector3(Infinity,Infinity,Infinity),high=new Vector3(-Infinity,-Infinity,-Infinity),v=new Vector3(),w=new Vector3();
        for(let i=0;i<p.length;i+=3){if(sourcePositions[i+1]<HQ_HEAD_NECK_Y[actor.body])continue;v.set(p[i],p[i+1],p[i+2]);Vector3.TransformCoordinatesToRef(v,matrix,w);low.minimizeInPlace(w);high.maximizeInPlace(w);}
        const oldCenter=low.add(high).scale(.5),extent=high.subtract(low).length();
        const deformed=head.getPositionData(false,true);
        let morphDisplacement=0;
        if(deformed)for(let i=0;i<deformed.length;i+=3)morphDisplacement=Math.max(morphDisplacement,
          Math.hypot(deformed[i]-fit.positions[i],deformed[i+1]-fit.positions[i+1],deformed[i+2]-fit.positions[i+2]));
        return {modules:modules.filter(m=>m.isEnabled()).length,skinShared:source.material===head.material,
          influences:[0,1,2].map(i=>manager?.getTarget(i).influence??0),
          headDistance:Vector3.Distance(h.center,oldCenter)/extent,
          eyeDistances:eyes.map(e=>Vector3.Distance(worldCenter(e).center,h.center)/h.extent),bodyTriangles:source.getTotalIndices()/3,morphDisplacement};
      },dispose};
  }catch(error){dispose();throw error;}
}
