import type {GameState} from "./gameState.ts";
import type {AdventurerState} from "./adventurers.ts";
import type {GroupReplayFrame,CombatantSpec,GroupCombatCue,GroupOutcome} from "./groupCombat.ts";
import {hqDungeonAwareness,hqDungeonAwarenessIndex} from "./hqHeroAwareness.ts";
import type {HqEmotionReading} from "./hqHeroEmotionProjection.ts";
import type {SpatialDungeonFloor} from "./spatialDungeonExploration.ts";
import {generateExpeditionLayout,liveExpeditionLayout,type DungeonLayout,type PilotWallId} from "./dungeonLayout.ts";

/** Presentation-only cache of immutable seeded geometry, never game state. */
const layoutCache=new Map<string,DungeonLayout>();
function spectatorLayout(seed:number,floor:number,openedWalls:readonly PilotWallId[]=[]):DungeonLayout {
  const key=seed+":"+floor+":"+openedWalls.join(",");
  const existing=layoutCache.get(key);
  if(existing)return existing;
  const layout=generateExpeditionLayout(seed,floor,openedWalls);
  if(layoutCache.size>=10)layoutCache.delete(layoutCache.keys().next().value!);
  layoutCache.set(key,layout);
  return layout;
}

/** Deliberate opt-in knowledge boundary. Never attach this projection to
 * the ordinary Adventurer Board, a shop report, or a persisted replay.
 * Every position, frame, party and discovered cell already exists in the
 * saved, authoritative world. This function performs no simulation or RNG.
 */
export interface LiveSpectatorFrame {
  readonly worldTick:number;
  readonly day:number;
  readonly heroId:string;
  readonly floor:SpatialDungeonFloor;
  readonly heroes:readonly (Pick<AdventurerState,"id"|"role"|"equipment"|"health">&{readonly name?:string;readonly traits?:AdventurerState["traits"];readonly acting?:HqEmotionReading})[];
  readonly x:number;
  readonly z:number;
  readonly visited:readonly number[];
  readonly resolved:readonly string[];
  readonly combat:null|{
    readonly id:string;
    readonly featureId:string;
    readonly x:number;
    readonly z:number;
    readonly actors:readonly CombatantSpec[];
    readonly frame:GroupReplayFrame;
    readonly frames:readonly GroupReplayFrame[];
    readonly cues?:readonly GroupCombatCue[];
    readonly outcome?:GroupOutcome;
  };
}

/** A missing view means the hero cannot currently be observed, not that
 * we should invent a journey, teleport a dead hero or replay a sealed run.
 */
export function selectLiveSpectatorFrame(
  state:GameState,heroId:string,
):LiveSpectatorFrame|null {
  if(!state.liveDungeon.enabled)return null;
  const hero=state.adventurers.find(h=>h.id===heroId);
  if(!hero||hero.health<=0||
     !(hero.status==="exploring"&&typeof hero.floor==="number"&&
       hero.floor>=1&&hero.floor<=9||
       hero.status==="expedition"&&hero.floor===10))return null;
  const floor=hero.floor as SpatialDungeonFloor;
  const world=state.dungeonWorlds.find(f=>f.floor===floor)?.world;
  const layout=world?.terrain?.length?liveExpeditionLayout(state,floor):spectatorLayout(state.seed,floor,world?.openedWalls);
  const progress=world?.heroes.find(h=>h.heroId===heroId);
  const fight=state.liveDungeon.combats.find(c=>c.heroIds.includes(heroId));
  const partyBoss=state.liveDungeon.partyBossCombat?.heroIds.includes(heroId)
    ?state.liveDungeon.partyBossCombat:null;
  if(!progress&&!fight&&!partyBoss)return null;
  const partyIds=partyBoss?.heroIds??fight?.heroIds??
    state.dungeonParties?.find(p=>p.floor===floor&&
      p.memberIds.includes(heroId))?.memberIds??[heroId];
  const party=partyIds.map(id=>state.adventurers.find(h=>h.id===id))
    .filter((h):h is AdventurerState=>!!h&&h.floor===floor&&h.health>0&&
      (h.status==="exploring"||floor===10&&h.status==="expedition"));
  const x=progress?.x??fight?.encounter.x??layout.entrance.x;
  const z=progress?.z??fight?.encounter.z??layout.entrance.z;
  const visited=progress?.visited??[z*layout.width+x];
  const known=new Set(visited);
  // Other parties may have resolved sites. Do not leak them outside the
  // selected hero's observed cells, even though the world stores them.
  const resolved=(world?.resolvedFeatureIds??[]).filter(id=>{
    const site=layout.features.find(feature=>feature.id===id);
    return !!site&&known.has(site.z*layout.width+site.x);
  });
  const last=partyBoss?.frames.at(-1)??fight?.frames.at(-1);
  const acting=hqDungeonAwarenessIndex(state);
  return {
    worldTick:state.worldClock.tick,day:state.day,heroId,floor,
    heroes:party.map(h=>({id:h.id,name:h.name,role:h.role,equipment:h.equipment,health:h.health,traits:h.traits,acting:hqDungeonAwareness(acting,h.id,state.worldClock.tick)})),
    x,z,visited,resolved,
    combat:partyBoss&&last?{
      id:partyBoss.id,featureId:"cave-troll",
      x:layout.entrance.x,z:layout.entrance.z,
      actors:partyBoss.options.actors,frame:last,
      frames:partyBoss.frames,cues:partyBoss.state.events,
    }:fight&&last?{
      id:fight.id,featureId:fight.encounter.featureId,
      x:fight.encounter.x,z:fight.encounter.z,
      actors:fight.encounter.options.actors,frame:last,frames:fight.frames,
      cues:fight.state.events,
    }:null,
  };
}
