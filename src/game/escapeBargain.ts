import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {aura,contact,metal,Stonework} from "./arenaDressing.ts";
import {shopFinish,dressShelf} from "./shopJoinery.ts";
import {buildWorld} from "./world.ts";
import {createTettelVisual} from "./tettelVisual.ts";
import {escapeCast} from "./escapeCast.ts";
import {displayKeepsakes} from "./escapeKeepsakes.ts";
import {flecks} from "./escapeFlecks.ts";
import {ease,FORGET_ME_NOT} from "./escapeJourney.ts";
import {aisle,scoreEffects,type EscapeStage,type EscapeStory,type EscapeContext} from "./escapeStage.ts";
import {gildedSign,glass} from "./escapeUnderworld.ts";

export function createReplacement({scene,lens,lamp,surface}:EscapeStage,context:EscapeContext):EscapeStory{
  const {woodEdge,wood,gold,iron,bronze,floor}=shopFinish(scene);
  const desk=new Stonework(scene,"office"),wax=metal(scene,"wax","#9d2032");
  const witness=escapeCast(scene,"notary",[{id:"deed-witness",name:"Joss Graves",role:"healer",
    equipment:{armor:"Ghoul Leather Vest",weapon:null}}]);
  const clerk=witness.roots[0];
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
  gildedSign(scene,0,3.45,8.28,4.16,"DEED OF RELEASE","One life in perpetuity");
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
  desk.drum(wax,.71,1.028,4.36,.196,.035,.16);
  desk.finish();
  const map=new DynamicTexture("contract",{width:1024,height:640},scene,true);
  const c=map.getContext() as CanvasRenderingContext2D;
  function write(progress:number){
    c.globalAlpha=1;c.fillStyle="#e9c98a";c.fillRect(0,0,1024,640);
    c.strokeStyle="#853517";c.lineWidth=7;c.strokeRect(22,22,980,596);
    c.fillStyle="#482310";c.textAlign="center";c.font="bold 60px Georgia";c.fillText("DEED OF RELEASE",512,116);
    c.font="italic 47px Georgia";c.fillText("One soul to take my place",512,202);
    c.fillRect(144,399,736,3);c.font="italic bold 118px Georgia";
    c.globalAlpha=1-progress;c.fillText("Tettel",512,352);
    c.globalAlpha=progress;c.fillStyle="#952111";c.fillText("Galvik",512,352);
    c.globalAlpha=1;c.font="bold 57px Georgia";c.fillText("REFUSE",268,542);c.fillText("SIGN",768,542);
    map.update();
  }
  write(0);
  const sheet=MeshBuilder.CreatePlane("release",{width:1.26,height:.79},scene);
  const paper=metal(scene,"paper","#fff6da");paper.diffuseTexture=map;paper.emissiveColor.set(.19,.16,.12);
  sheet.material=paper;sheet.position.set(0,1.283,4.52);sheet.rotation.x=.79;
  const choice=metal(scene,"selection","#ffac34");choice.emissiveColor.set(.59,.23,.02);
  const underline=MeshBuilder.CreateBox("selected",{width:.27,height:.022,depth:.014},scene);
  underline.material=choice;underline.parent=sheet;
  const heading=lens.rotation.clone(),start=lens.position.clone();
  let time=0,decision=-1;
  const binding=scoreEffects(context.sfx,[[1.15,"light-extinguished"],[3.29,"passing-bell"]]);
  function preside(t:number,speaking:boolean,bargain=0){
    const x=lens.position.x,z=lens.position.z;
    clerk.rotation.y=Math.PI-Math.atan2(x,5.96-z);
    const actor=witness.pose(0,speaking?"shop.conversation":"hero.idle",t*.43%1,
      {time:t,worldTarget:[x,lens.position.y,z],speech:speaking?"speaker":"silent",
        emotion:{emotion:"happy",intensity:.06+.74*bargain,sourceId:null}});
    if(actor)actor.headPivot.rotation.x=.066*Math.sin(t*(speaking?7:2));
    candles.forEach((light,i)=>light.intensity=(1.16+.065*Math.sin(t*7+i)+.048*Math.sin(t*11-i))*(1-.59*bargain));
    seal.diffuse.set(1-.21*bargain,.77-.47*bargain,.55+.45*bargain);
    seal.intensity=1+.39*bargain;
  }
  function selected(){
    const p=lens.position;
    if(p.z<2.58||Math.cos(lens.rotation.y)<.46)return -1;
    const x=p.x+(4.42-p.z)*Math.tan(lens.rotation.y);
    return Math.abs(x)>.98||Math.abs(x)<.08?-1:x>0?1:0;
  }
  return {
    castReady:witness.ready,
    walk(dt){
      time+=dt;preside(time,time<3);
      const p=lens.position;p.x=Math.max(-1.67,Math.min(1.67,p.x));p.z=Math.max(-1.84,Math.min(3.08,p.z));
      const side=selected();underline.setEnabled(side>=0);
      underline.position.set(side===1?.313:-.313,-.318,-.016);
      if(decision>=0){heading.copyFrom(lens.rotation);start.copyFrom(p);}
      return decision;
    },
    interact(){
      const side=selected();
      if(side<0||decision>=0)return false;
      decision=side;context.sfx.play("portal-lock");return true;
    },
    caption(){
      if(lens.position.z<2.58)return "“Give me a name, shopkeeper, and you may go.”";
      const i=selected();return i<0?"Tettel? You’ve already put his name on it.":i===1?"Sign   ·   E":"Refuse   ·   E";
    },
    finish(t){
      const q=ease(t,0,1.18),sign=decision===1;
      if(sign)binding(t);
      preside(time+t,sign&&t>3.5,sign?ease(t,1.15,3.29):0);
      underline.setEnabled(false);
      lens.position.set(start.x*(1-q),start.y,start.z+(3.14-start.z)*q);
      lens.rotation.set(heading.x*(1-q)+.34*q-.3*ease(t,3.4,4.6),
        Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q),0);
      if(sign&&t<3.41)write(ease(t,1.15,3.29));
      if(!sign)sheet.position.z=4.52+.76*ease(t,1.22,2.37);
      return {phase:sign?"signature":"refuse",caption:sign?
        t<3.52?"That’s not what I wrote.":"“It’s the name you’re willing to live with.”":
        "No. He’s done his time. Give it here.",blackout:ease(t,5.65,6.41),done:t>=6.42};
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
