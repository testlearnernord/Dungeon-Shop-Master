import test from "node:test";
import assert from "node:assert/strict";
import {GameStore} from "../../src/game/gameStore.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "../../src/game/liveDungeonRuntime.ts";
import {selectLiveFloorSpectatorFrame} from "../../src/game/liveFloorSpectator.ts";
import {resolveDungeonSite} from "../../src/game/dungeonRegeneration.ts";
import {advanceDungeonMonsterWorld} from "../../src/game/dungeonMonsterWorld.ts";
import {createGameState,type GameState} from "../../src/game/gameState.ts";
import {generateExpeditionLayout,dungeonNeighbors,dungeonShortestPath} from "../../src/game/dungeonLayout.ts";
import {advanceSpatialDungeonPartyStep,emptySpatialDungeonWorld} from "../../src/game/spatialDungeonExploration.ts";
import {recordFallenHeroes,recoverFallenAt} from "../../src/game/fallenHeroes.ts";
import {surveyorPlanSource,type SurveyorPlan} from "../../src/game/dungeonDiscovery.ts";
import {parseSave,serializeSave} from "../../src/game/campaignSave.ts";
import {liveFloorFeatureIdentity} from "../../src/game/liveFloorFeatureIdentity.ts";

function fixture(){
  const state=createGameState(7351),layout=generateExpeditionLayout(state.seed,1);
  const trap=layout.features.find(f=>f.kind==="trap"&&
    dungeonNeighbors(layout,f).some(p=>!layout.features.some(q=>q.x===p.x&&q.z===p.z)))!;
  const at=dungeonNeighbors(layout,trap).find(p=>!layout.features.some(q=>q.x===p.x&&q.z===p.z))!;
  const visited=[...new Set(dungeonShortestPath(layout,layout.entrance,at)
    .map(p=>p.z*layout.width+p.x).concat(layout.entrance.z*layout.width+layout.entrance.x,at.z*layout.width+at.x))];
  const hero={...state.adventurers[0],status:"exploring" as const,floor:1 as const,
    shopStayDays:0,health:1,equipment:{weapon:null,armor:null},gold:19,
    inventory:{bread:0,healing:0,finds:{"iron-ore":3}}};
  const world={...emptySpatialDungeonWorld(),heroes:[{heroId:hero.id,x:at.x,z:at.z,visited}]};
  const result=advanceSpatialDungeonPartyStep([hero],world,state.seed,1,
    new Set([hero.id]),{tacticalStep:trap});
  const dead=result.ticks[0].adventurer;
  assert.equal(dead.status,"dead");
  const fallen=recordFallenHeroes([],result,1);
  assert.deepEqual(fallen,[{heroId:hero.id,floor:1,x:trap.x,z:trap.z,day:1}]);
  return {state,trap,at,layout,result,dead,fallen};
}

test("actual fatal trap leaves a permanent body independent of replay retention",()=>{
  const {state,result,dead,fallen}=fixture();
  assert.strictEqual(recordFallenHeroes(fallen,result,1),fallen);
  assert.equal(result.world.heroes.some(h=>h.heroId===dead.id),false);
  const saved:GameState={...state,fallenHeroes:fallen,
    adventurers:state.adventurers.map(h=>h.id===dead.id?dead:h),
    dungeonWorlds:[{floor:1,world:result.world}]};
  assert.deepEqual(parseSave(serializeSave(saved)),saved);
  const forged=JSON.parse(serializeSave(saved));
  forged.payload.fallenHeroes.push(forged.payload.fallenHeroes[0]);
  assert.throws(()=>parseSave(JSON.stringify(forged)),/fallenHeroes/);
  assert.notEqual(liveFloorFeatureIdentity({resolved:[]}),
    liveFloorFeatureIdentity({resolved:[],fallen}));
});

test("recovery requires the same physical tile, transfers existing ownership only once",()=>{
  const {state,trap,dead,fallen}=fixture();
  const hero={...state.adventurers[1],status:"exploring" as const,floor:1 as const,
    shopStayDays:0};
  const roster=new Map([[dead.id,dead],[hero.id,hero]]);
  const plan:SurveyorPlan={...surveyorPlanSource(state.seed),status:"carried",
    heroId:dead.id,cycle:0,foundDay:1};
  const distant=recoverFallenAt(fallen,roster,hero,{x:trap.x+1,z:trap.z},plan);
  assert.strictEqual(distant.hero,hero);assert.strictEqual(distant.plan,plan);
  const recovered=recoverFallenAt(fallen,roster,hero,trap,plan);
  assert.equal(recovered.hero.gold,hero.gold+dead.gold);
  assert.equal(recovered.hero.inventory.finds?.["iron-ore"],3);
  assert.equal(recovered.deceased[0].gold,0);
  assert.equal(recovered.deceased[0].inventory.finds?.["iron-ore"],undefined);
  assert.equal(recovered.plan?.heroId,hero.id);
  roster.set(dead.id,recovered.deceased[0]);
  const again=recoverFallenAt(fallen,roster,recovered.hero,trap,recovered.plan);
  assert.strictEqual(again.hero,recovered.hero);
  assert.strictEqual(again.plan,recovered.plan);
  assert.equal(again.deceased.length,0);
});

