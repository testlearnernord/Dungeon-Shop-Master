import {walkThroughThreshold} from "./firstPersonController.ts";
import {flecks} from "./escapeFlecks.ts";
import {bindings} from "./escapeBindings.ts";
import {ease,type Journey} from "./escapeJourney.ts";
import type {EscapeContext,EscapeStory,EscapeStage} from "./escapeStage.ts";
import {createBoot,createPenny} from "./escapeToll.ts";
import {createGhoul,createGlass} from "./escapeReversal.ts";
import {createCredits,createHome} from "./escapeHome.ts";
import {createWell} from "./escapeWell.ts";
import {createRetirement} from "./escapeRetirement.ts";
import {createTable,createMimic} from "./escapeTreasury.ts";
import {createReplacement,createLastCustomer} from "./escapeBargain.ts";
import {createStairs} from "./escapeStairs.ts";
import {createMarket} from "./escapeMarket.ts";
import {createTrapdoor} from "./escapeTrapdoor.ts";
import {createFerry,createWake} from "./escapeUnderworld.ts";
import {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import {HemisphericLight} from "@babylonjs/core/Lights/hemisphericLight";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Scene} from "@babylonjs/core/scene";
import {aura,brazier,inlay,metal,Stonework} from "./arenaDressing.ts";
import {applyCaveWorldUV} from "./dungeonSurfaces.ts";
import {shopFinish} from "./shopJoinery.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";
import {buildCounter} from "./world.ts";
import {buildHighlands} from "./highlands.ts";

const rgb=Color3.FromHexString;
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));


function inscription(scene:Scene,x:number,z:number,word:string){
  const map=new DynamicTexture(word,{width:512,height:96},scene,true);
  const c=map.getContext() as CanvasRenderingContext2D;
  c.fillStyle="#21171d";c.fillRect(0,0,512,96);
  c.strokeStyle="#bf8d54";c.lineWidth=4;c.strokeRect(4,4,504,88);
  c.font="bold 54px Georgia, serif";c.textAlign="center";c.fillStyle="#ffdda6";
  c.fillText(word,256,66);map.update();
  const mat=metal(scene,word,"#ffffff");
  mat.disableLighting=true;mat.emissiveTexture=map;
  const panel=MeshBuilder.CreatePlane(word,{width:2.08,height:.39},scene);
  panel.material=mat;panel.position.set(x,3.55,z);
}

