import type {Scene} from "@babylonjs/core/scene";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {aura,metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";

/** Match the runnels and bent wick across the cut of several decades. */
export function promiseCandle(scene:Scene,lit:boolean){
  const root=new TransformNode("promise-candle",scene);
  const {bronze,gold,iron}=shopFinish(scene);
  const candle=new Stonework(scene,"promise");
  const wax=metal(scene,"beeswax","#ffd492");
  candle.drum(bronze,0,.017,0,.216,.034,.24,24);
  candle.ring(gold,0,.036,0,.234,.013).rotation.x=0;
  candle.ring(bronze,.145,.062,0,.095,.017);
  candle.drum(bronze,0,.064,0,.14,.065,.111);
  candle.drum(wax,0,.218,0,.104,.255,.097,24);
  for(let i=0;i<13;i++){
    const a=2.4*i,h=.028+.098*Math.sin(a)**6;
    const x=.046*Math.cos(a),z=.046*Math.sin(a),top=.343+.004*Math.sin(a*3);
    candle.drum(wax,x,top-h/2,z,.008,h,.018,8);
    candle.add(MeshBuilder.CreateSphere("drop",{diameter:.012,segments:5},scene),wax,x,top-h,z);
  }
  candle.drum(iron,.004,.364,0,.008,.044).rotation.z=-.42;
  if(lit){
    const fire=metal(scene,"promise-light","#ffcf67");
    fire.emissiveColor.set(1,.74,.3);
    const shape=[[0,0],[.014,.005],[.02,.024],[.018,.043],[.011,.062],[0,.103]]
      .map(([r,h])=>new Vector3(r,h,0));
    const flame=MeshBuilder.CreateLathe("wick-flame",{shape,tessellation:16},scene);
    candle.add(flame,fire,.01,.374,0).rotation.z=.125;
    // Keep the glow on the lens side of the wax along the prologue arc.
    aura(scene,-.036,.441,.06,"#ff9b30",.69,.65).parent=root;
  }
  candle.finish(root);
  return root;
}
