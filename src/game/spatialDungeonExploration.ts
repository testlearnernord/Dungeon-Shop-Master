import {galleryDark} from "./dungeonLayout.ts";
import {relicAtSite} from "./uniqueRelics.ts";
import type { AdventurerState } from "./adventurers.ts";
import type {DungeonMonsterState} from "./dungeonMonsterWorld.ts";
import {MONSTER_STEP_TICKS} from "./dungeonPacing.ts";
import {dungeonCurrentSight,dungeonExploredSight} from "./heroPerception.ts";
import {
  dungeonNeighbors, dungeonShortestPath, generateExpeditionLayout, tileAt,dungeonWalkable,type TerrainEdit,
  type DungeonFeature, type DungeonLayout, type DungeonPoint, type PilotWallId,
} from "./dungeonLayout.ts";
import { resolveGroupCombat, type CombatantSpec, type GroupCombatOptions,
  type GroupCombatState, type GroupCombatReplay } from "./groupCombat.ts";
import { SeededRandom } from "./random.ts";
import {monsterXpAwards,monsterRewardGold} from "./monsterProgression.ts";
import {rollDungeonSiteLoot,rollDungeonTreasureLoot,distributeDungeonFinds,rollProgressionBonusLoot} from "./dungeonLoot.ts";
import {heroProgression,settleHeroExperience,heroCombatAttributes} from "./heroProgression.ts";
import {equipmentEffects} from "./gearCatalog.ts";
import type {ItemId} from "./economy.ts";
import {ghoulPackCount,ghoulPackActorId,MAX_GHOUL_PACK,isEliteGhoulSite,ghoulSiteCombatProfile,type GhoulPacingProfile}
  from "./ghoulPack.ts";
import {
  dungeonGenerationSeed, dungeonSiteGeneration, refreshDungeonSites,
  resolveDungeonSite, type DungeonSiteCycle,
} from "./dungeonRegeneration.ts";

/** Historical bedtime-only expedition cap. The LIVE scheduler will call the
 * same spatial authority with maxSteps=1 and determine cadence from world
 * time, not silently make 36 moves when a whole day ends.
 */
export const SPATIAL_DUNGEON_STEP_BUDGET = 36;
export const SPATIAL_DUNGEON_REPLAY_KEEP = 3;
/** Bound battle frequency within a longer day without inventing encounters. */
export const SPATIAL_DUNGEON_MAX_ENCOUNTERS = 2;
/** Historical audit horizon, not an encounter termination rule. */
export const SPATIAL_DUNGEON_COMBAT_SECONDS = 35;

/** A durable, global shared dungeon world plus per-hero independent exploration. */
export interface SpatialDungeonHeroProgress {
  readonly heroId: string;
  readonly x: number;
  readonly z: number;
  /** Canonical grid indices, in the order the hero first visited them. */
  readonly visited: readonly number[];
  /** Personal trap contacts survived on THIS floor, never the active state of a plate. */
  readonly knownTraps?:readonly number[];
}
export interface SpatialDungeonWorld {
  readonly resolvedFeatureIds: readonly string[];
  readonly openedWalls?:readonly PilotWallId[];
  readonly terrain?:readonly TerrainEdit[];
  readonly heroes: readonly SpatialDungeonHeroProgress[];
  /** A single persisted spatial actor represents a whole Ghoul-Pack. */
  readonly monsters?: readonly DungeonMonsterState[];
  /** Version-13 backwards compatible; each ordinary site's current generation. */
  readonly siteCycles?: readonly DungeonSiteCycle[];
}
export type SpatialDungeonOutcome = "exploring" | "retreat" | "death" | "completed";
export type SpatialDungeonAction = "enter" | "walk" | "treasure" | "trap" |
  "combat" | "defeat-monster" | "retreat" | "death" | "complete";
export interface SpatialDungeonReplayStep extends DungeonPoint {
  readonly t: number;
  readonly action: SpatialDungeonAction;
  readonly hp: number;
  readonly featureId?: string;
}
export interface SpatialDungeonReplayEncounter {
  readonly featureId: string;
  readonly x: number;
  readonly z: number;
  /** Optional site generation. Older recordings without it are cycle zero. */
  readonly siteCycle?: number;
  /** Actual fixed-step combat output. Do not resimulate on playback. */
  readonly combat: GroupCombatReplay;
}
/** Replays from all spatial early floors share the same immutable frame schema. */
export type SpatialDungeonFloor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export interface SpatialDungeonReplay {
  readonly version: 1;
  readonly day: number;
  readonly heroId: string;
  readonly floor: SpatialDungeonFloor;
  readonly appearance: {
    readonly role: AdventurerState["role"];
    readonly equipment: AdventurerState["equipment"];
    /** Captured personality for this recording, not a live roster lookup. */
    readonly traits?:AdventurerState["traits"];
  };
  /** Historical knowledge before this day; older v8 recordings may omit it. */
  readonly openedWalls?:readonly PilotWallId[];
  readonly terrain?:readonly TerrainEdit[];
  readonly knownAtStart?: readonly number[];
  readonly resolvedAtStart?: readonly string[];
  /** Companions who ACTUALLY shared this historical expedition day. */
  readonly partyMemberIds?: readonly string[];
  /** Each participant's authentic appearance at expedition commitment.
   * Optional in old v1 tapes; never reconstructed from today's mutable roster. */
  readonly partyAppearances?: readonly {
    readonly id:string;
    readonly role:AdventurerState["role"];
    readonly equipment:AdventurerState["equipment"];
  }[];
  readonly steps: readonly SpatialDungeonReplayStep[];
  readonly encounters: readonly SpatialDungeonReplayEncounter[];
  readonly outcome: SpatialDungeonOutcome;
}
export const emptySpatialDungeonWorld = (): SpatialDungeonWorld => ({
  resolvedFeatureIds: [], heroes: [],
});
export function getSpatialDungeonProgress(
  world: SpatialDungeonWorld, heroId: string, layout: DungeonLayout,
): SpatialDungeonHeroProgress {
  return world.heroes.find(h => h.heroId === heroId) ?? {
    heroId, ...layout.entrance,
    visited: [layout.entrance.z * layout.width + layout.entrance.x],
  };
}
const tileIndex = (layout: DungeonLayout, p: DungeonPoint) =>
  p.z * layout.width + p.x;
const byPoint = (a: DungeonPoint,b: DungeonPoint) => a.z-b.z||a.x-b.x;

/** Sight is knowledge; visited remains the exact physical travel history.
 * A co-located group can pool observations without writing them into saves. */
function observedDungeonCells(layout:DungeonLayout,
  progress:readonly SpatialDungeonHeroProgress[]):Set<number>{
  const observed=new Set<number>();
  for(const hero of progress){
    for(const id of hero.visited)observed.add(id);
    for(const id of dungeonExploredSight(layout,hero.visited))observed.add(id);
  }
  if(progress.length)for(const id of dungeonCurrentSight(layout,progress[0]))observed.add(id);
  return observed;
}

/** Find the nearest connected observed vantage point bordering unknown
 * space. The unknown neighbour may be a wall: we do not peek at its type.
 * Previously seen room interiors are transit, not mandatory destinations.
 * Every returned step crosses one actual known edge. */
function chooseSightFrontier(layout:DungeonLayout,current:DungeonPoint,
  observed:ReadonlySet<number>,avoided:ReadonlySet<number>):DungeonPoint|null{
  const start=tileIndex(layout,current);
  const frontier=(p:DungeonPoint)=>[[0,-1],[-1,0],[1,0],[0,1]].some(([dx,dz])=>{
    const x=p.x+dx,z=p.z+dz,id=z*layout.width+x;
    return x>=0&&z>=0&&x<layout.width&&z<layout.height&&
      !observed.has(id)&&!avoided.has(id);
  });
  return routeStep(layout,start,observed,avoided,frontier);
}

