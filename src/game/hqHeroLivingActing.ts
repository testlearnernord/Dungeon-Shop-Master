import type {WorldEvent} from "./gameState.ts";
import type {TraitId} from "./traitCatalog.ts";
import type {HqEmotion} from "./hqHeroFacialExpressions.ts";
import type {HqSpeechRole} from "./hqHeroActionFace.ts";
import {hqEmotionFromWorldEvent,projectHqEmotion,type HqEmotionFact} from "./hqHeroEmotionProjection.ts";
import {WORLD_TICK_SECONDS} from "./worldClock.ts";

/** Cosmetic calibration only, never new AI trait modifiers. */
export function hqTraitFaceGain(traits:readonly TraitId[],emotion:HqEmotion):number{
  let gain=1;
  if(traits.includes("quiet"))gain*=.84;
  if(traits.includes("talkative"))gain*=1.13;
  if(emotion==="fear"){
    if(traits.includes("brave"))gain*=.68;
    if(traits.includes("careful"))gain*=1.18;
    if(traits.includes("reckless"))gain*=.80;
  }
  if(emotion==="angry"&&traits.includes("stubborn"))gain*=1.15;
  if(emotion==="happy"&&traits.includes("generous"))gain*=1.10;
  if(emotion==="surprised"&&traits.includes("curious"))gain*=1.16;
  return Math.max(.5,Math.min(1.35,gain));
}
export function hqTraitSpeechGain(traits:readonly TraitId[]):number{
  return traits.includes("quiet")?.80:traits.includes("talkative")?1.12:1;
}
export function hqIdentityFacePhase(id:string):number{
  let hash=2166136261;
  for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619);
  return (hash>>>0)%997/997*5;
}
type HeroTraits=Readonly<{id:string;traits:readonly TraitId[]}>;
/** Bounded, immutable-store-reference index; never scan history per frame.
 * Only explicit shop facts, not remote dungeon facts or untimed events. */
export class HqShopActingFacts{
  private events:readonly WorldEvent[]|null=null;
  private heroes:readonly HeroTraits[]|null=null;
  private readonly facts=new Map<string,HqEmotionFact[]>();
  private readonly traits=new Map<string,readonly TraitId[]>();
  private indexedTick=-1;
  update(events:readonly WorldEvent[],heroes:readonly HeroTraits[],tick:number):void{
    if(heroes!==this.heroes){this.heroes=heroes;this.traits.clear();for(const h of heroes)this.traits.set(h.id,h.traits);}
    if(events===this.events&&tick>=this.indexedTick)return;
    this.events=events;this.indexedTick=tick;this.facts.clear();
    if(!Number.isSafeInteger(tick)||tick<0)return;
    const min=tick-Math.ceil(5/WORLD_TICK_SECONDS);
    for(let i=Math.max(0,events.length-256);i<events.length;i++){
      const e=events[i],t=e.worldTick;
      if(t===undefined||!Number.isSafeInteger(t)||t<min||t>tick||!e.adventurerId)continue;
      if(e.type==="shop-arrival"){this.facts.delete(e.adventurerId);continue;}
      if(e.type!=="sale"&&e.type!=="shop-credit"&&e.type!=="shop-walkout")continue;
      const fact=hqEmotionFromWorldEvent(e,t*WORLD_TICK_SECONDS);
      if(!fact)continue;
      const rows=this.facts.get(fact.heroId);if(rows)rows.push(fact);else this.facts.set(fact.heroId,[fact]);
    }
  }
  read(id:string,tick:number){
    return {traits:this.traits.get(id)??[],emotion:projectHqEmotion(this.facts.get(id)??[],id,tick*WORLD_TICK_SECONDS),phase:hqIdentityFacePhase(id)};
  }
  clear():void{this.events=null;this.heroes=null;this.indexedTick=-1;this.facts.clear();this.traits.clear();}
}
export type HqSpeechTurn=Readonly<{heroId:string;elapsed:number;duration:number}>;
/** Approximate reading duration of an existing displayed line, no audio. */
export function hqDisplayedLineDuration(line:string):number{
  const words=line.trim().split(/\s+/).filter(Boolean).length;
  return words?Math.max(.7,Math.min(4,words*.24)):0;
}
export function hqDisplayedSpeech(heroId:string,turn:HqSpeechTurn|null,engaged:boolean):{speech:HqSpeechRole;speechTime?:number}{
  if(turn&&turn.heroId===heroId&&Number.isFinite(turn.elapsed)&&turn.elapsed>=0&&turn.elapsed<turn.duration)return {speech:"speaker",speechTime:turn.elapsed};
  return {speech:engaged?"listener":"silent"};
}
export function hqHeadingAttention(x:number,y:number,z:number,yaw:number):readonly [number,number,number]|undefined{
  return [x,y,z,yaw].every(Number.isFinite)?[x+Math.sin(yaw)*2,y,z+Math.cos(yaw)*2]:undefined;
}
