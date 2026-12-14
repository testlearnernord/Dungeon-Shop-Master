import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {fireMaterial,Stonework,aura} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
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
/** One mounted fixture for the shop, bedroom, stairs and cellar. Keep
 * lights and their flame meshes in lockstep; no extra lights or timers. */
export function createWallTorch(scene:Scene,o:TorchOptions):PointLight{
  const {iron,wood,bronze,gold}=shopFinish(scene);
  const id=WALL_TORCH_IDS[lightNames.indexOf(o.light)]!;
  const plate=MeshBuilder.CreateBox(o.light+"-wall-plate",
    {width:.26,height:.32,depth:.08},scene);
  const bracket=MeshBuilder.CreateBox(o.bracket,
    {width:.12,height:.12,depth:.48},scene);
  const shaft=MeshBuilder.CreateCylinder(o.light+"-shaft",
    {diameter:.14,height:.52,tessellation:8},scene);
  const collar=MeshBuilder.CreateCylinder(o.light+"-collar",
    {diameter:.23,height:.13,tessellation:8},scene);
  const flame=MeshBuilder.CreatePlane(o.flame,{width:.27,height:.39},scene);
  flame.billboardMode=Mesh.BILLBOARDMODE_Y;
  const pool=aura(scene,0,0,0,"#ff8627",1.17,.54);
  const work=new Stonework(scene,o.light+"-scrollwork");
  work.block(bronze,0,0,.045,.214,.274,.021);
  work.block(iron,0,0,.06,.179,.24,.02);
  for(const sign of [-1,1]){
    work.block(gold,0,sign*.169,.02,.094,.094,.04).rotation.z=Math.PI/4;
    work.drum(gold,.087*sign,.105,.061,.023,.013,.018,8).rotation.x=Math.PI/2;
  }
  work.block(bronze,0,-.116,.239,.052,.059,.434).rotation.x=-.57;
  work.drum(bronze,0,.224,.425,.182,.098,.326,10);
  work.drum(iron,0,.276,.425,.342,.032);
  work.drum(gold,0,.296,.425,.354,.012);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    work.drum(bronze,.151*Math.sin(a),.324,.425+.151*Math.cos(a),.036,.084,.013,5);
  }
  work.finish(plate);
  plate.material=bracket.material=collar.material=iron;
  shaft.material=wood;flame.material=fireMaterial(scene);
  for(const mesh of [plate,bracket,shaft,collar,flame]){
    mesh.isPickable=mesh===plate||mesh===bracket||mesh===shaft;mesh.checkCollisions=false;
    if(mesh.isPickable)mesh.metadata={wallTorchId:id};
  }
  const lamp=new PointLight(o.light,Vector3.Zero(),scene);
  lamp.diffuse=new Color3(1,.53,.22);
  lamp.intensity=o.intensity;lamp.range=o.range;
  const phase=lightNames.indexOf(o.light)*1.71;
  scene.onBeforeRenderObservable.add(()=>{
    const t=performance.now()*.001;
    const wave=Math.sin(t*7+phase)+.55*Math.sin(t*17+2*phase);
    flame.scaling.set(1-.055*wave,1+.095*wave,1);
    pool.visibility=.51+.056*wave;
    lamp.intensity=o.intensity*(1+.035*wave);
  });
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
    pool.position.copyFrom(at(.45,.084));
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
