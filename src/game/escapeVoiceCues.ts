import type {Journey} from "./escapeJourney.ts";
import type {thresholdLines} from "./escapeDialogue.ts";

type Line=keyof typeof thresholdLines;
export type CueSheet=Partial<Record<Line,readonly [startMs:number,lengthMs:number,visitor?:0|1,alternateStartMs?:number,alternateLengthMs?:number]>>;

/** Approved excerpts from the original reels, in milliseconds. All other
 * cues, including every alternate Galvik voice, are subtitle-only. */
export const thresholdCues:Partial<Record<Journey,CueSheet>>={
  market:{"market.cold":[29670,890,0,33616,1036]},
  lastCustomer:{"vigil.answer":[2634,2782]},
  penny:{"lot.back":[25389,2570]},
};
