import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Scene} from "@babylonjs/core/scene";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {brazier,aura,contact,metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {escapeCast,escapeTettel,joss,neighbours} from "./escapeCast.ts";
import {cottage} from "./escapeCottage.ts";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {visionSky} from "./escapeFields.ts";
import {mountainPass} from "./escapePines.ts";
import {dialogue,thresholdLines as lines} from "./escapeDialogue.ts";
import {noticeBoard,glass} from "./escapeUnderworld.ts";
import {ease} from "./escapeJourney.ts";
import {scoreEffects,type EscapeStage,type EscapeContext,type EscapeStory} from "./escapeStage.ts";

export function createBoot(stage:EscapeStage,{sfx}:EscapeContext):EscapeStory{
  const {scene,lens}=stage;
  const {woodEdge,gold,iron,bronze}=shopFinish(scene);
  const wood=new TransformNode("woodland",scene);
  const snow=mountainPass(wood,false),clouds=visionSky(stage,wood,true);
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

/** A Dutch auction. The only money in the room belongs to the stage. */
export function createPenny(stage:EscapeStage,{sfx,state}:EscapeContext):EscapeStory{
  const {scene,lens,surface,lamp}=stage;
  const {floor,iron,bronze,gold,woodEdge,wood}=shopFinish(scene);
  const hall=new Stonework(scene,"auction-house");
  const velvet=metal(scene,"velvet","#661a32"),linen=metal(scene,"lot-number","#d9ba84");
  scene.lights[0].intensity=.41;
  surface(0,-.16,3,10,.32,13,floor);surface(0,5.5,3,10,.33,13);
  surface(0,2.71,-3.22,10,5.6,.24);surface(0,2.71,9.3,10,5.6,.24);
  hall.block(velvet,0,.009,1.03,1.95,.016,7.88);
  const flames:ReturnType<typeof brazier>[]=[];
  for(const s of [-1,1]){
    surface(s*4.83,2.65,3,.35,5.6,13);
    hall.block(gold,s*.87,.021,1.03,.024,.008,7.88);
    for(let i=0;i<4;i++){
      const z=3*i-1.6;
      hall.drum(iron,s*4.21,2.57,z,.65,5.35,.49);
      for(const h of [.3,4.97,1.8])hall.drum(gold,s*4.21,h,z,.83,.14);
      hall.block(woodEdge,s*3.47,4.7,z,.32,2.64,.31).rotation.z=s*.85;
    }
    for(let i=0;i<2;i++){
      const x=s*(2.08+i*1.12);
      hall.block(wood,x,.13+i*.22,4.12,1.16,.26+i*.44,5.65);
      hall.block(woodEdge,x-s*.56,.49+i*.44,4.12,.08,.51,5.65);
      hall.block(gold,x-s*.56,.78+i*.44,4.12,.13,.06,5.72);
    }
    hall.drum(iron,s*3.21,.84,7.91,.73,1.67,.56);
    flames.push(brazier(scene,hall,iron,s*3.21,1.93,7.91));
    for(let i=0;i<8;i++)hall.drum(velvet,s*(.22+i*.43),2.74,8.94+.14*(i%2),.59,5.37,.64);
    hall.block(bronze,s*2.08,4.56,8.23,.04,1.88,.04);
  }
  hall.block(woodEdge,0,.24,7.29,2.83,.48,2.82);
  hall.block(wood,0,.97,6.32,1.96,1.08,.56);
  hall.block(woodEdge,0,1.55,6.32,2.1,.081,.79);
  hall.block(velvet,0,.97,6.02,1.47,1.09,.046);
  for(const x of [-.67,.67])hall.block(gold,x,.99,5.99,.033,1.13,.027);
  hall.ring(gold,0,1.13,5.975,.52,.034);
  hall.block(linen,0,1.13,5.98,.2,.2,.03).rotation.z=Math.PI/4;
  const board=noticeBoard(scene,0,3.21,8.19,4.66,"lot-16");
  hall.block(woodEdge,0,.53,4.29,1.02,1.06,.64);
  hall.block(wood,0,1.06,4.29,1.16,.09,.75);
  hall.block(velvet,0,1.111,4.29,1.08,.012,.67);
  for(const y of [.08,.91])hall.block(bronze,0,y,4.29,1.08,.077,.69);
  for(const s of [-1,1])hall.block(gold,s*.39,.51,3.962,.032,.81,.032);
  hall.ring(bronze,0,.5,3.939,.42,.04);
  hall.drum(iron,.21,1.153,4.29,.34,.075);
  hall.drum(gold,.21,1.2,4.29,.322,.032);
  hall.add(MeshBuilder.CreateSphere("bell",{diameter:.3,slice:.5},scene),bronze,.21,1.211,4.29);
  const button=MeshBuilder.CreateCylinder("bell-button",{diameter:.091,height:.081},scene);
  button.material=gold;button.position.set(.21,1.395,4.29);
  hall.drum(bronze,.51,1.62,6.22,.33,.06);
  // The bell and the gavel share a brass escapement.
  for(const z of [6.15,6.29])hall.block(bronze,.03,1.67,z,.09,.19,.048);
  hall.drum(gold,.03,1.74,6.22,.067,.21).rotation.x=Math.PI/2;
  const hammer=new TransformNode("gavel",scene),gavel=new Stonework(scene,"hammer");
  hammer.position.set(.03,1.74,6.22);
  gavel.drum(woodEdge,.22,0,0,.049,.52).rotation.z=Math.PI/2;
  gavel.drum(wood,.48,0,0,.145,.207);
  for(const h of [-.066,.066])gavel.drum(gold,.48,h,0,.16,.022);
  gavel.finish(hammer);
  hall.finish();contact(scene,0,.027,4.19,1.71,1.24,.88);
  lamp(0,2.84,3.29,"#ffbe74",2.09,5.53);
  lamp(-.86,2.24,5.41,"#ffc794",1.33,4.02);
  lamp(2.42,2.76,6.83,"#afb9ff",1.73,5.11);
  lamp(0,3.35,7.85,"#ffc380",1.83,4.8);
  aura(scene,-.21,1.139,4.23,"#ff9b37",.39,.4);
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
  coin.scaling.setAll(.147);coin.position.set(-.21,1.128,4.23);coin.rotation.x=-Math.PI/2;

  const cast=escapeCast(scene,"auction",[joss,...neighbours(state,5)]);
  const seats:[number,number,number][]=[[0,.48,6.94],[-1.78,.26,6.36],[1.97,.26,3.63],[-3.13,.7,3.56],[3.17,.7,5.38],[-2.08,.26,2.41]];
  cast.roots.forEach((root,i)=>root.position.set(...seats[i]));
  const {worker,castReady}=escapeTettel(scene,"silent-bidder");
  worker.root.position.set(1.87,.26,6.25);
  worker.root.rotation.y=Math.PI+.55;
  const hood=new TransformNode("bidder-hood",scene),cloak=new Stonework(scene,"mourning-cloak");
  const wool=metal(scene,"disguise","#231e30");
  cloak.add(MeshBuilder.CreateSphere("cowl",{diameterX:.83,diameterY:.92,diameterZ:.92},scene),wool,0,.08,0);
  cloak.drum(wool,0,-.21,0,.98,.53,.76,16);
  cloak.drum(wool,0,.47,.12,.66,.55,.045,12).rotation.x=.38;
  for(let i=0;i<12;i++){
    const a=2*Math.PI*i/12;
    const seam=cloak.drum(wool,.418*Math.sin(a),-.206,.418*Math.cos(a),.149,.506,.083,8);
    seam.rotation.z=.21*Math.sin(a);seam.rotation.x=-.21*Math.cos(a);
  }
  cloak.drum(bronze,0,.024,0,.954,.03,.952,24);
  cloak.drum(bronze,0,-.46,0,1.1,.032,1.091,24);
  cloak.finish(hood);
  const p=lens.position,heading=lens.rotation.clone(),start=p.clone(),point=new Vector3();
  const prices=["100 GOLD","50 GOLD","10 GOLD","1 GOLD","1 COPPER"];
  const firstAsk=7.6,interval=1.36,lastAsk=firstAsk+(prices.length-1)*interval,close=lastAsk+7;
  const sales=scoreEffects(sfx,prices.map((_,i)=>[firstAsk+interval*i,"auction-bell"]));
  const sold=scoreEffects(sfx,[[2.42,"seal-stamp"],[2.62,"register-cash"]]);
  let time=0,age=-1,buyer=-1;
  function facing(){
    const a=lens.rotation.y;
    return p.z>=2.74&&Math.cos(a-Math.atan2(-p.x,4.29-p.z))>.79&&Math.abs(lens.rotation.x)<.98;
  }
  // Babylon applies sampled animation groups just before the scene
  // renders. Point afterwards so even the idle fallback identifies Galvik.
  scene.onAfterAnimationsObservable.add(()=>{
    cast.pointAt(1,p,ease(age,5.12,5.86)*(1-ease(age,6.99,firstAsk)));
  });
  function stageLot(clock:number,t=-1){
    const self=buyer===1,raise=self?0:ease(t,.06,1.12);
    const reveal=ease(t,3.22,4.64)*raise;
    const pointAt=ease(age,4.46,5.8),auction=age>=firstAsk;
    const talking=age>=0&&(t<0?age<4.2||auction&&age<lastAsk+2.02:t>=2.42&&t<5.13);
    const price=prices.reduce((n,_,i)=>age>=firstAsk+i*interval?i:n,-1);
    board.write(t>=2.42?"SOLD":price<0?"LOT XVI":prices[price],
      t>=2.42?self?"To Mr Galvik":"To the gentleman in the back":age<0?"Ring for service":"One shopkeeper");
    for(const glow of flames)glow(clock);
    button.position.y=1.395-.059*(ease(age,0,.09)-ease(age,.09,.27));
    hammer.rotation.z=.029+.93*(ease(t,1.4,2.1)-ease(t,2.23,2.42));
    for(const [i,root] of cast.roots.entries()){
      const {x,z}=root.position;
      const turn=i===0?1:pointAt;
      const targetX=p.x*turn,targetZ=6.9+(p.z-6.9)*turn;
      root.rotation.y=Math.atan2(targetX-x,targetZ-z);
      const gesture=i===1&&age>4.5&&age<7.6;
      const actor=cast.pose(i,gesture?"dungeon.party.gesture":i===0&&talking?"shop.conversation":"hero.idle",
        gesture?(age-4.5)/3.1:(clock*.42+i*.17)%1,
        {time:clock,worldTarget:[targetX,1.7,targetZ],speech:i===0&&talking?"speaker":"silent"});
      if(actor)actor.headPivot.rotation.x=.047*Math.sin(clock*(i===0&&talking?7:2)+i);
    }
    worker.animate("idle",clock);worker.wave(raise*(1-ease(t,4.81,5.98)),.15*Math.sin(clock*4));
    hood.position.set(1.78+.39*reveal,1.57-.69*reveal,6.09+.59*reveal);
    hood.rotation.x=1.67*reveal;hood.setEnabled(reveal<1);
    const lift=self?ease(t,.44,1.31):0;
    point.set(-.16-.05*(1-lift),1.128+lift*.49,4.23-.31*lift);
    coin.position.copyFrom(point);coin.rotation.x=-Math.PI/2+lift*1.36;
  }
  return {
    castReady:(expired)=>cast.ready(expired)&&castReady(expired),
    get merchantView(){return buyer===1?{contact:{point,amount:ease(point.y,1.13,1.43)}}:undefined;},
    walk(dt){
      time+=dt;
      p.x=Math.max(-.93,Math.min(.93,p.x));p.z=Math.max(-2,Math.min(3.04,p.z));
      if(age>=0){
        age+=dt;sales(age);
        if(age>=close&&buyer<0)buyer=0;
      }
      if(buyer>=0){heading.copyFrom(lens.rotation);start.copyFrom(p);}
      stageLot(time);
      return buyer;
    },
    interact(){
      if(buyer>=0||!facing())return false;
      if(age<0){age=0;sfx.play("auction-bell");return true;}
      if(age<lastAsk||age>=close)return false;
      buyer=1;sfx.play("copper-roll");return true;
    },
    caption(){
      if(age<0)return facing()?"Ring the bell   ·   E":lines["lot.enter"];
      if(age<4.2)return lines["lot.sale"];
      if(age<6.36)return lines["lot.who"];
      if(age<firstAsk)return lines["lot.me"];
      if(age<lastAsk)return lines["lot.price"];
      if(age<lastAsk+1.85)return lines["lot.last"];
      return (facing()?"Bid one penny   ·   E":"Return to the bell to bid")+"     /     Pass   ·   Wait";
    },
    finish(t){
      const self=buyer===1,focus=self?0:ease(t,2.54,4.58);
      const q=ease(t,0,1.2);
      p.set(start.x*(1-q)+focus*.78,1.7,start.z+(3.47-start.z)*q+focus*.92);
      lens.rotation.set(heading.x*(1-q)+.031*q,Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q)+focus*.52,0);
      sold(t);stageLot(time+t,t);
      const end=self?7.46:9.55;
      return {phase:self?"bid":"shift",caption:self?t<2.42?lines["lot.bid"]:lines["lot.sold"]:
        t<2.42?"":t<5.25?lines["lot.back"]:t<6.89?lines["lot.owner"]:lines["lot.shift"],
        blackout:ease(t,end-.83,end),done:t>=end};
    },
    dispose:()=>worker.dispose(),
  };
}
