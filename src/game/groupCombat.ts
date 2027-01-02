import {aimedOpponent,combatSteering,type CombatControl} from "./combatControl.ts";
import { inAttackArc, type Point2 } from "./combatGeometry.ts";
import {WEAPON_NAMES,ARMOR_NAMES,equipmentEffects,type GearName} from "./gearCatalog.ts";
import { combatDirection, combatHeading, moveCombatant } from "./combatMovement.ts";
import type { CombatActionWindow } from "./combatActionClock.ts";
import {
  enterCombatActorPhase, advanceCombatActorPhase,
  refreshCombatActorResources, type CombatActorRuntime,
} from "./combatActor.ts";
import { meleeAbilityProfile, resolveMeleeContact } from "./combatMelee.ts";
import {
  signatureProfileForAbility,type TrollGroupMelee,
} from "./combatSignatureAbilities.ts";
import {combatBehaviorProfile,chooseActorMeleeAbility,offensiveCooldown,
  postRecoveryCooldown} from "./combatBehavior.ts";
import {
  chooseCombatAbility, chooseCombatDefense, chooseCombatPosture,
  selectCombatTarget, combatDefenseReadiness,
} from "./combatTactics.ts";
import {appendCombatFrame} from "./combatRecording.ts";
import {observeCombatProgress,type CombatProgressCheckpoint} from "./combatProgress.ts";
import {shouldRetreat,chooseRetreatExit,atRetreatExit,retreatComplete} from "./combatRetreat.ts";
import { combatSegmentBox, traceCombatProjectile } from "./combatProjectile.ts";
import {
  grappleEscapes, grappleHoldPosition,
  grappleLaunchVelocity, deterministicGrappleSample,
  GRAPPLE_FLIGHT_SECONDS, GRAPPLE_TIMING,
} from "./combatGrapple.ts";
import {
  COMBAT_STEP_SECONDS, stepCombatEncounter, recordCombatEncounter,
  encounterTeamOutcome, type EncounterPipeline,
} from "./combatEncounter.ts";
import {
  applyCombatHit, applyCombatHealing, HEALING_HERB_HP,
} from "./combatVitality.ts";

/**
 * MVP 1.2b: a deterministic, render-independent multi-actor encounter motor.
 * Future dungeon exploration supplies positions and an arena. Neither this
 * module nor its replay ever mutates the merchant GameState or browser scene.
 * Ability timing and arena terrain are inputs to this single motor.
 */
export type CombatTeam = "heroes" | "monsters";
export type GroupRole = "tank" | "DPS" | "healer" | "monster";
export type AttackStyle = "melee" | "ranged";
export type GroupPhase = "move" | "windup" | "strike" | "recover" |
  "cast" | "heal" | "roll" | "parry" | "hurt" | "dead" |
  "grab" | "grabMiss" | "throw" | "grabbed" | "thrown";
export type GroupOutcome = "fighting" | "heroes" | "monsters" | "retreat" | "draw";

export interface CombatantSpec {
  readonly id: string;
  readonly team: CombatTeam;
  readonly role: GroupRole;
  readonly style: AttackStyle;
  readonly x: number;
  readonly z: number;
  readonly hp: number;
  readonly maxHp: number;
  /** Raw damage per landed hit, before mitigation. */
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly reach: number;
  readonly radius?: number;
  readonly healCharges?: number;
  /** Innate healer spells are separate from purchased Herbs. */
  readonly magicHeals?:number;
  /** Historical purchased equipment in new replays; absent in old v1 footage. */
  readonly equipment?: {
    readonly weapon:GearName|null;
    readonly armor:GearName|null;
  };
  /** Optional telegraphed heavy strike; absent preserves historical ordinary attacks. */
  readonly meleeAbility?: "heavy";
  /** Boss archetype uses the SAME group motor, not a second boss duel. */
  readonly specialAbility?: "grapple-throw";
  /** Real actor resistance, if known (e.g. hero stats); default 10. */
  readonly agility?: number;
  /** Tunable physical throw damage before actual defender armor. */
  readonly grappleDamage?: number;
  /** Hits below poise do damage but do not cancel this actor's attack. */
  readonly staggerThreshold?: number;
}

export interface CombatBounds {
  readonly minX: number; readonly maxX: number;
  readonly minZ: number; readonly maxZ: number;
}
export interface CombatObstacle extends CombatBounds { readonly id: string }
/** Battle rule, not visual theme: used equally by LIVE and local training. */
export type CombatEnvironment="cave-lava";
export const CAVE_LAVA_RADIUS=16.8;
export interface GroupCombatOptions {
  readonly actors: readonly CombatantSpec[];
  readonly bounds: CombatBounds;
  readonly obstacles?: readonly CombatObstacle[];
  readonly environment?:CombatEnvironment;
  /** Optional deterministic scenario variety; absent retains old group RNG. */
  readonly tacticsSeed?:number;
}

export interface GroupActor extends CombatActorRuntime<GroupPhase> {
  readonly role: GroupRole;
  readonly style: AttackStyle;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly reach: number;
  readonly radius: number;
  readonly meleeAbility: "ordinary" | "heavy";
  readonly specialAbility?: "grapple-throw";
  readonly agility: number;
  readonly grappleDamage: number;
  readonly staggerThreshold: number;
  lockedHeading: number;
  attacksStarted: number;
  activeMeleeAbility: "ordinary" | "heavy" | TrollGroupMelee;
  grappleTargetId: string | null;
  grabbedById: string | null;
  throwVelocity: Point2;
  targetId: string | null;
  rollX: number; rollZ: number;
  healCharges: number;
  magicHeals?:number;
  distanceTraveled: number;
}

export type GroupCueKind = "attack" | "cast" | "projectile" | "hit" |
  "miss" | "dodge" | "parry" | "heal" | "death" | "blocked" |
  "grab" | "throw" | "landing" | "escape" | "lava" | "retreat-start" | "retreat" | "stalemate";
export interface GroupCombatCue {
  readonly t: number;
  readonly actorId: string;
  readonly kind: GroupCueKind;
  readonly targetId?: string;
  readonly amount?: number;
}
export interface GroupProjectile {
  readonly ownerId: string;
  readonly team: CombatTeam;
  x: number; z: number;
  vx: number; vz: number;
  readonly damage: number;
  ttl: number;
}

