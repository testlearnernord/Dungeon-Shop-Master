import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {aura,inlay,metal,Stonework} from "./arenaDressing.ts";
import {createTettelVisual} from "./tettelVisual.ts";
import {shopFinish} from "./shopJoinery.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";
import {clamp01,ease} from "./escapeJourney.ts";
import {aisle,scoreEffects,type EscapeContext,type EscapeStage,type EscapeStory} from "./escapeStage.ts";
import {emerge} from "./escapeReturn.ts";
import {glass} from "./escapeUnderworld.ts";

/** Both lures have a real back hinge. The large one's open centre is walkable. */
function coffer({scene}:EscapeStage,z:number,giant=false){
  const {woodEdge,wood,iron,gold,bronze,amethyst}=shopFinish(scene);
  const root=new TransformNode("bait",scene),lid=new TransformNode("jaw",scene);
  root.position.z=z;lid.parent=root;lid.position.set(0,1.24,2.4);
  if(!giant)root.scaling.set(.37,.54,.31);
  const casework=new Stonework(scene,"strongbox"),cap=new Stonework(scene,"lid");
  const teeth=new Stonework(scene,"fangs"),jaw=new TransformNode("grin",scene);
  jaw.parent=lid;
  const ivory=metal(scene,"tooth","#fff0cb");
  for(const s of [-1,1]){
    casework.block(wood,s*2.88,-.37,0,.24,3.16,4.86);
    // Leave the real stair exit visible under the raised hinge.
    if(giant&&s>0){
      for(const side of [-1,1])casework.block(woodEdge,side*2.11,.5,2.34,1.78,1.44,.15);
    }else casework.block(woodEdge,0,.5,s*2.34,6,1.44,.15);
    for(const h of [.11,1.17]){
      if(!giant||s<0||h>1)casework.block(gold,0,h,s*2.35,6.12,.13,.245);
      casework.block(bronze,2.96*s,h,0,.16,.13,4.71);
    }
    for(const x of [1.32,2.72]){
      casework.block(iron,x*s,.59,-2.445,.27,1.38,.13);
      cap.block(bronze,x*s,.22,-2.4,.33,.51,4.98);
      for(const h of [.12,.41,.83,1.14])
        casework.drum(gold,x*s,h,-2.529,.103,.08,.096,8).rotation.x=1.57;
    }
  }
  cap.block(wood,0,.23,-2.4,6.08,.42,4.89);
  cap.block(woodEdge,0,.5,-2.41,5.94,.18,4.52);
  cap.block(gold,0,.082,-4.88,6.11,.16,.11);
  cap.block(bronze,0,-.076,-4.98,.8,.68,.14);
  cap.block(amethyst,0,-.09,-5.066,.28,.28,.08).rotation.z=.785;
  if(giant){
    const palate=metal(scene,"palate","#5e1825",.51);
    for(let row=0;row<8;row++){
      const z=-.44-row*.54;
      for(const side of [-1,1]){
        const rib=cap.drum(palate,side*1.17,-.039,z,.26,2.5,.14);
        rib.rotation.z=1.57;rib.rotation.y=side*(.14+.09*Math.sin(row*.7));
      }
    }
    for(let i=-9;i<=9;i++){
      const len=.53+.42*Math.cos(i*1.6)**2;
      teeth.drum(ivory,i*.307,-len*.5,-4.57,.013,len,.284,8);
      for(const side of [-1,1])
        teeth.drum(ivory,i*.29,-len*.39,-1.34+side*.43,.01,len*.81,.25,7);
    }
    for(let i=0;i<154;i++){
      const row=i%7,side=i%2?1:-1;
      const coin=casework.drum(i%8?gold:bronze,side*(1.17+row*.239),1.08+.24*Math.sin(row*.54)+.04*Math.sin(i),
        -2.13+(i%11)*.42+side*.07,.34,.058,.34,12);
      coin.rotation.x=.22*Math.sin(i*3);coin.rotation.z=.36*Math.cos(i);
    }
    teeth.finish(jaw);
  }
  casework.finish(root);cap.finish(lid);
  return (open:number,bite=0)=>{
    lid.rotation.x=open*1.62;jaw.scaling.y=Math.max(.001,bite);
  };
}

