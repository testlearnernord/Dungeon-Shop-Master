import type {GroupCombatCue} from "./groupCombat.ts";
export const MONSTER_XP_PER_KILL=100;
export const MAX_MONSTER_LEVEL=8;
export function monsterLevel(xp:number):number{return Math.min(MAX_MONSTER_LEVEL,1+Math.floor(xp/MONSTER_XP_PER_KILL));}
export function monsterKillCount(xp:number):number{return Math.floor(xp/MONSTER_XP_PER_KILL);}
export function monsterXpProgress(xp:number):number{return monsterLevel(xp)===MAX_MONSTER_LEVEL?100:xp%MONSTER_XP_PER_KILL;}
export function monsterXpAwards(cues:readonly GroupCombatCue[],deadHeroIds:ReadonlySet<string>,monsterIds:ReadonlySet<string>):ReadonlyMap<string,number>{
  const seen=new Set<string>(),earned=new Map<string,number>();
  for(const cue of cues){
    if(cue.kind!=="death"||!deadHeroIds.has(cue.actorId)||!cue.targetId||!monsterIds.has(cue.targetId)||seen.has(cue.actorId))continue;
    seen.add(cue.actorId);earned.set(cue.targetId,(earned.get(cue.targetId)??0)+MONSTER_XP_PER_KILL);
  }
  return earned;
}
export function scaleMonsterStats<T extends {hp:number;maxHp:number;damage:number;armor:number}>(base:T,xp:number):T{
  const bonus=monsterLevel(xp)-1;
  if(!bonus)return base;
  return {...base,hp:Math.round(base.hp*(1+.12*bonus)),maxHp:Math.round(base.maxHp*(1+.12*bonus)),
    damage:base.damage+bonus,armor:base.armor+Math.floor(bonus/2)};
}
export function monsterRewardGold(base:number,xp:number):number{
  return base+(monsterLevel(xp)-1)*Math.max(1,Math.ceil(base/2));
}
export function monsterLootTier(xp:number):"Common"|"Uncommon"|"Rare"|"Epic"{
  const lv=monsterLevel(xp);return lv>=7?"Epic":lv>=5?"Rare":lv>=3?"Uncommon":"Common";
}
