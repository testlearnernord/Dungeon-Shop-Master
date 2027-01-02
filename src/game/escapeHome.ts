import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {aura,metal,Stonework} from "./arenaDressing.ts";
import {drawCurtains} from "./escapeCurtain.ts";
import {flecks} from "./escapeFlecks.ts";
import {shopFinish} from "./shopJoinery.ts";
import {escapeTettel} from "./escapeCast.ts";
import {findArm,orientRigPalm,reachRigWrist} from "./tettelArmPose.ts";
import {pageant} from "./escapePageant.ts";
import {cottage} from "./escapeCottage.ts";
import {companion} from "./escapeCompanion.ts";
import {countryside} from "./escapeFields.ts";
import {dialogue,thresholdLines as lines} from "./escapeDialogue.ts";
import {ease,homeSpeech,type Exchange} from "./escapeJourney.ts";
import {scoreEffects,type EscapeStage,type EscapeContext,type EscapeStory} from "./escapeStage.ts";
import type {GameState} from "./gameState.ts";
import {furnitureTouchesActor} from "./furnitureRegistry.ts";
import {SECRET_DOOR} from "./secretDoorSwing.ts";

export function portraitLanding(state:GameState){
  // Stay within the reserved part of the portrait swing, clear of the
  // open panel, and tolerate old campaigns with a chest beside the door.
  for(const z of [-10.26,-10.54,-10.77,-11.08])for(const x of [-.85,-.61,-1.13]){
    if(!state.bedroomFurniture.some(p=>furnitureTouchesActor(p,{x,z,radius:.4})))return new Vector3(x,1.7,z);
  }
  return null;
}

