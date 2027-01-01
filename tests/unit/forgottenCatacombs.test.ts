import {hasDungeonLineOfSight,dungeonCurrentSight,dungeonExploredSight} from "../../src/game/heroPerception.ts";
import {chooseKnownRouteStep} from "../../src/game/spatialDungeonExploration.ts";
import type {DungeonLayout} from "../../src/game/dungeonLayout.ts";
import assert from "node:assert/strict";
import test from "node:test";
import {generateExpeditionLayout,generateLegacyFloorOne,generateDungeonLayout,generateLanternGalleries,
  dungeonDownStair,dungeonShortestPath,dungeonNeighbors,tileAt,dungeonRoomCells,
  isPilotSanctuary,previewPilotWallOpening} from "../../src/game/dungeonLayout.ts";
import {dungeonSiteCooldownTicks,resolveDungeonSite,refreshDungeonSites} from "../../src/game/dungeonRegeneration.ts";
import {advanceDungeonMonsterWorld,MONSTER_STEP_TICKS} from "../../src/game/dungeonMonsterWorld.ts";
import {emptySpatialDungeonWorld} from "../../src/game/spatialDungeonExploration.ts";
import {dungeonRoomPurposes} from "../../src/game/dungeonRoomPurpose.ts";
const seed=7351,layout=generateExpeditionLayout(seed,1);
test("Floor 01 selects the authored pilot, old Floor 01 stays explicit legacy",()=>{
  assert.equal(layout.pilot?.id,"forgotten-catacombs");
  assert.deepEqual(layout,generateExpeditionLayout(seed,1));
  assert.equal(generateLegacyFloorOne(seed).features.length,16);
  assert.equal(generateLegacyFloorOne(seed).pilot,undefined);
  const {gallery,...ordinary}=generateExpeditionLayout(seed,3);
  assert.deepEqual(ordinary,generateLanternGalleries(seed));
  assert(gallery);
  assert.equal(ordinary.rooms.length,6);
  assert.deepEqual(generateExpeditionLayout(seed,7),generateDungeonLayout(seed,7));
  assert.equal(layout.rooms.length,5);
  assert(layout.pilot?.sealedRoom);
  assert.equal(layout.features.filter(f=>f.kind==="monster").length,3);
  assert.equal(layout.features.filter(f=>f.kind==="treasure").length,1);
  assert.equal(layout.features.filter(f=>f.kind==="trap").length,0);
  assert.equal(dungeonRoomPurposes(layout).find(p=>p.room.id==="pilot-crypt")?.theme,"crypt");
});
test("Both ordinary routes lead to descent without magic; reserved walls are solid",()=>{
  const down=dungeonDownStair(layout);
  for(const r of layout.rooms)assert(dungeonShortestPath(layout,layout.entrance,r).length);
  for(const site of layout.features)assert(dungeonShortestPath(layout,layout.entrance,site).length);
  const left=layout.rooms.find(r=>r.id==="pilot-crypt")!;
  const right=layout.rooms.find(r=>r.id==="pilot-guardroom")!;
  for(const blocked of [left,right]){
    const tiles=[...layout.tiles];
    for(const p of dungeonRoomCells(layout,blocked))tiles[p.z*layout.width+p.x]="wall";
    assert(dungeonShortestPath({...layout,tiles},layout.entrance,down).length>0);
  }
  assert.equal(tileAt(layout,12,8),"wall");
  assert.equal(tileAt(layout,12,17),"wall");
  assert.equal(tileAt(layout,18,16),"wall");
  const shortcut=previewPilotWallOpening(layout,"crypt-shortcut");
  assert.equal(tileAt(shortcut,12,8),"corridor");
  assert.equal(tileAt(shortcut,18,16),"wall");
  const opened=previewPilotWallOpening(layout,"relic-seal");
  assert.equal(opened.rooms.length,6);
  assert(dungeonShortestPath(opened,layout.entrance,layout.pilot!.sealedRoom).length);
  assert.deepEqual(dungeonDownStair(opened),down);
  assert.equal(tileAt(layout,18,16),"wall");
  // Base walkable topology remains fully connected.
  const seen=new Set<string>(),queue=[layout.entrance];
  for(let i=0;i<queue.length;i++){const p=queue[i],key=p.x+":"+p.z;if(seen.has(key))continue;seen.add(key);queue.push(...dungeonNeighbors(layout,p));}
  assert.equal(seen.size,layout.tiles.filter(t=>t!=="wall").length);
});
test("Pilot spawns three independent single-Ghoul sites, no sanctuary pursuit",()=>{
  let world=emptySpatialDungeonWorld();
  const heroes=[{...layout.entrance,heroId:"newcomer"}];
  for(let tick=0;tick<=12000;tick+=MONSTER_STEP_TICKS){
    world=advanceDungeonMonsterWorld(world,layout,1,tick,heroes);
    assert.equal(world.monsters?.length,3);
    assert(world.monsters?.every(m=>!isPilotSanctuary(layout,m)&&m.targetHeroId!=="newcomer"));
  }
});
test("Only a committed defeat starts staggered 3–5 minute cooldown; ordinary chest 10 minutes",()=>{
  const monster=layout.features.find(f=>f.kind==="monster")!,chest=layout.features.find(f=>f.kind==="treasure")!;
  const delay=dungeonSiteCooldownTicks(layout,monster);
  assert(delay>=3600&&delay<=6000);
  assert.equal(dungeonSiteCooldownTicks(layout,chest),12000);
  const base={heroes:[],resolvedFeatureIds:[monster.id],siteCycles:resolveDungeonSite([],monster.id,1,0)};
  assert(refreshDungeonSites(base,layout,1,delay-1).resolvedFeatureIds.includes(monster.id));
  const renewed=refreshDungeonSites(base,layout,1,delay);
  assert(!renewed.resolvedFeatureIds.includes(monster.id));
  assert.equal(renewed.siteCycles[0].cycle,1);
  assert(refreshDungeonSites({...base,heroes:[monster]},layout,1,delay).resolvedFeatureIds.includes(monster.id));
});

