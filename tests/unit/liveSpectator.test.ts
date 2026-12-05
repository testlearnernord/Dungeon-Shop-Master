import assert from "node:assert/strict";
import test from "node:test";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {selectLiveSpectatorFrame} from "../../src/game/liveSpectator.ts";
import {selectLiveBoardHeroes} from "../../src/game/liveBoardProjection.ts";
import {generateExpeditionLayout,dungeonNeighbors}
  from "../../src/game/dungeonLayout.ts";
import {emptySpatialDungeonWorld,prepareSpatialDungeonCombat,type SpatialDungeonReplay} from "../../src/game/spatialDungeonExploration.ts";
import {advanceDungeonMonsterWorld} from "../../src/game/dungeonMonsterWorld.ts";
import {createGroupCombat,captureGroupCombatFrame} from "../../src/game/groupCombat.ts";
import {scheduleWorldEvent} from "../../src/game/worldClock.ts";
import {DUNGEON_STEP_INTERVAL_TICKS,LIVE_COMBAT_INTERVAL_TICKS,LIVE_COMBAT_EVENT_SUBJECT}
  from "../../src/game/liveDungeonRuntime.ts";

test("LIVE spectator is explicit, read-only, fogged and reproducible after reload",()=>{
  const store=new GameStore(createGameState(7351));
  const remote=store.state.adventurers.find(h=>h.status==="exploring"&&h.floor===1)!;
  assert.equal(selectLiveSpectatorFrame(store.state,remote.id),null);
  store.enableLiveDungeon();
  store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  const before=structuredClone(store.state);
  const view=selectLiveSpectatorFrame(store.state,remote.id);
  assert(view);
  assert.equal(view.worldTick,before.worldClock.tick);
  assert.equal(view.floor,1);
  assert.equal(view.heroes.find(h=>h.id===remote.id)?.name,remote.name);
  assert(view.visited.includes(view.z*generateExpeditionLayout(7351,1).width+view.x));
  assert.equal(store.state.worldClock.tick,before.worldClock.tick);
  assert.deepEqual(store.state,before,"Observing must never commit a gameplay mutation");
  const board=selectLiveBoardHeroes(store.state).find(h=>h.id===remote.id)!;
  assert.equal(board.visible,null);
  assert(!("combat" in board),"Ordinary board must not inherit spectator knowledge");
  const copy=parseSave(JSON.stringify(createSave(store.state)));
  assert.deepEqual(selectLiveSpectatorFrame(copy,remote.id),view);
});

