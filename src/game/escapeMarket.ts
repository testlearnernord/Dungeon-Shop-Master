import {thresholdLines} from "./escapeDialogue.ts";
import {escapeCast,neighbours} from "./escapeCast.ts";
import {ease} from "./escapeJourney.ts";
import {pursuit} from "./escapePursuit.ts";
import {scoreEffects,type EscapeStage,type EscapeContext,type EscapeStory} from "./escapeStage.ts";
import {marketSquare} from "./marketSquare.ts";

/** A tiny alternate life, with two visual handovers. Neither a real buyer
 * nor the ledger ever sees the impossible pennies on this counter. */
export function createMarket(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {lens,scene}=stage;
  const {meadow,parcel,coins,storm,returned,gift}=marketSquare(stage);
  const hunt=pursuit(stage,context);
  const cast=escapeCast(scene,"neighbour",neighbours(context.state,2)),birds=context.sfx.marketAmbience();
  const heading=lens.rotation.clone(),lastPosition=lens.position.clone();
  let time=0,silent=false,contact=-1;
  const boltAt=3.7;
  const sounds=scoreEffects(context.sfx,[[0,"market-lightning"],[.28,"rock-crumble"],[.52,"market-fire"],
    [1.01,"ghoul-aggro"],[1.86,"market-fire"],[2.32,"ghoul-growl"],[3.19,"market-fire"],
    [4.57,"market-fire"],[5.95,"market-fire"],[6.28,"ghoul-leap-takeoff"]]);
  // Accept input as soon as the order appears. Leave the buyer enough
  // time to finish speaking before the reply and handoff, even on a tap.
  const sales:number[]=[];
  const pieAt=2.55,secondArrival=7.1,giftTime=5.68;
  let hand:ReturnType<typeof scene.getTransformNodeByName>=null;
  const arrive=(i:number)=>i===0?ease(time,0,pieAt):
    sales.length?ease(time-sales[0],4.37,secondArrival):0;
  const canServe=()=>{
    if(sales.length>=2||arrive(sales.length)<1)return false;
    const dx=(sales.length ? .55 : -.55)-lens.position.x,dz=3.32-lens.position.z;
    return dz<4.2&&Math.cos(lens.rotation.y-Math.atan2(dx,dz))>.52;
  };
  function customer(i:number,arrival:number,paid:number,speaking:boolean){
    const root=cast.roots[i],side=i?1:-1;
    const turn=i?5.38:4.19,exit=Math.max(0,paid-turn-.36);
    // Head for the well, then keep walking up the lane even if Galvik
    // leaves the second order sitting on the counter all afternoon.
    const lane=ease(exit,0,2.1);
    root.position.set(side*(.55+(1-arrival)*.92+lane*1.04),0,3.32+3.12*(1-arrival)+exit*1.06);
    root.rotation.y=Math.PI+side*.13-side*3.27*ease(paid,turn,turn+.73);
    const walking=arrival<1||exit>0;
    const step=(arrival*2.39+exit*.96)%1;
    const action=walking?"hero.walk":paid>=0&&paid<1.45?"shop.checkout.paid":
      speaking?"shop.conversation":"hero.idle";
    const model=cast.pose(i,action,walking?step:action==="shop.checkout.paid"?paid/1.45:(time*.48)%1,
      {time,worldTarget:[lens.position.x,lens.position.y,lens.position.z],speech:speaking?"speaker":"silent",
        emotion:{emotion:"happy",intensity:.8,sourceId:null}});
    if(model){
      const wave=walking?Math.sin(step*Math.PI*2)*.49:0;
      model.legs[0].rotation.x=wave;model.legs[1].rotation.x=-wave;
      model.arms[0].rotation.x=walking?-wave:.38;
      model.arms[1].rotation.x=walking?wave:.28+ease(paid,0,.55)*1.12;
      model.headPivot.rotation.x=.06*Math.sin(time*(speaking?6:2));
      model.headPivot.rotation.z=.08*Math.sin(time+i);
    }
    root.setEnabled(root.position.z<19);
    return root.position;
  }
  function animate(){
    meadow(time);
    const giftAge=sales.length===2?time-sales[1]:-1;
    const give=ease(giftAge,.63,1.66);
    gift.setEnabled(giftAge>=.63);
    gift.position.set(.49-.84*give,1.35+.24*Math.sin(give*Math.PI)-.34*give,3.04-1.23*give);
    gift.rotation.y=.42+Math.PI*2*give;
    for(let i=0;i<2;i++){
      const paid=i<sales.length?time-sales[i]:-1;
      const buyer=customer(i,arrive(i),paid,arrive(i)===1&&paid<0||paid>=(i?1.67:2.13)&&paid<(i?4.39:4.11));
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
  animate();
  return {
    castReady(expired){return cast.ready(expired)&&hunt.ready(expired);},
    get score(){return silent?"silence":undefined;},
    walk(dt){
      time+=dt;
      if(sales.length===2){
        lens.rotation.copyFrom(heading);
        lens.position.copyFrom(lastPosition);
      }
      const p=lens.position;
      p.x=Math.max(-2.51,Math.min(2.51,p.x));p.z=Math.max(-1.27,Math.min(.94,p.z));
      birds.update();animate();
      if(sales.length===2&&time-sales[1]>=giftTime)return 0;
      return -1;
    },
    interact(){
      if(!canServe())return false;
      const end=sales.length?sales[0]+secondArrival+2.17:pieAt+3.84;
      sales.push(Math.max(time,end));
      if(sales.length===2){heading.copyFrom(lens.rotation);lastPosition.copyFrom(lens.position);}
      context.sfx.play("register-cash");return true;
    },
    caption(){
      if(time<pieAt)return "";
      if(sales.length===2){
        const age=time-sales[1];
        return age<0?thresholdLines["market.drops"]:age<1.67?thresholdLines["market.left"]:
          age<4.39?thresholdLines["market.extra"]:thresholdLines["market.did"];
      }
      if(sales.length===1&&arrive(1)<1){
        const age=time-sales[0];
        return age<0?thresholdLines["market.pie"]:age<2.13?thresholdLines["market.why"]:
          age<4.11?thresholdLines["market.mill"]:thresholdLines["market.back"];
      }
      const serve=canServe()?"   ·   E":"";
      return (sales.length?thresholdLines["market.drops"]:thresholdLines["market.pie"])+serve;
    },
    finish(t,reduced){
      time=sales[1]+giftTime+t;
      const q=ease(t,0,1.84),age=t-boltAt;
      if(age<.21)animate();
      lens.rotation.set(heading.x*(1-q)+.091*q+.161*ease(age,2.1,3.29),
        Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*(1-q),0);
      lens.position.set(lastPosition.x*(1-q),lastPosition.y,lastPosition.z*(1-q)+.014*q);
      if(t>=2.73&&!silent){birds.stop();silent=true;}
      if(age<0)return {phase:"tomorrow",caption:t<1.53?thresholdLines["market.tomorrow"]:thresholdLines["market.reply"],
        blackout:0,done:false};

      sounds(age);storm(age,reduced);meadow(time,ease(age,0,.54));
      if(contact>=0)return hunt.strike(t-contact,reduced);
      if(age>=.21){
        gift.setEnabled(false);
        for(const [i,actor] of hunt.pair.entries()){
          const customer=cast.roots[i],root=actor.root;
          customer.setEnabled(false);coins[i].setEnabled(false);
          root.setEnabled(true);
          // If the first buyer has already left the frame, bring him back
          // from the far side of the well instead of teleporting to the till.
          const advance=ease(age,.46+i*.62,3.36+i*.86),rush=ease(age,6.27,7.23);
          const z=Math.min(11.25,customer.position.z);
          const x=i?1.39:-.21;
          root.position.set(customer.position.x+(x-customer.position.x)*advance,
            0,z+((i?4.21:3.26)-z)*advance);
          if(!i){root.position.x+=.21*rush;root.position.z-=2.38*rush;}
          root.rotation.y=Math.atan2(lens.position.x-root.position.x,lens.position.z-root.position.z);
          actor.animate(advance<1?"move":rush>0?"grab":"idle",rush>0?age-6.27:age);
          if(!i&&rush>0&&hunt.reach(0)){
            contact=t;
            return hunt.strike(0,reduced);
          }
        }
        // The rejected order follows the animated wrist until it lands
        // on the broken board. It never becomes a second inventory item.
        const first=hunt.pair[0].root;
        hand??=first.getChildTransformNodes().find(node=>node.name==="mixamorig:RightHand")??null;
        if(hand){
          returned.setEnabled(true);
          const drop=ease(age,3.31,3.88);
          const pt=hand.computeWorldMatrix(true).getTranslation();
          returned.position.set(pt.x*(1-drop)-.74*drop,pt.y*(1-drop)+.91*drop+.42*Math.sin(drop*Math.PI),
            pt.z*(1-drop)+2.19*drop);
          returned.rotation.z=-.31*drop;
        }
      }
      return {phase:age<.45?"lightning":age<3.51?"ashes":"cold",caption:age<3.51?"":age<4.64?
        thresholdLines["market.cold"]:age<6.57?thresholdLines["market.again"]:"",
        flashColor:reduced?"#140f19":"#fff7e2",blackout:ease(age,0,.19)*(1-ease(age,.21,.56)),done:false};
    },
    dispose(){if(!silent)birds.stop();hunt.dispose();},
  };
}
