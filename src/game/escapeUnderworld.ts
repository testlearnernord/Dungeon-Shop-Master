import {thresholdLines} from "./escapeDialogue.ts";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {Scene} from "@babylonjs/core/scene";
import {aura,metal,Stonework} from "./arenaDressing.ts";
import {flecks} from "./escapeFlecks.ts";
import {createRipplingWater} from "./cellarPondVisuals.ts";
import {ease} from "./escapeJourney.ts";
import {aisle,scoreEffects,type EscapeContext,type EscapeStage,type EscapeStory} from "./escapeStage.ts";
import {shopFinish} from "./shopJoinery.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {createGalvikBody} from "./galvikBody.ts";
import {createTettelVisual} from "./tettelVisual.ts";

export function gildedSign(scene:Scene,x:number,y:number,z:number,width:number,line:string,sub:string){
  const sign=noticeBoard(scene,x,y,z,width,line);
  sign.write(line,sub);
  return sign.panel;
}

/** Update price or verdict only on a change of wording, in world space. */
export function noticeBoard(scene:Scene,x:number,y:number,z:number,width:number,name:string){
  const map=new DynamicTexture(name,{width:1024,height:256},scene,true);
  const c=map.getContext() as CanvasRenderingContext2D;
  let last="";
  function write(line:string,sub:string){
    const key=line+"\n"+sub;
    if(last===key)return;
    last=key;
    c.fillStyle="#1d151b";c.fillRect(0,0,1024,256);
    c.strokeStyle="#b38852";c.lineWidth=7;c.strokeRect(7,7,1010,242);
    c.lineWidth=2;c.strokeRect(22,22,980,212);
    c.fillStyle="#f5d399";c.textAlign="center";c.font="bold 80px Georgia, serif";
    c.fillText(line,512,117,943);c.font="italic 55px Georgia, serif";c.fillText(sub,512,200,931);map.update();
  }
  const mat=metal(scene,"gilt-letters","#fff4da");mat.disableLighting=true;mat.emissiveTexture=map;
  const panel=MeshBuilder.CreatePlane(name,{width,height:width/4},scene);
  panel.position.set(x,y,z);panel.material=mat;
  return {panel,write};
}

/** Shared impression on the deed and the miniature returns slip. */
export function inkStamp(c:CanvasRenderingContext2D,x:number,y:number,width:number,label:string){
  c.save();c.translate(x,y);c.rotate(-.08);c.scale(width/498,width/498);
  c.strokeStyle=c.fillStyle="#922b1e";
  c.lineWidth=7;c.strokeRect(-249,-50,498,100);
  c.lineWidth=2;c.strokeRect(-239,-40,478,80);
  c.font="bold 46px Georgia, serif";c.textAlign="center";c.fillText(label,0,16,450);
  c.restore();
}
export function glass(scene:Scene,colour:string){
  const mat=metal(scene,"lit-glass",colour);
  mat.emissiveColor=Color3.FromHexString(colour);
  return mat;
}

/** A lantern ferry through the drowned vaults. Boarding is the trigger.
 * The far bank becomes legible only when the crossing is almost over. */
