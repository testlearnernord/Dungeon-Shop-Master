/** Read-only animation sampling for Tettel's authored Tripo source clips.
 * This module must never advance saved employee tasks, routes or shop time.
 * It knows which frames look safe, not whether a purchase/restock succeeded.
 */
import {EMPLOYEE_WORK_SPEED} from "./employees.ts";
import type {ItemId} from "./economy.ts";
import {WORLD_TICK_SECONDS} from "./worldClock.ts";
import {MAX_WORLD_TICKS_PER_FRAME} from "./worldClockPacer.ts";

export const TETTEL_IDLE_SAFE_SECONDS=.6;
export const TETTEL_IDLE_PULSE_SECONDS=2.8;
export const TETTEL_WALK_CLIP_SECONDS=3.958;
/** 1.47 m/s nominal travel: preserve original Walk cadence at this speed,
 * but phase-lock to actual saved position changes rather than rendering FPS. */
export const TETTEL_WALK_CYCLE_METRES=EMPLOYEE_WORK_SPEED*TETTEL_WALK_CLIP_SECONDS;
export const TETTEL_WORK_GESTURE_SECONDS=1.1;
export const TETTEL_CLIP_INDICES={
  idle_quirky:9, idle_minimal:1, walk_quirky:6,
  pickup_restock_combo:0, greet_customer:7,
} as const;
export type TettelPhase="idle"|"move"|"collect"|"stock"|"cashier"|"corpse-pickup"|"corpse-deposit";
export type TettelClip=keyof typeof TETTEL_CLIP_INDICES;
export interface TettelMotionSample{
  readonly clip:TettelClip;
  readonly progress:number;
  readonly workGesture:boolean;
}
const finiteNonnegative=(value:number)=>Number.isFinite(value)?Math.max(0,value):0;
const clamp=(value:number,low:number,high:number)=>Math.min(high,Math.max(low,value));
const smootherstep=(n:number)=>{const x=Math.min(1,Math.max(0,n));return x*x*x*(x*(x*6-15)+10);};
const idle=(seconds:number):TettelMotionSample=>{
  // A full 0 -> 0.6 -> 0 pulse, zero speed at BOTH endpoints. The old
  // 0.6s modulo sampler snapped to the first frame at each wrap boundary.
  const cycle=(finiteNonnegative(seconds)%TETTEL_IDLE_PULSE_SECONDS)/TETTEL_IDLE_PULSE_SECONDS;
  const triangle=cycle<=.5?cycle*2:(1-cycle)*2;
  return {clip:"idle_minimal",progress:
    TETTEL_IDLE_SAFE_SECONDS/4.958*smootherstep(triangle),workGesture:false};
};
export function sampleTettelMotion(
  phase:TettelPhase,seconds:number,walkDistanceMetres=0,
):TettelMotionSample{
  const time=finiteNonnegative(seconds);
  if(phase==="move")return {
    clip:"walk_quirky",
    progress:(finiteNonnegative(walkDistanceMetres)%TETTEL_WALK_CYCLE_METRES)/TETTEL_WALK_CYCLE_METRES,
    workGesture:false,
  };
  if(phase==="idle"||phase==="cashier")return idle(time);
  // Reuse the authored bend/reach part, not the shelf-placement gesture.
  // Recovery callers supply normalized committed phase progress (0..1).
  if(phase==="corpse-pickup"||phase==="corpse-deposit"){
    const n=smootherstep(time);
    const bend=phase==="corpse-pickup"?n:1-n;
    return {clip:"pickup_restock_combo",progress:.02+.49*bend,workGesture:true};
  }
  // One short authored gesture at an actual shelf/storage service position.
  // Source clip #0 includes crouching near ~1s and extending toward a shelf
  // after ~2.5s. Do NOT keep looping it for long work timers; that caused
  // unmotivated pantomime and apron intersections during Tripo experiments.
  if(time>=TETTEL_WORK_GESTURE_SECONDS)
    return idle(time-TETTEL_WORK_GESTURE_SECONDS);
  const fraction=smootherstep(time/TETTEL_WORK_GESTURE_SECONDS);
  return phase==="collect"
    ? {clip:"pickup_restock_combo",progress:.02+.49*fraction,workGesture:true}
    : {clip:"pickup_restock_combo",progress:.53+.46*fraction,workGesture:true};
}
/** Bound rendered travel by the number of committed simulation ticks since
 * the last rendered pose. The pacer may commit up to eight 50 ms slices in one
 * low-FPS frame. Include one tick for interpolation already in progress.
 * Unknown/reversed or unbounded jumps are discontinuities, not strides.
 */
