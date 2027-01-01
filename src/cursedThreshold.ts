import type {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import type {Scene} from "@babylonjs/core/scene";
import type {GameStore} from "./game/gameStore.ts";
import type {GameSfx} from "./gameSfx.ts";
import {counterDockPoint} from "./game/shopLayout.ts";
import {DOOR_CLOSED_Y,DOOR_OPEN_Y,SHOP_PORTAL_DOOR_Z,SHOP_PORTAL_X} from "./game/shopPortal.ts";
import {createThresholdDoor,portalVeil} from "./game/thresholdDoor.ts";
import {createEscapeRoom} from "./game/escapeRooms.ts";
import {journeyAt,type Journey} from "./game/escapeJourney.ts";
import {CELLAR_ENTRY_X,CELLAR_FLOOR_Y} from "./game/cellarRoom.ts";
import type {TettelVisual} from "./game/tettelVisual.ts";
import {createMerchantActions} from "./game/merchantActions.ts";
import "./cursedThreshold.css";

const lines={
  trapdoor:["Fresh timber. Somebody’s been busy."],
  ferry:["Passage to the other side. One way."],
  wake:["Lilies. Someone’s gone to considerable expense."],
  choices:["Three ways out. Generous of it.","I distinctly remember dying in this room."],
  leash:["I can hear the wind.","A little further. Don’t look back."],
  daylight:["I’d forgotten what green looked like.","Gods. It’s still there."],
};
const verdict={
  trapdoor:["He put me with the returns. Fair enough."],
  ferry:["The other side. Of the bloody counter."],
  wake:["Lovely service. I’d have stayed for the burial."],
  choices:["Home. I suppose that’s what it calls this.","Freedom. Apparently there’s a service charge.",
    "Mercy. It put me on the side with the chair."],
  leash:["Centuries on a leash. Still haven’t learnt to heel."],
  daylight:["I got to feel the sun. Briefly. Then I was the dust in it."],
};
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const travelKeys=new Set(["KeyW","KeyS","KeyA","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ShiftLeft","ShiftRight"]);

/** The world continues on its own clock. Nothing in the vision owns a tick. */
export function setupCursedThreshold(scene:Scene,camera:UniversalCamera,canvas:HTMLCanvasElement,
  store:GameStore,sfx:GameSfx,shopActive:()=>boolean,employee:()=>TettelVisual){
  const door=createThresholdDoor(scene,"shop-threshold",SHOP_PORTAL_X,SHOP_PORTAL_DOOR_Z-.16);
  const driver=scene.getMeshByName("cursed-portal-door")!;
  const veil=portalVeil(scene,SHOP_PORTAL_X,SHOP_PORTAL_DOOR_Z+1.25);
  const ui=document.createElement("section");
  ui.id="threshold";
  ui.innerHTML=`<div class="ward-hint" hidden><strong></strong><span></span></div>
    <div class="ward-letterbox" hidden><small>W A S D · Walk　 /　 Q · Return</small>
    <p></p></div><div class="ward-flash"></div><canvas hidden></canvas>
    <div class="ward-verdict" role="status" hidden></div>`;
  document.body.append(ui);
  const hint=ui.querySelector<HTMLElement>(".ward-hint")!;
  const title=hint.querySelector("strong")!,action=hint.querySelector("span")!;
  const vision=ui.querySelector<HTMLElement>(".ward-letterbox")!;
  const controls=vision.querySelector("small")!;
  const saying=vision.querySelector("p")!;
  const response=ui.querySelector<HTMLElement>(".ward-verdict")!;
  const dust=ui.querySelector("canvas")!;
  const flash=ui.querySelector<HTMLElement>(".ward-flash")!;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const keys=new Set<string>();
  let time=0,armed=false,opening=0,captionUntil=0;
  let trip:ReturnType<typeof createEscapeRoom>|null=null;
  let body:ReturnType<typeof createMerchantActions>|null=null;
  let kind:Journey="choices",age=0,ending=0,exit=0,ash=0,ready=false;
  const near=()=>shopActive()&&Math.abs(camera.position.x-SHOP_PORTAL_X)<1.32&&
    camera.position.z>=6.55&&camera.position.y>1&&Math.cos(camera.rotation.y)>.48&&
    !document.querySelector("dialog[open]")&&!document.body.classList.contains("blueprint-active");
  const say=(text:string,seconds:number)=>{
    response.textContent=text;response.hidden=false;captionUntil=time+seconds;
  };
  function fade(colour:string){
    flash.style.background=colour;
    flash.animate([{opacity:reduced.matches?.35:.98},{opacity:0}],{duration:720,easing:"ease-out"});
  }
  function enter(){
    kind=journeyAt(store.state.escapeAttempts??0);
    trip=createEscapeRoom({shop:scene,state:store.state,sfx,employee},kind);
    controls.textContent="W A S D · Walk　 /　 Q · Return";
    age=ending=ash=0;ready=false;
    body=createMerchantActions(trip.scene,trip.lens,()=>sfx.soundEnabled,()=>sfx.soundVolume,
      ()=>!trip?.story||!ending,()=>ash);
    camera.detachControl();
    store.beginEscape();
    armed=false;opening=0;hint.hidden=true;response.hidden=true;
    document.body.classList.add("curse-active");
    vision.hidden=false;saying.textContent=lines[kind][0];
    // Keep a veil until Babylon has compiled the new set. Shader warmup
    // must not spend any of the player's walk or expose a missing room.
    flash.style.background="#301c3f";flash.style.opacity="1";
    sfx.play("light-kindled");
  }
  function leave(abandoned=false){
    if(!trip)return;
    const {shopLayout}=store.state;
    const dock=counterDockPoint(shopLayout,"staff");
    const rescued=kind==="trapdoor"&&!abandoned;
    // The landing is reserved by all cellar placement validators. Respect
    // blocked legacy portrait swings instead of trapping the player below.
    if(rescued&&!store.state.cellarDoorOpen)store.toggleCellarDoor();
    const cellar=rescued&&store.state.cellarDoorOpen;
    if(cellar){
      camera.position.set(CELLAR_ENTRY_X,CELLAR_FLOOR_Y+1.7,-20.56);
      camera.rotation.set(.12,Math.PI,0);
    }else{
      camera.position.set(dock.x,1.7,dock.z);
      camera.rotation.set(.26,Math.atan2(shopLayout.counter.x-dock.x,shopLayout.counter.z-dock.z),0);
    }
    camera.cameraDirection.setAll(0);camera.cameraRotation.setAll(0);
    body?.dispose();body=null;
    trip.story?.dispose?.();trip.scene.dispose();trip=null;
    keys.clear();vision.hidden=dust.hidden=true;
    flash.style.opacity="0";
    delete ui.dataset.journey;delete ui.dataset.phase;
    vision.style.removeProperty("--blink");
    document.body.classList.remove("curse-active");
    camera.attachControl(canvas,true);canvas.focus({preventScroll:true});
    sfx.play(cellar?"light-kindled":"register-cash");
    fade(cellar?"#080507":kind==="daylight"?"#ffeac4":"#9063af");
    say(abandoned?"Back to work, then.":rescued&&!cellar?
      "Couldn’t open the cellar. He left me at the till.":verdict[kind][exit],4.8);
  }
  function cancel(){
    if(trip)leave(true);
    armed=false;opening=0;response.hidden=true;hint.hidden=true;
  }
  window.addEventListener("keydown",event=>{
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    const code=event.code;
    if(travelKeys.has(code))keys.add(code);
    if(trip){
      if(code==="KeyM")return;
      event.stopImmediatePropagation();event.preventDefault();
      if(!event.repeat&&(code==="Escape"||code==="KeyQ"))leave(true);
      return;
    }
    if((code!=="KeyO"&&code!=="KeyE")||!near()||
      (event.target instanceof HTMLElement&&(event.target.isContentEditable||
        ["INPUT","TEXTAREA","SELECT"].includes(event.target.tagName))))return;
    event.preventDefault();event.stopImmediatePropagation();
    if(event.repeat)return;
    if(code==="KeyO"){
      const closed=store.toggleShopClosed();
      armed=false;
      say(closed?"Closed. Those already inside may finish bleeding on the floor.":
        "Open for business. Cash preferred. Next of kin accepted.",3.5);
    }else armed=!armed;
    sfx.play("portal-lock");
  },true);
  window.addEventListener("keyup",event=>keys.delete(event.code),true);
  window.addEventListener("blur",()=>keys.clear());
  window.addEventListener("pointerdown",event=>{
    if(!trip)return;
    event.stopImmediatePropagation();
    if(!document.pointerLockElement)void canvas.requestPointerLock()?.catch(()=>{});
  },true);
  window.addEventListener("mousemove",event=>{
    if(!trip||!ready||ending||(!document.pointerLockElement&&!event.buttons))return;
    const rot=trip.lens.rotation;
    rot.y+=event.movementX/camera.angularSensibility;
    rot.x=Math.min(1.25,Math.max(-1.25,rot.x+event.movementY/camera.angularSensibility));
  });
  const held=(a:string,b:string)=>Number(keys.has(a)||keys.has(b));
  function renderTrip(dt:number){
    if(!trip)return;
    const {lens}=trip;
    if(!ready){
      trip.scene.render();
      age+=dt;
      const castReady=trip.story?.castReady?.()??true;
      if((castReady&&trip.scene.isReady())||age>=5||(castReady&&trip.scene.getFrameId()>=45)){
        age=0;
        ready=true;ui.dataset.journey=kind;flash.style.opacity="0";fade("#573963");
      }
      return;
    }
    if(!ending){
      age+=dt;
      const forward=held("KeyW","ArrowUp")-held("KeyS","ArrowDown");
      const right=held("KeyD","ArrowRight")-held("KeyA","ArrowLeft");
      const speed=(held("ShiftLeft","ShiftRight")?5.9:3.4)/Math.max(1,Math.hypot(forward,right));
      exit=trip.walk(dt,speed*forward,speed*right);
      if(kind==="daylight"&&lens.position.z>8){
        if(saying.textContent!=="Oh. It’s warm.")saying.textContent="Oh. It’s warm.";
      }
      else if(age>4&&saying.textContent)saying.textContent="";
      if(exit>=0){
        ending=.001;saying.textContent="";
        if(trip.story)controls.textContent="Q · Return";
        if(kind==="leash")sfx.play("curse-recoil");
        if(kind==="daylight")sfx.play("light-extinguished");
      }
    }else{
      ending+=dt;
      if(trip.story){
        const beat=trip.story.finish(ending,reduced.matches);
        if(beat.done){leave();return;}
        if(ui.dataset.phase!==beat.phase)ui.dataset.phase=beat.phase;
        if(saying.textContent!==beat.caption)saying.textContent=beat.caption;
        flash.style.background="#060408";flash.style.opacity=String(beat.blackout);
        vision.style.setProperty("--blink",String(beat.blackout));
        if(!beat.rendered)trip.scene.render();
        return;
      }
      const progress=clamp(ending/(kind==="daylight"?2.45:kind==="leash"?1.43:.49));
      if(kind==="leash"&&!reduced.matches){
        const pull=clamp((progress-.26)/.74);
        lens.position.z=26-25.8*pull*pull;
        lens.fov=.96+.32*Math.sin(pull*Math.PI);
        lens.rotation.z=.055*Math.sin(pull*13)*pull;
      }
      if(kind==="daylight"){
        ash=progress;
        drawAsh(dust,ash);
      }
      flash.style.background=kind==="daylight"?"#fff0c8":"#8052a5";
      flash.style.opacity=String(clamp((progress-.75)*4));
      if(progress>=1){
        leave();return;
      }
    }
    trip.scene.render();
  }
  function update(seconds:number){
    const dt=document.hidden?0:Math.min(.1,seconds);
    time+=dt;
    if(!response.hidden&&(time>=captionUntil||!shopActive()))response.hidden=true;
    const closed=!!store.state.shopClosed;
    document.body.classList.toggle("shop-closed",closed);
    if(trip)return;
    const show=near();
    if(!show)armed=false;
    hint.hidden=!show;
    if(show){
      const label=closed?"Shop closed":"Shop open";
      const text=(armed?"Walk through the seal":"E · Try to leave")+"　 /　 O · "+(closed?"Open shop":"Close shop");
      if(title.textContent!==label)title.textContent=label;
      if(action.textContent!==text)action.textContent=text;
    }
    opening=clamp(opening+dt*(armed?1.38:-1.6));
    const aperture=Math.max(opening,clamp((driver.position.y-DOOR_CLOSED_Y)/(DOOR_OPEN_Y-DOOR_CLOSED_Y)));
    door.pose(aperture);
    door.glow.visibility=(closed?.22:.51)+.07*Math.sin(time*2.7);
    veil(time,aperture);
    if(armed&&opening===1&&camera.position.z>=SHOP_PORTAL_DOOR_Z-.88)enter();
  }
  return {door,update,cancel,get active(){return !!trip;},
    render:(seconds:number)=>renderTrip(document.hidden?0:Math.min(.1,seconds))};
}

/** Wind carries two streams of ash away from Galvik's outstretched hands. */
function drawAsh(canvas:HTMLCanvasElement,t:number){
  if(canvas.hidden){
    canvas.hidden=false;canvas.width=innerWidth;canvas.height=innerHeight;
  }
  const c=canvas.getContext("2d")!,w=canvas.width,h=canvas.height;
  c.clearRect(0,0,w,h);
  for(let i=0;i<1400;i++){
    const u=(t-.21-(i%127)/277)*2;
    if(u<=0||u>=1)continue;
    const side=i%2?1:-1;
    const x=w*.5+h*(side*(.26+.083*Math.sin(i*12))+u*(.24+.26*Math.cos(i)));
    const y=h*(.62+.086*Math.cos(i*13)-u*(.33+.46*Math.sin(i*7)));
    const size=h*(.0017+.0038*(i%13)/13);
    c.globalAlpha=Math.sin(u*Math.PI);
    c.fillStyle=["#33252b","#ffeb98","#8f613c","#fffbd0","#38202a"][i%5];
    c.fillRect(x,y,size,size);
  }
}