/** Both miniature visions take place on the same table in the same shop. */
export function tableChamber({scene,surface}:EscapeStage){
  const {wood,woodEdge,bronze,gold,iron}=shopFinish(scene);
  const set=new Stonework(scene,"great-hall");
  // Scale the masonry with the room so the bricks read as shop-sized
  // next to the master, even when looking over his shoulder.
  surface(0,38,7,56,1,78,wood);
  surface(0,-2.3,7,55,1,77,wood);
  const amber=glass(scene,"#ffc879");
  for(let i=-2;i<=2;i++){
    const z=7+i*14;
    set.block(woodEdge,0,36,z,54,3.2,1.65);
    for(const s of [-1,1]){
      set.block(wood,s*24,17,z,2.62,40,2.45);
      set.block(woodEdge,s*21.2,32,z,1.36,11,1.55).rotation.z=-s*.78;
      for(const y of [6,25,32])set.block(bronze,s*24,y,z,2.82,.84,2.64);
    }
  }
  for(const side of [-1,1]){
    surface(side*26,18,7,1.6/8,41/8,77/8).scaling.setAll(8);
    surface(0,18,7+side*37.5,55/8,41/8,1.6/8).scaling.setAll(8);
    set.block(woodEdge,side*20,3,7,3,10,75);
    for(const y of [5,26]){
      set.block(woodEdge,0,y,7+side*36,52,1.42,1.78);
      set.block(woodEdge,side*25,y,7,1.52,1.42,74);
    }
    for(const end of [-1,1]){
      const x=side*12,z=7+end*27;
      set.drum(iron,x,27,z,.31,19);
      for(const y of [13,18.3]){
        set.drum(bronze,x,y,z,4.21,.69,4.21,8);
        set.drum(gold,x,y+.41,z,4,.17,4,8);
      }
      set.drum(amber,x,15.72,z,3.35,5.13,3.35,8);
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4;
        set.drum(iron,x+1.71*Math.cos(angle),15.72,z+1.71*Math.sin(angle),.21,5.41);
      }
      set.drum(bronze,x,19.5,z,4.36,2.1,.86,8);
      set.drum(gold,x,12,z,.47,1.4,2.85,8);
      aura(scene,x,15.64,z-end*2,"#ff9b40",17,.66);
    }
  }
  set.finish();
}

