import type {Scene} from "@babylonjs/core/scene";
import {loadHqHeroPreviewLibrary,HQ_HERO_PREVIEW_PATH} from "./hqHeroPreviewLibrary.ts";
import {parseHqWeaponManifest,HQ_WEARABLE_MANIFEST} from "./hqHeroWearableWeapons.ts";
import {HqHeroPresentationScene} from "./hqHeroPresentation.ts";

/** Scene-scoped asset loader for the ordinary HQ-enabled game and the
 * dedicated verification build. Failed assets retain legacy presentation. */
export async function createHqShopPreviewOwner(scene:Scene,base:string):Promise<HqHeroPresentationScene|undefined>{
  const abort=new AbortController();
  const observer=scene.onDisposeObservable.addOnce(()=>abort.abort());
  try{
    const prefix=base+HQ_HERO_PREVIEW_PATH;
    const [library,response]=await Promise.all([
      loadHqHeroPreviewLibrary(base,abort.signal),
      fetch(prefix+HQ_WEARABLE_MANIFEST,{signal:abort.signal,cache:"no-cache"}),
    ]);
    if(!response.ok)throw Error("HQ weapon manifest unavailable: "+response.status);
    const urls=parseHqWeaponManifest(await response.json(),prefix);
    if(scene.isDisposed||abort.signal.aborted)return undefined;
    // Same ordinary site, explicit opt-in until full-roster and performance gates pass.
    const anatomy=typeof location!=="undefined"&&new URLSearchParams(location.search).get("hq-anatomy")==="1";
    return new HqHeroPresentationScene(scene,library,urls,anatomy?base:undefined);
  }catch(error){
    if(!abort.signal.aborted)console.warn("HQ shop preview unavailable; using legacy",error);
    return undefined;
  }finally{scene.onDisposeObservable.remove(observer);}
}
