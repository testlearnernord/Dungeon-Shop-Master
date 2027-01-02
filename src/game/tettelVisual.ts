import type {AbstractMesh} from "@babylonjs/core/Meshes/abstractMesh";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {AnimationGroup} from "@babylonjs/core/Animations/animationGroup";
import {Material} from "@babylonjs/core/Materials/material";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Scene} from "@babylonjs/core/scene";
import {loadAssetContainerAsync} from "@babylonjs/core/Loading/sceneLoader";
import type {AssetContainer} from "@babylonjs/core/assetContainer";
import "@babylonjs/loaders/glTF/2.0";
import {createDungeonGhoulVisual,type GhoulVisual} from "./dungeonGhoulVisual.ts";
import {sampleTettelMotion,sampleTettelAmbient,sampleTettelCashierGesture,tettelCarryStyle,
  TETTEL_CLIP_INDICES,TETTEL_IDLE_SAFE_SECONDS,type TettelPhase,type TettelCarryStyle} from "./tettelMotion.ts";
import type {ItemId} from "./economy.ts";
import {aimBone,findArm,orientRigPalm,reachRigWrist,createTettelArmPose,type TettelArmPose} from "./tettelArmPose.ts";

/** Target: a shorter worker than the 1.95m dungeon Ghoul. */
export const TETTEL_VISUAL_HEIGHT=1.65;
export interface TettelVisual {
  readonly root:TransformNode;
  readonly ready:Promise<boolean>;
  sit(anchor:Vector3,lookAt:Vector3,time:number,weight?:number):void;
  standOn(ground:(z:number)=>number):void;
  dragGrip():Vector3;
  readonly canWave:boolean;
  wave(blend:number,swing:number):void;
  animate(phase:TettelPhase,time:number,walkDistanceMetres?:number,
    cargoItemId?:ItemId|null,cashierServiceAgeSeconds?:number,
    nearbyLookYaw?:number,nearbyLookPitch?:number,lookTargetKind?:string|null,carryingBody?:boolean,embrace?:number):void;
  dispose():void;
}

/** Physical employee state owns all work/movement. This is purely a
 * presentation for Tettel's source Tripo character and selected clips.
 * The 11-clip original GLB is bundled unchanged; selection is non-destructive. */