/** Stable least-cost search on known cells. Entering a tile has the same
 * price from every direction, so the first expanded parent is optimal.
 * With no environmental cost the buckets preserve the original breadth-first tie order. */
function routeStep(layout:DungeonLayout,start:number,known:ReadonlySet<number>,
  avoided:ReadonlySet<number>,goal:(p:DungeonPoint)=>boolean):DungeonPoint|null{
  const buckets:number[][]=[[start]],parents=new Map<number,number>([[start,start]]);
  for(let cost=0;cost<buckets.length;cost++)for(const idx of buckets[cost]??[]){
    const here={x:idx%layout.width,z:Math.floor(idx/layout.width)};
    if(idx!==start&&goal(here)){
      let toward=idx;
      while(parents.get(toward)!==start)toward=parents.get(toward)!;
      return {x:toward%layout.width,z:Math.floor(toward/layout.width)};
    }
    for(const next of dungeonNeighbors(layout,here).sort(byPoint)){
      const id=tileIndex(layout,next);
      if(!known.has(id)||parents.has(id)||avoided.has(id))continue;
      parents.set(id,idx);
      const price=galleryDark(layout,id)?3:layout.flood?.depth[id]===1?2:1;
      (buckets[cost+price]??=[]).push(id);
    }
  }
  return null;
}

export function chooseSpatialDungeonStep(
  layout:DungeonLayout,progress:SpatialDungeonHeroProgress,
  avoided:ReadonlySet<number>=new Set(),
):DungeonPoint|null{
  return chooseSightFrontier(layout,progress,observedDungeonCells(layout,[progress]),avoided);
}

/**
 * Once a floor is completely mapped, re-visit actually renewed unresolved
 * feature sites. The same BFS/path rules apply: never walk through unknown
 * stone or teleport to a newly spawned reward.
 */
export function chooseRenewedSiteStep(
  layout: DungeonLayout, current: DungeonPoint,
  visited: ReadonlySet<number>, resolved: ReadonlySet<string>,
): DungeonPoint | null {
  const targets=new Set(layout.features.filter(feature=>!resolved.has(feature.id)&&
    visited.has(tileIndex(layout,feature))).map(feature=>tileIndex(layout,feature)));
  const start=tileIndex(layout,current);
  const queue=[start],parents=new Map<number,number>([[start,start]]);
  for(let i=0;i<queue.length;i++){
    const id=queue[i];
    if(id!==start&&targets.has(id)){
      let toward=id;
      while(parents.get(toward)!==start)toward=parents.get(toward)!;
      return {x:toward%layout.width,z:Math.floor(toward/layout.width)};
    }
    const here={x:id%layout.width,z:Math.floor(id/layout.width)};
    for(const next of dungeonNeighbors(layout,here).sort(byPoint)){
      const key=tileIndex(layout,next);
      if(!visited.has(key)||parents.has(key))continue;
      parents.set(key,id);queue.push(key);
    }
  }
  return null;
}

/** Prepare the original fight geometry/stats without advancing its clock. */
export function prepareSpatialDungeonCombat(
  party: readonly AdventurerState[], monster: DungeonFeature,
  campaignSeed: number, layout: DungeonLayout, approach: DungeonPoint,
  cycle=0,livePacks=false,pacing:GhoulPacingProfile="current",
  packHp?:readonly number[],packXp?:readonly number[],
):{readonly options:GroupCombatOptions;readonly elite:boolean} {
  // Pack identity, tier and seeded strength remain tied to the original
  // renewable SITE, not to the corridor where the encounter was intercepted.
  const source=layout.features.find(feature=>
    feature.kind==="monster"&&feature.id===monster.id)??monster;
  const elite=isEliteGhoulSite(layout,source,cycle);
  const partyToughness=livePacks?1:1+Math.max(0,party.length-1)*0.65;

  // Use distinct physically walkable grid cells inside this same 7x7 arena.
  // In a narrow corridor spawning three bodies at the same point would be
  // technically accepted by the constructor but visually and physically wrong.
  // A Ghoul can advance onto a stationary hero. The contact checkpoint is
  // genuinely at the shared tile, but arena fighters must not be spawned
  // interpenetrating at its center. Place their initial arena formation
  // on an adjacent, truly walkable tile; the recorded map stays unchanged.
  const start=approach.x===monster.x&&approach.z===monster.z
    ?dungeonNeighbors(layout,monster)[0]??approach:approach;
  const available:DungeonPoint[]=[start];
  const candidates:DungeonPoint[]=[];
  for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
    const p={x:monster.x+dx,z:monster.z+dz};
    if(!dungeonWalkable(layout,p)||
      (p.x===monster.x&&p.z===monster.z)||
      (p.x===start.x&&p.z===start.z))continue;
    candidates.push(p);
  }
  candidates.sort((a,b)=>
    (Math.abs(a.x-start.x)+Math.abs(a.z-start.z))-
    (Math.abs(b.x-start.x)+Math.abs(b.z-start.z))||
    a.z-b.z||a.x-b.x);
  available.push(...candidates);
  if(available.length<party.length)
    throw new RangeError("Insufficient physical entry positions for this party");
  // A pack may not steal another authored monster/chest/trap site's tile.
  // The lead feature stays the sole renewable source for this encounter.
  const freePackSpawns=available.slice(party.length).filter(point=>
    !layout.features.some(feature=>feature.x===point.x&&feature.z===point.z));
  // Old atomic day/replay resolver stays single-Ghoul, unchanged.
  // Real multi-Ghoul teams are enabled ONLY for actual deferred LIVE fights.
  const packCount=livePacks&&!elite?ghoulPackCount(campaignSeed,layout.floor,
    source.x,source.z,cycle,party.length,freePackSpawns.length):1;
  // Maintain recorded party order, but place the actual tank towards the
  // enemies and the ranged healer behind the melee line where geometry
  // permits. Do not create positions or modify combat movement.
  const slots=available.slice(0,party.length);
  const rank={tank:0,DPS:1,healer:2};
  const formation=new Map<string,DungeonPoint>();
  if(livePacks){
    slots.sort((a,b)=>Math.abs(a.x-monster.x)+Math.abs(a.z-monster.z)-
      Math.abs(b.x-monster.x)-Math.abs(b.z-monster.z)||a.z-b.z||a.x-b.x);
    [...party].sort((a,b)=>rank[a.role]-rank[b.role]||a.id.localeCompare(b.id))
      .forEach((hero,i)=>formation.set(hero.id,slots[i]));
  }
  const specs:CombatantSpec[]=party.map((hero,index)=>{
    const spawn=formation.get(hero.id)??available[index];
    const attributes=heroCombatAttributes(hero);
    return {
      id:hero.id,team:"heroes",role:hero.role,
      style:attributes.style,
      x:(spawn.x-monster.x)*2.5,z:(spawn.z-monster.z)*2.5,
      hp:hero.health,maxHp:attributes.maxHp,
      damage:attributes.damage,armor:attributes.armor,
      equipment:attributes.equipment,agility:attributes.agility,
      speed:attributes.speed,reach:attributes.reach,
      healCharges:attributes.healCharges,
      ...(attributes.magicHeals!==undefined?{magicHeals:attributes.magicHeals}:{}),
    };
  });
  // One *real* source feature can spawn a bounded physical Ghoul pack.
  // Every extra monster gets its own stable ID, actual collision position,
  // HP, AI decisions and saved 60Hz frames. Never duplicate the primary
  // feature or create more world sites/reward settlements for companions.
  const profiles=Array.from({length:livePacks&&packHp?packHp.length:packCount},(_,i)=>
    ghoulSiteCombatProfile(layout,source,cycle,partyToughness,pacing,campaignSeed,livePacks?packXp?.[i]??0:0));
  const health=livePacks&&packHp?packHp:profiles.map(p=>p.hp);
  if(health.length<1||health.length>MAX_GHOUL_PACK||!health.some(hp=>hp>0)||
    health.some((hp,i)=>!Number.isFinite(hp)||hp<0||hp>profiles[i].maxHp))
    throw new RangeError("Invalid persisted Ghoul pack health");
  // The Crypt is an open arena. If a surviving pack re-enters at a tighter
  // contact tile, use remaining distinct arena slots rather than delete foes.
  const spare=[...freePackSpawns];
  if(packHp)for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
    const p={x:monster.x+dx,z:monster.z+dz};
    if((dx||dz)&&!slots.some(s=>s.x===p.x&&s.z===p.z)&&
      !spare.some(s=>s.x===p.x&&s.z===p.z))spare.push(p);
  }
  let placed=0;
  for(let index=0;index<health.length;index++){
    if(health[index]===0)continue;
    const spawn=placed===0?monster:spare[placed-1]!;
    placed++;
    specs.push({
      ...profiles[index],hp:health[index],id:ghoulPackActorId(monster.id,index),
      x:(spawn.x-monster.x)*2.5,z:(spawn.z-monster.z)*2.5,
    });
  }
  // Encounters use the open Crypt stage, not the dungeon's navigation grid.
  // The grid still controls approach, encounter identity, pack and spawn
  // selection; invisible tile walls must never block arena combat.
  return {elite,options:{
    actors:specs,obstacles:[],
    bounds:{minX:-8.75,maxX:8.75,minZ:-8.75,maxZ:8.75},
  }};
}

