import test from "node:test";
import assert from "node:assert/strict";
import {createUnlockedGameState as createGameState} from "../galvikFixture.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave,serializeSave} from "../../src/game/campaignSave.ts";
import {generateExpeditionLayout,liveExpeditionLayout,dungeonDownStair,dungeonShortestPath,
  dungeonGeometryKey,dungeonWalkable} from "../../src/game/dungeonLayout.ts";
import {chooseKnownRouteStep} from "../../src/game/spatialDungeonExploration.ts";
import {waterDepth,wadingPause} from "../../src/game/floodedHalls.ts";
import {manaAvailable,EBB_TICKS,LUMEN_TICKS} from "../../src/game/galvikPowers.ts";
import {selectLiveFloorSpectatorFrame} from "../../src/game/liveFloorSpectator.ts";

const seed=7351;
test("four of six basin templates per floor, treasure and both banks work without intervention",()=>{
  const variants=new Set<string>(),templates=new Set<string>();
  for(let n=1;n<=128;n++){
    const l=generateExpeditionLayout(n,2),low=generateExpeditionLayout(n,2,[],true);
    assert.deepEqual(l,generateExpeditionLayout(n,2));
    assert.deepEqual(l.tiles,low.tiles);
    assert.notEqual(dungeonGeometryKey(l),dungeonGeometryKey(low));
    assert.equal(new Set(l.rooms.map(r=>r.id)).size,4);
    variants.add(l.rooms.map(r=>r.id+r.x).join());
    for(const r of l.rooms)templates.add(r.id);
    assert.equal(new Set(l.features.map(s=>s.z*l.width+s.x)).size,16);
    const stair=dungeonDownStair(l);
    assert.deepEqual(stair,{x:9,z:15});
    assert.equal(waterDepth(l,l.entrance)+waterDepth(l,stair),0);
    for(const f of l.features){
      assert(dungeonShortestPath(l,l.entrance,f).length);
      if(f.kind==="treasure")assert.equal(waterDepth(l,f),1);
    }
    const dry={...l,tiles:l.tiles.map((t,i)=>l.flood!.depth[i]===2?"wall" as const:t)};
    assert(dungeonShortestPath(dry,dry.entrance,stair).length>0);
    assert(!low.flood!.depth.includes(2));
  }
  assert.equal(variants.size,12);assert.equal(templates.size,6);
  for(const f of [1,3,4,5,6,7,8,9,10])assert.equal(generateExpeditionLayout(seed,f).flood,undefined);
});

test("heroes favor the causeway, then the short sluice at low water, without seeing hidden tiles",()=>{
  const l=generateExpeditionLayout(seed,2),low=generateExpeditionLayout(seed,2,[],true);
  const target=dungeonDownStair(l);
  const p={heroId:"walker",x:9,z:3,visited:l.tiles.flatMap((t,i)=>t==="wall"?[]:[i])};
  assert.deepEqual(chooseKnownRouteStep(l,p,target),{x:8,z:3});
  assert.deepEqual(chooseKnownRouteStep(low,p,target),{x:9,z:4});
  const direct={...p,visited:p.visited.filter(i=>i%l.width===9)};
  assert.equal(chooseKnownRouteStep(l,direct,target),null);
  assert.equal(chooseKnownRouteStep(l,direct,target,new Set([4*l.width+9])),null);
  const middle=l.features.find(f=>f.kind==="treasure")!;
  assert(wadingPause(l,middle,50));
  assert(l.flood!.depth.some((d,i)=>d===2&&!dungeonWalkable(l,{x:i%l.width,z:Math.floor(i/l.width)})));
  assert(!wadingPause(l,middle,100));
  assert(!wadingPause({...l,flood:{...l.flood!,depth:l.flood!.depth.map(()=>0)}},middle,50));
});

