import {sideWallTorchMount} from "../../src/game/wallTorchMount.ts";
import {createStockedShopLayout as createShopLayout} from "./shopFixtures.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {createShopRoomGeometry,excavateShopRoomCell,isValidShopRoomGeometry,type ShopRoomGeometry}
  from "../../src/game/shopRoomGeometry.ts";
import {shopRockFaces} from "../../src/game/shopWallFaces.ts";
import { shopLayoutProblem, type ShopLayout } from "../../src/game/shopLayout.ts";
import {idleShopPositions} from "../../src/game/npcTraffic.ts";
import {isObstructed,pathToShopGoal} from "../../src/game/shopperNavigation.ts";

function opened(...cells:readonly string[]):ShopRoomGeometry {
  return {...createShopRoomGeometry(),expansionTier:1,excavatedCells:[...cells]};
}
test("excavation excludes non-rendered rooms and protected entrances",()=>{
  const room=opened();
  assert.equal(excavateShopRoomCell(room,{x:0,z:8}).ok,false);
  assert.equal(excavateShopRoomCell(room,{x:8,z:8}).ok,false);
  assert.equal(isValidShopRoomGeometry(opened("0,8")),false);
  assert.equal(isValidShopRoomGeometry(opened("8,7")),true);
  const mined=excavateShopRoomCell(room,{x:8,z:0});
  assert.equal(mined.ok,true);
  if(mined.ok)assert.equal(isValidShopRoomGeometry(mined.room),true);
});
test("every exposed rock edge matches an air/solid boundary",()=>{
  const room=opened("8,0","9,0","8,1");
  const faces=shopRockFaces(room);
  assert.equal(faces.some(f=>f.x===7.5&&f.z===0),false,
    "original side wall must open only where mined");
  assert.equal(faces.some(f=>f.x===7.5&&f.z===2&&f.mineCell?.z===2),true,
    "remaining side faces stay mineable");
  assert.equal(faces.some(f=>f.x===9.5&&f.z===0&&f.mineCell!==undefined),false,
    "outer rim is a solid cap until next tier");
  assert.equal(faces.some(f=>f.x===9.5&&f.z===0),true);
  assert.equal(faces.some(f=>f.x===8&&f.z===1.5&&f.mineCell?.z===2),true,
    "sideways mining exposes selectable rock instead of invisible cells");
  assert.equal(faces.some(f=>f.x===8.5&&f.z===0),false,
    "two excavated neighbours cannot have an interior wall");
  assert.equal(faces.every(f=>f.width<=1&&f.depth<=1),true);
});
test("new tunnels and layout share the same collision and pathfinding space",()=>{
  const room=opened("8,0","8,1","8,2","8,3","8,4","9,0");
  const layout=createShopLayout();
  assert.equal(shopLayoutProblem(layout,room),null);
  assert.equal(isObstructed({x:8,z:0},layout,room),false);
  assert.equal(isObstructed({x:9,z:1},layout,room),true);
  const route=pathToShopGoal({x:6,z:4},{x:8,z:0},layout,room);
  assert.ok(route,"a customer should reach mined floor through a real entrance around the shelf");
  assert.equal(pathToShopGoal({x:6,z:4},{x:8,z:0},layout,opened("8,0")),null,
    "a blocked wall shelf must not let NPCs teleport into an isolated tunnel");
  const points=idleShopPositions(layout,30,room);
  assert.ok(points.length>0);
  assert.ok(points.every(p=>!isObstructed(p,layout,room)));
  assert.deepEqual(idleShopPositions(layout,10,room),points.slice(0,10),
    "wait spots should reuse the cached destinations");
  const closed=opened();
  const other=idleShopPositions(layout,30,closed);
  assert.ok(other.every(p=>!isObstructed(p,layout,closed)),
    "changing room invalidates cached spots");
});
test("furniture cannot be placed on unmined rock",()=>{
  const room=opened("8,-3","8,-2","8,-1","8,0","8,1","8,2","8,3");
  const layout=createShopLayout();
  const moved:ShopLayout={...layout,shelves:layout.shelves.map(s=>
    s.id==="shelf-1"?{...s,x:8,z:0,rotation:0 as const}:s)};
  assert.match(shopLayoutProblem(moved,room)??"",/wall|Excavate connected floor/);
});

test("corner rows are mineable and the fully opened wing has no old side-wall stubs",()=>{
  let room=opened();
  for(let x=8;x<=9;x++)for(let z=-7;z<=7;z++){
    const result=excavateShopRoomCell(room,{x,z});
    assert(result.ok,JSON.stringify(result));room=result.room;
  }
  const faces=shopRockFaces(room);
  assert(!faces.some(f=>f.x===7.5),"no original wall at the opened corners");
  assert(faces.some(f=>f.x===8&&f.z===7.5&&!f.mineCell));
  assert(faces.some(f=>f.x===8&&f.z===-7.5&&!f.mineCell));
  assert(faces.some(f=>f.x===9.5&&f.z===7&&!f.mineCell));
  assert.equal(isValidShopRoomGeometry(room),true);
  assert.equal(excavateShopRoomCell(room,{x:8,z:8}).ok,false);
});
test("side fixtures follow the same connected rock boundary on both sides and floors",()=>{
  for(const side of [-1,1] as const){
    let room={...createShopRoomGeometry(),expansionTier:2};
    const start=sideWallTorchMount(room,side,.8,0,0);
    assert.deepEqual(start,{x:side*7.3,y:2.42,z:.8,nx:side===1?-1:1,nz:0});
    for(const x of [8,9]){
      const next=excavateShopRoomCell(room,{x:side*x,z:1});
      assert(next.ok);
      if(next.ok)room=next.room;
    }
    const next=sideWallTorchMount(room,side,.8,-4.4,-27);
    assert.equal(next.x,side*9.3);
    assert.equal(next.z,-26.2);
    assert(Math.abs(next.y+1.98)<1e-8);
    assert.equal(next.nx,start.nx);
    assert.equal(sideWallTorchMount(room,side,2,0,0).x,start.x);
  }
});