test("LIVE combat observation displays only committed frames, never a synthetic result",()=>{
  const initial=createGameState(7351);
  const layout=generateExpeditionLayout(7351,1);
  const monster=layout.features.find(f=>f.kind==="monster"&&
    dungeonNeighbors(layout,f).length>0)!;
  const approach=dungeonNeighbors(layout,monster)[0];
  const monsterIndex=monster.z*layout.width+monster.x;
  const visited=layout.tiles.flatMap((tile,i)=>
    tile!=="wall"&&i!==monsterIndex?[i]:[]);
  const hero=initial.adventurers.find(h=>h.floor===1&&h.status==="exploring")!;
  // This is a spectator contract, not an encounter-selection test.
  // Initialize one controlled, already-engaged checkpoint using the actual
  // encounter factory and 60Hz engine. Advance it through the real scheduler
  // rather than relying on a particular AI decision or fabricating frames.
  const armed={...hero,role:"tank" as const,equipment:{weapon:"Iron Sword",armor:"Leather Vest"},
    traits:["brave","quiet","stubborn"] as const};
  const ready={...armed,health:heroProgression(armed).maxHealth};
  const setup=new GameStore({...initial,adventurers:initial.adventurers.map(h=>h.id===hero.id?ready:
    {...h,status:"at-shop" as const,floor:"shop" as const,shopStayDays:0})});
  setup.enableLiveDungeon();
  setup.advanceWorldTime(1);
  const base=setup.state,tick=base.worldClock.tick;
  const point={x:monster.x,z:monster.z};
  const known=[...visited,monsterIndex];
  const progress={heroId:hero.id,...point,visited:known};
  const world=advanceDungeonMonsterWorld({...emptySpatialDungeonWorld(),heroes:[progress]},
    layout,base.day,tick,[progress],new Set([monster.id]));
  const pack=world.monsters?.find(m=>m.id===monster.id);
  assert(pack?.mode==="ENGAGED");
  const encounter={featureId:monster.id,floor:1 as const,...point,siteCycle:pack.siteCycle,
    ...prepareSpatialDungeonCombat([ready],monster,layout.seed,layout,approach,pack.siteCycle,true,"current",pack.packHp)};
  const arrival:SpatialDungeonReplay={version:1,day:base.day,heroId:hero.id,floor:1,
    appearance:{role:ready.role,equipment:ready.equipment,traits:[...ready.traits]},
    knownAtStart:visited,resolvedAtStart:[],
    steps:[{...approach,t:0,action:"enter",hp:ready.health},
      {...point,t:.1,action:"combat",hp:ready.health,featureId:monster.id}],
    encounters:[],outcome:"exploring"};
  const state=createGroupCombat(encounter.options);
  const before={id:"battle:"+base.day+":"+tick+":1:"+monster.id,startedTick:tick,
    encounter,heroIds:[hero.id],arrivals:[arrival],state,frames:[captureGroupCombatFrame(state)]};
  const store=new GameStore({...base,dungeonWorlds:[{floor:1,world}],
    worldClock:scheduleWorldEvent(base.worldClock,"expedition",tick+LIVE_COMBAT_INTERVAL_TICKS,LIVE_COMBAT_EVENT_SUBJECT),
    liveDungeon:{...base.liveDungeon,combatTick:tick,combats:[before]}});
  const initialCheckpoint=structuredClone(store.state);
  const first=selectLiveSpectatorFrame(store.state,hero.id);
  assert(first?.combat);
  assert.deepEqual(first.combat.frame,before.frames.at(-1));
  assert.equal(first.combat.frames.length,1);
  assert.deepEqual(store.state,initialCheckpoint,"Observer mutated the active checkpoint");
  store.advanceWorldTime(LIVE_COMBAT_INTERVAL_TICKS);
  const after=store.state.liveDungeon.combats.find(f=>f.id===before.id);
  assert(after);
  assert(after.frames.length>before.frames.length,"Real scheduler did not record additional frames");
  const advancedCheckpoint=structuredClone(store.state);
  const watched=selectLiveSpectatorFrame(store.state,hero.id);
  assert(watched?.combat);
  assert.deepEqual(watched.combat.frames,after.frames);
  assert.deepEqual(watched.combat.frame,after.frames.at(-1));
  assert.equal(watched.combat.id,before.id);
  assert.equal(store.state.worldClock.tick,
    tick+LIVE_COMBAT_INTERVAL_TICKS);
  assert.deepEqual(store.state,advancedCheckpoint,"Observer mutated the advanced checkpoint");
  assert.equal(selectLiveBoardHeroes(store.state).find(h=>h.id===hero.id)!.visible,null);
});

test("only a committed and spatially active hero can be watched",()=>{
  const state=createGameState(7351);
  const shop=state.adventurers.find(h=>h.status==="at-shop")!;
  assert.equal(selectLiveSpectatorFrame(state,shop.id),null);
  const store=new GameStore(state);store.enableLiveDungeon();
  assert.equal(selectLiveSpectatorFrame(store.state,shop.id),null);
  assert.equal(selectLiveSpectatorFrame(store.state,"unknown-id"),null);
  const remote=store.state.adventurers.find(h=>h.status==="exploring")!;
  const fake={...store.state,adventurers:store.state.adventurers.map(h=>
    h.id===remote.id?{...h,status:"dead" as const,health:0}:h)};
  assert.equal(selectLiveSpectatorFrame(fake,remote.id),null);
});
