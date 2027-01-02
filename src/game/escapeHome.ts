import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {aura,metal,Stonework} from "./arenaDressing.ts";
import {drawCurtains} from "./escapeCurtain.ts";
import {flecks} from "./escapeFlecks.ts";
import {shopFinish} from "./shopJoinery.ts";
import {createTettelVisual} from "./tettelVisual.ts";
import {cottage} from "./escapeCottage.ts";
import {companion} from "./escapeCompanion.ts";
import {countryside} from "./escapeFields.ts";
import {dialogue} from "./escapeDialogue.ts";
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
      still=chapter==="slow"&&age>=14.25&&z>=38.65&&here>40.11;
      text=still?"Take her hand   ·   E":speech.caption;
      if(selected){start.copyFrom(p);heading.copyFrom(lens.rotation);}
      return selected?0:-1;
    },
    interact(){if(!still)return false;selected=true;return true;},
    caption:()=>text,
    finish(t,reduced){
      const dt=t-last;last=t;
      duck=1-ease(t,6.42,7.58);
      const take=ease(t,1.42,2.77),turn=ease(t,6.45,8.52),open=ease(t,7.95,9.35);
      const q=ease(t,0,1.36),black=ease(t,9.91,10.88);
      inside=t>=10.89;
      const elapsed=voices.update(t>=11.53?"tomorrow":"hand",1-black);
      const speech=homeSpeech(t>=11.53?"tomorrow":"hand",elapsed??(t>=11.53?t-11.53:t));
      if(!inside){
        evening(time+t,ease(t,5.8,8.2));hingeSound(t);
        lens.position.set(start.x*(1-q)-(.14-.13*take)*q*(1-turn),1.7-.098*take+.098*turn,start.z+(39.44-start.z)*q+.61*take*(1-turn)+1.84*open);
        lens.rotation.set(heading.x*(1-q)+.067*q+.148*open+.042*take*(1-turn)+(reduced?.13:.289)*take*(1-ease(t,2.84,4.53)),
          wrap(heading.y)*(1-q)+.53*q*(1-turn),0);
        lens.fov=fov+.17*take*(1-turn);
        love.root.position.x=.58+.56*turn;
        love.pose(time+t,dt,40.76,speech.jaw,take*(1-turn));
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
  const fields=countryside(stage,36,true);
  const {woodEdge,wood,iron,gold}=shopFinish(scene);
  const wings=new TransformNode("backstage",scene),curtains=drawCurtains(stage);
  wings.setEnabled(false);
  const curtain=metal(scene,"velvet","#7c142c");
  const theatre=new Stonework(scene,"stage");
  theatre.block(wood,0,-.17,0,45,.29,66);theatre.block(woodEdge,0,6,9,38,12,.5);
  // Enclose the fly loft and the house for reversed views as the
  // cloth falls. This whole set moves to wherever the credits ended.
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
  // A floor-mounted winch with the backdrop rope running up to the flies.
  for(const s of [-1,1]){
    theatre.block(wood,.83+s*.26,.48,5.21,.14,.96,.29);
    theatre.block(iron,.83+s*.26,.118,5.21,.34,.23,.55);
    theatre.drum(gold,.83+s*.15,.78,5.18,.377,.08).rotation.z=Math.PI/2;
  }
  theatre.drum(iron,.83,.78,5.07,.129,.56).rotation.x=Math.PI/2;
  theatre.drum(woodEdge,.83,4.36,5.13,.061,7.25);
  theatre.finish(wings);
  const crank=new TransformNode("crank",scene);crank.parent=wings;
  const hub=new Stonework(scene,"winch");
  hub.ring(iron,0,0,0,1.27,.1);
  for(let i=0;i<4;i++)hub.block(gold,0,0,0,1.27,.051,.041).rotation.z=i*.785;
  hub.drum(wood,0,.54,.146,.11,.44).rotation.x=Math.PI/2;
  hub.finish(crank);crank.position.set(.83,.78,4.84);crank.scaling.setAll(.74);
  const worker=createTettelVisual(scene,"director");worker.root.parent=wings;
  worker.root.position.set(-.04,0,5.36);worker.root.rotation.y=Math.PI-.73;
  let ready=false;
  void worker.ready.then(ok=>{ready=true;if(!scene.isDisposed)worker.root.setEnabled(ok);});
  const spot=lamp(-.18,2.75,2.6,"#ffdf95",3,6);spot.parent=wings;
  const scraps=flecks(scene,"paper-applause",95,["#ffe59f","#cf5261","#ecac4e"]);
  scraps.mesh.parent=wings;
  const headings=[
    "DUNGEON SHOP MASTER\nYou have broken the curse.",
    "Directed by   ·   Tettel","Written by   ·   Tettel","Original Score   ·   Tettel",
    "Emotional Damage   ·   Tettel","Special thanks to Galvik\nfor his continued employment.",
  ];
  const text=headings.join("\n\n");
  let time=0,age=-1;
  const start=lens.position.clone(),look=lens.rotation.clone();
  const sounds=scoreEffects(context.sfx,[[.18,"timber-strain"],[.79,"portal-lock"],[1.31,"timber-strain"],[3.45,"cottage-knock"]]);
  return {
    castReady:()=>ready,
    get score(){return age<0?undefined:age>=15.62?"silence":"credits";},
    walk(dt){
      time+=dt;fields.update(time);
      const p=lens.position;
      p.x=Math.max(-1.6,Math.min(1.6,p.x));p.z=Math.max(-1,Math.min(27,p.z));
      if(age<0&&p.z>=1.55)age=0;
      if(age>=0)age+=dt;
      start.copyFrom(p);look.copyFrom(lens.rotation);
      return age>=15.5?0:-1;
    },
    get roll(){
      if(age<0||age>=15.5)return;
      // The final thanks hang in the air as the orchestra winds down.
      return {text,progress:Math.min(1,Math.max(0,(age-1.6)/11.54))};
    },
    caption:()=>age<0?"":headings[age<3.6?0:age<5.55?1:age<7.36?2:age<9.18?3:age<11.45?4:5],
    finish(t,reduced){
      age=15.5+t;
      const backstage=t>=.92;
      const cover=curtains(t,reduced);
      const drop=ease(t,1.11,2.52),approach=ease(t,1.54,4.4);
      fields.root.setEnabled(!backstage);wings.setEnabled(backstage);
      if(!backstage)fields.update(time+t);
      scene.getLightByName("last-light")?.setEnabled(!backstage);
      spot.intensity=.88+2.08*drop;
      scraps.mesh.setEnabled(!reduced);
      if(!reduced){
        for(let i=0;i<95;i++){
          const age=Math.max(0,t-.82-(i*.618%1)*1.55);
          const y=Math.max(.012,5.63-age*(1.42+.69*Math.cos(i)**2));
          const size=age>0?.041:0;
          scraps.put(i,3.8*Math.sin(i*176)+.29*Math.sin(3*age+i),y,3.46+(i*17%29)*.125,
            size*.56,y>.02?size*Math.sin(age*7+i):0,size*.62,size*Math.cos(age*3+i));
        }
        scraps.flush();
      }
      wings.position.z=start.z;
      // Preserve the player's heading until the curtains meet. Reframe
      // while covered, including a player looking back down the road.
      const reframe=ease(t,.74,1.11);
      lens.position.set(start.x*(1-reframe),1.7-.26*approach,start.z+1.97*approach);
      lens.rotation.set(look.x*(1-reframe)+.11*approach,wrap(look.y)*(1-reframe),0);
      crank.rotation.z=-5.2*drop;
      worker.animate(t<2.66?"stock":"idle",t);
      worker.root.rotation.y=Math.PI-.73*(1-ease(t,2.53,3.5));
      sounds(t);
      return {phase:"curtain",caption:t>3.1?"Tettel.":"",flashColor:"#160913",
        blackout:Math.max(cover,ease(t,5.66,6.3)),done:t>=6.32};
    },
    dispose:()=>worker.dispose(),
  };
}
