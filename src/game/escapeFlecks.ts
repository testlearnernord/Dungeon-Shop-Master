import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import type {Scene} from "@babylonjs/core/scene";
import {metal} from "./arenaDressing.ts";

/** One dynamic batch per set. Positions come from the story clock, including
 * after a pause or seek. No independent render observer or particle timer. */
export function flecks(scene:Scene,name:string,count:number,palette:string[]){
  const mesh=new Mesh(name,scene),mat=metal(scene,name,"#ffffff",0);
  mat.disableLighting=true;mat.emissiveColor=Color3.White();mat.backFaceCulling=false;
  mesh.material=mat;mesh.isPickable=false;
  const data=new VertexData(),positions=new Float32Array(count*12);
  const indices:number[]=[],colors:number[]=[];
  const shades=palette.map(c=>Color3.FromHexString(c));
  for(let i=0;i<count;i++){
    const j=i*4,c=shades[i%shades.length];
    indices.push(j,j+1,j+2,j,j+2,j+3);
    for(let k=0;k<4;k++)colors.push(c.r,c.g,c.b,1);
  }
  data.indices=indices;data.colors=colors;data.positions=positions;
  data.applyToMesh(mesh,true);
  return {
    mesh,
    put(i:number,x:number,y:number,z:number,w:number,h:number,depth=0,tilt=0){
      let j=i*12;
      positions[j++]=x-w;positions[j++]=y;positions[j++]=z;
      positions[j++]=x+tilt;positions[j++]=y+h;positions[j++]=z+depth;
      positions[j++]=x+w;positions[j++]=y;positions[j++]=z;
      positions[j++]=x-tilt;positions[j++]=y-h;positions[j]=z-depth;
    },
    flush(){mesh.updateVerticesData(VertexBuffer.PositionKind,positions,true);},
  };
}

/** Loose grit or beads of water passing the shaft beams. World coordinates
 * keep the streaks attached to the shaft when the player looks down. */
export function shaftFall(scene:Scene,top:number,bottom:number,z:number,wet:boolean){
  const specks=flecks(scene,"shaft-fall",88,wet?["#79bfd6","#c0edff"]:["#da956a","#bca281"]);
  specks.mesh.setEnabled(false);
  return (time:number,drop:number,reduced:boolean)=>{
    const visible=drop>0&&top-drop>bottom-3&&!reduced;
    specks.mesh.setEnabled(visible);
    if(!visible)return;
    for(let i=0;i<88;i++){
      const phase=(i*.618+time*(wet?.13:.041))%1,a=i*2.39;
      const r=(wet?1.39:1.04)+.19*Math.sin(i*17);
      specks.put(i,Math.sin(a)*r,top-phase*(top-bottom),z+Math.cos(a)*r,
        .012,.021+Math.min(.13,drop*.005),.014);
    }
    specks.flush();
  };
}
