import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {contact,metal,Stonework} from "./arenaDressing.ts";
import {createHeroVisual} from "./heroVisual.ts";
import type {HqHeroPresentation} from "./hqHeroPresentation.ts";
import {ease} from "./escapeJourney.ts";
import type {EscapeStage,EscapeContext,EscapeStory} from "./escapeStage.ts";
import {marketSquare} from "./marketSquare.ts";

export function villagers({scene,lens}:EscapeStage,{state}:EscapeContext){
  const ink=metal(scene,"market-ink","#37211e");
  const cast=([0,1] as const).map(i=>{
    const hero=state.adventurers[i];
    const identity={id:hero?.id??"villager-"+i,name:hero?.name??null,
      role:hero?.role??"healer",equipment:{armor:null,weapon:null}};
    const root=new TransformNode("neighbour-"+i,scene);
    const model=createHeroVisual(scene,identity,"market-"+i);
    model.root.parent=root;model.root.rotation.y=Math.PI;
    const scarf=metal(scene,"festival-collar",i?"#b65b45":"#f6ce75");
    const collar=new Stonework(scene,"collar");
    collar.drum(scarf,0,1.506,0,.37,.117,.285);
    collar.block(scarf,-.085,1.319,-.275,.088,.277,.038).rotation.z=-.29;
    collar.finish(model.root);
    const smile=new Stonework(scene,"market-smile");
    for(const s of [-1,1]){
      smile.drum(ink,.076*s,.155,-.175,.021,.036,.018,8);
      smile.block(ink,.038*s,.072,-.176,.047,.012,.013).rotation.z=s*.48;
      const hand=MeshBuilder.CreateSphere("market-hand",{diameter:.14,segments:7},scene);
      hand.material=scene.getMaterialByName("market-"+i+"-skin-material");
      hand.parent=model.arms[s<0?0:1];hand.position.y=-.54;
    }
    smile.block(ink,0,.061,-.178,.046,.012,.013);
    smile.finish(model.headPivot);
    contact(scene,0,.014,0,1.3,1,.76).parent=root;
    return {root,identity,model,hq:undefined as HqHeroPresentation|undefined};
  });
  let loading=import.meta.env.VITE_HQ_SHOP_PREVIEW==="1";
  if(loading)void import("./hqShopPreviewBootstrap.ts").then(async module=>{
    if(scene.isDisposed)return;
    const owner=await module.createHqShopPreviewOwner(scene,import.meta.env.BASE_URL);
    if(!owner||scene.isDisposed)return;
    await Promise.all(cast.map(c=>{
      c.hq=owner.create(c.identity,c.root.name+"-hq");
      return c.hq.ready;
    }));
  }).catch(()=>{}).finally(()=>{loading=false;});
  return {
    ready:()=>!loading,
    actors:cast.map(c=>c.root),
    pose(i:number,time:number,arrive:number,paid:number,speaking:boolean){
      const {root,model,hq}=cast[i];
      const side=i?1:-1,leave=ease(paid,1.45,4.35);
      root.position.set(side*(.55+(1-arrive)*.56+leave*1.52),0,3.32+2.55*(1-arrive)+3.6*leave);
      root.rotation.y=Math.PI+side*.13-side*2.83*ease(paid,1.24,2.1);
      const walking=arrive<1||leave>0&&leave<1;
      const step=(arrive*2.1+leave*3.1)%1;
      if(hq?.state.status==="ready"){
        hq.state.actor.anchor.parent=root;
        const action=walking?"hero.walk":paid>=0&&paid<1.45?"shop.checkout.paid":
          speaking?"shop.conversation":"hero.idle";
        const selected=hq.pose(action,walking?step:action==="shop.checkout.paid"?paid/1.45:(time*.48)%1,0,1,undefined,
          {time,worldTarget:[lens.position.x,lens.position.y,lens.position.z],speech:speaking?"speaker":"silent",
            emotion:{emotion:"happy",intensity:.8,sourceId:null}});
        if(selected.status==="selected"){
          model.root.setEnabled(false);return root.position;
        }
      }
      model.root.setEnabled(true);
      const wave=walking?Math.sin(step*Math.PI*2)*.49:0;
      model.legs[0].rotation.x=wave;model.legs[1].rotation.x=-wave;
      model.arms[0].rotation.x=walking?-wave:.38;
      model.arms[1].rotation.x=walking?wave:.28+ease(paid,0,.55)*1.12;
      model.headPivot.rotation.x=.06*Math.sin(time*(speaking?6:2));
      model.headPivot.rotation.z=.08*Math.sin(time+i);
      return root.position;
    },
  };
}