/** Legacy bounded encounter uses exactly the same prepared group fighters. */
function fightAgainst(
  party: readonly AdventurerState[], monster: DungeonFeature,
  campaignSeed: number, layout: DungeonLayout, approach: DungeonPoint, cycle = 0,
): {
  survivors: readonly {id:string;hp:number;healsUsed:number}[];
  outcome:"heroes"|"monsters"|"retreat"|"draw";combat:GroupCombatReplay;elite:boolean;
} {
  const prepared=prepareSpatialDungeonCombat(party,monster,campaignSeed,layout,approach,cycle);
  const encounter=resolveGroupCombat(prepared.options);
  return {
    survivors:party.map(hero=>{
      const actor=encounter.state.actors.find(a=>a.id===hero.id)!;
      return {
        id:hero.id,hp:Math.max(0,Math.round(actor.hp)),
        healsUsed:Math.min(2,hero.inventory.healing)-actor.healCharges,
      };
    }),
    outcome:encounter.state.outcome==="fighting"?"draw":encounter.state.outcome,
    combat:encounter.replay,elite:prepared.elite,
  };
}

/** Co-located companions pursue the closest frontier of their shared
 * observed map. They need not revisit a room known to another member.
 * Individual walked paths remain unchanged; ordering cannot alter a route. */
export function choosePartyDungeonStep(
  layout:DungeonLayout,
  progress:readonly SpatialDungeonHeroProgress[],
):DungeonPoint|null{
  if(!progress.length)return null;
  if(progress.some(hero=>hero.x!==progress[0].x||hero.z!==progress[0].z))
    throw new RangeError("A party cannot vote on paths from separate tiles");
  return chooseSightFrontier(layout,progress[0],observedDungeonCells(layout,progress),new Set());
}

export interface SpatialDungeonTick {
  readonly adventurer: AdventurerState;
  readonly world: SpatialDungeonWorld;
  readonly replay: SpatialDungeonReplay;
  readonly gainedGold: number;
  readonly gainedLoot: number;
  readonly defeatedMonsters: number;
}
/** One committed world and one replay viewpoint per real participant. */
export interface TrapWarning {readonly heroId:string;readonly cell:number;readonly detour:boolean}
export interface SpatialDungeonPartyTick {
  readonly trapWarning?:TrapWarning;
  readonly ticks: readonly SpatialDungeonTick[];
  readonly world: SpatialDungeonWorld;
  /** A reserved, not-yet-resolved monster: combat advances via the world clock. */
  readonly pendingCombat?:PreparedSpatialEncounter;
}
export interface PreparedSpatialEncounter {
  readonly featureId:string;
  readonly floor:SpatialDungeonFloor;
  readonly x:number; readonly z:number;
  readonly siteCycle:number;
  readonly elite:boolean;
  readonly options:GroupCombatOptions;
}

/** A bounded advancement window for the ONE spatial/dungeon combat authority.
 * maxSteps=1 is the resume/schedule primitive, maxSteps=36 preserves old
 * history fixtures until the live day-cutover explicitly retires batching.
 * Never recompute an earlier tile or reroll an already-resolved site.
 */
/** Deterministic shortest homeward route across tiles this hero actually
 * knows. No hidden-map shortcut and no new movement/loot/combat engine.
 * The last tile is the dungeon entrance, which connects to Galvik's portal.
 */
export function chooseKnownRouteStep(
  layout:DungeonLayout,progress:SpatialDungeonHeroProgress,target:DungeonPoint,
  avoided:ReadonlySet<number>=new Set(),
):DungeonPoint|null {
  const start=tileIndex(layout,progress);
  const goal=tileIndex(layout,target);
  if(start===goal)return null;
  const known=new Set(progress.visited);
  if(!known.has(start)||!known.has(goal))return null;
  return routeStep(layout,start,known,avoided,p=>tileIndex(layout,p)===goal);
}

export interface DungeonTransitionRoute {
  readonly kind:"at-stair"|"walked-route"|"observed-route"|"frontier"|"blocked";
  readonly step:DungeonPoint|null;
}

/** One co-located group can exchange route knowledge for this step. Neither
 * the union nor sight-derived cells are written into personal visited history.
 * A stair can be recognized from real line of sight on a previously walked
 * tile; hidden stair coordinates NEVER bias the frontier search. */
export function chooseDungeonTransitionRoute(
  layout:DungeonLayout,progress:readonly SpatialDungeonHeroProgress[],
  target:DungeonPoint,avoided:ReadonlySet<number>=new Set(),
):DungeonTransitionRoute {
  if(!progress.length)return {kind:"blocked",step:null};
  const current=progress[0];
  if(progress.some(p=>p.x!==current.x||p.z!==current.z))
    throw new RangeError("Transition route requires co-located explorers");
  if(current.x===target.x&&current.z===target.z)return {kind:"at-stair",step:null};
  const known=new Set(progress.flatMap(p=>p.visited));
  const shared={...current,visited:[...known]};
  const walked=chooseKnownRouteStep(layout,shared,target,avoided);
  if(walked)return {kind:"walked-route",step:walked};

  const observed=observedDungeonCells(layout,progress);
  // A stair must be personally observed before it can guide a route.
  const route=chooseKnownRouteStep(layout,{...current,visited:[...observed]},target,avoided);
  if(route)return {kind:"observed-route",step:route};
  const frontier=chooseSightFrontier(layout,current,observed,avoided);
  return frontier?{kind:"frontier",step:frontier}:{kind:"blocked",step:null};
}

/** After real sight exhaustion, voluntarily revisit familiar room
 * landmarks to look for renewed resources and roaming contacts. Only
 * personally observed, reachable room centres qualify. The selected
 * landmark says nothing about whether an unseen pack/chest exists.
 * A quiet single-room area may legitimately have no further survey goal. */
