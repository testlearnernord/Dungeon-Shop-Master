import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import type {Scene} from "@babylonjs/core/scene";
import type {ShopRoomGeometry} from "./shopRoomGeometry.ts";
import {sideTorchWallX} from "./wallTorchSupport.ts";

type SideSupport={scope:"shop"|"cellar";side:-1|1;row:number};
interface TorchOptions{
  light:string;flame:string;bracket:string;
  wallX:number;wallZ:number;flameY:number;
  inwardX:-1|0|1;inwardZ:-1|0|1;
  intensity:number;range:number;support?:SideSupport;
}
const moving=new WeakMap<Scene,Array<{support:SideSupport;mount:(x:number)=>void}>>();
const materials=new WeakMap<Scene,{iron:StandardMaterial;wood:StandardMaterial;fire:StandardMaterial}>();
function torchMaterials(scene:Scene){
  const existing=materials.get(scene);if(existing)return existing;
  const iron=new StandardMaterial("wall-torch-iron",scene);
  iron.diffuseColor=new Color3(.19,.14,.10);
  const wood=new StandardMaterial("wall-torch-wood",scene);
  wood.diffuseColor=new Color3(.35,.20,.09);
  const fire=new StandardMaterial("wall-torch-fire",scene);
  fire.diffuseColor=new Color3(1,.55,.12);
  fire.emissiveColor=new Color3(1,.48,.12);
  const result={iron,wood,fire};materials.set(scene,result);return result;
}

/** One mounted fixture for the shop, bedroom, stairs and cellar. Keep
 * lights and their flame meshes in lockstep; no extra lights or timers. */
export function createWallTorch(scene:Scene,o:TorchOptions):PointLight{
  const {iron,wood,fire}=torchMaterials(scene);
  const alongX=o.inwardX!==0;
  const plate=MeshBuilder.CreateBox(o.light+"-wall-plate",
    {width:alongX?.08:.26,height:.32,depth:alongX?.26:.08},scene);
  const bracket=MeshBuilder.CreateBox(o.bracket,
    {width:alongX?.48:.12,height:.12,depth:alongX?.12:.48},scene);
  const shaft=MeshBuilder.CreateCylinder(o.light+"-shaft",
    {diameter:.14,height:.52,tessellation:8},scene);
  const collar=MeshBuilder.CreateCylinder(o.light+"-collar",
    {diameter:.23,height:.13,tessellation:8},scene);
  const flame=MeshBuilder.CreateSphere(o.flame,{diameter:.18,segments:8},scene);
  flame.scaling.y=1.65;
  plate.material=bracket.material=collar.material=iron;
  shaft.material=wood;flame.material=fire;
  for(const mesh of [plate,bracket,shaft,collar,flame]){
    mesh.isPickable=false;mesh.checkCollisions=false;
  }
  const lamp=new PointLight(o.light,Vector3.Zero(),scene);
  lamp.diffuse=new Color3(1,.53,.22);
  lamp.intensity=o.intensity;lamp.range=o.range;
  const mount=(wallX:number)=>{
    const at=(d:number,y:number)=>new Vector3(
      wallX+o.inwardX*d,o.flameY+y,o.wallZ+o.inwardZ*d);
    plate.position.copyFrom(at(.025,-.36));
    bracket.position.copyFrom(at(.24,-.36));
    shaft.position.copyFrom(at(.45,-.29));
    collar.position.copyFrom(at(.45,-.12));
    flame.position.copyFrom(at(.45,0));
    lamp.position.copyFrom(flame.position);
  };
  mount(o.wallX);
  if(o.support){
    const list=moving.get(scene)??[];
    list.push({support:o.support,mount});moving.set(scene,list);
  }
  return lamp;
}

/** Called only when the authoritative room topology changes, including
 * initial load. Fixed lights never create gameplay or saved state. */
export function syncSideWallTorches(scene:Scene,scope:SideSupport["scope"],room:ShopRoomGeometry):void{
  for(const {support,mount} of moving.get(scene)??[]){
    if(support.scope===scope)mount(sideTorchWallX(room,support.side,support.row));
  }
}
