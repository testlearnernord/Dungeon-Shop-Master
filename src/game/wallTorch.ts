import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {Scene} from "@babylonjs/core/scene";
import {createShopRoomGeometry,type ShopRoomGeometry} from "./shopRoomGeometry.ts";
import {sideWallTorchMount,type WallTorchMount} from "./wallTorchMount.ts";

type TorchNames={light:string;flame:string;bracket:string};
type TorchMaterials={iron:StandardMaterial;wood:StandardMaterial;fire:StandardMaterial};
const materialCache=new WeakMap<Scene,TorchMaterials>();
function materials(scene:Scene):TorchMaterials{
  const old=materialCache.get(scene);if(old)return old;
  const make=(name:string,color:Color3,emission:Color3)=>{
    const mat=new StandardMaterial("wall-torch-"+name,scene);
    mat.diffuseColor=color;mat.emissiveColor=emission;
    mat.specularColor=new Color3(.12,.10,.08);
    return mat;
  };
  const shared={
    iron:make("iron",new Color3(.23,.20,.16),new Color3(.04,.035,.025)),
    wood:make("wood",new Color3(.36,.20,.10),new Color3(.045,.025,.01)),
    fire:make("flame",new Color3(1,.58,.13),new Color3(1,.42,.065)),
  };
  materialCache.set(scene,shared);return shared;
}

/** One inexpensive architectural lighting module for every room. All pieces
 * are decorative, never mining targets or blockers. Existing light count is
 * retained and no extra render callback, particle system or shadow is added. */
export function createWallTorch(scene:Scene,names:TorchNames,mount:WallTorchMount,
  intensity:number,range:number){
  const mat=materials(scene);
  const parts:{mesh:Mesh;y:number;forward:number}[]=[];
  const part=(mesh:Mesh,y:number,forward:number,material:StandardMaterial)=>{
    mesh.material=material;mesh.isPickable=false;mesh.checkCollisions=false;
    parts.push({mesh,y,forward});
  };
  part(MeshBuilder.CreateBox(names.bracket,{width:.26,height:.37,depth:.065},scene),
    0,.025,mat.iron);
  part(MeshBuilder.CreateBox(names.bracket+"-arm",{width:.115,height:.11,depth:.39},scene),
    -.025,.205,mat.iron);
  part(MeshBuilder.CreateCylinder(names.bracket+"-handle",{height:.47,diameter:.115,tessellation:7},scene),
    .15,.38,mat.wood);
  part(MeshBuilder.CreateCylinder(names.bracket+"-cup",{height:.18,diameterTop:.25,diameterBottom:.12,tessellation:8},scene),
    .39,.38,mat.iron);
  const flame=MeshBuilder.CreateSphere(names.flame,{diameter:.18,segments:7},scene);
  flame.scaling.set(.81,1.65,.81);
  part(flame,.57,.38,mat.fire);
  const light=new PointLight(names.light,new Vector3(),scene);
  light.diffuse=new Color3(1,.55,.23);light.intensity=intensity;light.range=range;
  const move=(pose:WallTorchMount)=>{
    const yaw=Math.atan2(pose.nx,pose.nz);
    for(const {mesh,y,forward} of parts){
      mesh.position.set(pose.x+pose.nx*forward,pose.y+y,pose.z+pose.nz*forward);
      mesh.rotation.y=yaw;
    }
    light.position.set(pose.x+pose.nx*.38,pose.y+.64,pose.z+pose.nz*.38);
  };
  move(mount);
  return {move};
}
type SideTorch={side:-1|1;localZ:number;floorY:number;originZ:number;
  scope:"shop"|"cellar";move:(mount:WallTorchMount)=>void};
const sideTorches=new WeakMap<Scene,SideTorch[]>();
export function createSideWallTorch(scene:Scene,names:TorchNames,scope:"shop"|"cellar",
  side:-1|1,localZ:number,floorY:number,originZ:number,intensity:number,range:number):void{
  const torch=createWallTorch(scene,names,
    sideWallTorchMount(createShopRoomGeometry(),side,localZ,floorY,originZ),intensity,range);
  const entries=sideTorches.get(scene)??[];
  entries.push({scope,side,localZ,floorY,originZ,move:torch.move});
  sideTorches.set(scene,entries);
}
export function updateSideWallTorches(scene:Scene,scope:"shop"|"cellar",room:ShopRoomGeometry):void{
  for(const torch of sideTorches.get(scene)??[]){
    if(torch.scope!==scope)continue;
    torch.move(sideWallTorchMount(room,torch.side,torch.localZ,torch.floorY,torch.originZ));
  }
}
