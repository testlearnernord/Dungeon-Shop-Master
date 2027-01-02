import {Color3} from "@babylonjs/core/Maths/math.color";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {shopFinish} from "./shopJoinery.ts";
import {aura,metal,Stonework} from "./arenaDressing.ts";

/** The same oak leaves and rotating ward in the prologue, shop and curse. */
export function createThresholdDoor(scene:Scene,name:string,x:number,z:number){
  const root=new TransformNode(name,scene);
  root.position.set(x,1.52,z);
  const {woodEdge,wood,iron,bronze,gold,amethyst}=shopFinish(scene);
  const leaves=[-1,1].map(side=>{
    const leaf=new TransformNode(name+"-leaf-"+side,scene);
    leaf.parent=root;
    const door=new Stonework(scene,leaf.name);
    door.block(iron,.595*side,.47,0,1.19,4,.045);
    for(let i=0;i<5;i++)door.block(wood,(.12+.223*i)*side,.47,-.034,.215,3.98,.034);
    for(const x of [.035,1.09]){
      door.block(woodEdge,x*side,.47,-.07,.095,3.96,.07);
      door.block(bronze,x*side,.47,-.111,.012,3.94,.014);
    }
    for(const y of [-1.25,-.87,.87,1.25]){
      door.block(iron,.57*side,y,-.086,1.06,.105,.055);
      for(const x of [.22,.53,.86])door.drum(bronze,x*side,y,-.125,.056,.028,.039,8).rotation.x=Math.PI/2;
    }
    door.finish(leaf);
    return leaf;
  });
  const wheel=new TransformNode(name+"-ward",scene);
  wheel.parent=root;
  const door=new Stonework(scene,wheel.name);
  door.drum(iron,0,0,-.139,1.52,.087,1.54,48).rotation.x=Math.PI/2;
  for(const r of [1.48,1.27,1.06])door.ring(bronze,0,0,-.19,r,.037);
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12;
    door.block(i%3?gold:amethyst,.69*Math.sin(angle),.69*Math.cos(angle),-.2,
      .037,i%3 ? .055 : .093,.035).rotation.z=Math.PI/4-angle;
    if(i%3===0)door.block(gold,.37*Math.sin(angle),.37*Math.cos(angle),-.198,.044,.26,.033).rotation.z=-angle;
  }
  door.ring(gold,0,0,-.21,.43,.042);
  door.drum(amethyst,0,0,-.22,.39,.135,.16,8).rotation.x=-Math.PI/2;
  door.finish(wheel);
  const glow=aura(scene,0,0,-.33,"#9f68ff",2.35,.48);
  glow.parent=wheel;
  function pose(open:number){
    const unlock=Math.min(1,open*4);
    wheel.rotation.z=unlock*Math.PI*.75;
    wheel.scaling.setAll(Math.max(.001,1-unlock*unlock));
    wheel.setEnabled(unlock<1);
    // Clear both lanes before the traffic controller releases its walkers.
    const slide=Math.min(1,Math.max(0,(open-.17)/.68));
    leaves[1].position.x=1.2*slide*slide*(3-2*slide);
    leaves[0].position.x=-leaves[1].position.x;
    // The recess behind each jamb is shallower than a whole leaf.
    for(const leaf of leaves)leaf.scaling.x=1-.49*slide;
  }
  return {root,glow,pose};
}

/** A recessed, opaque star well hides the offstage visitor queue. */
export function portalVeil(scene:Scene,x:number,z:number,height=4.15,width=2.55){
  const mat=metal(scene,"portal-depth","#130923");
  mat.disableLighting=true;mat.emissiveColor=Color3.FromHexString("#140b21");
  const back=MeshBuilder.CreatePlane("the-other-side",{width,height},scene);
  back.material=mat;back.isPickable=false;
  back.position.set(x,height/2-.075,z);
  const orbit=new TransformNode("portal-orbit",scene);orbit.position.set(x,1.58,z-.04);
  orbit.scaling.setAll(Math.min(1,height/3.55,width/2.55));
  const dust=new Stonework(scene,"portal-dust");
  const star=metal(scene,"ward-sparks","#ba82ff");
  star.emissiveColor=Color3.FromHexString("#dea9ff");
  for(let i=0;i<148;i++){
    const a=2.4*i,r=Math.sqrt(i/148)*1.48;
    dust.block(star,Math.cos(a)*r,Math.sin(a)*r,0,.013,.012+i%7*.002,.01).rotation.z=a;
  }
  dust.finish(orbit);
  const halo=aura(scene,x,1.6,z-.11,"#9440ff",4,.94);
  halo.billboardMode=0;
  return (time:number,opening:number)=>{
    halo.visibility=opening*(.83+.14*Math.sin(time*4));
    orbit.rotation.z=time*.38;orbit.setEnabled(opening>0);
  };
}
