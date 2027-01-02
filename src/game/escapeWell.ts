import {shaftFall} from "./escapeFlecks.ts";
import {aura,Stonework} from "./arenaDressing.ts";
import {applyCaveWorldUV} from "./dungeonSurfaces.ts";
import {shopFinish} from "./shopJoinery.ts";
import {buildCaveTrollArenaArt} from "./caveTrollArenaArt.ts";
import {createTripoCaveTrollVisual} from "./tripoCaveTrollVisual.ts";
import {CAVE_LAVA_RADIUS} from "./groupCombat.ts";
import {cartBeat,ease} from "./escapeJourney.ts";
import type {EscapeStage,EscapeStory,EscapeContext} from "./escapeStage.ts";
import {winterCart} from "./escapeCart.ts";
import {gildedSign} from "./escapeUnderworld.ts";

const HEIGHT=36,CENTRE=4.8,JUMP=.49,DOWN=JUMP+Math.sqrt(2*(HEIGHT+1.18)/9.81);
function wishingWell({scene,lamp,surface}:EscapeStage){
  const {stone,floor,wood,woodEdge,bronze,gold}=shopFinish(scene);
  const well=new Stonework(scene,"wishing-well");
  for(let i=0;i<24;i++){
    const a=2*Math.PI*i/24;
    const block=(r:number,y:number,h:number,w:number,m:typeof stone)=>{
      const segment=well.block(m,r*Math.sin(a),y,CENTRE+r*Math.cos(a),r*.273,h,w);
      segment.rotation.y=a;
      if(m===stone)applyCaveWorldUV(segment);
    };
    block(2,HEIGHT-12.5,26.86,.52,stone);
    // Tie the shaft into the cavern roof instead of ending in midair.
    const rib=well.block(stone,12*Math.sin(a),12.63+.41*Math.sin(7*a),CENTRE+12*Math.cos(a),6.22,2.38,20.54);
    rib.rotation.y=a;
    applyCaveWorldUV(rib);
    block(2,HEIGHT+.95,.25,.72,woodEdge);
    block(2,HEIGHT+.79,.078,.69,bronze);
    block(2,HEIGHT+.36,.048,.61,bronze);
    for(let j=0;j<6;j++)block(1.74,HEIGHT-4*j-2,.16,.13,bronze);
    if(i%3===0)block(2,HEIGHT+1.103,.04,.13,gold);
  }
  surface(0,HEIGHT-.21,-.37,11,.42,6.65,floor);
  surface(0,HEIGHT-.21,8.52,11,.42,3.98,floor);
  for(const s of [-1,1]){
    surface(s*3.64,HEIGHT-.21,CENTRE,3.66,.42,4.2,floor);
    surface(s*5.47,HEIGHT+2.5,3.26,.4,6,14.4);
    well.block(woodEdge,s*2,HEIGHT+2.31,CENTRE,.32,4.6,.33);
    well.block(wood,s*.99,HEIGHT+4.72,CENTRE,2.88,.18,2.61).rotation.z=-s*.48;
    lamp(s*2.35,HEIGHT+2.32,CENTRE-1.6,"#82dedd",2.4,6);
    aura(scene,s*2,HEIGHT+1.53,CENTRE-.3,"#45dcf6",1.94,.71);
  }
  surface(0,HEIGHT+2.5,-3.6,11,6,.45);
  surface(0,HEIGHT+2.5,10.36,11,6,.45);
  surface(0,HEIGHT+5.73,3.3,11,.35,14.5);
  well.drum(woodEdge,0,HEIGHT+3.46,CENTRE,.22,4.39).rotation.z=1.57;
  for(let i=0;i<13;i++)well.drum(bronze,.61+.045*i,HEIGHT+3.46,CENTRE,.32,.038).rotation.z=1.57;
  well.ring(bronze,1.02,HEIGHT+1.98,CENTRE,.51,.034);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    const stave=well.block(woodEdge,1.02+.282*Math.sin(a),HEIGHT+1.75,CENTRE+.282*Math.cos(a),.024,.49,.032);
    stave.rotation.y=a;stave.rotation.x=.12;
  }
  well.drum(bronze,1.02,HEIGHT+1.53,CENTRE,.55,.045);
  well.drum(bronze,1.02,HEIGHT+2.71,CENTRE,.041,1.52);
  well.drum(wood,1.02,HEIGHT+1.75,CENTRE,.51,.51,.64,10);
  well.drum(bronze,1.02,HEIGHT+1.95,CENTRE,.66,.054);
  well.finish();
  gildedSign(scene,0,HEIGHT+2.99,CENTRE-.4,2.39,"MAKE A WISH","One copper · No refunds");
  return lamp(0,HEIGHT,CENTRE,"#88e1ff",1.91,5);
}

