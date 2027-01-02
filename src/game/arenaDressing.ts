import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {Texture} from "@babylonjs/core/Materials/Textures/texture";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Constants} from "@babylonjs/core/Engines/constants";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {arenaStone,stoneSize} from "./arenaStone.ts";

const rgb=Color3.FromHexString;
const circle=Math.PI*2;
type Paint=(c:CanvasRenderingContext2D)=>void;
export function painted(scene:Scene,name:string,size:number,draw:Paint){
  const map=new DynamicTexture(name,{width:size,height:size},scene,true,Texture.TRILINEAR_SAMPLINGMODE);
  draw(map.getContext() as CanvasRenderingContext2D);
  map.update();
  map.anisotropicFilteringLevel=4;
  return map;
}

export function scenic(mesh:Mesh,mat:StandardMaterial):Mesh{
  if(mat.metadata?.stoneScale&&mesh.material!==mat){
    const uv=mesh.getVerticesData(VertexBuffer.UVKind);
    const [u,v]=mat.metadata.stoneScale;
    if(uv){
      for(let i=0;i<uv.length;i+=2){uv[i]*=u;uv[i+1]*=v;}
      mesh.setVerticesData(VertexBuffer.UVKind,uv);
    }
  }
  mesh.material=mat;mesh.isPickable=false;mesh.checkCollisions=false;
  return mesh;
}
export function metal(scene:Scene,name:string,colour:string,shine=.18){
  const mat=new StandardMaterial(name,scene);
  mat.diffuseColor=rgb(colour);
  mat.specularColor=new Color3(shine,shine*.87,shine*.69);
  mat.specularPower=24;
  return mat;
}

/** Paint one colour and tangent-space pair per material set. */
function bake(name:string,scene:Scene,bytes:Uint8ClampedArray){
  return painted(scene,name,stoneSize,c=>{
    const pixels=c.createImageData(stoneSize,stoneSize);
    pixels.data.set(bytes);c.putImageData(pixels,0,0);
  });
}
export function reliefPair(scene:Scene,name:string,maps:ReturnType<typeof arenaStone>,suffix="diffuse"){
  const surface=bake(name+"-"+suffix,scene,maps.colour);
  const relief=bake(name+"-relief",scene,maps.normal);
  surface.wrapU=surface.wrapV=relief.wrapU=relief.wrapV=Texture.WRAP_ADDRESSMODE;
  relief.gammaSpace=false;relief.level=.72;
  return {surface,relief};
}

export function masonry(scene:Scene,volcanic:boolean){
  const maps=arenaStone(volcanic?"basalt":"ashlar");
  const {surface,relief}=reliefPair(scene,"arena-rock",maps,"colour");
  const stone=(name:string,tint:string,u=1,v=1)=>{
    const mat=metal(scene,name,tint,.085);
    mat.diffuseTexture=surface;mat.bumpTexture=relief;
    mat.metadata={stoneScale:[u,v]};
    return mat;
  };
  return {stone,heat:maps.heat?bake("arena-magma",scene,maps.heat):null};
}

/** Combine masonry, timber and jewellery while the scene is being built.
 * Only static opaque pieces go through these buckets. */
