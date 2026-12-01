import {createShopRoomGeometry,isShopRoomAir,isValidShopRoomGeometry,
  type ShopRoomGeometry,type RoomCell} from "./shopRoomGeometry.ts";
import {furnitureBounds,furnitureBoundsOverlap,turnShopOffset,type FurnitureBounds} from "./furnitureRegistry.ts";
/** Render-independent world mapping shared by mining, furniture and visuals. */
export const CELLAR_ORIGIN_Z=-27;
export const CELLAR_FLOOR_Y=-4.4;
export const CELLAR_ENTRY_X=-.85;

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

/** A second physical room, but the SAME authoritative excavation rules,
 * cell coordinates, wall-face generator, blueprint validator and world clock.
 * Only the mapping from local cave cells to world coordinates differs. */
export type CellarRoom=ShopRoomGeometry;
export const createCellarRoom=():CellarRoom=>({
  ...createShopRoomGeometry(),expansionTier:1,
});
export const isValidCellarRoom=(room:unknown):room is CellarRoom=>
  isValidShopRoomGeometry(room)&&
  (room as CellarRoom).expansionTier>=1;
export const cellarLocalCell=(x:number,z:number):RoomCell=>({
  x:Math.floor(x+.5),z:Math.floor(z-CELLAR_ORIGIN_Z+.5),
});
export const isCellarFloor=(room:CellarRoom,x:number,z:number):boolean=>
  isShopRoomAir(room,cellarLocalCell(x,z));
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
  chest:CellarChestPlacement,room:CellarRoom,forge?:CellarForgePlacement,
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
      if(!isCellarFloor(room,x,z))return "Excavate floor beneath the entire cellar chest.";
    }
  }
  for(const x of [b.minX+.02,b.maxX-.02])
    for(const z of [b.minZ+.02,b.maxZ-.02])
      if(!isCellarFloor(room,x,z))return "Excavate floor beneath the entire cellar chest.";
  // Keep the stair mouth clear: physical walking, not teleportation.
  if(b.minX<.4&&b.maxX>-2.1&&b.maxZ>-21.0)
    return "Keep the cellar staircase landing clear.";
  return forgePlacementProblem(b,forge);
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
  table:CellarTablePlacement,room:CellarRoom,chest?:CellarChestPlacement,forge?:CellarForgePlacement,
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
        return "Excavate floor beneath the entire Galvik's Table.";
    }
  }
  for(const x of [b.minX+.02,b.maxX-.02])
    for(const z of [b.minZ+.02,b.maxZ-.02])
      if(!isCellarFloor(room,x,z))
        return "Excavate floor beneath the entire Galvik's Table.";
  if(b.minX<.4&&b.maxX>-2.1&&b.maxZ>-21)
    return "Keep the cellar staircase landing clear.";
  if(chest&&furnitureBoundsOverlap(b,furnitureBounds(chest),.12))
    return "Galvik's Table would overlap the cellar chest.";
  return forgePlacementProblem(b,forge);
}

/** Verify the complete rotated footprint AND its reserved working approach. */
export function cellarForgeProblem(forge:CellarForgePlacement,room:CellarRoom,
  chest:CellarChestPlacement,table:CellarTablePlacement):string|null{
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
      if(!isCellarFloor(room,x,z))return "Excavate floor beneath the forge and its working approach.";
  for(const x of [b.minX-.2,b.maxX+.2])
    for(const z of [b.minZ-.2,b.maxZ+.2])
      if(!isCellarFloor(room,x,z))return "Excavate floor beneath the forge and its working approach.";
  if(b.minX<.4&&b.maxX>-2.1&&b.maxZ>-21)
    return "Keep the cellar staircase landing clear.";
  // The natural pond basin is reserved even before its excavation.
  if(furnitureBoundsOverlap(b,{minX:-9.5,maxX:-7.5,minZ:CELLAR_ORIGIN_Z-1.5,maxZ:CELLAR_ORIGIN_Z+1.5},.15))
    return "Keep the underground pond basin clear.";
  if(furnitureBoundsOverlap(b,furnitureBounds(chest),.12)||
    furnitureBoundsOverlap(b,furnitureBounds(table),.12))
    return "Keep the cellar forge and its working approach clear of furniture.";
  return null;
}
