import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {createFloodSurface} from "./floodSurface.ts";
import {Constants} from "@babylonjs/core/Engines/constants";
import {ShaderMaterial} from "@babylonjs/core/Materials/shaderMaterial";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import type {Scene} from "@babylonjs/core/scene";
import type {DungeonLayout} from "./dungeonLayout.ts";
import type {DungeonRoomArtPlan} from "./dungeonRoomArtPlan.ts";
import {chamberPalette} from "./ghoulCryptArt.ts";
import {chamberAtmospherePlan,chamberIntensity,chamberTime,chamberVisibility,EFFECT} from "./chamberAtmospherePlan.ts";

// Positions are static. Only the time uniform and existing relief lights change.
// The fog uses horizontal geometry at ankle height. Other quads face the camera.
const vertexSource=`
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv, uv2;
  attribute vec4 color;
  uniform mat4 world, view, projection;
  uniform float time;
  varying vec2 local, ground;
  varying vec4 tint;
  varying float kind;
  void main(){
    kind=uv2.x;
    float size=uv2.y;
    float phase=color.a;
    vec3 p=position;
    local=uv;
    float opacity=1.;
    if(kind>2.5){
      p.xz+=size*uv;
      // The four low bits mark edges next to bare stone. Only the corners
      // need to decode them, without another texture or a grid of seams.
      vec4 bits=mod(floor(phase/vec4(1.,2.,4.,8.)),2.);
      local=uv*mix(bits.yw,bits.xz,step(vec2(0.),uv));
    }else if(kind<.5){
      float t=time+47.*phase;
      opacity=.90+.11*sin(t*5.7)+.07*sin(t*10.4)+.04*sin(t*16.1);
    }else{
      float rise=fract(phase+time*(kind>1.5 ? .41:.107));
      float a=phase*41.+time*(kind>1.5 ? 2.7:1.04);
      p.y+=rise*(kind>1.5 ? 2.32:1.36);
      p.xz+=.17*vec2(sin(a),cos(a*.77));
      opacity=sin(rise*3.141593)*(.77+.23*sin(a*2.35));
    }
    ground=p.xz;
    vec4 eye=view*world*vec4(p,1.);
    float scale=length(world[0].xyz);
    if(kind<2.5){
      eye.xy+=uv*size*scale;
      if(kind<.5)eye.z-=.46*scale;
      if(kind>.5)opacity*=1.-smoothstep(24.,51.,eye.z/scale);
    }
    tint=vec4(color.rgb,opacity);
    gl_Position=projection*eye;
  }`;

const fragmentSource=`
  precision highp float;
  varying vec2 local, ground;
  varying vec4 tint;
  varying float kind;
  uniform float time;
  float hash(vec2 p){
    vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
  }
  float grain(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
      mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  void main(){
    float opacity;
    // The rasterizer interpolates this varying even when all corners agree.
    // Equality can send adjacent mist fragments down the bright spark path.
    if(kind>2.5){
      vec2 p=ground*vec2(.48,.81);
      vec2 drift=time*vec2(.092,.042);
      float billow=grain(p+drift);
      float curl=grain(p*2.6-drift+billow);
      float detail=grain(p*5.9+curl+drift);
      float edge=1.-smoothstep(.28,1.,max(abs(local.x),abs(local.y)));
      opacity=edge*.27*smoothstep(.36,.84,billow*.57+curl*.3+detail*.13);
    }else{
      float r=length(local);
      float soft=max(0.,1.-r);
      opacity=kind<.5 ? .57*soft*soft:soft*soft+.72*(1.-smoothstep(.12,.43,r));
    }
    gl_FragColor=vec4(tint.rgb,min(1.,opacity*tint.a));
  }`;

/** Single additive batch for the spectator scene, disposed with that scene.
 * No global particle system or frame observers. No lights on the miniature. */
export function createChamberAtmosphere(scene:Scene,layout:DungeonLayout,plans:readonly DungeonRoomArtPlan[],parent?:TransformNode){
  const groups=chamberAtmospherePlan(layout,plans);
  if(!groups.length&&!layout.flood)return;
  const mesh=new Mesh("chamber-atmosphere",scene);
  if(parent)mesh.parent=parent;
  const material=new ShaderMaterial(mesh.name,scene,{vertexSource,fragmentSource},{
    attributes:["position","uv","uv2","color"],uniforms:["world","view","projection","time"],
    needAlphaBlending:true,
  });
  material.backFaceCulling=false;material.disableDepthWrite=true;
  material.alphaMode=Constants.ALPHA_ADD;
  mesh.material=material;mesh.alphaIndex=-1;
  mesh.isPickable=false;mesh.checkCollisions=false;
  // Shader expansion can put a mote just outside the CPU centre bounds.
  mesh.alwaysSelectAsActiveMesh=!parent;
  if(parent)mesh.onDisposeObservable.addOnce(()=>material.dispose());
  const positions:number[]=[],uvs:number[]=[],uvs2:number[]=[],colors:number[]=[],indices:number[]=[];
  const owners:number[]=[];
  for(const [i,group] of groups.entries()){
    const paint=chamberPalette[group.theme];
    for(const q of group.quads){
      const tint=Color3.FromHexString(q.kind===EFFECT.mist?"#8bcfca":
        q.kind===EFFECT.halo?paint.light:paint.core);
      const n=positions.length/3;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        positions.push(q.x,q.y,q.z);uvs.push(u,v);uvs2.push(q.kind,q.size);
        colors.push(tint.r,tint.g,tint.b,q.phase);
      }
      indices.push(n,n+1,n+2,n,n+2,n+3);owners.push(i);
    }
  }
  const data=new VertexData();
  data.positions=positions;data.uvs=uvs;data.uvs2=uvs2;data.colors=colors;data.indices=indices;
  data.applyToMesh(mesh);
  if(parent&&positions.length){
    // CPU vertices contain only centres. In local tile space the furthest
    // halo corner reaches hypot(1.55,1.55,.46) * 1.24 < 2.8, including
    // the table's maximum aspect stretch. Embers rise 2.32 plus their rim.
    const bounds=mesh.getBoundingInfo(),pad=new Vector3(3,3,3);
    bounds.reConstruct(bounds.minimum.subtract(pad),bounds.maximum.add(pad),mesh.computeWorldMatrix(true));
  }
  const lamps=plans.flatMap(({room,wearSeed})=>{
    const light=scene.getLightByName("dungeon-torchlight-"+room.id);
    return light?[{light,phase:wearSeed/4294967296}]:[];
  });
  const water=createFloodSurface(scene,layout,parent);
  const visibility=chamberVisibility(groups);
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  let previous=-1;
  material.setFloat("time",0);
  return {
    reveal(visible?:ReadonlySet<number>){
      water?.reveal(visible);
      const shown=visibility(visible);
      if(!shown)return;
      const subset=indices.filter((_,i)=>shown[owners[Math.floor(i/6)]]);
      mesh.setEnabled(subset.length>0);
      if(subset.length)mesh.setIndices(subset);
    },
    sample(worldSeconds:number,recordedSeconds:number|null){
      const seconds=chamberTime(worldSeconds,recordedSeconds,reduced.matches);
      if(seconds===previous)return;
      previous=seconds;
      water?.sample(seconds);
      material.setFloat("time",seconds);
      for(const {light,phase} of lamps)light.intensity=chamberIntensity(seconds,phase);
    },
  };
}
