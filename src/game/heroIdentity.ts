import type { AdventurerRole } from "./adventurers.ts";
import type { SeededRandom } from "./random.ts";
import {LEGACY_PORTRAIT_COUNT} from "./portraitAtlas.ts";
import {isBaseGameHeroPortrait,isBaseGameLegacyPortrait} from "./heroPortraitCatalog.ts";

/** UI-only, stable across living and fallen hero history. Saved names/RNG are untouched. */
export function heroDisplayNames(heroes: readonly { readonly id: string; readonly name: string }[]): ReadonlyMap<string, string> {
  const sorted = [...heroes].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  const counts = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const hero of sorted) {
    const index = (counts.get(hero.name) ?? 0) + 1;
    counts.set(hero.name, index);
    labels.set(hero.id, index === 1 ? hero.name : hero.name + " #" + index);
  }
  return labels;
}
/** Authored identity categories, not an inference from names outside DSM.
 * Saved names never change. The human-only catalog gates canonical
 * portrait assignment and recruitment; custom identities use a stable body fallback. */
const FEMALE_FIRST_NAMES=[
  "Ada","Cora","Eira","Gwen","Iris","Agnes","Althea","Astrid",
  "Beatrice","Bess","Brigid","Brynn","Cecily","Clara","Constance","Dahlia",
  "Delia","Edith","Elin","Elsbet","Enid","Esme","Fern","Freya",
  "Gilda","Hester","Hilda","Imogen","Ingrid","Isolde","Jana","Judith",
  "Kira","Lena","Livia","Lorna","Mabel","Maera","Maeve","Mara",
  "Matilda","Miriam","Moira","Nadine","Nell","Nessa","Odelia","Olga",
  "Petra","Ragna","Rhea","Rosa","Rowan","Sabine","Sera","Sigrid",
  "Sive","Sybil","Talia","Thea","Una","Vera","Wren","Ysolda",
] as const;
const MALE_FIRST_NAMES=[
  "Bram","Dain","Finn","Hale","Joss","Abel","Alaric","Alden",
  "Ansel","Arvid","Bastian","Beric","Cedric","Conrad","Corvin","Darius",
  "Dieter","Duncan","Edgar","Edwin","Einar","Eldric","Elias","Emil",
  "Ewan","Falk","Fenric","Gareth","Garran","Gorm","Gunnar","Hakon",
  "Hugo","Ivar","Jarek","Jasper","Jonas","Kellan","Leif","Linus",
  "Lorcan","Lucan","Magnus","Merek","Niall","Oren","Orin","Osric",
  "Otto","Perrin","Ralf","Reeve","Renard","Roderick","Rolf","Ronan",
  "Soren","Stellan","Sylvan","Taran","Torsten","Ulric","Viggo","Wulfric",
  "Yoric",
] as const;
export const HERO_FIRST_NAMES=[...FEMALE_FIRST_NAMES,...MALE_FIRST_NAMES] as const;
export const HERO_SURNAMES=[
  "Flint","Moss","Reed","Vale","Ash","Stone","Alder","Arkwright",
  "Barrow","Beck","Bell","Birch","Blackthorn","Blake","Blythe","Boar",
  "Bolton","Branwell","Bracken","Bramble","Brand","Brock","Brook","Buckley",
  "Cairn","Calder","Carver","Clay","Cliff","Cobb","Cole","Cormack",
  "Corwin","Crane","Crowe","Dale","Dart","Dayle","Dell","Dorne",
  "Drake","Dyer","Elder","Elwood","Fairbairn","Falcon","Fallow","Fenn",
  "Finch","Fisher","Ford","Frost","Gale","Garnet","Gault","Glover",
  "Golding","Graves","Gray","Green","Gresham","Grove","Halecrest","Hart",
  "Hawke","Heath","Heron","Hill","Holt","Hook","Hurst","Kestrel",
  "Kettle","Kiln","Kirk","Lake","Lark","Lockwood","Longbow","Lowry",
  "March","Marsh","Mason","Mercer","Miller","Morrow","Moor","Nettle",
  "North","Oak","Oakes","Pike","Potter","Quinn","Rook","Roper",
  "Rose","Rowanbridge","Rush","Sable","Sage","Shaw","Slate","Smith",
  "Sparrow","Stark","Steel","Stout","Tanner","Thorn","Thorne","Tiller",
  "Trow","Valehart","Voss","Wain","Ward","Warren","Weaver","West",
  "Wicker","Wick","Wild","Wolfe","Wood","Wrenwright","Yew",
] as const;
const FEMALE_NAMES=new Set<string>(FEMALE_FIRST_NAMES);
const MALE_NAMES=new Set<string>(MALE_FIRST_NAMES);

type NameHistory=readonly {readonly id?:string;readonly name:string;readonly status:string}[];
const nameKey=(name:string)=>name.trim().replace(/\s+/g," ").toLowerCase();
function rotate<T>(pool:readonly T[],start:number):T[]{
  return [...pool.slice(start),...pool.slice(0,start)];
}

