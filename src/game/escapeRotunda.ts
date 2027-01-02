import type {Skeleton} from "@babylonjs/core/Bones/skeleton";
import {Scene} from "@babylonjs/core/scene";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {aura,contact,inlay,metal,painted,Stonework} from "./arenaDressing.ts";
import {flecks} from "./escapeFlecks.ts";
import {thresholdLines} from "./escapeDialogue.ts";
import {ease} from "./escapeJourney.ts";
import {localPoint,passageRadius,shopPassages,throughPassage,worldPoint} from "./escapePassage.ts";
import type {Crossing} from "./escapeReturn.ts";
import type {EscapeContext,EscapeStage} from "./escapeStage.ts";
import {gildedSign} from "./escapeUnderworld.ts";
import {passageWindow} from "./passageWindow.ts";
import {shopFinish} from "./shopJoinery.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";

const centerZ=2.25;
const promises=[
  {facet:-1,name:"HOME",offer:"All is forgiven",colour:"#ffad4d",seconds:1},
  {facet:0,name:"FREEDOM",offer:"No debt remains",colour:"#61caff",seconds:.93},
  {facet:1,name:"MERCY",offer:"Rest at last",colour:"#ffe8ce",seconds:1.75},
  {facet:6,name:"RESIGNATION",offer:"Two weeks’ notice",colour:"#ff5950",seconds:1},
];

function marbleFloor({scene}:EscapeStage){
  const marble=metal(scene,"black-marble","#c2c7dc",.48);
  marble.diffuseTexture=painted(scene,"veins",1024,c=>{
    c.fillStyle="#262437";c.fillRect(0,0,1024,1024);
    for(let i=0;i<380;i++){
      c.beginPath();c.strokeStyle=i%13?"#d7c6de0a":"#f4dbc52c";
      c.lineWidth=i%13?2+i%8:1;
      for(let x=0;x<=1024;x+=4){
        const y=4.8*i-380+.39*x+42*Math.sin(x*.012+i*.034)+7*Math.cos(x*.06+i*.34);
        c.lineTo(x,y+3*Math.sin(x*.77+i));
      }
      c.stroke();
    }
    c.translate(512,512);
    for(let r=64;r<768;r+=64){
      c.strokeStyle="#100e18";c.lineWidth=2;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke();
      for(let i=0;i<24;i++){
        c.rotate(Math.PI/12);c.beginPath();c.moveTo(0,r);c.lineTo(0,r+64);c.stroke();
      }
      c.rotate(Math.PI/24);
    }
  });
  const floor=MeshBuilder.CreateGround("oath-stone",{width:16,height:16},scene);
  floor.material=marble;floor.position.z=centerZ;
  inlay(scene,0,.009,centerZ,6.1,false);
  return marble;
}