export function chooseKnownSurveyTarget(layout:DungeonLayout,
  progress:SpatialDungeonHeroProgress):DungeonPoint|null{
  const observed=observedDungeonCells(layout,[progress]);
  const known={...progress,visited:[...observed]};
  const rooms=layout.rooms.filter(room=>observed.has(tileIndex(layout,room))&&
    layout.tiles[tileIndex(layout,room)]!=="wall").sort(byPoint);
  if(rooms.length<2)return null;
  const current=rooms.findIndex(room=>room.x===progress.x&&room.z===progress.z);
  const candidates=current>=0?
    [...rooms.slice(current+1),...rooms.slice(0,current)]:
    [...rooms].sort((a,b)=>
      (Math.abs(a.x-progress.x)+Math.abs(a.z-progress.z))-
      (Math.abs(b.x-progress.x)+Math.abs(b.z-progress.z))||byPoint(a,b));
  for(const room of candidates)if(chooseKnownRouteStep(layout,known,room))
    return {x:room.x,z:room.z};
  return null;
}

/** Directly adjacent resource sites are known even if still unvisited.
 * Other resource routes must remain on the hero's own explored tiles. */
export function chooseKnownResourceStep(
  layout:DungeonLayout,progress:SpatialDungeonHeroProgress,target:DungeonPoint,
):DungeonPoint|null {
  if(progress.x===target.x&&progress.z===target.z)return null;
  const directly=dungeonNeighbors(layout,progress).find(p=>
    p.x===target.x&&p.z===target.z);
  const known=[...new Set([...progress.visited,...dungeonExploredSight(layout,progress.visited),
    ...dungeonCurrentSight(layout,progress)])];
  return directly??chooseKnownRouteStep(layout,{...progress,visited:known},target);
}

/** A visitor descending from the floor below arrives at a real DOWN stair,
 * not necessarily at this floor's upper portal. First follow the saved
 * explored route home. If the portal is not yet personally connected, map
 * ONE adjacent frontier tile through ordinary exploration until it is.
 * Never teleport to the entrance or reveal an unseen map route.
 */
export function chooseKnownReturnStep(
  layout:DungeonLayout,progress:SpatialDungeonHeroProgress,
):DungeonPoint|null {
  const start=tileIndex(layout,progress);
  const goal=tileIndex(layout,layout.entrance);
  if(start===goal)return null;
  const known=chooseKnownRouteStep(layout,progress,layout.entrance);
  if(known)return known;
  const observed=observedDungeonCells(layout,[progress]);
  const observedReturn=chooseKnownRouteStep(layout,{...progress,visited:[...observed]},layout.entrance);
  if(observedReturn)return observedReturn;
  const exploration=chooseSightFrontier(layout,progress,observed,new Set());
  if(exploration)return exploration;
  throw new RangeError("No physical connected route to dungeon entrance");
}

export interface SpatialDungeonAdvanceOptions {
  readonly lowered?:boolean;
  readonly luminous?:boolean;
  readonly maxSteps?: number;
  /** Real LIVE commit time; isolated atomic fixtures omit it. */
  readonly worldTick?:number;
  readonly maxEncounters?: number;
  /** The existing map motor backtracks ONLY across the hero's known cells. */
  readonly returnToEntrance?:boolean;
  /** A known real staircase tile, not a free remote floor transition. */
  readonly routeToKnownTarget?:DungeonPoint;
  /** Targeted known resource tile, selected by one individual real LIVE goal. */
  readonly routeToResource?:DungeonPoint;
  /** Optional previously observed survey landmark, subordinate to fresh frontiers. */
  readonly surveyTarget?:DungeonPoint;
  /** Exactly one physically adjacent tactical choice from the same LIVE AI.
   * It never provides a long, undiscovered or teleporting route. */
  readonly tacticalStep?:DungeonPoint;
  /** A voluntary rendezvous wait consumes this map tick, never a teleport. */
  readonly waitForCompanion?:boolean;
  /** A retreat on the live timeline must return via the portal, not teleport. */
  readonly deferReturn?:boolean;
  /** Live mode reserves the site, but does not prematurely calculate its result. */
  readonly deferCombat?:boolean;
  readonly blockedCombatSites?:ReadonlySet<string>;
}

/** One pure ordinary-floor step policy for the walker and the read-only
 * forecast. Only the scheduler commits its result. */
export function chooseDungeonTravelStep(
  layout:DungeonLayout,progress:readonly SpatialDungeonHeroProgress[],
  resolved:ReadonlySet<string>,options:SpatialDungeonAdvanceOptions={},
  report?:(warning:TrapWarning)=>void,
):DungeonPoint|null {
  const ordinary=ordinaryTravelStep(layout,progress,resolved,options);
  // A tactical escape/contact outranks caution. Never use hidden hazard state.
  if(!ordinary||options.tacticalStep||!progress.some(h=>h.knownTraps?.length))return ordinary;
  const here=progress[0];
  const party=progress.filter(h=>h.x===here.x&&h.z===here.z);
  const known=new Set(party.flatMap(h=>h.knownTraps??[]));
  const observed=observedDungeonCells(layout,party);
  const target=options.returnToEntrance?layout.entrance:options.routeToKnownTarget??options.routeToResource;
  const via=(to:DungeonPoint)=>chooseKnownRouteStep(layout,{...here,visited:[...observed]},to,known);
  // Keep the entire alternative connected to the same goal, even after
  // stepping away from the plate. Avoiding only the next tile causes loops.
  let safer:DungeonPoint|null;
  if(target&&observed.has(tileIndex(layout,target)))safer=via(target);
  else safer=chooseSightFrontier(layout,here,observed,known)??
    (options.surveyTarget?via(options.surveyTarget):null);
  const cell=tileIndex(layout,ordinary);
  const witness=party.find(h=>h.knownTraps?.includes(cell));
  if(witness&&party.length>1)report?.({heroId:witness.heroId,cell,detour:!!safer});
  // A single-exit corridor stays usable even when the remembered site resets.
  return safer??ordinary;
}

function ordinaryTravelStep(
  layout:DungeonLayout,progress:readonly SpatialDungeonHeroProgress[],
  resolved:ReadonlySet<string>,options:Pick<SpatialDungeonAdvanceOptions,
    "returnToEntrance"|"routeToKnownTarget"|"routeToResource"|"tacticalStep"|"waitForCompanion"|"deferCombat"|"surveyTarget">={},
):DungeonPoint|null{
  if(!progress.length)return null;
  const current=progress[0];
  if(options.tacticalStep){
    if(!dungeonNeighbors(layout,current).some(p=>p.x===options.tacticalStep!.x&&p.z===options.tacticalStep!.z))
      throw new RangeError("Hero tactical AI tried to cross a nonadjacent dungeon tile");
    // Structural callers may pass a feature; only coordinates belong in the saved position.
    return {x:options.tacticalStep.x,z:options.tacticalStep.z};
  }
  if(options.waitForCompanion)return null;
  if(options.returnToEntrance)return chooseKnownReturnStep(layout,current);
  if(options.routeToKnownTarget)
    return chooseDungeonTransitionRoute(layout,progress,options.routeToKnownTarget).step;
  const resource=options.routeToResource?chooseKnownResourceStep(layout,current,options.routeToResource):null;
  const observed=observedDungeonCells(layout,progress);
  const survey=options.surveyTarget?chooseKnownRouteStep(layout,
    {...current,visited:[...observed]},options.surveyTarget):null;
  const next=resource??chooseSightFrontier(layout,current,observed,new Set())??survey??
    // Only the isolated static-site walker can use authored monster
    // coordinates. LIVE uses its real visible-pack and chest goals;
    // a cleared sight frontier must not start a tour of empty old spawns.
    (options.deferCombat?null:chooseRenewedSiteStep(layout,current,observed,resolved));
  if(next)return next;
  // Complete a reached LIVE survey at the landmark. Stepping off first
  // would keep the old plan and route the explorer straight back. If no
  // replacement exists the scheduler drops it and evacuation runs next tick.
  if(options.deferCombat&&options.surveyTarget?.x===current.x&&
    options.surveyTarget.z===current.z)return null;
  // Do not camp on an exhausted renewal point. One known, non-feature
  // neighbour is enough to clear the physical spawn. A quiet floor does
  // not otherwise fabricate wandering, income or newly discovered tiles.
  if(layout.features.some(f=>f.x===current.x&&f.z===current.z&&resolved.has(f.id)))
    return dungeonNeighbors(layout,current).sort(byPoint).find(n=>
      observed.has(tileIndex(layout,n))&&!layout.features.some(f=>f.x===n.x&&f.z===n.z))??null;
  return null;
}

