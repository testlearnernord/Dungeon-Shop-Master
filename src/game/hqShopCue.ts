import type {HqHeroAction} from "./hqHeroActions.ts";
import {npcShopPose,customerAttention,type NpcShopGestureInput} from "./npcShopGestures.ts";

export type HqShopCue =
  | {readonly status:"hq";readonly action:HqHeroAction;readonly progress:number;readonly occupied?:"Right"|"Both"}
  | {readonly status:"legacy";readonly reason:"merchandise"|"buyback"};

/** Map the existing committed shop presentation onto the HQ vocabulary.
 * A supported single small stock clone can use the borrowed prop socket.
 * Unsupported pickup height, larger/multiple goods and buyback remain legacy.
 * No clocks, reservations, payment, stock or movement authority here. */
export function hqShopCue(input:NpcShopGestureInput,gaitTime:number,supportedCargo=false):HqShopCue{
  const {gesture}=npcShopPose(input);
  const t=Number.isFinite(input.time)?Math.max(0,input.time):0;
  const slot=Number.isFinite(input.slot)?Math.max(0,Math.min(100,input.slot)):0;
  const cycle=(seconds:number,period:number)=>((seconds%period)+period)%period/period;
  const cue=(action:HqHeroAction,progress:number):HqShopCue=>({status:"hq",action,progress:Math.max(0,Math.min(1,progress))});
  if(gesture==="pickup")return {status:"legacy",reason:"merchandise"};
  if(input.shoppingPhase==="selling-loot")return {status:"legacy",reason:"buyback"};
  if(input.carrying){
    if(!supportedCargo||input.conversing)return {status:"legacy",reason:"merchandise"};
    // The reviewed one-hand clip is gait, not an idle. The two-hand clip
    // is stationary receive/hold, not a second locomotion animation.
    return input.moving
      ?{status:"hq",action:"shop.carry.one_hand",progress:cycle(Number.isFinite(gaitTime)?gaitTime:0,2*Math.PI/8),occupied:"Right"}
      :{status:"hq",action:"shop.carry.two_hand",progress:.4,occupied:"Both"};
  }
  switch(gesture){
    case "walking":
      return cue("hero.walk",cycle(Number.isFinite(gaitTime)?gaitTime:0,2*Math.PI/8));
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