test("scheduled LIVE movement recovers a genuine fallen hero and leaves the body visible",()=>{
  const {state,trap,at,layout,result,dead,fallen}=fixture();
  const survivor={...state.adventurers.find(h=>h.id!==dead.id)!,
    floor:1 as const,status:"exploring" as const,shopStayDays:0};
  // A remains-recovery fixture must not compete with an unclaimed chest
  // or another active site under the actual resource-goal policy.
  const siteCycles=layout.features.reduce((sites,feature)=>resolveDungeonSite(sites,feature.id,1),
    [...(result.world.siteCycles??[])]);
  const world={...result.world,monsters:[],siteCycles,
    resolvedFeatureIds:layout.features.map(f=>f.id),
    heroes:[{heroId:survivor.id,x:at.x,z:at.z,visited:layout.tiles.flatMap((tile,i)=>
      tile!=="wall"&&i!==trap.z*layout.width+trap.x?[i]:[])}]};
  const initial:GameState={...state,fallenHeroes:fallen,
    adventurers:state.adventurers.map(h=>h.id===dead.id?dead:h.id===survivor.id?survivor:
      {...h,floor:"shop",status:"at-shop",shopStayDays:0}),
    dungeonWorlds:[{floor:1,world}]};
  const store=new GameStore(initial);
  store.enableLiveDungeon();
  store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  const position=store.state.dungeonWorlds.find(w=>w.floor===1)?.world.heroes.find(h=>h.heroId===survivor.id);
  assert.equal(position?.x,trap.x);
  assert.equal(position?.z,trap.z);
  assert.equal(store.state.adventurers.find(h=>h.id===survivor.id)?.gold,survivor.gold);
  assert.equal(selectLiveFloorSpectatorFrame(store.state,1)?.heroes.find(h=>h.id===survivor.id)?.activity,"looting");
  const checkpoint=parseSave(serializeSave(store.state));
  assert.deepEqual(checkpoint,store.state);
  const resumed=new GameStore(checkpoint);
  store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  resumed.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  assert.deepEqual(resumed.state,store.state);
  assert.equal(store.state.adventurers.find(h=>h.id===survivor.id)?.gold,survivor.gold);
  const held=store.state.dungeonWorlds.find(w=>w.floor===1)?.world.heroes.find(h=>h.heroId===survivor.id);
  assert.equal(held?.x,trap.x);assert.equal(held?.z,trap.z);
  store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  resumed.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  assert.deepEqual(resumed.state,store.state);
  const recovered=store.state.adventurers.find(h=>h.id===survivor.id)!;
  assert.equal(recovered.gold,survivor.gold+dead.gold);
  assert.equal(recovered.inventory.finds?.["iron-ore"],3);
  assert.equal(store.state.adventurers.find(h=>h.id===dead.id)?.gold,0);
  assert.deepEqual(store.state.fallenHeroes,fallen);
  assert.deepEqual(selectLiveFloorSpectatorFrame(store.state,1)?.fallen,fallen);
  assert.deepEqual(parseSave(serializeSave(store.state)),store.state);
});

test("fallen equipment and supplies conserve ownership in carried finds",()=>{
  const {state,trap,dead,fallen}=fixture();
  const donor={...dead,role:"tank" as const,equipment:{weapon:"Forged Sword & Shield",armor:"Ghoul Leather Vest"},
    inventory:{...dead.inventory,bread:4,healing:2}};
  const tank={...state.adventurers[1],role:"tank" as const,status:"exploring" as const,floor:1 as const,
    equipment:{weapon:"Iron Sword",armor:"Leather Vest"},inventory:{bread:1,healing:0}};
  const roster=new Map([[donor.id,donor]]);
  const first=recoverFallenAt(fallen,roster,tank,trap,null);
  assert.deepEqual(first.hero.equipment,donor.equipment);
  assert.deepEqual(first.deceased[0].equipment,{weapon:null,armor:null});
  assert.equal(first.hero.inventory.finds?.["iron-sword"],1);
  assert.equal(first.hero.inventory.finds?.["leather-vest"],1);
  assert.equal(first.hero.inventory.bread,2);
  assert.equal(first.hero.inventory.healing,1);
  assert.equal(first.deceased[0].inventory.bread,3);
  assert.equal(first.deceased[0].inventory.healing,1);
  roster.set(donor.id,first.deceased[0]);
  const again=recoverFallenAt(fallen,roster,first.hero,trap,null);
  assert.strictEqual(again.hero,first.hero);
  assert.equal(again.deceased.length,0);
  const healer={...tank,role:"healer" as const,equipment:{weapon:"Staff",armor:null}};
  const next=recoverFallenAt(fallen,new Map([[donor.id,donor]]),healer,trap,null);
  assert.equal(next.hero.equipment.weapon,"Staff");
  assert.equal(next.hero.equipment.armor,"Ghoul Leather Vest");
  assert.equal(next.hero.inventory.finds?.["forged-sword-shield"],1);
  assert.equal(next.deceased[0].equipment.weapon,null);
  assert.equal(next.deceased[0].equipment.armor,null);
});

