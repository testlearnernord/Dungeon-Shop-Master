import {BASE_ROOM_HALF_EXTENT,createShopRoomGeometry,isShopRoomAir,isValidShopRoomGeometry,
  type ShopRoomGeometry,type RoomCell} from "./shopRoomGeometry.ts";
import {furnitureBounds,furnitureBoundsOverlap,turnShopOffset,type FurnitureBounds} from "./furnitureRegistry.ts";
/** Render-independent world mapping shared by mining, furniture and visuals. */
export const CELLAR_ORIGIN_Z=-27;
export const CELLAR_FLOOR_Y=-4.4;
export const CELLAR_ENTRY_X=-.85;
/** One movable private-floor fixture. Local +Z is the receiving side. */
export interface CellarGraveyardPlacement{readonly id:"cellar-graveyard";readonly x:number;readonly z:number;readonly rotation:0|1|2|3}
export const DEFAULT_CELLAR_GRAVEYARD:CellarGraveyardPlacement={id:"cellar-graveyard",x:5.5,z:-32,rotation:0};
export const cellarGraveyardPose=(state:{readonly cellarGraveyard?:CellarGraveyardPlacement})=>state.cellarGraveyard??DEFAULT_CELLAR_GRAVEYARD;
export const GRAVEYARD_POSITION={x:DEFAULT_CELLAR_GRAVEYARD.x,z:DEFAULT_CELLAR_GRAVEYARD.z} as const;
export function graveyardPoint(p:CellarGraveyardPlacement,x:number,z:number){const q=turnShopOffset(x,z,p.rotation);return {x:p.x+q.x,z:p.z+q.z};}
export function graveyardBodyBounds(p:CellarGraveyardPlacement=DEFAULT_CELLAR_GRAVEYARD):FurnitureBounds{return furnitureBounds(p);}
export function graveyardClearance(p:CellarGraveyardPlacement=DEFAULT_CELLAR_GRAVEYARD):FurnitureBounds{
 const points=[-.85,.85].flatMap(x=>[-1.22,1.95].map(z=>graveyardPoint(p,x,z)));
 return {minX:Math.min(...points.map(q=>q.x)),maxX:Math.max(...points.map(q=>q.x)),minZ:Math.min(...points.map(q=>q.z)),maxZ:Math.max(...points.map(q=>q.z))};
}
export function graveyardApproaches(p:CellarGraveyardPlacement=DEFAULT_CELLAR_GRAVEYARD){return [graveyardPoint(p,0,1.65),graveyardPoint(p,.35,1.65),graveyardPoint(p,-.35,1.65)];}
export const GRAVEYARD_BODY_BOUNDS=graveyardBodyBounds();
export const GRAVEYARD_APPROACHES=graveyardApproaches();
function graveyardPlacementProblem(b:FurnitureBounds,graveyard?:CellarGraveyardPlacement):string|null{
 return furnitureBoundsOverlap(b,graveyardClearance(graveyard),.08)?"Keep the Graveyard and its receiving approach clear.":null;
}
export function cellarGraveyardProblem(p:CellarGraveyardPlacement,room:CellarRoom,chest:CellarChestPlacement,table:CellarTablePlacement,forge?:CellarForgePlacement,pond?:CellarPondPlacement):string|null{
 if(!p||p.id!=="cellar-graveyard"||!Number.isSafeInteger(p.x*4)||!Number.isSafeInteger(p.z*4)||!Number.isInteger(p.rotation)||p.rotation<0||p.rotation>3)return "Invalid Graveyard placement.";
 const b=graveyardClearance(p);
 if(b.minX< -14||b.maxX>14||b.minZ< -34.3||b.maxZ> -19.7)return "Keep the Graveyard inside the cellar.";
 for(let x=b.minX;x<=b.maxX;x+=.25)for(let z=b.minZ;z<=b.maxZ;z+=.25)if(!isCellarFloor(room,x,z))return "Keep cellar floor beneath the Graveyard and its receiving approach.";
 for(const x of [b.minX,b.maxX])for(const z of [b.minZ,b.maxZ])if(!isCellarFloor(room,x,z))return "Keep cellar floor beneath the Graveyard and its receiving approach.";
 if(b.minX<.4&&b.maxX>-2.1&&b.maxZ>-21)return "Keep the cellar staircase landing clear.";
 if(forgePlacementProblem(b,forge)||pondPlacementProblem(b,pond)||furnitureBoundsOverlap(b,furnitureBounds(chest),.12)||furnitureBoundsOverlap(b,furnitureBounds(table),.12))return "Keep the Graveyard and its receiving approach clear of furniture.";
 return null;
}
export interface CellarPondPlacement{
  readonly id:"cellar-pond";readonly x:number;readonly z:number;readonly rotation:0|1|2|3;
}
export const DEFAULT_CELLAR_POND:CellarPondPlacement={id:"cellar-pond",x:-8.5,z:CELLAR_ORIGIN_Z,rotation:0};
export const cellarPondPose=(state:{readonly cellarPond?:CellarPondPlacement})=>state.cellarPond??DEFAULT_CELLAR_POND;
export function cellarPondBounds(p:CellarPondPlacement=DEFAULT_CELLAR_POND):FurnitureBounds{
  return furnitureBounds(p);
}
function pondPlacementProblem(b:FurnitureBounds,pond?:CellarPondPlacement):string|null{
  return furnitureBoundsOverlap(b,cellarPondBounds(pond),.12)
    ?"Keep the underground pond basin clear.":null;
}

