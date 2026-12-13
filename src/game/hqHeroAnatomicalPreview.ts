import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {Geometry} from "@babylonjs/core/Meshes/geometry";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {PBRMaterial} from "@babylonjs/core/Materials/PBR/pbrMaterial";
import {RawTexture} from "@babylonjs/core/Materials/Textures/rawTexture";
import {Texture} from "@babylonjs/core/Materials/Textures/texture";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Matrix,Vector3} from "@babylonjs/core/Maths/math.vector";
import {MorphTarget} from "@babylonjs/core/Morph/morphTarget";
import {MorphTargetManager} from "@babylonjs/core/Morph/morphTargetManager";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import {HQ_HEAD_NECK_Y} from "./hqHeroHeadAudit.ts";
import {fitHqAnatomicalHead,hqAnatomicalExpression,hqPortraitRestingExpression,fitHqOralParts,hqEyeGazePositions,hqEyeTargetAngles,hqGazeTarget,type HqGazePreset,type HqAnatomicalAsset,type HqOralAsset} from "./hqHeroAnatomicalHead.ts";
import {hqAnatomicalIdentity,hqSkinDetailNormalMap,HQ_SKIN_DETAIL_SIZE} from "./hqHeroAnatomicalIdentity.ts";
import {buildHqFacialExpressions,buildHqBilateralActions,resolveHqActionMix,measureHqFacialClearance,HQ_EMOTIONS,stepHqEmotion,type HqEmotion,type HqEmotionState} from "./hqHeroFacialExpressions.ts";
import {buildHqAnatomicalGroom,type HqGroomReport} from "./hqHeroAnatomicalGroom.ts";
import {smoothHqFemaleNeckNormals,type HqNeckFairingReport,type HqNeckContourReport,type HqSagittalReport} from "./hqHeroAnatomicalNeck.ts";
import {prepareHqAnatomical,type HqPreparedAnatomical,type HqAnatomicalSource} from "./hqHeroAnatomicalPreparation.ts";

import {HqHeadSteering,type HqHeadSteeringReport} from "./hqHeroHeadSteering.ts";

export type HqFacialAttention=Readonly<{worldTarget?:readonly [number,number,number];track:boolean;headGain?:number}>;
export interface HqAnatomicalPreview{
  readonly report:{readonly portrait:number;readonly headVertices:number;readonly headTriangles:number;readonly removedTriangles:number;
    readonly originalTriangles:number;readonly bodyTriangles:number;readonly eyeMeshes:number;readonly morphTargets:number;
    readonly frame:ReturnType<typeof fitHqAnatomicalHead>["frame"];readonly source:HqAnatomicalAsset["source"];
    readonly identity:ReturnType<typeof hqAnatomicalIdentity>["identity"];readonly complexion:{readonly skin:readonly number[];readonly seamColorGap:number;readonly seamUvGap:number;readonly detailSize:number;readonly pigmentRange:number};
    readonly expressions:ReturnType<typeof buildHqFacialExpressions>[number]["report"][];
    readonly bilateralActions:ReturnType<typeof buildHqBilateralActions>[number]["report"][];
    readonly neckShading:ReturnType<typeof smoothHqFemaleNeckNormals>["report"]|null;
    readonly seamVertices:number;readonly bridgeTriangles:number;readonly neckCut:number;readonly splitTriangles:number;
    readonly oralMeshes:number;readonly jawTravel:number;readonly outwardScalpNormal:number;
    readonly oralMaskVertices:number;readonly maxBridgeEdge:number;readonly maxCollarShift:number;
    readonly bindHead:number[];readonly bindNeck:number[];readonly fairing:HqNeckFairingReport;readonly finishing:HqNeckFairingReport;readonly contour:HqNeckContourReport;readonly sagittal:HqSagittalReport;readonly groom:HqGroomReport};
  setGroomVisible(visible:boolean):void;
  setDetailsVisible(visible:boolean):void;
  setExpression(time:number,smile:number,open:number,auto:boolean,manualBlink:number,gazePreset?:HqGazePreset,inspect?:boolean,emotion?:HqEmotion,intensity?:number,custom?:readonly number[],attention?:HqFacialAttention,absoluteEmotion?:boolean):boolean;
  labAttentionPoint(offset:readonly [number,number,number]):[number,number,number];
  clearHeadSteering():void;
  needsHeadSteeringRefresh():boolean;
  readonly headSteering:HqHeadSteeringReport;
  snapshot():{readonly modules:number;readonly skinShared:boolean;readonly influences:number[];readonly emotion:HqEmotionState;readonly emotionInfluence:number;readonly customMix:ReturnType<typeof resolveHqActionMix>;readonly clearance:ReturnType<typeof measureHqFacialClearance>;readonly browMorphDisplacement:number;readonly headDistance:number;readonly eyeDistances:number[];readonly bodyTriangles:number;readonly morphDisplacement:number;readonly posedSeamGap:number;readonly jawDisplacement:number;readonly gaze:number;readonly headSteering:HqHeadSteeringReport;readonly attention:Readonly<{mode:"manual"|"world"|"rest"|"unreachable";localTarget:readonly number[]|null}>;readonly pupils:number[][];readonly posedPupils:number[][];readonly gazeError:number[];readonly restingBlinkFloor:number;readonly restingGazeYOffset:number;readonly groomModules:number;readonly groomSkinBound:boolean;readonly browMorphTargets:number;readonly detailModules:number;readonly detailSkinBound:boolean;readonly lashMorphDisplacement:number;readonly beardMorphDisplacement:number;readonly beardShadowDelta:number};
  dispose():void;
}
/** Reversible anatomical replacement. A private copy excludes the old head
 * triangles; a genuinely different sculpted mesh is skinned to the same actor.
 * The body and head share a neutral skin material beneath the existing garments.
 * This intentionally isolates anatomy before authored skin/hair art. */