export function createTable(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp,surface}=stage;
  const {woodEdge,iron,stone,bronze,gold,floor,amethyst}=shopFinish(scene);
  tableChamber(stage);
  const set=new Stonework(scene,"miniature");
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const z=3*i-2;
      surface(side*4.45,1.36,z,1.1,2.72,3);
      set.block(bronze,side*4.45,2.74,z,1.22,.11,3.04);
      if(side===1)for(let j=-1;j<=1;j++)surface(j*2.61,-.14,z,2.61,.28,3,floor);
      if(i%2===1){
        set.drum(gold,side*3.86,2.72,z,.46,.39,.69);
        set.drum(amethyst,side*3.86,3.13,z,.59,.78,0,5);
        aura(scene,side*3.79,3.25,z,"#ba63ff",2.5,.9);
      }
    }
  }
  surface(0,1.5,-3.3,8.5,3,.4);surface(0,1.45,17.1,8.5,2.9,.45);
  set.block(woodEdge,0,1,21,70,6,2);
  set.block(gold,0,4.02,21,70,.15,2.1);
  inlay(scene,0,.018,12,3.6,false);
  const open=coffer(stage,14.4);
  const spikes=new TransformNode("needle-trap",scene),trap=new Stonework(scene,"needles");
  for(let i=-4;i<=4;i++)for(let j=-2;j<=2;j++){
    trap.drum(iron,i*.37,.75,j*.47,.147,1.5,.018,6);
    trap.drum(gold,i*.37,1.4,j*.47,.068,.12,.064,6);
  }
  trap.finish(spikes);spikes.position.set(0,-2,12);
  const giant=createTettelVisual(scene,"gamemaster");let loaded=false;
  giant.root.scaling.setAll(18);giant.root.position.set(0,-28,27);giant.root.rotation.y=Math.PI;
  void giant.ready.then(ok=>{loaded=true;if(!scene.isDisposed)giant.root.setEnabled(ok);});
  const glove=new TransformNode("tettels-glove",scene);
  const hand=new Stonework(scene,"giant-fingers"),leather=metal(scene,"gauntlet","#89402b");
  hand.block(leather,0,3.28,0,3.6,3.6,1.35);
  hand.block(woodEdge,0,8,1.1,3.1,6.4,2.34).rotation.x=.32;
  hand.block(bronze,0,5,0,4,.78,2.51);
  for(let i=0;i<4;i++){
    const len=i===1?2.16:1.04;
    hand.drum(leather,i*.85-1.28,1.62-len*.5,-.35,.67,len,.79,9);
    hand.drum(gold,i*.85-1.28,1.1,-.35,.795,.13,.79,9);
  }
  hand.block(leather,-2,2.28,-.45,.82,1.94,.88).rotation.z=-.49;
  hand.drum(woodEdge,0,24,2.14,3.9,28,5.3,10);
  hand.drum(bronze,0,10.48,2.01,4.11,.82,4.28,10);
  hand.finish(glove);glove.setEnabled(false);
  const pulse=lamp(0,2,4,"#cd81ff",3,6);
  const walls=[1,-1].map((side,i)=>{
    const z=4+i*4.3,x=-side*1.1;
    const root=new TransformNode("wallshaper",scene),wall=new Stonework(scene,"courses");
    root.position.set(x,-3.6,z);
    for(let j=0;j<4;j++)for(let k=-1;k<=1;k++)
      wall.block(stone,k*1.87,.42+j*.84,0,1.86,.831,1.1);
    wall.block(bronze,0,3.39,0,5.69,.09,1.16);
    wall.block(amethyst,side*2,1.65,-.57,.37,.37,.072).rotation.z=.785;
    wall.finish(root);
    return {root,z,x,side,age:-1};
  });
  set.finish();
  lamp(0,2.42,12,"#ffc46c",2.63,7);lamp(1,11,17,"#ffd49a",3.3,20);
  let clock=0,previousZ=0;
  const walk=aisle(lens,3.48,12.2),heading=lens.rotation.clone();
  const sounds=scoreEffects(context.sfx,[[.25,"portal-lock"],[1.2,"wall-raise"],[2.71,"curse-recoil"]]);
  function animate(time:number){
    giant.animate("idle",time);
    const active=walls[1].age>=0?walls[1]:walls[0];
    const age=active.age;
    glove.setEnabled(age>=0&&age<1.67);
    const reach=ease(age,0,.56)*(1-ease(age,.67,1.67));
    glove.position.set(active.x+.44,1.17+10.83*(1-reach)+26*(1-reach)**6,active.z+.07);
    pulse.position.set(active.x,2.45,active.z-1);pulse.intensity=.85+3.1*ease(age,.38,.55)*(1-ease(age,.61,1.67));
  }
  return {
    castReady:()=>loaded,
    walk(dt){
      clock+=dt;const p=lens.position;
      for(const wall of walls){
        if(p.z>wall.z-3.85&&wall.age<0)wall.age=0;
        if(wall.age<0)continue;
        const old=wall.age;wall.age+=dt;
        if(old<.51&&wall.age>=.51)context.sfx.play("wall-raise");
        wall.root.position.y=-3.6*(1-ease(wall.age,.47,1.05));
        // A full step cannot jump from one side of the slab to the other.
        if(Math.abs(p.z-wall.z)<.94&&p.x*wall.side<2.1){
          const edge=wall.z-.94;
          if(previousZ<=edge+.001)p.z=edge;
          else if(previousZ>=wall.z+.939)p.z=wall.z+.94;
          else p.x=wall.side*2.1;
        }
      }
      previousZ=p.z;animate(clock);heading.copyFrom(lens.rotation);
      if(p.z>11.98&&Math.abs(p.x)>1.49)p.z=11.98;
      return walk.walk();
    },
    caption(){
      return walls[1].age>=0?"All right. I’ll take the chest.":walls[0].age>.48?
        "That’s my Wallshaper. Who’s touching my table?":"I know these flagstones. I put them there.";
    },
    finish(t,reduced){
      sounds(t);animate(clock+t);open(ease(t,.15,1.07));
      spikes.position.y=-1.85+1.79*ease(t,1.2,1.43);
      const q=ease(t,0,.95),look=ease(t,1.92,3.16);
      const flinch=ease(t,1.12,1.59)*(1-ease(t,1.92,2.92));
      lens.position.x=walk.start.x*(1-q);
      lens.position.z=walk.start.z-(reduced?.26:.67)*flinch;
      lens.position.y=walk.start.y+(reduced?0:.18*flinch);
      lens.rotation.set(heading.x*(1-q)+.39*q+.31*flinch-.96*look,
        Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q),0);
      giant.root.position.y=-28+10.4*look;
      return {phase:t<1.46?"trap":"master",caption:t>2.97?"Tettel. Put. That. Down.":"",
        blackout:ease(t,5.18,5.84),done:t>=5.85};
    },
    dispose(){giant.dispose();},
  };
}

