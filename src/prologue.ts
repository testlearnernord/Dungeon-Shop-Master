import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {createProloguePicture} from "./prologuePicture.ts";
import {shopFinish} from "./game/shopJoinery.ts";
import {aura,Stonework} from "./game/arenaDressing.ts";
import {SHOP_PORTAL_X,SHOP_PORTAL_DOOR_Z} from "./game/shopPortal.ts";
import type {GameSfx} from "./gameSfx.ts";
import type {Scene} from "@babylonjs/core/scene";
import {PROLOGUE_SECONDS,PrologueTime,prologueFrame,prologueAccent} from "./game/galvikPrologue.ts";
import {galvikSprite} from "./galvikPowerSprites.ts";
import type {SceneSoundtrack} from "./soundtrack.ts";
import "./prologue.css";

/** The curse seen through Galvik's eyes. All ornament is grouped by
 * material and leaves with the lens. The physical portal never moves. */
function createThreshold(scene:Scene){
  const root=new TransformNode("prologue-threshold",scene);
  root.position.set(SHOP_PORTAL_X,1.52,SHOP_PORTAL_DOOR_Z-.16);
  const {woodEdge,wood,iron,bronze,gold,amethyst}=shopFinish(scene);
  const door=new Stonework(scene,"prologue-door");
  door.block(iron,0,.47,0,2.38,4,.045);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++)door.block(wood,(.12+.223*i)*side,.47,-.034,.215,3.98,.034);
    for(const x of [.035,1.09]){
      door.block(woodEdge,x*side,.47,-.07,.095,3.96,.07);
      door.block(bronze,x*side,.47,-.111,.012,3.94,.014);
    }
    for(const y of [-1.25,-.87,.87,1.25]){
      door.block(iron,.57*side,y,-.086,1.06,.105,.055);
      for(const x of [.22,.53,.86])door.drum(bronze,x*side,y,-.125,.056,.028,.039,8).rotation.x=Math.PI/2;
    }
  }
  door.drum(iron,0,0,-.139,1.52,.087,1.54,48).rotation.x=Math.PI/2;
  for(const r of [1.48,1.27,1.06])door.ring(bronze,0,0,-.19,r,.037);
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12;
    door.block(i%3?gold:amethyst,.69*Math.sin(angle),.69*Math.cos(angle),-.2,
      .037,i%3 ? .055 : .093,.035).rotation.z=Math.PI/4-angle;
    if(i%3===0)door.block(gold,.37*Math.sin(angle),.37*Math.cos(angle),-.198,.044,.26,.033).rotation.z=-angle;
  }
  door.ring(gold,0,0,-.21,.43,.042);
  door.drum(amethyst,0,0,-.22,.39,.135,.16,8).rotation.x=-Math.PI/2;
  door.finish(root);
  const glow=aura(scene,0,0,-.33,"#9f68ff",2.35,.48);
  glow.parent=root;
  return {root,glow};
}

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
  const voice=sfx.soundEnabled&&sfx.soundVolume>0?new Audio(import.meta.env.BASE_URL+"audio/voice/galvik-prologue.mp3?v=morning"):null;
  let active=true,started=false,paused=false,skipped=false,leaving=false;
  const picture=createProloguePicture(root,curtain);
  let current=prologueFrame(0,motion.matches);
  let roomDrawn=false,warmStart:number|null=null;
  let lens:FreeCamera,fill:PointLight,restore:()=>void;
  let portal:ReturnType<typeof createThreshold>,strike:()=>void;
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
    picture.dispose();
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
    get paused(){return paused;},
    afterRender(canvas:HTMLCanvasElement){
      roomDrawn=picture.present(canvas,current,performance.now());
    },
    mount(scene:Scene,player:FreeCamera,canvas:HTMLCanvasElement,flash:()=>void,onReturn:()=>void){
      player.detachControl();
      lens=new FreeCamera("galvik-prologue",Vector3.Zero(),scene);
      lens.minZ=.012;
      scene.activeCamera=lens;
      fill=new PointLight("prologue-lantern",Vector3.Zero(),scene);
      fill.range=5;fill.renderPriority=10;
      strike=flash;
      portal=createThreshold(scene);
      const labels=scene.meshes.filter(mesh=>mesh.isVisible&&
        (mesh.name==="employee-label-tettel"||mesh.name.startsWith("npc-")&&mesh.name.endsWith("-label")));
      for(const label of labels)label.isVisible=false;
      restore=()=>{
        scene.activeCamera=player;
        fill.dispose();lens.dispose();
        portal.root.dispose();
        for(const label of labels)label.isVisible=true;
        player.attachControl(canvas,true);canvas.focus({preventScroll:true});
        onReturn();
      };
    },
    frame(){
      if(leaving)return null;
      if(skipped){finish();return null;}
      if(document.hidden)return null;
      // The WebGL canvas has no preserved drawing buffer. Redraw the held
      // shot even on pause so a resize or late model upload cannot erase it.
      if(paused)return started?lens:null;
      const now=performance.now();
      if(!started){
        // Do not start the score on isolated emissive effects. A cold driver
        // has a short grace period before the first still takes over.
        warmStart??=now;
        if(roomDrawn||now-warmStart>=3500){
          started=true;
          music.setPrologueGain(voice&&!voice.error ? .52 : 1);
          music.setScene("shop");
          speak();
        }
      }
      const media=voice&&!voice.paused&&voice.readyState>=2?voice.currentTime:music.shopPlayhead;
      const previous=time.seconds;
      const t=started?time.sample(now,media):0;
      if(t>=PROLOGUE_SECONDS){finish();return null;}
      const frame=prologueFrame(t,motion.matches);
      current=frame;
      const cue=prologueAccent(previous,t);
      if(cue==="forge-hammer"&&!motion.matches)strike();
      if(cue)sfx.play(cue);
      if(voice&&!voice.paused&&t-voice.currentTime>1)voice.pause();
      const speaking=voice&&!voice.paused&&!voice.error;
      music.setPrologueGain(speaking ? .52+.48*Math.max(0,t-91.6)/2.5 : 1);
      const pulse=motion.matches?0:Math.sin(t*2.52);
      const atDoor=frame.id==="threshold"||frame.id==="footsteps";
      portal.root.setEnabled(atDoor);
      portal.glow.visibility=.36+.09*pulse;
      lens.position.set(frame.x,frame.y,frame.z);
      lens.setTarget(aim.set(frame.aimX,frame.aimY,frame.aimZ));
      lens.fov=frame.fov;
      fill.position.set(frame.x-.45,frame.y+.39,frame.z);
      if(frame.shade==="ice")fill.diffuse.set(.36,.7,1);
      else if(frame.shade==="violet")fill.diffuse.set(.7,.44,1);
      else fill.diffuse.set(1,frame.shade==="fire" ? .62 : .78,.44);
      fill.intensity=(frame.id==="portrait" ? .08 : frame.shade ? .94 : .38)*frame.matte;
      if(atDoor){
        fill.position.set(SHOP_PORTAL_X,1.53,SHOP_PORTAL_DOOR_Z-1.3);
        fill.diffuse.set(.57,.33,1);fill.intensity=.85+.16*pulse;
      }
      if(started&&root.dataset.shot!==frame.id)root.dataset.shot=frame.id;
      root.style.setProperty("--matte",String(frame.matte));
      chapter.style.opacity=String(Math.max(0,Math.min(1,9-t)));
      title.style.opacity=String(frame.title);
      dialogue.style.opacity=String(frame.captionAlpha);
      if(caption.textContent!==frame.caption)caption.textContent=frame.caption;
      progress.style.transform="scaleX("+frame.fraction+")";
      return lens;
    },
  };
}