export function createFerry(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp,surface}=stage;
  const {wood,woodEdge,iron,bronze}=shopFinish(scene);
  const cold=glass(scene,"#78ffeb"),warm=glass(scene,"#ffcf6a");
  scene.fogMode=Scene.FOGMODE_LINEAR;
  scene.fogColor.set(.043,.115,.15);scene.fogStart=4;scene.fogEnd=22;
  scene.clearColor.set(.043,.115,.15,1);
  const water=MeshBuilder.CreateGround("the-undertow",{width:28,height:53},scene);
  water.position.set(0,-.52,15);
  const waves=createRipplingWater(scene,28,53);water.material=waves;
  const vault=new Stonework(scene,"drowned-arches");
  surface(0,8.52,15,28,.5,52);
  surface(0,3,-7,26,10,.5);
  for(const s of [-1,1]){
    surface(12*s,3,15,.5,12,52);
    for(let i=0;i<8;i++){
      const z=5*i-1;
      for(const row of [4.1,8.6]){
        const x=s*row;
        vault.drum(iron,x,2.1,z,1.31,6.6,1.05,10);
        for(const y of [.22,4.36,5.25])vault.drum(bronze,x,y,z,1.49,.18,1.51,10);
        vault.block(iron,x-s*1.52,6.83,z,.73,4.95,.89).rotation.z=s*.72;
        vault.drum(cold,x-s*.68,2.52,z,.23,1.02,.04,7);
        aura(scene,x-s*.83,2.32,z,"#53ffef",3.5,.65);
      }
    }
  }
  for(let i=0;i<15;i++)vault.block(wood,0,-.11,3.8-i*.52,2.65,.21,.507);
  for(const s of [-1,1])for(const z of [-2,1.5,3.8]){
    vault.drum(woodEdge,s*1.23,.02,z,.24,1.84,.22);
    vault.drum(bronze,s*1.23,.85,z,.26,.1);
    vault.drum(warm,s*1.23,1.03,z,.16,.29,.12);
    aura(scene,s*1.23,1.03,z,"#ffa333",1.58,.65);
  }
  // The shop name comes out of the mist, on the very door Galvik left.
  surface(0,-.45,35,16,.91,8);
  surface(0,4.2,33.6,24,9,.5);
  createThresholdDoor(scene,"other-bank",0,33.14);
  gildedSign(scene,0,4.46,33.04,4.7,"GALVIK’S SHOP","Arrivals · Staff entrance");
  lamp(0,3,31.2,"#f7be78",2.4,8);
  vault.finish();

  const boat=new TransformNode("last-ferry",scene),hull=new Stonework(scene,"ferry");
  for(let i=0;i<13;i++){
    const t=i/12,z=t*4.8-2.4,w=1.88-.87*Math.pow(t,4);
    hull.block(wood,0,-.138,z,w,.22,.393);
    for(const s of [-1,1]){
      const x=s*w*.5,y=.255*t*t;
      hull.block(woodEdge,x,y-.08,z,.155,.75,.41);
      hull.block(bronze,x,y+.31,z,.18,.05,.41);
    }
  }
  hull.block(woodEdge,0,.24,2.52,1.08,.64,.19);
  hull.drum(iron,-.55,.99,2.29,.061,1.91);
  hull.block(iron,-.72,1.89,2.29,.44,.062,.07);
  hull.drum(warm,-.87,1.55,2.29,.24,.46,.24,6);
  for(const y of [1.32,1.82])hull.drum(bronze,-.87,y,2.29,.36,.09,.26,6);
  hull.finish(boat);
  const glow=aura(scene,-.87,1.55,2.29,"#ffa134",2.8,.74);glow.parent=boat;
  lamp(-.88,1.36,2,"#ffc669",1.15,5).parent=boat;
  lamp(0,2.5,2,"#ffb65f",1.24,6);
  // Small votive rafts mark the route out of the mist. Their reflections
  // stay at water level as the hull rolls and the lanterns bob.
  const votives=new TransformNode("offerings",scene);
  const raft=new Stonework(scene,"floating-shrines");
  for(let i=0;i<12;i++){
    const x=(i%2?1:-1)*(2.38+.44*Math.sin(i*3.92)),z=5+i*2.15;
    raft.drum(woodEdge,x,-.46,z,.42,.18,.55,8);
    raft.drum(bronze,x,-.36,z,.57,.047,.55,8);
    raft.drum(warm,x,-.186,z,.23,.31,.16,6);
    raft.drum(iron,x,-.012,z,.29,.097,.14,6);
    aura(scene,x,-.18,z,"#ffaf56",1.82,.81).parent=votives;
  }
  raft.finish(votives);
  const glints=flecks(scene,"reflections",108,["#feb664","#ffe8a3","#b17b42"]);
  const foam=flecks(scene,"bow-wake",96,["#65b4bb","#3e828c","#a7dfe3"]);
  function river(t:number,speed:number){
    waves.setFloat("time",t);
    votives.position.y=.045*Math.sin(t*1.95);
    glow.visibility=.73+.07*Math.sin(t*5);
    for(let i=0;i<108;i++){
      const n=Math.floor(i/9),d=(i%9)/9;
      const x=(n%2?1:-1)*(2.38+.44*Math.sin(n*3.92)),z=5+n*2.15;
      glints.put(i,x+.14*Math.sin(i*44+t*2),-.508,z-.31-1.42*d,
        (.21+.13*Math.cos(i+t*2.1))*(1-d),0,.031);
    }
    glints.flush();
    foam.mesh.setEnabled(speed>0);
    if(speed<=0)return;
    for(let i=0;i<96;i++){
      const u=(i*.618+t*.68)%1,size=speed*Math.sin(Math.PI*u);
      const x=(i%2?1:-1)*(.68+2.35*u+.29*Math.sin(i*21));
      foam.put(i,x,-.509,boat.position.z+2.84-u*6,.15*size,0,.052*size);
    }
    foam.flush();
  }
  const walk=aisle(lens,.65,6.4);
  const heading=lens.rotation.clone();
  const sounds=scoreEffects(context.sfx,[[0,"passing-bell"],[.58,"water-rise"],[2.15,"timber-strain"],[4.2,"water-drain"],[7,"portal-lock"]]);
  let clock=0;
  boat.position.z=6.6;
  return {
    walk(dt){
      clock+=dt;river(clock,0);
      heading.copyFrom(lens.rotation);
      return walk.walk();
    },
    finish(t,reduced){
      sounds(t);
      const q=ease(t,0,1.26),distance=21.53*ease(t,.28,7.22);
      const roll=reduced?0:Math.sin(t*2.7)*.021;
      boat.rotation.z=roll;boat.position.set(0,roll*2,6.6+distance);
      river(clock+t,reduced?0:Math.sin(Math.PI*distance/21.53));
      lens.position.set(walk.start.x*(1-q),walk.start.y+(1.26-walk.start.y)*q+roll*2,walk.start.z+distance-.89*q);
      lens.rotation.set(heading.x*(1-q)-.14*ease(t,4.9,7),Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q),roll);
      const caption=t<3.65?thresholdLines["ferry.paid"]:t>6.04?thresholdLines["ferry.bank"]:"";
      return {phase:t<6?"crossing":"bank",caption,blackout:ease(t,8.15,8.95),done:t>=9};
    },
  };
}

