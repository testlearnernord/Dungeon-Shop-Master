import {hqTraitFaceGain,hqTraitSpeechGain} from "./hqHeroLivingActing.ts";
import type {TraitId} from "./traitCatalog.ts";
import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {isHqAnatomicalPilot,parseHqAnatomicalAsset,parseHqOralAsset,type HqAnatomicalAsset,type HqOralAsset} from "./hqHeroAnatomicalHead.ts";
import {hqAnatomicalSourcePortrait,hqContrastAnatomicalAsset} from "./hqHeroAnatomicalIdentity.ts";
import {sampleHqActionFace,sampleHqSpeech,type HqSpeechRole} from "./hqHeroActionFace.ts";
import {hqEmotionsFromCombatCue,projectHqEmotion,type HqEmotionFact,type HqEmotionReading} from "./hqHeroEmotionProjection.ts";
import type {HqHeroAction} from "./hqHeroActions.ts";
import type {CombatantSpec,GroupCombatCue,GroupReplayFrame,GroupOutcome} from "./groupCombat.ts";
import {hqCombatAwarenessFacts,hqFrameAt} from "./hqHeroAwareness.ts";
import {hqHeadActionGain} from "./hqHeroHeadSteering.ts";

export type HqRuntimeFaceContext=Readonly<{time:number;worldTarget?:readonly [number,number,number];speech?:HqSpeechRole;emotion?:HqEmotionReading;traits?:readonly TraitId[];phase?:number;speechTime?:number;live?:boolean}>;
type HeadPair=Readonly<{asset:HqAnatomicalAsset;oral:HqOralAsset}>;

/** One source pair per rig and scene. Identity-specific pigment and geometry
 * stay private to the actor. A failed request can be retried by a later actor. */
export class HqRuntimeHeadAssets{
  private readonly cache=new Map<number,Promise<HeadPair>>();
  private readonly abort=new AbortController();
  private readonly base:string;
  constructor(base:string){this.base=base;}
  async load(portrait:number,body:HqHeroBody):Promise<HeadPair|null>{
    if(!isHqAnatomicalPilot(portrait,body))return null;
    const source=hqAnatomicalSourcePortrait(portrait);
    let pending=this.cache.get(source);
    if(!pending){
      pending=(async()=>{
        const [head,oral]=await Promise.all([
          fetch(this.base+"assets/hq-head-pilot/portrait-"+source+".json",{signal:this.abort.signal}),
          fetch(this.base+"assets/hq-head-pilot/oral-"+source+".json",{signal:this.abort.signal}),
        ]);
        if(!head.ok||!oral.ok)throw Error("HQ anatomical source unavailable");
        const asset=parseHqAnatomicalAsset(await head.json(),source,body);
        return {asset,oral:parseHqOralAsset(await oral.json(),asset)};
      })();
      this.cache.set(source,pending);
      void pending.catch(()=>{if(this.cache.get(source)===pending)this.cache.delete(source);});
    }
    const pair=await pending;
    return {asset:hqContrastAnatomicalAsset(pair.asset,portrait),oral:{...pair.oral,portrait}};
  }
  dispose(){this.abort.abort();this.cache.clear();}
}

/** Read-only facial sample. Explicit target and speech roles come from the
 * surface; absent facts never invent dialogue or a partner. */
export function hqRuntimeFaceSample(action:HqHeroAction,progress:number,variant:number,context:HqRuntimeFaceContext){
  const time=Number.isFinite(context.time)?Math.max(0,context.time):0;
  const phase=Number.isFinite(context.phase)?Math.max(0,context.phase!):0,clock=time+phase;
  const role=context.speech??"silent",traits=context.traits??[];
  const sample=sampleHqActionFace(action,clock,progress,role,variant);
  const event=context.emotion;
  const target=context.worldTarget?.every(Number.isFinite)?context.worldTarget:undefined;
  // Actual displayed lines can accompany carry/walk clips, not combat.
  const explicitLine=role==="speaker"&&context.speechTime!==undefined&&Number.isFinite(context.speechTime)&&context.speechTime>=0&&(action.startsWith("shop.")||action.startsWith("hero."));
  const speaking=explicitLine||sample.speaking;
  const dead=action==="combat.death",emotion=dead?"neutral":event?.sourceId?event.emotion:sample.emotion;
  const strength=dead?0:event?.sourceId?event.intensity:sample.intensity;
  const mouth=explicitLine?sampleHqSpeech(context.speechTime!,variant):sample.mouth;
  return {time:clock,...sample,speaking,smile:speaking?.06:sample.smile,mouth:Math.min(1,mouth*(speaking?hqTraitSpeechGain(traits):1)),inspect:action==="shop.inspect",
    emotion,intensity:Math.min(1,strength*hqTraitFaceGain(traits,emotion)),emotionSource:dead?null:event?.sourceId??null,speechRole:role,live:context.live===true,headGain:sample.track&&target?hqHeadActionGain(action):0,
    attention:sample.track&&target?{track:true,worldTarget:target}:sample.attention==="scan"?undefined:{track:false}};
}

/** Actual cue prefix only, never future tape. A target is a committed actor
 * observed in the most recent available frame, not an inferred enemy. */
export function hqCombatFaceContext(heroId:string,time:number,frames:readonly GroupReplayFrame[],cues:readonly GroupCombatCue[],participants:readonly CombatantSpec[]=[],encounterId="face-view",outcome?:GroupOutcome):HqRuntimeFaceContext{
  const facts:HqEmotionFact[]=hqCombatAwarenessFacts(heroId,time,frames,cues,participants,encounterId,outcome),ids=new Set([heroId]);let targetId:string|undefined;
  for(let i=cues.length-1;i>=0;i--){
    const cue=cues[i];if(cue.t>time)continue;if(cue.t<time-4)break;
    facts.push(...hqEmotionsFromCombatCue(cue,encounterId,i,cue.t,ids));
    if(!targetId&&time-cue.t<=1.5){
      if(cue.actorId===heroId&&cue.targetId!==heroId)targetId=cue.targetId;
      else if(cue.targetId===heroId&&cue.actorId!==heroId)targetId=cue.actorId;
    }
  }
  const frame=hqFrameAt(frames,time);
  const target=targetId?frame?.actors.find(a=>a.id===targetId&&a.hp>0):undefined;
  return {time,emotion:projectHqEmotion(facts,heroId,time),...(target?{worldTarget:[target.x,1.2,target.z] as const}:{})};
}
