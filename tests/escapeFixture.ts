import {displayKeepsakes} from "../src/game/escapeKeepsakes.ts";
import {Engine} from "@babylonjs/core/Engines/engine";
import {Scene} from "@babylonjs/core/scene";
import {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {createGameState} from "../src/game/gameState.ts";
import {createEscapeRoom} from "../src/game/escapeRooms.ts";
import type {Journey} from "../src/game/escapeJourney.ts";
import type {GameSfx} from "../src/gameSfx.ts";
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
  const sounds:string[]=[];
  const sfx={play:(name:string)=>sounds.push(name),marketAmbience:()=>({update(){},stop(){}}),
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
      for(let i=0;i<250&&story.castReady&&!story.castReady();i++)await new Promise(r=>setTimeout(r,40));
      step(.1);
      await draw("start");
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
        if(p.y<19)throw Error("stairs");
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
        if((kind==="well"?[6,10,176,292,328,376,405]:[73,109,144]).includes(i)&&!done&&!beat.rendered)await draw("beat"+i);
      }
      if(!done)throw Error(kind+" stuck");
      story.dispose?.();scene.dispose();
      if(engine.scenes.length!==count||shop.activeCamera!==player||JSON.stringify(state)!==before)
        throw Error(kind+" leaked a scene, camera or world change");
    }
    return phases;
  }finally{engine.dispose();}
}