const wrap=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v));
export function createHome(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {lens}=stage;
  const house=cottage(stage,42),fields=countryside(stage,42),love=companion(stage);
  const sparks=flecks(stage.scene,"fireflies",104,["#fff8a0","#ffe66b","#fffad7"]);
  const quiet=matchMedia("(prefers-reduced-motion: reduce)");
  const hingeSound=scoreEffects(context.sfx,[[8.04,"timber-strain"]]);
  function evening(clock:number,fade=0){
    fields.update(clock);house.update(clock);
    const t=quiet.matches?0:clock;
    for(let i=0;i<104;i++){
      const phase=t*.72+i*3.1,side=i%2?1:-1;
      const x=side*(1.48+2.17*Math.sin(i*71)**2)+.32*Math.cos(phase);
      const y=1.07+.56*Math.sin(phase*.81)+.32*Math.sin(i*14);
      const size=(1-fade)*(.003+.017*(.5+.5*Math.cos(t*2.3+i*8))**3);
      sparks.put(i,x,y,.39*i+.46*Math.sin(phase),size,1.2*size,.004);
    }
    sparks.flush();
  }
  const voices=dialogue(context.sfx,["lane","bread","slow","hand","tomorrow"],true);
  const bedroom=new FreeCamera("one-more-walk",portraitLanding(context.state)??new Vector3(-.85,1.7,-10.46),context.shop);
  bedroom.setTarget(new Vector3(SECRET_DOOR.hingeX+SECRET_DOOR.panelOffset,1.94,SECRET_DOOR.hingeZ));
  const portrait=bedroom.rotation.clone();
  const hinge=context.shop.getTransformNodeByName("galvik-portrait-secret-hinge");
  const heading=lens.rotation.clone(),start=lens.position.clone(),fov=lens.fov;
  let time=0,z=0,x=0,age=0,chapter:Exchange="lane",selected=false,text="",last=0;
  let still=false,inside=false,duck=0,steps=0,elapsed=0;
  return {
    castReady:love.ready,
    get gain(){return (1-.34*duck)*(1-ease(last,7.66,10.15));},
    get merchantView(){return !inside&&love.contactPoint?{contact:love.contactPoint}:undefined;},
    get score(){return inside?"silence":"home";},
    walk(dt){
      time+=dt;
      // Preserve the shop look controls. Limit the pair's pace to an
      // evening stroll, including on a sprint or a long rendering frame.
      const p=lens.position;
      const limit=chapter==="lane"?10:chapter==="bread"?27:39.6;
      const dx=p.x-x,dz=p.z-z;
      const pace=Math.min(1,1.18*Math.min(dt,.29)/Math.max(.0001,Math.hypot(dx,dz)));
      const oldX=x,oldZ=z;
      x=p.x=Math.max(-1.48,Math.min(.03,x+dx*pace));
      z=p.z=Math.max(-1,Math.min(limit,z+dz*pace));
      steps+=Math.hypot(x-oldX,z-oldZ);
      if(steps>=.71){steps-=.71;context.sfx.play("hero-step");}
      if(chapter==="lane"&&age>=5.9&&z>=8){chapter="bread";age=elapsed=0;}
      if(chapter==="bread"&&age>=14&&z>=24){chapter="slow";age=elapsed=0;}
      const voice=voices.update(time>.94?chapter:undefined);
      if(time>.94){
        // A stalled media element must never wall off the rest of the path.
        elapsed+=dt;
        age=voice!==undefined&&voice>elapsed-1.6?voice:elapsed;
      }
      const speech=homeSpeech(chapter,age);
      duck+=(Number(!!speech.caption)-duck)*Math.min(1,dt*4);
      const target=Math.min(40.76,Math.max(3.54,z+1.57));
      const here=love.root.position.z;
      love.pose(time,dt,here+Math.max(-1.7*dt,Math.min(1.7*dt,target-here)),speech.jaw);
      evening(time);
      const toward=Math.atan2(love.root.position.x-x,here-z);
      still=Math.cos(lens.rotation.y-toward)>.65&&Math.abs(lens.rotation.x)<.9&&chapter==="slow"&&age>=14.25&&z>=38.65&&here>40.11;
      text=still?"Take her hand   ·   E":speech.caption;
      if(selected){start.copyFrom(p);heading.copyFrom(lens.rotation);}
      return selected?0:-1;
    },
    interact(){if(!still||selected)return false;selected=true;return true;},
    caption:()=>text,
    finish(t,reduced){
      const dt=t-last;last=t;
      duck=1-ease(t,6.42,7.58);
      const take=ease(t,1.42,2.77),turn=ease(t,6.45,8.52),open=ease(t,7.95,9.35);
      const q=ease(t,0,1.36),black=ease(t,9.91,10.88);
      inside=t>=10.89;
      const elapsed=voices.update(t>=11.53?"tomorrow":"hand",1-black);
      const takeTime=elapsed??(t>=11.53?t-11.53:t);
      const speech=homeSpeech(t>=11.53?"tomorrow":"hand",takeTime);
      if(!inside){
        evening(time+t,ease(t,5.8,8.2));hingeSound(t);
        lens.position.set(start.x*(1-q)-(.14-.13*take)*q*(1-turn),1.7-.098*take+.098*turn,start.z+(39.44-start.z)*q+.61*take*(1-turn)+1.84*open);
        lens.rotation.set(heading.x*(1-q)+.067*q+.148*open+.042*take*(1-turn)+(reduced?.14:.268)*take*(1-ease(t,4.77,6.51)),
          wrap(heading.y)*(1-q)+.53*q*(1-turn),0);
        lens.fov=fov+.17*take*(1-turn);
        love.root.position.x=.58+.56*turn;
        love.pose(time+t,dt,40.76,speech.jaw,take*(1-turn),takeTime);
        house.hinge.rotation.y=-1.52*open;
      }else{
        // Borrow the shop only for the last line. The portrait may already
        // be open. Its latch, collision state and saved pose remain intact.
        const shop=context.shop,old=shop.activeCamera,angle=hinge?.rotation.y;
        const wake=ease(t,13.4,15.07);
        bedroom.fov=reduced?context.player.fov:1.27-.24*ease(t,10.97,13.4)+(context.player.fov-1.03)*wake;
        bedroom.rotation.set(portrait.x+(-.12-portrait.x)*wake,portrait.y+wrap(Math.PI-portrait.y)*wake,0);
        try{
          if(hinge)hinge.rotation.y=0;
          shop.activeCamera=bedroom;shop.render();
        }finally{
          if(hinge&&angle!==undefined)hinge.rotation.y=angle;
          shop.activeCamera=old;
        }
      }
      return {phase:inside?"portrait":turn?"door":"hand",caption:speech.caption,
        flashColor:"#100b0b",blackout:black*(1-ease(t,10.97,11.91)),rendered:inside,done:t>=15.1};
    },
    dispose(){voices.dispose();love.dispose();bedroom.dispose();},
  };
}