export function readHqAnatomicalSource(actor:HqHeroActor):HqAnatomicalSource{
  const mesh=actor.mesh;
  const read=(kind:string)=>{const a=mesh.getVerticesData(kind);if(!a)throw Error("Missing source "+kind);return a;};
  const indices=mesh.getIndices(),headIndex=actor.skeleton.bones.find(b=>b.name==="mixamorig:Head")?.getIndex()??-1;
  if(!indices||mesh.numBoneInfluencers!==4||headIndex<0)throw Error("Unsupported anatomical source skin");
  return {body:actor.body,headIndex,positions:read(VertexBuffer.PositionKind),normals:read(VertexBuffer.NormalKind),joints:read(VertexBuffer.MatricesIndicesKind),weights:read(VertexBuffer.MatricesWeightsKind),indices};
}

function* buildHqAnatomicalPreview(actor:HqHeroActor,asset:HqAnatomicalAsset,oral:HqOralAsset,prepared?:HqPreparedAnatomical):Generator<string,HqAnatomicalPreview|undefined,void>{
  const source=actor.mesh;
  if(!(source instanceof Mesh)||!source.geometry||asset.body!==actor.body)throw Error("Invalid anatomical actor");
  const original=source.geometry,originalMaterial=source.material,originalColors=source.useVertexColors,scene=source.getScene();
  const read=(kind:string)=>{const a=source.getVerticesData(kind);if(!a)throw Error("Missing source "+kind);return a;};
  const sourcePositions=read(VertexBuffer.PositionKind),sourceNormals=read(VertexBuffer.NormalKind),sourceJoints=read(VertexBuffer.MatricesIndicesKind),sourceWeights=read(VertexBuffer.MatricesWeightsKind);
  const oldIndices=source.getIndices();
  if(!oldIndices||source.numBoneInfluencers!==4)throw Error("Unsupported anatomical source skin");
  const headBone=actor.skeleton.bones.find(b=>b.name==="mixamorig:Head");
  const neckBone=actor.skeleton.bones.find(b=>b.name==="mixamorig:Neck");
  if(!headBone||headBone.getIndex()<0||!neckBone)throw Error("Missing anatomical Head/Neck joint");
  // Bind-space diagnostic only: the source mesh contour remains the fitting
  // authority, rather than assuming a bone origin is the external skin center.
  const bindHead=headBone.getAbsoluteInverseBindMatrix().clone().invert().getTranslation().asArray();
  const bindNeck=neckBone.getAbsoluteInverseBindMatrix().clone().invert().getTranslation().asArray();
  const headIndex=headBone.getIndex();
  const data=prepared??prepareHqAnatomical({body:actor.body,headIndex,positions:sourcePositions,normals:sourceNormals,joints:sourceJoints,weights:sourceWeights,indices:oldIndices},asset,oral);
  if(data.body!==actor.body||data.portrait!==asset.portrait||data.headIndex!==headIndex)throw Error("Wrong prepared anatomy");
  const {fit,bodyReport,expressions,bilateral,neckShading,seamColorGap,seamUvGap,pigmentRange,mouth,groom}=data;
  const modules:Mesh[]=[],materials:PBRMaterial[]=[],geometries:Geometry[]=[];
  let privateBody:Geometry|null=null,manager:MorphTargetManager|null=null,skinDetail:RawTexture|null=null,closed=false,gaze=0,restingBlinkFloor=0,restingGazeYOffset=0;
  const auxiliaryManagers:MorphTargetManager[]=[];
  let emotionState:HqEmotionState={name:"neutral",weight:0},lastExpressionTime=0,emotionInfluence=0;
  let customMix=resolveHqActionMix(fit,bilateral,[],0,0),mixKey="";
  let attentionReport:{mode:"manual"|"world"|"rest"|"unreachable";localTarget:readonly number[]|null}={mode:"manual",localTarget:null};
  let steering:HqHeadSteering|null=null;
  const dispose=()=>{
    if(closed)return;closed=true;steering?.clear();steering=null;
    for(const mesh of modules){mesh.morphTargetManager=null;mesh.dispose(false,false);}
    manager=null;for(const m of auxiliaryManagers)m.dispose();
    for(const geo of geometries)geo.dispose();
    if(!source.isDisposed()){
      if(privateBody&&source.geometry===privateBody)original.applyToMesh(source);
      source.material=originalMaterial;source.useVertexColors=originalColors;
    }
    privateBody?.dispose();
    for(const mat of materials)mat.dispose();
    skinDetail?.dispose();skinDetail=null;
  };
  const makeMaterial=(part:string,color:Color3,roughness:number)=>{
    const mat=new PBRMaterial(actor.name+":anatomical:"+part,scene);materials.push(mat);
    mat.albedoColor=color;mat.metallic=0;mat.roughness=roughness;
    mat.backFaceCulling=false;mat.twoSidedLighting=false;return mat;
  };
  const vertexFor=(part:string,updatable=false)=>{
    const d=data.meshes[part];if(!d)throw Error("Missing prepared mesh "+part);
    const vertex=new VertexData();
    // The head/eye buffers are actor-private because details and gaze mutate them.
    vertex.positions=updatable?d.positions.slice():d.positions;
    vertex.normals=updatable?d.normals.slice():d.normals;
    vertex.colors=updatable?d.colors.slice():d.colors;
    vertex.indices=d.indices;vertex.matricesIndices=d.matricesIndices;vertex.matricesWeights=d.matricesWeights;
    if(d.uvs)vertex.uvs=d.uvs;
    return vertex;
  };
  const meshFor=(part:string,mat:PBRMaterial,updatable=false)=>{
    const mesh=source.clone(actor.name+":anatomical:"+part,source.parent,true);
    if(!mesh)throw Error("Could not clone anatomical module");
    modules.push(mesh);
    geometries.push(new Geometry(mesh.name+":geometry",scene,vertexFor(part,updatable),updatable,mesh));
    mesh.skeleton=actor.skeleton;mesh.numBoneInfluencers=4;mesh.material=mat;mesh.useVertexColors=true;mesh.hasVertexAlpha=false;
    mesh.isPickable=false;mesh.checkCollisions=false;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(true);
    return mesh;
  };
  const morphFor=(part:string,mesh:Mesh)=>{
    const m=new MorphTargetManager(scene);
    auxiliaryManagers.push(m);
    // Register the complete target set with one synchronization/upload.
    m.areUpdatesFrozen=true;
    try{
      for(const row of data.morphs[part]){
        const target=new MorphTarget(row.name,0,scene);
        target.setPositions(row.positions);target.setNormals(row.normals);m.addTarget(target);
      }
      // Runtime never enables independent Lab custom actions. At most five
      // targets can be active (blink/smile/open + emotion/blink companion).
      if(prepared&&data.morphs[part].length>1)m.numMaxInfluencers=5;
    }finally{m.areUpdatesFrozen=false;}
    mesh.morphTargetManager=m;return m;
  };
  const worldCenter=(mesh:Mesh)=>{
    const p=mesh.getPositionData(true,true);if(!p)throw Error("Missing posed anatomical surface");
    const matrix=mesh.computeWorldMatrix(true),low=new Vector3(Infinity,Infinity,Infinity),high=new Vector3(-Infinity,-Infinity,-Infinity),v=new Vector3(),w=new Vector3();
    for(let i=0;i<p.length;i+=3){v.set(p[i],p[i+1],p[i+2]);Vector3.TransformCoordinatesToRef(v,matrix,w);low.minimizeInPlace(w);high.maximizeInPlace(w);}
    return {center:low.add(high).scale(.5),extent:high.subtract(low).length()};
  };
  let completed=false;
  try{
    const skin=makeMaterial("skin",Color3.FromInts(asset.skin[0],asset.skin[1],asset.skin[2]).toLinearSpace(),.68);
    skinDetail=RawTexture.CreateRGBATexture(hqSkinDetailNormalMap(),HQ_SKIN_DETAIL_SIZE,HQ_SKIN_DETAIL_SIZE,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
    skinDetail.name=actor.name+":anatomical:skin-detail";skinDetail.gammaSpace=false;skinDetail.wrapU=Texture.WRAP_ADDRESSMODE;skinDetail.wrapV=Texture.WRAP_ADDRESSMODE;skinDetail.level=.18;
    skin.bumpTexture=skinDetail;
    const eyeMaterial=makeMaterial("eye",Color3.White(),.29);
    const dental=makeMaterial("teeth",Color3.FromInts(219,207,187).toLinearSpace(),.42);
    const tongueMaterial=makeMaterial("tongue",Color3.FromInts(137,66,64).toLinearSpace(),.67);
    // Build private modules before editing the source index buffer.
    const head=meshFor("head",skin,true);yield "head";
    const hairMaterial=makeMaterial("hair",Color3.White(),.68),browMaterial=makeMaterial("brows",Color3.White(),.83);
    const hairMesh=groom.hair?meshFor("hair",hairMaterial):null;yield "hair";
    const browMesh=meshFor("brows",browMaterial);
    const groomMeshes=hairMesh?[hairMesh,browMesh]:[browMesh];
    if(groom.headwear){
      const fabric=makeMaterial("portrait-cloth",Color3.White(),.96);
      groomMeshes.push(meshFor("headwear",fabric));
      yield "headwear";
    }
    if(groom.jewelry){
      const gold=makeMaterial("portrait-gold",Color3.White(),.39);gold.metallic=.75;
      groomMeshes.push(meshFor("portrait-earrings",gold));
    }
    const browManager=morphFor("brows",browMesh);yield "brows";
    const setGroomVisible=(visible:boolean)=>{if(!closed)for(const mesh of groomMeshes)mesh.setEnabled(visible);};
    const detailMaterial=makeMaterial("facial-hair",Color3.White(),.88);
    const detailMeshes:Mesh[]=[],detailManagers:MorphTargetManager[]=[];
    const detailFor=(name:string)=>{
      const mesh=meshFor(name,detailMaterial),m=morphFor(name,mesh);
      detailManagers.push(m);detailMeshes.push(mesh);return mesh;
    };
    const lashMesh=detailFor("lashes");yield "lashes";
    const beardMesh=groom.beard.length?detailFor("beard"):null;yield "beard";
    const setDetailsVisible=(visible:boolean)=>{
      if(closed)return;
      for(const mesh of detailMeshes)mesh.setEnabled(visible);
      if(beardMesh)head.updateVerticesData(VertexBuffer.ColorKind,visible?groom.beardShadow:fit.colors);
    };
    setDetailsVisible(true);
    const beardShadowDelta=()=>{
      const colors=head.getVerticesData(VertexBuffer.ColorKind);let max=0;
      if(colors)for(let i=0;i<colors.length;i++)max=Math.max(max,Math.abs(colors[i]-fit.colors[i]));
      return max;
    };
    const detailTravel=(mesh:Mesh|null,rest:number[])=>{
      const p=mesh?.getPositionData(false,true);let max=0;
      if(p)for(let i=0;i<p.length;i+=3)max=Math.max(max,Math.hypot(p[i]-rest[i],p[i+1]-rest[i+1],p[i+2]-rest[i+2]));
      return max;
    };
    const eyeData=fit.eyes.map((e,i)=>{
      const mesh=meshFor("eye-"+i,eyeMaterial,true),rest=data.eyeRest[i];
      return {mesh,rest,center:e.center,radii:e.radii,yaw:NaN,pitch:NaN,pupil:rest.slice(0,3),error:0};
    });
    yield "eyes";
    const eyes=eyeData.map(e=>e.mesh);
    const eyeCenter=new Vector3(...fit.eyes[0].center).add(new Vector3(...fit.eyes[1].center)).scale(.5);
    steering=new HqHeadSteering(actor,headIndex,eyeCenter);
    const labAttentionPoint=(offset:readonly [number,number,number]):[number,number,number]=>{
      // Fixed point relative to neutral actor mesh, not attached to the
      // animated head. Its world position is deliberately independent of
      // the eye/head pose so that a turn does not drag the target along.
      const p=Vector3.TransformCoordinates(eyeCenter.add(new Vector3(...offset)),source.computeWorldMatrix(true));
      return [p.x,p.y,p.z];
    };
    const localAttention=(world:readonly [number,number,number]):[number,number,number]|null=>{
      if(!world.every(Number.isFinite))return null;
      const matrices=actor.skeleton.getTransformMatrices(source);
      if(!matrices||matrices.length<(headIndex+1)*16)return null;
      // The anatomical eye meshes are weighted 100% to this joint. Undo
      // exactly the same skinning matrix and mesh world transform used
      // by the renderer, not just the actor's unposed root heading.
      const skin=Matrix.FromArray(matrices,headIndex*16);
      if(Math.abs(skin.determinant())<1e-10)return null;
      const local=Vector3.TransformCoordinates(new Vector3(...world),source.computeWorldMatrix(true).clone().invert());
      const target=Vector3.TransformCoordinates(local,skin.invert());
      if(![target.x,target.y,target.z].every(Number.isFinite)||target.z<=eyeCenter.z+.015)return null;
      return [target.x,target.y,target.z];
    };
    // Rotate the actual iris-bearing vertices in normalized ellipsoid space.
    // This leaves the eyeball envelope unchanged, unlike blended gaze morphs.
    const updateGaze=(target:readonly [number,number,number])=>{
      for(const eye of eyeData){
        const {yaw,pitch}=hqEyeTargetAngles(eye.center,target,eye.radii);
        if(Math.abs(eye.yaw-yaw)<.001&&Math.abs(eye.pitch-pitch)<.001)continue;
        eye.yaw=yaw;eye.pitch=pitch;
        const positions=hqEyeGazePositions(eye.rest,eye.center,eye.radii,yaw,pitch),normals:number[]=[];
        for(let i=0;i<positions.length;i+=3){
          const n=[0,1,2].map(k=>(positions[i+k]-eye.center[k])/(eye.radii[k]**2)),length=Math.hypot(...n)||1;
          normals.push(...n.map(v=>v/length));
        }
        eye.mesh.updateVerticesData(VertexBuffer.PositionKind,positions);
        eye.mesh.updateVerticesData(VertexBuffer.NormalKind,normals);
        eye.pupil=positions.slice(0,3);
        // Compare the actual normalized iris pole to the bounded target ray.
        const actual=eye.pupil.map((v,k)=>(v-eye.center[k])/eye.radii[k]);
        const expected=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
        eye.error=Math.hypot(...actual.map((v,k)=>v-expected[k]));
      }
      gaze=eyeData.reduce((sum,e)=>sum+e.yaw,0)/eyeData.length;
    };
    const jawManagers:MorphTargetManager[]=[];
    let lowerMesh:Mesh|null=null,lowerRest:number[]=[];
    for(const part of mouth.parts){
      const mesh=meshFor("oral-"+part.name,part.name==="tongue"?tongueMaterial:dental);
      if(part.name!=="upper"){
        if(part.name==="lower"){lowerMesh=mesh;lowerRest=part.positions;}
        jawManagers.push(morphFor("oral-"+part.name,mesh));
      }
      yield "oral-"+part.name;
    }
    manager=morphFor("head",head);
    const targets=data.morphs.head;yield "head-morphs";
    privateBody=new Geometry(actor.name+":anatomical-body",scene,vertexFor("body"),false,source);
    source.material=skin;source.useVertexColors=true;yield "body";
    const hn=head.getVerticesData(VertexBuffer.NormalKind)!;
    let outwardScalpNormal=0,scalpCount=0;
    for(let i=0;i<fit.positions.length;i+=3)if(fit.positions[i+1]>fit.frame.top-.008){outwardScalpNormal+=hn[i+1];scalpCount++;}
    outwardScalpNormal/=Math.max(1,scalpCount);
    const setExpression=(time:number,smile:number,open:number,auto:boolean,manualBlink:number,preset:HqGazePreset=auto?"auto":"center",inspect=false,emotion:HqEmotion="neutral",intensity=1,custom:readonly number[]=[],attention?:HqFacialAttention,absoluteEmotion=false)=>{
      if(closed||!manager)return false;
      const e=hqAnatomicalExpression(time,smile,open,auto),previousEmotion=emotionState;
      emotionState=absoluteEmotion?{name:emotion,weight:emotion==="neutral"?0:Math.max(0,Math.min(1,Number.isFinite(intensity)?intensity:0))}:stepHqEmotion(emotionState,emotion,intensity,time-lastExpressionTime);lastExpressionTime=time;
      const weight=emotionState.weight,index=HQ_EMOTIONS.findIndex(n=>n===emotionState.name);
      const resting=hqPortraitRestingExpression(asset.portrait,preset,auto,inspect);
      restingBlinkFloor=resting.blinkFloor*(1-weight);restingGazeYOffset=resting.gazeYOffset*(1-weight);
      const blink=Math.max(e.blink,restingBlinkFloor,Math.max(0,Math.min(1,manualBlink)));
      // Only the lid envelope yields to a blink; the matching companion
      // keeps the expression mouth and jaw while the eyes are closed.
      emotionInfluence=index<0?0:weight;
      manager.getTarget(0).influence=blink;
      manager.getTarget(1).influence=e.smile*(1-weight);manager.getTarget(2).influence=e.open*(1-weight);
      for(let i=0;i<expressions.length;i++){
        manager.getTarget(3+i).influence=i===index?emotionInfluence*(1-blink):0;
        manager.getTarget(3+expressions.length+i).influence=i===index?emotionInfluence*blink:0;
      }
      const manual=emotion==="neutral"&&weight===0?custom:[];
      const key=manual.join(",")+"|"+e.smile+"|"+e.open;
      const changed=key!==mixKey;
      if(changed){customMix=resolveHqActionMix(fit,bilateral,manual,e.smile,e.open);mixKey=key;}
      for(let i=0;i<bilateral.length;i++)manager.getTarget(3+expressions.length*2+i).influence=customMix.weights[i]*(bilateral[i].lid?1-blink:1);
      for(let i=0;i<targets.length;i++){
        browManager.getTarget(i).influence=manager.getTarget(i).influence;
        for(const m of detailManagers)m.getTarget(i).influence=manager.getTarget(i).influence;
      }
      const jaw=e.open*(1-weight)+(index<0?0:expressions[index].jaw*emotionInfluence);
      for(const m of jawManagers)m.getTarget(0).influence=jaw;
      // First steer the actual joint, then solve the remaining eye target
      // against the corrected skin transform. Manual Lab gaze stays eyes-only.
      steering?.apply(attention?.track?attention.worldTarget:undefined,attention?.headGain??0);
      let target=hqGazeTarget(fit.eyes,time,preset==="auto"&&!auto?"center":preset,inspect);
      attentionReport={mode:"manual",localTarget:null};
      if(attention){
        const local=attention.track&&attention.worldTarget?localAttention(attention.worldTarget):null;
        if(local){target=local;attentionReport={mode:"world",localTarget:local};}
        else{
          target=hqGazeTarget(fit.eyes,time,"center",false);
          attentionReport={mode:attention.track&&attention.worldTarget?"unreachable":"rest",localTarget:null};
        }
        // Explicit attention supersedes the neutral portrait's idle gaze.
        restingGazeYOffset=0;
      }
      updateGaze([target[0],target[1]+restingGazeYOffset,target[2]]);
      return changed||previousEmotion.name!==emotionState.name||previousEmotion.weight!==emotionState.weight;
    };
    const result:HqAnatomicalPreview={report:{portrait:asset.portrait,headVertices:fit.positions.length/3,headTriangles:fit.indices.length/3,
      removedTriangles:bodyReport.removedTriangles,originalTriangles:oldIndices.length/3,bodyTriangles:bodyReport.triangles,eyeMeshes:eyes.length,morphTargets:targets.length,frame:fit.frame,source:asset.source,
      identity:fit.identity,complexion:{skin:asset.skin,seamColorGap,seamUvGap,detailSize:skinDetail.getSize().width,pigmentRange},
      expressions:expressions.map(e=>e.report),bilateralActions:bilateral.map(e=>e.report),neckShading:neckShading,seamVertices:fit.seamPairs.length,bridgeTriangles:fit.bridgeTriangles,neckCut:bodyReport.cut,splitTriangles:bodyReport.splitTriangles,oralMeshes:mouth.parts.length,jawTravel:mouth.jawTravel,outwardScalpNormal,oralMaskVertices:fit.oralMaskVertices,
      maxBridgeEdge:fit.maxBridgeEdge,maxCollarShift:fit.maxCollarShift,bindHead,bindNeck,fairing:fit.fairing,finishing:fit.finishing,contour:fit.contour,sagittal:fit.sagittal,groom:groom.report},
      setGroomVisible,setDetailsVisible,setExpression,labAttentionPoint,clearHeadSteering:()=>steering?.clear(),needsHeadSteeringRefresh:()=>steering?.needsRefresh()??false,get headSteering(){return steering?.report??{mode:"rest",yaw:0,pitch:0,angle:0};},snapshot:()=>{
        const h=worldCenter(head);
        // Original unrendered head vertices remain available for independent
        // attachment checks even though the old head triangles are excluded.
        const p=source.getPositionData(true,false);if(!p)throw Error("Missing posed source");
        const matrix=source.computeWorldMatrix(true),low=new Vector3(Infinity,Infinity,Infinity),high=new Vector3(-Infinity,-Infinity,-Infinity),v=new Vector3(),w=new Vector3();
        for(let i=0;i<sourcePositions.length;i+=3){if(sourcePositions[i+1]<HQ_HEAD_NECK_Y[actor.body])continue;v.set(p[i],p[i+1],p[i+2]);Vector3.TransformCoordinatesToRef(v,matrix,w);low.minimizeInPlace(w);high.maximizeInPlace(w);}
        const oldCenter=low.add(high).scale(.5),extent=high.subtract(low).length();
        const deformed=head.getPositionData(false,true);
        let morphDisplacement=0;
        if(deformed)for(let i=0;i<deformed.length;i+=3)morphDisplacement=Math.max(morphDisplacement,
          Math.hypot(deformed[i]-fit.positions[i],deformed[i+1]-fit.positions[i+1],deformed[i+2]-fit.positions[i+2]));
        const posedHead=head.getPositionData(true,true);
        if(!posedHead)throw Error("Missing posed seam surface");
        let posedSeamGap=0,jawDisplacement=0;
        for(const pair of fit.seamPairs){
          const a=pair.head*3,b=pair.body*3;
          posedSeamGap=Math.max(posedSeamGap,Math.hypot(posedHead[a]-p[b],posedHead[a+1]-p[b+1],posedHead[a+2]-p[b+2]));
        }
        const lower=lowerMesh?.getPositionData(false,true);
        if(lower)for(let i=0;i<lower.length;i+=3)jawDisplacement=Math.max(jawDisplacement,
          Math.hypot(lower[i]-lowerRest[i],lower[i+1]-lowerRest[i+1],lower[i+2]-lowerRest[i+2]));
        return {modules:modules.filter(m=>m.isEnabled()).length,skinShared:source.material===head.material,
          groomModules:groomMeshes.filter(m=>m.isEnabled()).length,groomSkinBound:groomMeshes.every(m=>m.skeleton===actor.skeleton&&m.numBoneInfluencers===4),
          browMorphTargets:browManager.numTargets,emotion:{...emotionState},emotionInfluence,customMix,clearance:measureHqFacialClearance(fit,deformed??fit.positions),browMorphDisplacement:detailTravel(browMesh,groom.brows),
          detailModules:detailMeshes.filter(m=>m.isEnabled()).length,
          detailSkinBound:detailMeshes.every(m=>m.skeleton===actor.skeleton&&m.numBoneInfluencers===4&&m.morphTargetManager?.numTargets===targets.length),
          lashMorphDisplacement:detailTravel(lashMesh,groom.lashes),beardMorphDisplacement:detailTravel(beardMesh,groom.beard),beardShadowDelta:beardShadowDelta(),
          influences:targets.map((_,i)=>manager?.getTarget(i).influence??0),
          headDistance:Vector3.Distance(h.center,oldCenter)/extent,
          eyeDistances:eyes.map(e=>Vector3.Distance(worldCenter(e).center,h.center)/h.extent),bodyTriangles:source.getTotalIndices()/3,morphDisplacement,posedSeamGap,jawDisplacement,gaze,headSteering:steering?.report??{mode:"rest",yaw:0,pitch:0,angle:0},attention:attentionReport,
          pupils:eyes.map(e=>Array.from(e.getVerticesData(VertexBuffer.PositionKind)!).slice(0,3)),
          posedPupils:eyes.map(e=>Array.from(e.getPositionData(true,false)!).slice(0,3)),gazeError:eyeData.map(e=>e.error),restingBlinkFloor,restingGazeYOffset};
      },dispose};
    completed=true;return result;
  }finally{if(!completed)dispose();}
}
export function createHqAnatomicalPreview(actor:HqHeroActor,asset:HqAnatomicalAsset,oral:HqOralAsset):HqAnatomicalPreview{
  const builder=buildHqAnatomicalPreview(actor,asset,oral);
  let step=builder.next();while(!step.done)step=builder.next();
  if(!step.value)throw Error("Anatomical build did not finish");
  return step.value;
}

/** Runtime GPU stages yield to a paint between modules. Only one actor
 * uploads at a time; cancelling a request cleans up its partial geometry. */
let uploadTail:Promise<unknown>=Promise.resolve();
export function createHqRuntimeAnatomicalPreview(actor:HqHeroActor,asset:HqAnatomicalAsset,oral:HqOralAsset,prepared:HqPreparedAnatomical,signal:AbortSignal){
  const queuedAt=performance.now();
  const task=uploadTail.catch(()=>{}).then(async()=>{
    const started=performance.now();let maxStepMs=0,steps=0;
    const builder=buildHqAnatomicalPreview(actor,asset,oral,prepared);
    try{
      for(;;){
        if(signal.aborted||actor.anchor.isDisposed()||actor.mesh.getScene().isDisposed)throw Error("Anatomical upload cancelled");
        const before=performance.now(),step=builder.next();
        maxStepMs=Math.max(maxStepMs,performance.now()-before);
        if(step.done){
          if(!step.value)throw Error("Anatomical upload incomplete");
          return {preview:step.value,queueMs:started-queuedAt,uploadMs:performance.now()-started,maxStepMs,steps};
        }
        steps++;
        // Let the browser render and handle input even during several arrivals.
        await new Promise<void>(resolve=>{
          if(document.hidden){setTimeout(resolve,16);return;}
          let finished=false,frame=0;
          const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);cancelAnimationFrame(frame);resolve();};
          const timer=setTimeout(finish,80);
          frame=requestAnimationFrame(()=>setTimeout(finish,0));
        });
      }
    }finally{builder.return(undefined);}
  });
  uploadTail=task.then(()=>{},()=>{});return task;
}