export function createRotunda(stage:EscapeStage,context:EscapeContext){
  const {scene,lens,lamp,surface}=stage,{shop,state,sfx}=context;
  // Only the shop owns targets. The vision can sample them, never recurse.
  scene.renderTargetsEnabled=false;
  scene.clearColor.set(.016,.01,.03,1);
  scene.fogMode=Scene.FOGMODE_LINEAR;
  scene.fogColor=new Color3(.024,.018,.052);scene.fogStart=8.5;scene.fogEnd=17;
  const {iron,gold,bronze}=shopFinish(scene),marble=marbleFloor(stage);
  const masonry=new Stonework(scene,"rotunda");
  lens.minZ=.012;
  const radius=7.15,halfBay=radius*Math.tan(Math.PI/12);
  const frames=Array.from({length:12},(_,i)=>{
    const yaw=i*Math.PI/6;
    return {yaw,x:Math.sin(yaw)*radius,z:centerZ+Math.cos(yaw)*radius};
  });
  const bays=frames.map((frame,i)=>{
    const bay=new TransformNode("bay-"+i,scene);
    bay.position.set(frame.x,0,frame.z);bay.rotation.y=frame.yaw;
    const wall=(x:number,y:number,w:number,h:number)=>{
      surface(x,y,.23,w,h,.44).parent=bay;
    };
    const portal=promises.find(d=>(d.facet+12)%12===i);
    if(!portal)wall(0,2,4.14,4);
    else for(const s of [-1,1])wall(1.63*s,2,.86,4);
    wall(0,9,4.14,10);
    const pillar=worldPoint(frame,1.82,-.36);
    const {x,z}=pillar;
    masonry.drum(marble,x,6.5,z,.59,13,.44,16);
    for(const [y,r,h] of [[.18,.88,.36],[.48,.72,.24],[4.42,.66,.28],[4.76,.81,.17],[8,.65,.38]]){
      masonry.drum(iron,x,y,z,r,h,r,12);
      masonry.drum(bronze,x,y+h/2,z,r+.04,.063,r+.04,12);
    }
    contact(scene,x,.016,z,1.55,1.55);
    for(const y of [4.1,4.9,8.2]){
      const p=worldPoint(frame,0,-.17);
      masonry.block(bronze,p.x,y,p.z,3.8,.062,.1).rotation.y=frame.yaw;
    }
    if(!portal){
      const hanging=new Stonework(scene,"lancet");
      for(const s of [-1,1]){
        hanging.block(iron,s*.95,2.4,-.14,.11,4.8,.25);
        hanging.block(bronze,s*.47,5.46,-.14,.12,1.68,.22).rotation.z=s*.62;
      }
      hanging.ring(bronze,0,2.7,-.11,1.03,.065);
      hanging.block(gold,0,2.7,-.12,.29,.29,.11).rotation.z=Math.PI/4;
      hanging.finish(bay);
    }
    return bay;
  });
  surface(0,13,centerZ,17,.4,17,iron);
  const worker=context.employee();
  const destinations=shopPassages(state,worker.root.isEnabled()?worker.root.position:undefined);
  const prepared=new Set<Skeleton>();
  const doors=promises.map(({facet,name,colour,offer,seconds},id)=>{
    const index=(facet+12)%12,frame=frames[index],bay=bays[index];
    const door=createThresholdDoor(scene,name,0,0);
    door.root.parent=bay;
    const sign=gildedSign(scene,0,3.04,-.31,2.32,name,offer);sign.parent=bay;
    const trim=new Stonework(scene,"portal-trim");
    const enamel=metal(scene,name+"-enamel",colour);
    enamel.emissiveColor=Color3.FromHexString(colour).scale(.88);
    for(const s of [-1,1]){
      trim.block(iron,1.32*s,2,-.18,.26,4,.48);
      trim.block(gold,1.22*s,2,-.44,.05,4,.06);
      trim.block(enamel,1.34*s,2,-.44,.048,4,.052);
      trim.block(bronze,1.31*s,.28,-.3,.34,.56,.45);
      trim.block(gold,1.31*s,.57,-.3,.36,.065,.47);
      trim.block(bronze,.61*s,5.54,-.22,.13,1.9,.18).rotation.z=s*.72;
    }
    trim.ring(gold,0,5.51,-.26,.68,.041);
    trim.block(enamel,0,5.51,-.26,.27,.27,.08).rotation.z=Math.PI/4;
    for(let j=0;j<9;j++){
      const size=j===8?.21:.092;
      trim.block(enamel,0,.019,-.64-j*.43,size,.01,size).rotation.y=Math.PI/4;
    }
    const surround=new TransformNode(name+"-surround",scene);
    surround.parent=bay;trim.finish(surround);
    const light=worldPoint(frame,0,-1.62);
    const pool=lamp(light.x,2.48,light.z,colour,1.26,5.6);
    const spill=aura(scene,light.x,2.2,light.z,colour,4,.13);
    const seal=id===3?surface(0,2,-.52,3.28,4.05,.17):null;
    if(seal){
      seal.parent=bay;surround.setEnabled(false);sign.setEnabled(false);
      door.root.setEnabled(false);pool.setEnabled(false);spill.setEnabled(false);
    }
    const draw=passageWindow(stage,shop,name,bay,frame,destinations[id],prepared);
    return {frame,door,sign,surround,pool,spill,seal,seconds,draw,elapsed:0,open:0};
  });
  masonry.finish();
  const dust=flecks(scene,"oath-dust",96,promises.slice(0,3).map(p=>p.colour));
  const birds=sfx.placedAmbience("market-sparrows.mp3",doors[0].frame);
  const wind=sfx.placedAmbience("barley.mp3",doors[1].frame);
  scene.onDisposeObservable.addOnce(()=>{birds.stop();wind.stop();});
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let secret=false,reveal=0,time=0,crossing:Crossing|undefined;
  function walk(dt:number){
    time+=dt;
    const p=lens.position,listener={x:p.x,z:p.z,yaw:lens.rotation.y};
    for(const [i,frame] of frames.entries()){
      const id=doors.findIndex(d=>d.frame===frame),d=doors[id];
      const at=localPoint(frame,p);
      const available=d&&(id!==3||secret);
      if(available){
        if(!d.elapsed&&Math.abs(at.x)<1.55&&at.z>-3.83&&dt>0){
          sfx.play("portal-lock",frame,listener);d.elapsed=dt;
        }else if(d.elapsed)d.elapsed+=dt;
        d.open=ease(d.elapsed,id===2?.35:0,d.seconds);
        d.door.pose(d.open);
        d.sign.position.y=3.04+1.46*ease(d.open,0,.33);
        const flare=Math.sin(Math.PI*d.open);
        d.spill.visibility=.09+(reduced.matches?0:flare*(id===2?.51:.16));
        d.pool.intensity=1.12+.7*flare;
        if(id===2&&d.elapsed>=.35&&d.elapsed-dt<.35)sfx.play("light-kindled",frame,listener);
        d.door.glow.visibility=reduced.matches?.48:.5+.1*Math.sin(time*2+i);
      }
      // Each wall ends at its pillars. An infinite plane from the next bay
      // would stop a slow approach just short of an open threshold.
      if(Math.abs(at.x)>halfBay)continue;
      const clear=available&&d.open>=.86&&Math.abs(at.x)<=passageRadius;
      const limit=clear?-.026:Math.abs(at.x)>1.24?-1.07:-.86;
      if(at.z<limit)continue;
      if(clear){
        crossing={...throughPassage(state,frame,destinations[id],p,lens.rotation.y),
          y:p.y,pitch:lens.rotation.x};
        return id;
      }
      const stop=worldPoint(frame,at.x,limit);
      p.x=stop.x;p.z=stop.z;
    }
    if(!secret&&doors.slice(0,3).every(d=>d.open>=.86)){
      const last=doors[3];
      secret=true;reveal=time;sfx.play("timber-strain",last.frame,listener);
      last.sign.setEnabled(true);last.pool.setEnabled(true);last.spill.setEnabled(true);
      last.door.root.setEnabled(true);last.surround.setEnabled(true);last.seal!.setEnabled(false);
    }
    for(let i=0;i<96;i++){
      const d=doors[i%3],t=reduced.matches?0:time;
      const phase=(i*.618+t*.11)%1;
      const size=(.006+.012*d.open)*Math.sin(phase*Math.PI);
      const q=worldPoint(d.frame,1.52*Math.sin(i*17+t*.09),-.53-(i%11)*.19);
      dust.put(i,q.x,phase*4.9,q.z,size,size*1.76);
    }
    dust.flush();
    const air=(id:number)=>{
      const {x,z}=localPoint(doors[id].frame,p);
      return (1-ease(Math.hypot(x,z),1.5,5))*(1-doors[id].open)*.64;
    };
    birds.update(listener,air(0));wind.update(listener,air(1));
    lens.getViewMatrix(true);lens.getProjectionMatrix();
    // Give all views the same gesture, without moving the worker, cloning
    // him into an empty shop or changing his job, cargo or simulation yaw.
    const root=worker.root,yaw=root.rotation.y,mercy=doors[2];
    const wave=ease(mercy.open,.28,.84)*(1-ease(mercy.elapsed,3.3,4.1));
    try{
      if(wave>0&&root.isEnabled()&&root.position.z>=-6.5&&!root.metadata.cargoItem){
        const to=destinations[2];
        const turn=Math.atan2(to.x-root.position.x,to.z-root.position.z)-yaw;
        root.rotation.y+=wave*Math.atan2(Math.sin(turn),Math.cos(turn));
        worker.wave(wave,reduced.matches?0:Math.sin(time*8));
      }
      prepared.clear();
      for(const d of doors)d.draw(d.open>.17);
    }finally{root.rotation.y=yaw;}
    return -1;
  }
  return {walk,get crossing(){return crossing;},
    get caption(){return secret&&time-reveal<2.8?thresholdLines["choices.reveal"]:"";}};
}
