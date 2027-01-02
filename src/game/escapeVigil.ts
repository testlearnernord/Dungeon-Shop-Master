import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {metal,Stonework,contact} from "./arenaDressing.ts";
import {buildWorld} from "./world.ts";
import {setupWallPortraitVisuals} from "./wallPortraitVisuals.ts";
import {createGraveyardFixture} from "./corpseRecoveryVisuals.ts";
import {CELLAR_ENTRY_X,CELLAR_FLOOR_Y as floor,GRAVEYARD_POSITION} from "./cellarRoom.ts";
import {cellarRampHeight} from "./cellarGeometry.ts";
import {SHOP_PORTAL_X,SHOP_PORTAL_DOOR_Z} from "./shopPortal.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";
import {shopFinish,dressShelf} from "./shopJoinery.ts";
import {promiseCandle} from "./promiseCandle.ts";
import {displayKeepsakes} from "./escapeKeepsakes.ts";
import {escapeTettel} from "./escapeCast.ts";
import {flecks} from "./escapeFlecks.ts";
import {morph} from "./visionHead.ts";
import {findArm,orientRigPalm,reachRigWrist,rotateWorldAxis} from "./tettelArmPose.ts";
import {thresholdLines as lines} from "./escapeDialogue.ts";
import {ease,FORGET_ME_NOT} from "./escapeJourney.ts";
import {scoreEffects,type EscapeStage,type EscapeStory,type EscapeContext} from "./escapeStage.ts";

const {x:graveX,z:graveZ}=GRAVEYARD_POSITION;
const seatZ=graveZ+1.037;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi));
function trailX(z:number){
  return CELLAR_ENTRY_X*ease(-z,4,11)+(graveX-CELLAR_ENTRY_X)*ease(-z,20.7,29.52);
}

function abandonedShop({scene,lamp,surface}:EscapeStage){
  buildWorld(scene);
  setupWallPortraitVisuals(scene);
  createThresholdDoor(scene,"forsaken-seal",SHOP_PORTAL_X,SHOP_PORTAL_DOOR_Z);
  surface(SHOP_PORTAL_X,2,12.18,2.8,4.2,.24);
  scene.fogDensity=.052;scene.fogColor.set(.093,.1,.132);
  for(const light of scene.lights)light.setEnabled(false);
  scene.lights[0].setEnabled(true);scene.lights[0].intensity=.51;
  for(const mesh of scene.meshes)if(mesh.name.includes("flame")||mesh.name.includes("torch-pool"))mesh.setEnabled(false);
  const {wood,woodEdge}=shopFinish(scene);
  const ruin=new Stonework(scene,"ruin"),dust=metal(scene,"ash","#887b69");
  const chalk=metal(scene,"dust-trail","#bcaa8f");
  for(const side of [-1,1]){
    const rack=new TransformNode("broken-shelf",scene);
    rack.position.set(side*4.97,-.21,1);rack.rotation.z=side*.27;rack.rotation.y=side>0?Math.PI:0;
    dressShelf(scene,rack);
    for(let i=0;i<14;i++){
      const x=side*(2.03+(i*.51)%3.56),z=4.64*Math.sin(i+side);
      ruin.block(i%2?wood:woodEdge,x,.044,z,.134,.082,1.39).rotation.y=i*2.7;
      ruin.drum(dust,x,.006,z,1.16,.007,1.16,7).scaling.z=.4;
    }
  }
  for(let i=0;i<65;i++){
    const z=4.9-i*.53;
    if(z< -11.94&&z> -20.38)continue;
    const side=i%2?1:-1,turn=Math.atan2(trailX(z-.26)-trailX(z+.26),.52);
    const x=trailX(z)+side*.11,y=cellarRampHeight(z)+.014;
    const track=ruin.drum(chalk,x,y,z,.174,.008,.174,10);
    track.rotation.y=-turn+.14*side;track.scaling.z=1.44;
    ruin.block(chalk,x-.18*Math.sin(turn),y,z+.18*Math.cos(turn),.126,.008,.081).rotation.y=-turn;
  }
  ruin.finish();
  const {vigil}=createGraveyardFixture(scene);
  vigil.renderPriority=1;
  const candle=promiseCandle(scene,false);
  candle.position.set(graveX-.55,floor+.335,seatZ-.16);
  const key=lamp(graveX-.82,floor+1.63,seatZ+.99,"#ffc790",1.58,4.31);
  key.renderPriority=3;key.specular.setAll(.09);
  const path=lamp(0,2.56,0,"#a4caff",1.46,7.53);
  path.renderPriority=2;
  const motes=flecks(scene,"centuries",123,["#bd976e","#ecc693","#a59c9c"]);
  return (z:number,clock:number)=>{
    const at=clamp(z-2.23,-27,4);
    path.position.set(trailX(at),cellarRampHeight(at)+2.36,at);
    for(let i=0;i<123;i++){
      const y=(i*.618+clock*.027)%1;
      const r=(.003+.004*Math.cos(i+clock*.47)**2)*Math.sin(y*Math.PI);
      const at=5.56-(i*7.93)%36;
      motes.put(i,trailX(at)+1.55*Math.sin(i*94)+.21*Math.sin(clock*.65+i)-.41*y,
        cellarRampHeight(at)+.09+3.18*y,at,r,r,.003);
    }
    motes.flush();
  };
}

