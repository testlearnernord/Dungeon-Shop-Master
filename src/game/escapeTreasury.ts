import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {aura,inlay,metal,Stonework} from "./arenaDressing.ts";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {atTable} from "./escapeTable.ts";
import {thresholdLines} from "./escapeDialogue.ts";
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
  // A sealed plank bed, with seams backed by a dark continuous sole.
  // On the walk-in chest the bed sits below the last tread.
  const base=giant?-1.98:0;
  casework.block(woodEdge,0,base+.048,0,5.91,.096,4.76);
  for(let i=0;i<8;i++)
    casework.block(wood,0,base+.136,(i-3.5)*.57,5.63,.081,.561);
  if(!giant){
    for(let i=0;i<7;i++){
      const n=2+(i*3)%5;
      for(let j=0;j<n;j++)
        casework.drum(j%3?gold:bronze,(i%4-1.5)*1.01,.1765+(j+.5)*.082,
          i<4?.65:-.58,.81,.082,.81,16);
    }
    casework.drum(amethyst,1.56,.54,-.58,.84,.72,.36,7);
  }
  for(const s of [-1,1]){
    casework.block(wood,s*2.88,(base+1.21)/2,0,.24,1.21-base,4.86);
    // Leave the real stair exit visible under the raised hinge.
    if(giant&&s>0){
      for(const side of [-1,1])casework.block(woodEdge,side*2.11,.5,2.34,1.78,1.44,.15);
    }else casework.block(woodEdge,0,(1.22+base)/2,s*2.34,6,1.22-base,.15);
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
  for(const s of [-1,1]){
    cap.drum(bronze,1.7*s,0,0,.24,1.27,.24,12).rotation.z=Math.PI/2;
    cap.block(iron,2.59*s,0,-2.38,.21,.08,4.65);
    cap.block(gold,2.59*s,-.05,-2.38,.12,.02,4.65);
  }
  cap.block(woodEdge,0,.5,-2.41,5.94,.18,4.52);
  cap.block(gold,0,.082,-4.88,6.11,.16,.11);
  cap.block(bronze,0,-.076,-4.98,.8,.68,.14);
  cap.block(amethyst,0,-.09,-5.066,.28,.28,.08).rotation.z=.785;
  let watch:((time:number,threat:number)=>void)|undefined;
  if(giant){
    const palate=metal(scene,"palate","#5e1825",.51);
    const throat=metal(scene,"velvet","#350d19",.32);
    const mouth=new TransformNode("palate",scene);
    mouth.parent=lid;
    const tissue=new Stonework(scene,"ridges");
    const lobe=(mat:typeof palate,x:number,y:number,z:number,w:number,h:number,d:number)=>
      tissue.add(MeshBuilder.CreateSphere("fold",{diameterX:w,diameterY:h,diameterZ:d,segments:12},scene),mat,x,y,z);
    lobe(throat,0,.03,-2.46,5.63,.65,4.31);
    for(let i=0;i<9;i++){
      const z=-.63-i*.45;
      for(const s of [-1,1]){
        const rib=lobe(palate,s*1.72,-.16,z,2.1+.36*Math.cos(i*.8),.54,.56);
        rib.rotation.y=s*.23;
        lobe(palate,s*2.6,-.18,z,.54,.5,.75);
      }
    }
    for(const z of [-.79,-4.41])lobe(palate,0,-.074,z,5.6,.59,.78);
    tissue.finish(mouth);
    const socket=new TransformNode("the-appraiser",scene);socket.parent=mouth;socket.position.set(0,-.32,-2.56);
    const eye=new Stonework(scene,"amber-eye");
    const iris=metal(scene,"honey","#f99424",.77),pupil=metal(scene,"slit","#170916");
    iris.emissiveColor.set(.47,.13,.01);
    const globe=(mat:typeof palate,x:number,y:number,z:number,w:number,h:number,d:number)=>
      eye.add(MeshBuilder.CreateSphere("eye",{diameterX:w,diameterY:h,diameterZ:d,segments:16},scene),mat,x,y,z);
    globe(throat,0,0,0,1.96,.55,1.76);
    globe(iris,0,-.12,0,1.53,.61,1.43);
    globe(pupil,0,-.315,0,.26,.25,1.08);
    const shine=metal(scene,"glint","#fff6ca",.1);shine.emissiveColor.set(.95,.83,.62);
    globe(shine,-.18,-.393,-.19,.132,.066,.136);
    eye.finish(socket);
    watch=(time,threat)=>{
      const breath=.5+.5*Math.sin(time*2.93);
      mouth.scaling.y=.82+.29*breath+.22*threat;
      socket.scaling.z=.04+.96*threat*(1-Math.pow(Math.max(0,Math.sin(time*2.1)),48));
      socket.rotation.z=-.2*Math.sin(time*2.3);
      socket.rotation.x=-.48*threat;
    };
    for(let i=-9;i<=9;i++){
      const len=.85+.51*Math.cos(i*1.6)**2;
      teeth.drum(ivory,i*.307,-len*.47-.11,-4.38,.013,len,.284,10).rotation.x=-.41;
      teeth.drum(ivory,i*.29,-len*.49-.13,-.88,.01,len*.98,.25,9).rotation.x=.33;
      if(Math.abs(i)<7)for(const side of [-1,1])
        teeth.drum(ivory,side*2.55,-len*.58,-2.64+i*.25,.014,len,.23,9).rotation.z=-side*.33;
    }
    teeth.finish(jaw);
  }
  casework.finish(root);cap.finish(lid);
  return (open:number,bite=0,time=0,threat=0)=>{
    watch?.(time,threat);
    lid.rotation.x=open*1.62+(giant?.038*(1+Math.sin(time*2.93))*(1-bite):0);jaw.scaling.y=Math.max(.001,bite);
  };
}