test("only successful powers spend mana and Ebb expires on the saved simulation clock",()=>{
  const store=new GameStore(createGameState(seed));
  store.enableLiveDungeon();
  const before=store.state;
  store.castFloodPower(1,"ebb");store.castFloodPower(2,"dredge" as never);
  assert.equal(store.state,before);
  store.castWallbreaker(1,"crypt-shortcut");store.castWallbreaker(1,"crypt-shortcut");
  assert.equal(manaAvailable(store.state),80);
  store.advanceWorldTime(99);store.castFloodPower(2,"ebb");
  assert.equal(manaAvailable(store.state),45);
  const ebb=store.state;
  store.castFloodPower(2,"ebb");
  assert.equal(store.state,ebb);
  assert(liveExpeditionLayout(ebb,2).flood?.lowered);
  store.advanceWorldTime(1);
  assert.equal(manaAvailable(store.state),46);
  const restored=new GameStore(parseSave(serializeSave(store.state)));
  for(const game of [store,restored]){
    game.advanceWorldTime(EBB_TICKS-2);
    assert(liveExpeditionLayout(game.state,2).flood?.lowered);
    game.advanceWorldTime(1);
    assert(!liveExpeditionLayout(game.state,2).flood?.lowered);
  }
  assert.deepEqual(restored.state,store.state);
  const poor=new GameStore({...before,galvik:{...before.galvik,spent:99}});
  const denied=poor.state;
  poor.castFloodPower(2,"ebb");poor.castWallbreaker(1,"relic-seal");
  assert.equal(poor.state,denied);
});

test("flooded chests keep actual hero loot; drying and catching fish never grants forge ore",()=>{
  const g=createGameState(seed),l=generateExpeditionLayout(seed,2);
  const h={...g.adventurers[0],status:"exploring" as const,floor:2 as const};
  const p={x:11,z:4},visited=dungeonShortestPath(l,l.entrance,p).map(q=>q.z*l.width+q.x);
  const world={heroes:[{heroId:h.id,...p,visited}],resolvedFeatureIds:[]};
  const store=new GameStore({...g,adventurers:[h,...g.adventurers.slice(1)],dungeonWorlds:[{floor:2,world}]});
  store.enableLiveDungeon();store.advanceWorldTime(50);
  assert(store.state.dungeonWorlds.find(w=>w.floor===2)!.world.resolvedFeatureIds.includes("treasure-0"));
  assert.equal(Object.hasOwn(store.state.galvik,"salvage"),false);
  assert.equal(selectLiveFloorSpectatorFrame(store.state,2)?.heroes.find(hero=>hero.id===h.id)?.observation?.water,"enter");
  const loot=store.state.adventurers;
  const deposit=l.features.find(f=>f.id==="treasure-0")!;
  store.castTerrain(2,"water",deposit,true);store.castTerrain(2,"water",deposit,true);
  assert.equal(store.state.adventurers,loot);
  assert.equal(manaAvailable(store.state),95);
  const reload=new GameStore(parseSave(serializeSave(store.state)));
  const ore=reload.state.shopEconomy.materialStorage["iron-ore"];
  assert.match(reload.recordCellarCatch(),/Cave fish caught! Total: 1. \+5 mana/);
  assert.equal(manaAvailable(reload.state),100);
  const before=reload.state;
  reload.castFloodPower(2,"dredge" as never);assert.equal(reload.state,before);
  reload.recordCellarCatch();
  assert.equal(reload.state.cellarFishCaught,2);
  assert.equal(manaAvailable(reload.state),100);
  assert.equal(reload.state.shopEconomy.materialStorage["iron-ore"],ore);
});

test("v63 rejects older and malformed campaign data",()=>{
  const save=createSave(createGameState(seed));
  assert.throws(()=>parseSave(JSON.stringify({...save,simulationVersion:62})));
  for(const patch of [{since:1},{spent:-1},{spent:126},{ebbUntil:EBB_TICKS+1},{lumenUntil:LUMEN_TICKS+1},{lumenUntil:-1},{salvage:"pond"},{salvageCell:106}]){
    const payload={...save.payload,galvik:{...save.payload.galvik,...patch}};
    assert.throws(()=>parseSave(JSON.stringify({...save,payload})),/galvik/);
  }
});