/** One unique physical workshop; the default pose is used until moved. */
export interface CellarForgePlacement{
  readonly id:"cellar-forge";
  readonly x:number;
  readonly z:number;
  readonly rotation:0|1|2|3;
}
export const DEFAULT_CELLAR_FORGE:CellarForgePlacement={
  id:"cellar-forge",x:-4,z:-28.5,rotation:0,
};
export const CELLAR_FORGE_POSITION={x:DEFAULT_CELLAR_FORGE.x,z:DEFAULT_CELLAR_FORGE.z} as const;
export const cellarForgePose=(state:{readonly cellarForge?:CellarForgePlacement}):CellarForgePlacement=>
  state.cellarForge??DEFAULT_CELLAR_FORGE;

/** Includes the physical anvil horn, base, hearth and positive-local-Z
 * standing approach. Rotate the whole reserved area with the workshop. */
export function cellarForgeClearance(p:CellarForgePlacement=DEFAULT_CELLAR_FORGE):FurnitureBounds{
  const points=[-.90,.70].flatMap(x=>[-.75,1.70].map(z=>turnShopOffset(x,z,p.rotation)));
  return {minX:p.x+Math.min(...points.map(q=>q.x)),maxX:p.x+Math.max(...points.map(q=>q.x)),
    minZ:p.z+Math.min(...points.map(q=>q.z)),maxZ:p.z+Math.max(...points.map(q=>q.z))};
}
export const CELLAR_FORGE_CLEARANCE=cellarForgeClearance();
function forgePlacementProblem(bounds:FurnitureBounds,forge?:CellarForgePlacement):string|null{
  return furnitureBoundsOverlap(bounds,cellarForgeClearance(forge),.12)
    ?"Keep the cellar forge and its working approach clear.":null;
}

/** The first two side rows on both sides are permanent architectural
 * floor. Saved cuts beyond the hall still extend it. Keep the saved list
 * untouched, including partial digs and full-capacity campaigns. */
export type CellarRoom=ShopRoomGeometry;
export const CELLAR_HALF_WIDTH=BASE_ROOM_HALF_EXTENT+2;
export const CELLAR_WALL_X=CELLAR_HALF_WIDTH+.5;
export const createCellarRoom=():CellarRoom=>({
  ...createShopRoomGeometry(),expansionTier:1,
});
const fixedSides:string[]=[];
for(const side of [-1,1])for(let x=BASE_ROOM_HALF_EXTENT+1;x<=CELLAR_HALF_WIDTH;x++)
  for(let z=-BASE_ROOM_HALF_EXTENT;z<=BASE_ROOM_HALF_EXTENT;z++)fixedSides.push(side*x+","+z);
const floorPlans=new WeakMap<CellarRoom,ShopRoomGeometry>();
/** Read-only geometry for exposed rock boundaries and wall fixtures.
 * This is never committed, serialized or charged against a mining quota. */
export function cellarFloorPlan(room:CellarRoom):ShopRoomGeometry{
  let plan=floorPlans.get(room);
  if(!plan){
    plan={...room,excavatedCells:[...new Set([...fixedSides,...room.excavatedCells])]};
    floorPlans.set(room,plan);
  }
  return plan;
}
export const isValidCellarRoom=(room:unknown):room is CellarRoom=>
  isValidShopRoomGeometry(room)&&
  (room as CellarRoom).expansionTier>=1;
