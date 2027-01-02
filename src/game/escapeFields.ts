import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {ShaderMaterial} from "@babylonjs/core/Materials/shaderMaterial";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {DirectionalLight} from "@babylonjs/core/Lights/directionalLight";
import type {HemisphericLight} from "@babylonjs/core/Lights/hemisphericLight";
import {metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import type {EscapeStage} from "./escapeStage.ts";

const sky=`
precision highp float;
varying vec3 dir;
uniform float time;
uniform float dawn;
uniform float winter;
float hash(vec2 p){return fract(sin(dot(mod(p,256.),vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
void main(){
 vec3 d=normalize(dir),s=normalize(vec3(-.44,.162,1.));
 float a=length(d-s),h=max(0.,d.y);
 vec3 c=mix(vec3(1.,.62,.35),vec3(.17,.33,.57),smoothstep(.0,.69,h));
 c+=vec3(.62,.44,.17)*exp(-a*3.1);
 vec2 p=d.xz/(h+.065)*1.48+vec2(time*.013,0.);
 float cloud=noise(p)*.52+noise(2.21*p)*.27+noise(6.7*p)*.141+noise(16.4*p)*.065;
 vec3 tint=mix(vec3(1.,.74,.54),vec3(.53,.37,.45),smoothstep(.38,.77,cloud));
 c=mix(c,tint,smoothstep(.42,.66,cloud)*smoothstep(0.,.11,h)*.79);
 c+=vec3(.78,.51,.26)*exp(-a*9.)+vec3(1.,1.,.8)*(1.-smoothstep(.036,.039,a));
 c=mix(c,mix(vec3(1.,.88,.7),vec3(.31,.59,.78),smoothstep(.0,.4,h))
    +cloud*.15+vec3(1.,.88,.52)*exp(-a*9.)+vec3(1.-smoothstep(.028,.03,a)),dawn);
 if(winter>.5){
   float moon=length(d-normalize(vec3(.11,.326,1.)));
   vec3 night=mix(vec3(.36,.44,.58),vec3(.055,.108,.216),smoothstep(.0,.68,h));
   float veil=smoothstep(.35,.76,cloud)*smoothstep(.03,.24,h);
   c=mix(night,vec3(.38,.47,.59),veil*.67);
   c+=vec3(.62,.76,.92)*(.48*exp(-moon*7.)+1.-smoothstep(.041,.045,moon))*(1.-veil*.72);
 }
 gl_FragColor=vec4(c,1.);
}`;

// One double-sided vertex-colour batch for the hills, grass and ears of
// wheat. The fourth channel is bend weight: the roots never leave the soil.
const landscape=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform float time;
varying vec3 shade;
void main(){
 vec3 p=position;
 float gust=sin(p.x*.81+p.z*.48+time*1.72)+.5*sin(2.3*p.z+time*2.7);
 p.x+=color.a*.12*gust;
 shade=color.rgb*(1.+.087*gust*color.a);
 gl_Position=worldViewProjection*vec4(p,1.);
}`;
export function visionSky({scene,lens}:EscapeStage,root:TransformNode,dawn=false,winter=false){
  const dome=MeshBuilder.CreateSphere("apricot-sky",{diameter:380,segments:24},scene);
  const heavens=new ShaderMaterial("evening",scene,{vertexSource:`
    precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 dir;
    void main(){dir=position;gl_Position=worldViewProjection*vec4(position,1.);}`,fragmentSource:sky},
    {attributes:["position"],uniforms:["worldViewProjection","time","dawn","winter"]});
  heavens.setFloat("dawn",Number(dawn));heavens.setFloat("winter",Number(winter));
  heavens.backFaceCulling=false;dome.material=heavens;dome.parent=root;
  return (time:number)=>{
    dome.position.copyFrom(lens.position);
    heavens.setFloat("time",time);
  };
}

type P=[number,number,number];
export function countryside(stage:EscapeStage,end:number,dawn=false){
  const {scene,lens}=stage;
  const root=new TransformNode("horizon",scene);
  const clouds=visionSky(stage,root,dawn);
  const light=scene.getLightByName("borrowed-sky") as HemisphericLight;
  light.intensity=.93;light.diffuse.set(1,.89,.82);light.groundColor.set(.51,.32,.28);
  const sun=new DirectionalLight("last-light",new Vector3(.44,-.23,-1),scene);
  sun.diffuse.set(1,.67,.29);sun.intensity=1.55;
  if(dawn){sun.diffuse.set(1,.93,.8);light.diffuse.set(.77,.94,1);}
  let seed=dawn?1254:739;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const points:number[]=[],colors:number[]=[],indices:number[]=[];
  const rgb=Color3.FromHexString;
  function tri(a:P,b:P,c:P,t:Color3,u=t,v=t,w=0,k=0,l=0){
    const n=points.length/3;points.push(...a,...b,...c);indices.push(n,n+1,n+2);
    colors.push(t.r,t.g,t.b,w,u.r,u.g,u.b,k,v.r,v.g,v.b,l);
  }
  const tau=Math.PI*2;
  for(let i=0;i<4;i++){
    const r=[134,105,80,61][i],c=rgb(["#e79273","#c17c67","#96635c","#694c46"][i]);
    const hill=(j:number,base=false):P=>{
      const a=j*tau/260;
      return [r*Math.sin(a),base?-8:1+r*(.036+.018*i+.036*Math.cos(a*6+i)+.021*Math.sin(a*15+i*9)+.008*Math.sin(66*a)),
        end*.48+r*Math.cos(a)];
    };
    for(let j=0;j<260;j++){
      const a=hill(j),b=hill(j+1),d=hill(j,true),e=hill(j+1,true);
      tri(a,b,d,c,c,c.scale(.64));tri(d,e,b,c.scale(.64),c.scale(.64),c);
      if(i===3)for(let k=0;k<8;k++){
        const f=k/8,x=a[0]+(b[0]-a[0])*f,z=a[2]+(b[2]-a[2])*f;
        const y=a[1]+(b[1]-a[1])*f;
        tri([x-.57,y-.6,z],[x+.57,y-.6,z],[x,y+rand()*1.97,z],c);
      }
    }
  }
  const dirt=rgb("#936448");
  tri([-80,-.08,-70],[80,-.08,-70],[80,-.08,110],dirt);
  tri([-80,-.08,-70],[-80,-.08,110],[80,-.08,110],dirt);
  for(let j=-16;j<2*end+7;j++)for(let i=-6;i<6;i++){
    const ground=(x:number,z:number):P=>[x*.31,.002*Math.sin(x*5+z*2),z*.5];
    const c=rgb("#b5885a").scale(.89+.07*Math.sin(.53*j)+.12*rand()+.14*Math.cos(i*1.42));
    tri(ground(i,j),ground(i+1,j),ground(i,j+1),c,c,c.scale(.96));
    tri(ground(i+1,j),ground(i+1,j+1),ground(i,j+1),c.scale(.94),c,c);
  }
  for(let j=0;j<2300;j++){
    const x=rand()*3.64-1.82,z=rand()*(end+5)-5,r=.008+rand()**4*.085;
    tri([x-r,.005,z],[x+r,.006,z],[x,.007,z+r],dirt.scale(.54+rand()*.91));
  }
  const work=new Stonework(scene,"meadow"),{woodEdge,wood}=shopFinish(scene);
  const bark=metal(scene,"bark","#623921"),leaf=["#554920","#81702c","#3b371a","#c38c29"].map(s=>metal(scene,"leaf",s,.02));
  const umber=rgb(dawn?"#304325":"#663719"),gold=rgb(dawn?"#9ac862":"#ffc342"),sunlit=rgb(dawn?"#d1e283":"#ffe392");
  const poppy=rgb("#db4229"),daisy=rgb("#fff4d1");
  for(const side of [-1,1]){
    for(let i=0;i<(dawn?12200:20200);i++){
      const x=side*(1.46+rand()**2*37),z=rand()*(end+24)-12;
      if(z>end-3&&Math.abs(x)<5.2)continue;
      const h=(dawn?.54:1)*(.61+rand()*.49+.11*Math.cos(2*x+z))*Math.min(1,(Math.abs(x)-1.44)*2);
      const b=x+.06+rand()*.155,w=.009+.006*Math.abs(x),v=.014+.025*rand();
      const c=gold.scale(.45+rand()*.52+.18*Math.sin(z*.7+x*.56));
      tri([x-w,-.09,z],[x+w,-.09,z],[b,h,z+.018],umber,umber,c,0,0,1);
      const ear=Math.abs(x)<2.57&&i%13===0?(i%2?poppy:daisy):sunlit.scale(.57+.5*rand());
      tri([b-v*.44,h-.1,z],[b+v*.49,h-.11,z],[b+.045,h+.09,z+.02],c,ear,ear,.9,.9,1);
    }
    for(let j=0;j<31;j++){
      const x=side*(7+rand()*28),z=rand()*(end+25)-12,h=1.79+rand()*6;
      if(side<0&&Math.abs(x+.44*z)<4)continue;
      work.drum(bark,x,h*.4,z,h*.083,h*.89,h*.032);
      for(let k=0;k<16;k++){
        const w=h*(.12+rand()*.21);
        const b=MeshBuilder.CreateIcoSphere("oak",{radiusX:w,radiusY:w*.88,radiusZ:w,subdivisions:2},scene);
        work.add(b,leaf[k%4],x+h*.32*Math.sin(k*4),h*(.65+rand()*.31),z+h*.3*Math.cos(k*4));
      }
    }
    for(let i=-1;i<end/3-1;i++){
      const z=3*i,x=side*1.98;
      work.block(woodEdge,x,.43,z,.11,.95,.12).rotation.z=rand()*.12;
      for(const h of [.31,.71])work.block(wood,x,h,z+1.5,.072,.126,3.08).rotation.x=.02*Math.cos(i);
      if(side<0){
        const shadow=rgb("#855338");
        tri([x,.011,z-.15],[x+2.34,.011,z-4.9],[x+.29,.011,z],shadow);
      }
    }
  }
  if(dawn){
    const wine=metal(scene,"silk","#921f3e"),rope=metal(scene,"braid","#e9b955");
    for(let z=6;z<end;z+=7){
      for(const s of [-1,1]){
        work.drum(bark,s*2.19,2.38,z,.143,4.76,.112);
        work.drum(rope,s*2.19,4.67,z,.28,.49,0);
        work.block(wine,s*2.56,3.54,z,.73,1.97,.055);
        work.block(rope,s*2.56,4.54,z,.95,.08,.102);
        work.ring(rope,s*2.56,3.61,z-.056,.46,.046);
        for(let i=0;i<4;i++)work.block(rope,s*2.56,3.61,z-.057,.36,.052,.044).rotation.z=i*.785;
      }
      for(let i=-6;i<=6;i++){
        const x=i*.34,y=3.54+.22*x*x;
        tri([x-.17,y-.072*x,z],[x+.17,y+.072*x,z],[x,y-.45,z],rgb(i%2?"#a43646":"#ffd670"));
      }
    }
  }
  work.finish(root);
  const wheat=new Mesh("barley-and-path",scene),data=new VertexData();
  data.positions=points;data.indices=indices;data.colors=colors;data.applyToMesh(wheat);
  const mat=new ShaderMaterial("wind",scene,{vertexSource:landscape,fragmentSource:`
    precision highp float;varying vec3 shade;void main(){gl_FragColor=vec4(shade,1.);}`},
    {attributes:["position","color"],uniforms:["worldViewProjection","time"]});
  mat.backFaceCulling=false;wheat.material=mat;wheat.parent=root;
  const flocks=Array.from({length:9},(_,i)=>{
    const bird=new TransformNode("swallow",scene);bird.parent=root;
    const wings=[-1,1].map(side=>{
      const wing=new TransformNode("wing",scene),feather=new Stonework(scene,"wing");
      wing.parent=bird;feather.block(bark,side*.17,0,0,.39,.035,.16).rotation.y=side*.49;
      feather.finish(wing);return wing;
    });
    return {bird,wings,i};
  });
  return {root,update(t:number){
    clouds(t);mat.setFloat("time",t);
    for(const {bird,wings,i} of flocks){
      bird.position.set(25*Math.sin(t*.13+i*.076),6+Math.sin(i*37)+.9*Math.cos(t*.35+i),end+5+i*1.21);
      bird.rotation.y=Math.sin(t*.13+i*.076);
      wings.forEach((wing,k)=>wing.rotation.z=(k?1:-1)*.52*Math.sin(i+t*10));
    }
  }};
}