test("Committed wall overlay and a unique site use the same path graph",()=>{
  const opened=generateExpeditionLayout(seed,1,["relic-seal"]);
  assert(dungeonShortestPath(opened,opened.entrance,opened.pilot!.sealedRoom).length);
  const relic=opened.features.find(f=>f.subtype==="unique-relic")!;
  assert(relic);
  const settled={heroes:[],resolvedFeatureIds:[relic.id],siteCycles:resolveDungeonSite([],relic.id,1,0)};
  assert(refreshDungeonSites(settled,opened,1,28000).resolvedFeatureIds.includes(relic.id));
});

import {monsterLevel,monsterXpAwards,monsterRewardGold} from "../../src/game/monsterProgression.ts";
import {ghoulSiteCombatProfile} from "../../src/game/ghoulPack.ts";
import {rollProgressionBonusLoot} from "../../src/game/dungeonLoot.ts";
test("Monster progression is individual, real killer-attributed and reward-scaled",()=>{
  const awards=monsterXpAwards([{kind:"death",t:1,actorId:"h",targetId:"a"},{kind:"death",t:1,actorId:"h",targetId:"a"},{kind:"death",t:2,actorId:"other"}],new Set(["h","other"]),new Set(["a","b"]));
  assert.equal(awards.get("a"),100);assert.equal(awards.has("b"),false);
  assert.equal(monsterLevel(100),2);assert.equal(monsterLevel(100000),8);
  const site=layout.features.find(f=>f.kind==="monster")!;
  const base=ghoulSiteCombatProfile(layout,site,0),advanced=ghoulSiteCombatProfile(layout,site,0,1,"current",layout.seed,200);
  assert(advanced.maxHp>base.maxHp);assert(advanced.damage>base.damage);assert.equal(advanced.meleeAbility,"heavy");
  assert(monsterRewardGold(2,200)>2);
  assert.deepEqual(rollProgressionBonusLoot(seed,site.id,0,[0]),[]);
  const loot=rollProgressionBonusLoot(seed,site.id,0,[400]);
  assert(loot.some(id=>id.startsWith("forged-")||id==="ghoul-leather-vest"));
  assert.deepEqual(loot,rollProgressionBonusLoot(seed,site.id,0,[400]));
});

