import {galleryLightingPlan,GALLERY_LOCAL_LIGHT_LIMIT} from "../../src/game/galleryLightingPlan.ts";
import {galleryDark,gallerySourceCoverage,generateExpeditionLayout,applyTerrainEdits} from "../../src/game/dungeonLayout.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {createUnlockedGameState as createGameState} from "../galvikFixture.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {parseSave,serializeSave} from "../../src/game/campaignSave.ts";
import {liveExpeditionLayout,dungeonWalkable,dungeonDownStair,dungeonShortestPath,tileAt} from "../../src/game/dungeonLayout.ts";
import {waterDepth} from "../../src/game/floodedHalls.ts";
import {manaAvailable} from "../../src/game/galvikPowers.ts";
import {terrainIntervention} from "../../src/game/terrainIntervention.ts";

const fresh=()=>{const store=new GameStore(createGameState(7351));store.enableLiveDungeon();return store;};
const points=(l:ReturnType<typeof liveExpeditionLayout>)=>l.tiles.map((_,i)=>({x:i%l.width,z:Math.floor(i/l.width)}));
const restore=(store:GameStore)=>assert.deepEqual(parseSave(serializeSave(store.state)),store.state);
test("Wallshaper raises then removes a real dividing wall, spends once per valid action",()=>{
  const store=fresh(),l=liveExpeditionLayout(store.state,1);
  const p=points(l).find(p=>tileAt(l,p.x,p.z)!=="wall"&&terrainIntervention(store.state,1,"wall",p,true).action&&
    terrainIntervention(terrainIntervention(store.state,1,"wall",p,true).state,1,"wall",p,false).action)!;
  assert(p);
  store.castTerrain(1,"wall",p,true);
  assert.equal(tileAt(liveExpeditionLayout(store.state,1),p.x,p.z),"wall");
  assert.equal(manaAvailable(store.state),90);
  restore(store);
  store.castTerrain(1,"wall",p,false);
  assert.notEqual(tileAt(liveExpeditionLayout(store.state,1),p.x,p.z),"wall");
  assert.equal(manaAvailable(store.state),70);
  restore(store);
});
test("Tideweaver paints both water depths and restores dry ground, paths survive",()=>{
  const store=fresh(),l=liveExpeditionLayout(store.state,2);
  const p=points(l).find(p=>waterDepth(l,p)===0&&terrainIntervention(store.state,2,"water",p,false).action&&
    terrainIntervention(terrainIntervention(store.state,2,"water",p,false).state,2,"water",p,false).action)!;
  assert(p);
  store.castTerrain(2,"water",p,false);
  assert.equal(waterDepth(liveExpeditionLayout(store.state,2),p),1);
  assert(dungeonWalkable(liveExpeditionLayout(store.state,2),p));
  store.castTerrain(2,"water",p,false);
  let flooded=liveExpeditionLayout(store.state,2);
  assert.equal(waterDepth(flooded,p),2);
  assert(!dungeonWalkable(flooded,p));
  assert(dungeonShortestPath(flooded,flooded.entrance,dungeonDownStair(flooded)).length);
  assert.equal(manaAvailable(store.state),90);
  restore(store);
  const previous=store.state;store.castTerrain(2,"water",p,false);assert.equal(store.state,previous);
  store.castTerrain(2,"water",p,true);store.castTerrain(2,"water",p,true);
  assert.equal(waterDepth(liveExpeditionLayout(store.state,2),p),0);
  assert.equal(manaAvailable(store.state),80);
  restore(store);
});
test("Lightweaver adds a local light, not a global timed reveal; extinguish reverses it",()=>{
  const store=fresh(),l=liveExpeditionLayout(store.state,3);
  const p=points(l).find(p=>l.gallery!.dark[p.z*l.width+p.x]&&
    terrainIntervention(store.state,3,"light",p,false).action)!;
  assert(p);
  const cell=p.z*l.width+p.x;
  store.castTerrain(3,"light",p,false);
  const lit=liveExpeditionLayout(store.state,3);
  assert(lit.gallery!.sources!.includes(cell));
  assert(!lit.gallery!.dark[cell]);
  assert(lit.gallery!.dark.some(Boolean));
  assert.equal(manaAvailable(store.state),90);
  restore(store);
  const previous=store.state;store.castTerrain(3,"light",p,false);assert.equal(store.state,previous);
  store.castTerrain(3,"light",p,true);
  assert.deepEqual(liveExpeditionLayout(store.state,3).gallery!.dark,l.gallery!.dark);
  assert.equal(manaAvailable(store.state),85);
  restore(store);
});
test("Protected stairs, outer ring, wrong floor and insufficient mana are no-ops",()=>{
  const store=fresh(),l=liveExpeditionLayout(store.state,2),before=store.state;
  store.castTerrain(2,"water",l.entrance,false);
  store.castTerrain(2,"water",{x:0,z:0},false);
  store.castTerrain(2,"wall",{x:1,z:1},false);
  assert.equal(store.state,before);
  const poor=new GameStore({...before,galvik:{...before.galvik,spent:100}});
  assert.equal(poor.state,terrainIntervention(poor.state,3,"light",liveExpeditionLayout(poor.state,3).entrance,false).state);
});

