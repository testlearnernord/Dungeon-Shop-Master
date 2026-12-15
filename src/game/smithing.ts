import type {ForgeOutput} from "./cellarForge.ts";
import type {Grade} from "./gearQuality.ts";

/** Each recipe has two faces. Target coordinates run along the workpiece.
 * The leather job sets metal rivets under tension instead of heating hide. */
export const PATTERNS={
  "forged-sword-shield":{beat:1,marks:[.19,.47,.81,.76,.53,.2]},
  "forged-spear":{beat:.91,marks:[.42,.66,.85,.82,.59,.37]},
  "forged-staff":{beat:1.12,marks:[.24,.5,.75,.49,.75,.24]},
  "ghoul-leather-vest":{beat:1.18,marks:[.19,.5,.81,.81,.19,.5]},
} as const;
export type SmithInput={at:number}&({type:"heat"|"cool"|"turn"}|{type:"strike";x:number});
export interface SmithWork {
  readonly output:ForgeOutput;
  readonly time:number;
  readonly heating:boolean;
  readonly heat:number;
  readonly turned:boolean;
  readonly hits:readonly number[];
  readonly lastHit:number;
  readonly faults:number;
}
export function beginWork(output:ForgeOutput):SmithWork{
  return {output,time:0,heating:false,heat:38,turned:false,hits:[],lastHit:-1,faults:0};
}
export function workHeat(work:SmithWork,time:number){
  return Math.min(100,Math.max(0,work.heat+(time-work.time)*(work.heating?38:-3)));
}
export const mustTurn=(w:SmithWork)=>w.hits.length===3&&!w.turned;
export const mark=(w:SmithWork)=>PATTERNS[w.output].marks[w.hits.length]??.5;
export const beatPhase=(w:SmithWork,t:number)=>t/PATTERNS[w.output].beat%1;
export const workScore=(w:SmithWork)=>Math.max(0,
  Math.round(w.hits.reduce((a,b)=>a+b,0)/Math.max(1,w.hits.length))-w.faults*6);
export function workGrade(score:number):Grade{
  return score>=90?"Masterwork":score>=72?"Superior":score>=48?"Fine":"Common";
}
export function applySmithInput(w:SmithWork,event:SmithInput):SmithWork{
  if(!Number.isFinite(event.at)||event.at<w.time||w.hits.length>=6)return w;
  const time=event.at,heat=workHeat(w,time);
  if(event.type==="heat"||event.type==="cool")
    return {...w,time,heat,heating:event.type==="heat"};
  if(event.type==="turn")
    return mustTurn(w)?{...w,time,heat,turned:true}:w;
  if(event.type!=="strike"||!Number.isFinite(event.x)||event.x<0||event.x>1||
    mustTurn(w)||time-w.lastHit<.32||heat<30)return w;
  const distance=Math.abs(event.x-mark(w));
  const contact={...w,time,heat:Math.max(0,heat-6),lastHit:time};
  if(distance>.145)return {...contact,faults:w.faults+1};
  const phase=beatPhase(w,time);
  const rhythm=Math.min(phase,1-phase);
  const score=Math.round(100-Math.min(45,Math.max(0,rhythm-.085)*132)
    -Math.min(38,Math.max(0,Math.abs(heat-71)-13)*1.8)
    -Math.min(30,Math.max(0,distance-.035)*275));
  return {...contact,hits:[...w.hits,Math.max(0,score)]};
}

/** The store scores the input log itself. Closing or leaving a half-finished
 * piece never spends ore. No rolled grades or separate inventory owner. */
export function finishWork(output:ForgeOutput,events:readonly SmithInput[]):Grade|null{
  let work=beginWork(output);
  for(const event of events)work=applySmithInput(work,event);
  return work.hits.length===6?workGrade(workScore(work)):null;
}