export interface GroupCombatState {
  readonly actors: GroupActor[];
  readonly bounds: CombatBounds;
  readonly obstacles: readonly CombatObstacle[];
  readonly environment?:CombatEnvironment;
  readonly tacticsSeed?:number;
  readonly projectiles: GroupProjectile[];
  readonly events: GroupCombatCue[];
  /** Committed team exit; a checkpoint retains the same intent on reload. */
  retreat?:Point2;
  progress?:CombatProgressCheckpoint;
  time: number;
  outcome: GroupOutcome;
}

export interface GroupReplayFrame {
  readonly t: number;
  readonly actors: readonly {
    readonly id: string; readonly x: number; readonly z: number;
    readonly hp: number; readonly stamina: number;
    readonly heading: number; readonly phase: GroupPhase;
    /** Authored boss attack for animation, sourced from the 60 Hz motor. */
    readonly ability?:TrollGroupMelee;
  }[];
  readonly projectiles: readonly {
    readonly ownerId: string; readonly x: number; readonly z: number;
  }[];
}
export interface GroupCombatReplay {
  readonly version: 1;
  readonly actors: readonly CombatantSpec[];
  readonly bounds: CombatBounds;
  readonly obstacles: readonly CombatObstacle[];
  readonly environment?:CombatEnvironment;
  readonly tacticsSeed?:number;
  readonly frames: readonly GroupReplayFrame[];
  readonly cues: readonly GroupCombatCue[];
  readonly outcome: Exclude<GroupOutcome, "fighting">;
}
/** JSON has no negative-zero representation. Commit canonical coordinates
 * so a saved/reloaded replay is bitwise equivalent to the live capture. */
const round = (n: number) => {
  const value=Math.round(n*1000)/1000;
  return value===0?0:value;
};
const distance = (a: Point2, b: Point2) => Math.hypot(b.x - a.x, b.z - a.z);


function validNumber(n: number, min: number, max: number, path: string) {
  if (!Number.isFinite(n) || n < min || n > max) throw new RangeError(path + " is out of range");
}
function validateBounds(b: CombatBounds): void {
  for (const [key, val] of Object.entries(b)) validNumber(val, -10000, 10000, "bounds." + key);
  if (b.maxX - b.minX < 4 || b.maxZ - b.minZ < 4)
    throw new RangeError("Combat area must be at least 4 x 4 units");
}
function within(a: Point2, b: CombatBounds, radius = 0): boolean {
  return a.x >= b.minX + radius && a.x <= b.maxX - radius &&
    a.z >= b.minZ + radius && a.z <= b.maxZ - radius;
}
function insideObstacle(p: Point2, obstacle: CombatObstacle, radius: number): boolean {
  return p.x > obstacle.minX - radius && p.x < obstacle.maxX + radius &&
    p.z > obstacle.minZ - radius && p.z < obstacle.maxZ + radius;
}

export function createGroupCombat(options: GroupCombatOptions): GroupCombatState {
  validateBounds(options.bounds);
  if(options.environment!==undefined&&options.environment!=="cave-lava")
    throw new RangeError("Unknown combat environment");
  if(options.tacticsSeed!==undefined&&
      (!Number.isSafeInteger(options.tacticsSeed)||options.tacticsSeed<0||
       options.tacticsSeed>0xffffffff))
    throw new RangeError("Invalid combat tactics seed");
  if (options.actors.length < 2 || options.actors.length > 24)
    throw new RangeError("Group combat requires 2-24 actors");
  const ids = new Set<string>();
  const teams = new Set<CombatTeam>();
  const obstacles = [...(options.obstacles ?? [])];
  const obstacleIds = new Set<string>();
  for (const o of obstacles) {
    for (const [key, val] of Object.entries(o))
      if (key !== "id") validNumber(val as number, -10000, 10000, "obstacle." + key);
    if (o.minX >= o.maxX || o.minZ >= o.maxZ)
      throw new RangeError("Obstacle dimensions must be positive");
    if (!o.id || obstacleIds.has(o.id)) throw new Error("Duplicate/empty obstacle ID");
    obstacleIds.add(o.id);
    if (!within({x:o.minX,z:o.minZ}, options.bounds) ||
      !within({x:o.maxX,z:o.maxZ}, options.bounds))
      throw new RangeError("Obstacle must fit within combat bounds");
  }
  const actors = [...options.actors].sort((a, b) => a.id.localeCompare(b.id)).map(spec => {
    if (!spec.id || ids.has(spec.id)) throw new Error("Duplicate/empty combatant ID");
    ids.add(spec.id);
    teams.add(spec.team);
    if (spec.team !== "heroes" && spec.team !== "monsters")
      throw new RangeError("Invalid team");
    if (!["tank","DPS","healer","monster"].includes(spec.role) ||
        !["melee","ranged"].includes(spec.style))
      throw new RangeError("Invalid role/style");
    validNumber(spec.maxHp, 1, 100000, spec.id + ".maxHp");
    validNumber(spec.hp, 0.001, spec.maxHp, spec.id + ".hp");
    validNumber(spec.damage, 1, 10000, spec.id + ".damage");
    validNumber(spec.armor, 0, 10000, spec.id + ".armor");
    validNumber(spec.speed, 0, 30, spec.id + ".speed");
    validNumber(spec.reach, 0.5, 30, spec.id + ".reach");
    if(spec.meleeAbility!==undefined &&
      (spec.meleeAbility!=="heavy" || spec.style!=="melee"))
      throw new RangeError("meleeAbility requires a supported melee skill");
    if(spec.specialAbility!==undefined &&
      (spec.specialAbility!=="grapple-throw" ||
        spec.team!=="monsters"||spec.style!=="melee"))
      throw new RangeError("Grapple ability requires a melee monster");
    if(spec.equipment!==undefined && (spec.team!=="heroes"||
      spec.role==="monster"||
      ![null,...WEAPON_NAMES].some(name=>name===spec.equipment?.weapon)||
      ![null,...ARMOR_NAMES].some(name=>name===spec.equipment?.armor)))
      throw new RangeError("Historical combat gear must be owned hero equipment");
    const agility=spec.agility??10;
    validNumber(agility,0,1000,spec.id+".agility");
    if(spec.grappleDamage!==undefined && spec.specialAbility===undefined)
      throw new RangeError("Throw damage requires a grapple ability");
    const grappleDamage=spec.grappleDamage??Math.round(spec.damage*1.5);
    validNumber(grappleDamage,1,10000,spec.id+".grappleDamage");
    // Ordinary melee adventurers can finish an action through a small hit
    // when their actual shield/armor supports it. Damage still lands; a
    // strong hit can interrupt. The signature boss's own balance is unchanged.
    const gear=equipmentEffects(spec.role==="monster"?"tank":spec.role,
      spec.equipment??{weapon:null,armor:null});
    const meleePoise=spec.team==="heroes"&&spec.style==="melee"&&gear.weapon
      ? spec.role==="tank" ? Math.min(6,3+Math.floor(gear.armor/3))
        : spec.role==="DPS"&&gear.vest ? Math.min(4,2+Math.floor(gear.armor/4)):0
      : 0;
    const behavior=combatBehaviorProfile(spec);
    const staggerThreshold=spec.staggerThreshold??Math.max(
      meleePoise,behavior.minimumPoise,Math.round(spec.maxHp*behavior.healthPoiseRatio));
    validNumber(staggerThreshold,0,10000,spec.id+".staggerThreshold");
    const radius = spec.radius ?? 0.5;
    validNumber(radius, 0.1, 3, spec.id + ".radius");
    // Healing Herbs are real player-sold consumables. Do not mint two
    // imaginary items simply because an actor's role is healer.
    const healCharges = spec.healCharges ?? 0;
    if (!Number.isSafeInteger(healCharges) || healCharges < 0 || healCharges > 10)
      throw new RangeError("healCharges must be between 0 and 10");
    if(spec.magicHeals!==undefined&&
        (!Number.isSafeInteger(spec.magicHeals)||spec.magicHeals<0||
         spec.magicHeals>10||spec.role!=="healer"))
      throw new RangeError("Innate spells require a real healer");
    if (!within(spec, options.bounds, radius) ||
        obstacles.some(o => insideObstacle(spec, o, radius)))
      throw new RangeError("Actor spawns inside a wall or outside arena");
    return {
      id: spec.id, team: spec.team, role: spec.role, style: spec.style,
      maxHp: spec.maxHp, damage: spec.damage, armor: spec.armor,
      speed: spec.speed, reach: spec.reach, radius,
      meleeAbility:chooseCombatAbility(
        [spec.meleeAbility??"ordinary"],1,0,0) as "ordinary"|"heavy",
      ...(spec.specialAbility?{specialAbility:spec.specialAbility}:{}),
      agility,grappleDamage,staggerThreshold,
      attacksStarted:0,
      activeMeleeAbility:(spec.meleeAbility??"ordinary") as "ordinary"|"heavy",
      grappleTargetId:null,grabbedById:null,
      throwVelocity:{x:0,z:0},
      x: spec.x, z: spec.z,
      hp: spec.hp, stamina: 100, heading: 0, lockedHeading: 0,
      phase: "move" as GroupPhase, phaseAge: 0,
      cooldown: behavior.initialCooldown,applied:false,
      targetId: null, rollX: 0, rollZ: 0, healCharges,
      ...(spec.magicHeals!==undefined?{magicHeals:spec.magicHeals}:{}),
      distanceTraveled: 0,
    };
  });
  if (teams.size !== 2) throw new RangeError("Both opposing teams are required");
  return {
    actors, bounds: { ...options.bounds }, obstacles: obstacles.map(o => ({...o})),
    ...(options.environment?{environment:options.environment}:{}),
    ...(options.tacticsSeed!==undefined?{tacticsSeed:options.tacticsSeed}:{}),
    projectiles: [], events: [], time: 0, outcome: "fighting",
  };
}

