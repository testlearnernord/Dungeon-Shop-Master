import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import type {Scene} from "@babylonjs/core/scene";
import type {GameStore} from "./gameStore.ts";
import {wallTorchPose,wallTorchY,type WallTorchPlacement} from "./wallTorchSupport.ts";
import {WALL_TORCH_IDS,turnShopOffset,type WallTorchId} from "./furnitureRegistry.ts";

type SideSupport={scope:"shop"|"cellar";side:-1|1;row:number};
interface TorchOptions{
  light:string;flame:string;bracket:string;
  wallX:number;wallZ:number;flameY:number;
  inwardX:-1|0|1;inwardZ:-1|0|1;
  intensity:number;range:number;support?:SideSupport;
}
const moving=new WeakMap<Scene,Array<{id:WallTorchId;mount:(pose:WallTorchPlacement)=>void}>>();
const lightNames=["torch-0","torch-1","torch-2","bedroom-door-torch-light","cellar-torch-0","cellar-torch-1","cellar-torch-2"];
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
  const id=WALL_TORCH_IDS[lightNames.indexOf(o.light)]!;
  const plate=MeshBuilder.CreateBox(o.light+"-wall-plate",
    {width:.26,height:.32,depth:.08},scene);
  const bracket=MeshBuilder.CreateBox(o.bracket,
    {width:.12,height:.12,depth:.48},scene);
  const shaft=MeshBuilder.CreateCylinder(o.light+"-shaft",
    {diameter:.14,height:.52,tessellation:8},scene);
  const collar=MeshBuilder.CreateCylinder(o.light+"-collar",
    {diameter:.23,height:.13,tessellation:8},scene);
  const flame=MeshBuilder.CreateSphere(o.flame,{diameter:.18,segments:8},scene);
  flame.scaling.y=1.65;
  plate.material=bracket.material=collar.material=iron;
  shaft.material=wood;flame.material=fire;
  for(const mesh of [plate,bracket,shaft,collar,flame]){
    mesh.isPickable=mesh===plate||mesh===bracket||mesh===shaft;mesh.checkCollisions=false;
    if(mesh.isPickable)mesh.metadata={wallTorchId:id};
  }
  const lamp=new PointLight(o.light,Vector3.Zero(),scene);
  lamp.diffuse=new Color3(1,.53,.22);
  lamp.intensity=o.intensity;lamp.range=o.range;
  const mount=(pose:WallTorchPlacement)=>{
    const at=(d:number,y:number)=>{
      const offset=turnShopOffset(0,d,pose.rotation);
      return new Vector3(pose.x+offset.x,wallTorchY(pose)+y,pose.z+offset.z);
    };
    plate.rotation.y=bracket.rotation.y=pose.rotation*Math.PI/2;
    plate.position.copyFrom(at(.025,-.36));
    bracket.position.copyFrom(at(.24,-.36));
    shaft.position.copyFrom(at(.45,-.29));
    collar.position.copyFrom(at(.45,-.12));
    flame.position.copyFrom(at(.45,0));
    lamp.position.copyFrom(flame.position);
  };
  mount({id,x:o.wallX,z:o.wallZ,rotation:o.inwardX===1?1:o.inwardX===-1?3:o.inwardZ===-1?2:0});
  const list=moving.get(scene)??[];
  list.push({id,mount});moving.set(scene,list);
  return lamp;
}

/** Observe only committed topology or furniture changes, never world ticks. */
export function setupWallTorchPlacements(scene:Scene,store:GameStore):void{
  let shop:typeof store.state.shopRoom|undefined,cellar:typeof store.state.cellarRoom|undefined,
    placements:typeof store.state.wallTorches;
  const sync=()=>{
    const state=store.state;
    if(shop===state.shopRoom&&cellar===state.cellarRoom&&placements===state.wallTorches)return;
    shop=state.shopRoom;cellar=state.cellarRoom;placements=state.wallTorches;
    for(const {id,mount} of moving.get(scene)??[])mount(wallTorchPose(id,state));
  };
  store.subscribe(sync);sync();
}
