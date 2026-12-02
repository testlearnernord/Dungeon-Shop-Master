import type {AdventurerState} from "./adventurers.ts";
import type {LiveDungeonPlan} from "./liveDungeonRuntime.ts";
import {equipmentEffects,gearForItem} from "./gearCatalog.ts";
import {heroProgression} from "./heroProgression.ts";
import {WHOLESALE_GOODS,affordableForgedUpgrade} from "./economy.ts";
import {awaitingDepthReassessment,canRiskOrdinaryDescent,carriedDungeonFindCount,
  ELECTIVE_SHOP_REVISIT_TICKS,hasOrdinaryFloorReadiness,needsHealthResupply,salvageReturnThreshold} from "./dungeonDecisions.ts";

/** Shadow-only strategic alternatives. No movement, settlement, RNG or saved state. */
export type StrategicAction="shop"|"descend"|"ascend"|"explore"|"loot"|"hunt"|"party"|"wait";
export interface ObservedShopFeedback {
  readonly atTick:number;
  readonly outcome:"served"|"unavailable"|"mixed"|"neutral";
  readonly consecutiveUnavailable:number;
}
export interface HeroUtilityObservation {
  readonly hero:AdventurerState;
  readonly tick:number;
  readonly visitedCount:number;
  readonly hasFrontier:boolean;
  readonly knownChest:boolean;
  readonly challengeablePack:boolean;
  readonly unsafeVisiblePack:boolean;
  readonly visibleSupport:boolean;
  readonly inParty:boolean;
  readonly backtracking:boolean;
  readonly prior?:LiveDungeonPlan;
  readonly shopFeedback?:ObservedShopFeedback;
}
export interface UtilityFactor {readonly name:string;readonly value:number}
export interface UtilityCandidate {
  readonly action:StrategicAction;
  readonly eligible:boolean;
  readonly blockedBy?:string;
  readonly factors:readonly UtilityFactor[];
  readonly score:number;
}
export interface UtilityEvaluation {
  readonly chosen:StrategicAction;
  readonly candidates:readonly UtilityCandidate[];
  readonly forcedBy?:"committed-return"|"urgent-health";
  readonly currentFloorUnderprepared:boolean;
}
const starterPrices=new Map(WHOLESALE_GOODS.filter(i=>i.kind==="weapon")
  .map(i=>[gearForItem(i.id)?.role,i.salePrice]));
const armorPrice=WHOLESALE_GOODS.find(i=>i.id==="leather-vest")!.salePrice;
const factor=(name:string,value:number):UtilityFactor=>({name,value});
export function strategicActionOf(plan:Pick<LiveDungeonPlan,"goal"|"action">|undefined):StrategicAction|null {
  if(!plan)return null;
  if(plan.action!=="stay")return plan.action;
  if(plan.goal==="loot-chest")return "loot";
  if(plan.goal==="hunt-ghouls")return "hunt";
  return plan.goal==="caution"?"wait":"explore";
}

/** Initial hypothesis weights, deliberately not tuned or active in gameplay.
 * Callers provide only observed opportunities and actual personal feedback.
 * Floors 9/10, active fights, corpse searches and the shop itself remain
 * outside this ordinary free-decision experiment.
 */