function lineClear(s: GroupCombatState, a: Point2, b: Point2): boolean {
  return !s.obstacles.some(o => combatSegmentBox(a, b, o) !== null);
}
function movementAllowed(s: GroupCombatState, a: GroupActor, x: number, z: number): boolean {
  return within({x,z}, s.bounds, a.radius) &&
    !s.obstacles.some(o => insideObstacle({x,z}, o, a.radius)) &&
    !s.actors.some(other => other !== a && other.hp > 0 &&
      Math.hypot(x - other.x, z - other.z) < a.radius + other.radius - 0.02);
}
function move(s: GroupCombatState, a: GroupActor, dx: number, dz: number): void {
  const result=moveCombatant(a,{x:dx,z:dz},{
    kind:"walkable",
    canOccupy:p=>movementAllowed(s,a,p.x,p.z),
  });
  a.x=result.x;a.z=result.z;
  a.distanceTraveled+=result.distance;
}
/** Shared approach/withdrawal. Arena hazards are properties of terrain,
 * not of the enemy. A hero never receives an opponent-specific orbit. */
function moveForPosture(
  s:GroupCombatState,a:GroupActor,enemy:GroupActor,
  posture:{approach:boolean;withdraw:boolean},dt:number,
):void{
  const heading=combatDirection(a,enemy);
  const sign=posture.approach?1:posture.withdraw?-1:0;
  if(!sign)return;
  let vx=heading.x*sign,vz=heading.z*sign;
  const fromCenter=Math.hypot(a.x,a.z);
  if(a.team==="heroes"&&s.environment==="cave-lava"&&fromCenter>12.5){
    const w=Math.min(1,(fromCenter-12.5)/2.4);
    vx=vx*(1-w)-a.x/fromCenter*w*1.6;
    vz=vz*(1-w)-a.z/fromCenter*w*1.6;
  }
  const length=Math.hypot(vx,vz);
  if(length>1e-8)move(s,a,vx/length*a.speed*dt,vz/length*a.speed*dt);
}
function phase(a: GroupActor, next: GroupPhase): void {
  enterCombatActorPhase(a,next);
}
function cue(batch: GroupCombatCue[], s: GroupCombatState, actor: GroupActor,
  kind: GroupCueKind, targetId?: string, amount?: number): void {
  batch.push({ t: round(s.time), actorId: actor.id, kind,
    ...(targetId ? { targetId } : {}),
    ...(amount !== undefined ? { amount } : {}) });
}
/** Seed is part of the committed combat state, never a render-loop RNG.
 * The absent-seed branch returns the original identity sample byte-for-byte,
 * preserving existing dungeon fights and their historical decisions. */
