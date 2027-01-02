import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Scene} from "@babylonjs/core/scene";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {brazier,aura,contact,metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";
import {cottage} from "./escapeCottage.ts";
import {buildHighlands} from "./highlands.ts";
import {visionSky} from "./escapeFields.ts";
import {mountainPass} from "./escapePines.ts";
import {dialogue} from "./escapeDialogue.ts";
import {gildedSign,glass} from "./escapeUnderworld.ts";
import {ease} from "./escapeJourney.ts";
import {scoreEffects,type EscapeStage,type EscapeContext,type EscapeStory} from "./escapeStage.ts";

export function createBoot(stage:EscapeStage,{sfx}:EscapeContext):EscapeStory{
  const {scene,lens}=stage;
  const {woodEdge,gold,iron,bronze}=shopFinish(scene);
  const wood=new TransformNode("woodland",scene);
  const snow=mountainPass(wood,false),clouds=visionSky(stage,wood,false,true);
  const cabin=cottage(stage,13,true);
  scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=.049;
  scene.clearColor.set(.36,.44,.58,1);scene.fogColor=new Color3(.36,.44,.58);
  const prints=new Stonework(scene,"one-left-foot");
  const sole=metal(scene,"sole","#475061");
  // Windblown drifts across the far end of the lane, beyond the footprints.
  for(let i=0;i<7;i++){
    const drift=MeshBuilder.CreateIcoSphere("drift",{radiusX:4,radiusY:1.28+i*.38,radiusZ:3.64,subdivisions:3,flat:false},scene);
    prints.add(drift,snow,(i%3-1)*3.1,-.38,-17-i*1.53);
  }
  for(let i=0;i<18;i++){
    const x=.29*Math.sin(i*.48),z=.62*i+.83;
    prints.block(sole,x,.004,z,.117,.006,.107).rotation.y=-.12;
    prints.drum(sole,x-.026,.006,z+.163,.153,.008,.153,12).scaling.z=1.38;
    for(let j=0;j<3;j++)prints.block(snow,x-.025,.013,z+.12+j*.052,.161,.006,.014);
  }
  prints.block(woodEdge,.04,.48,14.14,3.3,.96,.96);
  prints.block(woodEdge,0,.98,14.14,3.65,.079,1.08);
  const flicker=brazier(scene,prints,iron,-1.69,1.12,15.16,false);
  prints.finish();
  const flakes=new TransformNode("flurries",scene),flurry=new Stonework(scene,"flurry");
  const frost=glass(scene,"#d6edff");
  for(let i=0;i<320;i++){
    const x=Math.sin(47*i)*4,z=6+8*Math.cos(23.37*i);
    for(let j=0;j<2;j++)flurry.block(frost,x,(i*.411%6)+6*j,z,.018,.024,.015);
  }
  flurry.finish(flakes);
  function boot(name:string,x:number,z:number,scale:number,shade:string){
    const leather=metal(scene,name,shade,.15);
    const root=new TransformNode(name,scene),shoe=new Stonework(scene,name);
    root.position.set(x,1.022,z);root.scaling.setAll(scale);
    shoe.drum(leather,0,.37,0,.255,.51,.306);
    shoe.drum(woodEdge,0,.61,0,.34,.11,.364);
    shoe.drum(sole,0,.672,0,.282,.01);
    shoe.add(MeshBuilder.CreateSphere("toe",{diameterX:.32,diameterY:.25,diameterZ:.55},scene),leather,0,.158,-.123);
    shoe.block(iron,0,.048,-.116,.3,.06,.474);
    shoe.drum(woodEdge,0,.286,0,.301,.076);
    shoe.block(gold,0,.294,-.153,.089,.073,.021);
    for(let i=0;i<4;i++)shoe.block(bronze,0,.361+i*.048,-.146,.09,.019,.016).rotation.z=i%2?.39:-.39;
    shoe.finish(root);return root;
  }
  const free=boot("emancipated-boot",-.77,14.22,1.18,"#692f19");
  const partner=boot("wife",.77,14.22,.95,"#a33336");
  const children=[boot("little-left",.18,13.89,.57,"#9c5f22"),boot("little-right",.47,13.93,.48,"#884829")];
  const drapes=[-1,1].map(s=>{
    const rod=new TransformNode("drape",scene),folds=new Stonework(scene,"curtain");
    const velvet=metal(scene,"wine","#8d1c26",.04);
    rod.position.set(s*1.67,1.5,12.85);
    for(let i=0;i<19;i++)folds.drum(velvet,-s*(i+.48)*.09,0,.025*Math.sin(i*3),.15,1.58,.11);
    folds.finish(rod);return rod;
  });
  const voice=dialogue(sfx,["boot"]);
  const start=lens.position.clone(),heading=lens.rotation.clone();
  let time=0,knock=false;
  const hops=scoreEffects(sfx,[[1.61,"hero-step"],[1.99,"hero-step"],[2.68,"hero-step"]]);
  function pose(t:number){
    hops(t);clouds(time+t);cabin.update(time+t);flicker(time+t);
    flakes.position.set(.56*Math.sin((time+t)*.62),-((time+t)*.78%6),0);
    partner.rotation.y=-.51+.69*ease(t,.41,1);
    children.forEach((c,i)=>c.position.y=1.02+.061*Math.max(0,Math.sin((time+t)*6+i)));
    free.rotation.y=.72*(1-ease(t,0,.79))-.38*ease(t,2.1,2.68);
    free.position.z=14.22-.31*ease(t,1.07,2.68);
    free.position.y=1.03+.111*Math.abs(Math.sin(3*Math.PI*ease(t,1.07,2.68)));
    free.position.x=-.77+.52*ease(t,1.07,2.68);
    free.rotation.z=.21*Math.sin(t*5)*ease(t,1,1.27)*(1-ease(t,2.27,2.65));
    drapes.forEach(d=>d.scaling.x=.081+.919*ease(t,3.21,4.98));
    voice.update(t>5.34?"boot":undefined);
  }
  return {
    walk(dt){
      time+=dt;pose(0);
      const p=lens.position;
      p.x=Math.max(-1.43,Math.min(1.43,p.x));p.z=Math.max(-1,Math.min(11.98,p.z));
      start.copyFrom(p);heading.copyFrom(lens.rotation);return knock?0:-1;
    },
    interact(){if(lens.position.z<10.55||knock)return false;knock=true;sfx.play("cottage-knock");return true;},
    caption:()=>lens.position.z>=10.55?"Knock on the window   ·   E":time<4?"One set of footprints. All left.":"",
    finish(t){
      pose(t);
      const q=ease(t,0,1.35);
      lens.position.set(start.x*(1-q),1.7-.18*q,start.z+(11.52-start.z)*q);
      lens.rotation.set(heading.x*(1-q)+.075*q,Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q),0);
      return {phase:t<3.21?"family":"drapes",caption:t>5.54&&t<8.76?"Good for you, you little bastard.":"",
        blackout:ease(t,8.35,9.23),done:t>9.24};
    },dispose:voice.dispose,
  };
}

