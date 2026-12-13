import type {AdventurerState} from "./adventurers.ts";
import {heroProgression} from "./heroProgression.ts";
import {equipmentEffects,gearFromName} from "./gearCatalog.ts";
import {dungeonNeighbors,type DungeonLayout,type DungeonPoint}
  from "./dungeonLayout.ts";
import {getSpatialDungeonProgress,chooseKnownRouteStep,chooseSpatialDungeonStep,chooseDungeonTransitionRoute,
  type SpatialDungeonWorld} from "./spatialDungeonExploration.ts";
import {hasDungeonLineOfSight,dungeonCurrentSight} from "./heroPerception.ts";
import {MONSTER_SIGHT_RADIUS,type DungeonMonsterState} from "./dungeonMonsterWorld.ts";
import {monsterLevel} from "./monsterProgression.ts";
import {observedGhoulPackSize,isEliteGhoulSite,ghoulSiteCombatProfile} from "./ghoulPack.ts";

import {DUNGEON_STEP_INTERVAL_TICKS} from "./dungeonPacing.ts";

export type DungeonThreatAction="ESCAPING"|"BREAKING_LOS"|
  "PREPARING_TO_FIGHT"|"SEEKING_SUPPORT"|"AVOIDING_THREAT"|"WAITING_FOR_SAFETY"|
  "TRAPPED"|"DESPERATE_ESCAPE"|"CORNERED";
export interface DungeonThreatReaction {
  readonly action:DungeonThreatAction;
  readonly monsterId:string;
  readonly step:DungeonPoint|null;
  /** A personally known destination, not a second movement instruction. */
  readonly breakoutTarget?:number;
}

export const EVASION_HISTORY_LIMIT=24;
export const EVASION_STALL_LIMIT=12;
export interface DungeonEvasionMemory {
  readonly recentCells:readonly number[];
  readonly stalledSteps:number;
  readonly breakoutTarget?:number;
}

const distance=(a:DungeonPoint,b:DungeonPoint)=>
  Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const compare=(a:DungeonPoint,b:DungeonPoint)=>a.z-b.z||a.x-b.x;
const cell=(layout:DungeonLayout,p:DungeonPoint)=>p.z*layout.width+p.x;
const same=(a:DungeonPoint,b:DungeonPoint)=>a.x===b.x&&a.z===b.z;

interface EvasionRoute {
  readonly first:DungeonPoint;
  readonly destination:DungeonPoint;
  readonly cover:boolean;
}

/** One evasion search for ordinary flight and desperate breakouts. Only
 * walked cells, present sight and adjacent walkable cells are available.
 * Occupied pack tiles never count as escape waypoints. Desperation relaxes
 * exposure/separation only to reach actual cover or a known exit. */