function combatSample(
  s:GroupCombatState,attackerId:string,targetId:string,
  ordinal:number,channel="",
):number{
  const reference=deterministicGrappleSample(
    attackerId,targetId+channel,ordinal);
  if(s.tacticsSeed===undefined)return reference;
  let n=(s.tacticsSeed^Math.imul(ordinal,0x9e3779b9))>>>0;
  n=(n+0x6d2b79f5)>>>0;
  n=Math.imul(n^(n>>>15),n|1);
  n^=n+Math.imul(n^(n>>>7),n|61);
  const mix=((n^(n>>>14))>>>0)/4294967296;
  return (reference+mix)%1;
}
function closestEnemy(s: GroupCombatState, actor: GroupActor): GroupActor | null {
  return selectCombatTarget(actor,s.actors);
}
function healingTarget(s: GroupCombatState, actor: GroupActor): GroupActor | null {
  if ((actor.healCharges<=0&&(actor.magicHeals??0)<=0)||
      actor.hp<=0)return null;
  // Any hero may spend a purchased Herb on their own wounds.
  // Healers can also treat an injured teammate without transferring
  // phantom items between inventories.
  if (actor.role !== "healer")
    return actor.hp < actor.maxHp * 0.60 ? actor : null;
  const candidates = s.actors.filter(other =>
    other.team === actor.team && other.hp > 0 &&
    other.hp < other.maxHp * 0.68 && distance(actor, other) <= 9);
  candidates.sort((a,b) =>
    a.hp/a.maxHp - b.hp/b.maxHp || a.id.localeCompare(b.id));
  return candidates[0] ?? null;
}
/** Spear reach denotes the canonical equipped DPS profile, regardless
 * of opposing actors. Synthetic Lab specs use the same capability. */
function spearFighter(a:GroupActor):boolean{
  return a.team==="heroes"&&a.role==="DPS"&&a.style==="melee"&&a.reach>=2.1;
}
function groupMeleeTiming(a:GroupActor){
  const profile=meleeAbilityProfile(a.meleeAbility,a.reach);
  return spearFighter(a)&&a.meleeAbility==="ordinary"
    ?{...profile,windupSeconds:.46}:profile;
}

/** Threats follow the actual committed contact target and ability geometry.
 * All currently authored attacks are single-target, including the Troll
 * slam. A future area attack must use the same target set for warning and
 * contact, rather than infer area damage from the identity of its owner. */
function attackerThreat(s: GroupCombatState, defender: GroupActor): GroupActor | null {
  return s.actors.find(other => {
    if(other.team===defender.team||other.hp<=0||other.phase!=="windup"||
      other.targetId!==defender.id||!lineClear(s,other,defender))return false;
    const action=other.activeMeleeAbility;
    const signature=signatureProfileForAbility(action);
    const timing=groupMeleeTiming(other);
    const contact=meleeAbilityProfile(action,other.reach+defender.radius);
    const windup=signature?.windupSeconds??timing.windupSeconds;
    const delay=signature?.contactSeconds??timing.strikeDelaySeconds;
    // Keep the response close enough to actual contact for both active
    // defense windows, but still allow reaction before the windup ends.
    const lead=Math.max(.20,Math.min(windup-.04,windup+delay-.24));
    return other.phaseAge>=lead&&
      inAttackArc(other,other.lockedHeading,defender,
        contact.reach+.8,contact.halfAngleRadians+.2);
  })??null;
}
function tryStrike(s: GroupCombatState, attacker: GroupActor,
  batch: GroupCombatCue[],control?:CombatControl): void {
  const target = s.actors.find(a => a.id === attacker.targetId && a.hp > 0);
  if (!target) {
    cue(batch,s,attacker,"miss",attacker.targetId ?? undefined);
    return;
  }
  const skill=meleeAbilityProfile(attacker.activeMeleeAbility,
    attacker.reach+target.radius);
  const contact=resolveMeleeContact({
    attacker,lockedHeading:attacker.lockedHeading,defender:target,
    defenderHeading:target.heading,defenderPhase:target.phase,
    defenderPhaseAge:target.phaseAge,ability:skill,
    heldGuard:control?.actorId===target.id&&control.hold&&target.stamina>=12,
    lineClear:lineClear(s,attacker,target),
  });
  if(contact==="miss"){
    cue(batch,s,attacker,"miss",target.id);return;
  }
  if(contact==="dodge"){
    cue(batch,s,target,"dodge",attacker.id);return;
  }
  if(contact==="block"){
    target.stamina-=12;
    cue(batch,s,target,"blocked",attacker.id);
    return;
  }
  if(contact==="parry"){
    cue(batch,s,target,"parry",attacker.id);
    phase(attacker,"hurt");
    if(combatBehaviorProfile(attacker).recoilSpeed>0)
      attacker.heading=combatHeading(attacker,target);
    attacker.cooldown=Math.max(attacker.cooldown,0.45);
    return;
  }
  applyDamage(s,attacker,target,batch,skill.damageMultiplier);
}
/** One real grapple contact, resolved using the same attack/defense rules
 * as every boss smash and ordinary swing. Only actual actors can be held. */
function tryGroupGrapple(
  s:GroupCombatState,attacker:GroupActor,batch:GroupCombatCue[],
):void {
  const victim=s.actors.find(a=>a.id===attacker.targetId&&a.hp>0);
  if(!victim){
    cue(batch,s,attacker,"miss",attacker.targetId??undefined);
    phase(attacker,"grabMiss");return;
  }
  const contact=resolveMeleeContact({
    attacker,lockedHeading:attacker.lockedHeading,
    defender:victim,defenderHeading:victim.heading,
    defenderPhase:victim.phase,defenderPhaseAge:victim.phaseAge,
    ability:meleeAbilityProfile("grapple"),
    lineClear:lineClear(s,attacker,victim),
  });
  if(contact!=="hit"){
    if(contact==="dodge"||contact==="parry")
      cue(batch,s,victim,contact,attacker.id);
    else cue(batch,s,attacker,"miss",victim.id);
    phase(attacker,contact==="parry"?"hurt":"grabMiss");
    return;
  }
  // Resistance is real character agility plus a contact-stable,
  // order-independent roll, not an arbitrary scripted guaranteed catch.
  const sample=combatSample(s,attacker.id,victim.id,
    attacker.attacksStarted);
  if(grappleEscapes(victim.agility,sample)){
    cue(batch,s,victim,"escape",attacker.id);
    phase(attacker,"grabMiss");return;
  }
  const held=grappleHoldPosition(attacker,attacker.lockedHeading);
  // A grab cannot tunnel the hero through a wall in group encounters.
  if(!within(held,s.bounds,victim.radius)||
    s.obstacles.some(o=>insideObstacle(held,o,victim.radius))){
    cue(batch,s,attacker,"miss",victim.id);
    phase(attacker,"grabMiss");return;
  }
  attacker.grappleTargetId=victim.id;
  victim.grabbedById=attacker.id;
  phase(victim,"grabbed");
  victim.x=held.x;victim.z=held.z;
  cue(batch,s,attacker,"grab",victim.id);
}

