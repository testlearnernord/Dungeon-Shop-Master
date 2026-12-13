import {HQ_DERIVED_MOTIONS} from "./hqHeroDerivedMotion.ts";
import type { HqHeroAsset,HqHeroBody } from "./hqHeroSceneAssets.ts";
import { HqHeroActionCatalog, type HqHeroActionEntry } from "./hqHeroActions.ts";

export const HQ_HERO_PREVIEW_PATH="assets/models/hq-hero-preview/";
export const HQ_HERO_PREVIEW_MANIFEST="hq-heroes.draft-manifest.json";
export interface HqHeroPreviewLibrary {
  readonly catalog:HqHeroActionCatalog;
  readonly assets:Readonly<Record<HqHeroBody,HqHeroAsset>>;
}
function object(value:unknown):Record<string,unknown>{
  if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Invalid HQ preview manifest object");
  return value as Record<string,unknown>;
}
function list(value:unknown):unknown[]{
  if(!Array.isArray(value))throw Error("Invalid HQ preview manifest array");
  return value;
}

/** Parse the provisional compact library, retaining its draft provenance.
 * The caller supplies the deployed Vite base, not "/". */
export function parseHqHeroPreviewLibrary(raw:unknown,baseUrl:string):HqHeroPreviewLibrary{
  if(!baseUrl.endsWith("/"))throw Error("HQ preview base URL must end in /");
  const manifest=object(raw);
  if(manifest.schema!==1||manifest.status!=="DRAFT_NOT_FOR_RUNTIME")throw Error("Unexpected HQ preview status");
  const selected=list(manifest.selected).map(object);
  const clipIds=selected.map(row=>{
    if(typeof row.id!=="string"||!(/^(female|male)-\d{3}$/).test(row.id)||typeof row.action!=="string")
      throw Error("Invalid HQ preview clip");
    return row.id;
  });
  const entries:HqHeroActionEntry[]=list(manifest.actions).map(value=>{
    const row=object(value);
    if(typeof row.id!=="string")throw Error("Invalid HQ preview action");
    const clips=list(row.clips).map(clip=>{
      if(typeof clip!=="string"||!selected.some(s=>s.id===clip&&s.action===row.id))
        throw Error("Inconsistent HQ preview action mapping");
      return clip;
    });
    return {id:row.id,clips};
  });
  // Validate source ownership first; then append distinct derived recipes
  // only to empty slots. Do not list virtual clips in actual GLB inventory.
  new HqHeroActionCatalog(entries,clipIds);
  const derived=HQ_DERIVED_MOTIONS.filter(r=>entries.some(e=>e.id===r.action&&!e.clips.length)&&clipIds.includes(r.source)&&(!r.upper||clipIds.includes(r.upper.source)));
  const catalog=new HqHeroActionCatalog(entries.map(e=>({...e,clips:e.clips.length?e.clips:derived.filter(r=>r.action===e.id).map(r=>r.id)})),[...clipIds,...derived.map(r=>r.id)]);
  const assets:Partial<Record<HqHeroBody,HqHeroAsset>>={};
  for(const rawBody of list(manifest.bodies)){
    const row=object(rawBody),body=row.body,sha=row.sha256;
    if((body!=="female"&&body!=="male")||assets[body]||typeof sha!=="string"||
      !(/^[a-f0-9]{64}$/).test(sha)||typeof row.file!=="string"||row.file!==body+"-hq-draft-"+sha.slice(0,16)+".glb"||
      row.clips!==clipIds.length||typeof row.bytes!=="number"||!Number.isSafeInteger(row.bytes)||row.bytes<=0)
      throw Error("Invalid HQ preview body");
    assets[body]={body,url:baseUrl+HQ_HERO_PREVIEW_PATH+row.file,clipIds:Object.freeze([...clipIds])};
  }
  if(!assets.female||!assets.male)throw Error("Missing HQ preview body");
  return {catalog,assets:{female:assets.female,male:assets.male}};
}
export async function loadHqHeroPreviewLibrary(baseUrl:string,signal?:AbortSignal):Promise<HqHeroPreviewLibrary>{
  if(!baseUrl.endsWith("/"))throw Error("HQ preview base URL must end in /");
  const response=await fetch(baseUrl+HQ_HERO_PREVIEW_PATH+HQ_HERO_PREVIEW_MANIFEST,{signal,cache:"no-cache"});
  if(!response.ok)throw Error("HQ preview manifest request failed: "+response.status);
  return parseHqHeroPreviewLibrary(await response.json(),baseUrl);
}
