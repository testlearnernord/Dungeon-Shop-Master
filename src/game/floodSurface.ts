import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {ShaderMaterial} from "@babylonjs/core/Materials/shaderMaterial";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import type {Scene} from "@babylonjs/core/scene";
import type {DungeonLayout} from "./dungeonLayout.ts";
import {DUNGEON_WORLD_TILE_SIZE as TILE,dungeonTileWorldCenter} from "./dungeonObservationOrientation.ts";

const vertexSource=`
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv,uv2;
  attribute vec4 color;
  uniform mat4 world,view,projection;
  varying vec2 ground,local,basin;
  varying vec4 shore;
  void main(){
    ground=position.xz;
    local=uv;
    basin=uv2;
    shore=color;
    gl_Position=projection*view*world*vec4(position,1.);
  }`;
const fragmentSource=`
  precision highp float;
  uniform float time;
  varying vec2 ground,local,basin;
  varying vec4 shore;
  void main(){
    vec2 p=ground;
    float t=time*.78;
    float flow=sin(p.x*3.1+t+sin(2.4*p.y-t))+.7*sin(p.y*6.2-t+p.x);
    float wave=sin(p.y*5.7+p.x*1.3+flow*.67+t*.7);
    float shine=smoothstep(.86,1.,wave)*smoothstep(.15,1.3,flow);
    float phase=fract(time*.41+basin.y*9.);
    float radius=length(local-.5);
    float drop=(1.-smoothstep(.002,.016,abs(radius-.41*phase)))*(1.-phase);
    drop*=step(.76,basin.y);
    vec4 d=mix(vec4(1.),vec4(local,1.-local),shore);
    float edge=min(min(d.x,d.y),min(d.z,d.w));
    float foam=1.-smoothstep(.002,.021+.008*flow,edge);
    vec3 fill=mix(vec3(.045,.23,.23),vec3(.013,.073,.10),basin.x);
    float streak=.5+.5*sin(p.x*1.42+.2*wave+.14*t);
    vec3 light=vec3(.34,.62,.65)*(.065*flow+.09*streak+.26*shine+.44*drop+.20*foam);
    gl_FragColor=vec4(fill+light,.36+.48*basin.x+.09*foam);
  }`;

/** One transparent sheet, clipped to exactly the spectator's visible cells.
 * World-space highlights continue across adjacent tiles. No reflection pass. */
export function createFloodSurface(scene:Scene,layout:DungeonLayout,parent?:TransformNode){
  if(!layout.flood)return;
  const mesh=new Mesh("flooded-halls-water",scene);
  const material=new ShaderMaterial(mesh.name,scene,{vertexSource,fragmentSource},{
    attributes:["position","uv","uv2","color"],uniforms:["world","view","projection","time"],
    needAlphaBlending:true,
  });
  if(parent){
    mesh.parent=parent;
    mesh.onDisposeObservable.addOnce(()=>material.dispose());
  }
  mesh.isPickable=false;
  mesh.material=material;mesh.alphaIndex=-2;
  material.backFaceCulling=false;material.disableDepthWrite=true;
  material.setFloat("time",0);
  const positions:number[]=[],uvs:number[]=[],uvs2:number[]=[],colors:number[]=[],indices:number[]=[],cells:number[]=[];
  const {depth}=layout.flood;
  depth.forEach((value,i)=>{
    if(!value)return;
    const pos=dungeonTileWorldCenter(layout,{x:i%layout.width,z:Math.floor(i/layout.width)});
    const start=positions.length/3;
    const edges=[i-1,i-layout.width,i+1,i+layout.width].map(k=>depth[k]?0:1);
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      positions.push(pos.x+(u-.5)*TILE,value===2?.32:.105,pos.z+(v-.5)*TILE);
      uvs.push(u,v);uvs2.push(value-1,(i*73%101)/101);colors.push(...edges);
    }
    cells.push(i);indices.push(start,start+1,start+2,start,start+2,start+3);
  });
  const data=new VertexData();
  data.positions=positions;data.uvs=uvs;data.uvs2=uvs2;data.colors=colors;data.indices=indices;
  data.applyToMesh(mesh);
  let mask="initial";
  return {
    reveal(visible?:ReadonlySet<number>){
      const key=visible?cells.filter(c=>visible.has(c)).join(","):"all";
      if(key===mask)return;
      mask=key;
      mesh.setEnabled(!!key);
      if(key)mesh.setIndices(visible?indices.filter((_,i)=>visible.has(cells[Math.floor(i/6)])):indices);
    },
    sample(seconds:number){material.setFloat("time",seconds);},
  };
}
