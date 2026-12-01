import {turnShopOffset,type QuarterTurn,type FurnitureBounds} from "./furnitureRegistry.ts";
export interface BuybackPlacement {readonly id:"recovered-goods-chest";readonly x:number;readonly z:number;readonly rotation:QuarterTurn}
export const BUYBACK_CHEST=Object.freeze({x:6.1,z:-5.8,width:1.65,depth:1.05,height:.95});
export const DEFAULT_BUYBACK:BuybackPlacement=Object.freeze({id:"recovered-goods-chest",x:BUYBACK_CHEST.x,z:BUYBACK_CHEST.z,rotation:0});
export const buybackPose=(layout:{readonly buyback?:BuybackPlacement}):BuybackPlacement=>layout.buyback??DEFAULT_BUYBACK;
export function buybackDock(layout:{readonly buyback?:BuybackPlacement}){
  const p=buybackPose(layout),d=turnShopOffset(0,1.2,p.rotation);
  return {x:p.x+d.x,z:p.z+d.z};
}
function bounds(p:BuybackPlacement,minX:number,maxX:number,minZ:number,maxZ:number):FurnitureBounds{
  const points=[minX,maxX].flatMap(x=>[minZ,maxZ].map(z=>turnShopOffset(x,z,p.rotation)));
  return {minX:p.x+Math.min(...points.map(q=>q.x)),maxX:p.x+Math.max(...points.map(q=>q.x)),
    minZ:p.z+Math.min(...points.map(q=>q.z)),maxZ:p.z+Math.max(...points.map(q=>q.z))};
}
export const buybackSolid=(layout:{readonly buyback?:BuybackPlacement})=>bounds(buybackPose(layout),-BUYBACK_CHEST.width/2,BUYBACK_CHEST.width/2,-BUYBACK_CHEST.depth/2,BUYBACK_CHEST.depth/2);
export const buybackClearance=(layout:{readonly buyback?:BuybackPlacement})=>bounds(buybackPose(layout),-1.10,1.05,-.70,1.75);
export const BUYBACK_DOCK=Object.freeze(buybackDock({}));
export const BUYBACK_SOLID=Object.freeze(buybackSolid({}));
export const BUYBACK_CLEARANCE=Object.freeze(buybackClearance({}));