function chooseEvasionStep(
  layout:DungeonLayout,at:DungeonPoint,known:readonly number[],
  visible:readonly DungeonMonsterState[],home:DungeonPoint|null,
  options:{relaxed?:boolean;avoidFirst?:ReadonlySet<number>;avoidDestination?:ReadonlySet<number>;exit?:DungeonPoint}={},
):EvasionRoute|null{
  const blocked=new Set(visible.map(m=>cell(layout,m)));
  const allowed=new Set([...known,...dungeonCurrentSight(layout,at),
    ...dungeonNeighbors(layout,at).map(p=>cell(layout,p))]);
  const exposure=(p:DungeonPoint)=>visible.filter(m=>
    hasDungeonLineOfSight(layout,p,m,MONSTER_SIGHT_RADIUS)).length;
  const separation=(p:DungeonPoint)=>Math.min(...visible.map(m=>distance(p,m)));
  const initialExposure=exposure(at),initialDistance=separation(at);
  const seen=new Set([cell(layout,at)]);
  const queue:{point:DungeonPoint;first:DungeonPoint|null;depth:number}[]=[
    {point:at,first:null,depth:0},
  ];
  let best:{point:DungeonPoint;first:DungeonPoint;depth:number;exposure:number;distance:number}|null=null;
  for(let i=0;i<queue.length;i++){
    const current=queue[i];
    if(current.depth>=(options.relaxed?allowed.size:6))continue;
    for(const point of dungeonNeighbors(layout,current.point).sort((a,b)=>
      Number(!!home&&same(b,home))-Number(!!home&&same(a,home))||compare(a,b))){
      const id=cell(layout,point);
      if(seen.has(id)||blocked.has(id)||!allowed.has(id))continue;
      const exposed=exposure(point),gap=separation(point);
      const exit=!!options.exit&&same(point,options.exit);
      if(!options.relaxed&&(exposed>initialExposure||exposed===initialExposure&&gap<initialDistance))continue;
      if(current.depth===0&&options.avoidFirst?.has(id)&&exposed!==0&&!exit)continue;
      seen.add(id);
      const first=current.first??point,depth=current.depth+1;
      const freshDestination=!options.avoidDestination?.has(id);
      if(exit||exposed===0&&freshDestination)return {first,destination:point,cover:exposed===0};
      if(!options.relaxed&&freshDestination&&(exposed<initialExposure||exposed===initialExposure&&gap>initialDistance)){
        // Prefer a shorter actual route at equal safety. Stable BFS order
        // breaks ties, with the known entrance step first when applicable.
        if(!best||exposed<best.exposure||exposed===best.exposure&&
           (gap>best.distance||gap===best.distance&&depth<best.depth))
          best={point,first,depth,exposure:exposed,distance:gap};
      }
      queue.push({point,first,depth});
    }
  }
  return best?{first:best.first,destination:best.point,cover:false}:null;
}

/** A risk preference for a currently visible pack, not a combat forecast
 * or an immunity rule. Only the observer's actual owned equipment, health,
 * experience, supplies and personality affect willingness to engage.
 * A real collision still enters the normal fight regardless of this choice.
 */
export function canSoloChallengeVisiblePack(
  hero:AdventurerState,layout:DungeonLayout,monster:DungeonMonsterState,
):boolean{
  const gear=equipmentEffects(hero.role,hero.equipment);
  const hp=hero.health/heroProgression(hero).maxHealth;
  const careful=hero.traits.includes("careful");
  const reckless=hero.traits.includes("reckless");
  const brave=hero.traits.includes("brave");
  const source={x:monster.homeX,z:monster.homeZ};
  const pack=monster.packHp?.filter(hp=>hp>0).length??observedGhoulPackSize(layout,source,monster.siteCycle);
  const elite=isEliteGhoulSite(layout,source,monster.siteCycle);
  const threatLevel=Math.max(1,...(monster.packXp??[]).map(monsterLevel));
  if(threatLevel>1&&hero.level+(reckless?1:0)<threatLevel&&!gear.vest)return false;
  const weaponTier=gearFromName(gear.weapon)?.tier??0;
  const armorTier=gearFromName(gear.vest)?.tier??0;
  const supplies=hero.inventory.healing>0;
  // A novice still has real base attacks and a healer has innate magic.
  // On the first floor an overconfident healthy solo may risk a single
  // Ghoul without gear; ordinary unarmed solos prefer help or safe loot.
  if(layout.floor===1&&pack===1&&!elite){
    if(!gear.weapon)return !careful&&hp>=.95&&
      (reckless&&hero.role!=="healer"||brave&&hero.level>=2);
    return hp>(careful?.9:.75)&&(!careful||hero.level>=3||reckless);
  }
  if(!gear.weapon)return false;
  if(pack===1&&!elite)
    return hp>.70&&(hero.level>=3||brave||reckless);
  // Deep packs are a different risk class, even if the hero previously
  // defeated lone opponents on that floor. Recklessness relaxes but
  // never erases preparation requirements.
  if(pack===3){
    return reckless&&!careful&&weaponTier===2&&armorTier===2&&
      hero.level>=7&&hp>=.90;
  }
  const minimumLevel=Math.max(2,layout.floor-3);
  const healthThreshold=careful?.90:reckless?.70:brave?.77:.82;
  if(hp<healthThreshold||hero.level<minimumLevel)return false;
  if(!armorTier)return false;
  if(layout.floor>=5||elite){
    if(weaponTier<2&&armorTier<2)return false;
    if(!supplies&&armorTier<2&&hero.role!=="healer")return false;
  }
  return true;
}

