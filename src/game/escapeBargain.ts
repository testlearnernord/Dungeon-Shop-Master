import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {aura,contact,metal,Stonework} from "./arenaDressing.ts";
import {shopFinish,dressShelf} from "./shopJoinery.ts";
import {buildWorld} from "./world.ts";
import {createTettelVisual} from "./tettelVisual.ts";
import {thresholdLines as lines} from "./escapeDialogue.ts";
import {escapeCast,joss} from "./escapeCast.ts";
import {displayKeepsakes} from "./escapeKeepsakes.ts";
import {flecks} from "./escapeFlecks.ts";
import {ease,FORGET_ME_NOT} from "./escapeJourney.ts";
import {aisle,scoreEffects,type EscapeStage,type EscapeStory,type EscapeContext} from "./escapeStage.ts";
import {gildedSign,glass,inkStamp} from "./escapeUnderworld.ts";

export function createReplacement({scene,lens,lamp,surface}:EscapeStage,context:EscapeContext):EscapeStory{
  const {woodEdge,wood,gold,iron,bronze,floor}=shopFinish(scene);
  const desk=new Stonework(scene,"office"),wax=metal(scene,"wax","#9d2032");
  const witness=escapeCast(scene,"notary",[joss]);
  const clerk=witness.roots[0];
  scene.lights[0].intensity=.37;
  const rim=lamp(.29,3.54,6.65,"#92acfe",2.32,5.4);
  rim.specular.setAll(0);
  desk.block(woodEdge,0,.138,6.11,2.1,.276,1.44);
  clerk.position.set(0,.276,5.96);clerk.rotation.y=Math.PI;
  const candles:ReturnType<typeof lamp>[]=[];
  const vellum=metal(scene,"vellum","#c79c62");
  const seal=lamp(-.63,2.33,5.02,"#ffc58c",1,2.94);
  seal.specular.set(0,0,0);
  surface(0,-.18,3,8,.35,12,floor);surface(0,5.1,3,8,.29,12,wood);
  surface(0,2.4,-2.77,8,5.4,.28);
  surface(0,2.4,8.52,8,5.4,.28);
  for(const s of [-1,1]){
    surface(s*3.86,2.48,3,.32,5.2,12);
    for(let i=0;i<4;i++){
      const z=2.85*i-1.6;
      desk.drum(iron,s*3.35,2.34,z,.48,5.4,.38);
      for(const h of [.3,3.8,4.36])desk.drum(bronze,s*3.35,h,z,.56,.14);
    }
    const flame=glass(scene,"#ffca69");
    for(let i=0;i<4;i++){
      const x=s*(1.38+i*.36),y=1.37+.24*Math.cos(i*2);
      desk.drum(gold,x,1.04,5,.24,.14,.12);
      desk.drum(wood,x,y,5,.11,2*(y-1.05));
      desk.drum(flame,x,2*y-.95,5,.085,.21,.01,6);
      aura(scene,x,2*y-.93,5,"#ff9132",1.17,.54);
    }
    candles.push(lamp(s*1.38,1.88,4.37,"#ffae65",1.25,4.5));
    // Shelves of sealed deeds behind the witness.
    for(let row=0;row<5;row++){
      const y=.42+row*.43;
      desk.block(woodEdge,s*1.84,y,7.88,2.13,.08,.77);
      for(let j=0;j<9;j++){
        if((row*11+j+3*s)%8===0)continue;
        const x=s*(.98+j*.212),z=7.85+.084*Math.sin(j*13+row);
        if((row+j)%4===0){
          desk.block(woodEdge,x,y+.186,z,.133,.3,.46);
          for(const h of [.11,.24])desk.block(gold,x,y+h,z-.23,.139,.018,.02);
          continue;
        }
        desk.drum(vellum,x,y+.151,z,.194,.61,.194,10).rotation.x=Math.PI/2;
        desk.drum(j%3?wax:gold,x,y+.152,z-.318,.075,.035,.071,7).rotation.x=Math.PI/2;
      }
    }
    for(const x of [.78,2.9])desk.block(wood,s*x,1.33,7.88,.085,2.58,.81);
    desk.block(woodEdge,s*1.84,2.59,7.88,2.3,.13,.86);
  }
  gildedSign(scene,0,3.45,8.28,4.16,"JOSS GRAVES","Notary in perpetuity");
  // A glazed rose and the bronze ribs of the registry vault.
  const midnight=glass(scene,"#37346c"),ruby=glass(scene,"#892f43");
  for(let i=0;i<16;i++){
    const a=2*Math.PI*i/16;
    desk.block(i%2?ruby:midnight,.57*Math.sin(a),1.9+.57*Math.cos(a),8.314,.204,.81,.043).rotation.z=-a;
    desk.block(bronze,.57*Math.sin(a),1.9+.57*Math.cos(a),8.274,.036,1,.087).rotation.z=-a;
  }
  for(const size of [.64,1.98,2.1])desk.ring(gold,0,1.9,8.23,size,.045);
  for(const s of [-1,1])for(const z of [-1.6,1.25,4.1,6.95]){
    desk.block(woodEdge,s*2.85,4.24,z,.33,1.88,.42).rotation.z=s*.74;
    desk.block(bronze,s*1.67,4.86,z,3.42,.13,.24);
  }
  contact(scene,0,.006,4.28,6.7,1.8,.92);
  desk.block(wood,0,.46,4.84,5.56,.91,1.3);
  desk.block(woodEdge,0,.94,4.84,6,.12,1.49);
  desk.block(gold,0,.88,4.09,5.85,.026,.032);
  for(const s of [-1,1]){
    desk.block(woodEdge,s*2.52,.43,4.15,.22,.85,.19);
    for(const y of [.12,.76])desk.block(bronze,s*2.52,y,4.1,.26,.061,.16);
    desk.block(gold,s*.36,.44,4.16,.042,.57,.036).rotation.z=s*.74;
  }
  desk.ring(bronze,0,.44,4.12,.52,.056);
  desk.block(wax,0,.44,4.11,.21,.21,.04).rotation.z=.785;
  desk.drum(wax,.93,1.028,4.36,.196,.035,.16);
  for(const s of [-1,1]){
    desk.block(bronze,s*.69,1.27,4.56,.055,.87,.054).rotation.x=.64;
    desk.block(woodEdge,s*.655,1.2,4.72,.078,.51,.092).rotation.x=-.33;
    desk.drum(gold,s*.69,1.626,4.81,.089,.092,.032);
  }
  desk.finish();
  const width=1.41,height=.881,px=1024,py=640;
  const offset=238,buttonWidth=374,buttonTop=444,buttonHeight=119;
  const map=new DynamicTexture("contract",{width:px,height:py},scene,true);
  const c=map.getContext() as CanvasRenderingContext2D;
  let previous="";
  function write(sign:number,ink:number,stamped=false){
    const key=sign+"/"+Math.round(ink*48)+"/"+stamped;
    if(key===previous)return;
    previous=key;
    const edge=c.createLinearGradient(0,0,0,640);
    edge.addColorStop(0,"#c59755");edge.addColorStop(.16,"#f7ddac");
    edge.addColorStop(.78,"#f1d197");edge.addColorStop(1,"#d3a571");
    c.fillStyle=edge;c.fillRect(0,0,1024,640);
    c.fillStyle="#633f2010";
    for(let i=1;i<4400;i++)c.fillRect((i*937)%1024,(i*i*73+i*19)%631,1+i%6,1);
    c.strokeStyle="#853517";c.lineWidth=7;c.strokeRect(22,22,980,596);
    c.lineWidth=2;c.strokeRect(34,34,956,572);
    c.fillStyle="#482310";c.textAlign="center";c.font="bold 60px Georgia";c.fillText("DEED OF RELEASE",512,116);
    c.font="italic 44px Georgia";c.fillText("One soul to take my place",512,197);
    c.fillRect(144,399,736,3);c.font="italic bold 118px Georgia";
    c.save();c.beginPath();c.rect(ink*1024,210,1024,178);c.clip();c.fillText("Tettel",512,352);c.restore();
    if(ink>0){
      c.save();c.beginPath();c.rect(0,210,ink*1024,178);c.clip();
      c.fillStyle="#952111";c.fillText("Galvik",512,352);c.restore();
    }
    if(sign<0){
      for(const s of [-1,1]){
        const x=px/2+s*offset,left=x-buttonWidth/2;
        c.fillStyle="#532227";c.fillRect(left,buttonTop,buttonWidth,buttonHeight);
        c.strokeStyle="#e1ae67";c.strokeRect(left+8,buttonTop+8,buttonWidth-16,buttonHeight-16);
        c.fillStyle="#fff0c8";c.font="bold 53px Georgia";c.fillText(s>0?"SIGN":"REFUSE",x,buttonTop+78);
      }
    }else if(stamped)inkStamp(c,512,502,622,sign?"RENEWED":"DECLINED");
    map.update();
  }
  write(-1,0);
  const sheet=MeshBuilder.CreatePlane("release",{width,height},scene);
  const paper=metal(scene,"paper","#fff6da",0);paper.disableLighting=true;paper.emissiveTexture=map;
  sheet.material=paper;sheet.position.set(0,1.36,4.52);sheet.rotation.x=.64;
  const choice=glass(scene,"#ffd275");
  const underline=MeshBuilder.CreateBox("selected",{width:.419,height:.021,depth:.014},scene);
  underline.material=choice;underline.parent=sheet;underline.setEnabled(false);
  const sealHead=new TransformNode("notary-press",scene),press=new Stonework(scene,"brass-seal");
  sealHead.parent=sheet;sealHead.setEnabled(false);
  press.block(wax,0,0,-.013,.866,.19,.026);
  press.block(gold,0,0,-.042,.91,.221,.044);
  press.block(woodEdge,0,0,-.098,.84,.18,.079);
  press.drum(bronze,0,0,-.189,.23,.139,.11).rotation.x=-Math.PI/2;
  press.drum(wood,0,0,-.318,.116,.22,.21).rotation.x=-Math.PI/2;
  press.drum(gold,0,0,-.44,.224,.036,.189).rotation.x=-Math.PI/2;
  press.finish(sealHead);
  const fire=glass(scene,"#ffa72a"),nib=MeshBuilder.CreateSphere("living-ink",{diameter:.028},scene);
  nib.material=fire;nib.parent=sheet;nib.setEnabled(false);
  const heading=lens.rotation.clone(),start=lens.position.clone();
  let time=0,decision=-1,read=-1;
  const renewal=scoreEffects(context.sfx,[[1.19,"light-extinguished"],[8.19,"seal-stamp"],[8.52,"passing-bell"]]);
  const refusal=scoreEffects(context.sfx,[[7.14,"seal-stamp"]]);
  function preside(t:number,speaking:boolean,bargain=0){
    const x=lens.position.x,z=lens.position.z;
    clerk.rotation.y=Math.PI-Math.atan2(x,5.96-z);
    const actor=witness.pose(0,speaking?"shop.conversation":"shop.wait",t*.43%1,
      {time:t,worldTarget:[x,lens.position.y,z],speech:speaking?"speaker":"silent",
        emotion:{emotion:"happy",intensity:.06+.74*bargain,sourceId:null}});
    if(actor)actor.headPivot.rotation.x=.066*Math.sin(t*(speaking?7:2));
    candles.forEach((light,i)=>light.intensity=(1.16+.065*Math.sin(t*7+i)+.048*Math.sin(t*11-i))*(1-.59*bargain));
    seal.diffuse.set(1-.21*bargain,.77-.47*bargain,.55+.45*bargain);
    seal.intensity=1+.39*bargain;
  }
  // Project the centre ray into the angled sheet. Both axes must hit
  // one printed choice. Never accept a yaw alone above the desk.
  function selected(){
    if(lens.position.z<2.48)return -1;
    const inverse=sheet.computeWorldMatrix(true).clone().invert();
    const p=Vector3.TransformCoordinates(lens.position,inverse);
    const {x,y}=lens.rotation;
    const direction=new Vector3(Math.sin(y)*Math.cos(x),-Math.sin(x),Math.cos(y)*Math.cos(x));
    const ray=Vector3.TransformNormal(direction,inverse);
    if(ray.z<=0||p.z>=0)return -1;
    const hit=p.add(ray.scale(-p.z/ray.z));
    const dx=Math.abs(hit.x)*px/width-offset,yPixel=(.5-hit.y/height)*py;
    if(Math.abs(dx)>buttonWidth/2||yPixel<buttonTop||yPixel>buttonTop+buttonHeight)return -1;
    return hit.x>0?1:0;
  }
  return {
    castReady:witness.ready,
    walk(dt){
      time+=dt;
      const p=lens.position;p.x=Math.max(-1.67,Math.min(1.67,p.x));p.z=Math.max(-1.84,Math.min(3.08,p.z));
      if(read<0&&p.z>=2.48)read=time;
      preside(time,read<0&&time<3);
      const side=selected();underline.setEnabled(side>=0&&decision<0);
      underline.position.set((side===1?1:-1)*offset*width/px,(.5-(buttonTop+buttonHeight-12)/py)*height,-.016);
      if(decision>=0){heading.copyFrom(lens.rotation);start.copyFrom(p);}
      return decision;
    },
    interact(){
      const side=selected();
      if(side<0||decision>=0)return false;
      decision=side;context.sfx.play("portal-lock");return true;
    },
    caption(){
      if(lens.position.z<2.48)return lines["deed.enter"];
      const i=selected();
      return i<0?(time-read<2.55?lines["deed.read"]:"Aim at REFUSE or SIGN   ·   E"):i?"Sign   ·   E":"Refuse   ·   E";
    },
    finish(t,reduced){
      const q=ease(t,0,1.1),sign=decision===1;
      const strike=sign?8.19:7.14,age=t-strike;
      (sign?renewal:refusal)(t);
      preside(time+t,sign?t>=3.88&&t<6.45||t>8.66:t>=2.02&&t<4.26||t>7.72,sign?ease(t,1.15,3.29):0);
      underline.setEnabled(false);
      const look=ease(t,sign?3.2:1.54,sign?3.99:2.08)*(1-ease(t,6.11,6.92));
      const inspect=ease(t,.18,1.12)*(1-look);
      lens.position.set(start.x*(1-q),start.y-.12*inspect+.42*look,start.z+(3.15-start.z)*q+.29*inspect);
      lens.rotation.set(heading.x*(1-q)+.264*q-.15*look,
        Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q),0);
      const ink=sign?ease(t,1.26,2.77):0;
      nib.setEnabled(ink>.18&&ink<.83);
      nib.position.set(1.41*(ink-.5),-.014+.057*Math.sin(ink*71),-.032);
      write(decision,ink,age>=0);
      const slam=ease(age,-.24,0)*(1-ease(age,.19,.54));
      const lift=ease(age,-.85,-.38)*(1-ease(age,.41,.83));
      sealHead.setEnabled(lift>0);
      sealHead.position.set(1.48*(1-lift),-.251,-.36*(1-slam));
      sealHead.rotation.z=-.08;
      sheet.position.y=1.36-(reduced?0:.029*Math.sin(47*age)*ease(age,0,.033)*(1-ease(age,.04,.32)));
      const end=sign?11.05:10.72;
      return {phase:sign?"signature":"refuse",caption:sign?
        t<2.61?"":t<3.88?lines["deed.name"]:t<6.45?lines["deed.soul"]:t<8.19?lines["deed.ask"]:t<8.66?"":lines["deed.renew"]:
        t<2.02?lines["deed.refuse"]:t<4.26?lines["deed.offer"]:t<7.14?lines["deed.answer"]:t<7.72?"":lines["deed.decline"],
        blackout:ease(t,end-.72,end),done:t>=end};
    },
  };
}

