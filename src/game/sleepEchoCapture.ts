import type {WorldFeedBatch} from "./worldFeedCollection.ts";
import type {WorldFeedEntry} from "./worldFeedProjection.ts";

export interface MissedWorldEcho {
  readonly observedTick:number;
  readonly entry:WorldFeedEntry;
}
export interface SleepEchoRecap {
  readonly startTick:number;
  readonly endTick:number;
  readonly completed:boolean;
  readonly echoes:readonly MissedWorldEcho[];
}

/** Route one canonical collection stream. No second projection, no queue cap,
 * no presentation preferences. Ticks are observation boundaries, not invented
 * exact per-event timestamps. Reset batches never belong to the old sleep. */
export function createSleepEchoCapture(){
  let current:{startTick:number;echoes:MissedWorldEcho[]}|null=null;
  let latest:SleepEchoRecap|null=null;
  return {
    get latest(){return latest;},
    begin(startTick:number):void{
      if(current)throw Error("Sleep echoes already collecting.");
      current={startTick,echoes:[]};
      latest=null;
    },
    route(batch:WorldFeedBatch):readonly WorldFeedEntry[]{
      if(batch.reset){
        current=null;latest=null;
        return batch.entries;
      }
      if(!current)return batch.entries;
      for(const entry of batch.entries)
        current.echoes.push({observedTick:batch.observedTick,entry});
      return [];
    },
    finish(endTick:number,completed:boolean):SleepEchoRecap|null{
      if(!current)return null;
      const session=current;
      current=null;
      const recap:SleepEchoRecap={startTick:session.startTick,endTick,
        completed,echoes:session.echoes};
      if(completed)latest=recap;
      return recap;
    },
  };
}
