import type {Scene} from "@babylonjs/core/scene";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
export interface WallbreakerEffect{update(dt:number):boolean;dispose():void}
/** Read-only dramatic feedback of an ALREADY committed geometry change.
 * Local elapsed presentation time deliberately continues in Galvik's freeze.
 * No collisions, RNG draws from the campaign, or further state changes. */
export function spawnWallbreakerEffect(scene:Scene,at:Vector3,tile:number,height:number):WallbreakerEffect{
 const light=new PointLight("wallbreaker-burst",at.add(new Vector3(0,1.8,0)),scene);light.diffuse=new Color3(.64,.36,1);light.range=tile*6;light.intensity=8;
 const mat=(name:string,color:Color3,emission=0)=>{const m=new StandardMaterial(name,scene);m.diffuseColor=color;m.emissiveColor=color.scale(emission);m.specularColor=Color3.Black();return m;};
 const rock=mat("wallbreaker-stone",new Color3(.36,.34,.31));
 const edge=mat("wallbreaker-arcane",new Color3(.83,.56,1),1.6);edge.disableLighting=true;
 const dust=mat("wallbreaker-dust",new Color3(.58,.47,.56),.35);dust.alpha=.28;
 const fragments=Array.from({length:36},(_,i)=>{
   const a=i*2.399963,rad=.15+(i%6)*.11,size=.14+(i%5)*.11;
   const mesh=MeshBuilder.CreateBox("wallbreaker-fragment-"+i,{width:size*1.35,height:size,depth:size*.9},scene);
   mesh.material=i%9===0?edge:rock;mesh.isPickable=false;mesh.checkCollisions=false;
   const start=at.add(new Vector3(Math.cos(a)*tile*rad,.25+height*(i%9)/9,Math.sin(a)*tile*rad));
   mesh.position.copyFrom(start);
   return {mesh,start,velocity:new Vector3(Math.cos(a)*(2.1+(i%5)*.58),1.2+(i%7)*.46,Math.sin(a)*(2.1+(i%5)*.58)),spin:new Vector3((i%3+1)*1.8,(i%7-3)*1.1,(i%5-2)*2.1)};
 });
 const waves=[0,1].map(i=>{const mesh=MeshBuilder.CreateTorus("wallbreaker-wave-"+i,{diameter:tile,thickness:.065,tessellation:48},scene);mesh.position.copyFrom(at);mesh.position.y=.12+i*.09;mesh.material=edge;mesh.isPickable=false;mesh.checkCollisions=false;return mesh;});
 const clouds=Array.from({length:12},(_,i)=>{const m=MeshBuilder.CreateSphere("wallbreaker-dust-"+i,{diameter:.6,segments:4},scene);m.material=dust;m.isPickable=false;m.checkCollisions=false;return m;});
 let elapsed=0;
 return {update(dt){
  elapsed+=dt;const t=elapsed,fade=Math.max(0,1-t/1.5);
  light.intensity=8*Math.max(0,1-t/.5)**2;edge.alpha=Math.max(0,1-t/.85);dust.alpha=.24*fade;
  for(const f of fragments){
   f.mesh.position.set(f.start.x+f.velocity.x*t,Math.max(.09,f.start.y+f.velocity.y*t-5.8*t*t),f.start.z+f.velocity.z*t);
   f.mesh.rotation.set(f.spin.x*t,f.spin.y*t,f.spin.z*t);f.mesh.scaling.setAll(Math.max(.01,Math.min(1,fade*3)));
  }
  waves.forEach((m,i)=>m.scaling.setAll(Math.max(.01,.45+(t-i*.12)*3.9)));
  clouds.forEach((m,i)=>{const a=i*2.399963;m.position.set(at.x+Math.cos(a)*t*2.4,.4+t*.85+(i%3)*.25,at.z+Math.sin(a)*t*2.4);m.scaling.setAll(.5+2.6*t);});
  return t<1.5;
 },dispose(){light.dispose();for(const f of fragments)f.mesh.dispose();[...waves,...clouds].forEach(m=>m.dispose());rock.dispose();edge.dispose();dust.dispose();}};
}
