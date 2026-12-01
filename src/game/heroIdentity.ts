import type { AdventurerRole } from "./adventurers.ts";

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
 * Keep the original name-roll order so existing seeds and saved names do not
 * change. Ambiguous/masked/non-human portrait slots are reserved for unnamed
 * or custom training identities, not the gendered generated population. */
export const HERO_FIRST_NAMES=["Ada","Bram","Cora","Dain","Eira","Finn","Gwen","Hale","Iris","Joss"] as const;
const FEMALE_NAMES=new Set<string>(["Ada","Cora","Eira","Gwen","Iris"]);
const MALE_NAMES=new Set<string>(["Bram","Dain","Finn","Hale","Joss"]);
export type PortraitGender="female"|"male"|"unspecified";
export const FEMALE_PORTRAITS=[1,3,5,7,10,14,16,17,19,21,22] as const;
export const MALE_PORTRAITS=[0,2,4,8,9,12,13,18,20,24] as const;
const UNSPECIFIED_PORTRAITS=[6,11,15,23] as const;
export function heroNameGender(name:string):PortraitGender{
  const first=name.trim().split(/\s+/)[0];
  return FEMALE_NAMES.has(first)?"female":MALE_NAMES.has(first)?"male":"unspecified";
}
export function portraitGender(index:number):PortraitGender{
  return FEMALE_PORTRAITS.some(i=>i===index)?"female":
    MALE_PORTRAITS.some(i=>i===index)?"male":"unspecified";
}
export function heroPortraitIndex(id:string,name:string):number{
  const match=/^adventurer-([1-9]\d*)$/.exec(id);
  // Preserve already compatible old assignments. Reassign mismatches
  // deterministically without editing the saved name, ID, RNG or history.
  const ordinal=match?Number(match[1])-1:
    [...id].reduce((hash,c)=>(Math.imul(hash,31)+c.charCodeAt(0))>>>0,0);
  const old=ordinal%25,gender=heroNameGender(name);
  if(portraitGender(old)===gender)return old;
  const pool=gender==="female"?FEMALE_PORTRAITS:gender==="male"?MALE_PORTRAITS:UNSPECIFIED_PORTRAITS;
  return pool[ordinal%pool.length];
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

