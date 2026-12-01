import assert from "node:assert/strict";
import test from "node:test";
import {SHOP_PORTAL_GATE,SHOP_PORTAL_X,shopPortalTravelLane,shopPortalServicePoint,
  insideShopPortalCorridor,inShopPortalThroat,
  overlapsShopPortalClearance} from "../../src/game/shopPortal.ts";

test("one portal has distinct inbound/outbound lanes and no right-gate escape",()=>{
  assert.equal(SHOP_PORTAL_GATE,"portal");
  assert.equal(SHOP_PORTAL_X,-4);
  assert.equal(shopPortalTravelLane("entering"),-4.57);
  assert.equal(shopPortalTravelLane("leaving"),-3.43);
  assert.deepEqual(shopPortalServicePoint("entering"),{x:-4.57,z:4.65});
  assert.deepEqual(shopPortalServicePoint("leaving"),{x:-3.43,z:4.65});
  assert.notEqual(shopPortalServicePoint("entering").x,4.57,
    "the sealed right opening cannot become a second pathfinding origin");
  assert.equal(insideShopPortalCorridor({x:-4.57,z:8}),true);
  assert.equal(insideShopPortalCorridor({x:4,z:8}),false);
  assert.equal(inShopPortalThroat({x:-4,z:7}),true);
  assert.equal(inShopPortalThroat({x:4,z:7}),false);
});
test("only the actual portal clearance blocks construction, not the former right opening",()=>{
  assert(overlapsShopPortalClearance({minX:-4.5,maxX:-3.5,minZ:4,maxZ:5}));
  assert.equal(overlapsShopPortalClearance({minX:3.5,maxX:4.5,minZ:4,maxZ:5}),false);
  assert.equal(overlapsShopPortalClearance({
    minX:-1,maxX:0,minZ:-2,maxZ:-1,
  }),false);
});
