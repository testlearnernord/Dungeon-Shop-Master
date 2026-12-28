import {witnessedOpening} from "./pilotIntervention.ts";
import {stepObservation,type StepObservation} from "./dungeonVoiceFacts.ts";
import type {GameState} from "./gameState.ts";
import {hqDungeonAwareness,hqDungeonAwarenessIndex} from "./hqHeroAwareness.ts";
import type {HqEmotionReading} from "./hqHeroEmotionProjection.ts";
import {REMAINS_LOOT_TICKS,AUTONOMOUS_HERO_REMAINS_RECOVERY,type FallenHero} from "./fallenHeroes.ts";
import type {AdventurerState} from "./adventurers.ts";
import type {SpatialDungeonFloor} from "./spatialDungeonExploration.ts";
import type {DungeonMonsterState} from "./dungeonMonsterWorld.ts";
import {canPursueDungeonChest,needsHealthResupply,needsExpeditionRecovery,isBossExpeditionCandidate,selectKnownResourceSite} from "./dungeonDecisions.ts";
import {chooseDungeonThreatReaction,chooseRememberedThreatReaction,recentDungeonThreat,type DungeonThreatAction}
  from "./dungeonThreatDecisions.ts";
import {galleryDark,generateExpeditionLayout,liveExpeditionLayout,dungeonDownStair,type DungeonPoint} from "./dungeonLayout.ts";
import type {CombatantSpec,GroupReplayFrame,GroupCombatCue} from "./groupCombat.ts";

/** The supported *physical* expedition floors, not a fictional set of 100. */
export const LIVE_SPECTATOR_FLOORS=[1,2,3,4,5,6,7,8,9,10] as const satisfies readonly SpatialDungeonFloor[];

export interface LiveFloorHero {
  readonly id:string;
  readonly name:string;
  readonly role:AdventurerState["role"];
  readonly level:number;
  readonly stats:AdventurerState["stats"];
  readonly traits:AdventurerState["traits"];
  readonly acting?:HqEmotionReading;
  readonly inventory:AdventurerState["inventory"];
  readonly goal:GameState["liveDungeon"]["plans"][number]["goal"]|null;
  readonly plannedAction:GameState["liveDungeon"]["plans"][number]["action"]|null;
  readonly activity:"combat"|"exploring"|"backtracking"|"portal"|"looting";
  readonly lootProgress?:number;
  readonly equipment:AdventurerState["equipment"];
  readonly x:number;
  readonly z:number;
  readonly health:number;
  readonly gold:number;
  readonly visited:readonly number[];
  readonly observation?:StepObservation;
  readonly inDarkness?:boolean;
  readonly sawWallOpen?:boolean;
  readonly knownTraps?:readonly number[];
  readonly partyId:string|null;
  readonly partyMemberIds:readonly string[];
  readonly inCombat:boolean;
  /** Same pure response that actually drives the next world-tick step. */
  readonly threatAction?:DungeonThreatAction;
  readonly threatNextStep?:DungeonPoint;
  readonly pursuingMonsterId?:string;
  /** Selected by the same readiness policy as the walker; null is an
   * explicit rejection, not permission for the viewer to select again. */
  readonly resourceTarget?:DungeonPoint|null;
  readonly surveyTarget?:DungeonPoint;
}
export interface LiveFloorFight {
  readonly id:string;
  readonly featureId:string;
  readonly x:number;
  readonly z:number;
  readonly heroIds:readonly string[];
  readonly actors:readonly CombatantSpec[];
  readonly frame:GroupReplayFrame;
  readonly frames:readonly GroupReplayFrame[];
  readonly cues:readonly GroupCombatCue[];
}
export interface LiveFloorSpectatorFrame {
  readonly day:number;
  readonly worldTick:number;
  readonly floor:SpatialDungeonFloor;
  readonly heroes:readonly LiveFloorHero[];
  readonly fights:readonly LiveFloorFight[];
  /** Exact saved world packs; never recomputed from the static layout. */
  readonly monsters?:readonly DungeonMonsterState[];
  readonly resolved:readonly string[];
  readonly fallen?:readonly FallenHero[];
}

/** Opt-in, all-floor projection. This is intentionally NOT the merchant Board:
 * each actor reads its OWN saved x/z/visited, never the focused hero's data.
 * Full-map knowledge stays on the spectator side of the boundary. */