export class Stonework{
  private readonly batches=new Map<StandardMaterial,Mesh[]>();
  constructor(private readonly scene:Scene,private readonly prefix:string){}
  add(mesh:Mesh,material:StandardMaterial,x:number,y:number,z:number){
    const group=this.batches.get(material)??[];
    group.push(mesh);this.batches.set(material,group);
    mesh.position.set(x,y,z);
    return scenic(mesh,material);
  }
  block(m:StandardMaterial,x:number,y:number,z:number,width:number,height:number,depth:number){
    return this.add(MeshBuilder.CreateBox(this.prefix+"-block",{width,height,depth},this.scene),m,x,y,z);
  }
  drum(m:StandardMaterial,x:number,y:number,z:number,diameter:number,height:number,top=diameter,sides=12){
    return this.add(MeshBuilder.CreateCylinder(this.prefix+"-drum",
      {height,diameterTop:top,diameterBottom:diameter,tessellation:sides},this.scene),m,x,y,z);
  }
  ring(m:StandardMaterial,x:number,y:number,z:number,diameter:number,thickness:number){
    const mesh=this.add(MeshBuilder.CreateTorus(this.prefix+"-ring",
      {diameter,thickness,tessellation:diameter<1?8:40},this.scene),m,x,y,z);
    mesh.rotation.x=Math.PI/2;
    return mesh;
  }
  finish(parent?:TransformNode){
    for(const [material,parts] of this.batches){
      const mesh=parts.length===1?parts[0]:Mesh.MergeMeshes(parts,true,true);
      if(!mesh)continue;
      mesh.isPickable=false;mesh.checkCollisions=false;
      mesh.name=this.prefix+"-"+material.name;
      if(parent)mesh.parent=parent;
      else mesh.freezeWorldMatrix();
    }
    this.batches.clear();
  }
}

function flat(scene:Scene,name:string,map:DynamicTexture){
  const material=metal(scene,name,"#ffffff",0);
  material.disableLighting=true;
  material.emissiveColor=Color3.White();
  map.hasAlpha=true;
  material.diffuseTexture=map;
  material.useAlphaFromDiffuseTexture=true;
  material.disableDepthWrite=true;
  return material;
}

/** Radial shading for pools of light, soot and soft contacts. The alpha
 * falls off to zero inside the quad, even from a low free-fly angle. */
export function feather(scene:Scene,colour:string,additive:boolean){
  const name="arena-feather-"+colour;
  const cached=scene.getMaterialByName(name);
  if(cached)return cached as StandardMaterial;
  const map=painted(scene,name,128,c=>{
    const halo=c.createRadialGradient(64,64,0,64,64,63);
    for(const [at,alpha] of [[0,"ff"],[.22,"ba"],[.5,"50"],[.77,"12"],[1,"00"]] as const)
      halo.addColorStop(at,colour+alpha);
    c.fillStyle=halo;c.fillRect(0,0,128,128);
  });
  const mat=flat(scene,name,map);
  if(additive)mat.alphaMode=Constants.ALPHA_ADD;
  return mat;
}
export function contact(scene:Scene,x:number,y:number,z:number,width:number,depth:number,alpha=.86){
  const mesh=scenic(MeshBuilder.CreateGround("arena-contact",{width,height:depth},scene),
    feather(scene,"#060608",false));
  mesh.position.set(x,y,z);mesh.visibility=alpha;mesh.alphaIndex=-2;
  return mesh;
}
export function aura(scene:Scene,x:number,y:number,z:number,colour:string,size:number,intensity:number){
  const mesh=scenic(MeshBuilder.CreatePlane("arena-light-spill",{size},scene),feather(scene,colour,true));
  mesh.position.set(x,y,z);mesh.billboardMode=Mesh.BILLBOARDMODE_ALL;
  mesh.visibility=intensity;mesh.alphaIndex=2;
  return mesh;
}

export function fireMaterial(scene:Scene,cold=false,softBase=false){
  const id=(cold?"crypt-witchfire":"arena-fire")+(softBase?"-open":"");
  let mat=scene.getMaterialByName(id) as StandardMaterial|null;
  if(!mat){
    mat=flat(scene,id,painted(scene,id,128,c=>{
      const flame=c.createLinearGradient(64,122,64,6);
      flame.addColorStop(0,"#fffde1");flame.addColorStop(.24,cold?"#bafff7":"#ffe67f");
      flame.addColorStop(.62,cold?"#41f5dd":"#ff8026");flame.addColorStop(1,cold?"#4d94ed00":"#fd390000");
      c.fillStyle=flame;
      for(let i=0;i<7;i++){
        const x=27+i*12,y=116-95*Math.sin((i+1)*Math.PI/8)*(.74+.32*Math.sin(i*2.7));
        c.beginPath();c.moveTo(x-12,121);
        c.bezierCurveTo(x-26,92,x+9,y+29,x-8,y);
        c.bezierCurveTo(x+2,y+22,x+34,99,x+9,122);c.fill();
      }
      for(let i=1;i<=13;i++)c.fillRect(9+(i*17)%110,5+(i*23)%74,1.8,3);
      if(softBase){
        // Exposed fires have no bowl to conceal the rectangular bottom.
        const fade=c.createLinearGradient(0,79,0,120);
        fade.addColorStop(0,"#fff");fade.addColorStop(1,"#fff0");
        c.globalCompositeOperation="destination-in";c.fillStyle=fade;c.fillRect(0,0,128,128);
      }
    }));
  }
  return mat;
}