/** A nightmare projected onto the actual foundry set. The pursuer has no
 * combatant ID, hit points or access to the dungeon's combat motor. */
export function createWell(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp}=stage;
  const {sfx}=context;
  const animateArena=buildCaveTrollArenaArt(scene);
  const mauler=createTripoCaveTrollVisual(scene);
  const troll=mauler.root;
  troll.position.set(0,0,14.36);troll.rotation.y=Math.PI;
  const travelLight=wishingWell(stage);
  const spray=shaftFall(scene,HEIGHT,12,CENTRE,true);
  lamp(-4,6,8,"#ff8745",2.31,17);lamp(5,7,10,"#ffc39e",1.82,18);
  const cart=winterCart(stage),ride=sfx.cartRide();
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  sfx.prepareCombatSamples();
  const eye=lens.position.y,heading=lens.rotation.clone(),launch=lens.position.clone();
  lens.position.y=HEIGHT+eye;
  let loaded=false,time=0,flight=-1,chase=-1,distance=0,windup=-1;
  let wind:ReturnType<typeof sfx.shaftWind>,hit=false;
  void mauler.ready.then(()=>{loaded=true;});
  function jump(){
    if(flight>=0||lens.position.z<1.17)return false;
    flight=0;launch.copyFrom(lens.position);
    sfx.play("rock-crumble");wind=sfx.shaftWind();
    return true;
  }
  function boss(dt:number,moved:number,swing=-1){
    const striking=swing>=.85;
    mauler.animate({phase:swing<0?"chase":striking?"strike":"windup",phaseAge:Math.max(0,striking?swing-.85:swing),
      slam:false,attackType:"smash",time,delta:dt,moved,hp:1,maxHp:1,
      ...(chase<2.1?{introTime:chase<0?0:8.51+chase*1.63}:{})});
  }
  function pursue(dt:number){
    const p=lens.position;
    chase+=dt;
    p.y=eye;
    const edge=Math.max(1,Math.hypot(p.x,p.z)/(CAVE_LAVA_RADIUS-.67));
    p.x/=edge;p.z/=edge;
    const dx=p.x-troll.position.x,dz=p.z-troll.position.z,gap=Math.hypot(dx,dz);
    troll.rotation.y=Math.atan2(dx,dz);
    // Sprinting buys time. The longer the chase, the faster he closes the gap.
    const speed=chase<2.1?0:3.24+.38*chase+Math.max(0,chase-11)*2.1;
    // Keep the lens clear of the fists even if Galvik runs at the troll.
    const reach=3.74;
    const step=Math.min(Math.max(0,gap-reach),dt*speed);
    if(gap<reach){
      p.x=troll.position.x+reach*Math.sin(troll.rotation.y);
      p.z=troll.position.z+reach*Math.cos(troll.rotation.y);
      const overflow=1-(CAVE_LAVA_RADIUS-.67)/Math.hypot(p.x,p.z);
      if(overflow>0){
        troll.position.x-=p.x*overflow;troll.position.z-=p.z*overflow;
        p.x*=1-overflow;p.z*=1-overflow;
      }
    }
    if(gap>0){
      troll.position.x+=dx/gap*step;troll.position.z+=dz/gap*step;
    }
    const before=Math.floor(distance/1.49);
    distance+=step;
    if(Math.floor(distance/1.49)>before)sfx.play("troll-step");
    if(windup<0&&chase>2.1&&gap-step<3.96){
      windup=0;sfx.play("troll-grunt");
    }
    if(windup>=0){
      windup+=dt;
      // Break contact before he commits to the blow and the chase resumes.
      if(gap-step>4.65)windup=-1;
      else if(windup>=.43){
        heading.copyFrom(lens.rotation);sfx.play("troll-swing");return 0;
      }
    }
    boss(dt,step,windup);return -1;
  }
  let previous=0;
  return {
    get merchantView(){return cart.seated()?{seated:true}:undefined;},
    castReady:()=>loaded&&cart.ready(),
    interact:jump,
    walk(dt){
      time+=dt;animateArena(time);
      const p=lens.position;
      if(chase>=0)return pursue(dt);
      boss(dt,0);
      if(flight<0){
        p.x=Math.max(-1.11,Math.min(1.11,p.x));p.z=Math.max(-2.66,Math.min(2.24,p.z));
        if(p.z>=2.24)jump();
        return -1;
      }
      flight+=dt;
      const takeoff=ease(flight,0,JUMP+.22),fall=4.905*Math.max(0,flight-JUMP)**2;
      p.set(launch.x*(1-takeoff),eye+HEIGHT+1.18*ease(flight,0,JUMP)-fall,
        launch.z+(CENTRE-launch.z)*takeoff);
      spray(flight,fall,reduced.matches);
      const look=ease(flight,0,.81)*(1-ease(flight,DOWN-.9,DOWN));
      // Looking down to jump must not pitch the camera through vertical.
      const aim=context.player.rotation.x;
      lens.rotation.x=aim+(Math.max(aim,reduced.matches?.27:1.28)-aim)*look;
      travelLight.position.y=p.y;wind?.follow(Math.min(1,fall/(HEIGHT+1.18)));
      if(flight>=DOWN){
        wind?.stop();wind=undefined;travelLight.setEnabled(false);
        sfx.play("rock-crumble");sfx.play("troll-roar");
        p.y=eye;chase=0;
      }
      return -1;
    },
    caption(){
      if(flight<0)return lens.position.z>1.17?"Jump   ·   E":"I wish to get to the bottom of this.";
      if(chase<0)return "";
      return chase<2.52?"Floor Ten. Should’ve been more specific.":chase<6.36?"I haven’t even got a bloody spoon.":"";
    },
    finish(t,reducedMotion){
      const dt=t-previous;previous=t;time+=dt;
      // The shared boss clip lands 140 ms into strike, after 850 ms windup.
      const cut=.85+.14-.43,roadTime=t-1.78;
      if(t<cut){
        const q=ease(t,0,.31);
        const dir=troll.position.subtract(lens.position);
        const yaw=Math.atan2(dir.x,dir.z);
        lens.rotation.set(heading.x*(1-q)-(.82-.41*ease(t,.35,cut))*q,heading.y+
          Math.atan2(Math.sin(yaw-heading.y),Math.cos(yaw-heading.y))*q,0);
        boss(dt,0,.43+t);animateArena(time);
      }else if(!hit){
        hit=true;sfx.play("troll-impact");sfx.play("curse-impact");
      }
      if(roadTime<0)return {phase:t<cut?"strike":"impact",blackout:ease(t,cut-.055,cut+.04),
        flashColor:"#000",done:false,caption:""};
      ride.update(roadTime);
      const beat=cartBeat(roadTime,reducedMotion);
      cart(roadTime,reducedMotion,beat);
      return beat;
    },
    dispose(){wind?.stop();ride.stop();cart.dispose();},
  };
}