export function createTable(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp}=stage;
  const {iron,stone,bronze,gold,amethyst}=shopFinish(scene);
  const table=atTable(stage,context,6.6);
  inlay(scene,0,.033,12,3.6,false);
  const open=coffer(stage,14.4);
  const spikes=new TransformNode("needle-trap",scene),trap=new Stonework(scene,"needles");
  for(let i=-4;i<=4;i++)for(let j=-2;j<=2;j++){
    trap.drum(iron,i*.37,.75,j*.47,.147,1.5,.018,6);
    trap.drum(gold,i*.37,1.4,j*.47,.068,.12,.064,6);
  }
  trap.finish(spikes);spikes.position.set(0,-2,12);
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
  lamp(0,2.42,12,"#ffc46c",.8,7);lamp(1,11,17,"#ffd49a",.71,20);
  let clock=0,previousZ=0;
  const walk=aisle(lens,3.48,12.2),heading=lens.rotation.clone();
  const sounds=scoreEffects(context.sfx,[[.25,"portal-lock"],[1.2,"wall-raise"],[2.71,"curse-recoil"]]);
  function animate(time:number){
    // The target stays on the stone while the spell rises just beside it.
    const active=walls[1].age>=0?walls[1]:walls[0];
    const age=active.age;
    const reach=ease(age,0,.52)*(1-ease(age,.61,1.51));
    table.pose(time,new Vector3(active.x-2.74*active.side,.08,active.z+5.33),reach);
    pulse.position.set(active.x,2.45,active.z-1);pulse.intensity=.85+3.1*ease(age,.38,.55)*(1-ease(age,.61,1.67));
  }
  return {
    castReady:table.castReady,render:table.render,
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
      lens.rotation.set(heading.x*(1-q)+.39*q+.31*flinch-1.23*look,
        Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q),0);
      return {phase:t<1.46?"trap":"master",caption:t>2.97?"Tettel. Put. That. Down.":"",
        blackout:ease(t,5.18,5.84),done:t>=5.85};
    },
    dispose:table.dispose,
  };
}