/** One real name per committed recruit. Two rolls, as before: resolving
 * collisions consumes no further campaign RNG and cannot reroll attributes.
 * Full names are reserved by living AND fallen heroes; first/surname
 * diversity is preferred among living heroes, not at history's expense. */
export function generateHeroName(random:SeededRandom,history:NameHistory,heroId?:string):string{
  const firsts=rotate(HERO_FIRST_NAMES,random.int(HERO_FIRST_NAMES.length));
  const lasts=rotate(HERO_SURNAMES,random.int(HERO_SURNAMES.length));
  const used=new Set<string>(),activeFirst=new Set<string>(),activeLast=new Set<string>();
  const occupied=new Set<number>();
  for(const hero of history)if(hero.status!=="dead"&&hero.id)
    occupied.add(heroPortraitIndex(hero.id,hero.name));
  const free=new Set<number>([...EXPANSION_FEMALE_PORTRAITS,...EXPANSION_MALE_PORTRAITS].filter(index=>!occupied.has(index)));
  for(const hero of history){
    const key=nameKey(hero.name);used.add(key);
    if(hero.status==="dead")continue;
    const [first,...rest]=key.split(" ");
    activeFirst.add(first);activeLast.add(rest.join(" "));
  }
  const freshFirst=firsts.filter(name=>!activeFirst.has(nameKey(name)));
  const freshLast=lasts.filter(name=>!activeLast.has(nameKey(name)));
  for(const [given,family] of [
    [freshFirst,freshLast],[freshFirst,lasts],[firsts,freshLast],[firsts,lasts],
  ] as const){
    let fallback:string|undefined;
    for(const first of given){
      const pool=heroNameGender(first)==="female"?EXPANSION_FEMALE_PORTRAITS:EXPANSION_MALE_PORTRAITS;
      const canPrefer=!!heroId&&pool.some(index=>free.has(index));
      for(const last of family){
        const name=first+" "+last;
        if(used.has(nameKey(name)))continue;
        if(!heroId||!free.size||free.has(heroPortraitIndex(heroId,name)))return name;
        fallback??=name;
        // No portrait in this category is free. Try another given name
        // instead of scanning the remaining surnames pointlessly.
        if(!canPrefer)break;
      }
    }
    // Preserve the name-diversity priority even at populations larger
    // than the finite compatible portrait pool.
    if(fallback)return fallback;
  }
  // The authored combinations can be exhausted by very long campaigns.
  // Distinct compound family names extend the namespace without numeric
  // suffixes, fresh random draws, or rewriting any existing identity.
  const first=freshFirst[0]??firsts[0],last=freshLast[0]??lasts[0];
  for(let variant=1;variant<=used.size+1;variant++){
    const parts:string[]=[];
    for(let n=variant;n>0;n=Math.floor((n-1)/lasts.length))
      parts.push(lasts[(n-1)%lasts.length]);
    const name=first+" "+last+"-"+parts.join("-");
    if(!used.has(nameKey(name))&&!activeLast.has(nameKey(last+"-"+parts.join("-"))))return name;
  }
  throw new Error("Exhausted unique hero identity allocation");
}
export type PortraitGender="female"|"male"|"unspecified";
const LEGACY_FEMALE_PORTRAITS=[1,3,5,7,10,14,16,17,19,21,22] as const;
const LEGACY_MALE_PORTRAITS=[0,2,4,8,9,12,13,18,20,24] as const;
const LEGACY_UNSPECIFIED_PORTRAITS=[6,11,15,23] as const;
// Authored visual categories for the supplied row-major H026–H089 sheet.
// Indices 0–24 always retain the original calibrated atlas.
export const FEMALE_PORTRAITS=[...LEGACY_FEMALE_PORTRAITS,26,27,30,31,33,35,37,39,42,45,46,48,49,51,54,56,58,60,62,64,65,68,70,72,74,76,79,82,84,87,88] as const;
export const MALE_PORTRAITS=[...LEGACY_MALE_PORTRAITS,25,28,29,32,34,36,38,41,43,44,47,50,52,55,57,59,61,66,67,69,71,73,75,77,78,80,81,83,85,86] as const;
export const UNSPECIFIED_PORTRAITS=[...LEGACY_UNSPECIFIED_PORTRAITS,40,53,63] as const;
// Preserve the original hash slot for every retained identity. Only
// deferred slots are remapped; the active pool also owns name allocation.
const ORIGINAL_EXPANSION_FEMALE_PORTRAITS=FEMALE_PORTRAITS.filter(index=>index>=LEGACY_PORTRAIT_COUNT);
const ORIGINAL_EXPANSION_MALE_PORTRAITS=MALE_PORTRAITS.filter(index=>index>=LEGACY_PORTRAIT_COUNT);
const EXPANSION_FEMALE_PORTRAITS=ORIGINAL_EXPANSION_FEMALE_PORTRAITS.filter(isBaseGameHeroPortrait);
const EXPANSION_MALE_PORTRAITS=ORIGINAL_EXPANSION_MALE_PORTRAITS.filter(isBaseGameHeroPortrait);
const ACTIVE_LEGACY_FEMALE_PORTRAITS=LEGACY_FEMALE_PORTRAITS.filter(isBaseGameLegacyPortrait);
const ACTIVE_LEGACY_MALE_PORTRAITS=LEGACY_MALE_PORTRAITS.filter(isBaseGameLegacyPortrait);
function fallbackBody(id:string):"female"|"male"{
  let hash=2166136261;
  for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619)>>>0;
  return ((hash^hash>>>16)&1)===0?"female":"male";
}
function identityBody(id:string,name:string):"female"|"male"{
  const gender=heroNameGender(name);
  return gender==="unspecified"?fallbackBody(id):gender;
}
export function heroNameGender(name:string):PortraitGender{
  const first=name.trim().split(/\s+/)[0];
  return FEMALE_NAMES.has(first)?"female":MALE_NAMES.has(first)?"male":"unspecified";
}
export function portraitGender(index:number):PortraitGender{
  return FEMALE_PORTRAITS.some(i=>i===index)?"female":
    MALE_PORTRAITS.some(i=>i===index)?"male":"unspecified";
}
/** Technical image-load fallback only; never part of ordinary recruitment. */
export function legacyHeroPortraitIndex(id:string,name:string):number{
  const match=/^adventurer-([1-9]\d*)$/.exec(id);
  const ordinal=match?Number(match[1])-1:
    [...id].reduce((hash,c)=>(Math.imul(hash,31)+c.charCodeAt(0))>>>0,0);
  const gender=identityBody(id,name);
  const old=ordinal%LEGACY_PORTRAIT_COUNT;
  if(portraitGender(old)===gender&&isBaseGameLegacyPortrait(old))return old;
  // Retain the former fallback result when it is also human-approved.
  const original=gender==="female"?LEGACY_FEMALE_PORTRAITS:LEGACY_MALE_PORTRAITS;
  const candidate=original[ordinal%original.length];
  if(isBaseGameLegacyPortrait(candidate))return candidate;
  const pool=gender==="female"?ACTIVE_LEGACY_FEMALE_PORTRAITS:ACTIVE_LEGACY_MALE_PORTRAITS;
  return pool[ordinal%pool.length];
}
export function heroPortraitIndex(id:string,name:string):number{
  const canonical=name.trim().replace(/\s+#\d+$/,"").replace(/\s+/g," ");
  const gender=identityBody(id,canonical);
  const pool=gender==="female"?EXPANSION_FEMALE_PORTRAITS:EXPANSION_MALE_PORTRAITS;
  const original=gender==="female"?ORIGINAL_EXPANSION_FEMALE_PORTRAITS:ORIGINAL_EXPANSION_MALE_PORTRAITS;
  if(!pool.length)throw Error("Empty human portrait pool");
  // Immutable name and ID select the portrait. Neither membership,
  // death, ordering, equipment nor world ticks can reshuffle it.
  let hash=2166136261;
  for(const c of id+"\u0000"+canonical.toLowerCase())hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
  hash=(hash^hash>>>16)>>>0;
  const previous=original[hash%original.length];
  return isBaseGameHeroPortrait(previous)?previous:pool[hash%pool.length];
}


export function appearanceForHero(id: string, role: AdventurerRole) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 16777619) >>> 0;
  }
  const skinTones = ["#b88b69", "#d3a17a", "#8f674d", "#e1bb96", "#a87859"];
  const hairTones = ["#282320", "#553923", "#a56b35", "#a6a19a", "#473f39"];
  return {
    key: id + ":" + role + ":" + hash.toString(16),
    skin: skinTones[hash % skinTones.length],
    hair: hairTones[(hash >>> 4) % hairTones.length],
    trim: ["#b48d58", "#8d9b8f", "#c7a66b"][(hash >>> 9) % 3],
    beard: role !== "healer" && ((hash >>> 13) & 1) === 1,
    stature: 0.97 + ((hash >>> 16) % 7) / 100,
  };
}


/** Canonical body choice for HQ visuals. The authored name/portrait category
 * is authoritative, not class, scene, roster order or a loaded image.
 * Unspecified named identities use a stable ID-only body fallback with
 * an approved human portrait. A missing
 * historical name is unresolved: callers must retain legacy presentation
 * until they can recover the same canonical identity, not guess a body. */
export function hqHeroBodyForIdentity(id:string,name:string|null|undefined):"female"|"male"|null {
  if(!id.trim()||!name?.trim())return null;
  return identityBody(id,name);
}