import {createUnlockedGameState as createGameState} from "../galvikFixture.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {serializeSave,parseSave} from "../../src/game/campaignSave.ts";
import {claimUniqueRelics,galvikManaCapacity} from "../../src/game/uniqueRelics.ts";
import {advanceSpatialDungeonPartyStep} from "../../src/game/spatialDungeonExploration.ts";
import {projectMonsterCards} from "../../src/game/monsterCardView.ts";
test("Wallbreaker commits a persistent opening once and never advances the clock",()=>{
  const store=new GameStore(createGameState(seed));store.enableLiveDungeon();
  const clock=store.state.worldClock;
  assert.equal(store.castWallbreaker(1,"relic-seal"),"Secret chamber revealed.");
  assert.equal(store.state.worldClock,clock);
  const once=store.state;
  store.castWallbreaker(1,"relic-seal");assert.equal(store.state,once);
  const loaded=parseSave(serializeSave(store.state));
  assert.deepEqual(loaded.dungeonWorlds.find(w=>w.floor===1)?.world.openedWalls,["relic-seal"]);
});
import {recoveryNeedsGate,startCorpseRecovery,advanceRecoveryDungeon,advanceRecoveryShop,corpseRecoveryProblem} from "../../src/game/corpseRecovery.ts";
test("Tutorial crystal kills exactly one collector and remains unique even for a party",()=>{
  const state=createGameState(seed);
  const party=state.adventurers.slice(0,2).map(h=>({...h,floor:1 as const,status:"exploring" as const}));
  const opened=generateExpeditionLayout(seed,1,["relic-seal"]);
  assert(!layout.features.some(f=>f.subtype==="unique-relic"));
  const relic=opened.features.find(f=>f.subtype==="unique-relic")!,from=dungeonNeighbors(opened,relic)[0];
  const world={...emptySpatialDungeonWorld(),openedWalls:["relic-seal" as const],
    heroes:party.map(h=>({heroId:h.id,x:from.x,z:from.z,visited:[from.z*opened.width+from.x]}))};
  const result=advanceSpatialDungeonPartyStep(party,world,seed,1,new Set(party.map(h=>h.id)),{tacticalStep:relic,deferCombat:true,deferReturn:true});
  const dead=result.ticks.filter(t=>t.adventurer.status==="dead");assert.equal(dead.length,1);assert.equal(dead[0].adventurer.health,0);
  assert(result.ticks.some(t=>t.adventurer.health>0));
  const owned=claimUniqueRelics([],result,1,0);assert.equal(owned.length,1);assert.equal(owned[0].heroId,dead[0].adventurer.id);
  assert.equal(claimUniqueRelics(owned,result,1),owned);
  assert.equal(galvikManaCapacity({...state,uniqueRelics:owned}),100);
  assert(result.world.resolvedFeatureIds.includes(relic.id));
  const returned={...state,uniqueRelics:owned,adventurers:state.adventurers.map(h=>h.id===dead[0].adventurer.id?dead[0].adventurer:h),
    cellarDoorOpen:true,dungeonWorlds:[{floor:1 as const,world:result.world}],
    fallenHeroes:[{heroId:dead[0].adventurer.id,floor:1 as const,x:relic.x,z:relic.z,day:1}]};
  const dispatched=startCorpseRecovery({...returned,shopClosed:true},dead[0].adventurer.id);assert(dispatched.state.corpseRecovery,dispatched.message);
  assert.equal(startCorpseRecovery(dispatched.state,dead[0].adventurer.id).state,dispatched.state);
  let moving=dispatched.state;
  const phases=new Set<string>(),gateRequests=new Set<string>();
  for(let n=1;n<6500&&moving.corpseRecovery?.phase!=="delivered";n++){
    moving={...moving,worldClock:{...moving.worldClock,tick:n}};
    if(n%50===0)moving=advanceRecoveryDungeon(moving);
    moving=advanceRecoveryShop(moving);
    if(moving.corpseRecovery){
      phases.add(moving.corpseRecovery.phase);
      if(recoveryNeedsGate(moving))gateRequests.add(moving.corpseRecovery.phase);
      const worker=moving.employees.find(e=>e.id==="tettel")!;
      if(moving.corpseRecovery.phase.startsWith("cross-")&&Math.abs(worker.z-11.7)<1)
        assert(recoveryNeedsGate(moving),"The door must stay open across both physical passages");
      if(moving.corpseRecovery.phase==="pickup"){assert.equal(moving.fallenHeroes.length,1);assert.equal(galvikManaCapacity(moving),100);}
      if(moving.corpseRecovery.phase==="deposit"){assert.equal(moving.graveyard?.length,0);assert.equal(galvikManaCapacity(moving),100);}
    }
  }
  assert.equal(moving.corpseRecovery?.phase,"delivered",JSON.stringify(moving.corpseRecovery));
  assert.deepEqual([...gateRequests],["cross-out","cross-in"]);
  assert.equal(moving.shopClosed,true);
  assert(!recoveryNeedsGate(moving));
  assert(phases.has("cross-out")&&phases.has("search")&&phases.has("pickup")&&phases.has("carry")&&phases.has("cross-in")&&phases.has("to-cellar")&&phases.has("deposit"));
  assert.equal(moving.fallenHeroes.length,0);
  assert.equal(moving.graveyard?.[0].heroId,dead[0].adventurer.id);
  assert.equal(moving.adventurers.find(h=>h.id===dead[0].adventurer.id)?.inventory,dead[0].adventurer.inventory);
  assert.equal(corpseRecoveryProblem(moving),null);
  const final=moving;
  assert.equal(final.corpseRecovery?.phase,"delivered");assert.equal(galvikManaCapacity(final),125);
});
test("Three individual monster dossiers read committed XP and HP, respawn has fresh identity",()=>{
  const world=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0,[]);
  const m=world.monsters![0],profile=ghoulSiteCombatProfile(layout,{x:m.homeX,z:m.homeZ},m.siteCycle,1,"current",layout.seed,200);
  const leveled={...m,packXp:[200],packHp:[profile.hp-1]};
  const frame={day:1,worldTick:0,floor:1 as const,heroes:[],fights:[],resolved:[],monsters:[leveled,...world.monsters!.slice(1)]};
  const cards=projectMonsterCards(layout,frame);
  assert.equal(cards.length,3);assert.equal(cards[0].level,3);assert.equal(cards[0].kills,2);
  assert.equal(cards[0].health,profile.hp-1);assert.equal(cards[0].maxHealth,profile.maxHp);
  assert.equal(cards[0].ability,"Heavy strike");assert.equal(cards[1].xp,0);
  const fresh=projectMonsterCards(layout,{...frame,monsters:[{...m,siteCycle:m.siteCycle+1}]})[0];
  assert.notEqual(fresh.key,cards[0].key);assert.equal(fresh.level,1);
});