/**
 * Shared spatial navigation and combat authority for solo and co-located
 * parties. Each member walks the same actual edges; all inventory, HP and
 * character XP settlement remains individual. One monster site can only
 * yield one generation of loot/gold, no matter how many heroes fight it.
 */
export function simulateSpatialDungeonPartyDay(
  party: readonly AdventurerState[], world: SpatialDungeonWorld,
  campaignSeed: number, day: number,
  occupiedHeroIds?: ReadonlySet<string>,
  options:SpatialDungeonAdvanceOptions={},
): SpatialDungeonPartyTick {
  const maxSteps=options.maxSteps??SPATIAL_DUNGEON_STEP_BUDGET;
  const maxEncounters=options.maxEncounters??SPATIAL_DUNGEON_MAX_ENCOUNTERS;
  if(!Number.isSafeInteger(maxSteps)||maxSteps<1||
     maxSteps>SPATIAL_DUNGEON_STEP_BUDGET)
    throw new RangeError("Spatial dungeon steps must be a positive bounded integer.");
  if(!Number.isSafeInteger(maxEncounters)||maxEncounters<1||
     maxEncounters>SPATIAL_DUNGEON_MAX_ENCOUNTERS)
    throw new RangeError("Spatial dungeon encounters must be bounded.");
  if(party.length<1||party.length>3)
    throw new RangeError("Spatial expeditions support 1–3 co-located heroes");
  const floor=party[0].floor;
  const ids=new Set(party.map(hero=>hero.id));
  if(ids.size!==party.length ||
    (typeof floor!=="number"||!(floor>=1&&floor<=9)) ||
    party.some(hero=>hero.floor!==floor||hero.health<=0||
      hero.status!=="exploring"))
    throw new RangeError("Party members must be distinct living explorers on one floor");
  const layout=generateExpeditionLayout(campaignSeed,floor,world.openedWalls,options.lowered,options.luminous,world.terrain);
  const progress=party.map(hero=>getSpatialDungeonProgress(world,hero.id,layout));
  const entry=progress[0];
  if(party.some((_,index)=>progress[index].x!==entry.x||
    progress[index].z!==entry.z) ||
    !dungeonWalkable(layout,entry))
    throw new RangeError("Party members must start on the same walkable dungeon tile");

  // Only truly active bodies block site refresh; historical hero knowledge
  // from other floors is retained but does not represent an occupant.
  const occupied=occupiedHeroIds===undefined?world:
    {...world,heroes:world.heroes.filter(p=>occupiedHeroIds.has(p.heroId))};
  const refreshed=refreshDungeonSites(occupied,layout,day,options.worldTick);
  const resolved=new Set(refreshed.resolvedFeatureIds);
  let siteCycles=refreshed.siteCycles;
  const members=party.map((hero,index)=>({
    hero,progress:progress[index],
    visited:new Set(progress[index].visited),
    visitedOrder:[...progress[index].visited],
    traps:new Set(progress[index].knownTraps),
    hp:hero.health,healing:hero.inventory.healing,
    xp:0,gold:0,loot:0,kills:0,
    steps:[{x:entry.x,z:entry.z,t:0,action:"enter" as SpatialDungeonAction,
      hp:hero.health}] as SpatialDungeonReplayStep[],
  }));
  const encounters:SpatialDungeonReplayEncounter[]=[];
  let current:DungeonPoint={x:entry.x,z:entry.z};
  let outcome:SpatialDungeonOutcome="exploring";
  let encountersResolved=0;
  let pendingCombat:PreparedSpatialEncounter|undefined;

  const step=(t:number,action:SpatialDungeonAction,featureId?:string):void=>{
    for(const m of members)m.steps.push({
      ...current,t,action,hp:m.hp,...(featureId?{featureId}:{}),
    });
  };
  const distributeFound=(items:readonly ItemId[],siteId:string,cycle:number):void=>{
    const living=members.filter(m=>m.hp>0);
    const updated=distributeDungeonFinds(living.map(m=>({...m.hero,health:m.hp,
      inventory:{...m.hero.inventory,healing:m.healing}})),items,siteId,cycle);
    for(const awarded of updated){
      const member=members.find(m=>m.hero.id===awarded.id);
      if(member){member.hero=awarded;member.healing=awarded.inventory.healing;}
    }
  };
  const shareGold=(amount:number):void=>{
    const eligible=members.filter(m=>m.hp>0).sort((a,b)=>
      a.hero.id.localeCompare(b.hero.id));
    if(!eligible.length)return;
    const each=Math.floor(amount/eligible.length),extra=amount%eligible.length;
    eligible.forEach((m,index)=>{m.gold+=each+(index<extra?1:0);});
  };

  let trapWarning:TrapWarning|undefined;
  const learned=(m:typeof members[number])=>m.traps.size?{knownTraps:[...m.traps]}:{};
  for(let t=1;t<=maxSteps;t++){
    const sharedProgress=members.map(member=>({
      heroId:member.hero.id,...current,visited:member.visitedOrder,...learned(member),
    }));
    const tactical=options.tacticalStep&&t===1?options.tacticalStep:undefined;
    if(options.waitForCompanion&&!tactical)break;
    const next=chooseDungeonTravelStep(layout,sharedProgress,resolved,
      {...options,tacticalStep:tactical},warning=>{trapWarning=warning;});
    if(!next){
      outcome="completed";
      step(t,"complete");
      break;
    }
    if(!dungeonNeighbors(layout,current).some(p=>p.x===next.x&&p.z===next.z))
      throw new Error("Party navigation tried to cross a dungeon wall");
    const previous=current;
    current=next;
    const idx=tileIndex(layout,current);
    for(const m of members)if(!m.visited.has(idx)){
      // Sight memory is cached by immutable path identity, including in
      // bounded multi-step fixtures. Do not mutate a previously read path.
      m.visited.add(idx);m.visitedOrder=[...m.visitedOrder,idx];
    }
    step(t,"walk");
    const dynamicMonster=world.monsters?.find(m=>
      m.x===current.x&&m.z===current.z&&!resolved.has(m.id));
    const originalMonster=dynamicMonster&&layout.features.find(f=>
      f.id===dynamicMonster.id&&f.kind==="monster");
    const feature=originalMonster?{...originalMonster,...current}:
      layout.features.find(f=>f.x===current.x&&f.z===current.z&&
        (f.kind!=="monster"||world.monsters===undefined));
    if(!feature||resolved.has(feature.id))continue;
    if(feature.kind==="treasure"){
      if(feature.subtype==="unique-relic"){
        resolved.add(feature.id);
        siteCycles=resolveDungeonSite(siteCycles,feature.id,day,options.worldTick);
        // One living collector, even when a whole party arrives together.
        // Consume the source BEFORE the fatal effect, so nobody can pick it up again.
        const victim=members.filter(m=>m.hp>0).sort((a,b)=>a.hero.id.localeCompare(b.hero.id))[0];
        if(!victim)throw new Error("A relic requires a living collector");
        victim.steps.push({...current,t:t+.1,action:"treasure",featureId:feature.id,hp:victim.hp});
        const definition=relicAtSite(floor,feature.id);
        if(!definition)throw new Error("Unregistered unique relic site");
        if(definition.onPickup!=="fatal-lightning")continue;
        victim.hp=0;
        victim.steps.push({...current,t:t+.2,action:"death",featureId:feature.id,hp:0});
        for(const m of members)if(m!==victim)m.steps.push({...current,t:t+.2,action:"retreat",hp:m.hp});
        outcome="retreat";
        break;
      }
      const rng=new SeededRandom(dungeonGenerationSeed(
        (layout.seed^Math.imul(idx,1597334677))>>>0,
        dungeonSiteGeneration(siteCycles,feature.id)));
      const gain=7+rng.int(9);
      shareGold(gain);
      const living=members.filter(m=>m.hp>0).sort((a,b)=>
        a.hero.id.localeCompare(b.hero.id));
      // The transient number of resolved chests remains a replay diagnostic,
      // never an imaginary inventory item. Keep stable per-party attribution.
      if(living.length)living[(idx+dungeonSiteGeneration(siteCycles,feature.id))%
        living.length].loot+=1;
      const cycle=dungeonSiteGeneration(siteCycles,feature.id);
      distributeFound(rollDungeonTreasureLoot(campaignSeed,layout,feature,cycle).itemIds,feature.id,cycle);
      for(const m of members)if(m.hp>0)m.xp+=8;
      resolved.add(feature.id);
      siteCycles=resolveDungeonSite(siteCycles,feature.id,day,options.worldTick);
      step(t+0.1,"treasure",feature.id);
    }else if(feature.kind==="trap"){
      const rng=new SeededRandom(dungeonGenerationSeed(
        (layout.seed^Math.imul(idx,3266489917))>>>0,
        dungeonSiteGeneration(siteCycles,feature.id)));
      const raw=5+rng.int(7);
      // Everybody physically walking across this tile suffers the same
      // trap activation, reduced by their OWN purchased Leather Vest.
      for(const m of members)m.hp=Math.max(0,m.hp-Math.max(1,raw-
        equipmentEffects(m.hero.role,m.hero.equipment).trapProtection));
      resolved.add(feature.id);
      siteCycles=resolveDungeonSite(siteCycles,feature.id,day,options.worldTick);
      for(const m of members)if(m.hp>0)m.traps.add(idx);
      step(t+0.1,"trap",feature.id);
      if(members.some(m=>m.hp===0)){
        outcome="retreat";
        for(const m of members)m.steps.push({...current,t:t+0.2,
          action:m.hp===0?"death":"retreat",hp:m.hp});
        break;
      }
    }else{
      // A site already claimed by another live fight is NOT free loot and
      // does not spawn another combat while its first fight remains active.
      if(options.blockedCombatSites?.has(feature.id))continue;
      const active=members.filter(m=>m.hp>0).map(m=>({
        ...m.hero,health:m.hp,
        inventory:{...m.hero.inventory,healing:m.healing},
      }));
      const cycle=dungeonSiteGeneration(siteCycles,feature.id);
      if(options.deferCombat){
        const prepared=prepareSpatialDungeonCombat(active,feature,layout.seed,
          layout,previous,cycle,true,"current",dynamicMonster?.packHp,dynamicMonster?.packXp);
        pendingCombat={featureId:feature.id,floor:floor as SpatialDungeonFloor,
          x:current.x,z:current.z,siteCycle:cycle,...prepared};
        step(t+0.1,"combat",feature.id);
        break;
      }
      const fight=fightAgainst(active,feature,layout.seed,layout,previous,cycle);
      for(const survivor of fight.survivors){
        const m=members.find(candidate=>candidate.hero.id===survivor.id)!;
        m.hp=survivor.hp;
        m.healing=Math.max(0,m.healing-survivor.healsUsed);
      }
      encounters.push({featureId:feature.id,...current,
        siteCycle:dungeonSiteGeneration(siteCycles,feature.id),
        combat:fight.combat});
      encountersResolved++;
      step(t+0.1,"combat",feature.id);
      if(fight.outcome==="heroes"){
        resolved.add(feature.id);
        siteCycles=resolveDungeonSite(siteCycles,feature.id,day,options.worldTick);
        const alive=members.filter(m=>m.hp>0);
        const monsterKills=fight.combat.actors
          .filter(actor=>actor.team==="monsters").length;
        for(const m of alive)m.xp+=(fight.elite?28:12)*monsterKills;
        if(alive.length)alive[0].kills+=monsterKills;
        shareGold((fight.elite?6:2)*monsterKills);
        const cycle=dungeonSiteGeneration(siteCycles,feature.id);
        distributeFound(rollDungeonSiteLoot(campaignSeed,floor,
          feature.id,cycle,"monster",monsterKills).itemIds,feature.id,cycle);
        for(const m of members)m.steps.push({...current,t:t+0.2,
          action:m.hp===0?"death":"defeat-monster",featureId:feature.id,hp:m.hp});
        // A fallen companion ends this outing. Living friends don't
        // abandon the body and immediately charge into another battle.
        const casualty=members.some(m=>m.hp===0);
        const endangered=members.some(m=>m.hp>0 &&
          m.hp/heroProgression(m.hero).maxHealth<0.35 && m.healing===0);
        if(casualty||endangered){
          outcome="retreat";
          for(const m of members)if(m.hp>0)m.steps.push({...current,t:t+0.3,
            action:"retreat",hp:m.hp});
          break;
        }
        // Battle victory does not magically end the day's exploration.
        // Keep walking the real connected floor until the step or encounter
        // budget is spent, or the party decides to retreat for safety.
        if(encountersResolved>=maxEncounters)break;
        continue;
      }else{
        outcome="retreat";
        for(const m of members)m.steps.push({...current,t:t+0.2,
          action:m.hp===0?"death":"retreat",hp:m.hp});
        break;
      }
    }
  }

  const partyIds=new Set(party.map(h=>h.id));
  const survivors=world.heroes.filter(progress=>!partyIds.has(progress.heroId));
  const outcomes:Omit<SpatialDungeonTick,"world">[]=members.map(m=>{
    const dead=m.hp<=0;
    const personalOutcome:SpatialDungeonOutcome=dead?"death":outcome;
    const returning=!options.deferReturn&&floor===7 && !dead &&
      (personalOutcome==="retreat"||personalOutcome==="completed");
    const xp=m.hero.xp+m.xp;
    const adventurer:AdventurerState={
      ...settleHeroExperience(m.hero,xp,m.hp),
      gold:m.hero.gold+m.gold,
      floor:returning?"transit":floor,
      ...(returning?{lastDungeonFloor:7 as const}:{}),
      status:dead?"dead":returning?"traveling":"exploring",
      inventory:{...m.hero.inventory,healing:m.healing},
    };
    if(!dead&&!returning)survivors.push({
      heroId:m.hero.id,...current,visited:m.visitedOrder,...learned(m),
    });
    const replay:SpatialDungeonReplay={
      version:1,day,heroId:m.hero.id,floor:floor as SpatialDungeonFloor,
      // The replay starts BEFORE chest loot can equip the hero. Preserve
      // the original entering gear; live inventory still receives the drop.
      appearance:{role:party.find(hero=>hero.id===m.hero.id)!.role,
        equipment:{...party.find(hero=>hero.id===m.hero.id)!.equipment},
        traits:[...m.hero.traits]},
      ...(world.openedWalls?.length?{openedWalls:[...world.openedWalls]}:{}),
      ...(world.terrain?.length?{terrain:[...world.terrain]}:{}),
      knownAtStart:[...m.progress.visited],
      resolvedAtStart:[...refreshed.resolvedFeatureIds],
      ...(party.length>1?{
        partyMemberIds:party.map(hero=>hero.id),
        partyAppearances:party.map(hero=>({
          id:hero.id,role:hero.role,equipment:{...hero.equipment},
        })),
      }:{}),
      steps:m.steps,encounters,outcome:personalOutcome,
    };
    return {adventurer,replay,
      gainedGold:m.gold,gainedLoot:m.loot,defeatedMonsters:m.kills};
  });
  const updatedWorld:SpatialDungeonWorld={
    ...world,resolvedFeatureIds:[...resolved],heroes:survivors,siteCycles,
    ...(world.monsters?{monsters:world.monsters}:{}),
  };
  // Every viewpoint references the SAME settled world, not separate copies
  // that could independently claim the chest or revive the encounter.
  return {world:updatedWorld,...(trapWarning?{trapWarning}:{}),
    ticks:outcomes.map(tick=>({...tick,world:updatedWorld})),
    ...(pendingCombat?{pendingCombat}:{})};
}