test("gallery render batches keep actual connected light masks and bounded light lists",()=>{
  for(const seed of [1,42,7351,2026]){
    const base=generateExpeditionLayout(seed,3);
    const plan=galleryLightingPlan(base);
    assert(base.gallery!.dark.some(Boolean));
    for(let i=0;i<base.tiles.length;i++){
      const assigned=plan.get(i)??[];
      assert(assigned.length<=GALLERY_LOCAL_LIGHT_LIMIT);
      if(base.tiles[i]!=="wall"){
        assert.equal(assigned.length===0,base.gallery!.dark[i]);
        for(const source of assigned)assert(gallerySourceCoverage(base,source).has(i));
      }
    }
    const target=base.gallery!.dark.findIndex(Boolean);
    const lit=applyTerrainEdits(base,[{cell:target,value:1}]);
    assert(galleryLightingPlan(lit).get(target)?.includes(target));
    assert.deepEqual(galleryLightingPlan(applyTerrainEdits(base,[{cell:target,value:0}])),plan);
  }
  assert.equal(galleryLightingPlan(generateExpeditionLayout(1,2)).size,0);
});

import {dungeonNeighbors} from "../../src/game/dungeonLayout.ts";
import {emptySpatialDungeonWorld,prepareSpatialDungeonCombat} from "../../src/game/spatialDungeonExploration.ts";
import {DUNGEON_STEP_INTERVAL_TICKS,LIVE_COMBAT_INTERVAL_TICKS} from "../../src/game/liveDungeonRuntime.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {dungeonWorldAt} from "../../src/game/dungeonWorldState.ts";

// Real contact through the ordinary world clock. No synthesized combat or
// fabricated actor/HP state, and no advance of the motor during the cast.
function fightingFloor(floor:1|2|3,submergeEscape=false):GameStore {
  const initial=createGameState(7351),map=liveExpeditionLayout(initial,floor);
  const monster=map.features.find(f=>f.kind==="monster"&&dungeonNeighbors(map,f).length)!;
  assert(monster);
  const approach=dungeonNeighbors(map,monster)[0];
  const target=monster.z*map.width+monster.x;
  const hero=initial.adventurers.find(h=>h.status==="exploring")!;
  const armed={...hero,floor,level:5,xp:400,role:"tank" as const,equipment:{weapon:"Forged Sword & Shield" as const,armor:"Ghoul Leather Vest" as const},
    traits:["brave","quiet","stubborn"] as const};
  const store=new GameStore({...initial,adventurers:initial.adventurers.map(h=>h.id===hero.id?
    {...armed,health:heroProgression(armed).maxHealth}:{...h,status:"at-shop" as const,floor:"shop" as const,shopStayDays:0}),
    dungeonWorlds:[{floor,world:{...emptySpatialDungeonWorld(),resolvedFeatureIds:map.features.filter(f=>f.id!==monster.id).map(f=>f.id),
      heroes:[{heroId:hero.id,...approach,visited:points(map).flatMap((p,i)=>dungeonWalkable(map,p)&&i!==target?[i]:[])}]}}]});
  store.enableLiveDungeon();
  if(submergeEscape){
    assert.equal(floor,2);
    const alternate=dungeonNeighbors(map,monster).filter(p=>p.x!==approach.x||p.z!==approach.z).find(p=>{
      let result=terrainIntervention(store.state,2,"water",p,false);
      if(waterDepth(map,p)===0&&result.action)result=terrainIntervention(result.state,2,"water",p,false);
      return result.action;
    });
    assert(alternate,"Fixture needs a second floodable edge");
    if(waterDepth(map,alternate)===0)assert(store.castTerrain(2,"water",alternate,false).action);
    assert(store.castTerrain(2,"water",alternate,false).action);
  }
  for(let i=0;i<8&&!store.state.liveDungeon.combats.length;i++)store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  assert(store.state.liveDungeon.combats.length,"Expected a real fight on Floor "+floor);
  restore(store);
  return store;
}
function assertUnchangedFight(store:GameStore,before:GameStore["state"]){
  assert.equal(store.state.liveDungeon.combats,before.liveDungeon.combats);
  assert.equal(store.state.worldClock,before.worldClock);
  assert.equal(store.state.adventurers,before.adventurers);
  restore(store);
}
for(const [floor,brush] of [[1,"wall"],[2,"water"],[3,"light"]] as const){
  test("Active Floor "+floor+" combat does not prevent "+brush+" casts or save/load",()=>{
    const store=fightingFloor(floor);
    const before=store.state,layout=liveExpeditionLayout(before,floor),fight=before.liveDungeon.combats[0];
    const contact=fight.encounter;
    const legal=points(layout).filter(p=>
      terrainIntervention(before,floor,brush,p,false).action);
    // Prefer a local tile so this also exercises the original arena footprint.
    const distance=(p:{x:number;z:number})=>Math.max(Math.abs(p.x-contact.x),Math.abs(p.z-contact.z));
    const point=legal.sort((a,b)=>distance(a)-distance(b))[0];
    assert(point,"A cast must be possible on the fighting floor");
    const result=store.castTerrain(floor,brush,point,false);
    assert(result.action);
    assert.equal(manaAvailable(store.state),manaAvailable(before)-result.cost!);
    assertUnchangedFight(store,before);
    const resumed=new GameStore(parseSave(serializeSave(store.state)));
    for(let i=0;i<240&&store.state.liveDungeon.combats.some(c=>c.id===fight.id);i++){
      store.advanceWorldTime(LIVE_COMBAT_INTERVAL_TICKS);
      resumed.advanceWorldTime(LIVE_COMBAT_INTERVAL_TICKS);
    }
    assert(!store.state.liveDungeon.combats.some(c=>c.id===fight.id),"The original fight must settle");
    assert.deepEqual(resumed.state,store.state);
    restore(store);
  });
}
test("Light and shallow water work on the encounter itself; deep water cannot bury the engaged party",()=>{
  const wet=fightingFloor(2),contact=wet.state.liveDungeon.combats[0].encounter;
  const layout=liveExpeditionLayout(wet.state,2);
  if(waterDepth(layout,contact)===0)assert.equal(wet.castTerrain(2,"water",contact,false).action,"water-rise");
  const before=wet.state;
  assert.equal(wet.castTerrain(2,"water",contact,false).action,undefined);
  assert.equal(wet.state,before);
  assert.equal(wet.castTerrain(2,"water",contact,true).action,"water-drain");
  assertUnchangedFight(wet,before);
  const lit=fightingFloor(3),at=lit.state.liveDungeon.combats[0].encounter,prior=lit.state;
  const map=liveExpeditionLayout(prior,3);
  const source=map.gallery!.sources!.includes(at.z*map.width+at.x);
  assert(lit.castTerrain(3,"light",at,source).action);
  assertUnchangedFight(lit,prior);
  assert(lit.castTerrain(3,"light",at,!source).action);
  assertUnchangedFight(lit,prior);
});