test("Graveyard retrieves any registered corpse from a lower floor, not only the tutorial",()=>{
 let state=createGameState(seed);
 const hero={...state.adventurers[0],status:"dead" as const,health:0,floor:3 as const};
 const lower=generateExpeditionLayout(seed,3),body={heroId:hero.id,floor:3 as const,...lower.entrance,day:1};
 state={...state,adventurers:state.adventurers.map(h=>h.id===hero.id?hero:h),fallenHeroes:[body]};
 let moving=startCorpseRecovery(state,hero.id).state;
 assert(moving.corpseRecovery);
 const floors=new Set<number>();
 for(let n=1;n<15000&&moving.corpseRecovery?.phase!=="delivered";n++){
  moving={...moving,worldClock:{...moving.worldClock,tick:n}};
  if(n%50===0)moving=advanceRecoveryDungeon(moving);
  moving=advanceRecoveryShop(moving);
  if(moving.corpseRecovery?.phase==="carry")floors.add(moving.corpseRecovery.floor);
 }
 assert.equal(moving.corpseRecovery?.phase,"delivered");
 assert.deepEqual([...floors],[3,2,1]);
 assert.equal(moving.graveyard?.[0].heroId,hero.id);
 assert.equal(moving.fallenHeroes.length,0);assert.equal(corpseRecoveryProblem(moving),null);
 assert.equal(galvikManaCapacity(moving),100);
 assert.equal(startCorpseRecovery(moving,hero.id).state,moving);
 const second={...moving.adventurers[1],status:"dead" as const,health:0,floor:1 as const};
 const more={...moving,adventurers:moving.adventurers.map(h=>h.id===second.id?second:h),fallenHeroes:[{heroId:second.id,floor:1 as const,...layout.entrance,day:1}]};
 const again=startCorpseRecovery(more,second.id).state;
 assert.equal(again.corpseRecovery?.heroId,second.id);assert.equal(again.graveyard?.length,1);
});

