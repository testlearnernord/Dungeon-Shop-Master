import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {metal,Stonework} from "./arenaDressing.ts";
import {HONEY_DROP,FORGET_ME_NOT} from "./escapeJourney.ts";
import type {TettelVisual} from "./tettelVisual.ts";

export function honeyDrop(scene:Scene,name:string){
  const sweet=new TransformNode(name,scene);
  const candy=new Stonework(scene,"honey-drop"),wrapper=metal(scene,"toffee","#ffae28",.69);
  wrapper.emissiveColor.set(.32,.12,.018);
  candy.drum(wrapper,0,0,0,.097,.072,.077,10).rotation.z=Math.PI/2;
  for(const s of [-1,1])
    candy.drum(wrapper,s*.069,0,0,.015,.062,.081,6).rotation.z=-s*Math.PI/2;
  candy.finish(sweet);
  return sweet;
}

/** Local to the furniture and the employee, including after a relocation or reload. */
export function displayKeepsakes(scene:Scene){
  let sweet:TransformNode|undefined,flower:TransformNode|undefined;
  return (bits:number,employee:()=>TettelVisual)=>{
    if(bits&HONEY_DROP){
      if(!sweet||sweet.isDisposed()){
        sweet=honeyDrop(scene,"last-honey-drop");
        sweet.parent=scene.getMeshByName("counter-top");
        sweet.position.set(-.33,.102,.18);
        sweet.rotation.y=.42;
      }
    }
    sweet?.setEnabled(!!(bits&HONEY_DROP));
    if(bits&FORGET_ME_NOT){
      if(!flower||flower.isDisposed()){
        flower=new TransformNode("tettels-forget-me-not",scene);
        flower.position.set(.205,.84,.24);
        const pin=new Stonework(scene,"pressed-flower");
        const blue=metal(scene,"cornflower","#7798ff"),stem=metal(scene,"myrtle","#619549");
        blue.emissiveColor.set(.11,.18,.43);
        pin.block(stem,-.02,-.072,0,.013,.16,.012).rotation.z=-.26;
        for(let i=0;i<5;i++){
          const a=i*Math.PI*.4;
          pin.drum(blue,.041*Math.sin(a),.041*Math.cos(a),0,.053,.024,.044,7).rotation.x=1.57;
        }
        pin.drum(metal(scene,"pollen","#ffbe42"),0,0,.018,.044,.032).rotation.x=1.57;
        pin.finish(flower);
      }
      const root=employee().root;
      if(flower.parent!==root)flower.parent=root;
    }
    flower?.setEnabled(!!(bits&FORGET_ME_NOT));
  };
}
