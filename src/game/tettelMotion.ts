/** Read-only animation sampling for Tettel's authored Tripo source clips.
 * This module must never advance saved employee tasks, routes or shop time.
 * It knows which frames look safe, not whether a purchase/restock succeeded.
 */
export const TETTEL_IDLE_SAFE_SECONDS=.6;
export const TETTEL_IDLE_PULSE_SECONDS=2.8;
export const TETTEL_WALK_CLIP_SECONDS=3.958;
/** 1.47 m/s nominal travel: preserve original Walk cadence at this speed,
 * but phase-lock to actual saved position changes rather than rendering FPS. */
export const TETTEL_WALK_CYCLE_METRES=1.47*TETTEL_WALK_CLIP_SECONDS;
export const TETTEL_WORK_GESTURE_SECONDS=1.1;
export const TETTEL_CLIP_INDICES={
  idle_quirky:9, idle_minimal:1, walk_quirky:6,
  pickup_restock_combo:0, greet_customer:7,
} as const;
export type TettelPhase="idle"|"move"|"collect"|"stock";
export type TettelClip=keyof typeof TETTEL_CLIP_INDICES;
export interface TettelMotionSample{
  readonly clip:TettelClip;
  readonly progress:number;
  readonly workGesture:boolean;
}
const finiteNonnegative=(value:number)=>Number.isFinite(value)?Math.max(0,value):0;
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
  if(phase==="idle")return idle(time);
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
export function advanceTettelWalkDistance(previous:number,stepMetres:number){
  // Ignore interpolation noise and teleport/reload discontinuities.
  const old=finiteNonnegative(previous);
  return Number.isFinite(stepMetres)&&stepMetres>.0001&&stepMetres<.30
    ?old+stepMetres:old;
}
