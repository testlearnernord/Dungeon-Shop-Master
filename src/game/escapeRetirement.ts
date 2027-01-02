import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {brazier,contact,metal,painted,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {DEFAULT_CELLAR_POND} from "./cellarRoom.ts";
import {createRipplingWater} from "./cellarPondVisuals.ts";
import {buildHighlands} from "./highlands.ts";
import {setupFishingRodVisuals} from "./fishingRodVisuals.ts";
import {escapeCast,neighbours} from "./escapeCast.ts";
import {ease} from "./escapeJourney.ts";
import {scoreEffects,type EscapeStage,type EscapeStory,type EscapeContext} from "./escapeStage.ts";

const seatZ=2.42;
function armchair(scene:EscapeStage["scene"]){
  const frame=new Stonework(scene,"wing-chair"),{wood,woodEdge,bronze,gold}=shopFinish(scene);
  const hide=metal(scene,"oxblood","#733428",.14),welt=metal(scene,"piping","#57261d",.12);
  // Fine grain and worn folds catch the hearth light without adding
  // separate meshes or using the campaign's random stream.
  hide.diffuseTexture=painted(scene,"worn-hide",256,c=>{
    const grain=c.createImageData(256,256);
    let seed=315;
    for(let i=0;i<grain.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const shade=191+(seed>>>26);
      grain.data[i]=grain.data[i+1]=grain.data[i+2]=shade;
      grain.data[i+3]=255;
    }
    c.putImageData(grain,0,0);
    c.strokeStyle="#2e161025";
    for(let i=0;i<110;i++){
      const x=i*73%256,y=i*31%256;
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+2,y-2,x+4+i%9,y+3*Math.sin(i));c.stroke();
    }
  });
  const wool=metal(scene,"wool","#ffffff",.025);
  wool.diffuseTexture=painted(scene,"tartan",256,c=>{
    c.fillStyle="#235250";c.fillRect(0,0,256,256);
    for(let i=0;i<2;i++){
      c.fillStyle="#0e262b91";c.fillRect(0,52,256,64);c.fillRect(0,186,256,28);
      c.fillStyle="#fdbd65";for(const y of [26,35,142,201])c.fillRect(0,y,256,3);
      c.fillStyle="#fff6d61a";for(let j=0;j<256;j+=4)c.fillRect(0,j,256,1);
      c.translate(256,0);c.rotate(Math.PI/2);
    }
  });
  const pad=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
    return frame.add(MeshBuilder.CreateSphere("bolster",{diameterX:w,diameterY:h,diameterZ:d,segments:12},scene),
      hide,x,y,seatZ+z);
  };
  frame.block(woodEdge,0,.32,seatZ,1.12,.21,1.04);
  frame.block(welt,0,.47,seatZ,.98,.15,1);
  pad(0,.52,0,1.16,.22,1.2);
  frame.block(wood,0,1.04,seatZ-.535,1.03,1.33,.185).rotation.x=-.11;
  for(let j=0;j<4;j++)for(let i=-1;i<=1;i++){
    const y=.77+j*.26,z=-.328-j*.029;
    pad(i*.31,y,z,.49,.42,.31);
    frame.drum(bronze,i*.31,y,seatZ+z+.154,.046,.021).rotation.x=Math.PI/2;
  }
  pad(0,1.66,-.41,1.19,.31,.368);
  for(const s of [-1,1]){
    for(const z of [-.41,.4]){
      frame.drum(wood,s*.49,.18,seatZ+z,.092,.36,.15);
      frame.drum(bronze,s*.49,.083,seatZ+z,.114,.049);
    }
    frame.block(woodEdge,s*.54,1.06,seatZ-.543,.126,1.46,.21).rotation.x=-.11;
    frame.drum(gold,s*.54,1.81,seatZ-.625,.105,.15,.046);
    frame.block(welt,s*.532,.624,seatZ,.166,.49,.984);
    pad(s*.53,.86,.02,.307,.26,1.24);
    pad(s*.488,1.32,-.29,.244,.827,.51);
    for(let j=0;j<9;j++)frame.drum(gold,s*.542,.429+.156*j,seatZ-.575-.017*j,.035,.03).rotation.x=Math.PI/2;
  }
  // Fold a tartan throw across the wooden back and over the left wing.
  frame.block(wool,-.195,1.26,seatZ-.679,.44,1.08,.054).rotation.x=-.11;
  frame.block(wool,-.195,1.831,seatZ-.464,.44,.057,.603);
  frame.block(wool,-.195,1.642,seatZ-.182,.44,.376,.047);
  for(let i=0;i<14;i++)frame.drum(wool,-.401+i*.032,.664,seatZ-.625,.017,.15+.046*Math.sin(i),.024);
  frame.finish();
  contact(scene,0,.009,seatZ,2.28,1.79,.84);
}