export function selectLiveFloorSpectatorFrame(
  state:GameState,floor:SpatialDungeonFloor,
):LiveFloorSpectatorFrame|null {
  if(!state.liveDungeon.enabled||!LIVE_SPECTATOR_FLOORS.includes(floor))
    return null;
  const world=state.dungeonWorlds.find(entry=>entry.floor===floor)?.world;
  const progress=new Map((world?.heroes??[]).map(h=>[h.heroId,h]));
  const tacticalLayout=floor<=9?liveExpeditionLayout(state,floor):null;
  const running=state.liveDungeon.combats.filter(f=>f.encounter.floor===floor);
  const fights:LiveFloorFight[]=running.flatMap(f=>{
    const frame=f.frames.at(-1);
    return frame?[{
      id:f.id,featureId:f.encounter.featureId,x:f.encounter.x,z:f.encounter.z,
      heroIds:f.heroIds,actors:f.encounter.options.actors,
      frame,frames:f.frames,cues:f.state.events,
    }]:[];
  });
  if(floor===10&&state.liveDungeon.partyBossCombat){
    const boss=state.liveDungeon.partyBossCombat;
    const frame=boss.frames.at(-1);
    const entrance=generateExpeditionLayout(state.seed,10).entrance;
    if(frame)fights.push({
      id:boss.id,featureId:"cave-troll",...entrance,
      heroIds:boss.heroIds,actors:boss.options.actors,
      frame,frames:boss.frames,cues:boss.state.events,
    });
  }
  const acting=hqDungeonAwarenessIndex(state);
  const heroes:LiveFloorHero[]=state.adventurers
    .filter(h=>h.floor===floor&&h.health>0&&
      (h.status==="exploring"||
       floor===10&&h.status==="expedition"))
    .flatMap(hero=>{
      const site=progress.get(hero.id);
      const fight=fights.find(f=>f.heroIds.includes(hero.id));
      if(!site&&!fight)return [];
      const party=state.dungeonParties?.find(p=>p.floor===floor&&
        p.memberIds.includes(hero.id));
      const members=party?.memberIds??(fight?.heroIds??[hero.id]);
      const partyIds=members.length>1?[...members].sort():[];
      const combatActor=fight?.frame.actors.find(a=>a.id===hero.id);
      const plan=state.liveDungeon.plans.find(p=>
        p.heroId===hero.id&&p.floor===floor);
      const returning=state.liveDungeon.returns.find(r=>r.heroId===hero.id);
      const search=AUTONOMOUS_HERO_REMAINS_RECOVERY?state.fallenHeroes.find(b=>b.search?.heroId===hero.id)?.search:undefined;
      const activity=fight?"combat":search?"looting":returning?.phase==="portal"?"portal":
        returning?.phase==="backtrack"?"backtracking":"exploring";
      const gathered=party&&site?party.memberIds.map(id=>
        state.adventurers.find(member=>member.id===id)).filter(
        (member):member is AdventurerState=>!!member&&
          member.floor===floor&&member.status==="exploring"&&
          (progress.get(member.id)?.x??NaN)===site.x&&
          (progress.get(member.id)?.z??NaN)===site.z):[hero];
      const group=returning||!gathered.length?[hero]:gathered;
      const memory=recentDungeonThreat(group.map(member=>state.liveDungeon.plans.find(p=>
        p.heroId===member.id&&p.floor===floor)?.threatMemory),state.worldClock.tick);
      const supportRoster=state.adventurers.filter(h=>h.id===hero.id||
        !state.liveDungeon.returns.some(r=>r.heroId===h.id)&&
        !fights.some(f=>f.heroIds.includes(h.id))&&
        !state.dungeonParties?.some(p=>p.memberIds.includes(h.id)&&!p.memberIds.includes(hero.id))&&
        !state.liveDungeon.plans.some(p=>p.heroId===h.id&&p.action!=="stay"));
      const chest=world&&site&&tacticalLayout&&!returning&&!fight&&
        plan?.action!=="ascend"&&plan?.action!=="descend"&&plan?.action!=="shop"&&
        canPursueDungeonChest(hero,group,state.dungeonFloors.some(f=>f.floor===10&&f.cleared))
        ?selectKnownResourceSite(tacticalLayout,site,world,"treasure",group):null;
      const threat=world&&site&&!fight&&returning?.phase!=="portal"&&tacticalLayout
        ?chooseDungeonThreatReaction(tacticalLayout,world,
          group,supportRoster,returning?.phase==="backtrack",
          group.some(member=>state.liveDungeon.plans.some(p=>p.heroId===member.id&&
            p.goal==="caution")&&needsHealthResupply(member)),memory,chest??undefined):null;
      const resource=plan?.goal==="loot-chest"?"treasure":plan?.goal==="hunt-ghouls"?"monster":null;
      const target=tacticalLayout&&(plan?.action==="ascend"?tacticalLayout.entrance:
        plan?.action==="descend"||floor===9&&group.length===1&&
          isBossExpeditionCandidate(hero)&&plan?.action!=="shop"&&!state.dungeonFloors.some(f=>f.floor===10&&f.cleared)
          ?dungeonDownStair(tacticalLayout):undefined);
      const resourceTarget=!target&&world&&site&&tacticalLayout&&resource==="monster"
        ?selectKnownResourceSite(tacticalLayout,site,world,resource,group):null;
      const supportRequests=new Set(memory?supportRoster.filter(h=>recentDungeonThreat(
        [state.liveDungeon.plans.find(p=>p.heroId===h.id&&p.floor===floor)?.threatMemory],state.worldClock.tick)?.monsterId===memory.monsterId).map(h=>h.id):[]);
      const candidate=chest??resourceTarget;
      const selectedResource=!target&&!returning&&!fight&&candidate&&
        !fights.some(f=>f.featureId===candidate.id)?candidate:null;
      const remembered=!threat&&world&&site&&!fight&&returning?.phase!=="portal"&&tacticalLayout
        ?chooseRememberedThreatReaction(tacticalLayout,world,group,memory,
          target||selectedResource||undefined,returning?.phase==="backtrack",supportRoster,supportRequests):null;
      return [{
        id:hero.id,name:hero.name,role:hero.role,equipment:hero.equipment,
        level:hero.level,stats:hero.stats,traits:hero.traits,
        acting:hqDungeonAwareness(acting,hero.id,state.worldClock.tick,threat?.action??remembered?.action),
        inventory:hero.inventory,goal:chest&&!threat&&!remembered?"loot-chest":plan?.goal??null,
        plannedAction:plan?.action??null,activity,
        ...(search?{lootProgress:Math.min(1,Math.max(0,(state.worldClock.tick-search.startedTick)/REMAINS_LOOT_TICKS))}:{}),
        x:site?.x??fight!.x,z:site?.z??fight!.z,
        health:combatActor?.hp??hero.health,gold:hero.gold,
        inDarkness:!!site&&!!tacticalLayout&&galleryDark(tacticalLayout,site.z*tacticalLayout.width+site.x),
        sawWallOpen:!!world&&witnessedOpening(world,hero.id,state.worldClock.tick),
        observation:site&&!fight?stepObservation(site,state.worldClock.tick):undefined,
        visited:site?.visited??[],knownTraps:site?.knownTraps,
        partyId:partyIds.length>1?floor+":"+partyIds.join("+"):null,
        partyMemberIds:partyIds,
        inCombat:!!fight,
        resourceTarget:selectedResource?{x:selectedResource.x,z:selectedResource.z}:null,
        ...(!returning&&!fight&&!target&&!threat&&!remembered&&!selectedResource&&
          plan?.action==="stay"&&plan.goal!=="caution"&&plan.surveyTarget&&
          group.every(h=>!needsExpeditionRecovery(h))?{surveyTarget:plan.surveyTarget}:{}),
        ...(threat?{
          threatAction:threat.action,...(threat.step?{threatNextStep:threat.step}:{}),
          pursuingMonsterId:threat.monsterId,
        }:remembered?{
          threatAction:remembered.action,
          ...(remembered.step?{threatNextStep:remembered.step}:{}),
        }:{}),
      }];
    });
  return {day:state.day,worldTick:state.worldClock.tick,floor,
    heroes,fights,monsters:world?.monsters??[],
    resolved:world?.resolvedFeatureIds??[],
    fallen:state.fallenHeroes.filter(body=>body.floor===floor)};
}
