import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {wallTorchPose,wallTorchAtWall,torchRoom} from "../../src/game/wallTorchSupport.ts";
import {createCellarRoom,cellarChestProblem,cellarTableProblem,isCellarFloor,
  cellarLocalCell} from "../../src/game/cellarRoom.ts";
import {surfaceFromMesh,blueprintAtSurface} from "../../src/game/furnitureBlueprint.ts";

test("both cellar sides are permanent floor without mining or a shop expansion",()=>{
  const initial=createGameState();
  for(const sign of [-1,1]){
    for(let z=-7;z<=7;z++){
      for(const x of [8,9])assert(isCellarFloor(initial.cellarRoom,sign*x,z-27));
      assert(!isCellarFloor(initial.cellarRoom,sign*10,z-27));
    }
  }
  assert.deepEqual(initial.cellarRoom.excavatedCells,[]);
  assert.deepEqual(initial.shopRoom.excavatedCells,[]);
  assert.deepEqual(cellarLocalCell(8,-27),{x:8,z:0});
  assert.equal(surfaceFromMesh("cellar-floor"),"floor");
  assert.equal(surfaceFromMesh("cellar-excavated-floor-10,0"),"floor");
  assert.equal(createCellarRoom().expansionTier,1);
  assert.equal(wallTorchPose("wall-torch-5",initial).x,9.3);
  assert.equal(wallTorchAtWall("wall-torch-6",{x:-7.3,z:-27},torchRoom("wall-torch-6",initial)),null);
  assert.equal(wallTorchAtWall("wall-torch-6",{x:-9.3,z:-27},torchRoom("wall-torch-6",initial))?.x,-9.3);
});

test("saved tunnels and previously supported cellar mounts survive the open hall",()=>{
  const state={...createGameState(),
    cellarRoom:{...createCellarRoom(),expansionTier:2,excavatedCells:["8,5","9,5","10,5","-8,0"]},
    wallTorches:[{id:"wall-torch-6" as const,x:-8.3,z:-27,rotation:1 as const}]};
  const save=parseSave(JSON.stringify(createSave(state)));
  assert.deepEqual(save,state);
  assert(isCellarFloor(save.cellarRoom,10,-22));
  assert(!isCellarFloor(save.cellarRoom,10,-23));
  assert.equal(wallTorchPose("wall-torch-5",save).x,10.3);
  assert.equal(wallTorchPose("wall-torch-6",save).x,-9.3);
  assert.equal(save.wallTorches?.[0].x,-8.3);
});

test("a former side mount avoids a neighbouring sconce at a cellar corner",()=>{
  const existing={id:"wall-torch-5" as const,x:6.5,z:-34.3,rotation:0 as const};
  const moved={id:"wall-torch-6" as const,x:7.3,z:-34,rotation:3 as const};
  const state={...createGameState(),wallTorches:[moved,existing]};
  const save=parseSave(JSON.stringify(createSave(state)));
  assert.deepEqual(save.wallTorches,state.wallTorches);
  assert.deepEqual(wallTorchPose(existing.id,save),existing);
  const next=wallTorchPose(moved.id,save);
  assert(Math.hypot(next.x-existing.x,next.z-existing.z)>=.65);
  assert.throws(()=>createSave({...state,wallTorches:[moved,{...moved,id:existing.id}]}));
});

test("the portrait opens a real persisted collision gate without changing world time",()=>{
  const store=new GameStore(createGameState());
  const time=store.state.worldClock;
  assert.equal(store.state.cellarDoorOpen,false);
  assert.match(store.toggleCellarDoor(),/staircase/);
  assert.equal(store.state.cellarDoorOpen,true);
  assert.strictEqual(store.state.worldClock,time);
  const loaded=parseSave(JSON.stringify(createSave(store.state)));
  assert.equal(loaded.cellarDoorOpen,true);
  assert.equal(store.toggleCellarDoor(),"Galvik's secret passage is concealed again.");
  assert.equal(store.state.cellarDoorOpen,false);
});

test("cellar furniture reuses the shared blueprint preview and commit",()=>{
  const state=createGameState(),store=new GameStore(state);
  const p=blueprintAtSurface("cellar-chest","floor",{x:3.26,z:-28.01},1);
  assert.deepEqual(p,{id:"cellar-chest",x:3.25,z:-28,rotation:1});
  assert.equal(store.previewFurniturePlacement(p!),null);
  assert.equal(store.placeFurniture(p!),"Cellar chest placed.");
  assert.deepEqual(store.state.cellarChest,p);
  assert.equal(cellarChestProblem(store.state.cellarChest,store.state.cellarRoom),null);
  const rejected={id:"cellar-chest" as const,x:10,z:-27,rotation:0 as const};
  assert.match(store.placeFurniture(rejected),/Keep cellar floor/);
  assert.deepEqual(store.state.cellarChest,p);
  const saved=parseSave(JSON.stringify(createSave(store.state)));
  assert.deepEqual(saved.cellarChest,p);
  assert.deepEqual(saved.cellarRoom,store.state.cellarRoom);
});

test("Galvik's Table starts against the rear wall, moves with P and persists",()=>{
  const initial=createGameState(),store=new GameStore(initial);
  assert.deepEqual(initial.cellarTable,{id:"cellar-table",x:0,z:-33,rotation:0});
  assert.equal(cellarTableProblem(initial.cellarTable,initial.cellarRoom,
    initial.cellarChest),null);
  const moved=blueprintAtSurface("cellar-table","floor",
    {x:1.24,z:-32.04},1)!;
  assert.deepEqual(moved,{id:"cellar-table",x:1.25,z:-32,rotation:1});
  assert.equal(store.previewFurniturePlacement(moved),null);
  assert.equal(store.placeFurniture(moved),"Galvik's Table placed.");
  assert.deepEqual(store.state.cellarTable,moved);
  const saved=parseSave(JSON.stringify(createSave(store.state)));
  assert.deepEqual(saved.cellarTable,moved);
  assert.equal(saved.worldClock.tick,initial.worldClock.tick,
    "furniture movement does not advance time");
  const overlapping={id:"cellar-table" as const,x:3,z:-27,rotation:0 as const};
  assert.match(store.previewFurniturePlacement(overlapping)!,/overlap/);
  assert.match(store.placeFurniture(overlapping),/overlap/);
  assert.deepEqual(store.state.cellarTable,moved);
  const chestOverlap={id:"cellar-chest" as const,x:1.25,z:-32,rotation:0 as const};
  assert.match(store.placeFurniture(chestOverlap),/overlap/);
  assert.deepEqual(store.state.cellarChest,initial.cellarChest);
  const unsupported={id:"cellar-table" as const,x:8.75,z:-33,rotation:0 as const};
  assert.match(store.previewFurniturePlacement(unsupported)!,/Keep cellar floor/);
  const badSave=JSON.parse(JSON.stringify(createSave(store.state)));
  badSave.payload.cellarTable={id:"cellar-table",x:9,z:-33,rotation:0};
  assert.throws(()=>parseSave(JSON.stringify(badSave)),/cellarTable/);
});
