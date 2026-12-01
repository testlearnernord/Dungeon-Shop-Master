import assert from "node:assert/strict";
import test from "node:test";
import {blueprintAtSurface,surfaceFromMesh} from "../../src/game/furnitureBlueprint.ts";
import {wallPortraitAtWall} from "../../src/game/wallPortraitPlacement.ts";
import {overlapsShopPortalClearance} from "../../src/game/shopPortal.ts";
import {createShopRoomGeometry,excavateShopRoomCell} from "../../src/game/shopRoomGeometry.ts";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";

test("the former right opening is solid, non-mineable, ordinary buildable wall",()=>{
  assert.equal(surfaceFromMesh("sealed-right-passage-stone"),null);
  assert.equal(surfaceFromMesh("back-right-wall"),null);
  assert.equal(surfaceFromMesh("back-middle-wall"),"back-wall");
  const room={...createShopRoomGeometry(),expansionTier:3};
  assert.equal(excavateShopRoomCell(room,{x:4,z:7}).ok,false);
  assert.equal(overlapsShopPortalClearance({minX:3,maxX:4,minZ:6.5,maxZ:7}),false);
  assert.deepEqual(wallPortraitAtWall("back-wall",{x:4,z:6.8}),{x:4,z:6.45,rotation:0});
  assert.equal(blueprintAtSurface("shelf-1","back-wall",{x:-4,z:7},0),null);
});

test("the former gate shelf uses normal preview, commit and save validation",()=>{
  const store=new GameStore(createGameState(7351));
  const draft=blueprintAtSurface("shelf-1","back-wall",{x:4,z:6.8},0)!;
  assert.deepEqual(draft,{id:"shelf-1",x:4,z:6.75,rotation:1});
  assert.equal(store.previewFurniturePlacement(draft),null);
  assert.equal(store.placeFurniture(draft),"Shelf placement saved.");
  assert.deepEqual(parseSave(JSON.stringify(createSave(store.state))).shopLayout,store.state.shopLayout);
  const blocked={id:"shelf-1" as const,x:-4,z:6.75,rotation:1 as const};
  const reason=store.previewFurniturePlacement(blocked);
  assert(reason);
  assert.equal(store.placeFurniture(blocked),reason);
});
