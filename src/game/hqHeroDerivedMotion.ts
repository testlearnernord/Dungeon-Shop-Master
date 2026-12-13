import type {HqHeroAction} from "./hqHeroActions.ts";

export type HqMotionRecipe=Readonly<{action:HqHeroAction;id:string;source:string;seconds:number;frames:readonly number[];upper?:Readonly<{source:string;frames:readonly number[]}>}>;
/** Explicit provisional motion recipes. Keep raw curation immutable.
 * They are independently sampled clips, not new mocap or approval.
 * An upper mask selects torso/head/arms; hips and legs keep the lower source.
 * Frame fractions refer to the audited full retained clips. */
export const HQ_DERIVED_MOTIONS:readonly HqMotionRecipe[]=[
  {action:"hero.turn",id:"derived-turn",source:"female-020",seconds:.6,frames:[.12,.25,.38,.50],upper:{source:"female-000",frames:[.15,.22,.29,.36]}},
  {action:"combat.move.backstep",id:"derived-backstep",source:"female-020",seconds:2.3333333,frames:[1,.75,.50,.25,0],upper:{source:"female-012",frames:[.22,.27,.32,.27,.22]}},
  {action:"combat.grapple.grabbed",id:"derived-grabbed",source:"male-027",seconds:.8,frames:[.50,.52,.54,.52,.50]},
  {action:"combat.grapple.escape",id:"derived-escape",source:"female-014",seconds:.45,frames:[.04,.18,.32,.48,.68]},
  {action:"dungeon.loot.search",id:"derived-loot-search",source:"female-028",seconds:2.3,frames:[0,.30,.42,.49,.42,.49,.42,.68,1]},
  {action:"dungeon.chest.open",id:"derived-chest-open",source:"female-028",seconds:1.55,frames:[0,.29,.39,.45,.67,1],upper:{source:"female-016",frames:[0,.12,.25,.42,.67,1]}},
];
export function hqMotionRecipe(id:string){return HQ_DERIVED_MOTIONS.find(r=>r.id===id);}
export function hqRecipeSourceFrame(frames:readonly number[],fraction:number):number{
  const p=Math.max(0,Math.min(1,Number.isFinite(fraction)?fraction:0))*(frames.length-1);
  const i=Math.min(frames.length-2,Math.floor(p));
  return frames[i]+(frames[i+1]-frames[i])*(p-i);
}
export function hqMotionUpperTrack(name:string):boolean{
  return /(?:Spine|Neck|Head|Shoulder|Arm|Hand)/.test(name);
}
