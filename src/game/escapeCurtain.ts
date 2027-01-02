import {Color3} from "@babylonjs/core/Maths/math.color";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {metal} from "./arenaDressing.ts";
import {ease} from "./escapeJourney.ts";
import type {EscapeStage} from "./escapeStage.ts";

/** Two pleated velvet drops. Draw together over the last view from the balcony,
 * then part from the middle to reveal the stage. Gold braid follows the folds. */
export function drawCurtains({scene,lens}:EscapeStage){
  const velvet=metal(scene,"velvet-and-braid","#ffffff",0);
  velvet.disableLighting=true;velvet.emissiveColor=Color3.White();velvet.backFaceCulling=false;
  const silk=Color3.FromHexString("#971b36"),gold=Color3.FromHexString("#ffcb68");
  const rows=[-1.28,-.85,-.83,-.79,-.72,-.706,-.68,.68,.71,.724,.78,.85,.87,1.28];
  const panels=[-1,1].map(side=>{
    const mesh=new Mesh("house-curtain",scene);
    mesh.material=velvet;mesh.isPickable=false;mesh.parent=lens;
    const data=new VertexData(),positions:number[]=[],colors:number[]=[],indices:number[]=[];
    for(let i=0;i<=192;i++){
      const u=i/192,angle=u*24*Math.PI;
      for(let j=0;j<rows.length;j++){
        const v=rows[j],a=angle+.41*v*Math.sin(angle*.21)+.36*v*v;
        const light=.24+.69*(.5+.5*Math.cos(a+.6))**1.45+.07*Math.cos(4*v+i*.03);
        const fold=.024*Math.cos(a);
        positions.push(side*u*1.22,v+.019*Math.cos(a)*v,-fold);
        const trim=i===2||i===5||[1,2,4,5,8,9,11,12].includes(j);
        const c=trim?gold:silk;
        colors.push(c.r*light,c.g*light,c.b*light,1);
        if(i&&j){
          const n=i*rows.length+j,p=n-rows.length;
          indices.push(p-1,p,n,p-1,n,n-1);
        }
      }
    }
    data.positions=positions;data.colors=colors;data.indices=indices;data.applyToMesh(mesh);
    mesh.setEnabled(false);
    return {mesh,side};
  });
  return (t:number,reduced:boolean)=>{
    const closed=ease(t,.06,.74)*(1-ease(t,1.11,2.52));
    const halfY=.29*Math.tan(lens.fov*.5),halfX=halfY*scene.getEngine().getAspectRatio(lens);
    for(const {mesh,side} of panels){
      mesh.setEnabled(!reduced&&closed>0);
      mesh.position.set(side*halfX*(1.12-1.134*closed),0,.29+side*.002);
      mesh.scaling.set(halfX*(.5+.5*closed),halfY,.24);
    }
    // Hide the cut even on a missed frame or with reduced motion.
    return reduced?closed:0;
  };
}
