import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {shopFinish} from "./shopJoinery.ts";
import {aura,contact,fireMaterial,Stonework} from "./arenaDressing.ts";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {Scene} from "@babylonjs/core/scene";
import {CELLAR_FLOOR_Y,cellarForgePose} from "./cellarRoom.ts";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {GameStore} from "./gameStore.ts";
import {getDungeonSurfaces} from "./dungeonSurfaces.ts";

export {CELLAR_FORGE_POSITION} from "./cellarRoom.ts";

/** One movable physical workbench. Detailed stone, hot coals and tools sit
 * inside the original collider footprint; only the anvil accepts E/click.
 * Fire and craft sparks are bounded presentation, never a crafting timer. */
export function setupCellarForgeVisuals(scene:Scene,store:GameStore){
  const surfaces=getDungeonSurfaces(scene);
  const root=new TransformNode("cellar-forge-root",scene);
  let pose=cellarForgePose(store.state);
  const sync=()=>{
    pose=cellarForgePose(store.state);
    root.position.set(pose.x,CELLAR_FLOOR_Y,pose.z);
    root.rotation.y=pose.rotation*Math.PI/2;
  };
  sync();
  store.subscribe(()=>{if(cellarForgePose(store.state)!==pose)sync();});
  const mat=(name:string,color:Color3,glow?:Color3)=>{
    const value=new StandardMaterial("cellar-forge-"+name,scene);
    value.diffuseColor=color;
    value.specularColor=new Color3(.18,.16,.13);
    if(glow)value.emissiveColor=glow;
    return value;
  };
  const steel=mat("steel",new Color3(.38,.39,.43));
  const brushed=new DynamicTexture("cellar-worn-steel",{width:256,height:256},scene,true);
  const c=brushed.getContext() as CanvasRenderingContext2D;
  const stain=c.createLinearGradient(0,0,38,256);
  stain.addColorStop(0,"#ecdfce");stain.addColorStop(.26,"#a3abb3");
  stain.addColorStop(.83,"#6e717a");stain.addColorStop(1,"#b6ad98");
  c.fillStyle=stain;c.fillRect(0,0,256,256);
  for(let i=1;i<960;i++){
    const x=(i*163)%256,y=(i*71+i*i)%257;
    c.strokeStyle=i%3?"#080c1919":"#fff7dd2b";c.lineWidth=.85;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+2+(i*29)%40,y+Math.sin(i*3.1)*8);c.stroke();
  }
  brushed.update();steel.diffuseTexture=brushed;
  steel.emissiveColor=new Color3(.054,.047,.051);
  steel.specularColor=new Color3(.52,.5,.43);
  const edge=mat("worn-edge",new Color3(.43,.45,.46));
  edge.diffuseTexture=brushed;
  const soot=mat("soot",new Color3(.095,.075,.065));
  const coal=mat("coals",new Color3(.14,.10,.08),new Color3(.31,.095,.025));
  const ember=mat("ember",new Color3(.45,.17,.035),new Color3(.78,.24,.025));
  const fire=fireMaterial(scene);
  contact(scene,0,.005,0,2.34,2,.94).parent=root;
  const glow=aura(scene,0,1.022,-.36,"#fc5c15",1.33,.68);
  glow.parent=root;
  const spark=mat("spark",new Color3(.94,.66,.18),new Color3(1,.73,.12));
  const lit:Mesh[]=[];
  const part=(mesh:Mesh,x:number,y:number,z:number,material:StandardMaterial,solid=false)=>{
    mesh.parent=root;mesh.position.set(x,y,z);
    mesh.material=material;mesh.checkCollisions=solid;mesh.isPickable=false;
    lit.push(mesh);
    return mesh;
  };
  const box=(id:string,w:number,h:number,d:number,x:number,y:number,z:number,
    material:StandardMaterial,solid=false)=>part(MeshBuilder.CreateBox("cellar-forge-"+id,{
      width:w,height:h,depth:d},scene),x,y,z,material,solid);
  const cylinder=(id:string,h:number,bottom:number,top:number,x:number,y:number,z:number,
    material:StandardMaterial,solid=false)=>part(MeshBuilder.CreateCylinder("cellar-forge-"+id,{
      height:h,diameterBottom:bottom,diameterTop:top,tessellation:8},scene),x,y,z,material,solid);

  // Retain all existing interaction coordinates and major collision bodies.
  box("base",1.25,.66,1.05,0,.33,0,surfaces.stone,true);
  box("plinth",1.25,.09,1.05,0,.62,0,surfaces.stoneAccent);
  const anvil=box("anvil",1.03,.28,.49,0,1.12,.19,steel,true);
  anvil.isPickable=true;anvil.metadata={cellarForge:true};
  box("anvil-foot",.39,.62,.4,0,.8,.19,steel,true);
  box("anvil-foot-plate",.52,.07,.47,0,.69,.19,edge);
  box("anvil-face",1.03,.025,.48,0,1.264,.19,edge);
  const horn=cylinder("anvil-horn",.42,.24,.025,-.65,1.14,.19,steel,true);
  horn.rotation.z=Math.PI/2;

  // A banded base and riveted steel apron, all in forge-local coordinates.
  const skirt=new Stonework(scene,"smith");
  const {iron,bronze}=shopFinish(scene);
  for(const s of [-1,1]){
    for(const z of [-.47,.47]){
      skirt.block(iron,.58*s,.354,z,.121,.684,.123);
      for(const y of [.107,.562])
        skirt.drum(bronze,.646*s,y,z,.052,.019,.036,7).rotation.z=s*Math.PI/2;
    }
    for(const y of [.052,.594]){
      skirt.block(iron,0,y,.537*s,1.3,.085,.048);
      skirt.block(iron,.633*s,y,0,.048,.085,1.08);
    }
    skirt.block(iron,0,1.168,.19+s*.246,1.021,.096,.018);
    skirt.block(edge,0,1.237,.19+s*.246,1.032,.021,.029);
    for(const x of [-.449,-.342,.342,.449])
      skirt.drum(bronze,x,1.167,.19+s*.26,.044,.019,.031,7).rotation.x=s*Math.PI/2;
  }
  skirt.finish(root);
  // A recessed iron firepot and three visible refractory-brick courses.
  box("firepit",.95,.16,.64,0,.75,-.38,soot,true);
  for(const [id,w,d,x,z] of [
    ["rear",.95,.08,0,-.66],["front",.95,.08,0,-.10],
    ["left",.09,.48,-.43,-.38],["right",.09,.48,.43,-.38],
  ] as const)box("hearth-rim-"+id,w,.13,d,x,.855,z,surfaces.stoneAccent);
  box("coal-bed",.76,.055,.43,0,.84,-.38,coal);
  for(let i=0;i<7;i++){
    const x=-.29+(i%4)*.17,z=-.47+Math.floor(i/4)*.19;
    const piece=box("ember-"+i,.105,.068,.10,x,.888,z,i%2===0?ember:coal);
    piece.rotation.y=i*.77;
  }
  const flames=Array.from({length:3},(_,i)=>{
    const flame=part(MeshBuilder.CreatePlane("cellar-forge-flame-"+i,{
      width:.33,height:i===1?.65:.52},scene),-.22+i*.21,1.106,-.37,fire);
    flame.billboardMode=Mesh.BILLBOARDMODE_Y;
    return flame;
  });
  // Resting tools are visual-only and do not block the anvil ray.
  const handle=cylinder("hammer-handle",.29,.035,.035,.40,.765,.35,surfaces.wood);
  handle.rotation.z=Math.PI/2;
  box("hammer-head",.10,.087,.13,.52,.79,.35,steel);
  for(const [i,z] of [.01,.075].entries()){
    const tong=cylinder("tongs-"+i,.24,.025,.025,-.28,.76,z,steel);
    tong.rotation.z=Math.PI/2;tong.rotation.y=i===0?.12:-.12;
  }
  const sparks=Array.from({length:6},(_,i)=>{
    const m=cylinder("spark-"+i,.035,.018,.008,0,1.3,.19,spark);
    m.setEnabled(false);return m;
  });
  // A single short-range light only illuminates the forge assembly.
  const light=new PointLight("cellar-forge-hearth-light",
    new Vector3(0,1.12,-.38),scene);
  light.parent=root;
  light.diffuse=new Color3(1,.40,.13);light.range=1.75;
  light.intensity=1.73;light.includedOnlyMeshes=lit;light.renderPriority=1;
  let flashed=-Infinity;
  scene.onBeforeRenderObservable.add(()=>{
    const camera=scene.activeCamera;
    if(!camera)return;
    const now=performance.now(),elapsed=now-flashed;
    const nearby=camera.position.y<CELLAR_FLOOR_Y+3&&
      Math.hypot(camera.position.x-pose.x,camera.position.z-pose.z)<10;
    if(nearby){
      glow.visibility=.66+.08*Math.sin(now*.009);
      for(let i=0;i<flames.length;i++)
        flames[i].scaling.y=.8+.26*Math.sin(now*.008+i*2.1);
    }
    const active=nearby&&elapsed>=0&&elapsed<450;
    for(let i=0;i<sparks.length;i++){
      const m=sparks[i];
      if(m.isEnabled()!==active)m.setEnabled(active);
      if(!active)continue;
      const t=elapsed/450,angle=i*Math.PI/3;
      m.position.set(Math.cos(angle)*t*.42,
        1.28+Math.sin(Math.PI*t)*.32,
        .19+Math.sin(angle)*t*.42);
      m.scaling.setAll(1-t*.7);
    }
  });
  return {anvil,flash(){flashed=performance.now();}};
}