function finishGroupLanding(
  s:GroupCombatState,victim:GroupActor,batch:GroupCombatCue[],
):void {
  const thrower=s.actors.find(a=>a.id===victim.grabbedById);
  const hit=applyCombatHit(victim.hp,thrower?.grappleDamage??0,victim.armor);
  victim.hp=hit.hp;
  victim.grabbedById=null;
  victim.throwVelocity={x:0,z:0};
  if(thrower)cue(batch,s,thrower,"landing",victim.id,hit.amount);
  if(victim.hp===0){
    phase(victim,"dead");
    cue(batch,s,victim,"death",thrower?.id);
  }else phase(victim,"hurt");
}
function progressGroupGrappleVictim(
  s:GroupCombatState,victim:GroupActor,dt:number,
  batch:GroupCombatCue[],complete:boolean,
):void {
  if(victim.phase==="grabbed"){
    const holder=s.actors.find(a=>a.id===victim.grabbedById&&a.hp>0);
    if(!holder||!(holder.phase==="grab"||holder.phase==="throw")){
      victim.grabbedById=null;
      phase(victim,"move");
      return;
    }
    const held=grappleHoldPosition(holder,holder.lockedHeading);
    if(within(held,s.bounds,victim.radius)&&
      !s.obstacles.some(o=>insideObstacle(held,o,victim.radius))){
      victim.x=held.x;victim.z=held.z;
    }
  }else if(victim.phase==="thrown"){
    // Do not use the thrower's own radius as a blocker when departing
    // the grip socket; walls, boundaries and unrelated actors still block.
    const dx=victim.throwVelocity.x*dt,dz=victim.throwVelocity.z*dt;
    const moved=moveCombatant(victim,{x:dx,z:dz},{kind:"walkable",
      canOccupy:p=>within(p,s.bounds,victim.radius)&&
        !s.obstacles.some(o=>insideObstacle(p,o,victim.radius))&&
        !s.actors.some(a=>a!==victim&&a.id!==victim.grabbedById&&a.hp>0&&
          distance(p,a)<victim.radius+a.radius-0.02),
    });
    victim.x=moved.x;victim.z=moved.z;
    victim.distanceTraveled+=moved.distance;
    if(complete || moved.distance<Math.hypot(dx,dz)-0.00001)
      finishGroupLanding(s,victim,batch);
  }
}

function applyDamage(s: GroupCombatState, attacker: GroupActor, target: GroupActor,
  batch: GroupCombatCue[], multiplier=1): void {
  const hit=applyCombatHit(target.hp,Math.round(attacker.damage*multiplier),target.armor);
  const dealt=hit.amount;
  target.hp=hit.hp;
  cue(batch,s,attacker,"hit",target.id,dealt);
  if (target.hp === 0) {
    phase(target,"dead");cue(batch,s,target,"death",attacker.id);
  } else if (dealt>=target.staggerThreshold) {
    // A boss still takes genuine damage from weak hits. Only *interruption*
    // requires sufficient impact, otherwise three cheap arrows can keep a
    // giant in "hurt" forever and no boss special ever finishes winding up.
    phase(target,"hurt");
    if(combatBehaviorProfile(target).recoilSpeed>0){
      target.heading=combatHeading(target,attacker);
    }
  }
}

function beginAttack(s:GroupCombatState,a:GroupActor,target:GroupActor|null,
  action:GroupActor["activeMeleeAbility"],batch:GroupCombatCue[]){
  const ranged=a.style==="ranged";
  a.stamina-=13;a.targetId=target?.id??null;
  a.attacksStarted++;
  a.activeMeleeAbility=action;
  a.lockedHeading=a.heading;
  a.cooldown=offensiveCooldown(a,action);
  phase(a,ranged?"cast":"windup");
  cue(batch,s,a,ranged?"cast":"attack",target?.id);
}
function defend(a:GroupActor,reaction:"parry"|"roll",x=0,z=0){
  a.stamina-=reaction==="parry"?20:28;
  if(reaction==="roll"){a.rollX=x||0;a.rollZ=z||0;}
  phase(a,reaction);
}

/** Override decisions only. Committed actions keep running through the
 * same phase clock even if the camera switches actors mid-swing. */
function directActor(s:GroupCombatState,a:GroupActor,input:CombatControl,dt:number,batch:GroupCombatCue[]){
  const {x,z}=combatSteering(input);
  // A held button can reach the end of a locked strike before the actor
  // is allowed to raise their guard. Never renew a guard already in progress.
  const guard=!!input.parry||!!input.hold&&!input.dodge;
  const reaction=chooseCombatDefense({threatened:!!input.dodge||guard,stamina:a.stamina,
    preferParry:guard,canParry:a.style==="melee",canRoll:!!input.dodge});
  if(reaction!=="none"&&(a.phase==="move"||a.phase==="recover"||a.phase==="windup")){
    a.heading=input.heading;
    const length=Math.hypot(x,z);
    defend(a,reaction,length?x/length:-Math.sin(a.heading),length?z/length:-Math.cos(a.heading));
    return true;
  }
  if(a.phase!=="move")return false;
  a.heading=input.heading;
  if(input.attack&&a.cooldown===0&&a.stamina>=13){
    const target=aimedOpponent(s,a,other=>lineClear(s,a,other));
    if(a.style==="melee"||target){
      beginAttack(s,a,target,a.meleeAbility,batch);
      return true;
    }
  }
  move(s,a,x*a.speed*dt,z*a.speed*dt);
  return true;
}

