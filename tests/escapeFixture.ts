import {displayKeepsakes} from "../src/game/escapeKeepsakes.ts";
import {Engine} from "@babylonjs/core/Engines/engine";
import {Scene} from "@babylonjs/core/scene";
import {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {createGameState} from "../src/game/gameState.ts";
import {createEscapeRoom} from "../src/game/escapeRooms.ts";
import type {Journey} from "../src/game/escapeJourney.ts";
import type {GameSfx} from "../src/gameSfx.ts";
import {GameStore} from "../src/game/gameStore.ts";
import {setupWallPortraitVisuals} from "../src/game/wallPortraitVisuals.ts";
import {buildWorld} from "../src/game/world.ts";
import {createTettelVisual} from "../src/game/tettelVisual.ts";

export async function playRooms(kinds:Journey[],snap:(name:string,src:string)=>Promise<void>){
  const canvas=document.createElement("canvas");
  canvas.width=800;canvas.height=486;document.body.append(canvas);
  const engine=new Engine(canvas,true,{preserveDrawingBuffer:true});
  const shop=new Scene(engine);buildWorld(shop);
  const employee=createTettelVisual(shop,"fixture");
  const player=new UniversalCamera("shop",new Vector3(0,1.7,0),shop);
  player.minZ=.04;
  const state=createGameState(7351),before=JSON.stringify(state);
  setupWallPortraitVisuals(shop,new GameStore(state));
  const sounds:string[]=[];
  const sfx={visionVolume:()=>0,play:(name:string)=>sounds.push(name),marketAmbience:()=>({update(){},stop(){}}),
    prepareCombatSamples(){},cartRide:()=>({update(){},stop(){}}),shaftWind:()=>({follow(){},stop(){}}),soundEnabled:false,soundVolume:0} as unknown as GameSfx;
  const phases:string[]=[];
  try{
    const display=displayKeepsakes(shop);
    display(3,()=>employee);
    const sweet=shop.getTransformNodeByName("last-honey-drop");
    const pin=shop.getTransformNodeByName("tettels-forget-me-not");
    if(!sweet?.parent||sweet.parent!==shop.getMeshByName("counter-top")||pin?.parent!==employee.root)
      throw Error("keepsake is detached");
    display(0,()=>employee);
    if(sweet.isEnabled()||pin.isEnabled())throw Error("keepsakes leaked between campaigns");
    for(const kind of kinds){
      sounds.length=0;
      const count=engine.scenes.length;
      player.rotation.setAll(0);
      const {scene,lens,story}=createEscapeRoom({shop,player,state,sfx,employee:()=>employee},kind);
      if(!story)throw Error(kind);
      const p=lens.position,eye=lens.rotation;
      async function draw(name:string){
        scene.render();
        await scene.whenReadyAsync();
        scene.render();
        await snap(kind+"-"+name,canvas.toDataURL("image/jpeg",.9));
      }
      const step=(seconds:number)=>{
        let result=-1;
        for(let i=0;i<Math.round(seconds*20)&&result<0;i++)result=story!.walk(.05);
        return result;
      };
      const cast=kind==="ghoul"?["hunters",3] as const:kind==="replacement"?["notary",1] as const:
        kind==="retirement"?["visitor",6] as const:null;
      const hq=!!cast&&import.meta.env.VITE_HQ_SHOP_PREVIEW==="1";
      // The fixture seeks through fishing much faster than a player. Let the
      // background queue load before seeking to the knock.
      const assembled=()=>!hq||!cast||Array.from({length:cast[1]},(_,i)=>
        scene.getTransformNodeByName(cast[0]+"-"+i+"-hq:anchor")?.isEnabled()).every(Boolean);
      // Development can be preparing all six unbaked portraits on one worker.
      const deadline=performance.now()+(kind==="retirement"?90000:40000);
      while((!assembled()||story.castReady?.()===false)&&performance.now()<deadline)
        await new Promise(r=>setTimeout(r,40));
      if(!assembled()||story.castReady?.()===false)throw Error(kind+" never assembled the cast");
      step(.1);
      await draw("start");
      if(kind==="table"||kind==="glass"||kind==="boot"||kind==="retirement"){
        const rotation=eye.clone(),clear=scene.clearColor.clone();
        scene.clearColor.set(1,0,1,1);
        for(const [yaw,pitch] of [[0,0],[Math.PI,0],[0,-1.23],[-1.57,0],[1.57,0],[0,1.23]]){
          eye.set(pitch,yaw,0);
          scene.render();
          const pixels=await engine.readPixels(0,0,canvas.width,canvas.height);
          let missing=0;
          for(let i=0;i<pixels.length;i+=4)
            if(pixels[i]>248&&pixels[i+1]<7&&pixels[i+2]>248)missing++;
          if(missing>canvas.width*canvas.height*.001)throw Error(kind+" exposed the clear colour at "+yaw+","+pitch);
        }
        eye.copyFrom(rotation);scene.clearColor.copyFrom(clear);
      }
      let end=-1;
      if(kind==="table"){
        p.z=3.65;step(1.2);
        if(p.z>3.1)throw Error("walked through first wall");
        await draw("wall");
        p.x=2.74;p.z=6.9;step(1.1);p.x=-2.64;p.z=10;step(.1);
        p.x=.37;p.z=12.4;end=step(.1);
      }
      if(kind==="retirement"){
        p.z=2;step(.1);story.interact!();step(1.04);story.interact!();step(2.4);
        eye.x=.25;await draw("fish");story.interact!();end=step(5);
        if(!sounds.includes("fishing-catch"))throw Error("no catch");
      }
      if(kind==="replacement"){
        p.z=3.21;eye.x=.18;eye.y=phases.includes("refuse")?.19:-.19;
        step(.1);await draw("contract");story.interact!();end=step(.1);
      }
      if(kind==="stairs"){
        for(let i=0;i<500&&end<0;i++){
          p.z+=.206*Math.cos(eye.y);p.x+=.206*Math.sin(eye.y);
          end=step(.05);
          if(i===168||i===270)await draw("level"+i);
        }
        if(p.y<19||!sounds.includes("hero-step"))throw Error("stairs");
      }
      if(kind==="lastCustomer"){p.z=2.42;end=step(.1);}
      if(kind==="mimic"){p.z=2.97;step(1.76);await draw("teeth");p.z=8.5;end=step(.1);}
      if(kind==="well"){
        p.z=2.3;step(1.7);await draw("fall");
        step(2.31);await draw("foundry");
        p.x=4.26;p.z=-3.4;step(1.58);
        if(p.x!==4.26||p.z!==-3.4)throw Error("movement in the arena was blocked");
        end=step(30);
        if(!sounds.includes("troll-swing"))throw Error("no pursuit");
      }
      if(kind==="boot"){
        p.z=11.6;step(.1);await draw("hearth");story.interact!();end=step(.1);
      }
      if(kind==="penny"){
        p.z=8;step(.15);
        if(p.z>5||!story.interact!())throw Error("toll");
        step(2);p.z=6.01;step(.1);
        if(phases.includes("refund"))p.z=13;
        else if(!story.interact!())throw Error("change");
        end=step(.1);
      }
      if(kind==="ghoul"){
        p.x=1.3;step(3.82);await draw("pursuit");end=step(16);
        if(!sounds.includes("ghoul-growl"))throw Error("ghoul");
      }
      if(kind==="glass"){
        step(5.85);await draw("flood");step(1.21);await draw("bolt");end=step(5);
        if(!sounds.includes("relic-lightning"))throw Error("no power");
      }
      if(kind==="credits"){
        p.z=4;step(4);if(story.score!=="credits")throw Error("no fanfare");end=step(14);
      }
      if(kind==="home"){
        const companion=scene.getTransformNodeByName("walking-companion")!;
        if(!scene.getTransformNodeByName("beloved-face")?.isEnabled()||
          scene.getTransformNodeByName("waiting-portrait")?.isEnabled())throw Error("missing portrait rig");
        if(story.interact!())throw Error("premature hand");
        for(let i=0;i<743;i++){
          p.z+=.11;step(.05);
          if(i===278){
            await draw("walk");step(1);
            const z=companion.position.z;step(5);
            if(z!==companion.position.z)throw Error("she walked away");
            await draw("wait");
          }
        }
        step(5);
        if(!story.interact!()||story.score!=="home")throw Error("no hand");
        end=step(.1);
      }
      if(end<0)throw Error(kind+" never ended");
      let done=false;
      for(let i=0;!done&&i<=(kind==="well"?445:360);i++){
        const beat=story.finish(i/20,false);done=beat.done;
        if(kind==="well"&&i===405){
          const grin=scene.getMeshByName("tettel-grin");
          if(!grin?.isEnabled()||scene.getTransformNodeByName("northman")?.isEnabled()||
            !scene.getTransformNodeByName("captive")?.isEnabled()||
            (grin.morphTargetManager?.getTarget(0).influence??0)<.9)
            throw Error("Tettel did not replace the first prisoner");
        }
        if(kind==="well"&&i===328&&!scene.getTransformNodeByName("northman")?.isEnabled())
          throw Error("missing lead during speech");
        if(!phases.includes(beat.phase)){
          phases.push(beat.phase);
          if(!beat.rendered)await draw(beat.phase);
        }
        if(kind==="home"&&i===260){
          if(!beat.rendered||!beat.caption.includes("like that")||story.score!=="silence")
            throw Error("the reply must land in the quiet bedroom");
          await snap("home-portrait",canvas.toDataURL("image/jpeg",.9));
        }
        if((kind==="home"?[51,90,178]:kind==="glass"?[19,66,142]:kind==="ghoul"?[14,36]:kind==="penny"?[25,46]:kind==="well"?[6,10,176,292,328,376,405]:[73,109,144]).includes(i)&&!done&&!beat.rendered)await draw("beat"+i);
      }
      if(kind==="retirement"&&sounds.filter(c=>c==="hero-step").length!==4)throw Error("visitors did not walk in");
      if(kind==="boot"&&sounds.filter(c=>c==="hero-step").length!==3)throw Error("boot hops lost sync");
      if(kind==="replacement"&&sounds.includes("passing-bell")!==(end===1))
        throw Error("deed bell fired on wrong choice");
      if(!done)throw Error(kind+" stuck");
      story.dispose?.();scene.dispose();
      if(engine.scenes.length!==count||shop.activeCamera!==player||JSON.stringify(state)!==before)
        throw Error(kind+" leaked a scene, camera or world change");
    }
    return phases;
  }finally{engine.dispose();}
}

// Expire one scene while the real manifest request is held. A second
// scene loads normally once the response is released.
export async function testCastDeadline(){
  const {escapeCast,neighbours}=await import("../src/game/escapeCast.ts");
  const canvas=document.createElement("canvas");
  const engine=new Engine(canvas,true);
  try{
    const people=neighbours(createGameState(7351),2);
    const stalled=new Scene(engine),next=new Scene(engine);
    const cast=escapeCast(stalled,"first",people);
    const initial=cast.ready(),expired=cast.ready(true);
    const visible=()=>cast.roots.filter((_,i)=>cast.pose(i,"hero.idle",.25)?.root.isEnabled()).length;
    const first=visible();
    const group=escapeCast(next,"second",people);
    for(let i=0;i<1000&&!group.ready();i++)await new Promise(r=>setTimeout(r,40));
    const normal=group.roots.filter((_,i)=>next.getTransformNodeByName("second-"+i+"-hq:anchor")?.isEnabled()).length;
    if(stalled.transformNodes.some(n=>n.name.endsWith("-hq:anchor")))throw Error("late cast appeared");
    return {initial,expired,first,late:visible(),normal};
  }finally{engine.dispose();}
}
