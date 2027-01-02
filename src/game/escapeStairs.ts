import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {applyCaveWorldUV} from "./dungeonSurfaces.ts";
import {CAVE_SURFACE_METRES_PER_REPEAT} from "./caveSurfaceProjection.ts";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {aura,metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {buildHighlands} from "./highlands.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";
import {ease} from "./escapeJourney.ts";
import {emerge} from "./escapeReturn.ts";
import {scoreEffects,type EscapeStage,type EscapeStory,type EscapeContext} from "./escapeStage.ts";

/** Walking distance along the helix sets altitude. Walking back down and
 * looking independently still work. Turn the local forward axis with the stair. */
export function createStairs({scene,lens,lamp}:EscapeStage,context:EscapeContext):EscapeStory{
  const {stone,floor,iron,bronze,gold}=shopFinish(scene);
  const tau=Math.PI*2,steps=40,turns=3,da=tau/steps,rise=.15,top=steps*turns*rise;
  const radius=3.35,outer=4.83,eye=lens.position.y;
  const sky=buildHighlands(scene,-6,false);
  const masonry=new Stonework(scene,"winding-stairs");
  const cloud=metal(scene,"sea-of-clouds","#dbeaff");
  cloud.emissiveColor.set(.64,.69,.76);
  for(let i=0;i<48;i++){
    const a=2.4*i,r=12+(i%9)*3;
    const puff=MeshBuilder.CreateSphere("cloud",{diameterX:10+i%6,diameterY:2+i%4,diameterZ:9,segments:5},scene);
    masonry.add(puff,cloud,radius+r*Math.cos(a),12.8+Math.sin(i),r*Math.sin(a));
  }
  // Unwrap the curved shaft by circumference. One texture stretched
  // over the entire tower makes the masonry look like vertical boards.
  const shaft=masonry.drum(stone,radius,top/2,0,3.98,top+9,3.98,48);
  const uv=shaft.getVerticesData(VertexBuffer.UVKind)!;
  const repeats=Math.round(Math.PI*3.98/CAVE_SURFACE_METRES_PER_REPEAT);
  for(let i=0;i<uv.length;i+=2){
    uv[i]*=repeats;uv[i+1]*=(top+9)/CAVE_SURFACE_METRES_PER_REPEAT;
  }
  shaft.setVerticesData(VertexBuffer.UVKind,uv);
  const wick=metal(scene,"tower-wick","#ffdf97");
  wick.emissiveColor.set(1,.68,.26);
  for(let i=-3;i<=turns*steps+2;i++){
    const angle=i*da,y=rise*i,s=Math.sin(angle),c=Math.cos(angle);
    const part=(material:typeof stone,r:number,h:number,w:number,height:number,depth:number)=>{
      const mesh=masonry.block(material,radius-r*c,y+h,r*s,w,height,depth);
      if(material===stone||material===floor)applyCaveWorldUV(mesh);
      mesh.rotation.y=angle;return mesh;
    };
    part(floor,radius,-.17,3.11,.34,.8);
    part(gold,radius,.007,2.77,.014,.025);
    part(stone,outer,0,.34,1.96,.85);
    part(iron,outer-.16,.86,.11,.14,.86);
    part(bronze,outer-.055,.98,.44,.066,.86);
    part(stone,outer,4.54,.48,2.15,.88);
    if(i<30||i%5<2){
      part(stone,outer,2.13,.45,2.94,.87);
      if(i%5===1){
        part(iron,outer-.22,2.28,.19,2.7,.22);
        for(const y of [1.09,3.51])part(bronze,outer-.22,y,.27,.15,.32);
        part(bronze,outer-.32,2.31,.27,.16,.31);
        part(wick,outer-.37,2.53,.14,.35,.14);
        part(bronze,outer-.37,2.73,.19,.075,.2);
        aura(scene,radius-(outer-.5)*c,y+2.55,(outer-.5)*s,"#ffab50",1.94,.72);
      }
    }else{
      part(bronze,outer,3.42,.59,.14,.95);
      part(iron,outer,2.2,.055,2.55,.055);
    }
    if(i%10===1){
      part(bronze,2.02,1.78,.27,.54,.24);
      part(gold,2.17,1.91,.15,.38,.16);
      const x=radius-2.27*c,z=2.27*s;
      aura(scene,x,1.92+y,z,"#ffaf56",1.82,.88);
    }
  }
  // An outer cavern gives way to firs, then cloud. The first landing is sealed.
  for(let i=0;i<steps;i++){
    const a=i*da;
    const slab=masonry.block(stone,radius-7*Math.cos(a),.2,7*Math.sin(a),1.25,8,1.29);
    applyCaveWorldUV(slab);slab.rotation.y=a;
  }
  applyCaveWorldUV(masonry.block(stone,.5,1.88,-1.37,4.6,5,.44));
  masonry.drum(stone,radius,top+4.4,0,10,.37,10,40);
  masonry.finish();
  const gate=createThresholdDoor(scene,"heavens-door",.28,1.36);
  gate.root.position.y+=top;
  gate.root.rotation.y=.36;
  // Keep the oak and iron contrast around the seal. A solid gold leaf
  // loses its detail under the final lamp.
  const trim=new Stonework(scene,"tower-lantern");
  for(const s of [-1,1]){
    const x=.28+1.24*s*Math.cos(.36),z=1.36-1.24*s*Math.sin(.36);
    trim.drum(bronze,x,top+2,z,.25,4.22,.19);
    for(const y of [.29,3.59])trim.drum(gold,x,top+y,z,.32,.11);
  }
  trim.finish();
  const radiance=metal(scene,"beyond","#ffdda4");
  radiance.disableLighting=true;
  radiance.emissiveColor=Color3.FromHexString("#ffdfa1");
  const corona=aura(scene,.37,top+1.73,1.56,"#fff9df",4.4,0);
  const beyond=MeshBuilder.CreateBox("daybreak",{width:4,height:4.7,depth:.11},scene);
  beyond.position.set(.56,top+1.97,1.92);beyond.rotation.y=.36;beyond.material=radiance;
  const warm=lamp(0,2.5,0,"#ffbc74",1.64,6);
  lamp(.2,top+2.6,.33,"#ffdd88",.88,5);
  const start=lens.rotation.clone(),landing=lens.position.clone();
  let angle=0,clock=0,travel=0,returning:ReturnType<typeof emerge>|undefined;
  const sound=scoreEffects(context.sfx,[[.5,"portal-lock"],[2.32,"light-kindled"],[3.3,"rock-crumble"]]);
  return {
    walk(dt){
      clock+=dt;sky(clock);
      const p=lens.position,raw=Math.atan2(p.z,radius-p.x);
      const delta=Math.atan2(Math.sin(raw-angle),Math.cos(raw-angle));
      const next=Math.max(-.14,Math.min(tau*turns,angle+delta));
      travel+=Math.abs(next-angle);
      if(travel>=2*da){context.sfx.play("hero-step");travel%=2*da;}
      context.player.rotation.y+=next-angle;
      lens.rotation.y+=next-angle;angle=next;
      const r=Math.max(2.37,Math.min(4.21,Math.hypot(radius-p.x,p.z)));
      p.set(radius-r*Math.cos(angle),eye+angle/da*rise,r*Math.sin(angle));
      warm.position.copyFrom(p);warm.position.y+=.65;
      warm.intensity=1.56-.7*ease(angle,tau,2*tau);
      // Stop two treads short. From the last tread the camera was
      // less than a metre from the door and could face a solid jamb.
      if(angle<tau*turns-2*da)return -1;
      start.copyFrom(lens.rotation);landing.copyFrom(p);return 0;
    },
    caption(){
      return angle<3?"A draught. From above.":angle>tau&&angle<tau+3?"Trees. Actual trees.":
        (angle>2*tau&&angle<2*tau+4?"If there’s a fourth flight, I’m finding a god to sue.":"");
    },
    finish(t,reduced){
      sound(t);sky(clock+t);
      const q=ease(t,0,1.12),enter=ease(t,1.74,2.96),yaw=.18;
      lens.position.set(landing.x*(1-q)-.14*q+.22*enter,landing.y+.27*enter,
        landing.z*(1-q)-1.12*q+1.34*enter);
      lens.rotation.set(start.x*(1-q)-.09*q+.13*enter,yaw+Math.atan2(Math.sin(start.y-yaw),Math.cos(start.y-yaw))*(1-q),0);
      const open=ease(t,.73,2.32);
      gate.pose(open);corona.visibility=(reduced?.36:.93)*open;
      if(t>=3){
        returning??=emerge(context,false);returning.render(t-3,reduced);
      }
      return {phase:t<3?"gate":"hatch",caption:t>4.6?"I could have sworn I was going up.":"",
        blackout:t<3?ease(t,2.28,2.96):1-ease(t,3,3.55)+ease(t,6.45,7),
        flashColor:reduced?"#100a19":"#fff7dd",done:t>=7,rendered:t>=3};
    },
    dispose(){returning?.dispose();},
  };
}
