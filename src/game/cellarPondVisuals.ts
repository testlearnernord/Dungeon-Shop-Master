import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {ShaderMaterial} from "@babylonjs/core/Materials/shaderMaterial";
import {Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {GameStore} from "./gameStore.ts";
import {CELLAR_FLOOR_Y,cellarPondPose} from "./cellarRoom.ts";
import {POND_WIDTH,POND_LENGTH,isCellarPondUncovered} from "./cellarPond.ts";

/** The pool is a visible reward for mining its actual stone basin. It is
 * attached to the original shop scene and never has a separate clock. */
export function setupCellarPondVisuals(scene:Scene,store:GameStore):Mesh{
  const root=new TransformNode("cellar-pond-root",scene);
  let pose=cellarPondPose(store.state);
  root.position.set(pose.x,CELLAR_FLOOR_Y,pose.z);root.rotation.y=pose.rotation*Math.PI/2;
  const water=MeshBuilder.CreateGround("cellar-pond-water",
    {width:POND_WIDTH,height:POND_LENGTH,subdivisions:4},scene);
  water.parent=root;water.position.y=.09;
  water.isPickable=true;water.checkCollisions=false;
  const {stoneAccent,bronze,iron,floor}=shopFinish(scene);
  // One opaque draw. Use the same submerged flagstones as the cellar floor,
  // with local refraction, two wave directions and an expanding surface ring.
  const surface=new ShaderMaterial("cellar-pond-surface",scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      uniform mat4 worldViewProjection;
      varying vec2 vUV;
      void main(){
        vUV=uv;
        gl_Position=worldViewProjection*vec4(position,1.0);
      }`,
    fragmentSource:`
      precision highp float;
      varying vec2 vUV;
      uniform sampler2D bed;
      uniform float time;
      void main(){
        vec2 p=(vUV-.5)*vec2(2.,3.);
        vec2 bank=vec2(1.,1.5)-abs(p);
        float edge=min(bank.x,bank.y);
        float depth=smoothstep(.0,.73,edge);
        float d=distance(p,vec2(-.19,.24))+.009*sin(18.*p.y+time);
        float r=fract(.21*time);
        float swell=d-r*.91;
        float ripples=cos(68.*swell)*exp(-25.*abs(swell))*sin(3.14159*r);
        vec2 wave=sin(p.yx*vec2(21.,14.)+vec2(.91,-.73)*time+sin(11.*p));
        wave+=.45*cos(p*27.+.84*time+wave.yx)+ripples;
        vec3 rock=texture2D(bed,p*.57+.017*wave).rgb;
        vec2 q=10.*p+wave*.74;
        float lace=abs(sin(q.x+.52*time)+sin(q.y-.48*time)+.63*cos(q.x+q.y));
        vec3 water=mix(vec3(.037,.26,.25),vec3(.008,.066,.115),depth);
        water+=rock*vec3(.21,.56,.58)*(1.-.78*depth);
        water+=vec3(.12,.45,.43)*pow(max(0.,1.-lace*.65),7.)*(.46-.31*depth);
        water+=vec3(.37,.83,.94)*(.44*max(0.,ripples)+.34*smoothstep(1.25,1.79,wave.x+.34*wave.y));
        water+=vec3(.89,.46,.19)*exp(-15.*abs(p.x+.42+.12*wave.x)-2.5*abs(p.y-.7));
        gl_FragColor=vec4(water*(.34+.66*smoothstep(.0,.126,edge)),1.);
      }`
  },{attributes:["position","uv"],uniforms:["worldViewProjection","time"],samplers:["bed"]});
  surface.setTexture("bed",floor.diffuseTexture!);water.material=surface;
  const lip=new Stonework(scene,"basin");
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)
      lip.block(stoneAccent,s*1.036,.088,(i-2.5)*.49,.18,.164+.014*Math.sin(6*s+i),.483);
    for(let i=0;i<4;i++)
      lip.block(stoneAccent,(i-1.5)*.47,.085,s*1.54,.462,.173,.166);
    for(const t of [-1,1]){
      lip.block(iron,s*1.034,.095,t*1.541,.183,.20,.169);
      lip.block(bronze,s*1.034,.2,t*1.541,.102,.017,.102).rotation.y=Math.PI/4;
    }
  }
  lip.finish(root);
  let shown:boolean|null=null;
  const sync=()=>{
    const next=cellarPondPose(store.state);
    if(next!==pose){pose=next;root.position.set(pose.x,CELLAR_FLOOR_Y,pose.z);root.rotation.y=pose.rotation*Math.PI/2;}
    const active=isCellarPondUncovered(store.state.cellarRoom);
    if(active===shown)return;
    shown=active;root.setEnabled(active);
  };
  store.subscribe(sync);sync();
  scene.onBeforeRenderObservable.add(()=>{
    if(!shown)return;
    surface.setFloat("time",performance.now()*.001);
  });
  return water;
}