function updateActor(s: GroupCombatState, a: GroupActor, dt: number, batch: GroupCombatCue[], darkGallery:boolean,control?:CombatControl): void {
  if (a.hp <= 0) return;
  refreshCombatActorResources(a,dt,17);
  const behavior=combatBehaviorProfile(a);
  const signature=signatureProfileForAbility(a.activeMeleeAbility);
  // Finding the next opening takes six extra ticks in the unlit gallery.
  const recoveryDelay=darkGallery&&a.team==="heroes"?.10:0;
  let window:CombatActionWindow={};
  if(a.phase==="windup"){
    window={completeAt:signature?.windupSeconds??
      groupMeleeTiming(a).windupSeconds};
  }else if(a.phase==="strike"){
    const skill=meleeAbilityProfile(a.activeMeleeAbility,a.reach);
    window={contactAt:signature?.contactSeconds??skill.strikeDelaySeconds,
      completeAt:signature?.actionSeconds??skill.strikeEndSeconds};
  }else if(a.phase==="cast"){
    window={contactAt:0.40,completeAt:0.75+recoveryDelay};
  }else if(a.phase==="heal"){
    window={contactAt:0.62,completeAt:0.92};
  }else if(a.phase==="recover")window={completeAt:
    signature?.recoverySeconds??(a.team==="monsters"?.72:.38+recoveryDelay)};
  else if(a.phase==="grab")window={
    contactAt:GRAPPLE_TIMING.grabContact,completeAt:GRAPPLE_TIMING.grab,
  };
  else if(a.phase==="throw")window={
    contactAt:GRAPPLE_TIMING.throwRelease,completeAt:GRAPPLE_TIMING.throw,
  };
  else if(a.phase==="grabMiss")window={completeAt:GRAPPLE_TIMING.missRecover};
  else if(a.phase==="thrown")window={completeAt:GRAPPLE_FLIGHT_SECONDS};
  else if(a.phase==="roll"||a.phase==="parry")window={completeAt:0.53};
  else if(a.phase==="hurt")window={completeAt:
    behavior.hurtSeconds};
  const tick=advanceCombatActorPhase(a,dt,window);
  if(a.phase==="grabbed"||a.phase==="thrown"){
    progressGroupGrappleVictim(s,a,dt,batch,tick.complete);
    return;
  }
  const input=control?.actorId===a.id?control:undefined;
  if(input&&directActor(s,a,input,dt,batch))return;
  const enemy = closestEnemy(s, a);
  if (!enemy) return;
  // All melee heroes may forfeit an unlanded windup or recovery against
  // an actual threatening action. Contact, stamina and defense windows
  // remain authoritative; an enemy ability may still be harder to read.
  const canCancel=!input&&a.team==="heroes"&&a.style==="melee"&&
    (a.phase==="windup"||a.phase==="recover")&&a.stamina>=28;
  const threat=(a.phase==="move"||canCancel)?attackerThreat(s,a):undefined;
  // One deterministic read per opposing attack, not a fresh roll each tick.
  // The same agility/role rule applies to every opponent. A grapple is
  // harder to read because of its ability, not because it belongs to a boss.
  const canReact=!!threat&&combatSample(s,threat.id,a.id,
    Math.max(1,threat.attacksStarted))<combatDefenseReadiness(
      a.agility,a.role,threat.activeMeleeAbility==="grapple");
  if(canCancel&&canReact)phase(a,"move");
  if (a.phase === "move") {
    a.heading = combatHeading(a,enemy);
    // Tanks prefer to meet an incoming strike with steel, but do not lose
    // the ability to sidestep. One stable per-attack read, not render RNG.
    const tankParry=a.role==="tank"&&a.style==="melee";
    // Mix the monotone attack ordinal into the ID-stable sample: adjacent
    // FNV samples alone are strongly correlated and could make a tank parry
    // every single attack for one pair of IDs.
    const ordinal=Math.max(1,threat?.attacksStarted??1);
    const attackMix=(Math.imul(ordinal,0x9e3779b9)>>>0)/0x100000000;
    const parryRead=threat?(combatSample(
      s,threat.id,a.id,ordinal,"|parry")+attackMix)%1:0;
    const reaction=chooseCombatDefense({
      threatened:!!threat,stamina:a.stamina,
      preferParry:tankParry&&parryRead<.78,
      canParry:tankParry,
    });
    if(threat&&canReact&&reaction==="parry"){
      a.heading=combatHeading(a,threat);
      defend(a,"parry");
    }else if(threat&&canReact&&reaction==="roll"){
      const escape=combatDirection(threat,a);
      let sign=a.id.localeCompare(threat.id)<0?1:-1;
      // A melee DPS prefers a compact sidestep with a clear physical flank.
      // This depends on its own fighting style, not on the opponent type.
      if(a.team==="heroes"&&a.role==="DPS"&&a.style==="melee"){
        const clear=(side:number)=>{
          for(const offset of (spearFighter(a)?[.5,1,1.4]:[.5,1,1.5,2])){
            if(!movementAllowed(s,a,a.x-escape.z*side*offset,
              a.z+escape.x*side*offset))return false;
          }
          return true;
        };
        if(!clear(sign)&&clear(-sign))sign=-sign;
      }
      // JSON has only one zero; canonicalize signed zero at the source.
      defend(a,"roll",-escape.z*sign,escape.x*sign);
    }
    if(a.phase==="move"&&a.team==="heroes"&&s.retreat){
      if(!atRetreatExit(a,s.retreat)){
        const direction=combatDirection(a,s.retreat);
        a.heading=combatHeading(a,s.retreat);
        // Same physical collision integrator, with alternate headings if
        // a body blocks the direct line. No free movement or invulnerability.
        for(const angle of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2]){
          const before=a.distanceTraveled;
          const dx=direction.x*Math.cos(angle)-direction.z*Math.sin(angle);
          const dz=direction.x*Math.sin(angle)+direction.z*Math.cos(angle);
          move(s,a,dx*a.speed*dt,dz*a.speed*dt);
          if(a.distanceTraveled>before)break;
        }
      }
      return;
    }
    const friend = healingTarget(s,a);
    if (a.phase === "move" && friend && a.stamina >= 18) {
      a.stamina -= 18; a.targetId = friend.id; phase(a,"heal");
    }
    if (a.phase === "move") {
      const gap=distance(a,enemy);
      const ranged=a.style==="ranged";
      const nextAttack=a.attacksStarted+1;
      const action=chooseActorMeleeAbility(behavior,a.meleeAbility,nextAttack,gap,
        ()=>combatSample(s,a.id,enemy.id,nextAttack));
      const posture=chooseCombatPosture({
        distance:gap,ready:a.cooldown===0&&a.stamina>=13,
        clearShot:lineClear(s,a,enemy),
        attackRange:ranged?11:meleeAbilityProfile(action,a.reach+enemy.radius).reach,
        approachBeyond:ranged?7:Math.max(a.radius+enemy.radius+.02,
          meleeAbilityProfile(action,a.reach+enemy.radius).reach-.20),
        ...(ranged?{withdrawWithin:4.5}:{}),
      });
      if(posture.attack){
        beginAttack(s,a,enemy,action,batch);
      }else{
        moveForPosture(s,a,enemy,posture,dt);
      }
    }
  } else if (a.phase === "windup") {
    // Keep the early grab readable and reactive, then lock the final lane.
    if(a.activeMeleeAbility==="grapple"&&a.phaseAge<GRAPPLE_TIMING.trackUntil){
      const target=s.actors.find(other=>other.id===a.targetId&&other.hp>0);
      if(target){
        a.lockedHeading=combatHeading(a,target);
        a.heading=a.lockedHeading;
      }
    }
    if (tick.complete)
      phase(a,a.activeMeleeAbility==="grapple"?"grab":"strike");
  } else if (a.phase === "strike") {
    if (tick.contactDue) {
      a.applied = true;
      tryStrike(s,a,batch,control);
    }
    if (a.phase === "strike" && tick.complete)
      phase(a,"recover");
  } else if (a.phase === "cast") {
    if (tick.contactDue) {
      a.applied = true;
      const target = s.actors.find(other => other.id === a.targetId && other.hp > 0);
      if (target) {
        const d = combatDirection(a,target);
        s.projectiles.push({
          ownerId:a.id,team:a.team,x:a.x,z:a.z,
          vx:d.x*12,vz:d.z*12,damage:a.damage,ttl:1.6,
        });
        cue(batch,s,a,"projectile",target.id);
      }
    }
    if (tick.complete) phase(a,"move");
  } else if (a.phase === "recover") {
    if(tick.complete){
      a.cooldown=Math.max(a.cooldown,postRecoveryCooldown(a.activeMeleeAbility));
      phase(a,"move");
    }
  } else if (a.phase === "grab") {
    if(tick.contactDue){
      a.applied=true;
      tryGroupGrapple(s,a,batch);
    }
    if(a.phase==="grab"&&tick.complete){
      const held=s.actors.find(other=>other.id===a.grappleTargetId&&
        other.hp>0&&other.grabbedById===a.id&&other.phase==="grabbed");
      phase(a,held?"throw":"grabMiss");
    }
  } else if (a.phase === "throw") {
    if(tick.contactDue){
      a.applied=true;
      const victim=s.actors.find(other=>other.id===a.grappleTargetId&&
        other.hp>0&&other.grabbedById===a.id&&other.phase==="grabbed");
      if(victim){
        victim.throwVelocity=grappleLaunchVelocity(a,victim);
        phase(victim,"thrown");
        cue(batch,s,a,"throw",victim.id);
      }
    }
    if(tick.complete){
      a.grappleTargetId=null;
      phase(a,"recover");
    }
  } else if (a.phase === "grabMiss") {
    if(tick.complete){
      a.grappleTargetId=null;
      a.cooldown=Math.max(a.cooldown,1.45);
      phase(a,"recover");
    }
  } else if (a.phase === "roll") {
    // Same defense movement for a given hero regardless of opponent.
    // Contact rules, action duration and invulnerability are unchanged.
    const speed=a.team==="heroes"&&a.role==="DPS"&&a.style==="melee"
      ?(spearFighter(a)?2.8:4.2):7.8;
    move(s,a,a.rollX*speed*dt,a.rollZ*speed*dt);
    if (tick.complete) phase(a,"move");
  } else if (a.phase === "parry") {
    // A held guard has one timing window. Continued cover consumes more
    // than passive regeneration and never refreshes the perfect parry.
    if(input?.hold&&a.stamina>0){
      a.heading=input.heading;
      a.stamina=Math.max(0,a.stamina-31*dt);
      if(!a.stamina)phase(a,"move");
    }else if(tick.complete)phase(a,"move");
  } else if (a.phase === "hurt") {
    // A real interrupted Ghoul recoils along its recorded facing, through
    // the existing collision integrator. No invulnerability or extra damage.
    if(behavior.recoilSpeed>0&&a.phaseAge<=behavior.recoilSeconds)
      move(s,a,-Math.sin(a.heading)*behavior.recoilSpeed*dt,
        -Math.cos(a.heading)*behavior.recoilSpeed*dt);
    if(tick.complete){
      a.cooldown=Math.max(a.cooldown,behavior.hurtCooldown);
      phase(a,"move");
    }
  } else if (a.phase === "heal") {
    if (tick.contactDue) {
      a.applied = true;
      const friend = s.actors.find(other => other.id === a.targetId &&
        other.team === a.team && other.hp > 0);
      const herb=a.healCharges>0;
      const spell=a.role==="healer"&&(a.magicHeals??0)>0;
      if(friend&&(herb||spell)&&distance(a,friend)<=9){
        const heal=applyCombatHealing(friend.hp,friend.maxHp,
          herb?HEALING_HERB_HP:25);
        if(heal.amount>0){
          friend.hp=heal.hp;
          if(herb)a.healCharges--;
          else a.magicHeals!--;
          cue(batch,s,a,"heal",friend.id,heal.amount);
        }
      }
    }
    if (tick.complete) phase(a,"move");
  }
}
function updateProjectiles(s: GroupCombatState, dt: number, batch: GroupCombatCue[]) {
  const remaining: GroupProjectile[] = [];
  for (const p of s.projectiles) {
    if (p.ttl <= 0) continue;
    // Both Boss and group projectiles use this physically swept trace.
    // Only enemies are eligible, so no accidental friendly-fire invention.
    const trace=traceCombatProjectile(
      p,{x:p.vx*dt,z:p.vz*dt},
      s.actors.filter(a=>a.team!==p.team&&a.hp>0).map(a=>({
        id:a.id,x:a.x,z:a.z,radius:a.radius+0.18,
      })),
      s.obstacles,
    );
    if(trace.blocked){
      p.ttl=0;
      const owner=s.actors.find(a=>a.id===p.ownerId)!;
      cue(batch,s,owner,"blocked");
    }else if(trace.hitId!==null){
      p.ttl=0;
      const owner=s.actors.find(a=>a.id===p.ownerId)!;
      const victim=s.actors.find(a=>a.id===trace.hitId)!;
      applyDamage(s,owner,victim,batch);
    }else{
      p.x=trace.end.x;p.z=trace.end.z;p.ttl-=dt;
      if(p.ttl>0&&within(trace.end,s.bounds))remaining.push(p);
    }
  }
  s.projectiles.splice(0,s.projectiles.length,...remaining);
}

