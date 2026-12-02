import type {SeededRandom} from "./random.ts";

/** One vocabulary for saved identity, behavioral membership and UI assets.
 * Categories describe personality; they are not generation quotas or buffs.
 * Shadow-only traits must never be advertised as active production effects. */
export const TRAIT_CATALOG={
  brave:{category:"positive",name:"Brave",description:"More willing to challenge visible foes, alone or with a party.",effect:"active"},
  careful:{category:"positive",name:"Careful",description:"Seeks treatment earlier, assesses packs more cautiously and requires greater health before descending. Caution takes precedence at shared health thresholds.",effect:"active"},
  generous:{category:"positive",name:"Generous",description:"More willing to wait for companions or accompany an upward withdrawal when personally safe.",effect:"active"},
  quiet:{category:"neutral",name:"Quiet",description:"Reserved personality. No distinct active gameplay modifier yet.",effect:"descriptive"},
  curious:{category:"neutral",name:"Curious",description:"Exploration preference in the experimental utility scorer only. No distinct active gameplay modifier yet.",effect:"shadow"},
  talkative:{category:"neutral",name:"Talkative",description:"Sociable personality. No distinct active gameplay modifier yet.",effect:"descriptive"},
  reckless:{category:"negative",name:"Reckless",description:"Takes greater combat and descent risks, may delay resupply and is less willing to wait for companions. Other readiness requirements still apply.",effect:"active"},
  greedy:{category:"negative",name:"Greedy",description:"May risk an exposed treasure approach and return with a smaller material haul. No automatic gold bonus.",effect:"active"},
  stubborn:{category:"negative",name:"Stubborn",description:"Commitment preference in the experimental utility scorer only. No distinct active gameplay modifier yet.",effect:"shadow"},
} as const;
export type TraitId=keyof typeof TRAIT_CATALOG;
export const TRAIT_IDS=Object.freeze(Object.keys(TRAIT_CATALOG) as TraitId[]);
export const MAX_HERO_TRAITS=3;
export const TRAIT_COUNT_WEIGHTS=[10,25,45,20] as const;
export function isTraitId(value:unknown):value is TraitId{
  return typeof value==="string"&&Object.hasOwn(TRAIT_CATALOG,value);
}
export function traitAssetPath(id:TraitId):string{return "assets/traits/"+id+".png";}
export function traitDescription(id:TraitId):string{
  const trait=TRAIT_CATALOG[id];
  return trait.name+" · "+trait.category+" — "+trait.description;
}
/** Exactly three seeded draws, independent of count, so unrelated identity,
 * stats, starting gold and subsequent generation keep their previous stream
 * position. Uniform subsets of the selected size, no replacement or forced
 * category. With nine traits, three positives occur in ~1/420 generations.
 * Sorting establishes a stable presentation, not priority or trait strength. */
export function generateHeroTraits(random:SeededRandom):readonly TraitId[]{
  const roll=random.int(100),first=random.int(TRAIT_IDS.length),tail=random.next();
  let count=0,threshold=TRAIT_COUNT_WEIGHTS[0] as number;
  while(roll>=threshold&&count<MAX_HERO_TRAITS){
    count++;threshold+=TRAIT_COUNT_WEIGHTS[count];
  }
  if(count===0)return [];
  const selected:TraitId[]=[TRAIT_IDS[first]];
  const remaining=TRAIT_IDS.filter((_,i)=>i!==first);
  if(count===2)selected.push(remaining[Math.floor(tail*remaining.length)]);
  if(count===3){
    const pairs:TraitId[][]=[];
    for(let i=0;i<remaining.length;i++)
      for(let j=i+1;j<remaining.length;j++)pairs.push([remaining[i],remaining[j]]);
    selected.push(...pairs[Math.floor(tail*pairs.length)]);
  }
  return TRAIT_IDS.filter(id=>selected.includes(id));
}
