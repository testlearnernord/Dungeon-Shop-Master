import type {CombatantSpec,GroupReplayFrame,GroupCombatCue} from "./groupCombat.ts";
import type {HqHeroAction} from "./hqHeroActions.ts";
import {gearFromName} from "./gearCatalog.ts";
import {meleeAbilityProfile} from "./combatMelee.ts";
import {combatBehaviorProfile} from "./combatBehavior.ts";
import {sampleGroupReplayPresentation} from "./groupReplayPresentation.ts";

export type HqCombatCue={status:"hq";action:HqHeroAction;progress:number}|{status:"legacy";reason:string};
type Pose=GroupReplayFrame["actors"][number];
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const cue=(action:HqHeroAction,progress:number):HqCombatCue=>({status:"hq",action,progress:clamp(progress)});
const legacy=(reason:string):HqCombatCue=>({status:"legacy",reason});

/** Render-only semantic projection. Uses recorded frames, not the last render
 * sample, so pause, repeated painting and reverse seek select the same pose.
 * Keep unsupported physical grapple/roll and spear/backstep in the legacy
 * presentation; do not make a weapon attack look like an unarmed kick. */
export function hqCombatCue(spec:CombatantSpec,actor:Pose,time:number,phaseAge:number,
  frames:readonly GroupReplayFrame[],events:readonly GroupCombatCue[]):HqCombatCue{
  if(spec.team!=="heroes"||spec.role==="monster")return legacy("not-hero");
  if(!Number.isFinite(time)||!Number.isFinite(phaseAge))return legacy("invalid-time");
  const age=Math.max(0,phaseAge);
  const equipment=spec.equipment,weapon=gearFromName(equipment?.weapon);
  const valid=weapon?.slot==="weapon"&&weapon.role===spec.role;
  switch(actor.phase){
    case "move":{
      // Compare only already recorded/interpolated positions. Heading is
      // authoritative, including a retreat while facing the threat.
      const prior=frames.length?sampleGroupReplayPresentation(frames,Math.max(0,time-.1)).actors.find(a=>a.id===actor.id):undefined;
      const dx=prior?actor.x-prior.x:0,dz=prior?actor.z-prior.z:0;
      const distance=Math.hypot(dx,dz);
      if(distance<.004)return cue("combat.idle",(time%3.5)/3.5);
      if(dx*Math.sin(actor.heading)+dz*Math.cos(actor.heading)<-.002)return legacy("backstep");
      return cue("hero.walk",(time*12/(2*Math.PI))%1);
    }
    case "windup":case "strike":case "recover":{
      if(!equipment)return legacy("unknown-equipment");
      let action:HqHeroAction;
      if(equipment.weapon===null)action="combat.attack.unarmed";
      else if(valid&&spec.role==="tank")action="combat.attack.sword_shield";
      else return legacy("unapproved-melee");
      // Draft contact partition, based on the motor's current phase windows.
      // It deliberately does not resolve a hit or alter a saved timestamp.
      const profile=meleeAbilityProfile(spec.meleeAbility??"ordinary",spec.reach);
      const progress=actor.phase==="windup"?.36*clamp(age/profile.windupSeconds):
        actor.phase==="strike"?.36+.30*clamp(age/profile.strikeEndSeconds):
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
    case "parry":return valid?cue("combat.defend.parry",age/.53):legacy("unapproved-unarmed-defense");
    case "hurt":return cue("combat.hurt",age/combatBehaviorProfile(spec).hurtSeconds);
    case "dead":return cue("combat.death",age/.9);
    case "roll":return legacy("uncropped-roll");
    case "grabbed":case "thrown":return legacy("physical-grapple");
    default:return legacy("unsupported-phase");
  }
}
