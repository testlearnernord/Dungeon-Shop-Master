import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import type {Scene} from "@babylonjs/core/scene";
import type {GameSfx} from "../gameSfx.ts";
import type {EscapeStage} from "./escapeStage.ts";
import {ease,type shaftMotion} from "./escapeJourney.ts";
import {metal} from "./arenaDressing.ts";

/** One dynamic batch per set. Positions come from the story clock, including
 * after a pause or seek. No independent render observer or particle timer. */
export function flecks(scene:Scene,name:string,count:number,palette:string[]){
  const mesh=new Mesh(name,scene),mat=metal(scene,name,"#ffffff",0);
  mat.disableLighting=true;mat.emissiveColor=Color3.White();mat.backFaceCulling=false;
  mesh.material=mat;mesh.isPickable=false;
  const data=new VertexData(),positions=new Float32Array(count*12);
  const indices:number[]=[],colors:number[]=[];
  const shades=palette.map(c=>Color3.FromHexString(c));
  for(let i=0;i<count;i++){
    const j=i*4,c=shades[i%shades.length];
    indices.push(j,j+1,j+2,j,j+2,j+3);
    for(let k=0;k<4;k++)colors.push(c.r,c.g,c.b,1);
  }
  data.indices=indices;data.colors=colors;data.positions=positions;
  data.applyToMesh(mesh,true);
  return {
    mesh,
    put(i:number,x:number,y:number,z:number,w:number,h:number,depth=0,tilt=0){
      let j=i*12;
      positions[j++]=x-w;positions[j++]=y;positions[j++]=z;
      positions[j++]=x+tilt;positions[j++]=y+h;positions[j++]=z+depth;
      positions[j++]=x+w;positions[j++]=y;positions[j++]=z;
      positions[j++]=x-tilt;positions[j++]=y-h;positions[j]=z-depth;
    },
    flush(){mesh.updateVerticesData(VertexBuffer.PositionKind,positions,true);},
  };
}

/** Loose grit or beads of water passing the shaft beams. World coordinates
 * keep the streaks attached to the shaft when the player looks down. */
function shaftFall(scene:Scene,top:number,bottom:number,z:number,wet:boolean){
  const specks=flecks(scene,"shaft-fall",88,wet?["#79bfd6","#c0edff"]:["#da956a","#bca281"]);
  specks.mesh.setEnabled(false);
  return (time:number,drop:number,reduced:boolean)=>{
    const visible=drop>0&&top-drop>bottom-3&&!reduced;
    specks.mesh.setEnabled(visible);
    if(!visible)return;
    for(let i=0;i<88;i++){
      const phase=(i*.618+time*(wet?.13:.041))%1,a=i*2.39;
      const r=(wet?1.39:1.04)+.19*Math.sin(i*17);
      specks.put(i,Math.sin(a)*r,top-phase*(top-bottom),z+Math.cos(a)*r,
        .012,.021+Math.min(.13,drop*.005),.014);
    }
    specks.flush();
  };
}

/** The two shafts share one physical camera path, particle pass and wind
 * lifetime. The player can still look around during the voluntary jump. */
export function shaftDescent({scene,lens}:EscapeStage,sfx:GameSfx,clock:ReturnType<typeof shaftMotion>,
  top:number,bottom:number,centre:number,vault=0){
  const wet=vault>0,particles=shaftFall(scene,top,bottom,centre,wet);
  const launch=lens.position.clone();
  const {release,impact}=clock;
  let wind:ReturnType<GameSfx["shaftWind"]>;
  function stop(){wind?.stop();wind=undefined;}
  return {
    launch,stop,
    draw(t:number,reduced:boolean,aim:{x:number;y:number},frame=clock.sample(t)){
      const {drop,landed,depth}=frame;
      particles(t,drop,reduced);
      if(landed){stop();return;}
      if(t>=release){wind??=sfx.shaftWind();wind?.follow(depth);}
      const travel=ease(t,0,release+.22);
      lens.position.set(launch.x*(1-travel),launch.y+vault*ease(t,0,release)-drop,
        launch.z+(centre-launch.z)*travel);
      const look=ease(t,0,release+.32),settle=ease(t,impact-.81,impact);
      const pitch=Math.max(aim.x,reduced?.27:1.28);
      lens.rotation.x=aim.x+(pitch-aim.x)*look*(wet?1-settle:1);
      if(!wet){
        // Keep the flagstones in sight at contact. Recover looking up only
        // after the blackout, never flip through the vertical on the way down.
        lens.rotation.y=Math.atan2(Math.sin(aim.y),Math.cos(aim.y))*(1-travel);
        lens.rotation.z=reduced?0:-.32*ease(t,.6,impact);
      }
    },
  };
}
