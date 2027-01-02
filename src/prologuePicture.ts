import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {Scene} from "@babylonjs/core/scene";
import {hasRoomPicture} from "./game/galvikPrologue.ts";

/** If even the bounded lit shaders fail, keep the same live geometry. */
export function createProloguePicture(scene:Scene,root:HTMLElement){
  const emissives=new Map<StandardMaterial,StandardMaterial["emissiveColor"]>();
  // A slow GPU can queue seconds of stale frames before the next picture
  // check drains the queue. Leave the voice running and sample its current
  // position when the GPU has room. Never block the browser on a fence.
  const gl=scene.getEngine().getRenderingCanvas()?.getContext("webgl2");
  const pending:WebGLSync[]=[];
  const probe=document.createElement("canvas");
  probe.width=24;probe.height=14;
  let sample=probe.getContext("2d",{willReadFrequently:true});
  let shot="",nextCheck=0,visible=false,missingSince=0,misses=0;
  let simple=false,warmed=false;

  function check(canvas:HTMLCanvasElement){
    if(!sample)return true;
    try{
      sample.drawImage(canvas,0,0,probe.width,probe.height);
      return hasRoomPicture(sample.getImageData(0,0,probe.width,probe.height).data);
    }catch{
      // Privacy settings can deny readback even when rendering works.
      sample=null;
      return true;
    }
  }

  return {
    ready(){
      if(!gl||pending.length<2)return true;
      if(gl.clientWaitSync(pending[0],0,0)===gl.TIMEOUT_EXPIRED)return false;
      gl.deleteSync(pending.shift()!);
      return true;
    },
    submitted(){
      const fence=gl?.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(fence)pending.push(fence);
    },
    beforeRender(){
      if(!simple)return;
      for(const mat of scene.materials){
        if(mat instanceof StandardMaterial&&!mat.disableLighting){
          emissives.set(mat,mat.emissiveColor);
          mat.emissiveColor=mat.emissiveColor.add(mat.diffuseColor.scale(.62));
          mat.disableLighting=true;
        }
      }
    },
    present(canvas:HTMLCanvasElement,id:string,now:number){
      if(shot===id&&now<nextCheck)return visible;
      shot=id;
      visible=check(canvas);
      if(visible){
        warmed=true;
        misses=0;missingSince=0;
      }else if(!simple){
        // A slow first shader compile can span several seconds. Count
        // misses only after the actual wall program is ready, with an
        // escape for hardware where it never links.
        if(!missingSince)missingSince=now;
        if(!warmed&&scene.getMeshByName("back-middle-wall")?.subMeshes[0]?.effect?.isReady()){
          warmed=true;
          missingSince=now;
        }
        if(warmed)misses++;
        if((misses>=3&&now-missingSince>=1200)||(!warmed&&now-missingSince>=10000)){
          simple=true;
          root.dataset.lighting="simple";
        }
      }
      nextCheck=now+(visible?650:150);
      root.dataset.picture=visible?"live":"waiting";
      return visible;
    },
    dispose(){
      for(const fence of pending)gl?.deleteSync(fence);
      pending.length=0;
      for(const [mat,emission] of emissives){
        mat.emissiveColor=emission;
        mat.disableLighting=false;
      }
      emissives.clear();
    },
  };
}
