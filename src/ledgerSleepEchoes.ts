import type {GameState} from "./game/gameState.ts";
import type {SleepEchoRecap,MissedWorldEcho} from "./game/sleepEchoCapture.ts";
import {WORLD_FEED_CATEGORIES,type WorldFeedEntry,type WorldFeedTarget} from "./game/worldFeedProjection.ts";
import {firstWorldTickOfDay} from "./game/worldClock.ts";
import {findCommittedDeathFootage} from "./game/deathFootage.ts";
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const id=(v:unknown):v is string=>typeof v==="string"&&v.length>0;
const tick=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
function target(v:unknown):v is WorldFeedTarget{
  if(!record(v))return false;
  switch(v.kind){
    case "roster":case "hero":case "hero-profile":return id(v.heroId);
    case "death-footage":return id(v.heroId)&&id(v.signalId);
    case "floor-site":return id(v.heroId)&&tick(v.floor)&&finite(v.x)&&finite(v.z);
    case "combat":return id(v.fightId);
    case "recorded-fight":return id(v.eventId)&&id(v.featureId)&&tick(v.siteCycle);
    case "party-boss-recording":return id(v.eventId);
    default:return false;
  }
}
function entry(v:unknown):v is WorldFeedEntry{
  return record(v)&&id(v.id)&&WORLD_FEED_CATEGORIES.some(c=>c===v.category)&&
    (v.priority===1||v.priority===2||v.priority===3)&&
    typeof v.title==="string"&&typeof v.detail==="string"&&target(v.target);
}
/** Restore the existing tab-scoped ledger marker, not a second campaign.
 * The accounting marker must already match the loaded campaign. */
export function restoreSleepEchoRecap(raw:unknown,morningDay:number):SleepEchoRecap|null{
  if(!record(raw)||raw.completed!==true||!tick(raw.startTick)||!tick(raw.endTick)||
    morningDay<2||raw.endTick!==firstWorldTickOfDay(morningDay)||
    raw.startTick<firstWorldTickOfDay(morningDay-1)||raw.startTick>=raw.endTick||
    !Array.isArray(raw.echoes))return null;
  let previous=raw.startTick;
  const seen=new Set<string>(),echoes:MissedWorldEcho[]=[];
  for(const item of raw.echoes){
    if(!record(item)||!tick(item.observedTick)||item.observedTick<previous||
      item.observedTick>raw.endTick||!entry(item.entry)||seen.has(item.entry.id))return null;
    previous=item.observedTick;seen.add(item.entry.id);
    echoes.push({observedTick:item.observedTick,entry:item.entry});
  }
  return {startTick:raw.startTick,endTick:raw.endTick,completed:true,echoes};
}
/** Never substitute an unrelated tape or current live location. */
export function sleepEchoReplayTarget(state:GameState,value:WorldFeedTarget):WorldFeedTarget|null{
  if(value.kind==="recorded-fight"){
    const tape=state.events.find(e=>e.id===value.eventId)?.dungeonReplay;
    return tape?.encounters.some(e=>e.featureId===value.featureId&&
      (e.siteCycle??0)===value.siteCycle&&e.combat.outcome==="heroes"&&
      e.combat.frames.length>0)?value:null;
  }
  if(value.kind==="party-boss-recording")
    return state.events.find(e=>e.id===value.eventId)?.partyBossReplay?.frames.length?value:null;
  if(value.kind==="death-footage"){
    const tape=findCommittedDeathFootage(state,value.heroId,value.signalId);
    return tape.kind==="party-boss-recording"||tape.kind==="expedition-recording"?value:null;
  }
  return null;
}
