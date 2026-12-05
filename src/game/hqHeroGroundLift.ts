import type {HqHeroBody} from "./hqHeroSceneAssets.ts";

/** Constant visual lift per clip, rounded up to the next millimetre from
 * run 47542859798, artifact 15942188531 (13 full skinned samples/clip).
 * Only nominal stationary/ordinary walk cues. No run, roll, fall, grapple
 * or low interaction correction: their authored vertical motion matters.
 * This is a conservative sampled envelope, not a foot-lock/IK solver. */
const LIFT:Readonly<Record<HqHeroBody,Readonly<Record<string,number>>>>={
  female:{"female-000":.011,"female-001":.013,"female-008":.016,"female-012":.021,
    "female-013":.005,"female-020":.009,"female-030":.010,"female-041":.014,"female-047":.014},
  male:{"female-000":.007,"female-001":.018,"female-008":.010,"female-012":.002,
    "female-013":.017,"female-020":.014,"female-030":.009,"female-041":.011,"female-047":.012},
};
export function hqHeroGroundLift(body:HqHeroBody,clip:string):number{
  return Object.hasOwn(LIFT[body],clip)?LIFT[body][clip]:0;
}
