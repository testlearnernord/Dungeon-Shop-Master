import {withUnlockedGalvik} from "../galvikFixture.ts";
import {WALL_TORCH_IDS} from "../../src/game/furnitureRegistry.ts";
import {wallTorchPose} from "../../src/game/wallTorchSupport.ts";
import {buybackDock,buybackPose} from "../../src/game/buybackChestPlacement.ts";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {CELLAR_FORGE_POSITION,cellarForgePose,cellarPondPose} from "../../src/game/cellarRoom.ts";
import {employeeWalkable} from "../../src/game/employeeNavigation.ts";
import {createStockedShopLayout as createShopLayout} from "./shopFixtures.ts";
import assert from "node:assert/strict";
import test from "node:test";
import {BEDROOM_AUTHORED_LAYOUT,secretDoorFurnitureProblem} from "../../src/game/bedroomFurniture.ts";
import { blueprintAtSurface,FURNITURE_CATALOG,surfaceFromMesh,surfaceForFurniture,snapQuarter } from "../../src/game/furnitureBlueprint.ts";
import { replaceCounterPlacement, replaceShelfPlacement } from "../../src/game/shopLayout.ts";

test("raycast mount surfaces identify structural room pieces only",()=>{
  assert.equal(surfaceFromMesh("stone-floor"),"floor");
  assert.equal(surfaceFromMesh("bedroom-floor-skin"),"floor");
  assert.equal(surfaceFromMesh("excavated-floor-8,0"),"floor");
  assert.equal(surfaceFromMesh("excavated-floor--9,-2"),"floor");
  assert.equal(surfaceFromMesh("excavation-rock-face-6"),null);
  assert.equal(surfaceFromMesh("stone-ceiling"),"ceiling");
  assert.equal(surfaceFromMesh("right-wall"),"right-wall");
  assert.equal(surfaceFromMesh("front-left-wall"),"front-wall");
  assert.equal(surfaceFromMesh("corridor-wall--5.3"),null);
  assert.equal(surfaceFromMesh("shelf-1-plank"),null);
  assert.deepEqual(FURNITURE_CATALOG.map(item=>item.id),
    ["counter","desk","chest","cellar-chest","cellar-table","recovered-goods-chest","cellar-forge","cellar-pond","cellar-graveyard","candle","bed","adventurer-board","world-clock",...WALL_TORCH_IDS]);
});

test("mouse floor projection snaps to quarter-metre grid with retained rotation",()=>{
  assert.equal(snapQuarter(1.17),1.25);
  const point=blueprintAtSurface("counter","floor",{x:1.13,z:-1.13},3);
  assert.deepEqual(point,{id:"counter",x:1.25,z:-1.25,rotation:3});
  assert.equal(blueprintAtSurface("counter","right-wall",{x:7.5,z:0},0),null);
  assert.equal(blueprintAtSurface("counter","ceiling",{x:0,z:0},0),null);
  assert.equal(blueprintAtSurface("counter","floor",{x:NaN,z:0},0),null);
});

test("wall-surface blueprints face into Galvik's store and preserve shelf IDs",()=>{
  assert.deepEqual(blueprintAtSurface("shelf-1","left-wall",{x:-7.5,z:0.01},2),
    {id:"shelf-1",x:-7,z:0,rotation:0});
  assert.deepEqual(blueprintAtSurface("shelf-2","right-wall",{x:7.5,z:0.05},0),
    {id:"shelf-2",x:7,z:0,rotation:2});
  assert.deepEqual(blueprintAtSurface("shelf-1","front-wall",{x:-5,z:-7},0),
    {id:"shelf-1",x:-5,z:-6.75,rotation:3});
  assert.deepEqual(blueprintAtSurface("shelf-2","back-wall",{x:4,z:7},0),
    {id:"shelf-2",x:4,z:6.75,rotation:1});
  assert.equal(blueprintAtSurface("shelf-2","back-wall",{x:-4,z:7},0),null);
  assert.deepEqual(blueprintAtSurface("shelf-2","back-wall",{x:0,z:7},0),
    {id:"shelf-2",x:0,z:6.75,rotation:1});
  assert.equal(blueprintAtSurface("shelf-1","ceiling",{x:0,z:0},0),null);
  const layout=createShopLayout();
  const left=blueprintAtSurface("shelf-1","left-wall",{x:-7.5,z:0.01},2)!;
  const right=blueprintAtSurface("shelf-2","right-wall",{x:7.5,z:0},0)!;
  assert.equal(replaceShelfPlacement(layout,left).message,"Shelf placement saved.");
  assert.equal(replaceShelfPlacement(layout,right).message,"Shelf placement saved.");
  const movable=blueprintAtSurface("counter","floor",{x:0,z:0.01},0)!;
  assert.equal(replaceCounterPlacement(layout,movable).message,"Counter placement saved.");
});

