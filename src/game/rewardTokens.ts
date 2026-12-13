import type {GameState,WorldEvent} from "./gameState.ts";
import type {AdventurerState} from "./adventurers.ts";
import type {CombatantSpec,GroupCombatCue} from "./groupCombat.ts";
import {ITEMS,type ItemId} from "./economy.ts";
import {GEAR_BY_ITEM} from "./gearCatalog.ts";

/** Presentation-only signed amounts from committed ownership and receipts.
 * Negative values are goods surrendered; positive values are gains. */
export type RewardToken=
  |{readonly kind:"item";readonly itemId:ItemId;readonly amount:number}
  |{readonly kind:"gold"|"xp"|"discovery"|"debt"|"hp"|"level"|"fish";readonly amount:number};
export function rewardTokenName(token:RewardToken):string{
  return token.kind==="item"?ITEMS.find(i=>i.id===token.itemId)?.name??token.itemId:
    ({gold:"Gold",xp:"XP",discovery:"Surveyor's Plan",debt:"Debt",hp:"HP",level:"Level",fish:"Cave fish caught"} as const)[token.kind];
}
export const rewardAmount=(n:number)=>n<0?"−"+Math.abs(n):"+"+n;
export const rewardTokenAmount=(token:RewardToken)=>token.kind==="level"?"Lv "+token.amount:rewardAmount(token.amount);
export const rewardTokenLabel=(token:RewardToken)=>rewardTokenAmount(token)+" "+rewardTokenName(token);
export function mergeRewardTokens(tokens:readonly RewardToken[]):RewardToken[]{
  const result=new Map<string,RewardToken>();
  for(const token of tokens){
    const key=token.kind==="item"?token.itemId:token.kind;
    const previous=result.get(key);
    result.set(key,{...token,amount:token.amount+(previous?.amount??0)});
  }
  return [...result.values()].filter(t=>t.amount!==0);
}
/** Count actual ownership, including directly equipped loot and supplies.
 * Transferring an old equipped weapon into finds is NOT a new acquisition. */
function owned(hero:AdventurerState,id:ItemId):number{
  const gear=Object.entries(GEAR_BY_ITEM).find(([key])=>key===id)?.[1];
  return (hero.inventory.finds?.[id]??0)+
    (id==="bread"?hero.inventory.bread:id==="healing-herb"?hero.inventory.healing:0)+
    (gear&&hero.equipment[gear.slot]===gear.name?1:0);
}
export function dungeonRewardTokens(before:GameState,after:GameState,heroId:string,includeXP=false):RewardToken[]{
  const prior=before.adventurers.find(h=>h.id===heroId);
  const next=after.adventurers.find(h=>h.id===heroId);
  if(!prior||!next)return [];
  const tokens:RewardToken[]=ITEMS.flatMap(item=>{
    const amount=owned(next,item.id)-owned(prior,item.id);
    return amount>0?[{kind:"item" as const,itemId:item.id,amount}]:[];
  });
  for(const relic of after.uniqueRelics??[])if(relic.status==="carried"&&relic.heroId===heroId&&!(before.uniqueRelics??[]).some(old=>old.id===relic.id&&old.heroId===heroId))
    tokens.push({kind:"discovery",amount:1});
  if(next.gold>prior.gold)tokens.push({kind:"gold",amount:next.gold-prior.gold});
  if(includeXP&&next.xp>prior.xp)tokens.push({kind:"xp",amount:next.xp-prior.xp});
  return tokens;
}
export function buybackRewardTokens(receipts:readonly WorldEvent[]):RewardToken[]{
  const tokens:RewardToken[]=[];
  for(const e of receipts){
    if(e.type==="hero-buyback"&&e.itemId)tokens.push({kind:"item",itemId:e.itemId,amount:-(e.quantity??1)});
    else if(e.type==="discovery-buyback"||e.type==="relic-buyback")tokens.push({kind:"discovery",amount:-1});
    else continue;
    if(e.cost&&e.cost>0)tokens.push({kind:"gold",amount:e.cost});
  }
  return mergeRewardTokens(tokens);
}

/** The committed combat motor spends available herbs before innate spells.
 * Reconstruct the item from the original charges and complete cue stream,
 * never from a current hero inventory or an approximate animation/HP delta. */
export function combatHealUsesHerb(specs:readonly CombatantSpec[],events:readonly GroupCombatCue[],index:number):boolean{
  const cue=events[index];
  if(cue?.kind!=="heal"||!(cue.amount&&cue.amount>0))return false;
  const charges=specs.find(s=>s.id===cue.actorId)?.healCharges??0;
  if(!charges)return false;
  let prior=0;
  for(let i=0;i<index;i++)
    if(events[i].actorId===cue.actorId&&events[i].kind==="heal"&&(events[i].amount??0)>0)prior++;
  return prior<charges;
}
