import assert from "node:assert/strict";
import test from "node:test";
import { createGameState } from "../../src/game/gameState.ts";
import { GameStore } from "../../src/game/gameStore.ts";
import { createSave,parseSave } from "../../src/game/campaignSave.ts";
import {BEDROOM_DEFAULTS,bedroomFurnitureProblem,
  createBedroomFurnitureLayout,bedroomFurnitureOverlapsActor,
  getBedroomFurniture,replaceBedroomFurniture} from "../../src/game/bedroomFurniture.ts";

test("the original bedroom remains valid and all four modules can move independently",()=>{
  const initial=createBedroomFurnitureLayout();
  assert.equal(bedroomFurnitureProblem(initial),null);
  assert.deepEqual(initial,BEDROOM_DEFAULTS);
  const moved=replaceBedroomFurniture(initial,{id:"chest",x:-1.75,z:-9.25,rotation:0});
  assert.equal(moved.message,"Bedroom furniture placed.");
  assert.notEqual(moved.layout,initial);
  assert.equal(bedroomFurnitureProblem(moved.layout),null);
  assert.equal(getBedroomFurniture(moved.layout,"chest").x,-1.75);
  assert.equal(getBedroomFurniture(initial,"chest").x,-2.25);
  assert.equal(getBedroomFurniture(moved.layout,"desk").z,-8.25);
  assert.equal(getBedroomFurniture(moved.layout,"candle").z,-11.5);
  assert(bedroomFurnitureOverlapsActor(
    getBedroomFurniture(moved.layout,"chest"),{x:-1.75,z:-9.25,radius:0.35}));
});

test("invalid placements cannot block the sleeping bed, doorway, wall or other fixtures",()=>{
  const base=createBedroomFurnitureLayout();
  for(const candidate of [
    {id:"chest" as const,x:0.75,z:-10.5,rotation:0 as const},
    {id:"desk" as const,x:0,z:-8,rotation:0 as const},
    {id:"candle" as const,x:3,z:-11,rotation:0 as const},
    {id:"chest" as const,x:-2.25,z:-8.25,rotation:0 as const},
    {id:"chest" as const,x:-2.23,z:-10,rotation:0 as const},
  ]){
    const result=replaceBedroomFurniture(base,candidate);
    assert.equal(result.layout,base,"reject "+JSON.stringify(candidate));
    assert.notEqual(result.message,"Bedroom furniture placed.");
  }
});

test("bedroom movement preserves inventory, hero simulation, and strict v13 saves",()=>{
  const initial=createGameState(7351);
  const store=new GameStore(initial);
  const changed=store.placeFurniture({id:"desk",x:-1.75,z:-8.25,rotation:0});
  assert.equal(changed,"Bedroom furniture placed.");
  assert.equal(getBedroomFurniture(store.state.bedroomFurniture,"desk").x,-1.75);
  assert.equal(store.state.shopEconomy,initial.shopEconomy);
  assert.equal(store.state.adventurers,initial.adventurers);
  const roundTrip=parseSave(JSON.stringify(createSave(store.state)));
  assert.deepEqual(roundTrip.bedroomFurniture,store.state.bedroomFurniture);
});

test("strict saves reject tampered bedroom placement coordinates and duplicate IDs",()=>{
  const initial=createGameState();
  for(const furniture of [
    [{id:"desk",x:0.75,z:-10.5,rotation:0},...initial.bedroomFurniture!.slice(1)],
    [initial.bedroomFurniture![0],initial.bedroomFurniture![0],
      initial.bedroomFurniture![2]],
    [initial.bedroomFurniture![0],initial.bedroomFurniture![1],
      {...initial.bedroomFurniture![2],extra:1}],
  ]){
    const corrupted={...initial,bedroomFurniture:furniture};
    assert.throws(()=>createSave(corrupted as any),/bedroomFurniture/);
  }
});

test("Galvik's bed is a required movable part of the v13 bedroom",()=>{
  const base=createBedroomFurnitureLayout();
  assert.equal(base.length,4);
  const changed=replaceBedroomFurniture(base,{id:"bed",x:1.75,z:-9.25,rotation:0});
  assert.equal(changed.message,"Bedroom furniture placed.");
  assert.equal(getBedroomFurniture(changed.layout,"bed").z,-9.25);
  assert.equal(bedroomFurnitureProblem(changed.layout),null);
  assert.equal(replaceBedroomFurniture(base,{id:"bed",x:-2.25,z:-9,rotation:0}).layout,base);
  assert.equal(replaceBedroomFurniture(base,{id:"bed",x:0,z:-8,rotation:0}).layout,base);
  assert.equal(replaceBedroomFurniture(base,{id:"bed",x:1.75,z:-9.25,rotation:1}).layout,base,
    "rotated bed would intersect the side wall");
  assert.match(bedroomFurnitureProblem(base.filter(furniture=>furniture.id!=="bed"))!,/bed/);
});