export function createPenny(stage:EscapeStage,{sfx}:EscapeContext):EscapeStory{
  const {scene,lens,surface,lamp}=stage;
  const {floor,iron,bronze,gold,woodEdge}=shopFinish(scene);
  const gate=createThresholdDoor(scene,"toll",0,6);
  const hall=new Stonework(scene,"toll-house");
  surface(0,-.16,7,9,.32,23,floor);surface(0,5.5,7,9,.33,23);surface(0,2.71,-4,9,5.6,.24);
  surface(0,4.44,6,9,1.94,.39);
  for(const s of [-1,1]){
    surface(s*2.88,1.86,6,3.29,3.82,.38);
    surface(s*4.43,2.65,7,.35,5.6,23);
    for(let i=0;i<5;i++){
      const z=4*i-1;
      hall.drum(iron,s*3.23,2.57,z,.65,5.35,.49);
      for(const h of [.3,4.97,1.8])hall.drum(gold,s*3.23,h,z,.83,.14);
    }
  }
  const horizon=buildHighlands(scene,17,"portal");
  for(const s of [-1,1]){
    surface(3.24*s,2.7,17,2.63,5.6,.72);
    hall.drum(iron,s*1.94,2.45,16.56,.54,4.9,.45);
    for(const h of [.19,4.47])hall.drum(gold,s*1.94,h,16.56,.63,.17);
  }
  surface(0,5,17,4,1.24,.72);
  aura(scene,0,2.2,16.53,"#ffe9a1",8,.37);
  gildedSign(scene,1.67,2.18,4.71,1.51,"FREEDOM","Exact change only");
  hall.block(woodEdge,1.67,2.18,4.8,1.56,.43,.14);
  for(const s of [-1,1])hall.drum(bronze,1.53+s*.26,1.81,4.8,.062,.36);
  hall.block(woodEdge,1.53,.61,4.82,.66,1.28,.6);
  hall.block(iron,1.53,1.39,4.82,.76,.44,.74);
  const indicator=glass(scene,"#ffc558");
  for(const height of [.09,1.16,1.63])hall.block(bronze,1.53,height,4.82,.82,.078,.79);
  for(const side of [-1,1]){
    hall.block(bronze,1.53+side*.28,.63,4.51,.045,1.08,.05);
    for(const y of [1.28,1.52])hall.drum(gold,1.53+side*.312,y,4.43,.054,.06).rotation.x=1.57;
  }
  hall.block(gold,1.53,1.45,4.448,.47,.13,.024);
  hall.block(indicator,1.53,1.265,4.431,.14,.037,.04);
  hall.drum(iron,1.53,.81,4.475,.43,.09).rotation.x=1.57;
  hall.ring(gold,1.53,.81,4.413,.414,.027);
  const dial=new TransformNode("turnstile",scene),wheel=new Stonework(scene,"brass-dial");
  dial.position.set(1.53,.81,4.38);
  for(let i=0;i<4;i++)wheel.block(bronze,0,0,0,.37,.025,.048).rotation.z=i*Math.PI/4;
  wheel.drum(indicator,0,0,0,.084,.085).rotation.x=1.57;
  wheel.finish(dial);
  // A return chute on the far side of the door. The coin comes out
  // here even if the player has already started backing away.
  hall.block(iron,1.53,1.18,6.21,.54,.51,.22);
  hall.block(woodEdge,1.53,1.16,6.34,.38,.32,.052);
  hall.block(bronze,1.53,.98,6.39,.57,.07,.45);
  hall.ring(gold,0,.009,7.23,.54,.026).rotation.x=0;
  hall.block(iron,1.53,1.45,4.434,.38,.07,.031);
  hall.finish();lamp(0,2.7,3,"#ffb95a",2.9,6);lamp(0,3.3,12,"#ffd283",3.7,11);
  const coin=new TransformNode("change",scene),mint=new Stonework(scene,"penny");
  const copper=metal(scene,"worn-copper","#994927",.16);
  mint.drum(copper,0,0,0,1,.082,1,32);
  for(const side of [-1,1]){
    mint.ring(bronze,0,.045*side,0,.86,.036).rotation.x=0;
    mint.block(bronze,0,.048*side,0,.089,.036,.51);
    mint.block(bronze,0,.048*side,.25,.32,.036,.052);
    mint.block(bronze,-.081,.048*side,-.21,.19,.036,.048).rotation.y=.52;
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10;
      mint.drum(bronze,.36*Math.sin(a),side*.043,.36*Math.cos(a),.024,.012,.024,6);
    }
  }
  for(let i=0;i<32;i++){
    const a=2*Math.PI*i/32;
    mint.block(bronze,.479*Math.sin(a),0,.479*Math.cos(a),.024,.095,.03).rotation.y=a;
  }
  const face=new TransformNode("obverse",scene);
  face.parent=coin;face.rotation.x=1.571;mint.finish(face);
  coin.scaling.setAll(.18);coin.setEnabled(false);
  const shadow=contact(scene,0,.008,7.23,.46,.31,.89);
  shadow.setEnabled(false);
  const voice=dialogue(sfx,["penny"]);
  const highlight=lamp(0,.66,6,"#ffb030",1.3,2);
  const start=lens.position.clone(),heading=lens.rotation.clone();
  let paid=-1,collect=false,time=0;
  const payment=scoreEffects(sfx,[[.39,"register-cash"],[1.32,"copper-roll"]]);
  const cues=scoreEffects(sfx,[[.3,"register-cash"],[1.47,"copper-roll"],[2.62,"curse-impact"]]);
  return {
    walk(dt){
      const p=lens.position;
      time+=dt;horizon(time);
      if(paid>=0)paid+=dt;
      const open=ease(paid,.35,1.61);
      gate.pose(open);
      p.z=Math.max(-2,Math.min(open<1?4.92:12.5,p.z));
      p.x=Math.max(-.79,Math.min(.79,p.x));
      payment(paid);
      dial.rotation.z=-open*Math.PI*1.25;
      indicator.emissiveColor.set(1-.84*open,.37+.47*open,.046+.48*open);
      const insert=ease(paid,0,.39),toss=ease(paid,.65,1.32);
      coin.setEnabled(paid>=0&&(paid<.39||paid>=.65));
      if(paid<.65){
        coin.position.set(1.53*insert+(p.x+.17)*(1-insert),1.36+.09*insert,(p.z+.46)*(1-insert)+4.5*insert);
        coin.rotation.x=insert*Math.PI/2;
      }else{
        const age=Math.max(0,paid-1.32),bounce=.14*Math.exp(-age*5)*Math.abs(Math.sin(age*15));
        coin.position.set(1.53*(1-toss),1.17-1.077*toss+.39*Math.sin(toss*Math.PI)+bounce,6.34+.89*toss);
        coin.rotation.set(0,.35*Math.sin(6*age)*Math.exp(-age*2),Math.PI*2*toss);
        shadow.setEnabled(true);shadow.position.x=coin.position.x;shadow.position.z=coin.position.z;
      }
      highlight.intensity=paid<0?0:.67;highlight.position.copyFrom(coin.position);highlight.position.z-=.36;
      start.copyFrom(p);heading.copyFrom(lens.rotation);
      return collect?1:p.z>=12.5?0:-1;
    },
    interact(){
      if(paid<0&&lens.position.z>=3.3){paid=0;sfx.play("portal-lock");return true;}
      if(paid>=1.35&&Math.abs(lens.position.z-7.23)<2.57){collect=true;return true;}
      return false;
    },
    caption(){
      if(paid<0)return lens.position.z<3.3?"Freedom. One penny.":"Pay the toll   ·   E";
      if(paid<1.36)return "";
      if(lens.position.z<4.67)return "The gate is open.";
      return lens.position.z>9.78?"Keep the bloody change.":"Take the change   ·   E";
    },
    finish(t,reduced){
      horizon(time+t);
      const crush=ease(t,1.74,2.71),q=ease(t,0,.98);
      const size=.18+(collect?4.42:6.42)*ease(t,.4,2.21);
      coin.scaling.setAll(size);
      coin.rotation.y=(collect?0:Math.PI)*q;
      coin.rotation.z=(collect?1:-1)*t*2.39;
      const sign=collect&&start.z<=7.23?1:-1;
      coin.position.set(0,size*.51-.7*crush,7.23*(1-q)+(start.z+sign*(4*(1-crush)+.28))*q);
      shadow.position.z=coin.position.z;shadow.scaling.setAll(size/.18);
      highlight.intensity=.67-.46*q;
      highlight.position.set(0,1.71,coin.position.z-sign*.73);
      const yaw=Math.atan2(-start.x,sign*4)-heading.y;
      lens.rotation.set(heading.x*(1-q)+(.24-.37*crush)*q,
        heading.y+Math.atan2(Math.sin(yaw),Math.cos(yaw))*q,0);
      lens.position.y=1.7-(reduced?0:1.41)*crush;
      gate.pose(collect?1:1-q);cues(t);voice.update(t>3.32?"penny":undefined);
      return {phase:collect?"refund":"pursuit",caption:t<2.5?collect?"Oh, that’s quite a lot of change.":"It’s following me.":
        t>3.48?"I should’ve asked for a receipt.":"",flashColor:t<2.8?"#ffd692":"#110908",blackout:ease(t,2.48,2.74),done:t>6.67};
    },dispose:voice.dispose,
  };
}