export function createTettelVisual(scene:Scene,id:string):TettelVisual{
  const root=new TransformNode("employee-"+id,scene);
  root.metadata={employeeId:id,peaceful:true,visualId:"tripo-tettel",
    tripoStatus:"loading",animationClip:null};
  root.setEnabled(false);
  let container:AssetContainer|null=null;
  let clips:AnimationGroup[]=[];
  let active:AnimationGroup|null=null;
  let activeFrame=0;
  let transition:{previous:AnimationGroup,frame:number,elapsed:number}|null=null;
  let fallback:GhoulVisual|null=null;
  let armPose:TettelArmPose|null=null;
  let footSupport:ReturnType<typeof soleSupport>;
  let seatTime=0;
  let seat:ReturnType<typeof seatedPose>|undefined;
  let carryBlend=0;
  let scratchBlend=0;
  let apronBlend=0;
  let fidgetBlend=0;
  let nearbyLookBlend=0;
  let nearbyPitchBlend=0;
  let attentionBlend=0;
  let ambientSeconds=0;
  let lastCarryStyle:TettelCarryStyle="none";
  let disposed=false;
  scene.onDisposeObservable.addOnce(()=>{disposed=true;});
  const animate=(phase:TettelPhase,time:number,walkDistanceMetres=0,
    cargoItemId:ItemId|null=null,cashierServiceAgeSeconds=Infinity,
    nearbyLookYaw=0,nearbyLookPitch=0,lookTargetKind:string|null=null,carryingBody=false,embrace=0,elapsed=scene.getEngine().getDeltaTime()/1000)=>{
    if(disposed)return;
    if(fallback){
      fallback.animate(phase==="move"?"move":"idle",time);
      return;
    }
    const sample=sampleTettelMotion(phase,time,walkDistanceMetres);
    const next=clips[TETTEL_CLIP_INDICES[sample.clip]];
    if(!next)return;
    if(active!==next){
      transition?.previous.stop();
      transition=active?{previous:active,frame:activeFrame,elapsed:0}:null;
      active=next;
      next.start(false);
      next.pause();
    }
    const dt=Math.min(.1,Math.max(0,elapsed));
    const frame=next.from+(next.to-next.from)*sample.progress;
    // Explicit, short crossfade between distinct authored clips. Babylon's
    // per-group enableBlending alone does not retain the old sampled pose.
    if(transition){
      transition.elapsed=Math.min(.18,transition.elapsed+dt);
      const n=transition.elapsed/.18;
      const weight=n*n*(3-2*n);
      transition.previous.setWeightForAllAnimatables(1-weight);
      next.setWeightForAllAnimatables(weight);
      transition.previous.goToFrame(transition.frame);
      next.goToFrame(frame);
      if(weight>=1){transition.previous.stop();transition=null;}
    }else{
      next.setWeightForAllAnimatables(1);
      next.goToFrame(frame);
    }
    activeFrame=frame;
    root.metadata.clipBlendActive=!!transition;
    // Keep the accepted walk untouched below the shoulders. The arms are
    // guided to the physical carried item after each authored pose sample.
    // Blend in/out without resetting the gait on every task switch.
    ambientSeconds+=dt;
    const carryStyle=carryingBody?"drag":tettelCarryStyle(cargoItemId);
    if(carryStyle!=="none")lastCarryStyle=carryStyle;
    // Small merchandise rides in one hand. Big equipment uses two separated
    // grips; never place both wrists on top of a tiny healing herb or loaf.
    const requestedCarry=phase==="corpse-pickup"?Math.max(0,Math.min(1,(time-.45)*2)):
      phase==="corpse-deposit"?Math.max(0,1-time):
      carryStyle!=="none"&&!(phase==="stock"&&sample.workGesture)?1:0;
    carryBlend+=(requestedCarry-carryBlend)*Math.min(1,dt*7);
    const ambient=sampleTettelAmbient(ambientSeconds);
    const requestedScratch=phase==="idle"&&carryStyle==="none"
      ?ambient.scratchWeight:0;
    scratchBlend+=(requestedScratch-scratchBlend)*Math.min(1,dt*10);
    const ambientAllowed=phase==="idle"&&carryStyle==="none";
    apronBlend+=((ambientAllowed?ambient.apronWeight:0)-apronBlend)*
      Math.min(1,dt*9);
    fidgetBlend+=((ambientAllowed?ambient.fidgetWeight:0)-fidgetBlend)*
      Math.min(1,dt*9);
    const attentionAllowed=(phase==="idle"||phase==="cashier")&&
      carryStyle==="none";
    const intendedLook=attentionAllowed&&Number.isFinite(nearbyLookYaw)?
      Math.max(-.52,Math.min(.52,nearbyLookYaw)):0;
    const intendedPitch=attentionAllowed&&Number.isFinite(nearbyLookPitch)?
      Math.max(-.22,Math.min(.22,nearbyLookPitch)):0;
    // A readable glance without a snap on target changes.
    nearbyLookBlend+=(intendedLook-nearbyLookBlend)*Math.min(1,dt*5.2);
    nearbyPitchBlend+=(intendedPitch-nearbyPitchBlend)*Math.min(1,dt*5.2);
    const targeted=attentionAllowed&&lookTargetKind!==null?1:0;
    attentionBlend+=(targeted-attentionBlend)*Math.min(1,dt*5.2);
    const cashier=phase==="cashier"&&carryStyle==="none"
      ?sampleTettelCashierGesture(cashierServiceAgeSeconds)
      :sampleTettelCashierGesture(Infinity);
    const activeStyle=phase==="corpse-pickup"||phase==="corpse-deposit"?"drag":carryStyle!=="none"?carryStyle:lastCarryStyle;
    const handError=armPose?.apply({
      carryStyle:activeStyle,carryWeight:carryBlend,embrace,
      receiveWeight:cashier.receiveWeight,offerWeight:cashier.offerWeight,
      receivePinch:cashier.receivePinch,
      scratchWeight:scratchBlend,scratchStroke:ambient.scratchStroke,
      apronWeight:apronBlend,fidgetWeight:fidgetBlend,
      headYaw:attentionAllowed?(phase==="idle"?ambient.lookYaw:0)+nearbyLookBlend:0,
      headNod:phase==="idle"?ambient.headNod:cashier.headNod,
      headPitch:nearbyPitchBlend,
      headAttentionBlend:attentionBlend,
    })??0;
    root.metadata.armPoseMode=carryBlend>.02?"carry-"+activeStyle:
      cashier.receiveWeight>.02?"cashier-receive":
      cashier.offerWeight>.02?"cashier-offer":
      scratchBlend>.02?"scratch":
      apronBlend>.02?"apron-tug":
      fidgetBlend>.02?"finger-fidget":"authored";
    root.metadata.carryStyle=carryStyle;
    root.metadata.carryBlend=carryBlend;
    root.metadata.scratchBlend=scratchBlend;
    root.metadata.apronBlend=apronBlend;
    root.metadata.fidgetBlend=fidgetBlend;
    root.metadata.lookYaw=nearbyLookBlend;
    root.metadata.lookPitch=nearbyPitchBlend;
    root.metadata.lookAttentionBlend=attentionBlend;
    root.metadata.lookTargetKind=attentionAllowed?lookTargetKind:null;
    root.metadata.cashierReceive=+cashier.receiveWeight.toFixed(3);
    root.metadata.cashierOffer=+cashier.offerWeight.toFixed(3);
    root.metadata.handGripError=handError;
    root.metadata.animationClip=sample.clip;
    root.metadata.animationPhase=phase;
    root.metadata.animationProgress=sample.progress;
    root.metadata.workGesture=sample.workGesture;
    root.metadata.walkDistanceMetres=walkDistanceMetres;
  };
  const ready=(async():Promise<boolean>=>{
    let staged:AssetContainer|null=null;
    try{
      const url=import.meta.env.BASE_URL+"assets/models/tettel-tripo.glb";
      staged=await loadAssetContainerAsync(url,scene);
      if(disposed||root.isDisposed()){staged.dispose();return false;}
      const geometry=staged.meshes.filter(mesh=>mesh.getTotalVertices()>0);
      // Babylon may expose a non-deforming root differently from the 66
      // canonical glTF skin joints. Require the skinned rig, not one exact
      // importer-specific bone count.
      const runtimeBones=staged.skeletons[0]?.bones.length??0;
      if(geometry.length!==1||runtimeBones<65||
        staged.animationGroups.length!==11)
        throw Error("Tettel GLB missing the expected 66-joint, 11-clip skeleton");
      staged.addAllToScene();
      const pivot=new TransformNode("tettel-model-pivot-"+id,scene);
      pivot.parent=root;
      const bounds=geometry[0].getBoundingInfo().boundingBox;
      const height=bounds.maximum.y-bounds.minimum.y;
      if(!Number.isFinite(height)||height<=.05)
        throw Error("Invalid Tettel mesh height");
      const scale=Math.min(12,Math.max(.25,TETTEL_VISUAL_HEIGHT/height));
      pivot.scaling.setAll(scale);
      pivot.position.y=-bounds.minimum.y*scale;
      for(const node of staged.transformNodes)
        if(!node.parent)node.parent=pivot;
      for(const mesh of staged.meshes){
        if(!mesh.parent)mesh.parent=pivot;
        mesh.isPickable=false;
        mesh.checkCollisions=false;
        if(mesh.material){
          mesh.material.alpha=1;
          mesh.material.transparencyMode=Material.MATERIAL_OPAQUE;
          mesh.material.forceDepthWrite=true;
        }
      }
      // Some Babylon glTF imports expose joint nodes through linked bones,
      // not exclusively through the container's transform-node collection.
      const rigNodes=staged.transformNodes.slice();
      for(const bone of staged.skeletons[0].bones){
        const node=bone.getTransformNode();
        if(node&&!rigNodes.includes(node))rigNodes.push(node);
      }
      const rigOrigin=rigNodes.find(node=>node.name==="Armature");
      if(rigOrigin)seat=seatedPose(root,rigNodes,rigOrigin);
      armPose=rigOrigin?createTettelArmPose(rigNodes,rigOrigin):null;
      if(!armPose)console.warn("Tettel optional arm pose unavailable; original rig stays visible");
      clips=staged.animationGroups;
      for(const group of clips){
        group.stop();
        group.enableBlending=true;
        group.blendingSpeed=.045;
      }
      container=staged;
      root.metadata.tripoStatus="ready";
      root.metadata.tripoUrl=url;
      root.metadata.tripoClipCount=clips.length;
      root.metadata.tripoBoneCount=runtimeBones;
      root.metadata.armPoseAvailable=!!armPose;
      root.metadata.geometryCount=1;
      root.metadata.visualHeight=TETTEL_VISUAL_HEIGHT;
      root.metadata.idleSampleWindowSeconds=TETTEL_IDLE_SAFE_SECONDS;
      root.metadata.animationCadence="distance-locked-walk-smooth-idle";
      root.metadata.authoredMeshHeight=height;
      root.metadata.scaleFactor=scale;
      return true;
    }catch(error){
      if(staged&&staged!==container)staged.dispose();
      if(disposed||root.isDisposed())return false;
      root.metadata.tripoStatus="fallback-loading";
      root.metadata.tripoError=String(error);
      console.warn("Tettel model unavailable; restoring peaceful Ghoul placeholder",error);
      fallback=createDungeonGhoulVisual(scene,id,"employee");
      fallback.root.parent=root;
      const okay=await fallback.ready;
      if(disposed||root.isDisposed())return false;
      if(okay){
        fallback.root.setEnabled(true);
        root.metadata.tripoStatus="ghoul-fallback";
        root.metadata.visualId="tripo-ghoul-fallback";
      }else root.metadata.tripoStatus="error";
      return okay;
    }
  })();
  return {
    root,ready,animate,
    sit(anchor,lookAt,time,weight=1){
      if(!seat||disposed)return;
      const yaw=Math.atan2(lookAt.x-anchor.x,lookAt.z-anchor.z)-root.rotation.y;
      animate("idle",time,0,null,Infinity,Math.atan2(Math.sin(yaw),Math.cos(yaw)),-.12,"player",false,0,time-seatTime);
      seatTime=time;
      seat(anchor,weight);
    },
    get canWave(){return !!armPose&&!root.metadata.cargoItem&&carryBlend<.02;},
    wave(blend,swing){
      if(this.canWave)armPose?.wave(blend,swing);
    },
    standOn(ground){
      if(disposed||!container)return;
      const mesh=container.meshes.find(m=>m.skeleton&&m.getTotalVertices()>0);
      if(mesh){
        footSupport??=soleSupport(mesh);
        root.position.y+=footSupport?.(ground)??0;
        root.computeWorldMatrix(true);
      }
    },
    dragGrip:()=>armPose?.dragGrip()??Vector3.TransformCoordinates(
      new Vector3(.33,.69,-.27),root.computeWorldMatrix(true)),
    dispose(){
      disposed=true;
      transition?.previous.stop();
      active?.stop();
      transition=null;
      armPose=null;
      container?.dispose();
      fallback?.dispose();
      root.dispose(false,true);
    },
  };
}

