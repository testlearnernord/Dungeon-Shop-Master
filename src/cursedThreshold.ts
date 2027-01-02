import type {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import type {Scene} from "@babylonjs/core/scene";
import type {GameStore} from "./game/gameStore.ts";
import type {GameSfx} from "./gameSfx.ts";
import {escapeLanding} from "./game/escapeReturn.ts";
import {thresholdLines,thresholdSpeech} from "./game/escapeDialogue.ts";
import {neighbours} from "./game/escapeCast.ts";
import {hqHeroBodyForIdentity} from "./game/heroIdentity.ts";
import {DOOR_CLOSED_Y,DOOR_OPEN_Y,SHOP_PORTAL_DOOR_Z,SHOP_PORTAL_X} from "./game/shopPortal.ts";
import {createThresholdDoor,portalVeil} from "./game/thresholdDoor.ts";
import {createEscapeRoom} from "./game/escapeRooms.ts";
import {displayKeepsakes} from "./game/escapeKeepsakes.ts";
import {ease,journeyAt,type Journey} from "./game/escapeJourney.ts";
import type {TettelVisual} from "./game/tettelVisual.ts";
import {createMerchantActions} from "./game/merchantActions.ts";
import {createEscapePicker,routeName,type DoorChoice} from "./escapePicker.ts";
import "./cursedThreshold.css";

const lines={
  boot:[thresholdLines["winter.trail"]],penny:[thresholdLines["lot.enter"]],
  ghoul:[thresholdLines["ghoul.awake"]],glass:[thresholdLines["glass.table"]],credits:[""],home:[""],
  well:[thresholdLines["well.wish"]],
  table:[thresholdLines["table.floor"]],
  retirement:[thresholdLines["retirement.chair"]],
  replacement:[thresholdLines["deed.enter"]],
  stairs:[thresholdLines["stairs.air"]],
  lastCustomer:[thresholdLines["vigil.trail"]],
  mimic:[thresholdLines["mimic.gold"]],
  market:[thresholdLines["market.butter"]],
  trapdoor:[thresholdLines["trapdoor.enter"]],
  ferry:[thresholdLines["ferry.board"]],
  wake:[thresholdLines["wake.enter"]],
  choices:[thresholdLines["choices.enter"]],
  leash:[thresholdLines["leash.wind"]],
  daylight:[thresholdLines["daylight.green"]],
};
const verdict={
  boot:[],penny:[],ghoul:[],glass:[],
  credits:[thresholdLines["credits.bread"]],home:[""],
  well:[thresholdLines["well.return"]],
  table:[thresholdLines["table.return"]],
  retirement:[thresholdLines["retirement.return"]],
  replacement:[thresholdLines["deed.safe"],thresholdLines["deed.ink"]],
  stairs:[thresholdLines["stairs.return"]],
  lastCustomer:[""],
  mimic:[],
  market:[thresholdLines["market.return"]],
  trapdoor:[thresholdLines["trapdoor.return"]],
  ferry:[thresholdLines["ferry.return"]],
  wake:[thresholdLines["wake.return"]],
  choices:[thresholdLines["choices.home"],thresholdLines["choices.freedom"],
    thresholdLines["choices.mercy"],thresholdLines["choices.resign"]],
  leash:[thresholdLines["leash.heel"]],
  daylight:[thresholdLines["daylight.dust"]],
};
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const travelKeys=new Set(["KeyW","KeyS","KeyA","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ShiftLeft","ShiftRight"]);

/** The world continues on its own clock. Nothing in the vision owns a tick. */
export function setupCursedThreshold(scene:Scene,camera:UniversalCamera,canvas:HTMLCanvasElement,
  store:GameStore,sfx:GameSfx,shopActive:()=>boolean,employee:()=>TettelVisual,
  table:NonNullable<import("./game/escapeStage.ts").EscapeContext["table"]>){
  const door=createThresholdDoor(scene,"shop-threshold",SHOP_PORTAL_X,SHOP_PORTAL_DOOR_Z-.16);
  const driver=scene.getMeshByName("cursed-portal-door")!;
  const veil=portalVeil(scene,SHOP_PORTAL_X,SHOP_PORTAL_DOOR_Z+1.25);
  const keepsakes=displayKeepsakes(scene);
  const ui=document.createElement("section");
  ui.id="threshold";
  ui.innerHTML=`<div class="ward-hint" hidden><strong></strong><span></span></div>
    <div class="ward-letterbox" hidden><p></p></div><div class="ward-flash"></div>
    <div class="ward-verdict" role="status" hidden></div>`;
  document.body.append(ui);
  const hint=ui.querySelector<HTMLElement>(".ward-hint")!;
  const title=hint.querySelector("strong")!,action=hint.querySelector("span")!;
  const vision=ui.querySelector<HTMLElement>(".ward-letterbox")!;
  const hud=document.querySelector<HTMLElement>("#hud")!;
  const saying=vision.querySelector("p")!;
  const response=ui.querySelector<HTMLElement>(".ward-verdict")!;
  const flash=ui.querySelector<HTMLElement>(".ward-flash")!;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let time=0,opening=0,captionUntil=0;
  let armed:DoorChoice|null=null;
  let preview=false,restoreLock=false;
  const picker=store.state.devMode?createEscapePicker(choice=>{
    camera.attachControl(canvas,true);
    canvas.focus({preventScroll:true});
    if(restoreLock&&!document.pointerLockElement)void canvas.requestPointerLock()?.catch(()=>{});
    armed=choice;
    if(choice)sfx.play("portal-lock");
  }):null;
  // A walk can begin in the shop, before a vision or its shaders exist.
  const heldTravel=new Set<string>();
  let trip:ReturnType<typeof createEscapeRoom>|null=null;
  let body:ReturnType<typeof createMerchantActions>|null=null;
  let speech:ReturnType<typeof thresholdSpeech>;
  function silence(){
    speech?.dispose();speech=undefined;
  }
  let revealFrames=0,enteredAt=0;
  let kind:Journey="choices",age=0,ending=0,exit=0,ash=0,ready=false;
  const shopInput=()=>shopActive()&&!document.querySelector("dialog[open]")&&
    !document.body.classList.contains("blueprint-active");
  const near=()=>Math.abs(camera.position.x-SHOP_PORTAL_X)<1.32&&
    camera.position.z>=6.55&&camera.position.y>1&&Math.cos(camera.rotation.y)>.48&&shopInput();
  const say=(text:string,seconds:number)=>{
    response.textContent=text;response.hidden=false;captionUntil=time+seconds;
  };
  function fade(colour:string){
    flash.getAnimations().forEach(a=>a.cancel());
    flash.style.background=colour;
    flash.animate([{opacity:reduced.matches?.35:.98},{opacity:0}],{duration:720,easing:"ease-out"});
  }
  function enter(choice:DoorChoice){
    preview=choice!=="next";
    kind=choice==="next"?journeyAt(store.state.escapeAttempts??0):choice;
    silence();
    const visitors=kind==="market"||kind==="retirement"?neighbours(store.state,2):
      kind==="credits"?neighbours(store.state,1):[];
    speech=thresholdSpeech(sfx,kind,visitors.map(v=>hqHeroBodyForIdentity(v.id,v.name)==="female"));
    trip=createEscapeRoom({shop:scene,player:camera,state:store.state,sfx,employee,table,overlay:ui},kind);
    if(trip.story?.controls)for(const key of heldTravel)trip.story.controls.set(key,true);
    age=ending=ash=revealFrames=0;ready=false;enteredAt=performance.now();
    body=trip.story?.controls?null:createMerchantActions(trip.scene,trip.lens,()=>sfx.soundEnabled,()=>sfx.soundVolume,
      ()=>!trip?.story||!ending||!!trip.story.merchantView,
      ()=>trip?.story?.merchantView??{ash},trip.cords);

    if(!preview)store.beginEscape();
    armed=null;opening=0;hint.hidden=true;response.hidden=true;
    document.body.classList.add("curse-active");
    vision.hidden=false;saying.textContent=lines[kind][0];
    // Keep a veil until Babylon has compiled the new set. Shader warmup
    // must not spend any of the player's walk or expose a missing room.
    flash.getAnimations().forEach(a=>a.cancel());
    flash.style.background="#301c3f";flash.style.opacity="1";
    sfx.play("light-kindled");
  }
  function leave(abandoned=false,cover?:string){
    if(!trip)return;
    if(abandoned||!verdict[kind][exit])silence();
    if(!abandoned&&!preview)store.finishEscape();
    const rescued=kind==="trapdoor"&&!abandoned;
    const home=kind==="home"&&!abandoned;
    const ferry=kind==="ferry"&&!abandoned;
    // A numbered rehearsal must never unlock the campaign's secret door.
    if(rescued&&!preview&&!store.state.cellarDoorOpen)store.toggleCellarDoor();
    const cellar=rescued&&store.state.cellarDoorOpen;
    const crossing=!abandoned&&trip.passage?.crossing;
    const landing=crossing||escapeLanding(store.state,home?"portrait":cellar?"cellar":ferry?"door":"staff");
    if(crossing){
      // Stay attached. Discarding the input manager here drops held keys.
      // Babylon stores glide in world axes. Don't carry it into a side wall.
      camera.movement.resetPanVelocity();
    }else{
      if(!ending)camera.detachControl();
      camera.movement.resetPanVelocity();camera.movement.resetRotationVelocity();
    }
    camera.position.set(landing.x,landing.y,landing.z);
    camera.rotation.set(landing.pitch,landing.yaw,0);
    camera.getViewMatrix(true);
    body?.dispose();body=null;
    trip.story?.dispose?.();trip.scene.dispose();trip=null;
    vision.hidden=true;
    flash.style.opacity="0";
    delete ui.dataset.journey;delete ui.dataset.phase;
    vision.style.removeProperty("--blink");
    saying.classList.remove("credits-roll");saying.style.removeProperty("--travel");
    document.body.classList.remove("curse-active","curse-ending");
    if(crossing){
      flash.getAnimations().forEach(a=>a.cancel());
      if(exit===3)sfx.play("register-cash");
      say(verdict.choices[exit],4.8);return;
    }
    camera.attachControl(canvas,true);canvas.focus({preventScroll:true});
    if(home){response.hidden=true;return;}
    if(kind==="lastCustomer"&&!abandoned){
      fade("#100e16");response.hidden=true;return;
    }
    if(!ferry&&kind!=="wake"&&(kind!=="mimic"||abandoned))sfx.play(cellar?"light-kindled":"register-cash");
    fade(cover??(cellar?"#080507":kind==="daylight"?"#ffeac4":"#9063af"));
    if(!abandoned&&!verdict[kind].length){response.hidden=true;return;}
    say(abandoned?"Back to work, then.":rescued&&!preview&&!cellar?
      thresholdLines["trapdoor.till"]:verdict[kind][exit],4.8);
  }
  function cancel(){
    picker?.cancel();
    if(trip)leave(true);
    silence();
    armed=null;opening=0;response.hidden=true;hint.hidden=true;
  }
  // Keep the live shop status and reticle accessible without activating
  // remote shop commands (including keyboard-generated button clicks).
  hud.addEventListener("click",event=>{
    if(trip){event.preventDefault();event.stopImmediatePropagation();}
  },true);
  function interact(source:"keyboard"|"pointer"){
    if(ready&&!ending&&trip?.story?.interact?.(source)&&kind==="market")body?.play("checkout");
  }
  window.addEventListener("keydown",event=>{
    if(picker?.active){picker.key(event);return;}
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    const code=event.code;
    const travel=travelKeys.has(code);
    if(travel)heldTravel.add(code);
    if(trip){
      if(!ending&&trip.story?.controls&&(travel||ready&&code==="Space")){
        event.preventDefault();event.stopImmediatePropagation();
        if(travel||!event.repeat)trip.story.controls.set(code,true);
        return;
      }
      if(code==="KeyM"||travel)return;
      event.stopImmediatePropagation();event.preventDefault();
      if(!event.repeat&&code==="KeyE")interact("keyboard");
      if(!event.repeat&&(code==="Escape"||code==="KeyQ"))leave(true);
      return;
    }
    if(code!=="KeyQ"&&code!=="KeyO"&&code!=="KeyE")return;
    if(event.target instanceof HTMLElement&&(event.target.isContentEditable||
      ["INPUT","TEXTAREA","SELECT"].includes(event.target.tagName)))return;
    // The reply can outlive the room, even on the far side of the shop.
    if(code==="KeyQ"){
      if(!speech||response.hidden||!shopInput()||event.repeat)return;
      event.preventDefault();event.stopImmediatePropagation();
      cancel();return;
    }
    if(!near())return;
    event.preventDefault();event.stopImmediatePropagation();
    if(event.repeat)return;
    if(code==="KeyO"){
      silence();
      const closed=store.toggleShopClosed();
      armed=null;
      say(closed?"Closed. Those already inside may finish bleeding on the floor.":
        "Open for business. Cash preferred. Next of kin accepted.",3.5);
    }else{
      if(!armed&&picker){
        restoreLock=document.pointerLockElement===canvas;
        if(restoreLock)void document.exitPointerLock();
        camera.detachControl();
        camera.movement.resetPanVelocity();camera.movement.resetRotationVelocity();
        picker.open(journeyAt(store.state.escapeAttempts??0));
        return;
      }
      armed=armed?null:"next";
      if(armed)canvas.focus({preventScroll:true});
    }
    sfx.play("portal-lock");
  },true);
  window.addEventListener("keyup",event=>{
    heldTravel.delete(event.code);
    trip?.story?.controls?.set(event.code,false);
  },true);
  // Pointer events only report the first button down and last button up.
  // Also catch mouse chords so blocking during a held attack works and
  // releasing either button cannot leave it stuck under pointer lock.
  const pressButton=(event:MouseEvent)=>{
    if(ready&&!ending)trip?.story?.controls?.set("Mouse"+event.button,true);
  };
  const releaseButton=(event:MouseEvent)=>trip?.story?.controls?.set("Mouse"+event.button,false);
  canvas.addEventListener("mousedown",pressButton,true);
  window.addEventListener("mouseup",releaseButton,true);
  window.addEventListener("pointerup",releaseButton,true);
  const release=()=>{heldTravel.clear();trip?.story?.controls?.clear();};
  window.addEventListener("blur",release);
  window.addEventListener("pointercancel",release);
  document.addEventListener("visibilitychange",release);
  document.addEventListener("pointerlockchange",()=>{if(!document.pointerLockElement)release();});
  canvas.addEventListener("contextmenu",event=>{if(trip?.story?.controls)event.preventDefault();});
  canvas.addEventListener("pointerdown",event=>{
    if(trip?.story?.controls)pressButton(event);
    else if(trip&&event.button===0)interact("pointer");
    if(trip&&!document.pointerLockElement)void canvas.requestPointerLock()?.catch(()=>{});
  });
  function renderTrip(dt:number){
    if(!trip)return;
    const {lens}=trip;
    if(!ready){
      // Shader frames spent waiting for actors do not warm the actors themselves.
      // Settle a stalled cast before rendering its first visible frame.
      const expired=performance.now()-enteredAt>=14000;
      const cast=trip.story?.castReady?.(expired)??true;
      if(cast==="unavailable"){leave(true);return;}
      const castReady=cast&&(!body||body.settled);
      if((castReady||expired)&&!revealFrames)trip.story?.walk(0);
      trip.render();
      if(!castReady&&!expired)return;
      age+=dt;revealFrames++;
      if(trip.scene.isReady()||age>=5||revealFrames>=45){
        age=0;
        ready=true;speech?.update(lines[kind][0]);
        ui.dataset.journey=kind;flash.style.opacity="0";fade("#573963");
      }
      return;
    }
    if(!ending){
      age+=dt;
      exit=trip.walk(dt);
      if(trip.passage&&exit>=0){leave();return;}
      if(trip.passage?.caption){
        saying.textContent=trip.passage.caption;
      }else if(trip.story?.caption){
        const roll=reduced.matches?undefined:trip.story.roll;
        const line=roll?.text??trip.story.caption();
        saying.classList.toggle("credits-roll",!!roll);
        if(roll)saying.style.setProperty("--travel",String(roll.progress));
        if(saying.textContent!==line)saying.textContent=line;
      }else if(kind==="daylight"&&lens.position.z>8){
        if(saying.textContent!==thresholdLines["daylight.warm"])saying.textContent=thresholdLines["daylight.warm"];
      }
      else if(age>4&&saying.textContent)saying.textContent="";
      if(exit<0)speech?.update(saying.textContent??"");
      if(exit>=0){
        ending=.001;saying.textContent="";
        camera.detachControl();
        document.body.classList.add("curse-ending");
        if(kind==="leash")sfx.play("curse-recoil");
        if(kind==="daylight")sfx.play("light-extinguished");
      }
    }else{
      ending+=dt;
      if(trip.story){
        if(!reduced.matches&&!trip.story.controls)lens.fov=camera.fov+(.96-camera.fov)*ease(ending,0,.6);
        const beat=trip.story.finish(ending,reduced.matches);
        if(beat.done){leave(false,beat.flashColor??"#060408");return;}
        if(ui.dataset.phase!==beat.phase)ui.dataset.phase=beat.phase;
        if(saying.textContent!==beat.caption)saying.textContent=beat.caption;
        speech?.update(beat.caption);
        flash.style.background=beat.flashColor??"#060408";flash.style.opacity=String(beat.blackout);
        vision.style.setProperty("--blink",String(beat.blackout));
        if(!beat.rendered)trip.render();
        return;
      }
      const progress=clamp(ending/(kind==="daylight"?2.45:kind==="leash"?1.43:.49));
      if(kind==="leash"&&!reduced.matches){
        const pull=clamp((progress-.26)/.74);
        lens.position.z=26-25.8*pull*pull;
        lens.fov=camera.fov+.32*Math.sin(pull*Math.PI);
        lens.rotation.z=.055*Math.sin(pull*13)*pull;
      }
      trip.afterWalk?.(dt,progress);
      if(kind==="daylight"){
        ash=progress;
        if(!reduced.matches)lens.rotation.x+=(.21+.53*ease(ash,.35,.88)-lens.rotation.x)*Math.min(1,dt*6);
      }
      flash.style.background=kind==="daylight"?"#fff0c8":"#8052a5";
      flash.style.opacity=String(clamp((progress-.75)*4));
      if(progress>=1){
        leave();return;
      }
    }
    trip.render();
  }
  function update(seconds:number){
    const dt=document.hidden?0:Math.min(.1,seconds);
    time+=dt;
    if(!response.hidden&&(time>=captionUntil||!shopActive()))response.hidden=true;
    const closed=!!store.state.shopClosed;
    document.body.classList.toggle("shop-closed",closed);
    if(trip)return;
    if(response.hidden)silence();
    else speech?.update(response.textContent??"");
    keepsakes(store.state.escapeKeepsakes??0,employee);
    const show=near();
    if(!show)armed=null;
    hint.hidden=!show||!!armed&&!picker;
    if(show){
      const label=armed&&armed!=="next"?routeName(armed):closed?"Shop closed":"Shop open";
      const prompt=armed?"Walk through · E to cancel":picker?"E · Choose escape":"E · Try to leave";
      const text=prompt+"　 /　 O · "+(closed?"Open shop":"Close shop");
      if(title.textContent!==label)title.textContent=label;
      if(action.textContent!==text)action.textContent=text;
    }
    opening=clamp(opening+dt*(armed?1.38:-1.6));
    const aperture=Math.max(opening,clamp((driver.position.y-DOOR_CLOSED_Y)/(DOOR_OPEN_Y-DOOR_CLOSED_Y)));
    door.pose(aperture);
    door.glow.visibility=(closed?.22:.51)+.07*Math.sin(time*2.7);
    veil(time,aperture);
    if(armed&&opening===1&&camera.position.z>=SHOP_PORTAL_DOOR_Z-.88)enter(armed);
  }
  const onCart=()=>!!trip&&kind==="well"&&["title","cart","awake","grin"].includes(ui.dataset.phase??"");
  return {door,update,cancel,
    get cartMusic(){return onCart();},
    get visionMusic(){const score=ready?trip?.story?.score:undefined;return score==="silence"?undefined:score;},
    get visionGain(){
      if(!trip)return 1;
      if(trip.story?.score==="silence"||kind==="lastCustomer")return 0;
      return trip.story?.gain??1;
    },
    get marketMusic(){return !!trip&&ready&&kind==="market"&&trip.story?.score!=="silence";},
    get active(){return !!trip;},
    get showsShop(){return !!trip?.passage&&ready;},
    render(seconds:number){
      const recorded=onCart()||kind==="credits"||kind==="home"||ending&&["boot","penny","ghoul","glass"].includes(kind);
      renderTrip(document.hidden?0:ready&&recorded?seconds:Math.min(.1,seconds));
    }};

}