/** Subjective readiness, not a simulated win probability. A party pools
 * its real class equipment, experience, health and supporting roles.
 * Personality shifts willingness, not actual combat stats. Only the current visible pack and its committed injuries enter risk;
 * no future arena arrangement, RNG or hypothetical combat result is read. */
export function canGroupChallengeVisiblePacks(
  group:readonly AdventurerState[],layout:DungeonLayout,
  packs:readonly DungeonMonsterState[],
):boolean{
  if(!group.length||!packs.length)return false;
  if(group.length===1)return packs.length===1&&canSoloChallengeVisiblePack(group[0],layout,packs[0]);
  const members=group.map(hero=>{
    const gear=equipmentEffects(hero.role,hero.equipment);
    const hp=hero.health/heroProgression(hero).maxHealth;
    const weapon=gearFromName(gear.weapon)?.tier??0;
    const armor=gearFromName(gear.vest)?.tier??0;
    const careful=hero.traits.includes("careful");
    const bias=careful?-.25:(hero.traits.includes("brave")?.15:0)+
      (hero.traits.includes("reckless")?.30:0);
    const experience=Math.max(-4,Math.min(4,hero.level-layout.floor));
    const readiness=Math.max(.15,.45+.55*weapon+.24*armor+.10*experience+
      (hero.inventory.healing>0?.10:0))*hp;
    return {hero,hp,weapon,careful,bias,readiness};
  });
  const noviceSingle=layout.floor===1&&packs.length===1;
  if((!noviceSingle&&!members.some(m=>m.weapon>0))||
    members.some(m=>m.hp<(noviceSingle?.65:.45)||m.careful&&m.hp<.70))return false;
  const roles=new Set(members.filter(m=>noviceSingle||m.weapon>0).map(m=>m.hero.role));
  const synergy=(roles.has("tank")&&roles.has("DPS")?.25:0)+
    (roles.has("healer")&&roles.size>1?.20:0);
  const confidence=1+members.reduce((n,m)=>n+m.bias,0)/members.length;
  const perceivedPower=(members.reduce((n,m)=>n+m.readiness,0)+synergy+
    (noviceSingle?.06*members.length:0))*confidence;
  const perceivedRisk=packs.reduce((n,pack)=>{
    const source={x:pack.homeX,z:pack.homeZ};
    const count=pack.packHp?.filter(hp=>hp>0).length??observedGhoulPackSize(layout,source,pack.siteCycle);
    // Visible injuries reduce risk, but not to zero: even wounded Ghouls attack.
    const injury=pack.packHp?pack.packHp.reduce((sum,hp,i)=>{
      const xp=pack.packXp?.[i]??0,maxHp=ghoulSiteCombatProfile(layout,source,pack.siteCycle,1,"current",layout.seed,xp).maxHp;
      return sum+(hp>0?(.5+.5*hp/maxHp)*(1+.18*(monsterLevel(xp)-1)):0);
    },0):count;
    return n+injury*(.82+.055*layout.floor)+
      (isEliteGhoulSite(layout,source,pack.siteCycle)?.65:0);
  },0);
  return perceivedPower>=perceivedRisk;
}

/** A healthy armed reckless loner may still refuse company. Unarmed
 * novices recognize mutual vulnerability; no new combat or stat bonus. */
export function willingToSeekOrdinarySupport(hero:AdventurerState):boolean{
  return hero.health>0&&(!hero.traits.includes("reckless")||hero.role==="healer"||
    hero.health/heroProgression(hero).maxHealth<.6||
    hero.floor===1&&!equipmentEffects(hero.role,hero.equipment).weapon);
}

/** A local voluntary meeting uses actual visible peers and a physically
 * connected safe path, not a remote party invitation. Stable ID priority
 * breaks reciprocal crossing when both heroes see the same threat. */