/** The walk has vertical root motion and long backward steps. Sample just
 * the bound foot vertices against the support plane after the authored
 * pose, before reading the drag wrist. Never skin the full actor on CPU. */
function soleSupport(mesh:AbstractMesh){
  const skin=mesh.skeleton,bind=mesh.getVerticesData("position");
  const joints=mesh.getVerticesData("matricesIndices"),weights=mesh.getVerticesData("matricesWeights");
  if(!skin||!bind||!joints||!weights)return;
  const footBones=new Set(skin.bones.filter(b=>/(Foot|ToeBase|Toe_End)$/.test(b.name)).map(b=>b.getIndex()));
  const soles:number[]=[];
  for(let i=0;i<bind.length/3;i++){
    for(let k=i*4;k<i*4+4;k++)if(weights[k]>0&&footBones.has(joints[k])){
      soles.push(i);break;
    }
  }
  const point=Vector3.Zero();
  return (ground:(z:number)=>number)=>{
    skin.prepare(true);
    const matrices=skin.getTransformMatrices(mesh),world=mesh.computeWorldMatrix(true);
    let lift=-Infinity;
    for(const i of soles){
      const x=bind[i*3],y=bind[i*3+1],z=bind[i*3+2];
      let px=0,py=0,pz=0;
      for(let k=i*4;k<i*4+4;k++){
        const w=weights[k],j=joints[k]*16;
        if(!w)continue;
        px+=w*(x*matrices[j]+y*matrices[j+4]+z*matrices[j+8]+matrices[j+12]);
        py+=w*(x*matrices[j+1]+y*matrices[j+5]+z*matrices[j+9]+matrices[j+13]);
        pz+=w*(x*matrices[j+2]+y*matrices[j+6]+z*matrices[j+10]+matrices[j+14]);
      }
      Vector3.TransformCoordinatesFromFloatsToRef(px,py,pz,world,point);
      lift=Math.max(lift,ground(point.z)-point.y);
    }
    return Number.isFinite(lift)?lift:0;
  };
}

