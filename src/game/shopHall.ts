import type {Scene} from "@babylonjs/core/scene";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Stonework,aura,metal} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";

/** All fixed work is overhead or on permanent rear masonry. Neither of the
 * excavatable side walls owns a fake post, fixture or collision surface. */
export function dressShopHall(scene:Scene){
  const {wood,woodEdge,bronze,iron,stone,floor}=shopFinish(scene);
  const beams=new Stonework(scene,"merchant-hall");
  const lantern=metal(scene,"shop-honey-glass","#ffb65e",0);
  lantern.disableLighting=true;
  lantern.emissiveColor=new Color3(1,.63,.24);
  // Lengthwise joists, cross-ties and joint straps at the two support lines.
  for(let i=-3;i<=3;i++){
    const x=i*2;
    beams.block(wood,x,3.83,0,.19,.22,13.61);
    beams.block(woodEdge,x,3.711,0,.203,.033,13.61);
    for(const z of [-5.77,0,5.77]){
      beams.block(iron,x,3.669,z,.245,.274,.212);
      beams.block(bronze,x,3.528,z,.26,.025,.225);
      beams.drum(bronze,x,3.494,z,.074,.054,.084,6);
    }
  }
  for(const z of [-5.77,0,5.77])
    beams.block(woodEdge,0,3.631,z,14.61,.175,.184);
  for(const name of ["back-left-wall","back-middle-wall"]){
    const wall=scene.getMeshByName(name)!;
    const {x}=wall.position,width=wall.getBoundingInfo().boundingBox.extendSize.x*2;
    beams.block(wood,x,.113,6.775,width,.221,.095);
    beams.block(bronze,x,.223,6.759,width,.023,.109);
    beams.block(woodEdge,x,3.763,6.73,width,.27,.15);
    beams.block(bronze,x,3.652,6.645,width,.017,.024);
  }
  for(const x of [-6,6]){
    const z=5.77;
    beams.drum(iron,x,3.42,z,.044,.22,.044,8);
    beams.drum(bronze,x,3.322,z,.38,.16,.098,8);
    beams.drum(lantern,x,3.093,z,.219,.31,.31,8);
    beams.drum(iron,x,2.918,z,.122,.11,.327,8);
    beams.drum(bronze,x,2.85,z,.029,.056,.104,6);
    for(const y of [2.961,3.242])
      beams.drum(bronze,x,y,z,y<3?.316:.396,.04);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const strut=beams.drum(iron,x+.145*Math.sin(a),3.1,z+.145*Math.cos(a),.018,.31,.021,5);
      strut.rotation.y=a;strut.rotation.x=.16;
    }
    aura(scene,x,3.086,z,"#ff8420",2.18,.79);
  }
  beams.finish();
  // Local receivers keep these lamps out of the NPC, stock and cellar shaders.
  const receivers=scene.meshes.filter(m=>m.name.startsWith("merchant-hall-")||
    ["stone-floor","stone-ceiling","back-left-wall","back-middle-wall","left-wall","right-wall"].includes(m.name));
  for(const mat of [stone,floor,wood,woodEdge,bronze,iron])mat.maxSimultaneousLights=6;
  for(const x of [-6,6]){
    const lamp=new PointLight("shop-hanging-lamp-"+x,new Vector3(x,3.084,5.77),scene);
    lamp.diffuse=new Color3(1,.418,.14);lamp.specular=new Color3(1,.45,.17);
    lamp.range=6.7;lamp.intensity=1.87;
    lamp.includedOnlyMeshes=receivers.slice();
    lamp.renderPriority=1;
  }
}
