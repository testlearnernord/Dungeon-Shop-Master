import type {WorldEvent} from "./gameState.ts";
import type {GroupCombatCue} from "./groupCombat.ts";
import type {HqActiveEmotion,HqEmotion} from "./hqHeroFacialExpressions.ts";

/** Presentation-only facts. The caller supplies committed observation time
 * in one monotonic seconds domain (live or replay); never mix wall-clock,
 * world ticks and combat-local seconds without an explicit conversion. */
export type HqEmotionFact=Readonly<{
  id:string;heroId:string;at:number;emotion:HqActiveEmotion;
  intensity:number;priority:1|2|3|4;hold:number;decay:number;
}>;
export type HqEmotionReading=Readonly<{emotion:HqEmotion;intensity:number;sourceId:string|null}>;
const clamp=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
function fact(id:string,heroId:string,at:number,emotion:HqActiveEmotion,intensity:number,priority:HqEmotionFact["priority"],hold:number,decay:number):HqEmotionFact|null{
  return id&&heroId&&Number.isFinite(at)&&at>=0?{id,heroId,at,emotion,intensity:clamp(intensity),priority,hold,decay}:null;
}
/** Only explicitly committed, hero-attributed facts. Do not parse localized
 * messages, infer a declined credit from a generic walkout, or give heroes
 * knowledge of remote deaths/treasure. */
export function hqEmotionFromWorldEvent(event:WorldEvent,at:number):HqEmotionFact|null{
  const hero=event.adventurerId;if(!hero)return null;
  const make=(emotion:HqActiveEmotion,intensity:number,priority:HqEmotionFact["priority"],hold:number,decay:number)=>fact(event.id,hero,at,emotion,intensity,priority,hold,decay);
  if(event.type==="sale"&&event.quantity!==undefined&&event.quantity>0)return make("happy",.65,1,1.3,1.6);
  if(event.type==="shop-credit"&&(event.debtGold??0)>0)return make("happy",.45,1,.8,1.3);
  if(event.type==="shop-walkout"&&event.shopReason==="cannot-afford")return make("sad",.65,2,1.5,2);
  if(event.type==="shop-walkout"&&event.shopReason==="unavailable")return make("sad",.45,1,1,1.4);
  if(event.type==="healed")return make("happy",.45,1,.6,1.2);
  if(event.type==="dungeon-live"&&event.dungeonHighlight==="treasure")return make("surprised",.72,2,.75,1.8);
  if(event.type==="dungeon-live"&&event.dungeonHighlight==="trap")return make("fear",.7,3,.6,1.5);
  return null;
}
/** Combat cues use the actual actor/target convention of groupCombat.ts.
 * Team membership and the encounter identifier come from the committed
 * tape/caller. Never generate a combat cue from rendered animation. */
export function hqEmotionsFromCombatCue(cue:GroupCombatCue,encounterId:string,ordinal:number,at:number,heroIds:ReadonlySet<string>):HqEmotionFact[]{
  if(!encounterId||!Number.isSafeInteger(ordinal)||ordinal<0)return [];
  const out:HqEmotionFact[]=[];
  const add=(hero:string|undefined,emotion:HqActiveEmotion,intensity:number,priority:HqEmotionFact["priority"],hold:number,decay:number)=>{
    if(!hero||!heroIds.has(hero))return;
    const value=fact(encounterId+":"+ordinal+":"+hero,hero,at,emotion,intensity,priority,hold,decay);
    if(value)out.push(value);
  };
  if(cue.kind==="hit"||cue.kind==="landing"){
    if((cue.amount??0)>0)add(cue.targetId,"pain",.85,4,.28,.8);
  }else if(cue.kind==="lava"){
    if((cue.amount??0)>0)add(cue.actorId,"pain",.95,4,.4,1);
  }else if(cue.kind==="grab"){
    add(cue.targetId,"fear",.95,3,.8,1.3);
  }else if(cue.kind==="throw"){
    add(cue.targetId,"fear",1,3,.45,1);
  }else if(cue.kind==="retreat-start"||cue.kind==="retreat"){
    add(cue.actorId,"fear",.7,3,.9,1.4);
  }else if(cue.kind==="heal"&&(cue.amount??0)>0){
    add(cue.targetId,"happy",.38,1,.45,.9);
  }else if(cue.kind==="attack"){
    add(cue.actorId,"angry",.45,1,.25,.5);
  }
  return out;
}
/** Explicit observed encounter settlement. No automatic celebration of
 * remote kills; the caller must supply living committed participants. */
export function hqEmotionFromVictory(encounterId:string,heroId:string,at:number):HqEmotionFact|null{
  return fact(encounterId+":victory:"+heroId,heroId,at,"happy",.9,2,1.5,2.4);
}
/** Deterministic read-only projection of an already observed, bounded
 * fact window. A higher-priority live cue wins; equal priorities prefer
 * newer facts, then a stable id. Seeking a replay recomputes from its
 * prefix, never from future cues or a persistent emotion state. */
export function projectHqEmotion(facts:readonly HqEmotionFact[],heroId:string,now:number,expressiveness=1):HqEmotionReading{
  const neutral:HqEmotionReading={emotion:"neutral",intensity:0,sourceId:null};
  if(!Number.isFinite(now)||now<0)return neutral;
  let best:HqEmotionFact|null=null,bestIntensity=0;
  for(const f of facts){
    if(f.heroId!==heroId||!Number.isFinite(f.at)||f.at>now||!Number.isFinite(f.hold)||f.hold<0||!Number.isFinite(f.decay)||f.decay<=0)continue;
    const age=now-f.at,weight=clamp(1-Math.max(0,age-f.hold)/f.decay);
    const value=clamp(f.intensity)*weight*clamp(expressiveness);
    if(value<=0)continue;
    if(!best||f.priority>best.priority||f.priority===best.priority&&(f.at>best.at||f.at===best.at&&f.id<best.id)){best=f;bestIntensity=value;}
  }
  return best?{emotion:best.emotion,intensity:bestIntensity,sourceId:best.id}:neutral;
}
