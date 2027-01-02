import {furnitureBounds,pointTouchesShopBounds} from "./furnitureRegistry.ts";
import {DEFAULT_ROSTER_BOARD} from "./rosterBoardPlacement.ts";
import type {GameState} from "./gameState.ts";
import {counterDockPoint} from "./shopLayout.ts";
import {SHOP_PORTAL_STAGING_Z,SHOP_PORTAL_X} from "./shopPortal.ts";
import {shopFloorSegmentWalkable,shopFloorWalkable,type FloorPoint} from "./shopWalkability.ts";
import {createShopRoutePlanner} from "./shopperNavigation.ts";

export interface Passage extends FloorPoint {yaw:number}
export const passageRadius=.78;

/** Door coordinates are right and forward in the shop's left-handed XZ plane.
 * Both the view through a window and the step across it use this transform. */
export function localPoint(frame:Passage,p:FloorPoint){
  const c=Math.cos(frame.yaw),s=Math.sin(frame.yaw),x=p.x-frame.x,z=p.z-frame.z;
  return {x:x*c-z*s,z:x*s+z*c};
}
export function worldPoint(frame:Passage,x:number,z:number){
  const c=Math.cos(frame.yaw),s=Math.sin(frame.yaw);
  return {x:frame.x+x*c+z*s,z:frame.z-x*s+z*c};
}

type Shop=Pick<GameState,"shopLayout"|"shopRoom">&Partial<Pick<GameState,"rosterBoard">>;
function lookingAt(p:FloorPoint,q:FloorPoint):Passage{
  return {x:p.x,z:p.z,yaw:Math.atan2(q.x-p.x,q.z-p.z)};
}
const foyer={x:SHOP_PORTAL_X,z:SHOP_PORTAL_STAGING_Z};
export function staffLanding({shopLayout,shopRoom}:Shop){
  const dock=counterDockPoint(shopLayout,"staff");
  return lookingAt(shopFloorWalkable(dock,shopRoom,shopLayout)?dock:foyer,shopLayout.counter);
}

/** Pick actual walkable aisles once per visit. Prefer the three-quarter,
 * frontal and reverse views of the till. A shelf may occupy any of them.
 * Keep enough space for a sideways crossing and the first stride beyond. */
export function shopPassages(shop:Shop,worker?:FloorPoint){
  const {shopLayout:layout,shopRoom:room}=shop;
  const route=createShopRoutePlanner(layout,room),counter=layout.counter;
  const board=furnitureBounds({id:"adventurer-board",...(shop.rosterBoard??DEFAULT_ROSTER_BOARD)});
  const front=lookingAt(counter,counterDockPoint(layout,"customer"));
  const chosen:Passage[]=[];
  function suitable(frame:Passage){
    // Wall furniture is transparent to foot traffic but can fill the lens.
    for(const x of [-1,0,1])if(pointTouchesShopBounds(board,worldPoint(frame,x,0),.5))return false;
    for(const z of [0,.38,.76]){
      if(!shopFloorSegmentWalkable(worldPoint(frame,-passageRadius,z),
        worldPoint(frame,passageRadius,z),room,layout,.4))return false;
    }
    return !!route(foyer,frame);
  }
  // At the till, frame both ends of a sale even from the back of the hall.
  // If Tettel works elsewhere on the floor, Mercy looks towards that job.
  const away=worker&&Math.hypot(counter.x-worker.x,counter.z-worker.z)>1.85;
  for(const angle of [-.67,0,2.50,Math.PI]){
    const focus=chosen.length===2&&away&&worker&&shopFloorWalkable(worker,room,layout,.2)?worker:counter;
    let best:Passage|undefined,score=-Infinity;
    for(const distance of [3.3,2.5,4.4,1.9,5.6]){
      for(let i=0;i<24;i++){
        const turn=Math.ceil(i/2)*(i%2?1:-1)*Math.PI/12;
        const p=worldPoint({x:focus.x,z:focus.z,yaw:front.yaw+angle+turn},0,distance);
        const frame=lookingAt(p,focus);
        const separation=Math.min(2,...chosen.map(q=>Math.hypot(q.x-p.x,q.z-p.z)));
        const rating=separation*3-Math.abs(turn)-.27*Math.abs(distance-3.3);
        if(rating<=score||!shopFloorWalkable(p,room,layout))continue;
        // Don't put the viewer behind a rack facing its back panel.
        if(!shopFloorSegmentWalkable(p,worldPoint(frame,0,distance-(focus===counter?1.08:.25)),room,layout,.08))continue;
        if(!suitable(frame))continue;
        best=frame;score=rating;
      }
    }
    // Even in a packed shop the portal apron is protected by the builder.
    chosen.push(best??{...foyer,yaw:Math.PI});
  }
  return chosen;
}

export function throughPassage(shop:Shop,from:Passage,to:Passage,p:FloorPoint,yaw:number){
  const here=localPoint(from,p);
  const step=worldPoint(to,here.x,Math.max(0,here.z));
  const point=shopFloorWalkable(step,shop.shopRoom,shop.shopLayout)?step:to;
  if(!shopFloorWalkable(point,shop.shopRoom,shop.shopLayout))return staffLanding(shop);
  return {x:point.x,z:point.z,yaw:yaw+to.yaw-from.yaw};
}