export function chooseOrdinarySupport(
  layout:DungeonLayout,world:SpatialDungeonWorld,hero:AdventurerState,
  roster:readonly AdventurerState[],danger:DungeonPoint,
  visible:readonly DungeonMonsterState[],sharedRequests:ReadonlySet<string>=new Set(),
):{peerId:string;step:DungeonPoint|null}|null{
  if(!willingToSeekOrdinarySupport(hero))return null;
  const at=world.heroes.find(p=>p.heroId===hero.id);
  if(!at)return null;
  const sight=dungeonCurrentSight(layout,at);
  const exposure=(p:DungeonPoint)=>visible.filter(m=>hasDungeonLineOfSight(layout,p,m,MONSTER_SIGHT_RADIUS)).length;
  const gap=(p:DungeonPoint)=>Math.min(distance(p,danger),...visible.map(m=>distance(p,m)));
  const dangerZone=dungeonCurrentSight(layout,danger,MONSTER_SIGHT_RADIUS);
  const safeStep=(from:typeof at,to:DungeonPoint,personal:boolean)=>{
    const known=[...new Set([...(personal?from.visited:[]),...dungeonCurrentSight(layout,from)])];
    const avoided=new Set<number>(visible.map(m=>cell(layout,m)));
    for(const id of known){
      const p={x:id%layout.width,z:Math.floor(id/layout.width)};
      if(visible.length?
        exposure(p)>exposure(from)||exposure(p)===exposure(from)&&gap(p)<gap(from):
        dangerZone.has(id)&&(!dangerZone.has(cell(layout,from))||gap(p)<gap(from)))
        avoided.add(id);
    }
    return chooseKnownRouteStep(layout,{...from,visited:known},to,avoided);
  };
  const peers=roster.flatMap(peer=>{
    if(peer.id===hero.id||peer.floor!==layout.floor||peer.status!=="exploring"||
      !willingToSeekOrdinarySupport(peer)||needsSupportRetreat(peer))return [];
    const point=world.heroes.find(p=>p.heroId===peer.id);
    if(!point||!sight.has(cell(layout,point)))return [];
    if(same(at,point))return [{peer,point,step:null}];
    const outgoing=safeStep(at,point,true);
    // A companion in cover can wait for an approaching explorer. Infer
    // this only from reciprocal sight of the threat or a local support
    // invitation; never route through the peer's private unexplored map.
    const sharedThreat=visible.some(m=>hasDungeonLineOfSight(layout,point,m,MONSTER_SIGHT_RADIUS)&&
      !canSoloChallengeVisiblePack(peer,layout,m))||sharedRequests.has(peer.id);
    const incoming=sharedThreat?safeStep(point,at,false):null;
    if(!outgoing&&!incoming)return [];
    const wait=!!incoming&&(!outgoing||gap(at)>gap(point)||
      gap(at)===gap(point)&&hero.id.localeCompare(peer.id)>0);
    return [{peer,point,step:wait?null:outgoing}];
  }).sort((a,b)=>distance(at,a.point)-distance(at,b.point)||
    Number(a.peer.role===hero.role)-Number(b.peer.role===hero.role)||
    a.peer.id.localeCompare(b.peer.id));
  const target=peers[0];if(!target)return null;
  return {peerId:target.peer.id,step:target.step};
}

/** Pursue a visible target along a genuinely known or currently observed
 * route, including a bend when Manhattan distance alone cannot improve.
 * A different visible pack cannot serve as an intermediate waypoint. */
function chooseVisibleEngagementStep(
  layout:DungeonLayout,at:ReturnType<typeof getSpatialDungeonProgress>,
  known:readonly number[],target:DungeonMonsterState,
  contacts:readonly DungeonMonsterState[],
):DungeonPoint|null{
  const blocked=new Set(contacts.filter(m=>m.id!==target.id).map(m=>cell(layout,m)));
  const observed=new Set([...known,...dungeonCurrentSight(layout,at),cell(layout,at)]);
  return chooseKnownRouteStep(layout,{...at,visited:[...observed]},target,blocked);
}

/** The most cautious party member can delay escalation. Bold personalities
 * accept a dangerous route sooner, never receive combat-stat bonuses. */