/** The existing one-hero public API is now just the size-one party path. */
export function simulateSpatialDungeonDay(
  hero: AdventurerState, world: SpatialDungeonWorld, campaignSeed: number, day: number,
  occupiedHeroIds?: ReadonlySet<string>,
): SpatialDungeonTick {
  return simulateSpatialDungeonPartyDay([hero],world,campaignSeed,day,
    occupiedHeroIds).ticks[0];
}

/**
 * A true single connected dungeon step for an existing hero/party at its
 * current saved location. The FULL spatial path/combat/loot engine above
 * remains authoritative: this adapter only chooses the step budget.
 *
 * Production always defers combat to the shared world clock's 60 Hz
 * checkpoints. Atomic execution remains only for isolated test fixtures.
 */
export function advanceSpatialDungeonPartyStep(
  party:readonly AdventurerState[],world:SpatialDungeonWorld,
  campaignSeed:number,day:number,occupiedHeroIds?:ReadonlySet<string>,
  liveOptions:Pick<SpatialDungeonAdvanceOptions,"deferCombat"|"blockedCombatSites"|
    "returnToEntrance"|"deferReturn"|"routeToKnownTarget"|"routeToResource"|
    "tacticalStep"|"waitForCompanion"|"worldTick"|"surveyTarget"|"lowered"|"luminous">={},
):SpatialDungeonPartyTick {
  return simulateSpatialDungeonPartyDay(party,world,campaignSeed,day,
    occupiedHeroIds,{maxSteps:1,maxEncounters:1,...liveOptions});
}


