import type {CombatantSpec,GroupReplayFrame,GroupCombatCue} from "./groupCombat.ts";
import type {HqHeroAction} from "./hqHeroActions.ts";
import {gearFromName} from "./gearCatalog.ts";
import {meleeAbilityProfile} from "./combatMelee.ts";
import {combatBehaviorProfile} from "./combatBehavior.ts";
import {GRAPPLE_TIMING} from "./combatGrapple.ts";
import {sampleGroupReplayPresentation} from "./groupReplayPresentation.ts";
import {ghoulRecordedPhaseAge} from "./ghoulMotion.ts";
import type {HqPoseSample} from "./hqHeroAnimationController.ts";

export type HqCombatCue={status:"hq";action:HqHeroAction;progress:number;variant?:number;visualYaw?:number;physical?:"held"|"flight"}|{status:"legacy";reason:string};
type Pose=GroupReplayFrame["actors"][number];
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const cue=(action:HqHeroAction,progress:number):HqCombatCue=>({status:"hq",action,progress:clamp(progress)});
const legacy=(reason:string):HqCombatCue=>({status:"legacy",reason});

// Full source clip durations from hq-heroes.audit.json, shared by both bodies.
// Nominal tank travel speed establishes a provisional stride scale. Recorded
// displacement, rather than a legacy procedural leg frequency, drives gait.
export const HQ_COMBAT_WALK_SECONDS=2.3333333;
export const HQ_COMBAT_WALK_DISTANCE=2.5*HQ_COMBAT_WALK_SECONDS;
const ROLL_SOURCE_SECONDS=2.7083333;
const ROLL_CROP_START=1.33/ROLL_SOURCE_SECONDS;
const cycle=(n:number)=>((n%1)+1)%1;
const signedDistance=(from:Pose,to:Pose)=>{
  const dx=to.x-from.x,dz=to.z-from.z;
  return Math.hypot(dx,dz)*(dx*Math.sin(to.heading)+dz*Math.cos(to.heading)<-.002?-1:1);
};
const sample=(frames:readonly GroupReplayFrame[],id:string,t:number)=>
  frames.length?sampleGroupReplayPresentation(frames,t).actors.find(a=>a.id===id):undefined;

/** Accumulate only the recorded movement episode, including the fractional
 * current display segment. A direction reversal reverses the gait rather
 * than restarting the clip. Stationary intervals add no distance. */
function gaitDistance(actor:Pose,time:number,age:number,frames:readonly GroupReplayFrame[]):number{
  if(!frames.length)return 0;
  const start=Math.max(frames[0].t,time-age);
  let prev=sample(frames,actor.id,start);
  if(!prev)return 0;
  let lo=0,hi=frames.length;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(frames[mid].t<=start)lo=mid+1;else hi=mid;
  }
  let distance=0;
  for(let i=lo;i<frames.length&&frames[i].t<time;i++){
    const next=frames[i].actors.find(a=>a.id===actor.id);
    if(!next)continue;
    distance+=signedDistance(prev,next);prev=next;
  }
  return distance+signedDistance(prev,actor);
}
function idle(time:number,armed:boolean):HqCombatCue{
  // female-008 is boxing guard; female-012 is the equipped guard candidate.
  return {status:"hq",action:"combat.idle",progress:cycle(time/(armed?3.9583333:4.9583333)),variant:armed?1:0};
}
function strikeProgress(age:number,contactAt:number,endAt:number):number{
  // The selected sword clip's reviewed extension is around its midpoint.
  // Align that draft visual landmark with the actual motor contact window.
  return age<=contactAt?.36+.14*clamp(age/contactAt):
    .50+.16*clamp((age-contactAt)/(endAt-contactAt));
}

/** Render-only semantic projection. Uses recorded frames, not the last render
 * sample, so pause, repeated painting and reverse seek select the same pose.
 * Spear uses the explicitly provisional repair candidate; unknown staff
 * melee remains unsupported. Held/escape motions are derived candidates,
 * not newly approved source animation or gameplay. */
