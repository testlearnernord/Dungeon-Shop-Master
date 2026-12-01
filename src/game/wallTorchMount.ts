import {isShopRoomAir,type ShopRoomGeometry} from "./shopRoomGeometry.ts";

export interface WallTorchMount {
  readonly x:number; readonly y:number; readonly z:number;
  readonly nx:-1|0|1; readonly nz:-1|0|1;
}

/** Fixtures follow the first connected exposed side wall along their authored
 * row. Never leap across an unmined cell to a remote pocket. The face is
 * 0.4m thick, matching the existing shop/cellar rock-face renderer. */
export function sideWallTorchMount(room:ShopRoomGeometry,side:-1|1,
  localZ:number,floorY:number,originZ:number):WallTorchMount{
  const row=Math.floor(localZ+.5);
  let next=8;
  while(isShopRoomAir(room,{x:side*next,z:row}))next++;
  return {x:side*(next-.7),y:floorY+2.42,z:originZ+localZ,
    nx:side===1?-1:1,nz:0};
}
