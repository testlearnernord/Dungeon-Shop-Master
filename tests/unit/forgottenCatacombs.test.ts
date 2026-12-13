import assert from "node:assert/strict";
import test from "node:test";
import {generateExpeditionLayout,generateLegacyFloorOne,generateDungeonLayout,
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
  assert.deepEqual(generateExpeditionLayout(seed,2),generateDungeonLayout(seed,2,19,19));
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
