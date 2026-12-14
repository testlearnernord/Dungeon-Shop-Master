import {wallTorchAtWall,torchMeshRegion,type WallTorchPlacement} from "./wallTorchSupport.ts";
import type {BuybackPlacement} from "./buybackChestPlacement.ts";
import type { CounterPlacement, ShelfId, ShelfPlacement } from "./shopLayout.ts";
import {furnitureDefinition,isWallTorchId,WALL_TORCH_IDS,type WallTorchId,type FurnitureSurface} from "./furnitureRegistry.ts";
import {isShelfId} from "./shopLayout.ts";
import type {BedroomFurnitureId,BedroomFurniturePlacement} from "./bedroomFurniture.ts";
import {isBedroomFurnitureId} from "./bedroomFurniture.ts";
import type {CellarChestPlacement,CellarTablePlacement,CellarForgePlacement,CellarPondPlacement,CellarGraveyardPlacement} from "./cellarRoom.ts";
import {rosterBoardAtWall,type RosterBoardPlacement} from "./rosterBoardPlacement.ts";
import {wallPortraitAtWall,type WallPortraitPlacement} from "./wallPortraitPlacement.ts";
import {wallClockAtWall,type WallClockPlacement} from "./wallClockPlacement.ts";
import {shopFixtureBounds} from "./furnitureRegistry.ts";
import {overlapsShopPortalClearance} from "./shopPortal.ts";
import {wallFurnitureAtWall} from "./wallFurniturePlacement.ts";

export type FurnitureId=ShelfId|WallTorchId|"counter"|BedroomFurnitureId|"adventurer-board"|"galvik-portrait"|"cellar-chest"|"cellar-table"|"cellar-forge"|"cellar-pond"|"cellar-graveyard"|"recovered-goods-chest"|"world-clock";
export type BlueprintSurface=FurnitureSurface;
export type FurnitureDraft=ShelfPlacement|(CounterPlacement&{readonly id:"counter"})|BedroomFurniturePlacement|
  (RosterBoardPlacement&{readonly id:"adventurer-board"})|
  (WallPortraitPlacement&{readonly id:"galvik-portrait"})|
  (WallClockPlacement&{readonly id:"world-clock"})|CellarChestPlacement|CellarTablePlacement|CellarForgePlacement|CellarPondPlacement|CellarGraveyardPlacement|BuybackPlacement|WallTorchPlacement;

export interface FurnitureDefinition {
  readonly id:FurnitureId;
  readonly label:string;
  readonly surfaces:readonly BlueprintSurface[];
  readonly width:number;
  readonly depth:number;
  readonly height:number;
}

const CATALOG_IDS:readonly Exclude<FurnitureId,ShelfId>[]=[
  "counter","desk","chest","cellar-chest","cellar-table","recovered-goods-chest","cellar-forge","cellar-pond","cellar-graveyard","candle","bed","adventurer-board","world-clock",...WALL_TORCH_IDS,
];
export const FURNITURE_CATALOG:readonly FurnitureDefinition[]=CATALOG_IDS.map(id=>{
  const definition=furnitureDefinition(id);
  return {id,label:definition.label,surfaces:definition.surfaces,
    width:definition.width,depth:definition.depth,height:definition.height};
});

export const snapQuarter=(value:number):number=>Math.round(value*4)/4;

export function surfaceFromMesh(name:string):BlueprintSurface|null {
  if(name==="stone-floor"||name==="bedroom-floor-skin"||
     name==="cellar-floor"||
     /^(?:cellar-)?excavated-floor--?\d+,-?\d+$/.test(name))return "floor";
  if(name==="stone-ceiling"||name==="cellar-ceiling")return "ceiling";
  if(/^(?:cellar-(?:left-wall|right-wall|rear-wall|front-left|front-right|stair-wall--?1)|bedroom-(?:left-wall|right-wall|rear-left|rear-right|door-left-pier|door-right-pier|secret-lintel|door-lintel))$/.test(name))return "rock-wall";
  if(/^(?:cellar-)?excavation-rock-face--?\d+(?:\.\d+)?:-?\d+(?:\.\d+)?:\d+(?:\.\d+)?:\d+(?:\.\d+)?:(?:-?\d+)?:(?:-?\d+)?:(?:true|false)$/.test(name))
    return "rock-wall";
  if(name==="left-wall")return "left-wall";
  if(name==="right-wall")return "right-wall";
  if(name==="front-left-wall"||name==="front-right-wall")return "front-wall";
  if(name==="back-left-wall"||name==="back-middle-wall")
    return "back-wall";
  return null;
}