/** Commit a finished LIVE battle to the SAME spatial world and hero resource
 * ledger. The site has been reserved, not resolved, since the arrival step.
 * Only a genuine hero victory retires a monster generation and pays rewards.
 * This function never invokes combat AI, RNG or a viewer.
 */
/** The open Crypt arena is a projection of one encounter tile. A cardinal
 * arena exit can only hand survivors off across the corresponding real
 * adjacent map edge. Do not silently skip an unresolved trap/chest or land
 * on another living pack. This is derived from committed state, not saved
 * extra AI or hidden routing knowledge. */
export function spatialRetreatDestination(
  layout:DungeonLayout,world:SpatialDungeonWorld,contact:DungeonPoint,exit:DungeonPoint,
):DungeonPoint|null {
  if(!Number.isFinite(exit.x)||!Number.isFinite(exit.z)||
    (exit.x===0)===(exit.z===0))return null;
  const point={x:contact.x+Math.sign(exit.x),z:contact.z+Math.sign(exit.z)};
  if(!dungeonNeighbors(layout,contact).some(p=>p.x===point.x&&p.z===point.z))return null;
  if(world.monsters?.some(m=>m.x===point.x&&m.z===point.z))return null;
  if(layout.features.some(f=>f.x===point.x&&f.z===point.z&&f.kind!=="monster"&&
    !world.resolvedFeatureIds.includes(f.id)))return null;
  return point;
}

