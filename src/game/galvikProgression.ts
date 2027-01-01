import type {GameState} from "./gameState.ts";
import type {Quality} from "./gearQuality.ts";

/** Merchant experience is stored in integer tenths. Milestones, award rates
 * and access rules have one owner; the HUD never writes gameplay state. */
export const GALVIK_MILESTONES=[
  {level:1,xp:0,unlocks:[]},
  {level:2,xp:20,unlocks:["wall"]},
  {level:3,xp:60,unlocks:["forge"]},
  {level:4,xp:120,unlocks:["fishing"]},
  {level:5,xp:210,unlocks:["water","graveyard"]},
  {level:6,xp:330,unlocks:["light"]},
] as const;
export type GalvikUnlock=typeof GALVIK_MILESTONES[number]["unlocks"][number];
export const GALVIK_UNLOCK_NAMES={
  wall:"Wallshaper",forge:"Cellar forge",fishing:"Cave fishing",
  water:"Tideweaver",graveyard:"Graveyard",light:"Lightweaver",
} as const satisfies Record<GalvikUnlock,string>;
export function galvikLevel(state:Pick<GameState,"galvikXpTenths">):number{
  return GALVIK_MILESTONES.reduce<number>((level,m)=>state.galvikXpTenths>=m.xp*10?m.level:level,1);
}
/** A committed XP interval can cross several thresholds at once. */
export function newlyUnlocked(beforeTenths:number,afterTenths:number):GalvikUnlock[]{
  return GALVIK_MILESTONES.filter(m=>beforeTenths<m.xp*10&&m.xp*10<=afterTenths)
    .flatMap(m=>[...m.unlocks] as GalvikUnlock[]);
}
export function galvikUnlockLevel(feature:GalvikUnlock):number{
  return GALVIK_MILESTONES.find(m=>(m.unlocks as readonly GalvikUnlock[]).includes(feature))!.level;
}
export function galvikUnlockBlock(state:Pick<GameState,"galvikXpTenths"|"devMode">,feature:GalvikUnlock):string|null{
  const required=galvikUnlockLevel(feature);
  return state.devMode||galvikLevel(state)>=required?null:
    GALVIK_UNLOCK_NAMES[feature]+" unlocks at Galvik level "+required+".";
}
export const GALVIK_XP={
  checkout:10,employeeCheckout:5,materialBuyback:2,paidCommission:80,
  quickForge:30,handForge:{Common:40,Fine:60,Superior:80,Masterwork:100},
  catch:30,
} as const;
export function checkoutXp(total:number,employee:boolean,commission:boolean):number{
  return total*(employee?GALVIK_XP.employeeCheckout:GALVIK_XP.checkout)+(commission?GALVIK_XP.paidCommission:0);
}
export function forgeXp(quality?:Quality,handForged=false):number{
  return handForged||quality?GALVIK_XP.handForge[quality??"Common"]:GALVIK_XP.quickForge;
}
export function awardGalvikXp(state:GameState,tenths:number):number{
  return state.galvikXpTenths+Math.min(Math.max(0,Math.floor(tenths)),Number.MAX_SAFE_INTEGER-state.galvikXpTenths);
}
export function galvikProgress(state:Pick<GameState,"galvikXpTenths"|"devMode">){
  const level=galvikLevel(state);
  const current=GALVIK_MILESTONES[level-1].xp*10;
  const upcoming=GALVIK_MILESTONES.slice(level,level+5);
  const next=upcoming[0]?.xp;
  return {level,current:state.galvikXpTenths-current,target:next===undefined?null:next*10-current,upcoming};
}
export function formatGalvikXp(tenths:number):string{
  return Math.floor(tenths/10)+(tenths%10?"."+tenths%10:"");
}
