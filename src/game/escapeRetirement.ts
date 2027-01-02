import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {brazier,metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {DEFAULT_CELLAR_POND} from "./cellarRoom.ts";
import {createRipplingWater} from "./cellarPondVisuals.ts";
import {buildHighlands} from "./highlands.ts";
import {setupFishingRodVisuals} from "./fishingRodVisuals.ts";
import {escapeCast,neighbours} from "./escapeCast.ts";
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
  const valley=buildHighlands(scene,24,false);
  const shore=new Stonework(scene,"reed-bed");
  const rush=metal(scene,"rush","#597c38"),reed=metal(scene,"reed","#926c38");
  for(const s of [-1,1]){
    for(let i=0;i<74;i++){
      const x=s*(2.15+.038*i+.39*Math.sin(i*17)),z=5.1+1.68*Math.cos(i*13)+i*.055;
      const h=.52+.26*Math.cos(i*2.7)+.033*(i%9);
      shore.drum(rush,x,h*.5-.26,z,.051,h,.012,5).rotation.z=s*.11;
      if(i%3===0)shore.drum(reed,x-.055*s*h,h-.2,z,.067,.21,.062,6).rotation.z=s*.11;
    }
    for(let i=0;i<17;i++){
      const x=s*(2.18+.85*Math.sin(i*29)),z=7.65+.21*i+Math.sin(i);
      shore.drum(rush,x,-.195,z,.27,.021,.24,10);
      if(i%4===0)shore.drum(plaster,x,-.14,z,.066,.094,.14,7);
    }
    for(const z of [5.24,6.51]){
      shore.drum(woodEdge,s*1.72,-.11,z,.21,1.31,.24);
      shore.drum(bronze,s*1.72,.44,z,.26,.068);
    }
  }
  shore.finish();
  const lake=MeshBuilder.CreateGround("lake",{width:46,height:34},scene);
  lake.position.set(0,-.21,12.4);
  const ripples=createRipplingWater(scene,46,34,"lake");lake.material=ripples;
  lamp(.1,2.35,4.56,"#ffe7b0",1.58,8);lamp(0,2.81,-3.94,"#ffe6b4",1.82,9);
  return (time:number,open:number)=>{
    hinge.rotation.y=-1.52*open;valley(time);ripples.setFloat("time",time);
    flame(time);fire.intensity=2.3+.16*Math.sin(time*7);
  };
}

// The queue turns the corner under the covered walk. Only the six people
// in the doorway need a rig. The rest of the party is around the bend.
function porch({scene,surface}:EscapeStage){
  const {woodEdge,wood,gold,iron,floor}=shopFinish(scene);
  const pen=new Stonework(scene,"porch");
  const fires:ReturnType<typeof brazier>[]=[];
  surface(0,-.17,-6.8,12,.32,9,floor);
  surface(0,3.2,-6.8,12,.28,9,wood);
  surface(-1,1.5,-8,9,3.25,.25);
  for(const s of [-1,1]){
    for(const z of [-3.6,-5.7,-7.76]){
      pen.block(woodEdge,s*1.72,1.57,z,.22,3.2,.22);
      for(const h of [.21,2.77])pen.block(gold,s*1.72,h,z,.25,.082,.25);
    }
    for(const y of [.42,.86])pen.block(wood,s*1.72,y,-4.58,.12,.124,3.64);
    pen.drum(iron,s*1.1,2.76,-4.78,.045,.78);
    fires.push(brazier(scene,pen,iron,s*1.1,2.05,-4.78));
  }
  pen.finish();
  return (t:number)=>fires.forEach(f=>f(t));
}

export function createRetirement(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens}=stage;
  const animate=cottage(stage),birds=context.sfx.marketAmbience();
  const lights=porch(stage);
  const cast=escapeCast(scene,"visitor",neighbours(context.state,6));
  const places=[[0,-3.32],[-.44,-4.1],[.47,-4.61],[-.22,-5.31],[.6,-6.08],[1.35,-6.85]];
  cast.roots.forEach((root,i)=>root.position.set(places[i][0],0,places[i][1]));
  const rod=setupFishingRodVisuals(scene,lens,()=>({...DEFAULT_CELLAR_POND,x:0,z:8.1}),-.21);
  const heading=lens.rotation.clone(),start=lens.position.clone();
  let time=0,seated=-1,castAt=-1,bitten=false,caught=-1;
  const knock=scoreEffects(context.sfx,[[0,"cottage-knock"],[2.62,"portal-lock"],
    [3.58,"hero-step"],[4.08,"hero-step"],[4.64,"hero-step"],[5.21,"hero-step"]]);
  function customers(t:number){
    // Load in the background while fishing. Commit before the first crack of daylight.
    lights(time+t);
    if(!cast.ready(t>=2.45))return;
    cast.roots.forEach((root,i)=>{
      const [x,z]=places[i],start=3.33+i*.29,step=ease(t,start,start+1.52);
      const walking=step>0&&step<1,speaking=i===0&&t>4.65&&t<7.22||i===1&&t>7.57&&t<9.21;
      root.position.set(x*(1-(i>3?.3:0)*step),0,z+(i===0?1.23:.64)*step);
      root.rotation.y=Math.atan2(-x,3)+.09*Math.sin(time+t+i);
      const actor=cast.pose(i,walking?"hero.walk":speaking?"shop.conversation":"hero.idle",
        walking?step*1.45%1:((time+t)*.46+i*.19)%1,
        {time:time+t,worldTarget:[0,1.72,1.15],speech:speaking?"speaker":"silent"});
      if(actor)actor.headPivot.rotation.x=.06*Math.sin((time+t)*(speaking?7:2)+i);
    });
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
    get merchantView(){return rod.isVisible?{seated:true,fishing:rod.grip}:undefined;},
    walk(dt){
      time+=dt;animate(time,0);birds.update();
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
