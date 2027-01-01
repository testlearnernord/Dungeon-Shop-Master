import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {PBRMaterial} from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type {Scene} from "@babylonjs/core/scene";
import {hasRoomPicture} from "./game/galvikPrologue.ts";

/** WebGL2 only guarantees 12 fragment uniform blocks. The glTF loader
 * raises the light limit of EVERY material after each asynchronous import.
 * With eleven lights plus Scene and Material the shop can exceed that
 * minimum, while the unlit flames and the isolated clock still draw. */
export function createProloguePicture(scene:Scene,root:HTMLElement){
  const original=new Map<StandardMaterial|PBRMaterial,number>();
  const emissives=new Map<StandardMaterial,StandardMaterial["emissiveColor"]>();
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
    beforeRender(){
      for(const mat of scene.materials){
        if(!(mat instanceof StandardMaterial||mat instanceof PBRMaterial))continue;
        if(mat.maxSimultaneousLights>8){
          original.set(mat,mat.maxSimultaneousLights);
          mat.maxSimultaneousLights=8;
        }
        // Last resort for drivers where even the bounded lit shaders fail.
        // Keep all geometry, diffuse maps, UVs and the moving camera live.
        if(simple&&mat instanceof StandardMaterial&&!mat.disableLighting){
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
      for(const [mat,count] of original)mat.maxSimultaneousLights=count;
      for(const [mat,emission] of emissives){
        mat.emissiveColor=emission;
        mat.disableLighting=false;
      }
      original.clear();emissives.clear();
    },
  };
}
