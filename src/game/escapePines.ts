import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {Material} from "@babylonjs/core/Materials/material";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";

/** One cutout per bough. A twig has a shaded underside, a run of needles
 * and intermittent frost. The crowns themselves grow in 3D whorls. */
function bough(scene:Scene,random:()=>number){
  const map=new DynamicTexture("spruce",512,scene,true);
  const c=map.getContext() as CanvasRenderingContext2D;
  c.lineCap="round";
  function twig(x:number,y:number,a:number,length:number,depth:number,light:number){
    const dx=Math.cos(a)*length,dy=Math.sin(a)*length;
    const ex=x+dx,ey=y+dy;
    const line=(yOffset:number,width:number,color:string)=>{
      c.lineWidth=width;c.strokeStyle=color;
      c.beginPath();c.moveTo(x,y+yOffset);c.lineTo(ex,ey+yOffset);c.stroke();
    };
    if(depth===3)line(0,8,"#493c30");
    else line(0,depth*2.7+1.5,`hsl(${144+random()*30} 18% ${light}%)`);
    if(!depth)return;
    const count=[0,12,16,30][depth];
    for(let i=0;i<count;i++){
      const side=i%2?-1:1,t=.05+.93*i/count;
      const scale=depth===3?.34:depth===2?.42:.43;
      const size=length*scale*(.86+.25*random())*(1-.79*t*t);
      const angle=a+side*(.83+.58*random()-.42*t);
      twig(x+t*dx,y+t*dy,angle,size,depth-1,light+random()*13);
    }
    if(depth===1&&random()<.38)line(-2,3+random()*3,"#bdc9c4aa");
  }
  twig(3,256,0,490,3,7);
  map.hasAlpha=true;map.update();
  const leaf=metal(scene,"spruce","#acbeb4",.012);
  leaf.diffuseTexture=map;leaf.useAlphaFromDiffuseTexture=true;
  leaf.transparencyMode=Material.MATERIAL_ALPHATEST;leaf.alphaCutOff=.29;
  leaf.backFaceCulling=false;
  return leaf;
}

export function mountainPass(road:TransformNode,tracks=true){
  const scene=road.getScene();
  let seed=1209;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const {wood,iron,floor}=shopFinish(scene);
  const snow=metal(scene,"snow","#dae6e4",.065),rock=metal(scene,"slate","#626964",.08);
  const bark=metal(scene,"bark","#65574c",.02);
  bark.diffuseTexture=wood.diffuseTexture;bark.bumpTexture=wood.bumpTexture;
  rock.diffuseTexture=floor.diffuseTexture;rock.bumpTexture=floor.bumpTexture;
  snow.emissiveColor.set(.12,.14,.15);
  const leaf=bough(scene,random);
  const forest=new Stonework(scene,"forest");
  forest.block(snow,0,tracks?-.21:-.156,0,66,.31,94);
  if(tracks)forest.block(rock,0,-.08,0,4,.09,92);
  const positions:number[]=[],normals:number[]=[],uvs:number[]=[],indices:number[]=[],colors:number[]=[];
  function branch(x:number,y:number,z:number,a:number,length:number,slope:number,tint:number){
    const ex=Math.cos(a),ez=Math.sin(a),width=length*.46,tilt=(random()-.5)*width;
    const start=positions.length/3;
    for(const end of [0,1])for(const side of [-1,1]){
      positions.push(x+end*length*ex-side*width*ez,y+slope*end+side*tilt,z+end*length*ez+side*width*ex);
      normals.push(-ex*.12,1,-ez*.12);uvs.push(end,(side+1)*.5);
      const g=tint*(end?1.18:.57);colors.push(g,g,g,1);
    }
    indices.push(start,start+1,start+2,start+1,start+3,start+2);
  }
  for(const s of [-1,1]){
    if(tracks)forest.block(iron,s*.94,-.029,0,.137,.018,86);
    for(let i=0;i<76;i++){
      const z=1.01*i-33+random()*1.24,x=s*(3.25+random()*2.9+3.45*(i%4));
      const height=5.1+random()*9,base=Math.abs(x)*.13-.67;
      const radius=.116+height*.021+random()*.29;
      forest.drum(bark,x,base+height*.5,z,radius,height,.073,9);
      const count=9+Math.floor(height*.6),bare=.06+.42*random();
      for(let j=0;j<count;j++){
        const f=j/count,level=base+height*(bare+f*(1-bare));
        const l=(1-f**1.25)*(.11*height+.77);
        for(let k=0;k<6;k++){
          const a=k*Math.PI/3+j*2.4+random()*.51;
          branch(x,level+random()*.25,z,a,l*(random()*.47+.81),l*(.52*f-.33-random()*.26),.65+random()*.69);
        }
      }
      const bank=s*(3.43+random()*2.35);
      const h=.5+random()*1.77;
      for(let j=0;j<2;j++){
        const slab=MeshBuilder.CreateIcoSphere("outcrop",{radiusX:1.55,
          radiusY:j?h*.54:h,radiusZ:1.55+random(),subdivisions:2,flat:!j},scene);
        forest.add(slab,j?snow:rock,bank,j?h*.52:-.18,z).rotation.z=s*.48;
      }
      if(i%3===0)for(let k=0;k<6;k++)
        branch(bank*.65,.22,z,random()*6.28,random()*.72+.3,random()*.68,1.08);
    }
  }
  forest.finish(road);
  const canopy=new Mesh("pine-boughs",scene),data=new VertexData();
  Object.assign(data,{positions,normals,uvs,indices,colors});
  data.applyToMesh(canopy);canopy.parent=road;canopy.material=leaf;canopy.isPickable=false;
  return snow;
}
