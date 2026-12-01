import {BASE_ROOM_HALF_EXTENT,isShopRoomAir,type ShopRoomGeometry} from "./shopRoomGeometry.ts";

/** A fixed architectural sconce follows the first solid boundary in its
 * original row. Only consecutive open cells count, so a separate mined
 * pocket cannot strand the fixture behind an intervening solid cell.
 * Rock faces are .4m thick, with centres on half-cell boundaries. */
export function sideTorchWallX(room:ShopRoomGeometry,side:-1|1,row:number):number{
  let x=BASE_ROOM_HALF_EXTENT;
  while(isShopRoomAir(room,{x:side*(x+1),z:row}))x++;
  return side*(x+.5-.2);
}
