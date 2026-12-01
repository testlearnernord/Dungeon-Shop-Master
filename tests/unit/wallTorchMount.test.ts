import assert from "node:assert/strict";
import test from "node:test";
import {createShopRoomGeometry,excavateShopRoomCell} from "../../src/game/shopRoomGeometry.ts";
import {sideWallTorchMount} from "../../src/game/wallTorchMount.ts";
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