import {relicDefinition,relicSource,relicExpansionTier} from "../../src/game/uniqueRelics.ts";
import {buybackAtChest} from "../../src/game/dungeonBuyback.ts";
import {buybackDock} from "../../src/game/buybackChestPlacement.ts";
test("Surveyor is one canonical catalogue relic with paid or Graveyard acquisition",()=>{
 const state=createGameState(seed);
 const source=relicSource(relicDefinition("surveyor-plan")!,seed);
 const map=generateExpeditionLayout(seed,source.floor);
 const feature=map.features.find(f=>f.id===source.siteId)!;
 const at=dungeonNeighbors(map,feature).find(p=>!map.features.some(f=>f.x===p.x&&f.z===p.z))!;
 const hero={...state.adventurers[0],floor:source.floor as 5|6|7|8|9,status:"exploring" as const};
 const world={...emptySpatialDungeonWorld(),heroes:[{heroId:hero.id,x:at.x,z:at.z,visited:dungeonShortestPath(map,map.entrance,at).map(p=>p.z*map.width+p.x)}]};
 const result=advanceSpatialDungeonPartyStep([hero],world,seed,1,new Set([hero.id]),{tacticalStep:feature});
 const relics=claimUniqueRelics([],result,1,0,seed);
 assert.equal(relics.length,1);assert.equal(relics[0].id,"surveyor-plan");assert.equal(relics[0].heroId,hero.id);
 assert.equal(claimUniqueRelics(relics,result,1,0,seed),relics);
 const atShop={...state,shopEconomy:{...state.shopEconomy,balance:22},uniqueRelics:relics,adventurers:state.adventurers.map(h=>h.id===hero.id?{...h,status:"at-shop" as const,floor:"shop" as const,inventory:{...h.inventory,finds:{}}}:h),dungeonWorlds:[{floor:hero.floor,world:{...result.world,heroes:[]}}]};
 const bought=buybackAtChest(atShop,hero.id,buybackDock(atShop.shopLayout));
 assert.equal(relicExpansionTier(bought),2);assert.equal(bought.shopEconomy.balance,atShop.shopEconomy.balance-12);
 assert.equal(bought.events.filter(e=>e.type==="relic-buyback"&&e.relicId==="surveyor-plan").length,1);
 const store=new GameStore(bought);
 assert.equal(store.unlockShopExpansion(1),"Shop expansion unlocked.");
 assert.equal(store.unlockShopExpansion(2),"Shop expansion unlocked.");
 assert.equal(store.unlockShopExpansion(3),"Shop expansion unlocked.");
});