/** A tiny alternate life, with two visual handovers. Neither a real buyer
 * nor the ledger ever sees the impossible pennies on this counter. */
export function createMarket(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {lens}=stage;
  const {meadow,parcel,coins,bolt,sunlight}=marketSquare(stage);
  const cast=villagers(stage,context),birds=context.sfx.marketAmbience();
  const heading=lens.rotation.clone(),lastPosition=lens.position.clone();
  let time=0,struck=false;
  const sales:number[]=[];
  const arrive=(i:number)=>i===0?ease(time,0,2.55):
    sales.length?ease(time-sales[0],.25,2.62):0;
  const canServe=()=>{
    if(sales.length>=2||arrive(sales.length)<1)return false;
    const dx=(sales.length ? .55 : -.55)-lens.position.x,dz=3.32-lens.position.z;
    return dz<4.2&&Math.cos(lens.rotation.y-Math.atan2(dx,dz))>.52;
  };
  function animate(){
    meadow(time);
    for(let i=0;i<2;i++){
      const paid=i<sales.length?time-sales[i]:-1;
      const buyer=cast.pose(i,time,arrive(i),paid,arrive(i)===1&&paid<0||i===1&&paid>=0&&paid<2);
      const pass=ease(paid,0,.91),side=i?1:-1;
      const goods=parcel[i];
      goods.position.set(side*.78*(1-pass)+(buyer.x-side*.33)*pass,
        1.12+.27*Math.sin(pass*Math.PI),2.02*(1-pass)+(buyer.z-.42)*pass);
      goods.setEnabled(paid<1.42);
      const coin=coins[i],pay=ease(paid,0,.72);
      coin.setEnabled(paid>=0);
      coin.position.set(side*(.52-.31*pay),1.31-.33*pay+.24*Math.sin(pay*Math.PI),3.1-1.11*pay);
      coin.rotation.x=pay*Math.PI*2;
    }
  }
  return {
    castReady:cast.ready,
    walk(dt){
      time+=dt;
      if(sales.length===2){
        lens.rotation.copyFrom(heading);
        lens.position.copyFrom(lastPosition);
      }
      const p=lens.position;
      p.x=Math.max(-2.51,Math.min(2.51,p.x));p.z=Math.max(-1.27,Math.min(.94,p.z));
      birds.update();animate();
      if(sales.length===2&&time-sales[1]>=2.25)return 0;
      return -1;
    },
    interact(){
      if(!canServe())return false;
      sales.push(time);
      if(sales.length===2){heading.copyFrom(lens.rotation);lastPosition.copyFrom(lens.position);}
      context.sfx.play("register-cash");return true;
    },
    caption(){
      if(time<2.55)return "Fresh butter. I’d forgotten the smell.";
      if(sales.length===2)return "“See you tomorrow, Galvik!”";
      if(sales.length===1&&arrive(1)<1)return "“Still warm! Bless you.”";
      const serve=canServe()?"   ·   E":"";
      return (sales.length?"“Two honey drops, please. One’s for Mum.”":"“Morning, Galvik. A hot pie, please.”")+serve;
    },
    finish(t,reduced){
      time=sales[1]+2.25+t;animate();
      const q=ease(t,0,1.46);
      lens.rotation.set(heading.x*(1-q)-.053*q,
        Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q),0);
      const strike=t>=3.28;
      if(strike&&!struck){
        struck=true;birds.stop();context.sfx.play("market-lightning");
        sunlight.intensity=reduced?1.9:4.2;bolt.setEnabled(true);
      }
      const flash=ease(t,3.32,reduced?3.92:3.52);
      return {phase:strike?"lightning":"tomorrow",caption:strike?"":"Tomorrow. I’d like that.",
        flashColor:reduced?"#140f19":"#fff7e2",blackout:flash,done:t>=4};
    },
    dispose(){if(!struck)birds.stop();},
  };
}