function evasionThreshold(group:readonly AdventurerState[]):number{
  if(group.some(h=>h.traits.includes("careful")))return 6;
  if(group.some(h=>h.traits.includes("reckless")))return 3;
  if(group.some(h=>h.traits.includes("brave")))return 4;
  return 5;
}

function chooseThreatEvasion(
  layout:DungeonLayout,at:ReturnType<typeof getSpatialDungeonProgress>,
  group:readonly AdventurerState[],known:readonly number[],
  monster:DungeonMonsterState,contacts:readonly DungeonMonsterState[],
  retreat:boolean,memory?:DungeonThreatMemory,
):DungeonThreatReaction{
  const observed=[...new Set([...known,...dungeonCurrentSight(layout,at),
    cell(layout,at),...dungeonNeighbors(layout,at).map(p=>cell(layout,p))])];
  const home=retreat?chooseKnownRouteStep(layout,{...at,visited:[...known]},layout.entrance):null;
  const exit=retreat&&known.includes(cell(layout,layout.entrance))?layout.entrance:undefined;
  const action=retreat?"ESCAPING":"BREAKING_LOS";
  const ordinary=chooseEvasionStep(layout,at,known,contacts,home);
  const react=(route:EvasionRoute|null):DungeonThreatReaction=>({
    action:route?action:"TRAPPED",monsterId:monster.id,step:route?.first??null,
  });
  const past=memory?.evasion,threshold=evasionThreshold(group);
  if(!past||past.stalledSteps<threshold)return react(ordinary);
  const recent=new Set(past.recentCells);
  // A genuinely new reachable cover destination always outranks combat,
  // even when its first edge revisits a cell. Repeated apparent cover is
  // not proof of escape from a moving pack after the retry budget expires.
  const exhausted=past.stalledSteps>=threshold+2;
  const avoidDestination=exhausted?recent:undefined;
  const freshCover=exhausted
    ?chooseEvasionStep(layout,at,known,contacts,home,{avoidDestination,exit})
    :ordinary;
  if(freshCover?.cover||freshCover&&exit&&same(freshCover.destination,exit))return react(freshCover);

  if(past.breakoutTarget!==undefined){
    const target={x:past.breakoutTarget%layout.width,z:Math.floor(past.breakoutTarget/layout.width)};
    const blocked=new Set(contacts.map(m=>cell(layout,m)));
    const stillUseful=!!exit&&same(target,exit)||
      contacts.every(m=>!hasDungeonLineOfSight(layout,target,m,MONSTER_SIGHT_RADIUS));
    if(stillUseful&&!blocked.has(past.breakoutTarget)&&
       (!avoidDestination?.has(past.breakoutTarget)||!!exit&&same(target,exit))){
      const step=chooseKnownRouteStep(layout,{...at,visited:observed},target,blocked);
      if(step)return {action:"DESPERATE_ESCAPE",monsterId:monster.id,step,
        breakoutTarget:past.breakoutTarget};
    }
  }

  if(ordinary&&!recent.has(cell(layout,ordinary.first))&&
     !avoidDestination?.has(cell(layout,ordinary.destination)))return react(ordinary);
  const alternative=chooseEvasionStep(layout,at,known,contacts,home,{avoidFirst:recent,avoidDestination,exit});
  if(alternative)return react(alternative);
  // Permit a temporarily worse position only on a connected route to
  // real cover or the known home exit. A finite retry allowance permits
  // newly opened routes through recent cells without endless reversals.
  const risky=chooseEvasionStep(layout,at,known,contacts,home,{relaxed:true,avoidFirst:recent,avoidDestination,exit})??
    chooseEvasionStep(layout,at,known,contacts,home,{relaxed:true,avoidDestination,exit});
  if(risky)return {action:"DESPERATE_ESCAPE",monsterId:monster.id,step:risky.first,
    breakoutTarget:cell(layout,risky.destination)};

  // No plausible breakout remains. Reuse the normal visible engagement
  // route; the existing walker/contact arbitration alone starts a fight.
  const candidates=[monster,...contacts.filter(m=>m.id!==monster.id)
    .sort((a,b)=>distance(at,a)-distance(at,b)||a.id.localeCompare(b.id))];
  for(const candidate of candidates){
    const step=chooseVisibleEngagementStep(layout,at,known,candidate,contacts);
    if(step)return {action:"CORNERED",monsterId:candidate.id,step};
  }
  return {action:"CORNERED",monsterId:monster.id,step:null};
}

