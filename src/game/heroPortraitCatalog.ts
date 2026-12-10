import {LEGACY_PORTRAIT_COUNT,EXPANSION_PORTRAIT_COUNT} from "./portraitAtlas.ts";

export type HqFaceVisibility="full"|"partial"|"hidden";
export type HqHeadwear="none"|"hood"|"circlet"|"headscarf"|"crown"|"hat";
export type HqFaceForm="humanlike"|"elflike"|"dwarf-like"|"orc-like"|"skeletal"|"scaled"|"horned";
export type HqSkinHint="fair"|"tan"|"deep"|"olive"|"ashen"|"blue"|"rose"|"unknown";
export type HqHairHint="black"|"brown"|"red"|"blond"|"gray"|"white"|"bald"|"unknown";
export type HqAccent="red"|"green"|"blue"|"purple"|"brown"|"neutral";
type PortraitRow=readonly [HqFaceForm,HqFaceVisibility,HqHeadwear,HqSkinHint,HqHairHint,boolean,HqAccent];
/** Visual review of the authored 8x8 expansion atlas, row-major H026-H089.
 * Hints describe visible art, not gameplay races, equipment or inferred anatomy.
 * Unknown/occluded details remain unknown. No texture or module is approved. */
const ROWS:readonly PortraitRow[]=[
  // Row 1
  ["dwarf-like","full","none","fair","white",true,"red"],
  ["humanlike","full","none","fair","red",false,"green"],
  ["humanlike","full","none","tan","brown",false,"purple"],
  ["elflike","full","none","fair","black",false,"purple"],
  ["humanlike","full","none","deep","black",true,"blue"],
  ["orc-like","full","none","olive","black",false,"brown"],
  ["humanlike","full","none","fair","white",false,"red"],
  ["humanlike","partial","hood","ashen","black",false,"purple"],
  // Row 2
  ["humanlike","full","none","fair","brown",false,"blue"],
  ["humanlike","full","none","fair","blond",false,"green"],
  ["elflike","full","circlet","fair","gray",false,"purple"],
  ["dwarf-like","full","none","fair","red",true,"red"],
  ["humanlike","full","none","deep","black",false,"blue"],
  ["orc-like","full","none","olive","black",false,"brown"],
  ["humanlike","partial","hood","ashen","white",false,"purple"],
  ["scaled","full","none","blue","unknown",false,"blue"],
  // Row 3
  ["humanlike","full","none","fair","blond",true,"brown"],
  ["humanlike","full","none","fair","red",false,"red"],
  ["humanlike","full","none","tan","black",false,"blue"],
  ["elflike","full","none","fair","brown",false,"purple"],
  ["humanlike","full","none","fair","gray",false,"neutral"],
  ["orc-like","full","none","olive","white",false,"brown"],
  ["humanlike","partial","hood","ashen","gray",false,"brown"],
  ["elflike","full","none","tan","brown",false,"green"],
  // Row 4
  ["humanlike","full","none","fair","black",false,"brown"],
  ["humanlike","partial","hood","tan","unknown",true,"neutral"],
  ["elflike","full","none","fair","blond",false,"green"],
  ["humanlike","full","none","deep","bald",true,"red"],
  ["skeletal","partial","hood","unknown","unknown",false,"purple"],
  ["humanlike","full","none","fair","red",false,"brown"],
  ["humanlike","partial","none","fair","gray",false,"brown"],
  ["horned","full","none","rose","black",false,"purple"],
  // Row 5
  ["humanlike","full","none","tan","brown",true,"red"],
  ["humanlike","full","none","fair","blond",false,"blue"],
  ["humanlike","partial","hood","fair","unknown",true,"brown"],
  ["elflike","full","none","fair","red",false,"green"],
  ["dwarf-like","full","none","fair","gray",true,"brown"],
  ["humanlike","full","none","deep","black",false,"purple"],
  ["skeletal","partial","crown","unknown","unknown",false,"purple"],
  ["orc-like","full","none","olive","black",false,"brown"],
  // Row 6
  ["humanlike","full","none","fair","black",false,"brown"],
  ["dwarf-like","full","none","fair","bald",true,"red"],
  ["humanlike","full","none","fair","blond",false,"blue"],
  ["humanlike","full","headscarf","fair","gray",false,"brown"],
  ["orc-like","full","none","olive","black",false,"brown"],
  ["humanlike","full","none","deep","black",false,"red"],
  ["humanlike","partial","hood","tan","unknown",true,"green"],
  ["elflike","full","none","fair","black",false,"green"],
  // Row 7
  ["humanlike","full","none","tan","black",true,"red"],
  ["humanlike","full","none","fair","red",false,"green"],
  ["dwarf-like","full","none","fair","brown",true,"brown"],
  ["humanlike","full","hood","tan","black",false,"purple"],
  ["humanlike","partial","hood","fair","white",true,"blue"],
  ["orc-like","full","none","olive","black",false,"brown"],
  ["elflike","full","circlet","fair","blond",false,"green"],
  ["humanlike","partial","hat","fair","gray",false,"brown"],
  // Row 8
  ["humanlike","full","none","tan","brown",true,"brown"],
  ["humanlike","full","headscarf","fair","brown",false,"green"],
  ["dwarf-like","full","none","fair","bald",true,"brown"],
  ["elflike","full","none","fair","white",false,"purple"],
  ["orc-like","full","none","olive","black",false,"brown"],
  ["humanlike","partial","hood","fair","black",false,"brown"],
  ["humanlike","full","none","deep","black",false,"red"],
  ["humanlike","full","hood","fair","white",false,"green"],
];
if(ROWS.length!==EXPANSION_PORTRAIT_COUNT)throw Error("Incomplete HQ portrait reference inventory");
export interface HqPortraitReference {
  readonly index:number;
  readonly form:HqFaceForm;
  readonly visibility:HqFaceVisibility;
  readonly headwear:HqHeadwear;
  readonly skin:HqSkinHint;
  readonly hair:HqHairHint;
  /** Visible facial hair only; false is not evidence that an occluded face is clean shaven. */
  readonly visibleBeard:boolean;
  readonly accent:HqAccent;
  readonly faceStrategy:"human-face-reference"|"visible-features-only"|"specialized-head-required"|"neutral";
}
export function hqPortraitReference(index:number):HqPortraitReference|null{
  const row=Number.isInteger(index)?ROWS[index-LEGACY_PORTRAIT_COUNT]:undefined;
  if(!row)return null;
  const [form,visibility,headwear,skin,hair,visibleBeard,accent]=row;
  const faceStrategy=["orc-like","skeletal","scaled","horned"].includes(form)?"specialized-head-required":
    visibility==="hidden"?"neutral":visibility==="partial"?"visible-features-only":"human-face-reference";
  return {index,form,visibility,headwear,skin,hair,visibleBeard,accent,faceStrategy};
}
/** Base-game scope: human anatomy only. All other art remains in its
 * original atlas slot, with full reference metadata for a possible future
 * expansion. The four ambiguous humanlike annotations were reviewed
 * against the actual atlas; defer rather than invent a race identity. */