export function hqCombatCue(spec:CombatantSpec,actor:Pose,time:number,phaseAge:number,
  frames:readonly GroupReplayFrame[],events:readonly GroupCombatCue[]):HqCombatCue{
  if(spec.team!=="heroes"||spec.role==="monster")return legacy("not-hero");
  if(!Number.isFinite(time)||!Number.isFinite(phaseAge))return legacy("invalid-time");
  const age=Math.max(0,phaseAge);
  const equipment=spec.equipment,weapon=gearFromName(equipment?.weapon);
  const valid=weapon?.slot==="weapon"&&weapon.role===spec.role;
  switch(actor.phase){
    case "move":{
      let escaped:GroupCombatCue|undefined;
      for(let i=events.length-1;i>=0;i--){const e=events[i];if(e.t>time)continue;if(e.t<time-.45)break;if(e.actorId===spec.id&&e.kind==="escape"){escaped=e;break;}}
      if(escaped)return cue("combat.grapple.escape",(time-escaped.t)/.45);
      // Compare only already recorded/interpolated positions. Heading is
      // authoritative, including a retreat while facing the threat.
      const prior=sample(frames,actor.id,Math.max(0,time-Math.min(.1,age)));
      const distance=prior?Math.hypot(actor.x-prior.x,actor.z-prior.z):0;
      if(distance<.004){
        const delta=prior?Math.atan2(Math.sin(actor.heading-prior.heading),Math.cos(actor.heading-prior.heading)):0;
        return Math.abs(delta)>.08?cue("hero.turn",clamp(Math.abs(delta)/(.6*Math.PI))):idle(time,valid);
      }
      const backwards=!!prior&&signedDistance(prior,actor)<-.004;
      const gait=gaitDistance(actor,time,age,frames)/HQ_COMBAT_WALK_DISTANCE;
      return backwards?cue("combat.move.backstep",cycle(-gait)):cue("hero.walk",cycle(gait));
    }
    case "windup":case "strike":case "recover":{
      if(!equipment)return legacy("unknown-equipment");
      let action:HqHeroAction;
      if(equipment.weapon===null)action="combat.attack.unarmed";
      else if(valid&&spec.role==="tank")action="combat.attack.sword_shield";
      else if(valid&&spec.role==="DPS")action="combat.attack.spear";
      else return legacy("unapproved-melee");
      // Draft contact partition, based on the motor's current phase windows.
      // It deliberately does not resolve a hit or alter a saved timestamp.
      const profile=meleeAbilityProfile(spec.meleeAbility??"ordinary",spec.reach);
      const progress=actor.phase==="windup"?.36*clamp(age/profile.windupSeconds):
        actor.phase==="strike"?strikeProgress(age,profile.strikeDelaySeconds,profile.strikeEndSeconds):
        .66+.34*clamp(age/.38);
      return cue(action,progress);
    }
    case "cast":return cue("combat.cast.offensive",age/.75);
    case "heal":{
      // The motor spends herbs first. Only use information available at
      // this committed time; never inspect a future heal result.
      const phaseStart=time-age;
      const prior=events.filter(e=>e.actorId===spec.id&&e.kind==="heal"&&(e.amount??0)>0&&e.t<phaseStart-1e-6).length;
      if((spec.healCharges??0)>prior)return cue("combat.heal.item",age/.92);
      if(spec.role==="healer"&&(spec.magicHeals??0)>0)return cue("combat.heal.spell",age/.92);
      return legacy("unknown-heal-source");
    }
    case "parry":return valid?cue("combat.defend.parry",age/.53):equipment?.weapon===null?
      cue("combat.defend.block",age/.53):legacy("unapproved-unarmed-defense");
    case "hurt":return cue("combat.hurt",age/combatBehaviorProfile(spec).hurtSeconds);
    case "dead":return cue("combat.death",age/.9);
    case "roll":{
      // female-004 includes run-up before its tuck. Use only the reviewed
      // tumble-to-recovery interval, at the existing .53 s motor duration.
      // The visual may face actual roll travel without rotating the motor.
      const start=sample(frames,actor.id,Math.max(0,time-age));
      const dx=start?actor.x-start.x:0,dz=start?actor.z-start.z:0;
      const yaw=Math.hypot(dx,dz)>.004?Math.atan2(dx,dz)-actor.heading:0;
      return {status:"hq",action:"combat.defend.roll",
        progress:ROLL_CROP_START+(1-ROLL_CROP_START)*clamp(age/.53),
        visualYaw:Math.atan2(Math.sin(yaw),Math.cos(yaw))};
    }
    case "grabbed":
      // Short derived held struggle. Real Troll socket owns placement.
      return {status:"hq",action:"combat.grapple.grabbed",progress:cycle(age/.8),physical:"held"};
    case "thrown":
      // Reviewed male-027 segment: 1.5–2.25 s of a 3 s clip.
      // The motor still owns flight, landing and subsequent hurt/death.
      return {status:"hq",action:"combat.grapple.thrown",
        progress:.5+.25*clamp(age/GRAPPLE_TIMING.flight),physical:"flight"};
    default:return legacy("unsupported-phase");
  }
}

/** Short visual-only transition from the last committed phase. Never blend
 * physical placement, roll orientation, hit reactions or death into an
 * unrelated pose. No look-ahead or last-render state, including on seek. */
export function hqCombatTransition(spec:CombatantSpec,actor:Pose,time:number,age:number,
  frames:readonly GroupReplayFrame[],events:readonly GroupCombatCue[],target:HqCombatCue):
  {source:HqPoseSample;weight:number}|null{
  const duration=.12;
  if(target.status!=="hq"||target.physical||target.visualYaw!==undefined||
    !["move","windup","recover"].includes(actor.phase)||!Number.isFinite(age)||age<0||age>=duration||!frames.length)return null;
  const before=time-age-1e-5;
  if(before<frames[0].t)return null;
  const previous=sample(frames,actor.id,before);
  if(!previous||previous.phase===actor.phase||previous.phase==="dead")return null;
  const source=hqCombatCue(spec,previous,before,ghoulRecordedPhaseAge(frames,actor.id,before),frames,events);
  if(source.status!=="hq"||source.physical||source.visualYaw!==undefined||
    (source.action===target.action&&(source.variant??0)===(target.variant??0)))return null;
  const p=clamp(age/duration);
  return {source,weight:p*p*(3-2*p)};
}