export function evaluateHeroStrategicUtility(o:HeroUtilityObservation):UtilityEvaluation{
  const h=o.hero;
  if(h.status!=="exploring"||h.health<=0||typeof h.floor!=="number"||h.floor<1||h.floor>8)
    throw new RangeError("Utility shadow requires a living ordinary explorer on Floors 1–8");
  const floor=h.floor,gear=equipmentEffects(h.role,h.equipment);
  const health=Math.max(0,Math.min(1,h.health/heroProgression(h).maxHealth));
  const careful=h.traits.positive==="careful",brave=h.traits.positive==="brave",
    generous=h.traits.positive==="generous",reckless=h.traits.negative==="reckless",
    greedy=h.traits.negative==="greedy",stubborn=h.traits.negative==="stubborn",
    curious=h.traits.neutral==="curious";
  const urgent=needsHealthResupply(h);
  const prior=o.prior?.floor===floor?o.prior:undefined;
  const cautiousRecovery=urgent&&prior?.goal==="caution";
  const forcedBy=o.backtracking?"committed-return":urgent&&!cautiousRecovery?"urgent-health":undefined;
  const recentExit=h.lastShopExitTick!==undefined&&o.tick-h.lastShopExitTick<ELECTIVE_SHOP_REVISIT_TICKS;
  const starter=!gear.weapon&&h.gold>=(starterPrices.get(h.role)??Infinity);
  const armor=!!gear.weapon&&!gear.vest&&h.gold>=armorPrice;
  const upgrade=!!affordableForgedUpgrade(h);
  const haul=carriedDungeonFindCount(h),threshold=salvageReturnThreshold(h);
  const saleWorthy=haul>=threshold;
  const noSupplies=h.inventory.bread+h.inventory.healing===0;
  const feedback=o.shopFeedback;
  const feedbackAge=feedback?o.tick-feedback.atTick:Infinity;
  // Actual observed unavailability is a bounded, decaying preference, not
  // knowledge of current stock. A mixed/successful visit is not a failure.
  const failedVisitPenalty=feedback?.outcome==="unavailable"&&feedbackAge>=0?
    Math.round(Math.min(30,8*feedback.consecutiveUnavailable)*
      Math.max(0,1-feedbackAge/(2*ELECTIVE_SHOP_REVISIT_TICKS))):0;
  const incumbent=strategicActionOf(prior);
  const age=prior?o.tick-prior.updatedTick:Infinity;
  const commitment=age>=0&&age<1200?Math.round((stubborn?16:8)*(1-age/1200)):0;
  const candidates:UtilityCandidate[]=[];
  const push=(action:StrategicAction,allowed:boolean,why:string,factors:UtilityFactor[])=>{
    if(action===incumbent&&commitment)factors.push(factor("incumbent",commitment));
    const blocked=forcedBy&&action!=="shop"?"committed-or-urgent-return":allowed?undefined:why;
    candidates.push({action,eligible:!blocked,...(blocked?{blockedBy:blocked}:{}),factors,
      score:factors.reduce((sum,f)=>sum+f.value,0)});
  };
  push("shop",!!forcedBy||(!recentExit&&!cautiousRecovery&&(starter||armor||upgrade||saleWorthy)),
    recentExit?"recent-exit":cautiousRecovery?"unchanged-unserved-recovery":"no-elective-need",[
      factor("base",15),factor("first-weapon",starter?42:0),factor("armor",armor?15:0),
      factor("forged-upgrade",upgrade?30:0),factor("material-haul",Math.round(25*Math.min(1.5,haul/threshold))),
      factor("injury",Math.round(28*(1-health))),factor("empty-supplies",noSupplies?8:0),
      factor("careful",careful?8:0),factor("greedy-sale",greedy&&saleWorthy?8:0),
      factor("exhausted",!o.hasFrontier&&!o.knownChest&&!o.challengeablePack?15:0),
      factor("observed-unavailable",-failedVisitPenalty)]);
  const ready=canRiskOrdinaryDescent(h);
  // Admission to the next depth is not a verdict on this depth. A healthy
  // level-2 hero may be perfectly competent on Floor 3 and not yet ready
  // for Floor 4. Local threats are primarily tactical, not automatic stairs.
  const unarmedException=floor===2&&reckless&&health>.85;
  const currentFloorUnderprepared=floor>1&&(
    (!gear.weapon&&!unarmedException)||
    !hasOrdinaryFloorReadiness(h,floor)||
    health<(careful?.76:.55));
  const noLocalAlternative=o.unsafeVisiblePack&&!o.hasFrontier&&
    !o.knownChest&&!o.challengeablePack&&!o.visibleSupport;
  const enough=o.visitedCount>=(reckless?9:careful?17:13)||!o.hasFrontier;
  const withdrawal=awaitingDepthReassessment(h,prior?.depthWithdrawal,o.tick);
  push("descend",ready&&enough&&!withdrawal&&!urgent,
    withdrawal?"recent-depth-withdrawal":!ready?"not-ready":!enough?"insufficient-exploration":"urgent-health",[
      factor("base",35),factor("health",Math.round(20*health)),
      factor("brave",brave?8:0),factor("reckless",reckless?14:0),factor("curious",curious?8:0),
      factor("careful",careful?-8:0),factor("local-risk",o.unsafeVisiblePack?-15:0),
      factor("exhausted",o.hasFrontier?0:12)]);
  push("ascend",floor>1&&(urgent||currentFloorUnderprepared||noLocalAlternative),"current-floor-suitable",[
    factor("base",10),factor("injury",Math.round(45*(1-health))),
    factor("poor-current-floor-preparation",currentFloorUnderprepared?22:0),
    factor("local-risk",o.unsafeVisiblePack?22:0),
    factor("careful",careful?10:0)]);
  push("explore",o.hasFrontier&&!urgent,"no-frontier-or-urgent-health",[
    factor("base",30),factor("curious",curious?15:0),factor("greedy",greedy?5:0),
    factor("unarmed-farming",!gear.weapon&&!starter?16:0),factor("local-risk",o.unsafeVisiblePack?-24:0)]);
  push("loot",o.knownChest&&!urgent,"no-known-safe-chest",[
    factor("base",50),factor("greedy",greedy?18:0),factor("unarmed-farming",!gear.weapon?12:0),
    factor("curious",curious?5:0)]);
  push("hunt",o.challengeablePack&&!o.unsafeVisiblePack&&!urgent,"no-challengeable-visible-pack",[
    factor("base",42),factor("brave",brave?12:0),factor("reckless",reckless?12:0),
    factor("greedy",greedy?9:0),factor("careful",careful?-8:0)]);
  push("party",o.visibleSupport&&!o.inParty&&!urgent,"no-visible-available-peer",[
    factor("base",28),factor("generous",generous?16:0),factor("healer",h.role==="healer"?10:0),
    factor("risk-support",o.unsafeVisiblePack?25:0),factor("unarmed-support",!gear.weapon?14:0),
    factor("reckless",reckless?-8:0)]);
  push("wait",true,"",[
    factor("base",8),factor("injury",Math.round(40*(1-health))),
    factor("local-risk",o.unsafeVisiblePack?18:0),
    factor("cautious-recovery",cautiousRecovery?32:0)]);
  // Stable declaration-order tie break. Illegal alternatives are never
  // promoted by traits, commitment or extreme utility weights.
  const chosen=candidates.filter(c=>c.eligible).sort((a,b)=>b.score-a.score)[0];
  if(!chosen)throw new Error("Missing eligible strategic alternative");
  return {chosen:chosen.action,candidates,currentFloorUnderprepared,...(forcedBy?{forcedBy}:{})};
}