/**
 * The ordinary dungeon actor behaviors plug into the SAME encounter frame
 * driver as boss hero/grapple actions. Canonical actor ordering is set
 * when the group is created, not when its viewer loads a replay.
 */
function resolveArenaHazards(s:GroupCombatState,batch:GroupCombatCue[]):void{
  if(s.environment!=="cave-lava")return;
  for(const actor of s.actors){
    if(actor.team!=="heroes"||actor.hp<=0)continue;
    const safe=CAVE_LAVA_RADIUS-actor.radius-1;
    const distance=Math.hypot(actor.x,actor.z);
    if(distance<=CAVE_LAVA_RADIUS)continue;
    const result=applyCombatHit(actor.hp,12,0);
    actor.hp=result.hp;
    cue(batch,s,actor,"lava",undefined,result.amount);
    // Do not permit the next tick to inflict infinite boundary damage.
    const scale=safe/distance;
    actor.x*=scale;actor.z*=scale;
    if(actor.hp<=0){
      phase(actor,"dead");
      cue(batch,s,actor,"death");
    }else if(actor.phase!=="thrown"&&actor.phase!=="grabbed"){
      phase(actor,"hurt");
    }
  }
}
function groupPipeline(allowedRetreatExit?:(exit:Point2)=>boolean,darkGallery=false,control?:CombatControl):EncounterPipeline<GroupCombatState,GroupActor,GroupCombatCue>{return {
  beforeActors:(state,dt,frame)=>{
    // LIVE ordinary combat can lose a real exit while other packs move.
    // Resume ordinary combat rather than finish a retreat into a blocked tile.
    if(state.retreat&&allowedRetreatExit&&!allowedRetreatExit(state.retreat)){
      delete state.retreat;
      if(state.progress)delete state.progress.bestExitDistance;
    }
    if(!state.retreat&&shouldRetreat(state)){
      const exit=chooseRetreatExit(state,allowedRetreatExit);
      const leader=state.actors.find(a=>a.team==="heroes"&&a.hp>0);
      if(exit&&leader){
        state.retreat=exit;
        cue(frame.cues,state,leader,"retreat-start");
      }
    }
  },
  actors:state=>state.actors,
  updateActor:(state,actor,dt,frame)=>updateActor(state,actor,dt,frame.cues,darkGallery,control),
  projectiles:(state,dt,frame)=>updateProjectiles(state,dt,frame.cues),
  finish:(state,dt,frame)=>{
    resolveArenaHazards(state,frame.cues);
    // A dead boss immediately releases victims still in its grip.
    // Already-airborne victims must actually land before the win is
    // committed, otherwise the fall becomes free healing by cutscene.
    for(const actor of state.actors){
      if(actor.hp<=0||actor.phase!=="grabbed")continue;
      const holder=state.actors.find(a=>a.id===actor.grabbedById);
      if(!holder||holder.hp<=0){
        actor.grabbedById=null;
        phase(actor,"move");
      }
    }
    const winner=encounterTeamOutcome(state.actors);
    state.outcome=winner==="heroes"&&state.actors.some(a=>
      a.hp>0&&a.phase==="thrown")?"fighting":winner;
    if(state.outcome==="fighting"&&winner==="fighting"&&retreatComplete(state)){
      for(const hero of state.actors.filter(a=>a.team==="heroes"&&a.hp>0))
        cue(frame.cues,state,hero,"retreat");
      state.outcome="retreat";
    }
    if(state.outcome==="fighting"&&observeCombatProgress(state,frame.cues)){
      const leader=state.actors.find(a=>a.team==="heroes"&&a.hp>0);
      if(!state.retreat&&leader){
        const exit=chooseRetreatExit(state,allowedRetreatExit);
        if(exit){
          state.retreat=exit;
          state.progress={lastAt:state.time};
          cue(frame.cues,state,leader,"retreat-start");
          return;
        }
      }
      // A true impasse after a physical escape attempt is not a victory.
      // Preserve every wound and supply debit; settlement awards no loot.
      if(leader)cue(frame.cues,state,leader,"stalemate");
      state.outcome="draw";
    }
  },
  commit:(state,frame)=>{
    state.events.push(...frame.cues);
  },
};}
const GROUP_PIPELINE=groupPipeline();

