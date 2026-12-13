import type {GameState,WorldEvent} from "./gameState.ts";
import type {CombatantSpec,GroupCombatCue,GroupCombatReplay,GroupOutcome,GroupReplayFrame} from "./groupCombat.ts";
import type {DungeonThreatAction} from "./dungeonThreatDecisions.ts";
import {hqEmotionFromVictory,hqEmotionFromWorldEvent,projectHqEmotion,type HqEmotionFact,type HqEmotionReading} from "./hqHeroEmotionProjection.ts";
import {WORLD_TICK_SECONDS} from "./worldClock.ts";

/** Ordered committed tape lookup: never inspect a frame after the sample. */
export function hqFrameAt(frames:readonly GroupReplayFrame[],time:number):GroupReplayFrame|undefined{
  let lo=0,hi=frames.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(frames[mid].t<=time)lo=mid+1;else hi=mid;}
  return frames[lo-1];
}
function nearbyWitness(heroId:string,deadId:string,at:number,frames:readonly GroupReplayFrame[],participants:readonly CombatantSpec[]):boolean{
  if(heroId===deadId||!participants.some(a=>a.id===heroId&&a.team==="heroes")||!participants.some(a=>a.id===deadId&&a.team==="heroes"))return false;
  const frame=hqFrameAt(frames,at),hero=frame?.actors.find(a=>a.id===heroId),dead=frame?.actors.find(a=>a.id===deadId);
  // Same real combat, local proximity at the death cue; no remote death
  // signal or party membership from the current roster. Not full arena LOS.
  return !!(hero&&dead&&hero.hp>0&&Math.hypot(hero.x-dead.x,hero.z-dead.z)<=4);
}
export function hqCombatAwarenessFacts(heroId:string,time:number,frames:readonly GroupReplayFrame[],cues:readonly GroupCombatCue[],participants:readonly CombatantSpec[],encounterId:string,outcome?:GroupOutcome):HqEmotionFact[]{
  if(!Number.isFinite(time)||!encounterId)return [];
  const current=hqFrameAt(frames,time),hero=current?.actors.find(a=>a.id===heroId);
  if(!hero||hero.hp<=0||!participants.some(a=>a.id===heroId&&a.team==="heroes"))return [];
  const facts:HqEmotionFact[]=[];
  for(let i=cues.length-1;i>=0;i--){
    const cue=cues[i];if(cue.t>time)continue;if(cue.t<time-5)break;
    if(cue.kind==="death"&&nearbyWitness(heroId,cue.actorId,cue.t,frames,participants))
      facts.push({id:encounterId+":loss:"+i+":"+heroId,heroId,at:cue.t,emotion:"sad",intensity:.82,priority:3,hold:1.6,decay:3.4});
    if(cue.kind==="retreat"&&cue.actorId===heroId)
      facts.push({id:encounterId+":escape:"+i+":"+heroId,heroId,at:cue.t,emotion:"happy",intensity:.55,priority:3,hold:.9,decay:2.1});
  }
  const last=frames.at(-1);
  // Explicit recorded settlement only when the prefix reaches its last frame.
  if(outcome==="heroes"&&last&&time>=last.t){const f=hqEmotionFromVictory(encounterId,heroId,last.t);if(f)facts.push(f);}
  return facts;
}
export function hqDungeonThreatEmotion(action:DungeonThreatAction|undefined):HqEmotionReading{
  if(action==="TRAPPED"||action==="CORNERED"||action==="DESPERATE_ESCAPE")
    return {emotion:"fear",intensity:.82,sourceId:"threat:"+action};
  if(action==="ESCAPING"||action==="BREAKING_LOS"||action==="SEEKING_SUPPORT"||action==="AVOIDING_THREAT"||action==="WAITING_FOR_SAFETY")
    return {emotion:"fear",intensity:.48,sourceId:"threat:"+action};
  if(action==="PREPARING_TO_FIGHT")return {emotion:"angry",intensity:.29,sourceId:"threat:"+action};
  return {emotion:"neutral",intensity:0,sourceId:null};
}
type EventIndex=Map<string,HqEmotionFact[]>;
const cache=new WeakMap<readonly WorldEvent[],{tick:number;rows:EventIndex}>();
/** Dungeon-only observation. Personal treasure/trap and genuine settlement
 * tapes, including boss tape attached to only one participant's event.
 * Never scan the complete campaign history or grant remote party knowledge. */
export function hqDungeonAwarenessIndex(state:Pick<GameState,"events"|"worldClock">):EventIndex{
  const {events}=state,tick=state.worldClock.tick;
  const previous=cache.get(events);if(previous&&previous.tick<=tick)return previous.rows; // immutable committed events; aging happens in projection
  const rows:EventIndex=new Map(),seen=new Set<GroupCombatReplay>();
  const append=(f:HqEmotionFact|null)=>{if(!f)return;const list=rows.get(f.heroId);if(list)list.push(f);else rows.set(f.heroId,[f]);};
  const settled=(tape:GroupCombatReplay,event:WorldEvent,at:number)=>{
    if(seen.has(tape))return;seen.add(tape);
    const last=tape.frames.at(-1);if(!last)return;
    for(const spec of tape.actors){
      if(spec.team!=="heroes"||!last.actors.some(a=>a.id===spec.id&&a.hp>0))continue;
      if(tape.outcome==="heroes")append(hqEmotionFromVictory(event.id,spec.id,at));
      else if(tape.outcome==="retreat")append({id:event.id+":escape:"+spec.id,heroId:spec.id,at,emotion:"happy",intensity:.55,priority:2,hold:.9,decay:2.1});
      // At actual encounter settlement, grief may remain even if the death
      // happened earlier in the fight. Restrict to local co-participants.
      const lost=tape.cues.find(c=>c.kind==="death"&&nearbyWitness(spec.id,c.actorId,c.t,tape.frames,tape.actors));
      if(lost)append({id:event.id+":loss:"+spec.id,heroId:spec.id,at,emotion:"sad",intensity:.86,priority:3,hold:1.6,decay:3.4});
    }
  };
  for(let i=events.length-1;i>=Math.max(0,events.length-256);i--){
    const e=events[i],t=e.worldTick;
    if(t===undefined||!Number.isSafeInteger(t)||t>tick||t<tick-100||e.type!=="dungeon-live")continue;
    const at=t*WORLD_TICK_SECONDS;
    if(e.dungeonHighlight)append(hqEmotionFromWorldEvent(e,at));
    if(e.partyBossReplay)settled(e.partyBossReplay,e,at);
    for(const encounter of e.dungeonReplay?.encounters??[])settled(encounter.combat,e,at);
  }
  cache.set(events,{tick,rows});return rows;
}
export function hqDungeonAwareness(rows:EventIndex,heroId:string,tick:number,threat?:DungeonThreatAction):HqEmotionReading{
  const event=projectHqEmotion(rows.get(heroId)??[],heroId,tick*WORLD_TICK_SECONDS);
  return event.sourceId?event:hqDungeonThreatEmotion(threat);
}
