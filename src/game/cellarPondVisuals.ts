import {MirrorTexture} from "@babylonjs/core/Materials/Textures/mirrorTexture";
import {Plane} from "@babylonjs/core/Maths/math.plane";
import {Vector2} from "@babylonjs/core/Maths/math.vector";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {ShaderMaterial} from "@babylonjs/core/Materials/shaderMaterial";
import {Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {GameStore} from "./gameStore.ts";
import {CELLAR_FLOOR_Y,cellarPondPose} from "./cellarRoom.ts";
import {furnitureDefinition} from "./furnitureRegistry.ts";

/** The open pond and its pick surface move together in the physical cellar. */
export function setupCellarPondVisuals(scene:Scene,store:GameStore):Mesh{
  const root=new TransformNode("cellar-pond-root",scene);
  let pose=cellarPondPose(store.state);
  root.position.set(pose.x,CELLAR_FLOOR_Y,pose.z);root.rotation.y=pose.rotation*Math.PI/2;
  const {width,depth}=furnitureDefinition("cellar-pond");
  const water=MeshBuilder.CreateGround("cellar-pond-water",
    {width,height:depth,subdivisions:4},scene);
  water.parent=root;water.position.y=.09;
  water.isPickable=true;water.checkCollisions=false;
  const {stoneAccent,bronze,iron}=shopFinish(scene);
  const surface=createRipplingWater(scene,2,3);
  water.material=surface;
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
  const sync=()=>{
    const next=cellarPondPose(store.state);
    if(next!==pose){pose=next;root.position.set(pose.x,CELLAR_FLOOR_Y,pose.z);root.rotation.y=pose.rotation*Math.PI/2;}
  };
  store.subscribe(sync);
  scene.onBeforeRenderObservable.add(()=>{
    surface.setFloat("time",performance.now()*.001);
  });
  return water;
}

export function createRipplingWater(scene:Scene,width:number,depth:number,lake?:{bank:Mesh,y:number}){
  // One opaque draw. Use the same submerged flagstones as the cellar floor,
  // with local refraction, two wave directions and an expanding surface ring.
  const surface=new ShaderMaterial("cellar-pond-surface",scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      uniform mat4 worldViewProjection;
      varying vec2 vUV;
      ${lake?"varying vec4 screen;":""}
      void main(){
        vUV=uv;
        gl_Position=worldViewProjection*vec4(position,1.0);
        ${lake?"screen=gl_Position;":""}
      }`,
    fragmentSource:`
      precision highp float;
      varying vec2 vUV;
      uniform sampler2D bed;
      ${lake?"uniform sampler2D reflection; varying vec4 screen;":""}
      uniform float time;
      uniform vec2 extent;
      void main(){
        vec2 p=(vUV-.5)*extent;
        vec2 bank=extent*.5-abs(p);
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
        ${lake?`
        // Project the reflected bank through irregular crossing wave fronts.
        // Fade fine detail with distance to keep the horizon from shimmering.
        float distanceFade=smoothstep(4.,24.,screen.w);
        vec2 drift=p+vec2(.13,-.08)*time;
        vec2 swellUV=sin(drift.yx*vec2(4.2,2.1)+sin(drift*2.7+time*.32));
        swellUV+=.37*sin(drift*vec2(7.5,12.)+swellUV.yx+time*.64);
        swellUV+=.18*wave*(1.-distanceFade);
        vec2 uv=screen.xy/screen.w*.5+.5;
        vec2 offset=swellUV*vec2(.007,.021)*(1.-.84*distanceFade);
        vec3 hills=texture2D(reflection,clamp(uv+offset,.002,.998)).rgb;
        float glimmer=smoothstep(1.05,1.38,swellUV.x+.43*swellUV.y);
        float sun=exp(-.51*abs(p.x+.23*screen.w+swellUV.x));
        water=mix(vec3(.026,.215,.226),vec3(.11,.39,.45),.51+.23*swellUV.y);
        water=mix(water,hills*vec3(.74,.93,.97),.25+.46*distanceFade);
        water+=vec3(.92,.83,.47)*sun*(.04+.72*glimmer)*(1.-distanceFade);
        `:""}
        gl_FragColor=vec4(water*(.34+.66*smoothstep(.0,.126,edge)),1.);
      }`
  },{attributes:["position","uv"],uniforms:["worldViewProjection","time","extent"],samplers:lake?["bed","reflection"]:["bed"]});
  if(lake){
    // One extra draw of the static valley only. Never reflect the rig, the
    // water itself, or the visitors waiting behind the cottage.
    const mirror=new MirrorTexture("lake-bank",{ratio:.38},scene,false);
    mirror.mirrorPlane=new Plane(0,-1,0,lake.y);
    mirror.renderList=[lake.bank];
    scene.customRenderTargets.push(mirror);
    surface.setTexture("reflection",mirror);
  }
  surface.setVector2("extent",new Vector2(width,depth));
  surface.setTexture("bed",shopFinish(scene).floor.diffuseTexture!);
  return surface;
}
