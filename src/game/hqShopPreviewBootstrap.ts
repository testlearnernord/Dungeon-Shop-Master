import type {Scene} from "@babylonjs/core/scene";
import {loadHqHeroPreviewLibrary,HQ_HERO_PREVIEW_PATH} from "./hqHeroPreviewLibrary.ts";
import {parseHqWeaponManifest,HQ_WEARABLE_MANIFEST} from "./hqHeroWearableWeapons.ts";
import {HqHeroPresentationScene} from "./hqHeroPresentation.ts";
import {hqRuntimeGlbBytes} from "./hqHeroLoadScheduling.ts";
import {hqAnatomyEnabled} from "./hqAnatomyPolicy.ts";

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
    // Owner-approved default; explicit opt-out remains available for diagnosis.
    const anatomy=hqAnatomyEnabled(typeof location!=="undefined"?location.search:"");
    return new HqHeroPresentationScene(scene,library,urls,anatomy?base:undefined);
  }catch(error){
    if(!abort.signal.aborted)console.warn("HQ shop preview unavailable; using legacy",error);
    return undefined;
  }finally{scene.onDisposeObservable.remove(observer);}
}

/** While the title menu is visible, warm only immutable transport bytes.
 * No Scene, GPU uploads, gameplay startup, or blocking menu transition. */
export async function prefetchHqRuntimeLibrary(base:string){
  const prefix=base+HQ_HERO_PREVIEW_PATH;
  const [library,response]=await Promise.all([loadHqHeroPreviewLibrary(base),fetch(prefix+HQ_WEARABLE_MANIFEST,{cache:"no-cache"})]);
  if(!response.ok)throw Error("HQ preload manifest unavailable");
  const weapons=parseHqWeaponManifest(await response.json(),prefix);
  const urls=[library.assets.female.url,library.assets.male.url,...weapons.values()];
  // Limit speculative IO to two lanes; active scene requests can join the
  // same cache and are not blocked by this loop.
  await Promise.all([0,1].map(async lane=>{
    for(let i=lane;i<urls.length;i+=2)await hqRuntimeGlbBytes(urls[i]).catch(()=>{});
  }));
}
