import {dungeonDownStair,type DungeonLayout,type DungeonPoint}
  from "./dungeonLayout.ts";

/** Floor One's exit is crossed on foot. Local +Z points into the portal.
 * The support plane joins the front top edges and clears every riser. */
export const EXIT_STEPS={first:-.94,run:.36,rise:.144,count:5,base:.05,end:1.24};
export function exitStairSurface(z:number){
  const {first,run,rise,count,base}=EXIT_STEPS;
  return base+rise*Math.max(0,Math.min(count,1+(z-first)/run));
}

/** A sole rests on a flat tread until it reaches the next edge. The much
 * longer dragged body still spans the continuous line between nosings. */
export function exitTreadTop(z:number){
  const {first,run,rise,count,base}=EXIT_STEPS;
  return base+rise*Math.max(0,Math.min(count,1+Math.floor((z-first)/run+1e-6)));
}

export type StairwayKind="exit"|"ascend"|"descend"|"sealed";
export interface DungeonStairway extends DungeonPoint{
  readonly id:string;
  readonly kind:StairwayKind;
  readonly label:string;
  readonly destinationFloor:number|null;
}

/** Uses seeded entrance/down-stair coordinates from the authoritative LIVE
 * map. Ordinary Floors 1–9 are traversable; the Floor-9 descent is subject
 * to the separate saved party/readiness check in liveDungeonRuntime.ts. The
 * visual descriptor never grants access, awards a boss or changes state. */
export function dungeonFloorStairways(layout:DungeonLayout):readonly DungeonStairway[]{
  const floor=layout.floor;
  const exit=floor===1;
  const up: DungeonStairway={...layout.entrance,
    id:"stair-up-floor-"+floor,kind:exit?"exit":"ascend",
    label:exit?"ASCEND · CURSED SHOP PORTAL":"ASCEND · FLOOR "+(floor-1)+
      " / CURSED SHOP PORTAL",
    destinationFloor:exit?null:floor-1,
  };
  if(floor<1||floor>9)return [up];
  const down=dungeonDownStair(layout);
  return [up,{...down,id:"stair-down-floor-"+floor,
    kind:"descend",
    label:floor===9?"DESCEND · FLOOR 10 · CAVE TROLL (PARTY ONLY)":
      "DESCEND · FLOOR "+(floor+1),
    destinationFloor:floor+1}];
}
