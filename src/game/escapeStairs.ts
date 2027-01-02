import {thresholdLines} from "./escapeDialogue.ts";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {applyCaveWorldUV} from "./dungeonSurfaces.ts";
import {CAVE_SURFACE_METRES_PER_REPEAT} from "./caveSurfaceProjection.ts";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {aura,feather,metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {buildHighlands} from "./highlands.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";
import {ease} from "./escapeJourney.ts";
import {pursuit} from "./escapePursuit.ts";
import {scoreEffects,type EscapeStage,type EscapeStory,type EscapeContext} from "./escapeStage.ts";

/** Unwrap the tread under the foot, not the camera. The two pursuers
 * follow the same helix, so proximity across a ceiling is never a hit. */
export function createStairs(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp}=stage;
  const hunt=pursuit(stage,context);
  const {stone,floor,iron,bronze,gold}=shopFinish(scene);
  const tau=Math.PI*2,steps=40,turns=3,da=tau/steps,rise=.15,top=steps*turns*rise;
  const radius=3.35,outer=4.83,eye=lens.position.y;
  const sky=buildHighlands(scene,-6,"tower");
  const masonry=new Stonework(scene,"winding-stairs");
  // One soft cloud belt beyond the battlements. Its colour follows
  // the same blackout as the mountains when the visitor steps out.
  const cloud=feather(scene,"#e1efff",false);
  for(let i=0;i<82;i++){
    const a=2.4*i,r=16+(i%9)*3;
    const puff=MeshBuilder.CreatePlane("cloud",{width:24+i%11,height:4+i%6},scene);
    masonry.add(puff,cloud,radius+r*Math.sin(a),12.8+Math.sin(i),r*Math.cos(a)).rotation.y=a;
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
    part(stone,outer,-.064,.34,1.832,.85);
    part(iron,outer-.16,.86,.11,.14,.86).rotation.x=-.19;
    part(bronze,outer-.055,.98,.44,.066,.86).rotation.x=-.19;
    part(stone,outer,4.54,.48,2.15,.88);
    if(i<18||i%5<2){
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
      // Splayed stone heads and tracery frame the windows above the firs.
      const offset=i%5-3;
      part(stone,outer,3.54,.48,offset?.87:.42,.89);
      part(iron,outer,2.2,.055,2.55,.055);
      part(bronze,outer-.09,2.91,.083,.074,1.08).rotation.x=.64*offset;
      part(iron,outer,1.42,.09,.062,.89).rotation.x=-.19; // slope matches the rising sill
      part(iron,outer,1.42,.062,.18,.062);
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
  const summit=tau*turns-2*da,route=[tau*turns+.3,1.5*tau],lanes=[radius,radius];
  const sound=scoreEffects(context.sfx,[[1.42,"portal-lock"],[2.97,"light-extinguished"],[3.48,"ghoul-aggro"]]);
  let angle=0,clock=0,travel=0,gateAt=-1,extraAt=Infinity,extraSteps=0,footfall=0;
  let announced=false,warningUntil=0;
  const still=matchMedia("(prefers-reduced-motion: reduce)");
  const elapsed=()=>gateAt<0?-1:clock-gateAt;
  const toward=(from:number,to:number,step:number)=>from+Math.max(-step,Math.min(step,to-from));
  function climb(dt:number){
    const p=lens.position,raw=Math.atan2(p.z,radius-p.x);
    const delta=Math.atan2(Math.sin(raw-angle),Math.cos(raw-angle));
    const next=Math.max(-.14,Math.min(summit,angle+delta));
    const r=Math.max(2.44,Math.min(4.14,Math.hypot(radius-p.x,p.z)));
    travel+=Math.abs(next-angle)*r;angle=next;
    p.set(radius-r*Math.cos(angle),eye+angle/da*rise,r*Math.sin(angle));
    warm.position.copyFrom(p);warm.position.y+=.65;
    warm.intensity=1.56-.7*ease(angle,tau,2*tau);
    if(travel>=.93){
      travel%=.93;
      // MerchantActions already plays Galvik’s own dry steps.
      hunt.play("tower-echo",{x:radius-4.6*Math.cos(angle+.44),y:p.y,z:4.6*Math.sin(angle+.44)});
      if(angle>tau*.68&&gateAt<0){extraAt=clock+.48;extraSteps=2;}
    }
    if(gateAt<0&&extraSteps&&clock>=extraAt){
      // A second walker carries on after Galvik stops.
      hunt.play("hero-step",{x:radius-r*Math.cos(angle-.78),y:p.y-1,z:r*Math.sin(angle-.78)});
      extraAt+=.36;extraSteps--;warningUntil=clock+1.6;
    }
    if(gateAt<0&&angle>summit-.18&&Math.cos(lens.rotation.y)>.62)gateAt=clock;
    const t=elapsed();
    if(t<0)return -1;
    sound(t);
    const open=ease(t,2.71,3.45);
    gate.pose(open);corona.visibility=(still.matches?.12:.49)*open*(1-ease(t,3.33,3.57));
    radiance.emissiveColor.set(1-.86*open,.89-.87*open,.65-.57*open);
    warm.diffuse.set(1,.74-.44*open,.46-.29*open);
    warm.intensity+=open*.94;
    let caught=false;
    for(const [i,actor] of hunt.pair.entries()){
      if(t<(i?3.48:3.33))continue;
      actor.root.setEnabled(true);
      const run=t>4.94;
      // The first lunge stops short for a beat. The player can already
      // backpedal or turn. The lower runner closes the gap from below.
      if(run){
        route[i]=toward(route[i],angle,dt*(i?2.16:3.26)/radius);
        lanes[i]=toward(lanes[i],r,dt*2.83);
      }else if(!i){
        route[i]=tau*turns+.32-.15*ease(t,3.33,3.94);
        lanes[i]=toward(lanes[i],r,dt*1.27);
      }
      const a=route[i],u=lanes[i];
      const root=actor.root;
      root.position.set(radius-u*Math.cos(a),Math.min(top,rise*a/da),u*Math.sin(a));
      const distance=Math.abs(a-angle)*radius;
      root.rotation.y=distance>1.8?a+(a>angle?Math.PI:0):Math.atan2(p.x-root.position.x,p.z-root.position.z);
      actor.animate(run?"roll":i?"idle":"grab",run?t-4.94:t-3.33);
      if(run&&distance<1.85&&!caught&&hunt.reach(i))caught=true;
      if(i&&distance<6.2&&!announced){
        hunt.play("ghoul-growl",root.position);announced=true;
      }
    }
    if(t>4.94&&clock>=footfall){
      const closest=Math.abs(route[0]-angle)<Math.abs(route[1]-angle)?0:1;
      hunt.play("tower-echo",hunt.pair[closest].root.position);footfall=clock+.41;
    }
    return caught?0:-1;
  }
  return {
    castReady:hunt.ready,
    get score(){return elapsed()>=3.48&&!hunt.hit?"chase":"silence";},
    walk(dt){
      clock+=dt;
      const dark=ease(elapsed(),2.81,3.51);
      sky(clock,dark);
      cloud.emissiveColor.set(1-dark*.84,1-dark*.9,1-dark*.85);
      return climb(dt);
    },
    caption(){
      const t=elapsed();
      if(t>=0)return t<1.48?thresholdLines["stairs.alone"]:t<3.19?thresholdLines["stairs.you"]:t<3.48?"":thresholdLines["stairs.run"];
      if(angle>summit-.18)return thresholdLines["stairs.door"];
      if(angle<3)return thresholdLines["stairs.air"];
      if(clock<warningUntil)return thresholdLines["stairs.stop"];
      if(angle>tau&&angle<tau+3)return thresholdLines["stairs.boots"];
      return angle>2*tau&&angle<2*tau+4?thresholdLines["stairs.sue"]:"";
    },
    finish:hunt.strike,
    dispose:hunt.dispose,
  };
}