const AMBIGUOUS_NONHUMAN_PORTRAITS=new Set<number>([32,34,39,47]);
export const BASE_GAME_HERO_PORTRAITS:readonly number[]=Object.freeze(
  ROWS.map((row,i)=>({row,index:i+LEGACY_PORTRAIT_COUNT}))
    .filter(({row,index})=>row[0]==="humanlike"&&!AMBIGUOUS_NONHUMAN_PORTRAITS.has(index))
    .map(({index})=>index));
const activeSet=new Set(BASE_GAME_HERO_PORTRAITS);
export const DEFERRED_HERO_PORTRAITS:readonly number[]=Object.freeze(
  ROWS.map((_,i)=>i+LEGACY_PORTRAIT_COUNT).filter(i=>!activeSet.has(i)));
export function isBaseGameHeroPortrait(index:number):boolean{return activeSet.has(index);}
/** Independently reviewed legacy atlas cells, used only after a real
 * expansion image failure. Exclude ambiguous, hood-obscured and fantasy
 * forms rather than reintroducing them through the fallback path. */
export const BASE_GAME_LEGACY_PORTRAITS:readonly number[]=Object.freeze([0,1,2,7,8,10,17,18,21]);
const legacySet=new Set(BASE_GAME_LEGACY_PORTRAITS);
export function isBaseGameLegacyPortrait(index:number):boolean{return legacySet.has(index);}
