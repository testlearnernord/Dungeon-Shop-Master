import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Scene} from "@babylonjs/core/scene";
import {metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {ease} from "./escapeJourney.ts";
import type {EscapeStage} from "./escapeStage.ts";
import {seatedFigure} from "./escapePassenger.ts";

/** The road is separate from the foundry. The camera, prisoner, ropes and
 * benches share a sprung wagon frame. Scenery passes in world space. */
export function winterCart({scene,lens,lamp}:EscapeStage){
  const origin=112;
  const {woodEdge,wood,iron,bronze}=shopFinish(scene);
  const road=new TransformNode("mountain-pass",scene);
  road.position.x=origin;
  const snow=metal(scene,"snow","#e2f1f3"),fir=metal(scene,"pine","#214446");
  const moss=metal(scene,"needles","#365957"),mud=metal(scene,"sleet","#777877");
  const granite=metal(scene,"granite","#63727b");
  snow.emissiveColor.set(.19,.21,.23);
  const forest=new Stonework(scene,"forest");
  forest.block(snow,0,-.21,0,66,.31,94);
  forest.block(mud,0,-.08,0,4,.09,92);
  for(const s of [-1,1]){
    forest.block(iron,s*.94,-.029,0,.137,.018,86);
    for(let i=0;i<36;i++){
      const z=1.69*i-28,x=s*(4.17+Math.sin(17*i+s)*1.25+3.75*(i%3));
      const h=5+3*(1+Math.cos(i*13.4+s));
      forest.drum(wood,x,h*.45,z,.35,h,.16,8);
      for(let j=0;j<5;j++){
        const lean=.16*Math.sin(i*17+j),w=(.38-.051*j)*h+lean,y=h*(.41+.129*j);
        const branch=x+.13*Math.cos(i+2*j),tip=z+.17*Math.sin(3*i+j);
        forest.drum(j%2?fir:moss,branch,y,tip,w,h*.36,.056,9).rotation.z=lean;
        forest.drum(snow,branch,y+.24,tip,w*.76,h*.31,.07,9).rotation.z=lean;
      }
      const rock=MeshBuilder.CreateSphere("moraine",{diameterX:1.9,diameterY:1.26,diameterZ:2.41,segments:3},scene);
      forest.add(rock,i%3?snow:granite,s*(3.25+.53*Math.cos(i)),.19*Math.sin(i),z);
      if(i%4===0)forest.drum(granite,s*16,2,z,19,17+i%8,1,6);
    }
  }
  forest.finish(road);
  const bed=new TransformNode("cart",scene);bed.parent=road;
  const cart=new Stonework(scene,"boards");
  for(let i=-4;i<=4;i++)cart.block(wood,i*.242,0,0,.237,.11,3.8);
  for(const s of [-1,1]){
    cart.block(woodEdge,0,.41,s*1.04,2.1,.121,.46);
    for(let i=0;i<4;i++){
      cart.block(i%2?wood:woodEdge,1.08*s,.14+i*.187,0,.085,.175,3.8);
      cart.block(wood,0,.14+i*.187,s*1.86,2.17,.172,.074);
    }
    for(const z of [-1.77,-.7,.7,1.77]){
      cart.block(iron,1.032*s,.42,z,.078,.97,.109);
      for(const y of [.21,.68])cart.drum(bronze,s*.989,y,z,.049,.03).rotation.z=1.57;
    }
  }
  cart.finish(bed);
  const prisoner=seatedFigure(scene);
  prisoner.root.parent=bed;prisoner.root.position.set(.32,.021,.87);
  prisoner.root.rotation.y=.19;prisoner.root.scaling.setAll(1.1);
  // A second escort rides just behind the wagon.
  const horse=new TransformNode("escort",scene);horse.parent=road;
  const chestnut=metal(scene,"chestnut","#553933"),cloak=metal(scene,"wool","#56383a");
  const mount=new Stonework(scene,"packhorse");
  const round=(mat:typeof wood,x:number,y:number,z:number,w:number,h:number,d:number)=>
    mount.add(MeshBuilder.CreateSphere("horse",{diameterX:w,diameterY:h,diameterZ:d,segments:6},scene),mat,x,y,z);
  round(chestnut,0,1.28,0,.73,.85,1.84);
  round(chestnut,0,1.72,-.83,.5,1.25,.62).rotation.x=-.48;
  round(chestnut,0,2.03,-1.3,.41,.42,.86).rotation.x=-.57;
  round(iron,0,1.82,-1.61,.3,.28,.29);
  for(const s of [-1,1]){
    mount.drum(chestnut,.105*s,2.36,-1.15,.121,.24,.013,6);
    mount.block(iron,s*.32,1.41,-.16,.19,.72,.26);
  }
  mount.drum(cloak,0,1.98,0,.72,.88,.53);
  mount.drum(iron,0,2.52,0,.44,.37,.31);
  mount.finish(horse);
  const legs=[-1,1].flatMap(s=>[-1,1].map(f=>{
    const shin=new TransformNode("stride",scene);shin.parent=horse;shin.position.set(s*.21,1.29,f*.61);
    const leg=new Stonework(scene,"leg");
    leg.drum(chestnut,0,-.59,0,.122,1.21,.26);
    leg.drum(iron,0,-1.197,0,.21,.153,.176);
    leg.finish(shin);return shin;
  }));
  const key=lamp(0,2.72,-.21,"#fff3df",.76,4.7);key.parent=bed;
  const flakes=new Stonework(scene,"flurries"),snowfall=new TransformNode("drift",scene);
  snowfall.parent=road;
  for(let i=0;i<530;i++){
    const x=6.7*Math.sin(i*12.01);
    flakes.block(snow,x+Math.sign(x||1)*1.46,i%13+.6,15*Math.cos(i*7.7),.014,.021,.014);
  }
  flakes.finish(snowfall);
  road.setEnabled(false);
  return (time:number,reduced:boolean)=>{
    road.setEnabled(true);
    scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=.071;
    scene.clearColor.set(.66,.728,.747,1);scene.fogColor=new Color3(.66,.728,.747);
    scene.lights[0].intensity=1.04;
    lens.maxZ=49;
    const wake=ease(time,2.9,5.83),sway=reduced?0:Math.sin(time*5.7);
    bed.position.set(0,.84+.028*sway,10-2.46*time);
    bed.rotation.set(.013*sway,0,.018*sway);
    horse.position.set(-1.33,.038*Math.sin(time*5.1),bed.position.z+6.6);
    legs.forEach((leg,i)=>leg.rotation.x=.34*Math.sin(5.1*time+[0,3.14,4.71,1.57][i]));
    snowfall.position.set(.25*Math.sin(time),-.68*time,bed.position.z+7);
    prisoner.pose(time,time>=6.38&&time<=8.65);
    prisoner.head.rotation.y=-.14+.09*Math.sin(time);
    lens.position.set(origin-.16,bed.position.y+1.24+.19*wake,-1.09+bed.position.z);
    lens.rotation.set(.65-.591*wake+.009*sway,-.29+.371*wake,(reduced?0:-.32*(1-wake))+.012*sway);
  };
}