test("bedroom furniture shares floor snapping but cannot mount to walls or the ceiling",()=>{
  const chest=blueprintAtSurface("chest","floor",{x:-2.24,z:-10.27},1);
  assert.deepEqual(chest,{id:"chest",x:-2.25,z:-10.25,rotation:1});
  assert.equal(blueprintAtSurface("desk","left-wall",{x:-3,z:-9},0),null);
  assert.equal(blueprintAtSurface("candle","ceiling",{x:2,z:-11},0),null);
});

test("movable bed snaps to the room floor; roster board only mounts to real shop walls",()=>{
  assert.deepEqual(blueprintAtSurface("bed","floor",{x:0.72,z:-10.07},1),
    {id:"bed",x:0.75,z:-10,rotation:1});
  assert.equal(blueprintAtSurface("bed","left-wall",{x:-7,z:0},1),null);
  assert.equal(blueprintAtSurface("adventurer-board","floor",{x:-5.5,z:-6.5},0),null);
  assert.deepEqual(blueprintAtSurface("adventurer-board","front-wall",
    {x:5.57,z:-7},0),{id:"adventurer-board",x:5.5,z:-6.45,rotation:2});
  assert.deepEqual(blueprintAtSurface("adventurer-board","right-wall",
    {x:7.5,z:4.46},2),{id:"adventurer-board",x:7.22,z:4.5,rotation:1});
  assert.equal(blueprintAtSurface("adventurer-board","back-wall",
    {x:0,z:7},0),null);
});

// The existing preview, commit and strict save parser must all use the same
// fixed-workshop exclusion. No second cellar placement controller.
test("cellar forge and approach cannot be covered by the chest or observation table",()=>{
  const initial=createGameState(),store=new GameStore(initial);
  for(const id of ["cellar-chest","cellar-table"] as const){
    for(const rotation of [0,1,2,3] as const){
      for(const z of [CELLAR_FORGE_POSITION.z,CELLAR_FORGE_POSITION.z+1.5]){
        const draft={id,x:CELLAR_FORGE_POSITION.x,z,rotation};
        const problem=store.previewFurniturePlacement(draft);
        assert.match(problem??"",/forge and its working approach/);
        assert.equal(store.placeFurniture(draft),problem);
        assert.equal(store.state,initial);
        const bad=JSON.parse(JSON.stringify(createSave(initial)));
        bad.payload[id==="cellar-chest"?"cellarChest":"cellarTable"]=draft;
        assert.throws(()=>parseSave(JSON.stringify(bad)),/forge and its working approach/);
      }
    }
  }
  const chest={id:"cellar-chest" as const,x:-2,z:-27,rotation:0 as const};
  const table={id:"cellar-table" as const,x:-1,z:-29,rotation:0 as const};
  assert.equal(store.previewFurniturePlacement(chest),null);
  assert.equal(store.placeFurniture(chest),"Cellar chest placed.");
  assert.equal(store.previewFurniturePlacement(table),null);
  assert.equal(store.placeFurniture(table),"Galvik's Table placed.");
  assert.deepEqual(parseSave(JSON.stringify(createSave(store.state))),store.state);
  assert.equal(store.state.worldClock,initial.worldClock);
});

test("shelf blueprints align to real excavated stone and reject other levels",()=>{
  const room={schemaVersion:1 as const,expansionTier:1,excavatedCells:["8,0","9,0","8,1","9,1"]};
  assert.deepEqual(blueprintAtSurface("shelf-1","rock-wall",{x:9.3,z:0},0,room),
    {id:"shelf-1",x:9,z:0,rotation:2});
  assert.deepEqual(blueprintAtSurface("shelf-1","rock-wall",{x:8,z:1.3},0,room),
    {id:"shelf-1",x:8,z:1,rotation:1});
  assert.deepEqual(blueprintAtSurface("shelf-1","rock-wall",{x:8,z:-.3},0,room),
    {id:"shelf-1",x:8,z:0,rotation:3});
  assert.equal(blueprintAtSurface("shelf-1","rock-wall",{x:20,z:0},0,room),null);
  assert.equal(surfaceForFurniture("shelf-1","cellar-floor"),null);
  assert.equal(surfaceForFurniture("shelf-1","bedroom-floor-skin"),null);
  assert.equal(surfaceForFurniture("cellar-chest","stone-floor"),null);
  assert.equal(surfaceForFurniture("cellar-chest","cellar-excavated-floor-8,0"),"floor");
  assert.equal(surfaceForFurniture("chest","bedroom-floor-skin"),"floor");
});

test("secret portrait swing is clear by default and rejects intersecting furniture",()=>{
  const initial=createGameState(7351),store=new GameStore(initial);
  assert.equal(secretDoorFurnitureProblem(initial.bedroomFurniture),null);
  const oldChest={id:"chest" as const,x:-2.15,z:-11.3,rotation:0 as const};
  const blocked=store.previewFurniturePlacement(oldChest);
  assert.match(blocked??"",/secret portrait.*swing/);
  assert.equal(store.placeFurniture(oldChest),blocked);
  assert.strictEqual(store.state,initial);
  assert.match(store.toggleCellarDoor(),/staircase/);
  assert.equal(store.state.cellarDoorOpen,true);
  const previous=new GameStore({...initial,bedroomFurniture:BEDROOM_AUTHORED_LAYOUT});
  assert.match(previous.toggleCellarDoor(),/secret portrait.*swing/);
  assert.equal(previous.state.cellarDoorOpen,false);
  // A previously invalid swing remains repairable; move the candle first.
  assert.equal(previous.placeFurniture({id:"candle",x:2.25,z:-8,rotation:0}),
    "Bedroom furniture placed.");
});

