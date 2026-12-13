import type {HqHeroAction} from "./hqHeroActions.ts";
import {npcShopPose,customerAttention,type NpcShopGestureInput} from "./npcShopGestures.ts";

/** Audited full clip lengths, not a single legacy procedural leg cycle.
 * Both retargeted bodies preserve the source timing. gaitTime already
 * tracks measured movement speed, so nominal walking samples at 1x.
 * See female-020 and female-007 in hq-heroes.audit.json. */
export const HQ_SHOP_WALK_SECONDS=2.3333333;
export const HQ_SHOP_CARRY_WALK_SECONDS=3.9583333;

export type HqShopCue = {readonly status:"hq";readonly action:HqHeroAction;readonly progress:number;readonly occupied?:"Right"|"Both"};

/** Map the existing committed shop presentation onto the HQ vocabulary.
 * Keep the same body through ordinary shop interactions. A committed cart
 * uses a conservative carry/hold pose; exact shelf reach and multi-item fit
 * are not certified. No new stock or commerce events are inferred.
 * No clocks, reservations, payment, stock or movement authority here. */
export function hqShopCue(input:NpcShopGestureInput,gaitTime:number,hasCargo=false):HqShopCue{
  const {gesture}=npcShopPose(input);
  const t=Number.isFinite(input.time)?Math.max(0,input.time):0;
  const slot=Number.isFinite(input.slot)?Math.max(0,Math.min(100,input.slot)):0;
  const cycle=(seconds:number,period:number)=>((seconds%period)+period)%period/period;
  const cue=(action:HqHeroAction,progress:number):HqShopCue=>({status:"hq",action,progress:Math.max(0,Math.min(1,progress))});
  const gait=Number.isFinite(gaitTime)?gaitTime:0;
  // Actual committed pickup, while borrowing the real cargo clone.
  if(gesture==="pickup"&&!input.moving&&input.carrying&&hasCargo){
    return {status:"hq",action:"shop.pickup",progress:Math.max(0,Math.min(1,1-input.confirmedSeconds/1.15)),occupied:"Right"};
  }
  if(input.carrying){
    // Cart contents are already committed. Do not replay an unsupported
    // shelf reach or conversation gesture through an occupied hand.
    return input.moving
      ?{status:"hq",action:"shop.carry.one_hand",progress:cycle(gait,HQ_SHOP_CARRY_WALK_SECONDS),...(hasCargo?{occupied:"Right" as const}:{})}
      :{status:"hq",action:"shop.carry.two_hand",progress:.4,...(hasCargo?{occupied:"Both" as const}:{})};
  }
  if(gesture==="pickup"){
    // The reviewed low pickup clip is a one-shot AFTER the committed
    // transfer, only when no cargo needs both hands. No stock animation event.
    return input.moving?cue("hero.walk",cycle(gait,HQ_SHOP_WALK_SECONDS)):
      cue("shop.pickup",1-input.confirmedSeconds/1.15);
  }
  if(input.shoppingPhase==="selling-loot"){
    // The buyback chest owns the transfer. Keep the hero, not a fictional
    // additional item, visible while waiting at the chest.
    return input.moving?cue("hero.walk",cycle(gait,HQ_SHOP_WALK_SECONDS)):
      cue("shop.inspect",.5);
  }
  switch(gesture){
    case "walking":
      return cue("hero.walk",cycle(Number.isFinite(gaitTime)?gaitTime:0,HQ_SHOP_WALK_SECONDS));
    case "inspect":return cue("shop.inspect",cycle(t+slot*.37,3));
    case "checkout":return cue("shop.checkout.wait",cycle(t+slot*.37,3));
    case "paid":return cue("shop.checkout.paid",1-input.confirmedSeconds/.95);
    case "conversation":return cue("shop.conversation",cycle(t+slot*.37,4));
    case "credit":
    case "restock":
      return customerAttention(t,slot).signal>0
        ?cue("shop.request.attention",cycle(t+slot*1.7,9)*9/2.9)
        :cue("shop.wait",cycle(t+slot*.37,4));
    default:return cue("hero.idle",cycle(t+slot*.37,4));
  }
}
