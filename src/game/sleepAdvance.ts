/** The sleep driver does not own simulation or elapsed game time.
 * It only requests successive ordinary ticks until the existing boundary.
 * CPU and count ceilings yield to the browser between slices. A slow
 * individual tick cannot be interrupted, but no additional work is queued
 * past the slice budget. Never skip ticks to reach the deadline. */
export const SLEEP_SLICE_MS=12;
export const SLEEP_SLICE_MAX_TICKS=256;

export function advanceSleepSlice(
  readTick:()=>number,targetTick:number,step:()=>void,now:()=>number,
  budgetMs=SLEEP_SLICE_MS,maxTicks=SLEEP_SLICE_MAX_TICKS,
):number{
  const start=readTick();
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(targetTick)||
     targetTick<start||!Number.isFinite(budgetMs)||budgetMs<=0||
     !Number.isSafeInteger(maxTicks)||maxTicks<1)
    throw new RangeError("Invalid sleep advancement bounds.");
  const deadline=now()+budgetMs;
  let processed=0;
  while(readTick()<targetTick&&processed<maxTicks){
    const before=readTick();
    step();
    if(readTick()!==before+1)
      throw Error("Sleep requires exactly one ordinary committed world tick.");
    processed++;
    if(now()>=deadline)break;
  }
  return processed;
}