export function createMimic(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp,surface}=stage;
  const {woodEdge,iron,gold,bronze,floor}=shopFinish(scene);
  const open=coffer(stage,7.86,true);
  surface(0,-.18,.97,9,.36,9.1,floor);
  surface(0,3,-3.2,10,7,.4);
  surface(0,6.4,5,10,.5,20);
  for(const s of [-1,1]){
    surface(s*4.52,2.65,4.6,.38,8,18);
    lamp(s*2.8,2.65,3.9,"#ffbf6a",1.02,7);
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
      // Six piles on each bank of the stairway. The shelf under each
      // pile tops out at y + .05, including the last descending tread.
      if(i%2){
        const n=[4,8,7,12,9,10][(i-1)/2];
        const x=side*(1.71+.25*Math.sin(i));
        for(let j=0;j<n;j++){
          const level=y+.05+j*.064;
          steps.drum(gold,x,level+.032,z,.358,.064,.358,20);
          steps.drum(bronze,x,level+.009,z,.364,.014,.364,20);
        }
        steps.ring(bronze,x,y+.05+n*.064,z,.26,.013).rotation.x=0;
      }
    }
  }
  steps.finish();
  const breath=lamp(0,1.7,7,"#ffce82",2,4.8);
  const start=lens.position.clone(),heading=lens.rotation.clone();
  const still=matchMedia("(prefers-reduced-motion: reduce)");
  let clock=0,spread=0,returning:ReturnType<typeof emerge>|undefined;
  const sounds=scoreEffects(context.sfx,[[1.39,"mimic-bite"],[2.02,"mimic-swallow"],[3.49,"mimic-swallow"],[5.18,"mimic-spit"],[6.15,"register-cash"]]);
  const eye=lens.position.y;
  return {
    walk(dt){
      const p=lens.position;
      const width=p.z>3.32?.86:2.45;
      p.x=Math.max(-width,Math.min(width,p.x));
      if(!spread&&p.z>=1.15)context.sfx.play("portal-lock");
      if(spread>0||p.z>=1.15)spread=Math.min(1,spread+dt*.72);
      clock+=dt;
      const warning=ease(p.z,4.25,8.32);
      open(ease(spread,0,1),warning*.31,still.matches?0:clock,warning);
      breath.diffuse.set(1,.8-.76*warning,.51-.48*warning);
      breath.intensity=1+.8*warning;
      breath.renderPriority=1;
      p.z=Math.max(-2,Math.min(spread<1?3.2:8.33,p.z));
      p.y=eye+1.33*clamp01((p.z-3.23)/2.16)-.497*Math.max(0,p.z-5.49);
      start.copyFrom(p);heading.copyFrom(lens.rotation);
      return p.z>=8.33?0:-1;
    },
    caption(){return spread<1?"Oh, you glorious, vulgar thing.":lens.position.z<6.12?
      thresholdLines["mimic.count"]:thresholdLines["mimic.hundred"];},
    finish(t,reduced){
      sounds(t);
      const look=ease(t,0,.68),snap=ease(t,.93,1.39);
      open(1-snap,.31+.69*ease(t,.05,.79),reduced?0:clock+t,1);
      lens.rotation.set(heading.x*(1-look)-1.12*look,Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-look),
        reduced?0:.32*Math.sin(t*5)*snap);
      lens.position.y=start.y-.93*ease(t,.98,1.49);
      breath.diffuse.set(1,.03,.015);
      if(t>=5.1){returning??=emerge(context,true);returning.render(t-5.1,reduced);}
      return {phase:t<1.45?"teeth":t<5.1?"swallowed":"spit",
        caption:t>=6.15?thresholdLines["mimic.one"]:t>2&&t<4.64?"Oh, good. It’s got indigestion.":"",
        blackout:t<5.1?ease(t,1.14,1.41):1-ease(t,5.1,5.42)+ease(t,8.27,8.82),
        done:t>=8.84,rendered:t>=5.1};
    },
    dispose(){returning?.dispose();},
  };
}