export const cellarLocalCell=(x:number,z:number):RoomCell=>({
  x:Math.floor(x+.5),z:Math.floor(z-CELLAR_ORIGIN_Z+.5),
});
export function isCellarFloor(room:CellarRoom,x:number,z:number):boolean{
  const c=cellarLocalCell(x,z);
  return Math.abs(c.x)<=CELLAR_HALF_WIDTH&&Math.abs(c.z)<=BASE_ROOM_HALF_EXTENT||
    isShopRoomAir(room,c);
}
export const CELLAR_CHEST_ID="cellar-chest" as const;
export interface CellarChestPlacement {
  readonly id:typeof CELLAR_CHEST_ID;
  readonly x:number;
  readonly z:number;
  readonly rotation:0|1|2|3;
}
export const DEFAULT_CELLAR_CHEST:CellarChestPlacement={
  id:CELLAR_CHEST_ID,x:3,z:CELLAR_ORIGIN_Z,rotation:0,
};
export function cellarChestProblem(
  chest:CellarChestPlacement,room:CellarRoom,forge?:CellarForgePlacement,pond?:CellarPondPlacement,graveyard?:CellarGraveyardPlacement,
):string|null{
  if(!chest||chest.id!==CELLAR_CHEST_ID||
    !Number.isFinite(chest.x)||!Number.isFinite(chest.z)||
    !Number.isInteger(chest.rotation)||chest.rotation<0||chest.rotation>3||
    Math.abs(chest.x*4-Math.round(chest.x*4))>1e-8||
    Math.abs(chest.z*4-Math.round(chest.z*4))>1e-8)
    return "Invalid cellar chest placement.";
  const b=furnitureBounds(chest);
  // Use the same 0.25m footprint sampling policy as shop shelves; checking
  // just the centre allows the furniture to float over solid rock.
  for(let x=b.minX+.02;x<=b.maxX-.02;x+=.25){
    for(let z=b.minZ+.02;z<=b.maxZ-.02;z+=.25){
      if(!isCellarFloor(room,x,z))return "Keep cellar floor beneath the entire cellar chest.";
    }
  }
  for(const x of [b.minX+.02,b.maxX-.02])
    for(const z of [b.minZ+.02,b.maxZ-.02])
      if(!isCellarFloor(room,x,z))return "Keep cellar floor beneath the entire cellar chest.";
  // Keep the stair mouth clear: physical walking, not teleportation.
  if(b.minX<.4&&b.maxX>-2.1&&b.maxZ>-21.0)
    return "Keep the cellar staircase landing clear.";
  return graveyardPlacementProblem(b,graveyard)??forgePlacementProblem(b,forge)??pondPlacementProblem(b,pond);
}

/** One saved, freely relocatable Tripo furniture item using the existing cellar
 * floor/support and blueprint placement contracts. No second editor. */
export const CELLAR_TABLE_ID="cellar-table" as const;
export interface CellarTablePlacement {
  readonly id:typeof CELLAR_TABLE_ID;
  readonly x:number;
  readonly z:number;
  readonly rotation:0|1|2|3;
}
/** Rear wall, with the control edge facing Galvik in the room. */
export const DEFAULT_CELLAR_TABLE:CellarTablePlacement={
  id:CELLAR_TABLE_ID,x:0,z:CELLAR_ORIGIN_Z-6,rotation:0,
};
export function cellarTableProblem(
  table:CellarTablePlacement,room:CellarRoom,chest?:CellarChestPlacement,forge?:CellarForgePlacement,pond?:CellarPondPlacement,graveyard?:CellarGraveyardPlacement,
):string|null{
  if(!table||table.id!==CELLAR_TABLE_ID||
    !Number.isFinite(table.x)||!Number.isFinite(table.z)||
    !Number.isInteger(table.rotation)||table.rotation<0||table.rotation>3||
    Math.abs(table.x*4-Math.round(table.x*4))>1e-8||
    Math.abs(table.z*4-Math.round(table.z*4))>1e-8)
    return "Invalid Galvik's Table placement.";
  const b=furnitureBounds(table);
  for(let x=b.minX+.02;x<=b.maxX-.02;x+=.25){
    for(let z=b.minZ+.02;z<=b.maxZ-.02;z+=.25){
      if(!isCellarFloor(room,x,z))
        return "Keep cellar floor beneath the entire Galvik's Table.";
    }
  }
  for(const x of [b.minX+.02,b.maxX-.02])
    for(const z of [b.minZ+.02,b.maxZ-.02])
      if(!isCellarFloor(room,x,z))
        return "Keep cellar floor beneath the entire Galvik's Table.";
  if(b.minX<.4&&b.maxX>-2.1&&b.maxZ>-21)
    return "Keep the cellar staircase landing clear.";
  if(chest&&furnitureBoundsOverlap(b,furnitureBounds(chest),.12))
    return "Galvik's Table would overlap the cellar chest.";
  return graveyardPlacementProblem(b,graveyard)??forgePlacementProblem(b,forge)??pondPlacementProblem(b,pond);
}

