import {galvikLevel} from "./galvikProgression.ts";
import type {GameState,WorldEvent} from "./gameState.ts";
import {ITEMS} from "./economy.ts";
import {getCounterPlacement} from "./shopLayout.ts";
import {shelfServicePoint} from "./furnitureRegistry.ts";
import {buybackDock} from "./buybackChestPlacement.ts";
import {cellarForgePose,cellarPondPose,CELLAR_FLOOR_Y} from "./cellarRoom.ts";
import {buybackRewardTokens,mergeRewardTokens,type RewardToken} from "./rewardTokens.ts";

export interface ShopReward{
  readonly x:number;readonly y:number;readonly z:number;
  readonly label:string;readonly tokens:readonly RewardToken[];
  readonly registerCash?:number;
}
/** Append-only receipts from an actual committed operation. A restored or
 * pruned history is not a new sale. */
export function appendedReceipts(before:GameState,after:GameState):readonly WorldEvent[]{
  const old=before.events,next=after.events;
  if(old===next||next.length<=old.length||next[old.length-1]?.id!==old.at(-1)?.id)return [];
  return next.slice(old.length);
}
export function projectShopRewards(before:GameState,after:GameState,source:string):ShopReward[]{
  if(source==="restore"||before===after)return [];
  const result:ShopReward[]=[];
  if(source==="checkout"||source==="employee"||source==="credit"||source==="buyback"){
    const receipts=appendedReceipts(before,after);
    const ids=new Set(receipts.map(e=>e.adventurerId).filter((id):id is string=>!!id));
    for(const id of ids){
      const events=receipts.filter(e=>e.adventurerId===id);
      const name=after.adventurers.find(h=>h.id===id)?.name??"Hero";
      const paid=events.filter(e=>e.type==="sale"&&e.saleChannel==="manual");
      if(paid.length){
        const sales=paid.reduce((n,e)=>n+(e.revenue??0),0);
        const tip=events.filter(e=>e.type==="tip").reduce((n,e)=>n+(e.revenue??0),0);
        const repaid=events.filter(e=>e.type==="debt-repayment").reduce((n,e)=>n+(e.repaidGold??0),0);
        const cash=sales+tip+repaid;
        if(cash>0){
          const tokens:RewardToken[]=paid.flatMap(e=>e.itemId?[{kind:"item" as const,itemId:e.itemId,amount:-(e.quantity??1)}]:[]);
          tokens.push({kind:"gold",amount:cash});
          if(repaid)tokens.push({kind:"debt",amount:-repaid});
          const counter=getCounterPlacement(after.shopLayout);
          result.push({x:counter.x,z:counter.z,y:2.1,label:name+" · PAID AT REGISTER",
            tokens:mergeRewardTokens(tokens),registerCash:cash});
        }
      }
      const credits=events.filter(e=>e.type==="shop-credit");
      const actor=before.shopTraffic.actors.find(a=>a.heroId===id);
      if(credits.length&&actor){
        const tokens:RewardToken[]=credits.flatMap(e=>e.itemId?[{kind:"item" as const,itemId:e.itemId,amount:e.quantity??1}]:[]);
        const debt=credits.reduce((n,e)=>n+(e.debtGold??0),0);
        if(debt)tokens.push({kind:"debt",amount:debt});
        result.push({x:actor.x,z:actor.z,y:2.5,label:name+" · CREDIT",tokens:mergeRewardTokens(tokens)});
      }
      const bought=buybackRewardTokens(events);
      if(bought.length){
        const dock=buybackDock(after.shopLayout);
        result.push({...dock,y:2.4,label:name+" · SOLD LOOT",tokens:bought});
      }
    }
  }
  if((source==="employee"||source==="shelf-transfer")&&before.shopEconomy!==after.shopEconomy){
    for(const slot of after.shopEconomy.slots){
      const old=before.shopEconomy.slots.find(s=>s.id===slot.id);
      if(!old||!slot.itemId||(old.itemId!==slot.itemId&&!(old.itemId===null&&old.quantity===0)))continue;
      const amount=slot.quantity-old.quantity;
      if(amount<=0)continue;
      const worker=before.employees.find(e=>e.restock?.stage==="deliver"&&e.restock.slotId===slot.id&&e.restock.itemId===slot.itemId);
      if(source==="employee"&&!worker)continue;
      const shelf=after.shopLayout.shelves.find(s=>s.id===slot.shelfId);
      if(!shelf)continue;
      result.push({...shelfServicePoint(shelf,slot.index),y:1.55,
        label:(worker&&source==="employee"?"TETTEL":"GALVIK")+" · RESTOCKED",
        tokens:[{kind:"item",itemId:slot.itemId,amount}]});
    }
  }
  if(source==="forge"){
    const tokens:RewardToken[]=ITEMS.flatMap(item=>{
      const id=item.id;
      const beforeCount=before.shopEconomy.bag[id]+(before.shopEconomy.materialStorage[id as keyof typeof before.shopEconomy.materialStorage]??0);
      const afterCount=after.shopEconomy.bag[id]+(after.shopEconomy.materialStorage[id as keyof typeof after.shopEconomy.materialStorage]??0);
      return afterCount===beforeCount?[]:[{kind:"item" as const,itemId:id,amount:afterCount-beforeCount}];
    });
    if(tokens.length)result.push({...cellarForgePose(after),y:CELLAR_FLOOR_Y+1.9,label:"FORGED",tokens});
  }
  if(source==="fish"&&after.cellarFishCaught>before.cellarFishCaught)
    result.push({...cellarPondPose(after),y:CELLAR_FLOOR_Y+1.4,label:"CAVE FISH CAUGHT",
      tokens:[{kind:"fish",amount:after.cellarFishCaught-before.cellarFishCaught}]});
  const delta=after.galvikXpTenths-before.galvikXpTenths;
  if(delta>0){
    // One award per committed operation, at its existing feedback anchor.
    const index=result.findIndex(r=>r.registerCash||r.label.endsWith("SOLD LOOT")||r.label==="FORGED"||r.label==="CAVE FISH CAUGHT");
    if(index>=0){
      const reward=result[index],level=galvikLevel(after);
      const tokens:RewardToken[]=[...reward.tokens,{kind:"xp",amount:delta/10}];
      if(level>galvikLevel(before))tokens.push({kind:"level",amount:level});
      result[index]={...reward,tokens};
    }
  }
  return result;
}