export function validTettelRenderStep(stepMetres:number,elapsedCommittedTicks:number):boolean{
  if(!Number.isFinite(stepMetres)||stepMetres<=.0001||
    !Number.isSafeInteger(elapsedCommittedTicks)||elapsedCommittedTicks<0||
    elapsedCommittedTicks>MAX_WORLD_TICKS_PER_FRAME)return false;
  const maxTravel=(elapsedCommittedTicks+1)*EMPLOYEE_WORK_SPEED*WORLD_TICK_SECONDS+.015;
  return stepMetres<=maxTravel;
}
export function advanceTettelWalkDistance(previous:number,stepMetres:number,elapsedCommittedTicks=0){
  const old=finiteNonnegative(previous);
  return validTettelRenderStep(stepMetres,elapsedCommittedTicks)
    ?old+stepMetres:old;
}

/** All work animation age comes from the actual persisted service timer.
 * In particular, reloading halfway through a multi-unit shelf delivery must
 * never replay the one-shot placement gesture from frame zero.
 */
export function tettelServiceAgeSeconds(
  committedWorldTick:number,readySinceTick:number,presentationAlpha=0,
):number{
  if(!Number.isSafeInteger(committedWorldTick)||
    !Number.isSafeInteger(readySinceTick)||
    readySinceTick<0||readySinceTick>committedWorldTick)return 0;
  const alpha=Number.isFinite(presentationAlpha)?
    Math.min(1,Math.max(0,presentationAlpha)):0;
  return (committedWorldTick-readySinceTick+alpha)*WORLD_TICK_SECONDS;
}

/** A single short handover while Tettel is actually serving a customer.
 * No gesture is performed for inactive, expired, or paused cashier work. */
export function tettelCashierReachWeight(serviceAgeSeconds:number){
  if(!Number.isFinite(serviceAgeSeconds)||serviceAgeSeconds<0||
    serviceAgeSeconds>=1.15)return 0;
  const up=Math.min(1,Math.max(0,(serviceAgeSeconds-.08)/.32));
  const down=Math.min(1,Math.max(0,(1.15-serviceAgeSeconds)/.32));
  return smootherstep(up)*smootherstep(down);
}


/** Compact supplies must not trigger the two-handed pose used for armor and
 * weapons. The existing cargo GLB stays at its current visual size. */
export type TettelCarryStyle="none"|"one-hand"|"two-hand"|"shoulder";
const COMPACT_SHOP_GOODS:ReadonlySet<ItemId>=new Set(["bread","healing-herb","mana-potion"]);
export function tettelCarryStyle(item:ItemId|null):TettelCarryStyle{
  return item===null?"none":COMPACT_SHOP_GOODS.has(item)?"one-hand":"two-hand";
}

/** Pure ambient timing. These motions affect only the rendered rig, never the
 * saved world RNG or employee decision making. No animation GLB is rewritten.
 */
export interface TettelAmbientSample{
  readonly scratchWeight:number;
  readonly scratchStroke:number;
  readonly apronWeight:number;
  readonly fidgetWeight:number;
  readonly lookYaw:number;
  readonly headNod:number;
}
export const TETTEL_AMBIENT_CYCLE_SECONDS=27;
export function sampleTettelAmbient(seconds:number):TettelAmbientSample{
  const time=finiteNonnegative(seconds);
  const cycle=Math.floor(time/TETTEL_AMBIENT_CYCLE_SECONDS);
  const local=time%TETTEL_AMBIENT_CYCLE_SECONDS;
  // Vary the scratch slot each cycle to avoid an obvious repetitive twitch.
  const start=8+(cycle*7+3)%12;
  const rise=smootherstep((local-start)/.40);
  const fall=1-smootherstep((local-(start+1.30))/.45);
  const envelope=rise*fall;
  // Only one characteristic action may play per ambient cycle. The scratch
  // is genuinely occasional (once every three 27s cycles), not incessant.
  const variant=cycle%3;
  const scratchWeight=variant===0?envelope:0;
  const apronWeight=variant===1?envelope:0;
  const fidgetWeight=variant===2?envelope:0;
  return {
    scratchWeight,
    scratchStroke:.012*Math.sin((local-start)*Math.PI*6)*scratchWeight,
    apronWeight,fidgetWeight,
    lookYaw:.040*Math.sin(time*.49)+.025*Math.sin(time*.18),
    headNod:.021*Math.sin(time*.64)-.028*scratchWeight,
  };
}

