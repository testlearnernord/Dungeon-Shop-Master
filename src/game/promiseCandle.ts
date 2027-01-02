import type {Scene} from "@babylonjs/core/scene";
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
    candle.drum(wax,.046*Math.cos(a),.35-h/2+.011*Math.sin(a*3),.046*Math.sin(a),.009,h,.021,7);
  }
  candle.drum(iron,.004,.364,0,.008,.044).rotation.z=-.42;
  if(lit){
    const fire=metal(scene,"promise-light","#ffcf67");
    fire.emissiveColor.set(1,.74,.3);
    candle.add(MeshBuilder.CreateSphere("flame",{diameterX:.045,diameterY:.102,diameterZ:.043},scene),fire,.01,.418,0);
    aura(scene,.01,.418,0,"#ff9b30",.69,.75).parent=root;
  }
  candle.finish(root);
  return root;
}