/** Verify the complete rotated footprint AND its reserved working approach. */
export function cellarForgeProblem(forge:CellarForgePlacement,room:CellarRoom,
  chest:CellarChestPlacement,table:CellarTablePlacement,pond?:CellarPondPlacement,graveyard?:CellarGraveyardPlacement):string|null{
  if(!forge||forge.id!=="cellar-forge"||!Number.isFinite(forge.x)||!Number.isFinite(forge.z)||
    !Number.isInteger(forge.rotation)||forge.rotation<0||forge.rotation>3||
    !Number.isSafeInteger(forge.x*4)||!Number.isSafeInteger(forge.z*4))
    return "Invalid cellar forge placement.";
  const b=cellarForgeClearance(forge);
  // Reject absurd/out-of-room values before any sampling loop.
  if(b.minX< -14||b.maxX>14||b.minZ< -34.3||b.maxZ> -19.7)
    return "Keep the forge inside the cellar.";
  for(let x=b.minX-.2;x<=b.maxX+.2;x+=.25)
    for(let z=b.minZ-.2;z<=b.maxZ+.2;z+=.25)
      if(!isCellarFloor(room,x,z))return "Keep cellar floor beneath the forge and its working approach.";
  for(const x of [b.minX-.2,b.maxX+.2])
    for(const z of [b.minZ-.2,b.maxZ+.2])
      if(!isCellarFloor(room,x,z))return "Keep cellar floor beneath the forge and its working approach.";
  if(b.minX<.4&&b.maxX>-2.1&&b.maxZ>-21)
    return "Keep the cellar staircase landing clear.";
  if(graveyardPlacementProblem(b,graveyard))return "Keep the Graveyard and its receiving approach clear.";
  // Reserve the one active pond footprint.
  if(pondPlacementProblem(b,pond))
    return "Keep the underground pond basin clear.";
  if(furnitureBoundsOverlap(b,furnitureBounds(chest),.12)||
    furnitureBoundsOverlap(b,furnitureBounds(table),.12))
    return "Keep the cellar forge and its working approach clear of furniture.";
  return null;
}

/** The one movable pond is usable from the first visit. */
export function cellarPondProblem(pond:CellarPondPlacement,room:CellarRoom,
  chest:CellarChestPlacement,table:CellarTablePlacement,forge?:CellarForgePlacement,graveyard?:CellarGraveyardPlacement):string|null{
  if(!pond||pond.id!=="cellar-pond"||!Number.isSafeInteger(pond.x*4)||
    !Number.isSafeInteger(pond.z*4)||!Number.isInteger(pond.rotation)||
    pond.rotation<0||pond.rotation>3)return "Invalid cellar pond placement.";
  const b=cellarPondBounds(pond);
  if(b.minX< -14||b.maxX>14||b.minZ< -34.3||b.maxZ> -19.7)
    return "Keep the pond inside the cellar.";
  for(let x=b.minX+.02;x<=b.maxX-.02;x+=.25)
    for(let z=b.minZ+.02;z<=b.maxZ-.02;z+=.25)
      if(!isCellarFloor(room,x,z))return "Keep cellar floor beneath the entire pond.";
  for(const x of [b.minX+.02,b.maxX-.02])
    for(const z of [b.minZ+.02,b.maxZ-.02])
      if(!isCellarFloor(room,x,z))return "Keep cellar floor beneath the entire pond.";
  if(b.minX<.4&&b.maxX>-2.1&&b.maxZ>-21)
    return "Keep the cellar staircase landing clear.";
  if(graveyardPlacementProblem(b,graveyard))return "Keep the Graveyard and its receiving approach clear.";
  if(forgePlacementProblem(b,forge)||furnitureBoundsOverlap(b,furnitureBounds(chest),.12)||
    furnitureBoundsOverlap(b,furnitureBounds(table),.12))
    return "Keep the pond clear of the forge and other furniture.";
  return null;
}
