import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {isHqAnatomicalPilot,parseHqAnatomicalAsset,parseHqOralAsset,type HqAnatomicalAsset,type HqOralAsset} from "./hqHeroAnatomicalHead.ts";
import {hqAnatomicalSourcePortrait,hqContrastAnatomicalAsset} from "./hqHeroAnatomicalIdentity.ts";
import {sampleHqActionFace,type HqSpeechRole} from "./hqHeroActionFace.ts";
import {hqEmotionsFromCombatCue,projectHqEmotion,type HqEmotionFact,type HqEmotionReading} from "./hqHeroEmotionProjection.ts";
import type {HqHeroAction} from "./hqHeroActions.ts";
import type {GroupCombatCue,GroupReplayFrame} from "./groupCombat.ts";

export type HqRuntimeFaceContext=Readonly<{time:number;worldTarget?:readonly [number,number,number];speech?:HqSpeechRole;emotion?:HqEmotionReading}>;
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
  const sample=sampleHqActionFace(action,time,progress,context.speech??"silent",variant);
  const event=context.emotion;
  const target=context.worldTarget?.every(Number.isFinite)?context.worldTarget:undefined;
  return {time,...sample,inspect:action==="shop.inspect",emotion:event&&event.sourceId?event.emotion:sample.emotion,
    intensity:event&&event.sourceId?event.intensity:sample.intensity,
    attention:sample.attention==="scan"?undefined:sample.track&&target?{track:true,worldTarget:target}:sample.track?undefined:{track:false}};
}

/** Actual cue prefix only, never future tape. A target is a committed actor
 * observed in the most recent available frame, not an inferred enemy. */
export function hqCombatFaceContext(heroId:string,time:number,frames:readonly GroupReplayFrame[],cues:readonly GroupCombatCue[]):HqRuntimeFaceContext{
  const facts:HqEmotionFact[]=[],ids=new Set([heroId]);let targetId:string|undefined;
  for(let i=cues.length-1;i>=0;i--){
    const cue=cues[i];if(cue.t>time)continue;if(cue.t<time-4)break;
    facts.push(...hqEmotionsFromCombatCue(cue,"face-view",i,cue.t,ids));
    if(!targetId&&time-cue.t<=1.5){
      if(cue.actorId===heroId&&cue.targetId!==heroId)targetId=cue.targetId;
      else if(cue.targetId===heroId&&cue.actorId!==heroId)targetId=cue.actorId;
    }
  }
  let frame:GroupReplayFrame|undefined;
  for(let i=frames.length-1;i>=0;i--)if(frames[i].t<=time){frame=frames[i];break;}
  const target=targetId?frame?.actors.find(a=>a.id===targetId&&a.hp>0):undefined;
  return {time,emotion:projectHqEmotion(facts,heroId,time),...(target?{worldTarget:[target.x,1.2,target.z] as const}:{})};
}