test("A topology change that would alter arena spawn formation retains the real checkpoint",()=>{
  const store=fightingFloor(2),before=store.state,fight=before.liveDungeon.combats[0],at=fight.encounter;
  const layout=liveExpeditionLayout(before,2),pack=dungeonWorldAt(before.dungeonWorlds,2).monsters!.find(m=>m.id===at.featureId)!;
  const party=fight.heroIds.map(id=>before.adventurers.find(h=>h.id===id)!);
  const feature={...layout.features.find(f=>f.id===at.featureId)!,x:at.x,z:at.z};
  const reconstruct=(state:GameStore["state"])=>{
    const current=liveExpeditionLayout(state,2);
    return prepareSpatialDungeonCombat(party,feature,current.seed,current,fight.arrivals[0].steps[0],
      at.siteCycle,true,"current",pack.packHp,pack.packXp).options;
  };
  assert.deepEqual(reconstruct(before),at.options);
  const candidate=points(layout).filter(p=>Math.max(Math.abs(at.x-p.x),Math.abs(at.z-p.z))<=3).find(p=>{
    const depth=waterDepth(layout,p),reverse=depth===2;
    let next=terrainIntervention(before,2,"water",p,reverse);
    if(!next.action)return false;
    if(depth===0)next=terrainIntervention(next.state,2,"water",p,false);
    return !!next.action&&JSON.stringify(reconstruct(next.state))!==JSON.stringify(at.options);
  });
  assert(candidate,"Fixture must change actual arena spawn selection if reconstructed from today's grid");
  const depth=waterDepth(layout,candidate);
  assert(store.castTerrain(2,"water",candidate,depth===2).action);
  if(depth===0)assert(store.castTerrain(2,"water",candidate,false).action);
  assert.notDeepEqual(reconstruct(store.state),at.options);
  assertUnchangedFight(store,before);
  const saved=JSON.parse(serializeSave(store.state));
  saved.payload.liveDungeon.combats[0].encounter.options.actors[0].damage+=100;
  assert.throws(()=>parseSave(JSON.stringify(saved)),/options/);
});