import {recoveryGestureProgress,RECOVERY_PICKUP_TICKS,RECOVERY_DEPOSIT_TICKS} from "../../src/game/corpseRecovery.ts";
test("Corpse handling uses committed time, not render time",()=>{
 const r={heroId:"hero",sourceFloor:1 as const,floor:1 as const,phase:"pickup" as const,x:1,z:1,startedTick:0,gestureTick:100,dropX:1.75,dropZ:-24};
 assert.equal(recoveryGestureProgress(r,100),0);
 assert.equal(recoveryGestureProgress(r,100+RECOVERY_PICKUP_TICKS/2),.5);
 assert.equal(recoveryGestureProgress(r,100+RECOVERY_PICKUP_TICKS),1);
 assert.equal(recoveryGestureProgress({...r,phase:"deposit"},100+RECOVERY_DEPOSIT_TICKS/2),.5);
 assert.equal(recoveryGestureProgress(r,100),0);
});

import {GRAVEYARD_POSITION,GRAVEYARD_APPROACHES,cellarChestProblem,DEFAULT_CELLAR_CHEST} from "../../src/game/cellarRoom.ts";
import {employeeWalkable} from "../../src/game/employeeNavigation.ts";
test("Graveyard reserves the receiving slab and at least one reachable approach",()=>{
 const state=createGameState(seed);
 assert.equal(employeeWalkable(state,GRAVEYARD_POSITION),false);
 assert(GRAVEYARD_APPROACHES.some(p=>employeeWalkable(state,p)));
 assert.equal(cellarChestProblem(DEFAULT_CELLAR_CHEST,state.cellarRoom,state.cellarForge,state.cellarPond),null);
 assert.match(cellarChestProblem({...DEFAULT_CELLAR_CHEST,...GRAVEYARD_POSITION},state.cellarRoom,state.cellarForge,state.cellarPond)??"",/Graveyard/);
});

import {resolveFurniturePlacement} from "../../src/game/furniturePlacement.ts";
import {cellarGraveyardPose,graveyardApproaches} from "../../src/game/cellarRoom.ts";
test("Graveyard is a movable saved cellar fixture",()=>{
 const state=createGameState(seed);
 const result=resolveFurniturePlacement(state,{id:"cellar-graveyard",x:5.5,z:-30,rotation:0});
 assert.equal(result.problem,null);assert.equal(cellarGraveyardPose(result.state).z,-30);
 assert.deepEqual(cellarGraveyardPose(parseSave(serializeSave(result.state))),cellarGraveyardPose(result.state));
 assert(graveyardApproaches(cellarGraveyardPose(result.state)).some(p=>employeeWalkable(result.state,p)));
});

test("Floor 03 illumination is seeded, preserves topology and never requires a power",()=>{
  for(let n=1;n<=64;n++){
    const l=generateExpeditionLayout(n,3),base=generateLanternGalleries(n);
    assert.deepEqual(l,generateExpeditionLayout(n,3));
    assert.deepEqual(l.tiles,base.tiles);
    assert.deepEqual(l.features,base.features);
    assert(l.gallery);
    assert.equal(l.gallery.dark.length,l.tiles.length);
    assert(l.gallery.dark.some(Boolean));
    const lit={...l,tiles:l.tiles.map((t,i)=>l.gallery!.dark[i]?"wall" as const:t)};
    assert(dungeonShortestPath(lit,lit.entrance,dungeonDownStair(l)).length>0);
    for(const f of l.features)assert(dungeonShortestPath(l,l.entrance,f).length>0);
  }
  assert.equal(generateExpeditionLayout(seed,4).gallery,undefined);
});