/** Each fixture uses an opaque bowl, a single cut-out painted flame and an
 * additive pool. No per-flame point light or particles attached to the motor. */
export function brazier(scene:Scene,work:Stonework,iron:StandardMaterial,
  x:number,y:number,z:number,cold=false){
  work.drum(iron,x,y-.3,z,.39,.45,.95,10);
  work.drum(iron,x,y-.075,z,1.01,.12,1,10);
  for(let i=0;i<6;i++){
    const a=i*circle/6;
    work.drum(iron,x+.43*Math.cos(a),y+.08,z+.43*Math.sin(a),.105,.47,.045,5);
  }
  const mat=fireMaterial(scene,cold);
  const id=mat.name;
  const flame=scenic(MeshBuilder.CreatePlane(id,{width:1.04,height:1.46},scene),mat);
  flame.position.set(x,y+.62,z);flame.billboardMode=Mesh.BILLBOARDMODE_Y;
  const glow=aura(scene,x,y+.48,z,cold?"#39dfde":"#ff7723",4.4,.62);
  return (time:number)=>{
    const wave=Math.sin(time*8+x*13)+.6*Math.sin(time*13+z);
    flame.scaling.y=1+.088*wave;flame.scaling.x=1-.05*wave;glow.visibility=.62+.07*wave;
  };
}

/** A worn brass instrument sunk into the stone. No hit or range semantics. */
export function inlay(scene:Scene,x:number,y:number,z:number,size:number,volcanic:boolean){
  const map=painted(scene,"arena-inlay",1024,c=>{
    c.translate(512,512);
    c.lineJoin="round";
    const line=(r:number,w:number,colour:string)=>{
      c.strokeStyle=colour;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,circle);c.stroke();
    };
    for(const radius of [160,380,453]){
      line(radius,12,"#100e0cd4");line(radius,5,volcanic?"#b06837":"#ba985d");line(radius-11,2,"#95704a");
    }
    c.strokeStyle=volcanic?"#ae6437":"#ac9066";
    for(let i=0;i<96;i++){
      c.rotate(circle/96);
      c.lineWidth=i%4?2:4;
      c.beginPath();c.moveTo(0,447);c.lineTo(0,i%4?436:425);c.stroke();
      if(i%8===0){
        c.beginPath();c.moveTo(-17,406);c.lineTo(0,385);c.lineTo(17,406);
        c.lineTo(0,426);c.closePath();c.stroke();
        c.beginPath();c.moveTo(-62,149);c.lineTo(0,i%24?283:366);c.lineTo(62,149);c.stroke();
      }
    }
    c.beginPath();c.moveTo(-128,0);c.quadraticCurveTo(0,-149,128,0);
    c.quadraticCurveTo(0,149,-128,0);c.closePath();c.stroke();
    line(65,7,"#937850");
    c.globalCompositeOperation="destination-out";
    for(let i=0;i<5500;i++){
      c.fillStyle=i%4?"#0007":"#000d";
      c.fillRect((i*229)%1023-512,(i*i*73)%1021-510,i%9,4+i%13);
    }
  });
  const plate=scenic(MeshBuilder.CreateGround("arena-compass",{width:size,height:size},scene),
    flat(scene,"arena-inlaid-bronze",map));
  plate.position.set(x,y,z);plate.visibility=volcanic?.46:.54;plate.alphaIndex=-3;
}
