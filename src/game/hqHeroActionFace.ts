import type {HqHeroAction} from "./hqHeroActions.ts";
import type {HqEmotion} from "./hqHeroFacialExpressions.ts";

export type HqAttention="scan"|"heading"|"item"|"partner"|"destination"|"chest"|"enemy"|"ally"|"self"|"none";
export type HqSpeechRole="speaker"|"listener"|"silent";
type Profile=Readonly<{attention:HqAttention;emotion:HqEmotion;intensity:number;mouth:number;speech?:boolean;eyesClosed?:boolean}>;
const profile=(attention:HqAttention,emotion:HqEmotion="neutral",intensity=0,mouth=0,speech=false,eyesClosed=false):Profile=>({attention,emotion,intensity,mouth,speech,eyesClosed});
/** Every semantic action has an intentional facial policy. These are
 * visual directions, not evidence that a specific target or dialogue exists. */
export const HQ_ACTION_FACE:Readonly<Record<HqHeroAction,Profile>>={
  "hero.idle":profile("scan"),
  "hero.walk":profile("heading"),
  "hero.run":profile("heading","neutral",0,.17),
  "hero.turn":profile("heading"),
  "shop.inspect":profile("item"),
  "shop.pickup":profile("item","neutral",0,.04),
  "shop.carry.one_hand":profile("destination"),
  "shop.carry.two_hand":profile("destination","neutral",0,.06),
  "shop.wait":profile("scan"),
  "shop.request.attention":profile("partner","neutral",0,0,true),
  "shop.conversation":profile("partner","neutral",0,0,true),
  "shop.checkout.wait":profile("partner"),
  "shop.checkout.paid":profile("partner","happy",.32),
  "dungeon.party.gesture":profile("partner","neutral",0,0,true),
  "dungeon.chest.open":profile("chest","surprised",.25,.04),
  "dungeon.loot.search":profile("chest"),
  "combat.idle":profile("enemy","angry",.23,.04),
  "combat.attack.melee.unresolved":profile("enemy","angry",.5,.18),
  "combat.attack.spear":profile("enemy","angry",.5,.18),
  "combat.attack.unarmed":profile("enemy","angry",.48,.2),
  "combat.defend.parry":profile("enemy","angry",.38,.08),
  "combat.defend.block":profile("enemy","angry",.35,.08),
  "combat.defend.roll":profile("destination","fear",.22,.12),
  "combat.cast.offensive":profile("enemy","angry",.38,.12),
  "combat.heal.spell":profile("ally","neutral",0,.08),
  "combat.heal.item":profile("self","neutral",0,.1),
  "combat.hurt":profile("enemy","pain",.8,.12),
  "combat.death":profile("none","neutral",0,.07,false,true),
  "combat.grapple.grabbed":profile("enemy","fear",.8,.2),
  "combat.grapple.thrown":profile("destination","fear",.85,.22),
  "combat.attack.sword_shield":profile("enemy","angry",.5,.18),
  "combat.move.backstep":profile("enemy","fear",.25,.06),
  "combat.grapple.escape":profile("enemy","pain",.42,.16),
};
export type HqActionFaceSample=Readonly<{attention:HqAttention;emotion:HqEmotion;intensity:number;smile:number;mouth:number;blink:number;track:boolean;speaking:boolean}>;
const clamp=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};
/** Deterministic nonverbal speech approximation. No phoneme/audio claim,
 * no speech on a listener, and no fabricated conversation from a gesture. */
export function sampleHqSpeech(seconds:number,variant=0){
  if(!Number.isFinite(seconds)||seconds<0)return 0;
  const phase=seconds+Math.max(0,Number.isFinite(variant)?variant:0)*.173;
  const phrase=phase%2.8;
  const envelope=smooth(phrase/.13)*smooth((2.25-phrase)/.22);
  const syllables=[.22,.58,.34,.72,.26,.48,.12,.57,.39,.2,.65,.31];
  const index=Math.floor(phase*5.7),part=phase*5.7-index;
  const peak=syllables[index%syllables.length];
  return envelope*peak*Math.pow(Math.sin(Math.PI*part),.7);
}
/** Caller owns clip time/progress, explicit turn-taking and target identity.
 * No global wall-clock, gameplay mutation or inferred conversation. */
export function sampleHqActionFace(action:HqHeroAction,seconds:number,progress:number,role:HqSpeechRole="silent",variant=0):HqActionFaceSample{
  const p=HQ_ACTION_FACE[action],t=Number.isFinite(seconds)?Math.max(0,seconds):0,f=clamp(progress);
  const speaking=!!p.speech&&role==="speaker";
  const exertion=p.mouth*(.35+.65*Math.sin(Math.PI*f));
  return {attention:p.attention,emotion:p.emotion,intensity:p.intensity,smile:speaking?.06:0,
    mouth:speaking?sampleHqSpeech(t,variant):exertion,blink:p.eyesClosed?1:0,track:p.attention!=="none",speaking};
}
/** Lab-only fixed reference point in neutral mesh coordinates; this is
 * intentionally not an actual NPC or world observation. The rendering
 * adapter converts a supplied world point through the posed head skin. */
export function hqLabAttentionOffset(attention:HqAttention,side:number):readonly [number,number,number]{
  const x=clamp(Math.abs(side))*Math.sign(side||0)*.18;
  switch(attention){
    case "item":return [x,-.18,.48];
    case "chest":return [x,-.24,.55];
    case "self":return [x*.3,-.24,.20];
    case "enemy":return [x,.03,.65];
    case "ally":case "partner":return [x,0,.65];
    case "destination":case "heading":return [x,-.04,.85];
    case "scan":case "none":return [0,0,.5];
  }
}