export function settleSpatialDungeonCombat(
  party:readonly AdventurerState[],world:SpatialDungeonWorld,day:number,
  encounter:PreparedSpatialEncounter,combat:GroupCombatState,
  recording:GroupCombatReplay,arrivals:readonly SpatialDungeonReplay[],
  campaignSeed=0,
  retreatDestination?:DungeonPoint,worldTick?:number,
):SpatialDungeonPartyTick {
  if(party.length<1||party.length>3||party.length!==arrivals.length||
    combat.outcome==="fighting"||recording.outcome!==combat.outcome)
    throw new RangeError("LIVE battle is not ready for settlement.");
  const ids=new Set(party.map(hero=>hero.id));
  if(ids.size!==party.length||party.some((hero,i)=>
    hero.floor!==encounter.floor||hero.health<=0||
    arrivals[i].heroId!==hero.id||arrivals[i].floor!==encounter.floor))
    throw new RangeError("LIVE party changed while fighting.");
  const roster=new Map(combat.actors.map(actor=>[actor.id,actor]));
  const monsterSpecs=encounter.options.actors.filter(a=>a.team==="monsters");
  const priorPack=world.monsters?.find(m=>m.id===encounter.featureId);
  const initialHp=priorPack?.packHp??monsterSpecs.map(a=>a.hp);
  const expectedIds=initialHp.flatMap((hp,index)=>hp>0?[ghoulPackActorId(encounter.featureId,index)]:[]);
  if(monsterSpecs.length<1||monsterSpecs.length>MAX_GHOUL_PACK||
    monsterSpecs.length!==expectedIds.length||
    monsterSpecs.some((actor,index)=>actor.id!==expectedIds[index]||!roster.has(actor.id))||
    roster.size!==encounter.options.actors.length||
    party.some(hero=>!roster.has(hero.id)))
    throw new RangeError("LIVE combat has invalid fighters.");
  if(retreatDestination&&(combat.outcome!=="retreat"||
    !combat.retreat||!(()=>{
      const valid=spatialRetreatDestination(generateExpeditionLayout(campaignSeed,encounter.floor,world.openedWalls,false,false,world.terrain),
        world,encounter,combat.retreat);
      return valid?.x===retreatDestination.x&&valid.z===retreatDestination.z;
    })()))throw new RangeError("LIVE retreat handoff must cross the actual open exit edge.");
  const winner=combat.outcome==="heroes";
  const settled=world.siteCycles?.find(site=>site.id===encounter.featureId);
  if(world.resolvedFeatureIds.includes(encounter.featureId)||
    (settled&&settled.cycle!==encounter.siteCycle))
    throw new RangeError("LIVE monster generation was already settled.");
  const shares=new Map<string,number>();
  const alive=party.map(hero=>({hero,actor:roster.get(hero.id)!}))
    .filter(pair=>pair.actor.hp>0).sort((a,b)=>
      a.hero.id.localeCompare(b.hero.id));
  const remainingHp=initialHp.map((hp,index)=>hp===0?0:roster.get(ghoulPackActorId(encounter.featureId,index))!.hp);
  const cleared=remainingHp.every(hp=>hp<=0);
  const deadHeroes=new Set(party.filter(h=>(roster.get(h.id)?.hp??1)<=0).map(h=>h.id));
  const earned=monsterXpAwards(combat.events,deadHeroes,new Set(monsterSpecs.map(a=>a.id)));
  const priorXp=initialHp.map((_,i)=>priorPack?.packXp?.[i]??0);
  const nextXp=priorXp.map((xp,i)=>xp+(earned.get(ghoulPackActorId(encounter.featureId,i))??0));
  const grownHp=remainingHp.map((hp,i)=>{
    if(hp<=0||nextXp[i]===priorXp[i])return hp;
    const layout=generateExpeditionLayout(campaignSeed,encounter.floor,world.openedWalls,false,false,world.terrain);
    const source=layout.features.find(f=>f.id===encounter.featureId)!;
    const before=ghoulSiteCombatProfile(layout,source,encounter.siteCycle,1,"current",layout.seed,priorXp[i]).maxHp;
    const after=ghoulSiteCombatProfile(layout,source,encounter.siteCycle,1,"current",layout.seed,nextXp[i]).maxHp;
    return Math.min(after,hp+Math.max(0,after-before));
  });
  const xpState=nextXp.some(x=>x>0)?{packXp:nextXp}:{};
  // Rewards remain a single site-generation pot, paid only on clearance.
  // Previously killed pack members do not respawn or pay twice.
  const monsterKills=initialHp.length;
  const physicalItems=winner?[...rollDungeonSiteLoot(campaignSeed,
    encounter.floor,encounter.featureId,encounter.siteCycle,
    "monster",monsterKills).itemIds,...rollProgressionBonusLoot(campaignSeed,encounter.featureId,encounter.siteCycle,nextXp)]:[];
  const foundOwners=new Map(distributeDungeonFinds(alive.map(({hero,actor})=>
    ({...hero,health:Math.max(1,Math.round(actor.hp)),
      inventory:{...hero.inventory,
        healing:hero.inventory.healing-(Math.min(2,hero.inventory.healing)-actor.healCharges)}})),
    physicalItems,encounter.featureId,encounter.siteCycle)
    .map(hero=>[hero.id,hero] as const));
  const pot=winner?nextXp.reduce((sum,xp)=>sum+monsterRewardGold(encounter.elite?6:2,xp),0):0;
  alive.forEach(({hero},i)=>{
    shares.set(hero.id,Math.floor(pot/alive.length)+
      (i<pot%alive.length?1:0));
  });
  const survivors=world.heroes.filter(progress=>!ids.has(progress.heroId));
  const noSafeContinuation=alive.some(({hero,actor})=>
    actor.hp/heroProgression(hero).maxHealth<0.35&&actor.healCharges===0);
  const retreats=!winner||alive.length!==party.length||noSafeContinuation;
  const result:Omit<SpatialDungeonTick,"world">[]=party.map((hero,index)=>{
    const actor=roster.get(hero.id)!;
    const hp=Math.max(0,Math.round(actor.hp));
    const dead=hp===0;
    const used=Math.min(2,hero.inventory.healing)-actor.healCharges;
    if(used<0||used>hero.inventory.healing)
      throw new RangeError("LIVE combat invented a Healing Herb.");
    const personalOutcome:SpatialDungeonOutcome=dead?"death":retreats?"retreat":"exploring";
    // LIVE campaigns never jump to a shop floor on battle termination.
    // The one shared world motor must physically backtrack first.
    const xp=hero.xp+(winner&&!dead?
      (encounter.elite?28:12)*monsterKills:0);
    const gold=shares.get(hero.id)??0;
    // Distribute after actual consumed supplies are deducted. A found herb
    // is a new owned supply, not a second charge or a discarded loot award.
    const owner=foundOwners.get(hero.id)??{...hero,
      inventory:{...hero.inventory,healing:hero.inventory.healing-used}};
    const adventurer:AdventurerState={
      ...settleHeroExperience(owner,xp,hp),
      gold:hero.gold+gold,
      floor:hero.floor,
      status:dead?"dead":hero.status,
      inventory:owner.inventory,
    };
    const oldProgress=world.heroes.find(p=>p.heroId===hero.id);
    if(!dead&&oldProgress){
      if(retreatDestination){
        const layout=generateExpeditionLayout(campaignSeed,encounter.floor,world.openedWalls,false,false,world.terrain);
        const idx=tileIndex(layout,retreatDestination);
        survivors.push({...oldProgress,...retreatDestination,visited:oldProgress.visited.includes(idx)?
          oldProgress.visited:[...oldProgress.visited,idx]});
      }else survivors.push({...oldProgress});
    }
    let arrival=arrivals[index];
    if(!dead&&retreatDestination){
      // A real retreat may use a passage Galvik opened or drained after
      // contact. Preserve the original approach unless its single terrain
      // snapshot cannot represent the actual exit. In that case the finished
      // tape shows settlement terrain; active arena validation still uses
      // the original immutable arrival.
      const original=generateExpeditionLayout(campaignSeed,encounter.floor,
        arrival.openedWalls,false,false,arrival.terrain);
      if(!dungeonWalkable(original,retreatDestination)){
        const {openedWalls:_oldWalls,terrain:_oldTerrain,...rest}=arrival;
        arrival={...rest,...(world.openedWalls?.length?{openedWalls:[...world.openedWalls]}:{}),
          ...(world.terrain?.length?{terrain:[...world.terrain]}:{})};
      }
    }
    const t=arrival.steps[arrival.steps.length-1]?.t??1.1;
    const tail:SpatialDungeonReplayStep[]=[{
      x:encounter.x,z:encounter.z,t:t+0.1,
      action:dead?"death":winner?"defeat-monster":"retreat",
      hp,featureId:encounter.featureId,
    }];
    if(!dead&&retreatDestination)tail.push({
      ...retreatDestination,t:t+0.2,action:"walk",hp,
    });
    if(!dead&&winner&&retreats)tail.push({
      x:encounter.x,z:encounter.z,t:t+0.2,action:"retreat",hp,
    });
    return {
      adventurer,
      replay:{...arrival,day,steps:[...arrival.steps,...tail],
        encounters:[{featureId:encounter.featureId,x:encounter.x,z:encounter.z,
          siteCycle:encounter.siteCycle,combat:recording}],
        outcome:personalOutcome},
      gainedGold:gold,gainedLoot:0,
      defeatedMonsters:winner&&!dead&&alive[0]?.hero.id===hero.id
        ?monsterKills:0,
    };
  });
  const nextWorld:SpatialDungeonWorld={
    ...world,heroes:survivors,
    ...(cleared?{
      resolvedFeatureIds:[...world.resolvedFeatureIds,encounter.featureId],
      siteCycles:resolveDungeonSite(world.siteCycles??[],
        encounter.featureId,day,worldTick),
      // The same settlement owns the site and its live map occupant. A
      // save between this combat tick and the next movement tick must
      // never contain a resolved generation that is still ENGAGED.
      ...(world.monsters!==undefined?{monsters:world.monsters.filter(monster=>
        monster.id!==encounter.featureId)}:{}),
    }:world.monsters!==undefined?{monsters:world.monsters.map(monster=>monster.id===encounter.featureId?
      (()=>{
        // The arena reservation ends at settlement, not one map step later.
        // Resume ordinary pursuit on its own cadence: time spent inside the
        // arena is not a banked instantaneous map move. The pack remains
        // solid and visible, with exactly the same surviving actor HP.
        if(worldTick===undefined)return {...monster,packHp:grownHp,...xpState};
        const {target:_target,targetHeroId:_hero,lastKnown:_known,
          lastSeenTick:_seen,lostSightChecks:_misses,...released}=monster;
        return {...released,packHp:grownHp,...xpState,mode:"IDLE" as const,
          lastMoveTick:worldTick,
          nextDecisionTick:Math.max(monster.nextDecisionTick,worldTick+MONSTER_STEP_TICKS)};
      })():monster)}:{}),
  };
  return {world:nextWorld,ticks:result.map(tick=>({...tick,world:nextWorld}))};
}
