import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { getDungeonSurfaces,applyCaveWorldUV } from "./dungeonSurfaces.ts";
import type { Scene } from "@babylonjs/core/scene";
import {CELLAR_ORIGIN_Z,CELLAR_FLOOR_Y,CELLAR_HALF_WIDTH,CELLAR_WALL_X,cellarFloorPlan} from "./cellarRoom.ts";
import { createShopRoomGeometry, type ShopRoomGeometry } from "./shopRoomGeometry.ts";
import { shopRockFaces } from "./shopWallFaces.ts";

/** Apply only topology deltas. Mining one cell must not dispose and rebuild
 * every existing floor, ceiling and wall slice. That generated large Babylon
 * mesh/geometry spikes during repeated swings, especially in big excavations.
 * Stable mesh names, UV inheritance and original-wall behaviour are retained.
 */
export function createShopRoomVisuals(scene:Scene,scope:"shop"|"cellar"="shop") {
  const cellar=scope==="cellar";
  const prefix=cellar?"cellar-":"";
  const originZ=cellar?CELLAR_ORIGIN_Z:0;
  const floorY=cellar?CELLAR_FLOOR_Y:0;
  const surfaces=getDungeonSurfaces(scene);
  const wallX=cellar?CELLAR_WALL_X:7.5;
  const blocks=new Map<string,Mesh>();
  let previous="";
  const originalWalls=[
    scene.getMeshByName(prefix+"left-wall") as Mesh|null,
    scene.getMeshByName(prefix+"right-wall") as Mesh|null,
  ];
  function update(room:ShopRoomGeometry=createShopRoomGeometry()):void {
    const signature=JSON.stringify(room);
    if(signature===previous)return;
    previous=signature;
    const keep=new Set<string>();
    const ensure=(key:string,create:()=>Mesh):void=>{
      keep.add(key);
      if(!blocks.has(key))blocks.set(key,create());
    };
    // Only older, deeper side tunnels need individual floor and cap meshes.
    const extra=cellar?room.excavatedCells.filter(key=>Math.abs(Number(key.split(",")[0]))>CELLAR_HALF_WIDTH):room.excavatedCells;
    const minedLeft=extra.some(key=>Number(key.split(",")[0])<0);
    const minedRight=extra.some(key=>Number(key.split(",")[0])>0);
    originalWalls[0]?.setEnabled(!minedLeft);
    originalWalls[1]?.setEnabled(!minedRight);
    if(room.expansionTier>0&&(!cellar||extra.length)){
      for(const entry of extra){
        const [x,z]=entry.split(",").map(Number);
        ensure("floor:"+entry,()=>{
          const floor=MeshBuilder.CreateBox(`${prefix}excavated-floor-${entry}`,
            {width:1,height:.4,depth:1},scene);
          floor.position.set(x,floorY-.2,z+originZ);
          floor.material=surfaces.floor;
          applyCaveWorldUV(floor);
          floor.checkCollisions=true;
          floor.isPickable=true;
          return floor;
        });
        ensure("ceiling:"+entry,()=>{
          const ceiling=MeshBuilder.CreateBox(`${prefix}excavated-ceiling-${entry}`,
            {width:1,height:.35,depth:1},scene);
          ceiling.position.set(x,floorY+4.1,z+originZ);
          ceiling.material=cellar?surfaces.stone:surfaces.wood;
          applyCaveWorldUV(ceiling);
          ceiling.checkCollisions=true;
          ceiling.isPickable=false;
          return ceiling;
        });
      }
      for(const face of shopRockFaces(cellar?cellarFloorPlan(room):room)){
        // The full-width front and rear walls already close the hall.
        if(cellar&&face.depth===.4&&Math.abs(face.x)<=CELLAR_HALF_WIDTH)continue;
        const originalSide=face.width===.4&&face.depth===1&&
          Math.abs(face.x)===wallX;
        const side=face.x<0?0:1;
        const untouched=originalSide&&(side===0?!minedLeft:!minedRight);
        if(untouched&&(cellar||!face.mineCell))continue;
        const key="rock:"+[face.x,face.z,face.width,face.depth,
          face.mineCell?.x??"",face.mineCell?.z??"",untouched].join(":");
        ensure(key,()=>{
          // Stable topology-based names replace old index-based identities.
          // A neighbour's index used to change whenever a cell was mined.
          // The shop's original front/rear walls are centred at Z=±7,
          // not the cell rim (±7.5). Extend only the first exposed end
          // cap into that join, preserving the original mounting planes,
          // logical face identity and the cellar's different geometry.
          const joinsShopCorner=!cellar&&Math.abs(face.x)===8&&
            Math.abs(face.z)===7.5&&face.width===1&&face.depth===.4;
          const wall=MeshBuilder.CreateBox(prefix+"excavation-rock-face-"+key.slice(5),
            {width:untouched?face.width*.1:face.width+(joinsShopCorner?.2:0),
              height:4,depth:face.depth+(joinsShopCorner?.15:0)},scene);
          wall.position.set(untouched?(side===0?-7.24:7.24):
            face.x-(joinsShopCorner?Math.sign(face.x)*.1:0),
            floorY+2,face.z+originZ-(joinsShopCorner?Math.sign(face.z)*.075:0));
          wall.material=surfaces.stone;
          wall.checkCollisions=!untouched;
          if(untouched)wall.visibility=.000001;
          applyCaveWorldUV(wall);
          if(!cellar&&face.mineCell)wall.metadata={level5MineCell:face.mineCell};
          return wall;
        });
      }
    }
    // Meshes still representing rock or floor are retained verbatim. Only
    // disappeared faces are disposed, never the complete excavated cave.
    for(const [key,mesh] of blocks){
      if(keep.has(key))continue;
      mesh.dispose();
      blocks.delete(key);
    }
  }
  return {update,dispose:()=>{
    blocks.forEach(mesh=>mesh.dispose());
    blocks.clear();
    originalWalls.forEach(wall=>wall?.setEnabled(true));
  }};
}