export function createCredits(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp}=stage;
  const celebration=pageant(stage),quiet=matchMedia("(prefers-reduced-motion: reduce)");
  const {woodEdge,wood,iron,gold}=shopFinish(scene);
  const wings=new TransformNode("backstage",scene),curtains=drawCurtains(stage);
  wings.position.z=5;
  const curtain=metal(scene,"velvet","#7c142c");
  const theatre=new Stonework(scene,"stage");
  theatre.block(wood,0,-.17,0,45,.29,66);theatre.block(woodEdge,0,6,9,38,12,.5);
  // Enclose the fly loft and the house for reversed views as the
  // cloth falls. The fly loft stays behind the moving city.
  theatre.block(woodEdge,0,5,-8,29,12,.44);
  theatre.block(woodEdge,0,11,0,29,.46,20);
  for(const s of [-1,1]){
    theatre.block(woodEdge,s*14,5,0,.4,12,30);
    for(const z of [-6,-2,2,6]){
      if(s>0)theatre.block(iron,0,10.36,z,28,.62,.48);
      theatre.block(iron,s*12.1,9.3,z,.32,4,.4).rotation.z=-s*.85;
    }
  }
  const bulbs=metal(scene,"limelight","#ffb65c");
  bulbs.emissiveColor.set(1,.68,.26);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=side*(1.54+i*.61);
      theatre.drum(iron,x,.128,3.89,.38,.26,.28);
      theatre.drum(bulbs,x,.303,3.89,.24,.14,.12);
      aura(scene,x,.39,3.89,"#ff9635",1.24,.68).parent=wings;
    }
    for(let i=0;i<3;i++){
      const x=side*(2.44+.18*i);
      theatre.drum(gold,x,5.44,6.48,.038,9.68);
      theatre.drum(iron,x,1.28+.32*i,6.48,.15,.78);
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<16;i++){
      theatre.drum(curtain,s*(4+i*.45),5.41,6+.36*Math.cos(i*3),1.19,11,.67);
      theatre.ring(gold,s*(4+i*.45),3.29,6+.36*Math.cos(i*3),1.1,.08).rotation.x=0;
    }
    theatre.block(wood,s*2.9,3.8,7.53,.39,8,.31);
    theatre.block(wood,0,4.23,7.43,8.18,.34,.34).rotation.z=s*.74;
  }
  // A stamped brass seal on the back wall echoes the door that started it.
  theatre.ring(gold,0,3.54,8.52,2.1,.059);
  theatre.ring(gold,0,3.54,8.52,1.8,.024);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    theatre.block(gold,.53*Math.sin(a),3.54+.53*Math.cos(a),8.52,.045,.58,.04).rotation.z=-a;
  }
  theatre.block(bulbs,0,3.54,8.52,.3,.3,.05).rotation.z=.785;
  // A floor-mounted winch. Both the scenery and the wrist follow the
  // same drum, even when a frame is missed during the reveal.
  const x=.45,y=1.12;
  for(const s of [-1,1]){
    theatre.block(wood,x+s*.16,.53,5.14,.086,1.14,.22);
    theatre.block(iron,x+s*.16,.118,5.14,.29,.23,.55);
    theatre.drum(gold,x+s*.15,y,5.14,.377,.08).rotation.z=Math.PI/2;
  }
  theatre.drum(iron,x,y,5.07,.129,.56).rotation.x=Math.PI/2;
  theatre.drum(woodEdge,x,5.31,5.13,.061,8.52);
  theatre.finish(wings);
  const crank=new TransformNode("crank",scene);crank.parent=wings;
  const hub=new Stonework(scene,"winch");
  hub.ring(iron,0,0,0,1.27,.1);
  for(let i=0;i<4;i++)hub.block(gold,0,0,0,1.27,.051,.041).rotation.z=i*.785;
  hub.drum(wood,0,.54,.146,.11,.44).rotation.x=Math.PI/2;
  hub.finish(crank);crank.position.set(x,y,4.84);crank.scaling.setAll(.415);
  const {worker,castReady}=escapeTettel(scene,"director");
  worker.root.parent=wings;
  worker.root.position.set(-.03,0,5.27);worker.root.rotation.y=Math.PI-.38;
  const spot=lamp(-.18,2.75,2.6,"#ffdf95",3,6);spot.parent=wings;
  let arm:ReturnType<typeof findArm>,origin:TransformNode|undefined;
  const handle=new Vector3(0,.54,.23),pole=new Vector3(1,-.7,.1);
  const headings=[
    "Directed by   ·   Tettel","Written by   ·   Tettel","Original Score   ·   Tettel",
    "Emotional Damage   ·   Tettel","Special thanks to Galvik\nfor his continued employment.",
  ];
  const text=headings.join("\n\n");
  let time=0,age=-1,opening=-1,clap=-1;
  const start=lens.position.clone(),look=lens.rotation.clone();
  const sounds=scoreEffects(context.sfx,[[.18,"timber-strain"],[.79,"portal-lock"],[1.31,"timber-strain"],
    [3.44,"cottage-knock"],[3.95,"timber-strain"],[5.72,"timber-strain"],[7.04,"portal-lock"]]);
  function perform(t:number,reduced:boolean){
    const lift=ease(t,3.98,7.04);
    celebration.pose(age,t,lift,reduced);
    const burst=Math.floor(age/.45);
    if(age>=0&&t<2.8&&burst>clap){
      clap=burst;context.sfx.play("ovation");
    }
    spot.intensity=.54+2.42*lift;
    crank.rotation.z=-Math.PI*4.5*lift;
    worker.root.rotation.y=Math.PI-.38*(1-ease(t,7.05,7.92));
    worker.animate("idle",time+Math.max(0,t));
    if(t>=3.88&&t<7.74){
      if(!arm){
        const nodes=worker.root.getChildTransformNodes();
        arm=findArm(nodes,"Left");origin=nodes.find(n=>n.name==="Armature");
      }
      if(arm&&origin){
        // Aim the palm at the pin. Putting the wrist on the pin instead
        // loses the outer arc and drives the fingers through the wheel.
        const pin=Vector3.TransformCoordinates(handle,crank.computeWorldMatrix(true));
        const forward=pin.subtract(arm.upper.computeWorldMatrix(true).getTranslation()).normalize();
        const grip=1-ease(t,7.04,7.74);
        reachRigWrist(arm,pin.subtract(forward.scale(.154)),pole,grip);
        orientRigPalm(origin,arm,Vector3.Down(),grip,forward);
      }
    }
  }
  return {
    castReady,
    get score(){return age<0?undefined:age>=15.62?"silence":"credits";},
    walk(dt){
      time+=dt;
      const p=lens.position;
      if(opening<0&&p.z>=.45){opening=time;context.sfx.play("timber-strain");}
      const open=opening<0?0:ease(time-opening,0,1.47);
      celebration.gate.pose(open);
      p.z=Math.max(-2,Math.min(open<.97?1.95:4.29,p.z));
      p.x=Math.max(-1.26,Math.min(1.26,p.x));
      if(age<0&&p.z>=3.86)age=0;
      if(age>=0)age+=dt;
      perform(-1,quiet.matches);
      start.copyFrom(p);look.copyFrom(lens.rotation);
      return age>=15.5?0:-1;
    },
    get roll(){
      if(age<4.2||age>=15.5)return;
      return {text,progress:Math.min(1,(age-4.2)/9.6)};
    },
    caption:()=>age<0?"":age<2.56?"CONGRATULATIONS!\nYou have broken the curse.":
      age<4.2?lines["credits.free"]:headings[age<6.12?0:age<8.04?1:age<9.96?2:age<11.88?3:4],
    finish(t,reduced){
      age=15.5+t;
      const cover=curtains(t,reduced);
      const reframe=ease(t,.74,1.11),approach=ease(t,3.86,7.36);
      // Any heading can end the roll. Hide the return to the balcony
      // between the meeting of the curtains and the first gap in them.
      lens.position.set(start.x*(1-reframe),1.7-.16*approach,start.z+(4.47-start.z)*reframe+1.53*approach);
      lens.rotation.set(look.x*(1-reframe)+.092*reframe,wrap(look.y)*(1-reframe),0);
      perform(t,reduced);sounds(t);
      return {phase:t<3.44?"curtain":"encore",caption:t<7.11?"":t<8.37?lines["credits.director"]:lines["credits.after"],
        flashColor:"#090509",blackout:Math.max(cover,ease(t,11.38,12.16)),done:t>=12.22};
    },
    dispose:()=>worker.dispose(),
  };
}
