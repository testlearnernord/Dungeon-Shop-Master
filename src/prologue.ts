import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {aura} from "./game/arenaDressing.ts";
import {SHOP_PORTAL_X,SHOP_PORTAL_DOOR_Z} from "./game/shopPortal.ts";
import type {GameSfx} from "./gameSfx.ts";
import type {Scene} from "@babylonjs/core/scene";
import {PROLOGUE_SECONDS,PrologueTime,prologueFrame,prologueAccent} from "./game/galvikPrologue.ts";
import {galvikSprite} from "./galvikPowerSprites.ts";
import type {SceneSoundtrack} from "./soundtrack.ts";
import "./prologue.css";

/** One temporary lens in the real shop. This director has no GameStore. */
export function createPrologue(mode:"new"|"preview",music:SceneSoundtrack,sfx:GameSfx){
  const root=document.querySelector<HTMLElement>("#galvik-prologue")!;
  const game=document.querySelector<HTMLElement>("#game")!;
  const curtain=root.querySelector<HTMLElement>(".prologue-curtain")!;
  const chapter=root.querySelector<HTMLElement>(".prologue-chapter")!;
  const title=root.querySelector<HTMLElement>(".prologue-title")!;
  const dialogue=root.querySelector<HTMLElement>(".prologue-dialogue")!;
  const caption=dialogue.querySelector("p")!;
  const progress=root.querySelector<HTMLElement>(".prologue-progress")!;
  const pause=root.querySelector<HTMLButtonElement>("#pause-prologue")!;
  const skip=root.querySelector<HTMLButtonElement>("#skip-prologue")!;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const time=new PrologueTime();
  const aim=Vector3.Zero();
  const events=new AbortController();
  const {signal}=events;
  const voice=sfx.soundEnabled&&sfx.soundVolume>0?new Audio(import.meta.env.BASE_URL+"audio/voice/galvik-prologue.mp3"):null;
  let active=true,started=false,paused=false,skipped=false,leaving=false;
  let lens:FreeCamera,fill:PointLight,restore:()=>void;
  let portal:ReturnType<typeof aura>,strike:()=>void;
  game.inert=true;
  title.prepend(galvikSprite("eye"));
  root.hidden=false;
  if(mode==="preview")skip.textContent="Menu · Esc";
  if(voice){
    voice.hidden=true;voice.volume=sfx.soundVolume;voice.preload="auto";root.append(voice);
    // If a slow download misses the opening, rejoin the current cut.
    voice.addEventListener("playing",()=>{
      const cue=Math.max(time.seconds,music.shopPlayhead??0);
      if(Math.abs(voice.currentTime-cue)>.2&&cue<voice.duration)voice.currentTime=cue;
    },{signal});
  }
  function speak(){
    if(voice&&!voice.ended&&!voice.error)void voice.play().catch(()=>music.setPrologueGain(1));
  }
  function syncPause(){
    time.suspend();
    pause.textContent=paused?"Resume":"Pause";
    if(!started||leaving)return;
    const suspended=paused||document.hidden;
    music.setProloguePaused(suspended);
    if(suspended)voice?.pause();else speak();
  }
  function finish(){
    if(leaving)return;
    leaving=true;
    events.abort();
    voice?.pause();voice?.removeAttribute("src");voice?.load();voice?.remove();
    music.setPrologueGain(1);
    if(mode==="preview"){
      curtain.style.opacity="1";
      location.reload();
      return;
    }
    music.setScene("shop");
    music.setProloguePaused(false);
    root.hidden=true;game.inert=false;
    document.body.classList.remove("prologue-active");
    active=false;
    restore();
  }
  const toggle=()=>{paused=!paused;syncPause();};
  pause.addEventListener("click",toggle,{signal});
  skip.addEventListener("click",()=>{skipped=true;},{signal});
  document.addEventListener("visibilitychange",syncPause,{signal});
  window.addEventListener("keydown",event=>{
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    event.stopImmediatePropagation();
    if(event.code==="Tab"||event.code==="Enter"&&root.contains(document.activeElement))return;
    event.preventDefault();
    if(event.repeat)return;
    if(event.code==="Escape")skipped=true;
    if(event.code==="Space")toggle();
  },{capture:true,signal});
  return {
    get active(){return active;},
    mount(scene:Scene,player:FreeCamera,canvas:HTMLCanvasElement,flash:()=>void,onReturn:()=>void){
      player.detachControl();
      lens=new FreeCamera("galvik-prologue",Vector3.Zero(),scene);
      lens.minZ=.012;
      scene.activeCamera=lens;
      fill=new PointLight("prologue-lantern",Vector3.Zero(),scene);
      fill.range=5;fill.renderPriority=10;
      strike=flash;
      portal=aura(scene,SHOP_PORTAL_X,1.69,SHOP_PORTAL_DOOR_Z-.22,"#9765ff",4,.6);
      const labels=scene.meshes.filter(mesh=>mesh.isVisible&&
        (mesh.name==="employee-label-tettel"||mesh.name.startsWith("npc-")&&mesh.name.endsWith("-label")));
      for(const label of labels)label.isVisible=false;
      restore=()=>{
        scene.activeCamera=player;
        fill.dispose();lens.dispose();
        portal.dispose();
        for(const label of labels)label.isVisible=true;
        player.attachControl(canvas,true);canvas.focus({preventScroll:true});
        onReturn();
      };
    },
    frame(){
      if(leaving)return null;
      if(skipped){finish();return null;}
      if(document.hidden||paused)return null;
      if(!started){
        started=true;
        music.setPrologueGain(voice?.error||!voice?1:.52);
        music.setScene("shop");
        speak();
      }
      const media=voice&&!voice.paused&&voice.readyState>=2?voice.currentTime:music.shopPlayhead;
      const previous=time.seconds;
      const t=time.sample(performance.now(),media);
      if(t>=PROLOGUE_SECONDS){finish();return null;}
      const frame=prologueFrame(t,motion.matches);
      const cue=prologueAccent(previous,t);
      if(cue==="forge-hammer"&&!motion.matches)strike();
      if(cue)sfx.play(cue);
      if(voice&&!voice.paused&&t-voice.currentTime>1)voice.pause();
      const speaking=voice&&!voice.paused&&!voice.error;
      music.setPrologueGain(speaking ? .52+.48*Math.max(0,t-59.4)/1.3 : 1);
      const pulse=motion.matches?0:Math.sin(t*2.52);
      portal.visibility=frame.matte*(.53+.12*pulse);
      lens.position.set(frame.x,frame.y,frame.z);
      lens.setTarget(aim.set(frame.aimX,frame.aimY,frame.aimZ));
      lens.fov=frame.fov;
      fill.position.set(frame.x-.45,frame.y+.39,frame.z);
      if(frame.shade==="ice")fill.diffuse.set(.36,.7,1);
      else if(frame.shade==="violet")fill.diffuse.set(.7,.44,1);
      else fill.diffuse.set(1,frame.shade==="fire" ? .62 : .78,.44);
      fill.intensity=(frame.id==="portrait" ? .08 : frame.shade ? .94 : .38)*frame.matte;
      if(frame.id==="threshold"||frame.id==="footsteps"){
        fill.position.set(SHOP_PORTAL_X,1.53,SHOP_PORTAL_DOOR_Z-1.3);
        fill.diffuse.set(.57,.33,1);fill.intensity=1.6+.3*pulse;
      }
      root.dataset.shot=frame.id;
      root.style.setProperty("--matte",String(frame.matte));
      curtain.style.opacity=String(frame.darkness);
      chapter.style.opacity=String(Math.max(0,Math.min(1,t*1.25,5.5-t)));
      title.style.opacity=String(frame.title);
      dialogue.style.opacity=String(frame.captionAlpha);
      if(caption.textContent!==frame.caption)caption.textContent=frame.caption;
      progress.style.transform="scaleX("+frame.fraction+")";
      return lens;
    },
  };
}
