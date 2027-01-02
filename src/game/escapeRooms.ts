import {walkThroughThreshold} from "./firstPersonController.ts";
import {flecks} from "./escapeFlecks.ts";
import {bindings} from "./escapeBindings.ts";
import {ease,type Journey} from "./escapeJourney.ts";
import type {EscapeContext,EscapeStory,EscapeStage} from "./escapeStage.ts";
import {createBoot,createPenny} from "./escapeToll.ts";
import {createGhoul} from "./escapeGhoul.ts";
import {createGlass} from "./escapeReversal.ts";
import {createCredits,createHome} from "./escapeHome.ts";
import {createWell} from "./escapeWell.ts";
import {createRetirement} from "./escapeRetirement.ts";
import {createTable,createMimic} from "./escapeTreasury.ts";
import {createLastCustomer} from "./escapeVigil.ts";
import {createReplacement} from "./escapeBargain.ts";
import {createStairs} from "./escapeStairs.ts";
import {createMarket} from "./escapeMarket.ts";
import {createTrapdoor} from "./escapeTrapdoor.ts";
import {createFerry,createWake} from "./escapeUnderworld.ts";
import {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import {HemisphericLight} from "@babylonjs/core/Lights/hemisphericLight";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {createRotunda} from "./escapeRotunda.ts";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Scene} from "@babylonjs/core/scene";
import {aura,metal,Stonework} from "./arenaDressing.ts";
import {applyCaveWorldUV} from "./dungeonSurfaces.ts";
import {shopFinish} from "./shopJoinery.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";
import {buildHighlands} from "./highlands.ts";

const rgb=Color3.FromHexString;
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));


/** Temporary first-person set. No campaign ticks, pathfinding or second camera controller. */
export function createEscapeRoom(context:EscapeContext,kind:Journey){
  const scene=new Scene(context.shop.getEngine());
  scene.clearColor.set(.04,.023,.052,1);
  const {player}=context;
  const lens=new UniversalCamera("cursed-walk",new Vector3(0,player.position.y,0),scene);
  lens.rotation.copyFrom(player.rotation);
  lens.minZ=player.minZ;lens.fov=player.fov;lens.maxZ=360;
  const outside=kind==="daylight";
  const gate=outside?8:30;
  const width=4.7;
  const sky=new HemisphericLight("borrowed-sky",new Vector3(0,1,-.4),scene);
  sky.diffuse=rgb("#c6caff");sky.groundColor=rgb("#553444");sky.intensity=kind==="choices"?.36:.68;
  const {stone,floor,iron,bronze,gold,woodEdge}=shopFinish(scene);
  const work=new Stonework(scene,"ward");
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
  const passage=kind==="choices"?createRotunda(stage,context):undefined;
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
    if(dt>0)walkThroughThreshold(player,lens,!story?.controls,story?.reverseEntrance);
    return passage?passage.walk(dt):story?story.walk(dt):corridor(dt,wasOutside);
  }
  const render=story?.render??(()=>scene.render());
  if(story||passage)return {scene,lens,walk,render,story,passage,afterWalk:undefined,cords:undefined};
  const end=gate;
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
  const door=outside?createThresholdDoor(scene,"valley-exit",0,gate):null;
  if(outside){
    for(const s of [-1,1]){
      surface(1.6*s,2.2,gate,.84,4.5,1.02);
      work.block(bronze,s*1.2,2,gate-.53,.078,4,.09);
      work.block(iron,s*1.29,2,gate-.55,.09,4,.14);
    }
    surface(0,4.24,gate,2.4,.55,1);
    lamp(0,2.45,gate+1,"#ffdd9b",2.3,7);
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
  const meadow=outside||sun?buildHighlands(scene,gate,outside?"meadow":"portal"):null;
  const pollen=outside?flecks(scene,"summer-ash",114,["#ffdb7d","#fff9d6","#fff1a7"]):null;
  const cords=sun?bindings(stage):undefined;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let bound=false;
  let latched=true,opening=0;
  work.finish();
  let time=0;
  function afterWalk(dt:number,progress:number){
    time+=dt;
    const still=reduced.matches;
    meadow?.(time);
    cords?.update(time,progress,still);
    if(sun)sun.visibility=.67+.07*Math.sin(time*4)+.26*ease(progress,0,.26);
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
    afterWalk(dt,0);
    if(sun){
      if(!bound&&p.z>=15){bound=true;context.sfx.play("binding-taut");}
      return p.z>=gate-4?0:-1;
    }
    if(!door)return -1;
    opening=clamp(opening+dt*(p.z>gate-6?1.36:-.95),0,1);
    if(latched&&opening>.08){context.sfx.play("portal-lock");latched=false;}
    if(opening===0)latched=true;
    door.pose(opening);
    door.glow.visibility=.46+.14*Math.sin(time*2);
    if(p.z>gate-.9&&p.z<gate+1.1&&(opening<.9||Math.abs(p.x)>.91))
      p.z=wasOutside?gate+1.1:gate-.9;
    return p.z>=gate+5.8?0:-1;
  }
  return {scene,lens,walk,render,story,passage,afterWalk,cords};
}
