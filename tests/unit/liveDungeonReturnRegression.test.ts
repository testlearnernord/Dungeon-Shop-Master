import assert from "node:assert/strict";
import test from "node:test";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {dungeonExploredSight} from "../../src/game/heroPerception.ts";
import {generateExpeditionLayout,dungeonDownStair,dungeonNeighbors}
  from "../../src/game/dungeonLayout.ts";
import {chooseKnownReturnStep,chooseKnownRouteStep,chooseKnownSurveyTarget,chooseDungeonTravelStep,emptySpatialDungeonWorld}
  from "../../src/game/spatialDungeonExploration.ts";

test("seed 9321: climbing from below can discover a real portal route without fake map knowledge",()=>{
  const seed=9321,floor=2;
  const layout=generateExpeditionLayout(seed,floor);
  const down=dungeonDownStair(layout);
  const index=(p:{x:number;z:number})=>p.z*layout.width+p.x;
  let current={...down};
  const visited=[index(current)];
  assert.notDeepEqual(current,layout.entrance);
  assert.equal(chooseKnownRouteStep(layout,{heroId:"test",...current,visited},
    layout.entrance),null,"The floor's upper portal is initially UNKNOWN.");
  const initial=createGameState(seed);
  const hero=initial.adventurers[3];
  const state={...initial,
    adventurers:initial.adventurers.map(h=>h.id===hero.id?{
      ...h,floor:2 as const,status:"exploring" as const}:h),
    dungeonWorlds:[{floor:2 as const,world:{
      ...emptySpatialDungeonWorld(),heroes:[{heroId:hero.id,...current,visited:[...visited]}],
    }}],
  };
  assert.deepEqual(parseSave(JSON.stringify(createSave(state))),state,
    "Legitimate arrival via lower stair must be saveable without inventing entrance knowledge.");
  // The hero can see only adjacent open cells and his actually visited path,
  // not the unknown shortest path through hidden rooms.
  for(let step=0;step<layout.width*layout.height*3;step++){
    if(index(current)===index(layout.entrance))break;
    const before={heroId:hero.id,...current,visited:[...visited]};
    const next=chooseKnownReturnStep(layout,before);
    assert(next,"A physical return must never teleport or vanish.");
    assert.deepEqual(chooseKnownReturnStep(layout,before),next);
    assert(dungeonNeighbors(layout,current).some(p=>p.x===next.x&&p.z===next.z),
      "Every return movement must cross exactly one real, connected edge.");
    current=next;
    if(!visited.includes(index(current)))visited.push(index(current));
  }
  assert.deepEqual(current,layout.entrance,"Connected exploration ultimately discovers the real portal.");
  assert.equal(chooseKnownReturnStep(layout,{
    heroId:hero.id,...current,visited}),null);
  const forged=structuredClone(createSave(state));
  const saved=forged.payload.dungeonWorlds![0].world.heroes[0] as
    {x:number;z:number;visited:number[]};
  const other=dungeonNeighbors(layout,down)[0];
  saved.x=other.x;saved.z=other.z;saved.visited=[index(other)];
  assert.throws(()=>parseSave(JSON.stringify(forged)),/entrance or arrival stair/,
    "A random tile without any valid entry anchor remains an invalid save.");
});

test("off-duty heroes consume only their owned medicine, not phantom healing",()=>{
  const first=createGameState(7351,{dailyInflux:0,maxActive:10});
  const hero=first.adventurers[0];
  for(const medicine of [0,1]){
    const wounded={...hero,status:"off-duty" as const,floor:"away" as const,
      offDutyUntilTick:2400,health:hero.stats.maxHealth-20,
      inventory:{...hero.inventory,healing:medicine,bread:0}};
    const store=new GameStore({...first,adventurers:first.adventurers.map(h=>
      h.id===hero.id?wounded:h)});
    store.enableLiveDungeon();
    store.advanceWorldTime(2399);
    assert.deepEqual(store.state.adventurers.find(h=>h.id===hero.id),wounded);
    store.advanceWorldTime(1);
    const returned=store.state.adventurers.find(h=>h.id===hero.id)!;
    assert.equal(returned.status,"exploring");
    assert.equal(returned.health,wounded.health+medicine*18);
    assert.equal(returned.inventory.healing,0);
    assert.equal(store.state.events.filter(e=>e.type==="healed"&&e.adventurerId===hero.id).length,medicine);
    assert.deepEqual(parseSave(JSON.stringify(createSave(store.state))),store.state);
  }
});


test("an exhausted healthy resident re-surveys known rooms and resumes its actual waypoint after reload",()=>{
  const seed=7351,layout=generateExpeditionLayout(seed,1);
  const initial=createGameState(seed,{dailyInflux:0,maxActive:10});
  const old=initial.adventurers.find(h=>h.status==="exploring")!;
  assert(old);
  const weak={...old,floor:1 as const,status:"exploring" as const,
    level:1,xp:0,traits:[],equipment:{weapon:null,armor:null},gold:0,
    inventory:{...old.inventory,healing:0,bread:0}};
  const hero={...weak,health:heroProgression(weak).maxHealth};
  const visited=layout.tiles.flatMap((tile,i)=>tile==="wall"?[]:[i]);
  const start={heroId:hero.id,...layout.entrance,visited};
  const resolved=layout.features.map(f=>f.id);
  const target=chooseKnownSurveyTarget(layout,start);
  assert(target,"Fully observed seeded floor has known room landmarks");
  assert(dungeonExploredSight(layout,visited).has(target.z*layout.width+target.x));
  assert.equal(chooseDungeonTravelStep(layout,[start],new Set(resolved),{deferCombat:true}),null);
  const expected=chooseDungeonTravelStep(layout,[start],new Set(resolved),
    {deferCombat:true,surveyTarget:target});
  assert(expected&&dungeonNeighbors(layout,start).some(p=>p.x===expected.x&&p.z===expected.z));
  const store=new GameStore({...initial,
    adventurers:initial.adventurers.map(h=>h.id===hero.id?hero:
      {...h,status:"at-shop" as const,floor:"shop" as const,shopStayDays:0}),
    dungeonWorlds:[{floor:1 as const,world:{
      ...emptySpatialDungeonWorld(),monsters:[],resolvedFeatureIds:resolved,heroes:[start],
    }}],
  });
  store.enableLiveDungeon();
  store.advanceWorldTime(50);
  const plan=store.state.liveDungeon.plans.find(p=>p.heroId===hero.id);
  assert.deepEqual(plan?.surveyTarget,target,"Only genuine exhaustion commits the next survey");
  const save=createSave(store.state);
  const resumed=new GameStore(parseSave(JSON.stringify(save)));
  const forged=structuredClone(save);
  Object.assign(forged.payload.liveDungeon.plans.find(p=>p.heroId===hero.id)!,
    {surveyTarget:{x:-1,z:0}});
  assert.throws(()=>parseSave(JSON.stringify(forged)),/surveyTarget/);
  store.advanceWorldTime(50);
  resumed.advanceWorldTime(50);
  assert.deepEqual(store.state,resumed.state);
  const now=store.state.dungeonWorlds.find(w=>w.floor===1)!.world.heroes.find(p=>p.heroId===hero.id)!;
  assert.deepEqual({x:now.x,z:now.z},expected);
  assert.deepEqual(now.visited,visited,"Survey never invents or rewrites walked knowledge");
  assert.equal(store.state.adventurers.find(h=>h.id===hero.id)?.xp,0);
});