/** The existing walker executes this ONE actual adjacent tile.
 * The decision uses only monsters this party can really see right now,
 * and other heroes whose real coordinates are equally visible. Neither
 * the global spectator nor a future undiscovered route supplies facts. */
export function chooseDungeonThreatReaction(
  layout:DungeonLayout,world:SpatialDungeonWorld,
  group:readonly AdventurerState[],roster:readonly AdventurerState[],returning=false,
  cautious=false,memory?:DungeonThreatMemory,resource?:DungeonPoint,
):DungeonThreatReaction|null{
  if(!group.length||!world.monsters?.length)return null;
  const leader=group[0];
  const at=getSpatialDungeonProgress(world,leader.id,layout);
  const partyIds=new Set(group.map(hero=>hero.id));
  const contacts=world.monsters.filter(monster=>
    monster.mode!=="ENGAGED"&&
    hasDungeonLineOfSight(layout,at,monster,MONSTER_SIGHT_RADIUS));
  // Reacquiring a personally remembered pack is still a contact even if
  // its AI has selected another target or started returning to its home.
  const visible=contacts.filter(monster=>
    cautious||monster.id===memory?.monsterId||
    (monster.mode==="CHASING"||monster.mode==="ALERT")&&
      !!monster.targetHeroId&&partyIds.has(monster.targetHeroId));
  const ordered=[...contacts].sort((a,b)=>
    distance(at,a)-distance(at,b)||a.id.localeCompare(b.id));
  const threat=[...visible].sort((a,b)=>
    distance(at,a)-distance(at,b)||a.id.localeCompare(b.id))[0];
  const sharedVisited=[...new Set(group.flatMap(h=>
    getSpatialDungeonProgress(world,h.id,layout).visited))];
  const health=Math.min(...group.map(hero=>hero.health/heroProgression(hero).maxHealth));
  const careful=group.some(hero=>hero.traits.includes("careful"));
  const mustRetreat=returning||cautious||health<.45||careful&&health<.7;
  // A prepared expedition may initiate a fight before any monster chases
  // it. Actual pursuers take priority over an optional hunt. If several
  // known aggressors are visible, their combined risk counts.
  // An accessible unguarded chest outranks optional hunting, never a
  // real pursuer. Resource selection has already evaluated visible guards.
  if(!mustRetreat&&(threat||!resource)){
    const candidates=threat?[...visible].sort((a,b)=>
      distance(at,a)-distance(at,b)||a.id.localeCompare(b.id)):ordered;
    for(const candidate of candidates){
      if(!canGroupChallengeVisiblePacks(group,layout,threat?visible:[candidate]))continue;
      const step=chooseVisibleEngagementStep(layout,at,sharedVisited,candidate,contacts);
      if(step)return {action:"PREPARING_TO_FIGHT",monsterId:candidate.id,step};
    }
  }
  // An idle contact which we do not wish to hunt is not automatically
  // a pursuer. Preserve ordinary exploration and return decisions.
  if(!threat){
    // Visible unfavorable contacts can motivate mutual support even when
    // the Ghoul has not selected this particular explorer as its target.
    if(!mustRetreat&&!resource&&group.length===1){
      const danger=ordered.find(m=>!canSoloChallengeVisiblePack(leader,layout,m));
      const support=danger&&chooseOrdinarySupport(layout,world,leader,roster,danger,contacts);
      if(danger&&support)return {action:"SEEKING_SUPPORT",monsterId:danger.id,step:support.step};
    }
    return null;
  }
  const monster=threat;
  const neighbors=dungeonNeighbors(layout,at).sort(compare);
  if(!neighbors.length)return {action:"TRAPPED",monsterId:monster.id,step:null};

  // If a grievously hurt member requests retreat, the whole Temporary
  // Party follows: no split party, teleport, or free rescue.
  if(mustRetreat)return chooseThreatEvasion(layout,at,group,sharedVisited,monster,contacts,true,memory);

  // An isolated underequipped survivor may physically meet another visible
  // adventurer. Joining still depends on the existing party negotiation.
  if(group.length===1){
    const support=chooseOrdinarySupport(layout,world,leader,roster,monster,contacts);
    if(support)return {action:"SEEKING_SUPPORT",monsterId:monster.id,step:support.step};
  }

  return chooseThreatEvasion(layout,at,group,sharedVisited,monster,contacts,false,memory);
}