/** Pin the hips after sampling idle so the head and chest keep their
 * authored movement while the thighs and hands stay on the bench. */
function seatedPose(root:TransformNode,nodes:TransformNode[],rig:TransformNode){
  const bone=(key:string)=>nodes.find(n=>n.name==="mixamorig:"+key);
  const hips=bone("Hips");
  if(!hips)return;
  const legs=(["Left","Right"] as const).map(side=>({
    thigh:bone(side+"UpLeg"),shin:bone(side+"Leg"),arm:findArm(nodes,side),
  }));
  const point=(node:TransformNode)=>node.computeWorldMatrix(true).getTranslation();
  return (anchor:Vector3,weight:number)=>{
    root.position.addInPlace(anchor.subtract(point(hips)).scaleInPlace(weight));
    const forward=new Vector3(Math.sin(root.rotation.y),0,Math.cos(root.rotation.y));
    for(const {thigh,shin,arm} of legs){
      if(!thigh||!shin)continue;
      aimBone(thigh,point(thigh).add(forward).addInPlaceFromFloats(0,-.16,0),weight);
      const knee=point(shin);
      aimBone(shin,knee.add(Vector3.Down()),weight);
      if(arm){
        reachRigWrist(arm,knee.subtract(forward.scale(.106)).addInPlaceFromFloats(0,.132,0),Vector3.Down(),weight);
        orientRigPalm(rig,arm,Vector3.Down(),weight,forward);
      }
    }
  };
}
