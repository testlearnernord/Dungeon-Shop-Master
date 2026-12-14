import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import {caveSurfaceUV} from "./caveSurfaceProjection.ts";

import {arenaStone} from "./arenaStone.ts";
import {reliefPair} from "./arenaDressing.ts";

export interface DungeonSurfaces {
  readonly stone: StandardMaterial;
  readonly stoneAccent: StandardMaterial;
  readonly floor: StandardMaterial;
  readonly wood: StandardMaterial;
  readonly woodEdge: StandardMaterial;
}
const cache = new WeakMap<Scene, DungeonSurfaces>();

/** The same tile pixels serve the first-person cave and its spectator scenes.
 * All accents share the original pair of GPU maps in their own scene. */
export function getDungeonSurfaces(scene: Scene): DungeonSurfaces {
  const existing=cache.get(scene);
  if(existing)return existing;
  const rock=reliefPair(scene,"dungeon-stone",arenaStone("ashlar"));
  const flags=reliefPair(scene,"dungeon-floor",arenaStone("flags"));
  const oak=reliefPair(scene,"dungeon-wood",arenaStone("oak"));
  // Anisotropy is useful on the colour layer at grazing angles. Sampling
  // the normal map at 4x as well multiplies cost across the entire floor.
  for(const pair of [rock,flags,oak]){
    pair.surface.anisotropicFilteringLevel=2;
    pair.relief.anisotropicFilteringLevel=1;
  }
  function finish(name:string,maps:typeof rock,tint:Color3,shine:number){
    const material=new StandardMaterial("dungeon-surface-"+name,scene);
    material.diffuseTexture=maps.surface;
    material.bumpTexture=maps.relief;
    material.diffuseColor=tint;
    material.specularColor=new Color3(shine,shine*.92,shine*.83);
    material.specularPower=maps===flags?27:18;
    material.ambientColor=new Color3(.025,.021,.018);
    return material;
  }
  const surfaces={
    stone:finish("stone",rock,new Color3(1.15,1.03,.96),.079),
    stoneAccent:finish("stone-highlight",rock,new Color3(1.38,1.23,1.1),.093),
    floor:finish("floor",flags,new Color3(1.19,1.10,1.01),.19),
    wood:finish("timber",oak,Color3.White(),.105),
    woodEdge:finish("timber-edge",oak,new Color3(1.27,1.23,1.18),.17),
  };
  cache.set(scene,surfaces);
  return surfaces;
}

/** Project the *same cached texture* onto every unrotated cave box in
 * world metres. This joins the 15 m original room, isolated mined 1 m tiles,
 * exposed rock caps and the cellar at the same 2 m repeat scale. The
 * projection operates on vertex data only. Geometry, collision and mining
 * picks are unchanged. Don't call on rotated stair ramps.
 */
export function applyCaveWorldUV(mesh:Mesh):void{
  const positions=mesh.getVerticesData(VertexBuffer.PositionKind);
  const normals=mesh.getVerticesData(VertexBuffer.NormalKind);
  const uvs=mesh.getVerticesData(VertexBuffer.UVKind);
  if(!positions||!normals||!uvs)return;
  for(let i=0;i<positions.length/3;i++){
    const p=i*3,uv=i*2;
    const projected=caveSurfaceUV({
      x:mesh.position.x+positions[p],
      y:mesh.position.y+positions[p+1],
      z:mesh.position.z+positions[p+2],
    },{
      x:normals[p],y:normals[p+1],z:normals[p+2],
    });
    uvs[uv]=projected.u;
    uvs[uv+1]=projected.v;
  }
  mesh.setVerticesData(VertexBuffer.UVKind,uvs,false);
}