/** Only a personally seen location, never a live hidden pack locator. */
export interface DungeonThreatMemory extends DungeonPoint {
  readonly monsterId:string;
  readonly seenTick:number;
  readonly evasion?:DungeonEvasionMemory;
}

/** Only the world scheduler records committed movement, never the viewer.
 * A new cell counts as progress; waiting/revisiting a recent cell does not.
 * Genuine disengagement, support, or combat ends this local episode;
 * a brief remembered-threat avoidance step retains the same history. */
export function recordDungeonThreatObservation(
  layout:DungeonLayout,previous:DungeonThreatMemory|undefined,
  observed:DungeonMonsterState,tick:number,from:DungeonPoint,to:DungeonPoint,
  reaction:DungeonThreatReaction|null,
):DungeonThreatMemory{
  const memory={monsterId:observed.id,x:observed.x,z:observed.z,seenTick:tick};
  if(!reaction||!["ESCAPING","BREAKING_LOS","TRAPPED","DESPERATE_ESCAPE","CORNERED"].includes(reaction.action))
    return memory;
  const start=cell(layout,from),end=cell(layout,to);
  const prior=previous&&tick>=previous.seenTick&&tick-previous.seenTick<THREAT_MEMORY_TICKS&&
    previous.evasion?.recentCells.at(-1)===start?previous.evasion:undefined;
  return {...memory,evasion:committedEvasionStep(prior,start,end,
    reaction.action==="DESPERATE_ESCAPE"?reaction.breakoutTarget:undefined)};
}

function committedEvasionStep(prior:DungeonEvasionMemory|undefined,start:number,end:number,
  breakoutTarget?:number):DungeonEvasionMemory{
  const history=prior?.recentCells??[start];
  // Novel tiles are not proof of escape while the same danger episode
  // continues. Retain the accumulated revisits until real disengagement.
  const stalledSteps=Math.min(EVASION_STALL_LIMIT,(prior?.stalledSteps??0)+Number(history.includes(end)));
  return {recentCells:(start===end?history:[...history,end]).slice(-EVASION_HISTORY_LIMIT),
    stalledSteps,...(breakoutTarget!==undefined?{breakoutTarget}:{})};
}

/** Brief loss of sight is not fresh progress if the existing remembered
 * threat still controls the walk. Never refresh the last observed pack
 * coordinates or seenTick from an unseen monster. */
export function recordRememberedDungeonEvasion(layout:DungeonLayout,memory:DungeonThreatMemory,
  from:DungeonPoint,to:DungeonPoint):DungeonThreatMemory{
  const start=cell(layout,from),end=cell(layout,to);
  if(!memory.evasion||memory.evasion.recentCells.at(-1)!==start)return forgetDungeonEvasion(memory);
  return {...memory,evasion:committedEvasionStep(memory.evasion,start,end)};
}

export function forgetDungeonEvasion(memory:DungeonThreatMemory):DungeonThreatMemory{
  const {evasion:_ended,...observation}=memory;
  return observation;
}
export const THREAT_MEMORY_TICKS=20*DUNGEON_STEP_INTERVAL_TICKS;
export interface RememberedThreatReaction {
  readonly action:"AVOIDING_THREAT"|"WAITING_FOR_SAFETY"|"SEEKING_SUPPORT";
  readonly monsterId:string;
  readonly step:DungeonPoint|null;
  readonly retreatUp:boolean;
}
export function recentDungeonThreat(
  memories:readonly (DungeonThreatMemory|undefined)[],tick:number,
):DungeonThreatMemory|undefined{
  return memories.filter((m):m is DungeonThreatMemory=>!!m&&
    m.seenTick<=tick&&tick-m.seenTick<THREAT_MEMORY_TICKS)
    .sort((a,b)=>b.seenTick-a.seenTick||a.monsterId.localeCompare(b.monsterId))[0];
}