test("Darkness limits shared sight and known routing values a lit detour",()=>{
  const width=7,height=5;
  const rows=["#######","#.....#","#.....#","#######","#######"];
  const tiles=rows.flatMap(row=>[...row].map(t=>t==="#"?"wall" as const:"corridor" as const));
  const dark=tiles.map((_,i)=>Math.floor(i/width)===2&&i%width>=2&&i%width<=4);
  const l:DungeonLayout={version:1,floor:3,seed,width,height,tiles,entrance:{x:1,z:2},rooms:[],features:[],gallery:{dark}};
  assert(!hasDungeonLineOfSight(l,{x:2,z:2},{x:5,z:2}));
  assert(hasDungeonLineOfSight(l,{x:2,z:2},{x:3,z:2}));
  assert(hasDungeonLineOfSight(l,{x:1,z:1},{x:5,z:1}));
  const progress={heroId:"walker",x:1,z:2,visited:tiles.flatMap((t,i)=>t==="wall"?[]:[i])};
  assert.deepEqual(chooseKnownRouteStep(l,progress,{x:5,z:2}),{x:1,z:1});
  assert.deepEqual(chooseKnownRouteStep(l,{...progress,visited:progress.visited.filter(i=>Math.floor(i/width)===2)},{x:5,z:2}),{x:2,z:2});
});

import {manaAvailable,LUMEN_TICKS,POWER_COST} from "../../src/game/galvikPowers.ts";
import {liveExpeditionLayout,dungeonGeometryKey,galleryDark} from "../../src/game/dungeonLayout.ts";

test("Lumen is a paid Floor 03 intervention, persists and expires exactly",()=>{
  const store=new GameStore(createGameState(seed));
  const disabled=store.state;
  store.castLumen(3);
  assert.equal(store.state,disabled);
  store.enableLiveDungeon();
  const before=store.state;
  store.castLumen(2);
  assert.equal(store.state,before);
  store.castLumen(3);
  assert.equal(manaAvailable(store.state),100-POWER_COST.lumen);
  const lit=store.state;
  store.castLumen(3);
  assert.equal(store.state,lit);
  const base=generateExpeditionLayout(seed,3),active=liveExpeditionLayout(lit,3);
  assert(active.gallery?.luminous);
  assert.deepEqual(active.tiles,base.tiles);
  assert.deepEqual(active.features,base.features);
  assert.notEqual(dungeonGeometryKey(active),dungeonGeometryKey(base));
  assert(active.gallery.dark.every((_,i)=>!galleryDark(active,i)));
  const restored=new GameStore(parseSave(serializeSave(lit)));
  for(const game of [store,restored]){
    game.advanceWorldTime(LUMEN_TICKS-1);
    assert(liveExpeditionLayout(game.state,3).gallery?.luminous);
    game.advanceWorldTime(1);
    assert(!liveExpeditionLayout(game.state,3).gallery?.luminous);
  }
  assert.deepEqual(restored.state,store.state);
  const poor=new GameStore({...before,galvik:{...before.galvik,spent:99}});
  const denied=poor.state;poor.castLumen(3);assert.equal(poor.state,denied);
});

test("Lumen restores current sight and short route without rewriting past perception",()=>{
  const width=7,height=5;
  const rows=["#######","#.....#","#.....#","#######","#######"];
  const tiles=rows.flatMap(row=>[...row].map(t=>t==="#"?"wall" as const:"corridor" as const));
  const dark=tiles.map((_,i)=>Math.floor(i/width)===2&&i%width>=2&&i%width<=4);
  const base:DungeonLayout={version:1,floor:3,seed,width,height,tiles,entrance:{x:1,z:2},rooms:[],features:[],gallery:{dark}};
  const lit:DungeonLayout={...base,gallery:{dark,luminous:true}};
  const origin={x:2,z:2},target={x:5,z:2},visited=[2*width+2];
  assert(!hasDungeonLineOfSight(base,origin,target));
  assert(hasDungeonLineOfSight(lit,origin,target));
  assert(dungeonCurrentSight(lit,origin).has(2*width+5));
  assert.deepEqual(dungeonExploredSight(lit,visited),dungeonExploredSight(base,visited));
  const progress={heroId:"walker",x:1,z:2,visited:tiles.flatMap((t,i)=>t==="wall"?[]:[i])};
  assert.deepEqual(chooseKnownRouteStep(base,progress,target),{x:1,z:1});
  assert.deepEqual(chooseKnownRouteStep(lit,progress,target),{x:2,z:2});
});
