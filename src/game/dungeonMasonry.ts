import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {Vector3} from "@babylonjs/core/Maths/math.vector";
import type {Scene} from "@babylonjs/core/scene";
import {getDungeonSurfaces} from "./dungeonSurfaces.ts";
import type {DungeonLayout} from "./dungeonLayout.ts";
import {DUNGEON_WORLD_TILE_SIZE as TILE_SIZE} from "./dungeonObservationOrientation.ts";
import {ROOM_THEMES,ROOM_SURFACE_TINTS,dungeonRoomArtPlan,dungeonRoomTileThemes} from "./dungeonRoomArtPlan.ts";

/** Both scales sample the entire authored atlas once per tile. The room
 * material owns no texture. Its scene's cave palette owns the maps. */
export function createRoomStones(scene:Scene,floor:StandardMaterial,prefix="dungeon-room-flagstone-"){
  return new Map(ROOM_THEMES.map(theme=>{
    const mat=new StandardMaterial(prefix+theme,scene);
    mat.diffuseTexture=floor.diffuseTexture;
    mat.bumpTexture=floor.bumpTexture;
    mat.diffuseColor=new Color3(...ROOM_SURFACE_TINTS[theme]);
    mat.specularColor=floor.specularColor.clone();
    mat.specularPower=floor.specularPower;
    mat.ambientColor=floor.ambientColor.clone();
    return [theme,mat] as const;
  }));
}

export function shadeWallCrown(mesh:Mesh,floor:number){
  // Recede the cut surface into shadow. Colour only the upward face of
  // the instanced source so the exposed wall keeps its shared stone relief.
  const normals=mesh.getVerticesData(VertexBuffer.NormalKind)!;
  const colours:number[]=[];
  for(let i=1;i<normals.length;i+=3)
    if(normals[i]>.9)colours.push(...(floor===3?[.41,.43,.50,1]:[.32,.33,.40,1]));
    else colours.push(1,1,1,1);
  mesh.setVerticesData(VertexBuffer.ColorKind,colours);
}

export const WALL_HEIGHT=4.5;

/** Scene-local tile sources shared by LIVE and the threshold. Callers own
 * visibility, lighting groups and camera origin, never a second tile map. */
export function dungeonTileSources(scene:Scene,layout:DungeonLayout){
  // Spectator geometry uses the SAME authored stone/flagstone textures as
  // Galvik's main cave, cellar and excavated passages. Room tint preserves
  // the existing room/corridor readability without an alternate stone art.
  const cave=getDungeonSurfaces(scene);
  const rock=cave.stone;
  const floor=cave.floor;
  // DynamicTexture.clone does not guarantee copying its painted canvas.
  // Use the same baked texture as corridors and Galvik's Table.
  const roomArt=dungeonRoomArtPlan(layout);
  const roomThemes=dungeonRoomTileThemes(layout,roomArt);
  const roomStone=createRoomStones(scene,floor);
  // Instances share GPU buffers. Each layout cell is an actual rendered tile,
  // while the exact same tile map can later drive physical navigation.
  const wallPrefab=MeshBuilder.CreateBox("dungeon-wall-template",{
    width:TILE_SIZE-0.025,height:WALL_HEIGHT,depth:TILE_SIZE-0.025,
  },scene);
  shadeWallCrown(wallPrefab,layout.floor);
  wallPrefab.material=rock;
  wallPrefab.isPickable=false;
  const floorPrefab=MeshBuilder.CreateBox("dungeon-floor-template",{
    width:TILE_SIZE,height:0.09,depth:TILE_SIZE,
  },scene);
  floorPrefab.material=floor;
  const roomPrefabs=new Map(ROOM_THEMES.map(theme=>{
    const mesh=MeshBuilder.CreateBox(theme==="hall"?"dungeon-room-template":"dungeon-room-template-"+theme,{
      width:TILE_SIZE,height:0.10,depth:TILE_SIZE,
    },scene);
    mesh.material=roomStone.get(theme)!;
    mesh.position.y=-900;
    return [theme,mesh] as const;
  }));
  // Keep source geometry enabled off-map: Babylon instances depend on
  // their source mesh remaining visible even when individual tiles are fogged.
  wallPrefab.position.y=-900;
  floorPrefab.position.y=-900;
  function floorAt(cell:number,room:boolean){
    return room?roomPrefabs.get(roomThemes.get(cell)??"hall")!:floorPrefab;
  }
  return {roomArt,roomThemes,wallPrefab,floorAt};
}

export function createGalleryLanterns(scene:Scene){
  const gold=new StandardMaterial("gallery-light-orb",scene);
  gold.disableLighting=true;gold.emissiveColor=new Color3(1,.66,.23);
  const brass=new StandardMaterial("gallery-lantern-brass",scene);
  brass.diffuseColor=Color3.FromHexString("#b89151");brass.specularColor=new Color3(.3,.22,.11);
  return (cell:number,p:Vector3,own:(mesh:Mesh)=>void)=>{
    const part=(mesh:Mesh,y:number,mat:StandardMaterial)=>{
      mesh.position.copyFrom(p);mesh.position.y=y;mesh.material=mat;mesh.isPickable=false;
      own(mesh);return mesh;
    };
    const orb=part(MeshBuilder.CreateSphere("gallery-light-source-"+cell,{diameter:.58,segments:12},scene),1.45,gold);
    // A small floating cage, not an invisible point or black floor decal.
    for(const [suffix,y] of [["base",1.14],["crown",1.76]] as const)
      part(MeshBuilder.CreateCylinder("gallery-lantern-"+suffix+"-"+cell,{diameter:.75,height:.12,tessellation:10},scene),y,brass);
    for(let i=0;i<4;i++){
      const rail=part(MeshBuilder.CreateBox("gallery-lantern-rib-"+cell+"-"+i,{width:.066,height:.63,depth:.066},scene),1.45,brass);
      rail.position.x+=Math.cos(i*Math.PI/2)*.34;rail.position.z+=Math.sin(i*Math.PI/2)*.34;
    }
    return orb;
  };
}