// Work in the employee's bind pose. Keep skin weights and the dimensions of
// the worker. The shop's own worker never receives this weathered face.
function oldAge(root:TransformNode){
  const nodes=root.getChildTransformNodes();
  const joint=(part:string)=>nodes.find(n=>n.name==="mixamorig:"+part)!;
  const back=joint("Spine"),head=joint("Head");
  const rig=nodes.find(n=>n.name==="Armature")!;
  const arms=[findArm(nodes,"Left"),findArm(nodes,"Right")];
  const mesh=root.getChildMeshes().find(m=>m.skeleton&&m.getTotalVertices());
  function age(){
    if(!(mesh instanceof Mesh))return;
    mesh.makeGeometryUnique();
    // Fit silver hair to the same rest coordinates as the jaw, then follow
    // the actual head joint through the nod, rise and shoulder contact.
    const skull=mesh.skeleton?.bones.find(b=>b.getTransformNode()===head);
    if(skull){
      const scene=root.getScene(),groom=new TransformNode("vigil-whiskers",scene);
      groom.parent=head;groom.setPreTransformMatrix(skull.getAbsoluteInverseBindMatrix().clone());
      const hair=new Stonework(scene,"whiskers");
      const grey=metal(scene,"pewter","#473f3b",.012),white=metal(scene,"silver","#70645b",.016);
      // A dense undercoat and longer wisps swept towards the chin. Vary
      // their depth so a close view never resolves into parallel spikes.
      for(let i=0;i<180;i++){
        const s=i%2?1:-1,u=i/180,layer=Math.sin(i*17),wisp=i%3===0;
        const x=.056+s*u*.06,y=.809+.041*u*u+.005*Math.cos(i*8),z=.186-.051*u*u+.005*layer;
        const h=.077-.038*u+.016*layer+(wisp?.014:0);
        const path=Array.from({length:9},(_,j)=>{
          const t=j/8,bend=Math.sin(t*Math.PI);
          return new Vector3(x-s*.015*u*t*t+.004*Math.sin(5*t+i*5),
            y-h*t,z-.02*(1-t)**9+.018*bend+.003*Math.cos(8*t+i*6)+.006*t);
        });
        const strand=MeshBuilder.CreateTube("curl",{path,
          radiusFunction:j=>(wisp?.0028:.0063)*(1-(j/8)**1.37)+.00014,tessellation:5,
        },scene);
        hair.add(strand,wisp?white:grey,0,0,0);
      }
      hair.finish(groom);
    }
    const points=Float32Array.from(mesh.getVerticesData("position")!);
    const open=points.slice(),colors=new Float32Array(points.length/3*4).fill(1);
    for(let i=0;i<points.length;i+=3){
      const x=points[i]-.037,y=points[i+1],z=points[i+2];
      if(y<.765||z<.058+Math.max(0,.902-y)*.51||Math.abs(x)>.134)continue;
      const cheek=Math.exp(-((Math.abs(x)-.071)**2+(y-.849)**2)/.00061);
      const jaw=ease(.85-y,0,.054)*ease(z,.11,.14);
      const fold=Math.sin(416*y+2*Math.cos(x*35))**6*ease(y,.89,.92)*(1-ease(y,.936,.955));
      points[i+1]-=.011*cheek+.012*jaw;
      points[i+2]-=.013*cheek+.003*fold;
      open[i+1]=points[i+1]-.018*jaw;
      open[i+2]=points[i+2]-.004*jaw;
      const tint=i/3*4;
      const silver=ease(y,.936,.959)+ease(Math.abs(x),.079,.107)*ease(y,.849,.902);
      colors[tint]=1-.29*fold+silver*1.7;colors[tint+1]=.9-.33*fold+silver*2.7;
      colors[tint+2]=.84-.3*fold+silver*3.1;
    }
    mesh.setVerticesData("position",points);
    mesh.setVerticesData("color",colors);
    return morph(mesh,"tettel-answer",open);
  }
  const speech=age();
  return (wake:number,hug:number,voice:number,clock:number)=>{
    if(speech)speech.influence=voice;
    rotateWorldAxis(back,Vector3.Right(),.13+.39*(1-wake)-.09*hug);
    rotateWorldAxis(head,Vector3.Right(),.41-.63*wake+.026*Math.sin(clock*1.77)+.12*hug);
    if(hug>0)for(const arm of arms)if(arm){
      const s=-arm.side;
      const goal=new Vector3(graveX+.137+s*.291,floor+1.04,seatZ+1.23);
      reachRigWrist(arm,goal,new Vector3(s,-1,0),hug);
      orientRigPalm(rig,arm,new Vector3(-s,0,0),hug,new Vector3(-.44*s,.08,1));
    }
  };
}