test("unique forge moves and rotates through the shared placement contract",()=>{
  const initial=withUnlockedGalvik(createGameState()),store=new GameStore(initial);
  const draft={id:"cellar-forge" as const,x:4,z:-29,rotation:1 as const};
  assert.deepEqual(blueprintAtSurface("cellar-forge","floor",draft,1),draft);
  assert.equal(surfaceForFurniture("cellar-forge","stone-floor"),null);
  assert.equal(surfaceForFurniture("cellar-forge","cellar-floor"),"floor");
  assert.equal(store.previewFurniturePlacement(draft),null);
  assert.equal(store.placeFurniture(draft),"Cellar forge placed.");
  const moved=store.state;
  assert.deepEqual(cellarForgePose(moved),draft);
  assert.equal(moved.shopEconomy,initial.shopEconomy);
  assert.equal(moved.worldClock,initial.worldClock);
  assert.equal(employeeWalkable(moved,{x:4,z:-29}),false);
  assert.equal(employeeWalkable(moved,CELLAR_FORGE_POSITION),true);
  assert.deepEqual(parseSave(JSON.stringify(createSave(moved))),moved);
  assert.equal(store.previewFurniturePlacement({id:"cellar-chest",x:-4,z:-28.5,rotation:0}),null);
  const overlap={id:"cellar-forge" as const,x:3,z:-27,rotation:0 as const};
  const reason=store.previewFurniturePlacement(overlap);
  assert(reason);
  assert.equal(store.placeFurniture(overlap),reason);
  assert.equal(store.state,moved);
  const invalid=JSON.parse(JSON.stringify(createSave(moved)));
  invalid.payload.cellarForge.x=99;
  assert.throws(()=>parseSave(JSON.stringify(invalid)),/cellarForge/);
});

test("recovered goods chest relocation rotates the real customer dock",()=>{
  const initial=createGameState(),store=new GameStore(initial);
  const draft={id:"recovered-goods-chest" as const,x:5,z:2,rotation:3 as const};
  assert.equal(store.previewFurniturePlacement(draft),null);
  assert.equal(store.placeFurniture(draft),"Recovered Goods Chest placed.");
  const moved=store.state;
  assert.deepEqual(buybackPose(moved.shopLayout),draft);
  assert.deepEqual(buybackDock(moved.shopLayout),{x:3.8,z:2});
  assert.equal(moved.shopEconomy,initial.shopEconomy);
  assert.equal(moved.buybackChestOpen,initial.buybackChestOpen);
  assert.deepEqual(parseSave(JSON.stringify(createSave(moved))),moved);
  const blocked={...draft,x:0,z:5};
  assert(store.previewFurniturePlacement(blocked));
  assert.equal(store.state,moved);
});

test("one open fishing pond moves immediately and keeps its catch record",()=>{
  const initial=withUnlockedGalvik(createGameState()),store=new GameStore(initial);
  assert.equal(employeeWalkable(initial,cellarPondPose(initial)),false);
  const draft={id:"cellar-pond" as const,x:7.5,z:-28,rotation:1 as const};
  assert.match(store.previewFurniturePlacement({...draft,x:4.5,z:-31})??"",/Graveyard/);
  assert.equal(store.previewFurniturePlacement(draft),null);
  assert.equal(store.placeFurniture(draft),"Fishing pond placed.");
  const moved=store.state;
  assert.deepEqual(cellarPondPose(moved),draft);
  assert.equal(employeeWalkable(moved,cellarPondPose(initial)),true);
  assert.equal(employeeWalkable(moved,draft),false);
  assert.equal(moved.cellarFishCaught,initial.cellarFishCaught);
  assert.deepEqual(parseSave(JSON.stringify(createSave(moved))),moved);
});

test("wall torches use supported wall slots and prevent mining away a saved mount",()=>{
  const initial=createGameState(),store=new GameStore({...initial,shopRoom:{...initial.shopRoom,expansionTier:1}});
  assert.equal(surfaceForFurniture("wall-torch-0","cellar-left-wall"),null);
  const pose=blueprintAtSurface("wall-torch-0","left-wall",{x:-7.3,z:3},0,store.state.shopRoom)!;
  assert.deepEqual(pose,{id:"wall-torch-0",x:-7.3,z:3,rotation:1});
  assert.equal(store.previewFurniturePlacement(pose),null);
  assert.equal(store.placeFurniture(pose),"Wall torch mounted.");
  assert.deepEqual(wallTorchPose("wall-torch-0",store.state),pose);
  assert.equal(store.excavateShopCell({x:-8,z:3}),"Move the wall torch before mining its supporting rock.");
  assert.deepEqual(parseSave(JSON.stringify(createSave(store.state))),store.state);
});