/** Authoritative 60 Hz gameplay, never executed while watching a recording. */
export function stepGroupCombat(
  s:GroupCombatState,dt=COMBAT_STEP_SECONDS,allowedRetreatExit?:(exit:Point2)=>boolean,darkGallery=false,control?:CombatControl,
):readonly GroupCombatCue[] {
  return stepCombatEncounter(s,dt,allowedRetreatExit||darkGallery||control?groupPipeline(allowedRetreatExit,darkGallery,control):GROUP_PIPELINE);
}
export function captureGroupCombatFrame(s: GroupCombatState): GroupReplayFrame {
  return { t:round(s.time),
    actors:s.actors.map(a=>({
      id:a.id,x:round(a.x),z:round(a.z),
      hp:round(a.hp),stamina:round(a.stamina),
      heading:round(a.heading),phase:a.phase,
      ...(a.specialAbility?{ability:a.activeMeleeAbility as TrollGroupMelee}:{}),
    })),
    projectiles:s.projectiles.map(p=>({ownerId:p.ownerId,x:round(p.x),z:round(p.z)})),
  };
}

/** An immutable replay assembled ONLY from previously committed 60Hz frames. */
export function groupCombatReplayFromFrames(
  options:GroupCombatOptions,state:GroupCombatState,
  frames:readonly GroupReplayFrame[],
):GroupCombatReplay {
  if(state.outcome==="fighting")throw new RangeError("Cannot archive an active battle");
  return {
    version:1,actors:options.actors.map(a=>({...a,
      ...(a.equipment?{equipment:{...a.equipment}}:{})})),
    bounds:{...options.bounds},
    obstacles:(options.obstacles??[]).map(o=>({...o})),
    ...(options.environment?{environment:options.environment}:{}),
    ...(options.tacticsSeed!==undefined?{tacticsSeed:options.tacticsSeed}:{}),
    frames:[...frames],cues:[...state.events],outcome:state.outcome,
  };
}

/**
 * A side-effect-free recording using the same natural outcomes as LIVE.
 * An explicitly supplied horizon is reserved for controlled diagnostic fixtures.
 */
export function resolveGroupCombat(options: GroupCombatOptions, maxSeconds?:number):
  { readonly state: GroupCombatState; readonly replay: GroupCombatReplay } {
  if (maxSeconds!==undefined&&(!Number.isSafeInteger(maxSeconds) || maxSeconds < 1 || maxSeconds > 90))
    throw new RangeError("Group encounters must be bounded to 1-90 seconds");
  const state=createGroupCombat(options);
  const {frames}=recordCombatEncounter({
    state,step:stepGroupCombat,capture:captureGroupCombatFrame, captureEvery:6,maxSeconds,
    appendFrame:appendCombatFrame,
    isFighting:world=>world.outcome==="fighting",
  });
  if(state.outcome==="fighting")state.outcome="draw";
  return {state,replay:groupCombatReplayFromFrames(options,state,frames)};
}
