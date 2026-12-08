import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {heroPortraitIndex,hqHeroBodyForIdentity} from "./heroIdentity.ts";
import {hqPortraitReference,isBaseGameHeroPortrait,type HqAccent} from "./heroPortraitCatalog.ts";
export {hqPortraitReference} from "./heroPortraitCatalog.ts";
export type {HqFaceVisibility,HqHeadwear,HqFaceForm,HqSkinHint,HqHairHint,HqAccent,HqPortraitReference} from "./heroPortraitCatalog.ts";

export function hqAppearanceForIdentity(id:string,name:string|null|undefined){
  const body=hqHeroBodyForIdentity(id,name);
  if(!body||!name)return null;
  const portrait=heroPortraitIndex(id,name);
  const reference=hqPortraitReference(portrait);
  return {key:"appearance-v1:"+portrait+":"+body,body,portrait,reference,accent:reference?.accent??"neutral" as HqAccent};
}
/** Explicit developer selection; never used by campaign identity assignment. */
export function hqAppearanceForPreview(portrait:number,body:HqHeroBody):NonNullable<ReturnType<typeof hqAppearanceForIdentity>>{
  const reference=hqPortraitReference(portrait);
  if(!reference||!isBaseGameHeroPortrait(portrait)||(body!=="female"&&body!=="male"))throw RangeError("Invalid HQ appearance preview");
  return {key:"appearance-v1:"+portrait+":"+body,body,portrait,reference,accent:reference.accent};
}
/** Muted cloth accents, not armor upgrades or a change to class/equipment. */
export const HQ_APPEARANCE_ACCENTS:Readonly<Record<HqAccent,string>>={
  red:"#8e4d45",green:"#536d48",blue:"#4e6f91",purple:"#70577e",brown:"#82664a",neutral:"#77716b"
};
