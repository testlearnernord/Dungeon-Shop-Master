import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import type {Scene} from "@babylonjs/core/scene";
import type {TerrainAction} from "./terrainIntervention.ts";
import {spawnWallbreakerEffect,type WallbreakerEffect} from "./wallbreakerFx.ts";

export function spawnTerrainEffect(scene:Scene,at:Vector3,tile:number,height:number,action:TerrainAction,parent:TransformNode|null=null):WallbreakerEffect{
 if(action==="wall-break")return spawnWallbreakerEffect(scene,at,tile,height);
 const water=action.startsWith("water"),stone=action==="wall-raise",recede=action==="water-drain"||action==="light-extinguished";
 const color=Color3.FromHexString(water?"#59d9f3":stone?"#c795ff":"#ffcf70");
 const arcane=new StandardMaterial("galvik-"+action+"-emission",scene);
 arcane.diffuseColor=color;arcane.emissiveColor=color.scale(.85);arcane.disableLighting=true;arcane.alpha=.9;
 const debris=new StandardMaterial("galvik-"+action+"-particles",scene);
 debris.diffuseColor=stone?new Color3(.35,.34,.32):color;debris.emissiveColor=stone?color.scale(.16):color.scale(.65);debris.alpha=.95;
 const light=parent?null:new PointLight("galvik-"+action+"-flash",at.add(new Vector3(0,1.3,0)),scene);
 if(light){light.diffuse=color;light.range=tile*3;light.intensity=4;}
 const waves=Array.from({length:3},(_,i)=>{
   const m=MeshBuilder.CreateTorus("galvik-"+action+"-ring",{diameter:tile*.82,thickness:.045,tessellation:48},scene);
   m.parent=parent;m.position.copyFrom(at);m.position.y=.12+i*.045;m.material=arcane;m.isPickable=false;
   return m;
 });
 const particles=Array.from({length:24},(_,i)=>{
   const mesh=stone?MeshBuilder.CreateBox("terrashape-chip",{size:.17+(i%4)*.08},scene):
     MeshBuilder.CreateSphere("galvik-energy-mote",{diameter:.075+(i%4)*.055,segments:5},scene);
   mesh.parent=parent;mesh.material=debris;mesh.isPickable=false;
   return {mesh,a:i*2.399963,phase:(i%11)/11};
 });
 let elapsed=0;
 return {
  update(dt){
    elapsed+=dt;
    const progress=Math.min(1,elapsed/1.05),fade=1-progress;
    if(light)light.intensity=4*fade*fade;
    arcane.alpha=.85*fade;debris.alpha=.95*fade;
    waves.forEach((m,i)=>{
      const p=Math.max(0,Math.min(1,(elapsed-i*.12)/.74));
      const size=recede?1.55*(1-p)+.12:.22+p*1.65;
      m.scaling.setAll(Math.max(.02,size));m.position.y=.14+(stone?p*height*.8:i*.04);
    });
    for(const {mesh,a,phase} of particles){
      const p=Math.max(0,Math.min(1,progress*1.4-phase*.35));
      const r=tile*(recede?.72*(1-p):.12+.55*p);
      mesh.position.set(at.x+Math.cos(a+p*2)*r,stone?.1+height*p:water?.14+Math.sin(Math.PI*p)*(.5+phase*.85):.3+1.6*Math.sin(Math.PI*p),at.z+Math.sin(a+p*2)*r);
      mesh.rotation.set(p*4+phase,p*3,a);mesh.scaling.setAll(Math.max(.01,Math.min(1,fade*3)));
    }
    return elapsed<1.05;
  },
  dispose(){light?.dispose();for(const m of waves)m.dispose();for(const {mesh} of particles)mesh.dispose();arcane.dispose();debris.dispose();}
 };
}