test("exclusive search rejects a second hero and recovers excess owned healing from finds",()=>{
  const {state,trap,dead,fallen}=fixture();
  const hero={...state.adventurers[1],status:"exploring" as const,floor:1 as const,
    inventory:{bread:0,healing:0}};
  const other={...hero,id:state.adventurers[2].id};
  const donor={...dead,inventory:{bread:0,healing:0,finds:{bread:3,"healing-herb":2}}};
  const locked=fallen.map(b=>({...b,search:{heroId:hero.id,startedTick:50}}));
  const roster=new Map([[donor.id,donor]]);
  assert.strictEqual(recoverFallenAt(locked,roster,other,trap,null).hero,other);
  const recovered=recoverFallenAt(locked,roster,hero,trap,null);
  assert.equal(recovered.hero.inventory.bread,2);
  assert.equal(recovered.hero.inventory.healing,1);
  assert.equal(recovered.deceased[0].inventory.finds?.bread,1);
  assert.equal(recovered.deceased[0].inventory.finds?.["healing-herb"],1);
});

test("monster contact at the exact completion tick interrupts recovery before any transfer",()=>{
  const {state,trap,at,layout,result,dead,fallen}=fixture();
  const survivor={...state.adventurers.find(h=>h.id!==dead.id)!,
    floor:1 as const,status:"exploring" as const,shopStayDays:0};
  const generated=advanceDungeonMonsterWorld(result.world,layout,1,0);
  const pack=generated.monsters?.[0];
  assert(pack);
  const others=layout.features.filter(f=>f.kind==="monster"&&f.id!==pack.id);
  const siteCycles=others.reduce((sites,feature)=>resolveDungeonSite(sites,feature.id,1),
    [...(result.world.siteCycles??[])]);
  const world={...generated,siteCycles,
    resolvedFeatureIds:[...result.world.resolvedFeatureIds,...others.map(f=>f.id)],
    heroes:[{heroId:survivor.id,x:trap.x,z:trap.z,
      visited:[...new Set(dungeonShortestPath(layout,layout.entrance,trap)
        .map(p=>p.z*layout.width+p.x).concat(trap.z*layout.width+trap.x))]}],
    monsters:[{...pack,x:at.x,z:at.z,lastMoveTick:0,mode:"CHASING" as const,
      target:{x:trap.x,z:trap.z},targetHeroId:survivor.id,
      lastKnown:{x:trap.x,z:trap.z},lastSeenTick:0,lostSightChecks:0}]};
  const initial:GameState={...state,
    fallenHeroes:fallen.map(b=>({...b,search:{heroId:survivor.id,startedTick:0}})),
    adventurers:state.adventurers.map(h=>h.id===dead.id?dead:h.id===survivor.id?survivor:
      {...h,floor:"shop",status:"at-shop",shopStayDays:0}),
    dungeonWorlds:[{floor:1,world}]};
  const store=new GameStore(initial);
  store.enableLiveDungeon();
  store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  assert.equal(store.state.fallenHeroes[0].search?.heroId,survivor.id);
  assert.equal(store.state.adventurers.find(h=>h.id===dead.id)?.gold,dead.gold);
  store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  assert(store.state.liveDungeon.combats.some(c=>c.heroIds.includes(survivor.id)&&
    c.encounter.featureId===pack.id&&c.startedTick===100));
  assert.equal(store.state.fallenHeroes[0].search,undefined);
  assert.equal(store.state.adventurers.find(h=>h.id===dead.id)?.gold,dead.gold);
  assert.equal(store.state.adventurers.find(h=>h.id===survivor.id)?.gold,survivor.gold);
  assert.deepEqual(parseSave(serializeSave(store.state)),store.state);
});


test("a plan-only body transfers its unique ownership without manufacturing ordinary loot",()=>{
  const {state,trap,dead,fallen}=fixture();
  const donor={...dead,gold:0,equipment:{weapon:null,armor:null},inventory:{bread:0,healing:0}};
  const hero={...state.adventurers[1],status:"exploring" as const,floor:1 as const};
  const plan:SurveyorPlan={...surveyorPlanSource(state.seed),status:"carried",heroId:dead.id,cycle:0,foundDay:1};
  const roster=new Map([[donor.id,donor]]);
  const recovered=recoverFallenAt(fallen,roster,hero,trap,plan);
  assert.strictEqual(recovered.hero,hero);
  assert.equal(recovered.deceased.length,0);
  assert.equal(recovered.plan?.heroId,hero.id);
  const second=recoverFallenAt(fallen,roster,hero,trap,recovered.plan);
  assert.strictEqual(second.plan,recovered.plan);
  assert.strictEqual(second.hero,hero);
  // The same old body cannot transfer the plan after a real fallback chest did.
  const otherOwner={...plan,heroId:state.adventurers[2].id,cycle:1,foundDay:13};
  assert.strictEqual(recoverFallenAt(fallen,roster,hero,trap,otherOwner).plan,otherOwner);
});