/** Share only memories of co-located companions. Use the existing known
 * route and frontier search with the last observed danger zone excluded.
 * If the goal is blocked, explore safely, retreat upstairs or wait to
 * reassess. No new movement authority, hidden location or forced combat. */
function needsSupportRetreat(hero:AdventurerState):boolean{
  return hero.health/heroProgression(hero).maxHealth<(hero.traits.includes("careful")?.70:.45);
}
export function chooseRememberedThreatReaction(
  layout:DungeonLayout,world:SpatialDungeonWorld,group:readonly AdventurerState[],
  memory:DungeonThreatMemory|undefined,target:DungeonPoint|undefined,returning=false,
  roster:readonly AdventurerState[]=group,sharedRequests:ReadonlySet<string>=new Set(),
):RememberedThreatReaction|null{
  if(!memory||!group.length)return null;
  const progress=group.map(h=>getSpatialDungeonProgress(world,h.id,layout));
  const current=progress[0];
  // Seeing the remembered tile empty is real new information. A hidden
  // pack's remote position cannot invalidate memory.
  if(hasDungeonLineOfSight(layout,current,memory,MONSTER_SIGHT_RADIUS)&&
    !world.monsters?.some(m=>m.id===memory.monsterId&&same(m,memory)))return null;
  // Floor one has a known single ordinary Ghoul. A newly capable group
  // may recheck rather than inherit a solo's categorical fear; deeper
  // hidden packs do not receive a fictitious size estimate.
  if(!returning&&layout.floor===1&&group.length>1&&
    canGroupChallengeVisiblePacks(group,layout,[{id:memory.monsterId,...memory,
      homeX:memory.x,homeZ:memory.z,siteCycle:0,mode:"IDLE",
      lastMoveTick:0,nextDecisionTick:0}]))return null;
  if(!returning&&group.length===1&&!needsSupportRetreat(group[0])){
    const support=chooseOrdinarySupport(layout,world,group[0],roster,memory,[],sharedRequests);
    if(support)return {action:"SEEKING_SUPPORT",monsterId:memory.monsterId,
      step:support.step,retreatUp:false};
  }
  const avoided=dungeonCurrentSight(layout,memory,MONSTER_SIGHT_RADIUS);
  const shared={...current,visited:[...new Set(progress.flatMap(p=>p.visited))]};
  const result=(step:DungeonPoint|null,retreatUp=false):RememberedThreatReaction=>({
    action:step?"AVOIDING_THREAT":"WAITING_FOR_SAFETY",monsterId:memory.monsterId,step,retreatUp,
  });
  const desired=returning?layout.entrance:target;
  if(desired){
    const route=chooseDungeonTransitionRoute(layout,progress,desired,avoided);
    if(route.step)return result(route.step);
  }
  if(!returning){
    const frontier=chooseSpatialDungeonStep(layout,shared,avoided);
    if(frontier)return result(frontier);
  }
  // Prefer a physically known safe upper exit rather than trying the same
  // blocked descent again. A shop-bound explorer retains its original trip.
  if(!returning&&layout.floor>1){
    if(current.x===layout.entrance.x&&current.z===layout.entrance.z)
      return result(null,true);
    const up=chooseKnownRouteStep(layout,shared,layout.entrance,avoided);
    if(up)return result(up,true);
  }
  // If still inside the remembered exposure zone, step farther away rather
  // than returning toward the last observed danger. Never fabricate a path.
  const away=dungeonNeighbors(layout,current).filter(p=>
    distance(p,memory)>distance(current,memory))
    .sort((a,b)=>Number(avoided.has(a.z*layout.width+a.x))-
      Number(avoided.has(b.z*layout.width+b.x))||distance(b,memory)-distance(a,memory)||compare(a,b))[0];
  if(avoided.has(current.z*layout.width+current.x)&&away)return result(away);
  return result(null);
}
