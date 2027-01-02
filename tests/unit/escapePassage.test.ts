import test from "node:test";
import assert from "node:assert/strict";
import {localPoint,worldPoint,shopPassages,passageRadius,staffLanding,throughPassage} from "../../src/game/escapePassage.ts";
import {createShopLayout,shopLayoutProblem,counterDockPoint} from "../../src/game/shopLayout.ts";
import {createShopRoomGeometry} from "../../src/game/shopRoomGeometry.ts";
import {shopFloorWalkable} from "../../src/game/shopWalkability.ts";
import {createShopRoutePlanner} from "../../src/game/shopperNavigation.ts";
import {SHOP_PORTAL_STAGING_Z,SHOP_PORTAL_X} from "../../src/game/shopPortal.ts";

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,a+" differs from "+b);
const shopRoom=createShopRoomGeometry();
const entry={x:SHOP_PORTAL_X,z:SHOP_PORTAL_STAGING_Z};
const source={x:3.575,z:7.042,yaw:Math.PI/6};

test("walking through at an angle keeps lateral offset, overshoot and relative gaze",()=>{
  const shop={shopRoom,shopLayout:createShopLayout()};
  for(const view of shopPassages(shop)){
    for(const x of [-passageRadius,.31,passageRadius]){
      const pose=throughPassage(shop,source,view,worldPoint(source,x,.28),source.yaw-.71);
      near(pose.yaw-view.yaw,-.71);
      const local=localPoint(view,pose);
      near(local.x,x);near(local.z,.28);
    }
  }
});

test("each window and its first step fit in the real shop, with the till on any axis",()=>{
  const initial=createShopLayout();
  for(const counter of [initial.counter,...([0,1,2,3] as const).map(rotation=>({x:1.75,z:1,rotation}))]){
    const shopLayout={...initial,counter};
    assert.equal(shopLayoutProblem(shopLayout,shopRoom),null);
    const shop={shopRoom,shopLayout},dock=counterDockPoint(shopLayout,"staff");
    near(staffLanding(shop).x,dock.x);near(staffLanding(shop).z,dock.z);
    const route=createShopRoutePlanner(shopLayout,shopRoom);
    const windows=shopPassages(shop);
    assert.equal(new Set(windows.map(p=>p.yaw)).size,4);
    for(const window of windows){
      const till=localPoint(window,counter);
      near(till.x,0);assert.ok(till.z>1.8);
      assert.ok(route(entry,window));
      for(const x of [-passageRadius,0,passageRadius])for(const z of [0,.35,.72])
        assert.ok(shopFloorWalkable(worldPoint(window,x,z),shopRoom,shopLayout));
    }
  }
});

test("a shelf can displace a view, even after an old destination was selected",()=>{
  const initial={shopRoom,shopLayout:createShopLayout()};
  const old=shopPassages(initial)[0];
  const shopLayout={...initial.shopLayout,shelves:[{id:"shelf-1",x:-1.75,z:-2.25,rotation:1}] as const};
  const moved={shopLayout,shopRoom};
  assert.equal(shopLayoutProblem(shopLayout,shopRoom),null);
  assert.ok(!shopFloorWalkable(old,shopRoom,shopLayout));
  for(const view of shopPassages(moved))assert.ok(shopFloorWalkable(view,shopRoom,shopLayout));
  assert.deepEqual(throughPassage(moved,source,old,source,0),staffLanding(moved));
});

test("Mercy frames Tettel on the shop floor even when the coordinates are getters",()=>{
  // Babylon exposes Vector3 coordinates on the prototype.
  class Worker {get x(){return 2;}get z(){return 1;}}
  const worker=new Worker(),shop={shopRoom,shopLayout:createShopLayout()};
  const view=shopPassages(shop,worker)[2],target=localPoint(view,worker);
  near(target.x,0);assert.ok(target.z>1.8);
  assert.deepEqual(shopPassages(shop,{x:0,z:-24}),shopPassages(shop));
});
