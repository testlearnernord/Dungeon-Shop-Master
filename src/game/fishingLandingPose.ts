/** A committed catch's render-only choreography. No game state, RNG or awards. */
export const FISH_LANDING_SECONDS=2.65;
export const FISH_LIFT_SECONDS=1.04;
export interface LandingPose{
  readonly travel:number;
  readonly arc:number;
  readonly pitch:number;
  readonly roll:number;
  readonly tail:number;
  readonly splash:number;
  readonly rodLift:number;
}
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
export function sampleFishLanding(seconds:number):LandingPose{
  const time=Math.max(0,Math.min(FISH_LANDING_SECONDS,seconds));
  const lift=clamp(time/FISH_LIFT_SECONDS);
  const travel=lift*lift*(3-2*lift);
  const settle=1-clamp((time-FISH_LIFT_SECONDS)/1.2);
  return {
    travel,
    arc:Math.sin(Math.PI*lift)*.47,
    pitch:-Math.PI*.5*travel,
    roll:Math.sin(time*15)*.25*settle,
    tail:Math.sin(time*23)*(.12+.46*settle),
    splash:clamp(1-time/.82),
    rodLift:.38*Math.sin(lift*Math.PI/2),
  };
}