/** A real 3-second cashier service has two readable beats: receive payment
 * with the right hand, then offer the receipt/change with the left. Both
 * are sampled from cashierReadySince (saved world ticks), not frame time.
 * No coins, stock, gold or service result is generated by this presentation.
 */
export interface TettelCashierGesture{
  readonly receiveWeight:number;
  readonly offerWeight:number;
  readonly receivePinch:number;
  readonly headNod:number;
}
export function sampleTettelCashierGesture(serviceAgeSeconds:number):TettelCashierGesture{
  const time=serviceAgeSeconds;
  if(!Number.isFinite(time)||time<0)return {
    receiveWeight:0,offerWeight:0,receivePinch:0,headNod:0,
  };
  const receiveWeight=tettelCashierReachWeight(time);
  const offerWeight=tettelCashierReachWeight(time-1.40);
  const receivePinch=receiveWeight*smootherstep((time-.43)/.23);
  const nodPhase=Math.min(1,Math.max(0,(time-.3)/2.2));
  const headNod=time>.3&&time<2.5
    ?.05*Math.sin(nodPhase*Math.PI):0;
  return {receiveWeight,offerWeight,receivePinch,headNod};
}


/** Read-only eye/head attention to nearby, physically present shop actors.
 * The face can glance only into the forward cone. No target is saved, and
 * the animation cannot change what the shopper or employee decides to do.
 */

export interface TettelLookPose{
  readonly x:number;readonly z:number;readonly yaw:number;
  /** Animated head height in world coordinates, not AI perception. */
  readonly headY?:number;
}
export interface TettelLookActor{
  readonly x:number;readonly z:number;readonly phase:string;
  readonly y?:number;
}
export interface TettelPlayerPosition{
  readonly x:number;readonly y:number;readonly z:number;
}
export type TettelAttentionKind="player"|"hero"|null;
export interface TettelAttention{
  readonly kind:TettelAttentionKind;readonly yaw:number;readonly pitch:number;
}
/** Read-only presentation attention. Only real physical visitors and the
 * first-person camera may be selected. Prefer the player when comparably
 * close; never look through floors or track behind the body.
 */
export function sampleTettelAttention(
  employee:TettelLookPose,actors:readonly TettelLookActor[],
  player?:TettelPlayerPosition|null,
):TettelAttention{
  const none:TettelAttention={kind:null,yaw:0,pitch:0};
  if(!Number.isFinite(employee.x)||!Number.isFinite(employee.z)||
    !Number.isFinite(employee.yaw))return none;
  const headY=employee.headY??1.45;
  if(!Number.isFinite(headY))return none;
  let bestScore=Infinity,best:TettelAttention=none;
  const consider=(kind:Exclude<TettelAttentionKind,null>,
    x:number,y:number,z:number,maxDistance:number,priority:number)=>{
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||
      Math.abs(y-headY)>1.05)return;
    const dx=x-employee.x,dz=z-employee.z,dy=y-headY;
    const horizontalSq=dx*dx+dz*dz;
    if(horizontalSq<.35*.35||horizontalSq>maxDistance*maxDistance)return;
    const angle=Math.atan2(dx,dz);
    const delta=Math.atan2(Math.sin(angle-employee.yaw),
      Math.cos(angle-employee.yaw));
    if(Math.abs(delta)>1.4)return;
    const score=(horizontalSq+dy*dy)*priority;
    if(score>=bestScore)return;
    bestScore=score;
    best={
      kind,
      yaw:clamp(delta*.70,-.52,.52),
      pitch:clamp(Math.atan2(dy,Math.sqrt(horizontalSq))*.68,-.22,.22),
    };
  };
  for(const actor of actors){
    if(actor.phase==="leaving")continue;
    consider("hero",actor.x,actor.y??headY,actor.z,3.8,1);
  }
  if(player)consider("player",player.x,player.y,player.z,4.7,.76);
  return best;
}
/** Legacy pure yaw projection delegates to the same selection logic. */
export function sampleTettelNearbyLook(
  employee:TettelLookPose,actors:readonly TettelLookActor[],
):number{
  return sampleTettelAttention(employee,actors).yaw;
}