function cottage({scene,lamp,surface}:EscapeStage){
  const {woodEdge,wood,iron,gold,stone,bronze}=shopFinish(scene);
  const house=new Stonework(scene,"lake-house");
  const plaster=metal(scene,"lemon-plaster","#f6d79a");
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
    house.block(stone,-2.53+s*.74,.9,1.95,.32,1.7,.76);
  }
  house.block(wood,0,2.94,-2.61,2.2,1.18,.32);
  armchair(scene);
  house.block(stone,-2.53,1.76,1.95,1.98,.33,1.12);
  house.block(stone,-2.53,2.65,1.95,1.38,1.74,.94);
  house.block(iron,-2.53,.85,1.66,1.54,1.58,.22);
  const flame=brazier(scene,house,iron,-2.54,.56,2.21);
  const fire=lamp(-2.51,1.14,2.69,"#ff932f",2.5,5);
  house.drum(wood,1.96,.41,3.66,.35,.82,.22);
  house.drum(woodEdge,1.96,.86,3.66,.87,.09);
  house.drum(wine,2.09,1.08,3.63,.151,.36,.13);
  house.drum(wine,2.09,1.31,3.63,.085,.19,.052);
  house.drum(gold,2.09,1.37,3.63,.065,.028);
  house.drum(bronze,1.8,.95,3.53,.14,.18,.044);
  house.drum(gold,1.8,1.09,3.53,.061,.16,.169);
  house.finish();
  const hinge=new TransformNode("oak-hinge",scene),door=new Stonework(scene,"oak-door");
  hinge.position.set(-.88,0,-2.54);
  for(let i=0;i<7;i++)door.block(wood,.126+.25*i,1.22,0,.244,2.44,.14);
  for(const h of [.31,1.94])door.block(iron,.87,h,.09,1.73,.131,.056);
  door.ring(gold,1.48,1.11,.144,.21,.046);
  door.finish(hinge);
  const valley=buildHighlands(scene,24,"lakeside");
  const shore=new Stonework(scene,"reed-bed");
  const rush=metal(scene,"rush","#597c38"),reed=metal(scene,"reed","#926c38");
  for(const s of [-1,1]){
    for(let i=0;i<74;i++){
      const x=s*(2.15+.038*i+.39*Math.sin(i*17)),z=6.89+1.68*Math.cos(i*13)+i*.055;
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
  const lake=MeshBuilder.CreateGround("lake",{width:46,height:40},scene);
  lake.position.set(0,-.21,12);
  const ripples=createRipplingWater(scene,46,40,{bank:valley.mesh,y:lake.position.y});lake.material=ripples;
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
  // The seat opens towards +Z. Approach its front around the nearer
  // armrest, even if E was pressed from the back of the chair.
  const sideX=.99,frontZ=seatZ+1.01,backZ=seatZ-.99;
  let side=1,along=0,across=0,lower=0,bend=0;
  const nearSeat=()=>Math.hypot(lens.position.x,lens.position.z-seatZ)<=1.79;
  function approach(){
    const p=lens.position;
    p.x=Math.max(-1.36,Math.min(1.27,p.x));p.z=Math.max(-1.73,Math.min(4.12,p.z));
    if(p.z>backZ&&p.z<frontZ&&Math.abs(p.x)<sideX){
      if(start.z<=backZ)p.z=backZ;
      else if(start.z>=frontZ)p.z=frontZ;
      else p.x=Math.sign(start.x)*sideX;
    }
    start.copyFrom(p);
  }
  function sit(t:number){
    const lane=start.z<frontZ?side*sideX:start.x;
    const turn=ease(t,0,lower),down=ease(t,across,lower);
    const x=start.x+(lane-start.x)*(along?ease(t,0,along):1);
    const z=start.z+(frontZ-start.z)*ease(t,along,across);
    bend=down;
    lens.position.set(x*(1-ease(t,across,lower-.44)),1.7-.35*down,z+(seatZ-frontZ)*ease(t,lower-.59,lower));
    lens.rotation.set(heading.x*(1-turn)+.17*turn,
      Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-turn),0);
    context.player.rotation.copyFrom(lens.rotation);
  }
  const knock=scoreEffects(context.sfx,[[0,"cottage-knock"],[3.84,"portal-lock"],
    [4.82,"hero-step"],[5.32,"hero-step"],[5.88,"hero-step"],[6.45,"hero-step"]]);
  function customers(t:number){
    // Load in the background while fishing. Commit before the first crack of daylight.
    lights(time+t);
    if(!cast.ready(t>=2.45))return;
    cast.roots.forEach((root,i)=>{
      const [x,z]=places[i],start=4.57+i*.29,step=ease(t,start,start+1.52);
      const walking=step>0&&step<1,speaking=i===0&&t>5.89&&t<8.48||i===1&&t>10.9&&t<14.77;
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
      if(!nearSeat())return false;
      seated=time;start.copyFrom(lens.position);heading.copyFrom(lens.rotation);
      side=start.x>0?1:-1;
      along=start.z<frontZ?Math.abs(side*sideX-start.x)*.46:0;
      across=along+Math.max(.09,Math.abs(frontZ-start.z)*.46);
      lower=across+.99;return true;
    }
    if(!rod.isVisible||caught>=0)return false;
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
    get merchantView(){return seated<0?undefined:{seated:bend,fishing:rod.isVisible?rod.grip:undefined};},
    walk(dt){
      time+=dt;animate(time,0);birds.update();
      const p=lens.position;
      if(seated<0)approach();
      else{
        const t=time-seated;
        if(t<lower||!rod.isVisible){
          sit(Math.min(lower,t));
          if(t<lower)return -1;
          rod.setActive(true);
        }
        p.set(0,1.35,seatZ);
        // Keep the rod over the lake when looking to either side.
        lens.rotation.y=Math.max(-.84,Math.min(.84,lens.rotation.y));
        lens.rotation.x=Math.max(-.43,Math.min(1.16,lens.rotation.x));
        context.player.rotation.copyFrom(lens.rotation);
        if(castAt>=0&&caught<0){
          if(!bitten&&time-castAt>=2.15){
            bitten=true;rod.hook({x:.8,y:-.18});context.sfx.play("fishing-bite");
          }
          if(!bitten)rod.trackFish(.48+.19*Math.sin(time*2.46));
          if(time-castAt>=5.2){
            castAt=-1;bitten=false;rod.resolve(false);context.sfx.play("fishing-miss");
          }
        }
        if((caught>=0&&time-caught>4.32&&t>lower+8)||(caught<0&&t>lower+27)){
          heading.copyFrom(lens.rotation);
          // The cellar rod restores the pre-cast view when stowed. Here
          // the knock must start from the last direction the player saw.
          rod.setActive(false);
          lens.rotation.copyFrom(heading);
          return 0;
        }
      }
      return -1;
    },
    interact:sitOrFish,
    caption(){
      if(seated<0)return nearSeat()?"Sit down   ·   E":"A chair by the lake. For me?";
      const t=time-seated-lower;
      if(bitten&&caught<0)return "Reel in   ·   E";
      if(t<3.9)return "I used to laugh at the old men who’d sit here all day and never catch a thing."+
        (t>=0&&castAt<0?"   ·   E   Cast":"");
      if(t<7.5)return "Clever bastards."+(castAt<0?"   ·   E   Cast":"");
      if(caught>=0)return "Supper. And I didn’t have to sell a thing.";
      if(castAt<0)return "Cast   ·   E";
      return "There’s one under the float.";
    },
    finish(t,reduced){
      const turn=ease(t,1.82,reduced?4.44:3.88);
      knock(t);animate(time+t,ease(t,3.8,5.21));customers(t);
      bend=1-ease(t,1.26,2.1);
      lens.rotation.set(heading.x*(1-turn)+.022*turn,heading.y+
        Math.atan2(Math.sin(Math.PI-heading.y),Math.cos(Math.PI-heading.y))*turn,0);
      // Stand into the footwell, step around the left wing and only then
      // return to the centre aisle. Never pull the camera through the back.
      const round=ease(t,2.01,2.83)-ease(t,4.35,5.61);
      lens.position.set(-1.12*round,1.7-.35*bend,
        seatZ+(frontZ-seatZ)*ease(t,1.2,2.02)-2.46*ease(t,2.83,4.34));
      return {phase:t<4.6?"knock":"customers",caption:t<3.84?"If I keep very still, I’m dead.":
        t<5.89?"":t<8.48?"“Twenty-one loaves of waybread, please.”":
        t<10.9?"I’m retired. Didn’t Tettel tell you?":
        t<14.77?"“He did. Said it’d be cruel to make you walk all the way back.”":
        "How very fucking thoughtful of him.",
        blackout:ease(t,17.1,17.86),done:t>=17.9};
    },
    dispose(){birds.stop();},
  };
}
