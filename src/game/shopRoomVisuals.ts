import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { getDungeonSurfaces,applyCaveWorldUV } from "./dungeonSurfaces.ts";
import type { Scene } from "@babylonjs/core/scene";
import {CELLAR_ORIGIN_Z,CELLAR_FLOOR_Y} from "./cellarRoom.ts";
import {isPondBasinCell} from "./cellarPond.ts";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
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
  // The damp blue-green seam marks pond rock on the existing mineable
  // wall faces. It has no separate collision, mining or saving logic.
  const dampStone=cellar?new StandardMaterial("cellar-pond-damp-stone",scene):null;
  if(dampStone){
    // Cloning a StandardMaterial would duplicate both DynamicTextures.
    dampStone.diffuseTexture=surfaces.stone.diffuseTexture;
    dampStone.bumpTexture=surfaces.stone.bumpTexture;
    dampStone.specularColor=surfaces.stone.specularColor.clone();
    dampStone.specularPower=surfaces.stone.specularPower;
    dampStone.diffuseColor=new Color3(.12,.29,.29);
    dampStone.emissiveColor=new Color3(.018,.075,.085);
  }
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
    const minedLeft=room.excavatedCells.some(key=>Number(key.split(",")[0])<0);
    const minedRight=room.excavatedCells.some(key=>Number(key.split(",")[0])>0);
    originalWalls[0]?.setEnabled(!minedLeft);
    originalWalls[1]?.setEnabled(!minedRight);
    if(room.expansionTier>0){
      for(const entry of room.excavatedCells){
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
      for(const face of shopRockFaces(room)){
        const originalSide=face.width===.4&&face.depth===1&&
          Math.abs(face.x)===7.5;
        const side=face.x<0?0:1;
        const untouched=originalSide&&(side===0?!minedLeft:!minedRight);
        if(untouched&&!face.mineCell)continue;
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
          const damp=cellar&&!!face.mineCell&&isPondBasinCell(face.mineCell);
          wall.material=damp&&dampStone?dampStone:surfaces.stone;
          wall.checkCollisions=!untouched;
          if(untouched){
            wall.visibility=damp?.70:0.000001;
          }
          applyCaveWorldUV(wall);
          if(face.mineCell)wall.metadata=cellar
            ?{cellarMineCell:face.mineCell}:{level5MineCell:face.mineCell};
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
