import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {brazier,metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {DEFAULT_CELLAR_POND} from "./cellarRoom.ts";
import {createRipplingWater} from "./cellarPondVisuals.ts";
import {buildHighlands} from "./highlands.ts";
import {setupFishingRodVisuals} from "./fishingRodVisuals.ts";
import {villagers} from "./escapeMarket.ts";
import {ease} from "./escapeJourney.ts";
import {scoreEffects,type EscapeStage,type EscapeStory,type EscapeContext} from "./escapeStage.ts";

function cottage({scene,lamp,surface}:EscapeStage){
  const {woodEdge,wood,iron,gold,stone,bronze}=shopFinish(scene);
  const house=new Stonework(scene,"lake-house");
  const plaster=metal(scene,"lemon-plaster","#f6d79a"),cushion=metal(scene,"green-velvet","#265355");
  const wine=metal(scene,"bottle","#393a16");
  surface(0,-.16,1,7.6,.32,7.5,woodEdge);
  surface(0,3.55,1,8,.35,8,wood);
  for(const s of [-1,1]){
    house.block(plaster,s*3.71,1.8,.24,.21,3.6,6.1);
    house.block(plaster,s*2.39,1.8,-2.62,3.1,3.6,.28);
    house.block(woodEdge,s*.95,1.53,-2.45,.24,3.05,.34);
    for(let i=0;i<5;i++){
      const z=1.77*i-2.44;
      house.block(woodEdge,3.48*s,1.72,z,.27,3.52,.23);
      if(s>0)house.block(woodEdge,0,3.31,z,7,.28,.29);
    }
    for(const y of [.23,.88])house.block(wood,2.52*s,y,4.59,2,.15,.23);
    house.block(woodEdge,s*1.59,.48,4.59,.15,1.14,.21);
    house.drum(gold,s*1.59,1.1,4.59,.18,.12,.08);
    house.block(woodEdge,s*.51,.46,3.29,.12,.84,.83);
    house.block(cushion,s*.51,.86,3.29,.19,.16,.9);
    house.block(stone,-2.53+s*.74,.9,1.95,.32,1.7,.76);
  }
  house.block(wood,0,2.94,-2.61,2.2,1.18,.32);
  house.block(wood,0,.32,3.3,1,.43,.92);
  house.block(cushion,0,.56,3.3,.96,.16,.92);
  house.block(cushion,0,1.04,2.87,1.11,1.36,.26).rotation.x=.1;
  house.block(woodEdge,0,1.7,2.94,1.25,.14,.29);
  house.block(stone,-2.53,1.76,1.95,1.98,.33,1.12);
  house.block(stone,-2.53,2.65,1.95,1.38,1.74,.94);
  house.block(iron,-2.53,.85,1.66,1.54,1.58,.22);
  const flame=brazier(scene,house,iron,-2.54,.56,2.21);
  const fire=lamp(-2.51,1.14,2.69,"#ff932f",2.5,5);
  house.drum(wood,1.16,.41,3.66,.35,.82,.22);
  house.drum(woodEdge,1.16,.86,3.66,.87,.09);
  house.drum(wine,1.29,1.08,3.63,.151,.36,.13);
  house.drum(wine,1.29,1.31,3.63,.085,.19,.052);
  house.drum(gold,1.29,1.37,3.63,.065,.028);
  house.drum(bronze,1,.95,3.53,.14,.18,.044);
  house.drum(gold,1,1.09,3.53,.061,.16,.169);
  house.finish();
  const hinge=new TransformNode("oak-hinge",scene),door=new Stonework(scene,"oak-door");
  hinge.position.set(-.88,0,-2.54);
  for(let i=0;i<7;i++)door.block(wood,.126+.25*i,1.22,0,.244,2.44,.14);
  for(const h of [.31,1.94])door.block(iron,.87,h,.09,1.73,.131,.056);
  door.ring(gold,1.48,1.11,.144,.21,.046);
  door.finish(hinge);
  const valley=buildHighlands(scene,17);
  const lake=MeshBuilder.CreateGround("lake",{width:46,height:25},scene);
  lake.position.set(0,-.21,16.9);
  const ripples=createRipplingWater(scene,46,25);lake.material=ripples;
  lamp(.1,2.35,4.56,"#ffe7b0",1.58,8);lamp(0,2.81,-3.94,"#ffe6b4",1.82,9);
  return (time:number,open:number)=>{
    hinge.rotation.y=-1.52*open;valley(time);ripples.setFloat("time",time);
    flame(time);fire.intensity=2.3+.16*Math.sin(time*7);
  };
}

// A single shaded queue beyond two fully animated customers.
function queue({scene,surface}:EscapeStage){
  const {iron,wood,bronze,gold,floor}=shopFinish(scene);
  const line=new Stonework(scene,"another-twenty");
  const outfits=["#783b47","#596d51","#473641","#364974"].map(c=>metal(scene,"traveller",c));
  const skin=metal(scene,"distant-face","#b47854");
  surface(0,-.17,-10,25,.32,16,floor);
  surface(0,2.35,-15,24,5.1,.52,wood);
  for(let i=0;i<19;i++){
    const x=(i%3-1)*.69+Math.sin(i*17)*.164,z=-5.4-Math.floor(i/3)*1.13;
    const h=1.59+.14*Math.sin(i*8);
    line.drum(outfits[i%4],x,.91,z,.6,1.17,.54,8);
    line.drum(skin,x,h,z,.31,.41,.38,9);
    line.drum(iron,x,h+.19,z,.49,.25,.33,10);
    line.drum(gold,x,h+.11,z,.49,.043);
    for(const s of [-1,1]){
      line.drum(bronze,x+s*.31,h-.29,z,.18,.25,.24);
      line.drum(iron,x+s*.066,h+.018,z+.17,.036,.031);
    }
    if(i%2===0)line.drum(wood,x-.38,1.11,z,.046,2.22);
  }
  line.finish();
}

export function createRetirement(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens}=stage;
  const animate=cottage(stage),birds=context.sfx.marketAmbience();
  queue(stage);
  const cast=villagers(stage,context);
  const rod=setupFishingRodVisuals(scene,lens,()=>({...DEFAULT_CELLAR_POND,x:0,z:8.1}),-.21);
  const heading=lens.rotation.clone(),start=lens.position.clone();
  let time=0,seated=-1,castAt=-1,bitten=false,caught=-1;
  const knock=scoreEffects(context.sfx,[[0,"cottage-knock"],[2.62,"portal-lock"]]);
  function customers(t:number){
    for(let i=0;i<2;i++){
      cast.pose(i,time,1,-1,t>4.1&&i===0);
      const root=cast.actors[i];
      root.position.set(i===0?0:-.42,0,i===0?-3.32+1.23*ease(t,3.33,4.85):-4.01);
      root.rotation.y=i?.18:0;
    }
  }
  function sitOrFish(){
    if(seated<0){
      if(lens.position.z<1.38)return false;
      seated=time;start.copyFrom(lens.position);rod.setActive(true);return true;
    }
    if(time-seated<.86||caught>=0)return false;
    if(castAt<0){
      rod.setCast(true);castAt=time;context.sfx.play("fishing-cast");
    }else if(bitten){
      rod.resolve(true);caught=time;context.sfx.play("fishing-catch");
    }else{
      rod.resolve(false);castAt=-1;context.sfx.play("fishing-miss");
    }
    return true;
  }
  return {
    castReady:cast.ready,
    walk(dt){
      time+=dt;animate(time,0);customers(0);birds.update();
      const p=lens.position;
      if(seated<0){
        p.x=Math.max(-1.43,Math.min(1.43,p.x));
        p.z=Math.max(-1.73,Math.min(2.37,p.z));
      }else{
        const q=ease(time-seated,0,.86);
        p.set(start.x*(1-q),start.y+(1.35-start.y)*q,start.z+(3.42-start.z)*q);
        if(castAt>=0&&caught<0){
          if(!bitten&&time-castAt>=2.15){
            bitten=true;rod.hook({x:.8,y:-.18});context.sfx.play("fishing-bite");
          }
          if(!bitten)rod.trackFish(.48+.19*Math.sin(time*2.46));
          if(time-castAt>=5.2){
            castAt=-1;bitten=false;rod.resolve(false);context.sfx.play("fishing-miss");
          }
        }
        if((caught>=0&&time-caught>4.32)||(caught<0&&time-seated>27)){
          heading.copyFrom(lens.rotation);rod.setActive(false);lens.rotation.copyFrom(heading);
          return 0;
        }
      }
      return -1;
    },
    interact:sitOrFish,
    caption(){
      if(seated<0)return lens.position.z<1.38?"A chair by the lake. For me?":"Sit down   ·   E";
      if(caught>=0)return "Supper. And I didn’t have to sell a thing.";
      if(castAt<0)return "Cast   ·   E";
      return bitten?"Reel in   ·   E":"There’s one under the float.";
    },
    finish(t,reduced){
      const turn=ease(t,.83,reduced?2.91:2.39);
      knock(t);animate(time+t,ease(t,2.57,3.97));customers(t);
      lens.rotation.set(heading.x*(1-turn)+.022*turn,heading.y+
        Math.atan2(Math.sin(Math.PI-heading.y),Math.cos(Math.PI-heading.y))*turn,0);
      lens.position.set(0,1.35+.37*turn,3.42-2.27*ease(t,1.69,4.72));
      return {phase:t<3?"knock":"customers",caption:t<2.71?"No. No, I distinctly retired.":
        t<4.64?"":t<7.57?"“Do you happen to sell Waybread?”":"“We’ll need twenty-one.”",
        blackout:ease(t,9.33,10.06),done:t>=10.1};
    },
    dispose(){birds.stop();},
  };
}