/** Structural surfaces occlude the editor even when intentionally excluded
 * from ordinary gameplay interaction picks (e.g. bedroom masonry). */
export function isBlueprintRaySurface(mesh:{name:string;isEnabled():boolean;isVisible:boolean;visibility:number}):boolean{
  return mesh.isEnabled()&&mesh.isVisible&&mesh.visibility>.001&&surfaceFromMesh(mesh.name)!==null;
}

/** Reject a picked surface from another floor before projecting a 2D pose.
 * Do not filter the wrong surface out of the ray and pick geometry behind it. */
export function surfaceForFurniture(id:FurnitureId,meshName:string):BlueprintSurface|null{
  const surface=surfaceFromMesh(meshName);
  if(isWallTorchId(id))return torchMeshRegion(id,meshName)?surface:null;
  const cellar=id==="cellar-chest"||id==="cellar-table"||id==="cellar-forge"||id==="cellar-pond"||id==="cellar-graveyard";
  if(cellar!==meshName.startsWith("cellar-"))return null;
  if(meshName.startsWith("bedroom-")&&!isBedroomFurnitureId(id))return null;
  return surface;
}

/** Shelves are floor-supported but may snap against the same exposed rock
 * boundary as wall-mounted objects. Convert the wall-facing pose into the
 * shelf local +X orientation and leave room for its actual back footprint. */
function shelfAtRockWall(hit:{readonly x:number;readonly z:number},room:import("./shopRoomGeometry.ts").ShopRoomGeometry):Omit<ShelfPlacement,"id">|null{
  const wall=wallFurnitureAtWall("rock-wall",hit,room);
  if(!wall)return null;
  switch(wall.rotation){
    case 0:return {x:wall.x,z:wall.z-.25,rotation:1};
    case 1:return {x:wall.x-.25,z:wall.z,rotation:2};
    case 2:return {x:wall.x,z:wall.z+.25,rotation:3};
    case 3:return {x:wall.x+.25,z:wall.z,rotation:0};
  }
}

export function blueprintAtSurface(
  id:FurnitureId,surface:BlueprintSurface,
  hit:{readonly x:number;readonly z:number},
  rotation:0|1|2|3,
  room?:import("./shopRoomGeometry.ts").ShopRoomGeometry,
):FurnitureDraft|null {
  if(!Number.isFinite(hit.x)||!Number.isFinite(hit.z))return null;
  const permitted=furnitureDefinition(id).surfaces;
  if(!permitted.includes(surface))return null;
  if(isWallTorchId(id))return room?wallTorchAtWall(id,hit,room):null;
  if(id==="adventurer-board"){
    const wall=rosterBoardAtWall(surface,hit,room);
    return wall?{id,...wall}:null;
  }
  if(id==="galvik-portrait"){
    const wall=wallPortraitAtWall(surface,hit,room);
    return wall?{id,...wall}:null;
  }
  if(id==="world-clock"){
    const wall=wallClockAtWall(surface,hit,room);
    return wall?{id,...wall}:null;
  }
  if(surface==="floor"){
    const x=snapQuarter(hit.x),z=snapQuarter(hit.z);
    return {id,x,z,rotation} as FurnitureDraft;
  }
  if(id==="counter"||isBedroomFurnitureId(id))return null;
  const wallAnchor:{[K in Exclude<BlueprintSurface,"floor"|"ceiling"|"rock-wall">]:
    {x:number;z:number;rotation:0|1|2|3}}={
    "left-wall":{x:-7,z:snapQuarter(hit.z),rotation:0},
    "right-wall":{x:7,z:snapQuarter(hit.z),rotation:2},
    "front-wall":{x:snapQuarter(hit.x),z:-6.75,rotation:3},
    "back-wall":{x:snapQuarter(hit.x),z:6.75,rotation:1},
  };
  if(surface==="ceiling")return null;
  const anchor=surface==="rock-wall"?(room&&isShelfId(id)?shelfAtRockWall(hit,room):null):wallAnchor[surface];
  if(!anchor)return null;
  const mount={id,...anchor};
  // A large shelf can reach the blocked section from a crosshair just
  // outside its edges. Preview MUST share actual-commit footprint clearance.
  if(isShelfId(id)&&overlapsShopPortalClearance(
    shopFixtureBounds("shelf",mount),0.04))return null;
  return mount;
}
