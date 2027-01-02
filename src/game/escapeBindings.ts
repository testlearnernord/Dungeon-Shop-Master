import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {aura,Stonework} from "./arenaDressing.ts";
import {ease} from "./escapeJourney.ts";
import type {EscapeStage} from "./escapeStage.ts";
import {glass} from "./escapeUnderworld.ts";
import {shopFinish} from "./shopJoinery.ts";

/** The tether runs back to the seal in world space. Only the two ends
 * follow the first-person view. Turn around and see how far it stretches. */
export function bindings({scene,lens}:EscapeStage){
  const {iron,bronze}=shopFinish(scene),seal=new Stonework(scene,"binding");
  const thread=glass(scene,"#cd82ff"),core=glass(scene,"#ffe1ff");
  seal.drum(iron,0,1.4,-2.73,1.61,.12).rotation.x=Math.PI/2;
  for(const d of [.45,1.23,1.52])seal.ring(bronze,0,1.4,-2.63,d,.075);
  for(let i=0;i<4;i++)seal.block(thread,0,1.4,-2.62,1.19,.027,.05).rotation.z=i*Math.PI/4;
  seal.drum(core,0,1.4,-2.57,.28,.14,.23,8).rotation.x=Math.PI/2;
  seal.finish();
  aura(scene,0,1.4,-2.4,"#bc55ff",2.4,.74);
  const anchor=new Vector3(0,1.4,-2.53);
  const strands=[-1,1].map(side=>{
    const knot=aura(scene,0,0,0,"#cf6aff",.62,.7);
    const path=Array.from({length:25},(_,i)=>new Vector3(side,0,-i));
    const cord=MeshBuilder.CreateTube("curse-thread",{path,radius:.008,tessellation:6,updatable:true},scene);
    cord.material=thread;cord.isPickable=false;
    const ring=MeshBuilder.CreateTorus("curse-knot",{diameter:.233,thickness:.015,tessellation:24},scene);
    ring.material=core;ring.position.y=-.44;
    for(const part of [cord,knot,ring])part.setEnabled(false);
    return {path,cord,ring,knot,side};
  });
  let power=0,time=0,reduced=false;
  return {
    update(clock:number,progress:number,still:boolean){
      time=clock;reduced=still;
      power=ease(lens.position.z,10,23)*(1-ease(progress,.66,.85));
    },
    // Sample the exact cuff transforms after breathing and before drawing.
    pose(arms:readonly TransformNode[]){
      for(const [index,{path,cord,knot,ring,side}] of strands.entries()){
        const shoulder=arms[index];
        if(!ring.parent)ring.parent=shoulder;
        for(const mesh of [cord,knot,ring])mesh.setEnabled(power>.002);
        if(power<=.002)continue;
        shoulder.rotation.x-=2.02*ease(power,0,.79);
        ring.visibility=power;
        Vector3.TransformCoordinatesToRef(ring.position,shoulder.computeWorldMatrix(true),knot.position);
        knot.visibility=.82*power;
        for(let i=0;i<path.length;i++){
          const f=i/(path.length-1),arc=Math.sin(f*Math.PI);
          Vector3.LerpToRef(knot.position,anchor,f,path[i]);
          path[i].x+=side*arc*(1.44+.32*(1-power));
          path[i].y-=arc*(.8+.65*(1-power)+(reduced?0:.08*Math.sin(22*f+time*8)));
        }
        MeshBuilder.CreateTube("curse-thread",{path,instance:cord},scene);
        cord.visibility=power;
      }
    },
  };
}
