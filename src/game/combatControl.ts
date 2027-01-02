import type {GroupActor,GroupCombatState} from "./groupCombat.ts";
import {inAttackArc} from "./combatGeometry.ts";
import {meleeAbilityProfile} from "./combatMelee.ts";

/** One tick of intent. Omit the assignment to give the actor back to AI.
 * No keys, damage, target IDs, phase timers or persistent controller state. */
export interface CombatControl {
  readonly actorId:string;
  readonly heading:number;
  readonly forward:number;
  readonly right:number;
  readonly attack?:boolean;
  readonly parry?:boolean;
  readonly hold?:boolean;
  readonly dodge?:boolean;
}

export function combatSteering(input:CombatControl){
  const {heading,forward,right}=input;
  if(![heading,forward,right].every(Number.isFinite))throw new RangeError("Invalid combat direction");
  const scale=Math.max(1,Math.hypot(forward,right));
  const sin=Math.sin(heading),cos=Math.cos(heading);
  return {x:(sin*forward+cos*right)/scale,z:(cos*forward-sin*right)/scale};
}

/** Commit one visible lane at startup. Prefer a reachable target over a
 * perfectly centred distant one. The contact step still checks the locked
 * arc, distance, occlusion and defense again, even if the target has moved. */
export function aimedOpponent(state:GroupCombatState,actor:GroupActor,clear:(other:GroupActor)=>boolean){
  let best:GroupActor|null=null,score=Infinity;
  for(const other of state.actors){
    if(other.team===actor.team||other.hp<=0)continue;
    const profile=meleeAbilityProfile(actor.meleeAbility,actor.reach+other.radius);
    if(!inAttackArc(actor,actor.heading,other,Infinity,profile.halfAngleRadians)||!clear(other))continue;
    const x=other.x-actor.x,z=other.z-actor.z,d=Math.hypot(x,z);
    const alignment=(Math.sin(actor.heading)*x+Math.cos(actor.heading)*z)/d;
    const rank=(d>profile.reach?2:0)+1-alignment+d*.01;
    if(rank<score){score=rank;best=other;}
  }
  return best;
}