test("An authored seal can open during an active fight, without invalidating the checkpoint",()=>{
  const store=fightingFloor(1),before=store.state;
  const seal=liveExpeditionLayout(before,1).pilot!.walls.find(w=>w.id==="relic-seal")!;
  assert.equal(store.castTerrain(1,"wall",seal,false).action,"wall-break");
  assert(liveExpeditionLayout(store.state,1).features.some(f=>f.id==="relic-forgotten-crystal"));
  assertUnchangedFight(store,before);
});

import {spatialRetreatDestination,settleSpatialDungeonCombat} from "../../src/game/spatialDungeonExploration.ts";
import {captureGroupCombatFrame,groupCombatReplayFromFrames} from "../../src/game/groupCombat.ts";
import {combatRetreatExits} from "../../src/game/combatRetreat.ts";
test("Settlement through a newly drained exit records passable terrain without rewriting the saved approach",()=>{
  const store=fightingFloor(2,true),fight=store.state.liveDungeon.combats[0],at=fight.encounter;
  const before=store.state,map=liveExpeditionLayout(before,2);
  const world=dungeonWorldAt(before.dungeonWorlds,2);
  const exit=combatRetreatExits(fight.state.bounds).find(e=>(e.x===0)!==(e.z===0)&&
    waterDepth(map,{x:at.x+Math.sign(e.x),z:at.z+Math.sign(e.z)})===2);
  assert(exit,"Fixture needs a naturally submerged cardinal exit");
  const point={x:at.x+Math.sign(exit.x),z:at.z+Math.sign(exit.z)};
  assert.equal(spatialRetreatDestination(map,world,at,exit),null);
  assert.equal(store.castTerrain(2,"water",point,true).action,"water-drain");
  assertUnchangedFight(store,before);
  const current=liveExpeditionLayout(store.state,2),updated=dungeonWorldAt(store.state.dungeonWorlds,2);
  assert.deepEqual(spatialRetreatDestination(current,updated,at,exit),point);
  // Controlled settlement fixture from an authentic active reservation. The
  // retreat policy itself is covered by the real combat motor tests.
  const final=structuredClone(fight.state);
  final.retreat=exit;final.outcome="retreat";final.time=1;
  const recording=groupCombatReplayFromFrames(at.options,final,[...fight.frames,captureGroupCombatFrame(final)]);
  const party=fight.heroIds.map(id=>before.adventurers.find(h=>h.id===id)!);
  const settled=settleSpatialDungeonCombat(party,updated,before.day,at,final,recording,
    fight.arrivals,before.seed,point,before.worldClock.tick);
  assert.equal(waterDepth(map,point),2);
  for(const item of settled.ticks){
    assert.deepEqual(item.replay.steps.at(-1),{...point,t:fight.arrivals[0].steps.at(-1)!.t+.2,action:"walk",hp:item.adventurer.health});
    const recorded=generateExpeditionLayout(before.seed,2,item.replay.openedWalls,false,false,item.replay.terrain);
    assert(dungeonWalkable(recorded,point));
    assert.deepEqual(settled.world.heroes.find(h=>h.heroId===item.adventurer.id)?.x,point.x);
  }
  assert.equal(waterDepth(generateExpeditionLayout(before.seed,2,fight.arrivals[0].openedWalls,false,false,fight.arrivals[0].terrain),point),2);
});

test("Lightweaver restores normal attack recovery in the same live fight, including after reload",()=>{
  const dark=fightingFloor(3),fight=dark.state.liveDungeon.combats[0],at=fight.encounter;
  const map=liveExpeditionLayout(dark.state,3),cell=at.z*map.width+at.x;
  for(const source of map.gallery!.sources!){
    if(gallerySourceCoverage(map,source).has(cell)){
      assert(dark.castTerrain(3,"light",{x:source%map.width,z:Math.floor(source/map.width)},true).action);
    }
  }
  assert(galleryDark(liveExpeditionLayout(dark.state,3),cell));
  const lit=new GameStore(parseSave(serializeSave(dark.state)));
  assert(lit.castTerrain(3,"light",at,false).action);
  assert(!galleryDark(liveExpeditionLayout(lit.state,3),cell));
  const resumed=new GameStore(parseSave(serializeSave(lit.state)));
  const actor=(store:GameStore)=>store.state.liveDungeon.combats.find(f=>f.id===fight.id)!
    .state.actors.find(a=>a.id===fight.heroIds[0])!;
  assert.deepEqual(actor(lit),actor(dark));
  for(const store of [lit,dark,resumed]){
    for(let i=0;i<3;i++)store.advanceWorldTime(LIVE_COMBAT_INTERVAL_TICKS);
  }
  assert.deepEqual(resumed.state,lit.state);
  assert.equal(actor(dark).phase,"recover");
  assert.equal(actor(lit).phase,"windup");
  assert.equal(actor(lit).attacksStarted,actor(dark).attacksStarted+1);
  restore(dark);
});
