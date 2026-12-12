import type {Scene} from "@babylonjs/core/scene";
import {loadAssetContainerAsync} from "@babylonjs/core/Loading/sceneLoader";
import {hqRuntimeGlbBytes} from "./hqHeroLoadScheduling.ts";
import "@babylonjs/loaders/glTF/2.0";

/** Reparse shared immutable bytes into each independent scene. Do not retain
 * textures, meshes, animations or skeletons across scene disposal. */
export async function loadHqRuntimeGlb(url:string,scene:Scene,enabled:boolean){
  if(!enabled)return loadAssetContainerAsync(url,scene);
  let bytes:Uint8Array;
  try{bytes=(await hqRuntimeGlbBytes(url)).bytes;}
  catch(error){
    if(scene.isDisposed)throw Error("HQ GLB scene disposed");
    console.warn("HQ GLB byte cache fallback",error);
    return loadAssetContainerAsync(url,scene);
  }
  if(scene.isDisposed)throw Error("HQ GLB scene disposed");
  return loadAssetContainerAsync(bytes,scene,{pluginExtension:".glb"});
}