/** A temporary first-person set, with no simulation, pathfinding or input owner. */
export function createEscapeRoom(context:EscapeContext,kind:Journey){
  const scene=new Scene(context.shop.getEngine());
  scene.clearColor.set(.04,.023,.052,1);
  const {player}=context;
  const lens=new UniversalCamera("cursed-walk",new Vector3(0,player.position.y,0),scene);
  lens.rotation.copyFrom(player.rotation);
  lens.minZ=player.minZ;lens.fov=player.fov;lens.maxZ=360;
  const choices=kind==="choices",outside=kind==="daylight";
  const gate=choices?8:outside?8:30;
  const width=choices?12:4.7;
  const sky=new HemisphericLight("borrowed-sky",new Vector3(0,1,-.4),scene);
  sky.diffuse=rgb("#c6caff");sky.groundColor=rgb("#553444");sky.intensity=.68;
  const {stone,floor,iron,bronze,gold,woodEdge}=shopFinish(scene);
  const work=new Stonework(scene,"ward");
  const flames:Array<(time:number)=>void>=[];
  const surface=(x:number,y:number,z:number,w:number,h:number,d:number,mat=stone)=>{
    const mesh=MeshBuilder.CreateBox("vault",{width:w,height:h,depth:d},scene);
    mesh.position.set(x,y,z);mesh.material=mat;applyCaveWorldUV(mesh);
    return mesh;
  };
  const lamp=(x:number,y:number,z:number,colour:string,intensity:number,range:number)=>{
    const light=new PointLight("votive",new Vector3(x,y,z),scene);
    light.diffuse=rgb(colour);light.range=range;light.intensity=intensity;
    return light;
  };
  const stage={scene,lens,surface,lamp};
  const stories={
    boot:createBoot,penny:createPenny,ghoul:createGhoul,glass:createGlass,credits:createCredits,home:createHome,
    trapdoor:createTrapdoor,market:createMarket,ferry:createFerry,wake:createWake,
    well:createWell,table:createTable,retirement:createRetirement,replacement:createReplacement,
    stairs:createStairs,lastCustomer:createLastCustomer,mimic:createMimic,
  } satisfies Record<Exclude<Journey,"choices"|"leash"|"daylight">,
    (stage:EscapeStage,context:EscapeContext)=>EscapeStory>;
  const story:EscapeStory|undefined=kind==="choices"||kind==="leash"||kind==="daylight"?
    undefined:stories[kind](stage,context);
  function walk(dt:number){
    const wasOutside=lens.position.z>=gate+1.1;
    if(dt>0)walkThroughThreshold(player,lens);
    return story?story.walk(dt):corridor(dt,wasOutside);
  }
  if(story)return {scene,lens,walk,story,afterWalk:undefined,poseArms:undefined};
  const end=choices?gate+4:gate;
  surface(0,-.17,(end-3)/2,width+.5,.34,end+3,floor);
  surface(0,4.7,(end-3)/2,width+.5,.4,end+3);
  surface(0,2.25,-3,width+.5,4.5,.4);
  for(const s of [-1,1]){
    surface(s*(width/2+.18),2.25,(end-3)/2,.36,4.5,end+3);
    for(let z=-2;z<gate;z+=3.1){
      const x=s*(width/2-.16);
      work.block(iron,x,2.2,z,.33,4.4,.48);
      for(const y of [.23,3.5,4.17]){
        work.block(woodEdge,x,y,z,.58,.35,.68);
        work.block(bronze,x,y+.14,z,.62,.045,.71);
      }
      work.block(iron,x-.43*s,3.94,z,.31,1.57,.32).rotation.z=-s*.78;
      work.block(bronze,x-s*.345,1.93,z,.044,.39,.39).rotation.x=.785;
      aura(scene,x-s*.39,1.94,z,"#cb78ff",1.58,.65);
      work.block(gold,x-s*.39,1.93,z,.05,.22,.22).rotation.x=.785;
      if(s===1)work.block(iron,0,4.38,z,width,.25,.46);
    }
  }
  const rug=metal(scene,"claret","#451627",.015);
  work.block(rug,0,.006,(gate-3)/2,1.86,.012,gate+3);
  for(const s of [-1,1])for(const x of [.78,.86])
    work.block(gold,s*x,.016,(gate-3)/2,.022,.006,gate+3);
  const doors:ReturnType<typeof createThresholdDoor>[]=[];
  const centres=choices?[-3.8,0,3.8]:[0];
  const openings=centres.map(()=>0);
  if(choices){
    inlay(scene,0,.024,3.5,3.55,false);
    surface(0,2.25,end,12,4.5,.32);
    for(const s of [-1,1]){
      const x=s*1.9;
      work.drum(iron,x,.56,6.56,.82,1.12,.51,8);
      for(const y of [.1,.91])work.drum(bronze,x,y,6.56,.84,.105,.84,8);
      flames.push(brazier(scene,work,iron,x,1.35,6.56,s<0));
      lamp(x,1.95,6.35,s<0?"#63e8ff":"#ff944a",1.58,5.5);
    }
  }
  if(choices||outside){
    for(const [i,x] of centres.entries()){
      for(const s of [-1,1]){
        surface(x+1.6*s,2.2,gate,.84,4.5,1.02);
        work.block(bronze,x+s*1.2,2,gate-.53,.078,4,.09);
        work.block(iron,x+s*1.29,2,gate-.55,.09,4,.14);
      }
      surface(x,4.24,gate,2.4,.55,1);
      doors.push(createThresholdDoor(scene,"false-exit-"+i,x,gate));
      if(choices){
        inscription(scene,x,gate-.61,["HOME","FREEDOM","MERCY"][i]);
        // Each recess has real parallax. Walk sideways and see the same
        // counter through three different apertures in the stone.
        buildCounter(scene,x,gate+1.56);
        aura(scene,x,1.64,gate+1.35,"#ffc970",3,.56);
        surface(x+1.85,2.25,gate+2,.28,4.5,4);
      }
    }
    lamp(0,2.45,gate+1,"#ffdd9b",outside?2.3:1.55,7);
  }
  lamp(0,2.8,gate-3.5,"#fdb77d",1.23,7);
  const sun=kind==="leash"?aura(scene,0,1.8,gate-.55,"#fff4c2",10,1):null;
  if(sun){
    for(const s of [-1,1]){
      surface(1.91*s,2.25,gate,.98,4.5,.84);
      work.block(bronze,1.43*s,1.79,gate-.44,.18,3.54,.12);
    }
    surface(0,4.08,gate,3,.94,.84);
    for(let i=0;i<=12;i++){
      const a=i*Math.PI/12;
      work.block(i===6?gold:bronze,1.48*Math.cos(a),2.29+1.39*Math.sin(a),gate-.52,.28,.39,.19).rotation.z=a;
    }
    scene.fogMode=Scene.FOGMODE_LINEAR;
    scene.fogColor=rgb("#ffe9bc");scene.fogStart=10;scene.fogEnd=34;
    lamp(0,2,4,"#be83fa",1.7,9);lamp(0,2,14,"#d390ff",2.3,10);
  }
  if(outside){
    // Close the seam between the jambs and tunnel walls, including the
    // reverse view from either edge of the meadow.
    for(const s of [-1,1]){
      surface(2.28*s,2.25,gate,.64,4.52,1.08);
      surface(2.12*s,2.19,gate+.62,.52,4.46,.32);
      for(const y of [.23,3.83])work.block(bronze,2.12*s,y,gate+.63,.59,.19,.4);
    }
    surface(0,4.62,gate,5.21,.38,1.6);
    surface(0,-.071,gate+.37,3,.12,.84,floor);
  }
  const meadow=outside||sun?buildHighlands(scene,gate,outside):null;
  const pollen=outside?flecks(scene,"summer-ash",114,["#ffdb7d","#fff9d6","#fff1a7"]):null;
  const runes=choices?flecks(scene,"forked-oath",60,["#77f9fb","#ffdf8d","#ff9766"]):null;
  const cords=sun?bindings(stage):null;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let bound=false;
  const latched=centres.map(()=>true);
  work.finish();
  let time=0;
  function afterWalk(dt:number,progress:number){
    time+=dt;
    const still=reduced.matches;
    for(const flicker of flames)flicker(time);
    meadow?.(time);
    cords?.update(time,progress,still);
    if(sun)sun.visibility=.67+.07*Math.sin(time*4)+.26*ease(progress,0,.26);
    if(runes){
      for(let i=0;i<60;i++){
        const d=i%3,f=(Math.floor(i/3)+.5)/20;
        const pulse=still?.5:.5+.5*Math.cos(time*4-12*f);
        const size=.018+.024*pulse+.038*openings[d];
        runes.put(i,centres[d]*ease(f,0,.92),.033,3.5+4*f,size,0,size*1.65);
      }
      runes.flush();
    }
    if(pollen){
      for(let i=0;i<114;i++){
        const t=still?0:time,phase=(i*.618+t*.061)%1;
        const lift=still?0:progress*progress;
        const x=phase*11-5.5,y=.65+.44*Math.sin(i*7+t)+1.85*(i%9)/9;
        const r=(.012+.006*Math.cos(i+t)+.021*lift)*Math.sin(phase*Math.PI);
        pollen.put(i,x*(1-.64*lift),y+lift*Math.sin(i)*2.1,gate+1+(i*19%89)*.126,r,r*1.43,.006,r*Math.sin(i+t));
      }
      pollen.flush();
    }
  }
  function corridor(dt:number,wasOutside:boolean){
    const p=lens.position;
    const reach=outside&&p.z>gate+1.1?2.8:width/2-.85;
    p.x=clamp(p.x,-reach,reach);
    p.z=Math.max(-2.2,p.z);
    if(choices){
      for(const s of [-1,1]){
        const dx=p.x-s*1.9,dz=p.z-6.56,distance=Math.hypot(dx,dz);
        if(distance<.84){
          const angle=Math.atan2(dz,dx);
          p.x=s*1.9+.84*Math.cos(angle);p.z=6.56+.84*Math.sin(angle);
        }
      }
    }
    afterWalk(dt,0);
    if(sun){
      if(!bound&&p.z>=15){bound=true;context.sfx.play("binding-taut");}
      return p.z>=gate-4?0:-1;
    }
    const nearest=choices?clamp(Math.round(p.x/3.8)+1,0,2):0;
    for(const [i,door] of doors.entries()){
      const near=(outside||Math.abs(p.x-centres[i])<1.6)&&p.z>gate-(outside?6:3.85);
      openings[i]=clamp(openings[i]+dt*(near?1.36:-.95),0,1);
      if(latched[i]&&openings[i]>.08){context.sfx.play("portal-lock");latched[i]=false;}
      if(openings[i]===0)latched[i]=true;
      door.pose(openings[i]);
      door.glow.visibility=.46+.14*Math.sin(time*2+i);
    }
    if(p.z>gate-.9&&p.z<gate+1.1){
      if(openings[nearest]<.9||Math.abs(p.x-centres[nearest])>.91)
        p.z=wasOutside?gate+1.1:gate-.9;
    }
    return p.z>=gate+(outside?5.8:.37)?nearest:-1;
  }
  return {scene,lens,walk,story,afterWalk,poseArms:cords?.pose};
}
