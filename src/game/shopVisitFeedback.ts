import type {WorldEvent} from "./gameState.ts";

/** Feedback is reconstructed from saved, actually completed visits.
 * No inferred inventory knowledge or additional campaign state. */
export interface ObservedShopFeedback {
  readonly atTick:number;
  readonly outcome:"served"|"unavailable"|"mixed"|"neutral";
  readonly consecutiveUnavailable:number;
}
export const MAX_ADDITIONAL_STARTER_RETRY_TICKS=7200;
export function additionalStarterRetryTicks(feedback:ObservedShopFeedback|undefined):number{
  return feedback?.outcome==="unavailable"?
    Math.min(MAX_ADDITIONAL_STARTER_RETRY_TICKS,2400*feedback.consecutiveUnavailable):0;
}

/** At most the last three consecutive entirely unavailable visits matter.
 * A departure alone is not evidence of failure. Visit boundaries survive
 * midnight and save/load because the canonical event ledger retains them. */
export function readShopVisitFeedback(
  events:readonly WorldEvent[],heroId:string,exitTick:number,
):ObservedShopFeedback|undefined{
  let i=events.length-1;
  for(;i>=0;i--){
    const e=events[i];
    if(e.adventurerId===heroId&&e.type==="shop-departure")break;
  }
  if(i<0||events[i].worldTick!==exitTick)return undefined;
  let latest:ObservedShopFeedback["outcome"]|undefined,count=0;
  while(i>=0){
    let served=false,unavailable=false,observed=false;
    // Scan the completed visit, then locate the preceding actual exit.
    for(i--;i>=0;i--){
      const e=events[i];if(e.adventurerId!==heroId)continue;
      if(e.type==="shop-departure")break;
      if(e.type==="shop-arrival"){observed=true;break;}
      if(e.type==="shop-walkout"){observed=true;if(e.shopReason==="unavailable")unavailable=true;}
      else if(e.type==="sale"||e.type==="shop-credit"||e.type==="hero-buyback"||e.type==="discovery-buyback"||e.type==="relic-buyback"){
        observed=true;served=true;
      }
    }
    if(!observed)break;
    const outcome=served?(unavailable?"mixed":"served"):unavailable?"unavailable":"neutral";
    latest??=outcome;
    if(outcome!=="unavailable")break;
    count++;if(count===3)break;
    // We may already be on the previous departure (initial customers need
    // not have an arrival event). Otherwise seek that departure.
    for(;i>=0;i--)if(events[i].adventurerId===heroId&&events[i].type==="shop-departure")break;
  }
  return latest?{atTick:exitTick,outcome:latest,consecutiveUnavailable:count}:undefined;
}