export function createLastCustomer(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp}=stage;
  buildWorld(scene);
  scene.lights[0].intensity=.14;
  scene.fogDensity=.062;scene.fogColor.set(.21,.17,.14);
  const {wood,woodEdge,iron}=shopFinish(scene);
  const ruin=new Stonework(scene,"ruin"),thread=metal(scene,"silk","#abaaa0");
  for(const s of [-1,1]){
    const rack=new TransformNode("broken-shelf",scene);
    rack.position.set(s*4.97,-.21,1);rack.rotation.z=s*.27;rack.rotation.y=s>0?Math.PI:0;
    dressShelf(scene,rack);
    for(let j=0;j<8;j++){
      ruin.block(wood,s*(1.69+.38*j),.063,.6+3*Math.sin(j),.13,.09,1.8).rotation.y=j*2.7;
      const x=s*2.8;
      const points=Array.from({length:10},(_,i)=>{
        const angle=i*Math.PI/18;
        return new Vector3(x+s*(j*.44)*Math.cos(angle),3.94-j*.39*Math.sin(angle),4.75-.28*Math.sin(i*.35));
      });
      if(j>0)ruin.add(MeshBuilder.CreateTube("silk",{path:points,radius:.008,tessellation:4},scene),thread,0,0,0);
      ruin.add(MeshBuilder.CreateTube("silk",{path:[new Vector3(x,3.94,4.75),points[9-j]],radius:.009,tessellation:4},scene),thread,0,0,0);
    }
  }
  ruin.block(woodEdge,0,.39,4.63,.93,.16,.92);
  ruin.block(wood,0,.89,5,.94,1.36,.14);
  for(const x of [-.39,.39])ruin.block(iron,x,.23,4.46,.093,.51,.094);
  ruin.finish();
  // Keep the key ahead of distant wall torches in the material light budget.
  const key=lamp(-.68,1.93,3.04,"#ffd49e",1.58,4.3);
  key.renderPriority=2;
  const rim=lamp(.89,2.1,5.51,"#a4baff",1.25,3.1);
  rim.renderPriority=1;
  contact(scene,0,.014,4.68,2.42,1.81);
  const dust=flecks(scene,"centuries",112,["#bd976e","#ecc693","#a59c9c"]);
  const sounds=scoreEffects(context.sfx,[[1.48,"timber-strain"],[4.2,"hero-step"],[5.13,"hero-step"]]);
  const elder=createTettelVisual(scene,"old-tettel");
  let ready=false;
  void elder.ready.then(ok=>{
    ready=true;
    if(scene.isDisposed)return;
    elder.root.setEnabled(ok);
    for(const mesh of elder.root.getChildMeshes())if(mesh.material){
      const mat=mesh.material.clone("old-apron");
      if(mat&&"albedoColor" in mat){
        Object.assign(mat,{metallic:0,roughness:.97,albedoColor:new Color3(.64,.66,.72),
          emissiveColor:new Color3(.064,.061,.059)});
        mesh.material=mat;
      }
    }
  });
  // The same flower he wears in the shop, only if this campaign earned it.
  const pin=displayKeepsakes(scene);
  let pinned=false;
  const aisleWalk=aisle(lens,1.13,2.35),heading=lens.rotation.clone();
  let time=0;
  function pose(clock:number,t:number){
    const rise=ease(t,1.18,3.63),step=ease(t,3.79,6.78),hug=ease(t,5.59,7.15);
    elder.root.position.set(0,.31*(1-rise),4.39-.37*rise-.69*step);
    elder.root.rotation.set(.11-.21*ease(t,0,1.46)+.055*step,Math.PI,0);
    elder.root.scaling.set(1,.76+.21*rise,1);
    elder.animate(step>0&&step<.92?"move":"idle",clock,step*.69,null,Infinity,0,.1,"player",false,hug);
    key.position.z=3.04-1.11*step;
    for(let i=0;i<112;i++){
      const y=(i*.618+clock*.027)%1;
      const r=(.003+.004*Math.cos(i+clock*.47)**2)*Math.sin(y*Math.PI);
      dust.put(i,1.85*Math.sin(i*94)+.21*Math.sin(clock*.65+i)-.41*y,.09+3.68*y,1.33+i%33*.116,r,r,.003);
    }
    dust.flush();
  }
  return {
    castReady:()=>ready,
    walk(dt){
      if(ready&&!pinned){
        pin((context.state.escapeKeepsakes??0)&FORGET_ME_NOT,()=>elder);
        pinned=true;
      }
      time+=dt;pose(time,0);heading.copyFrom(lens.rotation);return aisleWalk.walk();
    },
    finish(t,reduced){
      sounds(t);pose(time+t,t);
      const q=ease(t,0,1.59),stepToHim=ease(t,3.8,5.5),hug=ease(t,5.56,7.42);
      lens.position.x=aisleWalk.start.x*(1-q)-.26*hug;lens.position.y=aisleWalk.start.y-.12*stepToHim-.11*hug;
      lens.rotation.set(heading.x*(1-q)+q*(.34-.18*ease(t,1.4,3.45)+.14*stepToHim+.17*hug),
        Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q),reduced?0:-.12*hug);
      return {phase:t<5.6?"recognition":"embrace",caption:t<2.82?"Tettel?":
        t<6.24?"How long have you been here, little bastard?":"",blackout:ease(t,7.58,9.34),done:t>=10.26};
    },
    dispose(){elder.dispose();},
  };
}
