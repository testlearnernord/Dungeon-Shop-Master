import {promiseCandle} from "./game/promiseCandle.ts";
import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import type {createThresholdDoor} from "./game/thresholdDoor.ts";
import {createProloguePicture} from "./prologuePicture.ts";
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
  const speaker=dialogue.querySelector("span")!;
  const caption=dialogue.querySelector("p")!;
  const progress=root.querySelector<HTMLElement>(".prologue-progress")!;
  const pause=root.querySelector<HTMLButtonElement>("#pause-prologue")!;
  const skip=root.querySelector<HTMLButtonElement>("#skip-prologue")!;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const time=new PrologueTime();
  const aim=Vector3.Zero();
  const events=new AbortController();
  const {signal}=events;
  const voiceButton=root.querySelector<HTMLButtonElement>("#voice-prologue")!;
  const captionsOnly=root.querySelector<HTMLButtonElement>("#captions-prologue")!;
  const status=root.querySelector<HTMLElement>("#prologue-status")!;
  const voice=new Audio();
  voice.hidden=true;voice.preload="auto";voice.volume=sfx.soundVolume||.65;
  root.append(voice);
  voiceButton.title="Original voice excerpts · unrecorded lines are captioned";
  let voiced=sfx.soundEnabled&&sfx.soundVolume>0;
  let active=true,started=false,paused=false,skipped=false,leaving=false;
  let current=prologueFrame(0,motion.matches);
  let roomDrawn=false,playing=false,blocked=false;
  let picture:ReturnType<typeof createProloguePicture>;
  let candle:ReturnType<typeof promiseCandle>;
  let lens:FreeCamera,fill:PointLight,restore:()=>void;
  let portal:ReturnType<typeof createThresholdDoor>;
  game.inert=true;
  title.prepend(galvikSprite("eye"));
  root.hidden=false;
  if(mode==="preview")skip.textContent="Menu · Esc";

  function updateControls(){
    voiceButton.textContent=blocked?"Play voice":voiced?"Voice on":"Voice off";
    voiceButton.setAttribute("aria-pressed",String(voiced&&!blocked));
    voiceButton.toggleAttribute("data-retry",blocked);
    captionsOnly.hidden=!blocked;
    pause.textContent=paused?"Resume":"Pause";
    const text=!roomDrawn?"Preparing the shop…":blocked?"Choose Play voice to hear Galvik.":
      voiced&&!playing&&!voice.ended&&!paused?"Loading Galvik’s voice…":"";
    if(status.textContent!==text)status.textContent=text;
  }
  function suspended(){return paused||document.hidden||!roomDrawn;}
  function waiting(){return voiced&&!voice.ended&&!playing;}
  function sync(){
    if(leaving)return;
    const hold=suspended();
    if(hold||!voiced){
      playing=false;
      if(!voice.paused)voice.pause();
    }else if(!blocked&&voice.paused&&!voice.ended){
      // A late download or an autoplay rejection must never silently
      // consume the first line. Only 'playing' releases the opening.
      void voice.play().catch(error=>{
        if(!leaving&&voiced&&error.name!=="AbortError"){
          blocked=true;playing=false;sync();
        }
      });
    }
    const stalled=hold||waiting();
    if(stalled)time.suspend();
    if(started)music.setProloguePaused(stalled);
    updateControls();
  }
  function setVoice(enabled:boolean){
    voiced=enabled;blocked=false;playing=false;
    if(enabled){
      if(!voice.src||voice.error)voice.src=import.meta.env.BASE_URL+"audio/voice/galvik-prologue-alric.mp3";
      if(time.seconds>0)voice.currentTime=time.seconds;
    }
    sync();
  }
  voice.addEventListener("playing",()=>{playing=true;sync();},{signal});
  voice.addEventListener("waiting",()=>{playing=false;sync();},{signal});
  voice.addEventListener("ended",()=>{playing=false;sync();},{signal});
  voice.addEventListener("error",()=>{if(voiced){blocked=true;playing=false;sync();}},{signal});
  voiceButton.addEventListener("click",()=>setVoice(blocked||!voiced),{signal});
  captionsOnly.addEventListener("click",()=>setVoice(false),{signal});
  setVoice(voiced);
  function finish(){
    if(leaving)return;
    leaving=true;
    events.abort();
    picture.dispose();
    voice.pause();voice.removeAttribute("src");voice.load();voice.remove();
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
  const toggle=()=>{paused=!paused;sync();};
  pause.addEventListener("click",toggle,{signal});
  skip.addEventListener("click",()=>{skipped=true;},{signal});
  document.addEventListener("visibilitychange",sync,{signal});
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
    get sample(){return current;},
    get seconds(){return time.seconds;},
    get active(){return active;},
    get paused(){return paused;},
    afterRender(canvas:HTMLCanvasElement,castReady=true){
      picture.submitted();
      const drawn=castReady&&picture.present(canvas,current.id,performance.now());
      if(drawn!==roomDrawn){roomDrawn=drawn;sync();}
      curtain.style.opacity=String(roomDrawn?current.fade:1);
    },
    // Build the lantern before the room, so pre-existing meshes and
    // asynchronously imported ones see the same first light slot.
    prepare(scene:Scene){
      fill=new PointLight("prologue-lantern",Vector3.Zero(),scene);
      fill.range=5;fill.renderPriority=10;
      picture=createProloguePicture(scene,root);
    },
    mount(scene:Scene,player:FreeCamera,canvas:HTMLCanvasElement,entrance:typeof portal,onReturn:()=>void){
      player.detachControl();
      lens=new FreeCamera("galvik-prologue",Vector3.Zero(),scene);
      lens.minZ=.012;
      scene.activeCamera=lens;
      candle=promiseCandle(scene,true);
      candle.parent=scene.getMeshByName("counter-top");
      candle.position.set(-.409,.06,.093);
      portal=entrance;
      const labels=scene.meshes.filter(mesh=>mesh.isVisible&&
        (mesh.name==="employee-label-tettel"||mesh.name.startsWith("npc-")&&mesh.name.endsWith("-label")));
      // The first customers are already queued behind the portal. Keep
      // their real avatars out of Alric’s shot until the shop clock starts.
      const queue=scene.transformNodes.filter(node=>node.name.startsWith("npc-")&&!node.parent&&node.isEnabled());
      for(const actor of queue)actor.setEnabled(false);
      for(const label of labels)label.isVisible=false;
      restore=()=>{
        scene.activeCamera=player;
        candle.dispose();fill.dispose();lens.dispose();
        portal.pose(0);portal.root.setEnabled(true);
        for(const actor of queue)actor.setEnabled(true);
        for(const label of labels)label.isVisible=true;
        player.attachControl(canvas,true);canvas.focus({preventScroll:true});
        onReturn();
      };
    },
    frame(){
      if(leaving)return null;
      if(skipped){finish();return null;}
      if(document.hidden||!picture.ready())return null;
      // Render through warm-up, buffering and pause, including on resize.
      picture.beforeRender();
      const now=performance.now();
      const advancing=!suspended()&&!waiting();
      if(!started&&advancing){
        started=true;
        music.setPrologueGain(playing ? .52 : 1);
        music.setScene("shop");
      }
      const previous=time.seconds;
      const t=advancing?time.sample(now,playing?voice.currentTime:null):previous;
      if(t>=PROLOGUE_SECONDS){finish();return null;}
      const frame=prologueFrame(t,motion.matches);
      current=frame;
      const cue=prologueAccent(previous,t);

      if(cue)sfx.play(cue);
      // Duck the score only under speech actually present on the cut.
      const distance=Math.min(Math.abs(t-34.75)-.69,Math.abs(t-61)-1.21);
      music.setPrologueGain(playing?.52+.48*Math.max(0,Math.min(1,distance/.36)):1);
      const pulse=motion.matches?0:Math.sin(t*2.52);
      const atDoor=frame.id==="threshold";
      candle.setEnabled(frame.id!=="credit");
      portal.root.setEnabled(atDoor||frame.id==="home");
      portal.pose(atDoor?Math.min(1,(t-8)/1.21):0);
      portal.glow.visibility=.36+.09*pulse;
      lens.position.set(frame.x,frame.y,frame.z);
      aim.set(frame.aimX,frame.aimY,frame.aimZ);
      if(frame.id==="promise"){
        const base=candle.computeWorldMatrix(true).getTranslation();
        lens.position.addInPlace(base);aim.addInPlace(base);
      }
      lens.setTarget(aim);
      lens.fov=frame.fov;
      fill.position.set(lens.position.x-.45,lens.position.y+.39,lens.position.z);
      if(frame.shade==="ice")fill.diffuse.set(.36,.7,1);
      else if(frame.shade==="violet")fill.diffuse.set(.7,.44,1);
      else fill.diffuse.set(1,frame.shade==="fire" ? .62 : .78,.44);
      fill.intensity=(frame.id==="portrait" ? .08 : frame.shade ? .94 : .38)*frame.matte;
      if(frame.id==="trap"||frame.id==="wall"){
        // Stay over the real table while its GLB loads. The stage maps the
        // shot to crypt space as soon as the miniature is available.
        lens.position.set(.1,-2.75,-32.35);
        lens.setTarget(aim.set(0,-3.49,-33));
        fill.position.set(.22,-3.18,-32.74);
        fill.intensity=.24;
      }
      if(atDoor){
        fill.position.set(SHOP_PORTAL_X-.7,1.86,SHOP_PORTAL_DOOR_Z-1.72);
        fill.diffuse.set(.57,.33,1);fill.intensity=.85+.16*pulse;
      }
      if(started&&root.dataset.shot!==frame.id)root.dataset.shot=frame.id;
      root.style.setProperty("--matte",String(frame.matte));
      chapter.style.opacity=String(Math.max(0,Math.min(1,9-t)));
      title.style.opacity=String(frame.title);
      dialogue.style.opacity=String(frame.captionAlpha);
      if(speaker.textContent!==frame.speaker)speaker.textContent=frame.speaker;
      if(caption.textContent!==frame.caption)caption.textContent=frame.caption;
      progress.style.transform="scaleX("+frame.fraction+")";
      return lens;
    },
  };
}