/** A private funeral with a single, very patient mourner. */
export function createWake(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp,surface}=stage;
  const {wood,woodEdge,iron,bronze,gold}=shopFinish(scene);
  const hall=new Stonework(scene,"chapel"),wick=glass(scene,"#ffdc7f");
  const wax=metal(scene,"ivory","#efdaac",.025);
  const velvet=metal(scene,"mourning","#441336",.018);
  const pane=["#df4971","#b061d4","#4279d4","#f69b39"].map(v=>glass(scene,v));
  surface(0,-.16,6,13,.32,20,shopFinish(scene).floor);
  surface(0,4.6,6,13,.33,20);
  surface(0,2.22,13,13,5,.34);surface(0,2.22,-3,13,5,.34);
  hall.block(velvet,0,.01,3.6,2.03,.024,12);
  for(const s of [-1,1]){
    surface(6.28*s,2.25,5.25,.36,5,16.5);
    for(let i=0;i<5;i++){
      const z=1.51+i*1.48;
      hall.block(wood,s*3.48,.46,z,3.57,.14,.59);
      hall.block(woodEdge,s*3.48,.84,z-.29,3.58,.84,.12);
      for(const edge of [1.77,5.18]){
        hall.block(woodEdge,s*edge,.44,z,.18,.89,.64);
        hall.block(bronze,s*edge,.87,z,.22,.05,.66);
      }
    }
    hall.block(gold,s*.93,.026,3.6,.02,.014,12);
    for(let i=0;i<5;i++){
      const z=i*3;
      hall.drum(iron,s*5.61,2.2,z,.79,4.51,.64,10);
      hall.drum(bronze,s*5.61,3.85,z,.89,.13,.92);
      if(s===1)hall.block(woodEdge,0,4.23,z,12,.37,.45);
    }
  }
  // A rose window behind the coffin, set with alternating lancets.
  for(let i=0;i<32;i++){
    const a=2*Math.PI*i/32;
    const point=(r:number)=>[r*Math.sin(a),2.52+r*Math.cos(a)] as const;
    hall.block(pane[i%4],...point(1.13),12.69,.135,1.08,.07).rotation.z=-a;
    hall.block(pane[(i+2)%4],...point(1.8),12.69,.145,.145,.09).rotation.z=.785-a;
  }
  for(const r of [.51,1.14,3.45,3.93])hall.ring(gold,0,2.52,12.58,r,.083);
  aura(scene,0,2.58,12.44,"#b155cc",6,.68);
  // Project the same coloured lancets along the velvet aisle.
  const pattern=new DynamicTexture("rose-light",512,scene,true);
  const ctx=pattern.getContext() as CanvasRenderingContext2D;
  ctx.translate(256,256);ctx.shadowBlur=18;
  for(let i=0;i<32;i++){
    ctx.rotate(Math.PI/16);
    ctx.fillStyle=ctx.shadowColor=pane[i%4].emissiveColor.toHexString();
    ctx.beginPath();ctx.ellipse(0,142,8,79,0,0,2*Math.PI);ctx.fill();
  }
  pattern.hasAlpha=true;pattern.update();
  const cast=metal(scene,"cast-light","#ffffff",0);
  cast.disableLighting=true;cast.emissiveColor=Color3.White();cast.diffuseTexture=pattern;
  cast.useAlphaFromDiffuseTexture=true;cast.disableDepthWrite=true;
  const pool=MeshBuilder.CreateGround("rose-on-velvet",{width:2.13,height:5.54},scene);
  pool.material=cast;pool.position.set(0,.028,5.18);pool.visibility=.34;
  const candles:TransformNode[]=[];
  for(const s of [-1,1])for(let i=0;i<11;i++){
    const x=s*(i<7?1.31:1.75+(i-7)*.59),z=i<7?i*1.22+.6:9.75;
    const h=i<7?.38:1.03+(i%3)*.33;
    hall.drum(iron,x,h*.36,z,.14,h*.72,.073,8);
    hall.drum(gold,x,h*.72,z,.27,.078,.2,8);
    hall.drum(wax,x,h*.85,z,.12,h*.31,.11,8);
    const flame=MeshBuilder.CreateCylinder("candle",{height:.21,diameterTop:.008,diameterBottom:.092,tessellation:7},scene);
    flame.position.set(x,h+.1,z);flame.material=wick;candles.push(flame);
    aura(scene,0,0,0,"#ffb342",1.53,.81).parent=flame;
  }
  const front=lamp(0,2.5,3,"#ffad4e",1.43,8);
  const altar=lamp(0,2.63,8.3,"#ffbd73",1.36,7);
  lamp(0,3.65,11.86,"#b147ff",2.1,8);
  const smoke=flecks(scene,"snuffed-wicks",candles.length*5,["#948c95","#c4b8ad"]);
  smoke.mesh.setEnabled(false);
  let clock=0;
  function vigil(time:number,t:number,reduced:boolean){
    const rising=t>=1.46&&t<3.86&&!reduced;
    smoke.mesh.setEnabled(rising);
    for(const [i,flame] of candles.entries()){
      const age=t-1.46-(i%11)*.103;
      flame.setEnabled(age<0);
      flame.scaling.y=1+.088*Math.sin(i*24+time*8)+.052*Math.cos(time*11+i);
      flame.rotation.z=.116*Math.sin(time*5+i*31);
      if(!rising)continue;
      for(let j=0;j<5;j++){
        const a=Math.max(0,Math.min(1,age-.074*j)),r=.015*Math.sin(a*Math.PI);
        const {x,y,z}=flame.position;
        smoke.put(i*5+j,x+a*.1*Math.sin(i*37+a*5),y+.63*a,z,r,r*2,.002);
      }
    }
    if(rising)smoke.flush();
    front.intensity=1.28*(1-ease(t,1.47,2.15));
    altar.intensity=1.04-.84*ease(t,2.04,2.55);
    pool.visibility=.31+.23*ease(t,1.46,2.55);
  }
  const coffin=10.12;
  const guest=createTettelVisual(scene,"mourner");
  const seat=new Vector3(2.37,.68,4.59);
  guest.root.rotation.y=-1.24;
  let seated=false;
  void guest.ready.then(()=>{seated=true;});
  function attend(){
    if(!seated||guest.root.metadata.tripoStatus!=="ready")return;
    guest.sit(seat,lens.position,clock);
    guest.root.setEnabled(true);
  }
  const dead=createGalvikBody(scene,"galvik-at-rest",true);
  dead.root.position.set(.9,1.176,coffin);
  dead.root.rotation.set(-Math.PI/2,Math.PI/2,0);
  void dead.ready.then(()=>dead.pose({resting:true}));
  const candle=lamp(-.68,2.24,9.76,"#ffcc91",0,2.8);
  const lining=metal(scene,"coffin-lining","#261526",.022);
  hall.block(lining,0,.996,coffin,2.33,.16,1.16);
  hall.block(velvet,-.83,1.065,coffin,.39,.09,.63);
  for(const s of [-1,1]){
    hall.block(woodEdge,0,1.21,coffin+s*.61,2.45,.49,.1);
    hall.block(bronze,0,1.41,coffin+s*.668,2.46,.052,.04);
    hall.block(wood,s*1.18,1.2,coffin,.11,.5,1.24);
    hall.block(woodEdge,s*.95,.52,coffin,.36,1.02,1.23);
  }
  hall.finish();
  const lid=new TransformNode("coffin-lid",scene);
  lid.position.set(0,1.49,coffin+.66);
  const board=new Stonework(scene,"last-rites");
  board.block(wood,0,0,-.66,2.59,.11,1.42);
  for(const x of [-1.12,-.94,.94,1.12])board.block(bronze,x,0,-.66,.067,.15,1.43);
  board.finish(lid);
  gildedSign(scene,0,.91,coffin-.695,1.65,"GALVIK","At last, off duty");
  const walk=aisle(lens,.88,7.94);
  const heading=lens.rotation.clone();
  const sounds=scoreEffects(context.sfx,[[0,"passing-bell"],[1.7,"light-extinguished"],[2.62,"portal-lock"],[2.95,"timber-strain"]]);
  return {
    castReady:()=>seated&&dead.settled,
    walk(dt){clock+=dt;vigil(clock,0,false);attend();heading.copyFrom(lens.rotation);return walk.walk();},
    finish(t,reduced){
      sounds(t);
      const approach=ease(t,0,2.47),rise=ease(t,2.51,4.47),lean=ease(t,4.18,5.75);
      const close=dead.available?lean:0;
      const height=reduced?.28:.49;
      lens.position.set(walk.start.x*(1-approach)-.745*close,
        walk.start.y+.32*approach+height*rise-(height+.15)*close,
        walk.start.z+1.25*rise+.64*close);
      lens.rotation.set(heading.x*(1-approach)+.37*approach+(.3+.23*height)*rise+(.49-.23*height)*close,
        Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-approach),0);
      vigil(clock+t,t,reduced);
      lid.rotation.x=dead.available?1.58*ease(t,2.64,4.22):0;
      candle.intensity=.93*rise;
      if(t>=5.4){
        const eye=ease(t,5.4,5.72)*(1-ease(t,7.37,7.75));
        const syllable=(at:number)=>Math.max(0,1-Math.abs(t-at)/.19);
        dead.pose({resting:true,eye,jaw:.69*syllable(6.11)+.53*syllable(6.55)});
      }
      const caption=t>=5.94&&t<7.7?thresholdLines["wake.shift"]:"";
      return {phase:t<2.64?"vigil":"refused",caption,blackout:ease(t,8,8.65),done:t>=8.7};
    },
    dispose(){guest.dispose();dead.dispose();},
  };
}
