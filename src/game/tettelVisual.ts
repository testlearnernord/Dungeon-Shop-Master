import {AnimationGroup} from "@babylonjs/core/Animations/animationGroup";
import {Material} from "@babylonjs/core/Materials/material";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Scene} from "@babylonjs/core/scene";
import {loadAssetContainerAsync} from "@babylonjs/core/Loading/sceneLoader";
import type {AssetContainer} from "@babylonjs/core/assetContainer";
import "@babylonjs/loaders/glTF/2.0";
import originalTripoUrl from "../../assets/tripo/source/tripo_convert_eacb9990-b07c-4509-af44-a55dada97868.glb?url";
import {createDungeonGhoulVisual,type GhoulVisual} from "./dungeonGhoulVisual.ts";

/** Target: a shorter worker than the 1.95m dungeon Ghoul. */
export const TETTEL_VISUAL_HEIGHT=1.65;
/** The first 0.6s of the minimal idle are free of hand/head contact.
 * Later frames raise both hands near the face or let them hit clothing. */
export const TETTEL_IDLE_SAFE_SECONDS=.6;

export const TETTEL_CLIP_INDICES={
  idle_quirky:9, idle_minimal:1, walk_quirky:6,
  pickup_restock_combo:0, greet_customer:7,
} as const;
export type TettelPhase="idle"|"move";
export interface TettelVisual {
  readonly root:TransformNode;
  readonly ready:Promise<boolean>;
  animate(phase:TettelPhase,time:number):void;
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
  let fallback:GhoulVisual|null=null;
  let disposed=false;
  scene.onDisposeObservable.addOnce(()=>{disposed=true;});
  const animate=(phase:TettelPhase,time:number)=>{
    if(disposed)return;
    if(fallback){fallback.animate(phase,time);return;}
    const name=phase==="move"?"walk_quirky":"idle_minimal";
    const next=clips[TETTEL_CLIP_INDICES[name]];
    if(!next)return;
    if(active!==next){
      active?.stop();
      active=next;
      next.start(false);
      next.pause();
    }
    const seconds=phase==="move"?3.958:TETTEL_IDLE_SAFE_SECONDS;
    const clipLength=phase==="move"?3.958:4.958;
    const t=Number.isFinite(time)?time:0;
    const progress=(((t%seconds)+seconds)%seconds)/clipLength;
    next.goToFrame(next.from+(next.to-next.from)*progress);
    root.metadata.animationClip=name;
    root.metadata.animationPhase=phase;
    root.metadata.animationProgress=progress;
  };
  const ready=(async():Promise<boolean>=>{
    let staged:AssetContainer|null=null;
    try{
      staged=await loadAssetContainerAsync(originalTripoUrl,scene);
      if(disposed||root.isDisposed()){staged.dispose();return false;}
      const geometry=staged.meshes.filter(mesh=>mesh.getTotalVertices()>0);
      if(geometry.length!==1||staged.skeletons[0]?.bones.length!==66||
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
      clips=staged.animationGroups;
      for(const group of clips){
        group.stop();
        group.enableBlending=true;
        group.blendingSpeed=.09;
      }
      container=staged;
      root.metadata.tripoStatus="ready";
      root.metadata.tripoUrl=originalTripoUrl;
      root.metadata.tripoClipCount=clips.length;
      root.metadata.tripoBoneCount=66;
      root.metadata.geometryCount=1;
      root.metadata.visualHeight=TETTEL_VISUAL_HEIGHT;
      root.metadata.idleSampleWindowSeconds=TETTEL_IDLE_SAFE_SECONDS;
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
    dispose(){
      disposed=true;
      active?.stop();
      container?.dispose();
      fallback?.dispose();
      root.dispose(false,true);
    },
  };
}