export function createMimic(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp,surface}=stage;
  const {woodEdge,iron,gold,floor}=shopFinish(scene);
  const open=coffer(stage,7.86,true);
  surface(0,-.18,.97,9,.36,9.1,floor);
  surface(0,3,-3.2,10,7,.4);
  surface(0,6.4,5,10,.5,20);
  for(const s of [-1,1]){
    surface(s*4.52,2.65,4.6,.38,8,18);
    lamp(s*2.8,2.65,3.9,"#ffa333",2.4,7);
    aura(scene,s*2.61,1.48,5.01,"#ffb441",2.45,.49);
  }
  const gate=createThresholdDoor(scene,"false-dawn",0,10.8);
  gate.root.position.y-=1.73;gate.pose(1);
  const sun=glass(scene,"#ffe7ac");
  surface(0,.08,11.38,2.77,3.59,.31,sun);
  surface(0,4.14,11.38,10,4.7,.34);
  surface(0,-2.16,8.48,9,.32,6.68,floor);
  surface(0,-1.93,11.38,9,.42,.4);
  for(const s of [-1,1])surface(s*2.93,0,11.38,3.37,4,.34);
  const steps=new Stonework(scene,"tongue");
  for(let i=0;i<7;i++)steps.block(woodEdge,0,i*.19-.05,3.55+i*.3,2.2,.48,.316);
  for(let i=0;i<=12;i++){
    steps.block(iron,0,1.13-i*.19,5.58+i*.383,2.24,.32,.41);
    steps.block(gold,0,1.296-i*.19,5.425+i*.383,2.22,.027,.059);
  }
  const gums=metal(scene,"gums","#601932",.44);
  for(const side of [-1,1]){
    for(let i=0;i<13;i++){
      const y=1.13-i*.19,z=5.58+i*.383;
      steps.block(woodEdge,side*1.97,y-.38,z,1.76,.86,.406);
      steps.drum(gums,side*1.18,y+.063,z,.29,.45,.32).rotation.x=1.57;
      if(i%2)steps.drum(gold,side*1.54,y+.096,z,.42,.09,.42,14);
    }
    for(let i=0;i<31;i++){
      const x=side*(1.34+1.24*(.5+.5*Math.sin(i*24)));
      steps.drum(i%3?gold:iron,x,.037,3.54+Math.cos(i*13.4)*1.6,.18,.045,.18,12).rotation.x=.1*Math.sin(i);
    }
  }
  steps.finish();
  const breath=lamp(0,1.7,7,"#ffce82",2,4.8);
  const start=lens.position.clone(),heading=lens.rotation.clone();
  let spread=0,returning:ReturnType<typeof emerge>|undefined;
  const sounds=scoreEffects(context.sfx,[[1.24,"portal-lock"],[1.58,"mimic-swallow"],[3.18,"mimic-swallow"],[5.18,"mimic-spit"]]);
  const eye=lens.position.y;
  return {
    walk(dt){
      const p=lens.position;
      const width=p.z>3.32?.86:2.45;
      p.x=Math.max(-width,Math.min(width,p.x));
      if(!spread&&p.z>=1.15)context.sfx.play("portal-lock");
      if(spread>0||p.z>=1.15)spread=Math.min(1,spread+dt*.72);
      open(ease(spread,0,1));
      const warning=ease(p.z,5.5,8.32);
      breath.diffuse.set(1,.8-.76*warning,.51-.48*warning);
      breath.intensity=2+warning;
      breath.renderPriority=1;
      p.z=Math.max(-2,Math.min(spread<1?3.2:8.33,p.z));
      p.y=eye+1.33*clamp01((p.z-3.23)/2.16)-.497*Math.max(0,p.z-5.49);
      start.copyFrom(p);heading.copyFrom(lens.rotation);
      return p.z>=8.33?0:-1;
    },
    caption(){return spread===1?"Stairs. Who the hell keeps stairs in a chest?":"Oh, you glorious, vulgar thing.";},
    finish(t,reduced){
      sounds(t);
      const look=ease(t,0,.68),snap=ease(t,.91,1.42);
      open(1-snap,ease(t,.05,.79));
      lens.rotation.set(heading.x*(1-look)-1.12*look,Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-look),
        reduced?0:.32*Math.sin(t*5)*snap);
      lens.position.y=start.y-.93*ease(t,.98,1.49);
      breath.diffuse.set(1,.03,.015);
      if(t>=5.1){returning??=emerge(context,true);returning.render(t-5.1,reduced);}
      return {phase:t<1.45?"teeth":t<5.1?"swallowed":"spit",
        caption:t>2&&t<4.64?"Oh, good. It’s got indigestion.":"",
        blackout:t<5.1?ease(t,1.02,1.44):1-ease(t,5.1,5.42)+ease(t,7.09,7.68),
        done:t>=7.7,rendered:t>=5.1};
    },
    dispose(){returning?.dispose();},
  };
}