export function createLastCustomer(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens}=stage;
  const dust=abandonedShop(stage);
  const {worker,castReady}=escapeTettel(scene,"old-tettel");
  const pin=displayKeepsakes(scene);
  const shadow=contact(scene,graveX,floor+.016,seatZ+.48,1.34,.9,.72);
  lens.position.set(0,1.7,4.85);lens.rotation.y+=Math.PI;
  const p=lens.position,eye=lens.rotation,start=p.clone(),heading=eye.clone();
  const seat=new Vector3(graveX,floor+.47,seatZ);
  const embrace={amount:0,points:[new Vector3(),new Vector3()]};
  const sounds=scoreEffects(context.sfx,[[9.87,"hero-step"],[10.64,"hero-step"]]);
  let time=0,chosen=false,pose:ReturnType<typeof oldAge>|undefined;
  function near(){
    return Math.hypot(p.x-graveX,p.z-seatZ)<2.57&&Math.abs(eye.x)<1.17&&
      Math.cos(eye.y-Math.atan2(graveX-p.x,seatZ-p.z))>.72;
  }
  function waitOrRise(t:number){
    const clock=time+t;
    dust(p.z,clock);
    if(castReady()!==true)return;
    if(!pose){
      pose=oldAge(worker.root);
      pin((context.state.escapeKeepsakes??0)&FORGET_ME_NOT,()=>worker);
    }
    const wake=ease(t,.83,2.77),rise=ease(t,8.35,9.97),step=ease(t,9.86,11.67),hug=ease(t,10.64,12.61);
    const z=seatZ+.24*rise+.48*step;
    worker.root.position.set(graveX,floor,z);
    if(rise<1)worker.sit(seat,p,clock,1-rise);
    else{
      worker.animate(step>0&&step<1?"move":"idle",clock,step*.48,null,Infinity,0,0,"player",false,hug);
      worker.standOn(()=>floor);
    }
    shadow.position.z=z+.16;
    const voice=t>5.46&&t<8.03?.44+.4*Math.sin(28*t)+.13*Math.sin(11*t):0;
    pose(wake,hug,voice,clock);
    embrace.amount=hug;
    for(const [i,target] of embrace.points.entries()){
      const side=i?-1:1;
      target.set(graveX+side*(.439-.158*hug),floor+1.401+.014*side,z+.26-.041*hug);
    }
  }
  return {
    castReady,reverseEntrance:true,
    get merchantView(){return embrace.amount>0?{embrace}:undefined;},
    caption(){return near()?"Tettel?   ·   E":p.z> -11?"A trail through the dust.":"";},
    interact(){
      if(chosen||!near())return false;
      chosen=true;return true;
    },
    walk(dt){
      time+=dt;
      // The stair throat is narrower than either hall. Slide along its
      // entrance from both sides until the player's shoulders clear it.
      p.z=clamp(p.z,seatZ+1.39,5.92);
      // Leave space for the actual bedroom jambs and the end of the bed.
      if(Math.abs(p.x)>.77){
        if(start.z>=-6.24)p.z=Math.max(p.z,-6.24);
        if(start.z<=-7.62)p.z=Math.min(p.z,-7.62);
      }
      if(Math.abs(p.x-CELLAR_ENTRY_X)>.71){
        if(start.z>=-11.48)p.z=Math.max(p.z,-11.48);
        if(start.z<=-20.63)p.z=Math.min(p.z,-20.63);
      }
      if(p.z>=-6.24)p.x=clamp(p.x,-1.62,1.62);
      else if(p.z> -7.62)p.x=clamp(p.x,-.77,.77);
      else if(p.z>=-11.48)p.x=clamp(p.x,-1.43,p.z< -9.14?-.31:.69);
      else if(p.z> -20.63)p.x=clamp(p.x,CELLAR_ENTRY_X-.7,CELLAR_ENTRY_X+.7);
      else p.x=clamp(p.x,-2.62,6.81);
      p.y=1.7+cellarRampHeight(p.z);
      start.copyFrom(p);heading.copyFrom(eye);waitOrRise(0);
      return chosen?0:-1;
    },
    finish(t,reduced){
      const look=ease(t,0,1.77),bend=ease(t,1.21,3.54),up=ease(t,8.21,10.3);
      const step=ease(t,9.91,12.32),hug=ease(t,10.64,12.61);
      const glance=ease(t,2.78,3.84)*(1-ease(t,4.37,5.37));
      p.set(start.x*(1-look)+(graveX+.064+.112*hug)*look,
        floor+1.7-.64*(bend-up)-.194*hug,start.z*(1-look)+(seatZ+1.85-.41*bend-.265*step)*look);
      const yaw=Math.atan2(Math.sin(heading.y-Math.PI),Math.cos(heading.y-Math.PI));
      eye.set(heading.x*(1-look)+(.33-.225*bend-.025*up+.33*glance+.29*hug)*look,
        Math.PI+yaw*(1-look)+.339*glance+.156*hug,reduced?0:-.067*hug);
      sounds(t);waitOrRise(t);
      return {phase:t<10.64?"recognition":"embrace",caption:t<1.46?lines["vigil.enter"]:
        t>2.19&&t<5.29?lines["vigil.promise"]:t>5.46&&t<8.1?lines["vigil.answer"]:"",
        blackout:ease(t,14.01,15.91),done:t>=16.47};
    },
    dispose(){worker.dispose();},
  };
}
