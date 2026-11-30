import type {GameState} from "./gameState.ts";
import {initialWorldFeedCritical,projectWorldFeedChanges,type WorldFeedEntry}
  from "./worldFeedProjection.ts";

/** One committed-state observation. The tick is the observation boundary,
 * not necessarily the original timestamp of every event in a batched update.
 * Initial/reset warnings are deliberately distinguished from new occurrences. */
export interface WorldFeedBatch {
  readonly reset:boolean;
  readonly observedTick:number;
  readonly entries:readonly WorldFeedEntry[];
}

/** Session-local projection cursor. No DOM, timers, category preferences,
 * toast limits, store mutations or historical simulation. The caller must
 * observe every committed state transition, including intermediate updates. */
export function createWorldFeedCollection(initial:GameState){
  let previous=initial;
  const seen=new Set<string>();
  function batch(state:GameState,entries:readonly WorldFeedEntry[],reset=false):WorldFeedBatch{
    const unique=entries.filter(entry=>{
      if(seen.has(entry.id))return false;
      seen.add(entry.id);
      return true;
    });
    return {reset,observedTick:state.worldClock.tick,entries:unique};
  }
  function initialBatch(state:GameState):WorldFeedBatch{
    const critical=initialWorldFeedCritical(state);
    return batch(state,critical?[critical]:[],true);
  }
  const first=initialBatch(initial);
  return {
    initial:first,
    observe(next:GameState):WorldFeedBatch{
      const before=previous;
      previous=next;
      // Preserve the existing overlay's campaign reset semantics.
      if(next.seed!==before.seed||next.day<before.day||
         next.worldClock.tick<before.worldClock.tick){
        seen.clear();
        return initialBatch(next);
      }
      if(next.events===before.events&&
         next.adventurers===before.adventurers&&
         next.liveDungeon.combats===before.liveDungeon.combats&&
         next.liveDungeon.partyBossCombat===before.liveDungeon.partyBossCombat)
        return batch(next,[]);
      return batch(next,projectWorldFeedChanges(before,next));
    },
  };
}
