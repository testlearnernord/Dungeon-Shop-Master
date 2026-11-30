import {uiIcon} from "./uiIcons.ts";
import {SCENE_TRACKS,SCENE_FADE_MS,AMBIENT_FADE_MS,isAmbientScene,alignedAmbientTime,
  type SoundtrackScene} from "./soundtrackPolicy.ts";
export type {SoundtrackScene} from "./soundtrackPolicy.ts";

const PREFERENCE_KEY="dungeon-shop-master-music-v1";
type Preferences={enabled:boolean;volume:number;legacy:Partial<Record<SoundtrackScene,boolean>>};
const sceneKeys=Object.keys(SCENE_TRACKS) as SoundtrackScene[];
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
function loadPreferences():Preferences{
  const defaults:Preferences={enabled:true,volume:.35,legacy:{}};
  try{
    const raw=window.localStorage.getItem(PREFERENCE_KEY);
    if(!raw)return defaults;
    const value=JSON.parse(raw) as Partial<Preferences>|null;
    if(!value||typeof value!=="object")return defaults;
    const legacy:Preferences["legacy"]={};
    for(const scene of sceneKeys)if(SCENE_TRACKS[scene].length>1&&value.legacy?.[scene]===true)legacy[scene]=true;
    return {enabled:typeof value.enabled==="boolean"?value.enabled:defaults.enabled,
      volume:typeof value.volume==="number"&&Number.isFinite(value.volume)?clamp(value.volume):defaults.volume,legacy};
  }catch{return defaults;}
}

/** Presentation-side audio only. No campaign writes, timers or RNG. */
export class SceneSoundtrack {
  private readonly tracks=new Map<SoundtrackScene,HTMLAudioElement[]>();
  private readonly toggle:HTMLButtonElement;
  private readonly slider:HTMLInputElement;
  private readonly label:HTMLElement;
  private readonly status:HTMLElement;
  private readonly variant:HTMLSelectElement;
  private readonly variantRow:HTMLElement;
  private readonly legacy:Preferences["legacy"];
  private scene:SoundtrackScene;
  private enabled:boolean;
  private volume:number;
  private arenaMixActive=false;
  private resting=false;
  private arenaVolume=.16;
  private started=false;
  private error:string|null=null;
  private transitionId=0;
  private combatEntrySeconds=0;
  private animationFrame:number|null=null;

  constructor(initial:SoundtrackScene="shop"){
    this.scene=initial;
    const panel=document.querySelector<HTMLElement>("#music-panel")!;
    this.toggle=document.querySelector<HTMLButtonElement>("#music-toggle")!;
    this.slider=document.querySelector<HTMLInputElement>("#music-volume")!;
    this.label=document.querySelector<HTMLElement>("#music-track")!;
    this.status=document.querySelector<HTMLElement>("#music-status")!;
    this.variant=document.querySelector<HTMLSelectElement>("#music-variant")!;
    this.variantRow=document.querySelector<HTMLElement>("#music-variant-row")!;
    panel.querySelector(".music-heading > span")?.replaceWith(uiIcon("speaker"));
    const preferences=loadPreferences();
    this.enabled=preferences.enabled;this.volume=preferences.volume;this.legacy=preferences.legacy;
    for(const scene of sceneKeys){
      this.tracks.set(scene,SCENE_TRACKS[scene].map((track,index)=>{
        const audio=new Audio(import.meta.env.BASE_URL+"audio/"+track.file);
        audio.id="music-"+scene+(index?"-legacy":"")+"-audio";
        audio.loop=true;
        audio.preload=isAmbientScene(scene)&&index===0?"metadata":"none";
        audio.volume=0;audio.hidden=true;audio.setAttribute("aria-hidden","true");
        audio.addEventListener("error",()=>{
          if(this.audioFor(this.scene)!==audio||!this.enabled)return;
          this.fail("Audio file unavailable");
        });
        panel.append(audio);return audio;
      }));
    }
    this.toggle.addEventListener("click",()=>{
      this.enabled=!this.enabled;this.savePreferences();
      if(this.enabled)this.start();else{this.cancelFade();this.pauseAll();this.started=false;}
      this.renderUi();
    });
    this.slider.addEventListener("input",()=>{
      const value=clamp(Number(this.slider.value)/100);
      if(this.arenaMixActive)this.arenaVolume=value;
      else{this.volume=value;this.savePreferences();}
      if(this.enabled&&!this.started)this.start();
      else if(this.enabled&&this.animationFrame===null)this.audioFor(this.scene).volume=this.soundVolume;
      this.renderUi();
    });
    this.variant.addEventListener("change",()=>{
      if(SCENE_TRACKS[this.scene].length<2)return;
      const previous=this.audioFor(this.scene);
      this.legacy[this.scene]=this.variant.value==="1";this.savePreferences();
      if(this.enabled&&this.started&&previous!==this.audioFor(this.scene))this.fadeTo(this.scene);
      this.renderUi();
    });
    const unlock=(event:Event)=>{
      if(event instanceof KeyboardEvent&&(event.repeat||
        ["Tab","Shift","Control","Alt","Meta","Escape"].includes(event.key)))return;
      if(this.enabled&&!this.started)this.start();
    };
    window.addEventListener("pointerdown",unlock,true);
    window.addEventListener("keydown",unlock,true);
    this.renderUi();
  }

  private audioFor(scene:SoundtrackScene):HTMLAudioElement{
    return this.tracks.get(scene)![this.legacy[scene]?1:0];
  }
  private allTracks():HTMLAudioElement[]{return [...this.tracks.values()].flat();}
  private pauseAll():void{for(const audio of this.allTracks()){audio.pause();audio.volume=0;}}
  get soundEnabled():boolean{return this.enabled;}
  /** Transient sleep presentation; do not overwrite saved music settings. */
  setResting(active:boolean):void{
    if(active===this.resting)return;
    this.resting=active;
    for(const audio of this.allTracks())audio.muted=active;
  }
  get soundVolume():number{return this.arenaMixActive?this.arenaVolume:this.volume;}
  setArenaMix(active:boolean):void{
    if(active===this.arenaMixActive)return;
    this.arenaMixActive=active;if(active)this.arenaVolume=.16;
    if(this.enabled&&this.started&&this.animationFrame===null)this.audioFor(this.scene).volume=this.soundVolume;
    this.renderUi();
  }
  get bossPlaybackSeconds():number|null{
    const audio=this.audioFor("boss");
    return !this.enabled||this.scene!=="boss"||audio.paused||!Number.isFinite(audio.currentTime)?null:audio.currentTime;
  }
  restartBossTheme():void{if(this.scene==="boss")this.seekCombatTrack("boss",0);}
  skipBossIntro(seconds:number):void{if(this.enabled&&this.scene==="boss")this.seekCombatTrack("boss",Math.max(0,seconds));}
  skipCombatIntro(seconds:number):void{
    if(this.scene!=="combat"&&this.scene!=="boss")return;
    this.combatEntrySeconds=Math.max(0,seconds);
    if(this.enabled&&this.started)this.seekCombatTrack(this.scene,this.combatEntrySeconds);
  }
  private seekCombatTrack(scene:"combat"|"boss",seconds:number):void{
    try{this.audioFor(scene).currentTime=seconds;}catch{/* Audio is optional. */}
  }
  setScene(next:SoundtrackScene,combatEntrySeconds?:number):void{
    if(this.scene===next){
      if(combatEntrySeconds!==undefined)this.skipCombatIntro(combatEntrySeconds);
      return;
    }
    const previous=this.scene;this.scene=next;
    this.combatEntrySeconds=combatEntrySeconds??0;
    if(this.enabled&&this.started)this.fadeTo(next,previous);
    this.renderUi();
  }
  private start():void{
    if(!this.enabled)return;
    this.started=true;this.error=null;this.fadeTo(this.scene);this.renderUi();
  }
  private cancelFade():number{
    this.transitionId++;
    if(this.animationFrame!==null)cancelAnimationFrame(this.animationFrame);
    this.animationFrame=null;return this.transitionId;
  }
  private fail(message:string):void{
    this.cancelFade();this.pauseAll();this.started=false;this.error=message;this.renderUi();
  }

  private fadeTo(next:SoundtrackScene,previous?:SoundtrackScene):void{
    const id=this.cancelFade();
    const incoming=this.audioFor(next);
    const outgoing=this.allTracks().filter(track=>track!==incoming);
    const source=previous&&isAmbientScene(previous)&&isAmbientScene(next)&&
      previous!==next&&!this.legacy[previous]&&!this.legacy[next]?this.audioFor(previous):null;
    const synchronized=!!source&&!source.paused;
    // Keep outgoing audible while the incoming file buffers. Match the
    // current real playhead again on playback start, not a stale request time.
    const align=()=>{
      if(!source||source.paused||!previous||!isAmbientScene(previous)||!isAmbientScene(next))return;
      if(incoming.volume>.02&&!incoming.paused)return; // never seek a clearly audible reversal
      const time=alignedAmbientTime(source.currentTime,previous,next,incoming.duration);
      if(Math.abs(incoming.currentTime-time)>.15){
        try{incoming.currentTime=time;}catch{/* Metadata may not be ready yet. */}
      }
    };
    if(next==="boss"||next==="combat")this.seekCombatTrack(next,this.combatEntrySeconds);
    if(incoming.paused)incoming.volume=0;
    if(synchronized)align();
    const fade=()=>{
      if(id!==this.transitionId){
        if(!this.enabled||this.audioFor(this.scene)!==incoming&&incoming.volume===0)incoming.pause();
        return;
      }
      if(synchronized)align();
      const fromIncoming=incoming.paused?0:incoming.volume;
      const fromOutgoing=outgoing.map(track=>track.paused?0:track.volume);
      const duration=synchronized?AMBIENT_FADE_MS:SCENE_FADE_MS;
      const beginning=performance.now();
      const frame=(now:number)=>{
        if(id!==this.transitionId)return;
        const progress=Math.min(1,(now-beginning)/duration);
        incoming.volume=clamp(fromIncoming+(this.soundVolume-fromIncoming)*progress);
        outgoing.forEach((track,i)=>{track.volume=clamp(fromOutgoing[i]*(1-progress));});
        if(progress<1)this.animationFrame=requestAnimationFrame(frame);
        else{this.animationFrame=null;outgoing.forEach(track=>track.pause());}
      };
      this.animationFrame=requestAnimationFrame(frame);
    };
    try{
      void incoming.play().then(fade).catch(()=>{
        if(id===this.transitionId)this.fail("Click to enable audio");
      });
    }catch{if(id===this.transitionId)this.fail("Audio playback unavailable");}
  }
  private savePreferences():void{
    try{window.localStorage.setItem(PREFERENCE_KEY,JSON.stringify({
      enabled:this.enabled,volume:this.volume,legacy:this.legacy}));}catch{/* Optional storage. */}
  }
  private renderUi():void{
    const choices=SCENE_TRACKS[this.scene];
    const index=this.legacy[this.scene]?1:0;
    this.label.textContent=choices[index].title;
    this.variantRow.hidden=choices.length<2;
    this.variant.replaceChildren(...choices.map((track,i)=>{
      const option=document.createElement("option");option.value=String(i);option.textContent=track.title;return option;
    }));
    this.variant.value=String(index);
    this.toggle.replaceChildren(uiIcon(this.enabled?"speaker":"mute"),document.createTextNode(this.enabled?"Mute":"Unmute"));
    this.toggle.setAttribute("aria-pressed",String(!this.enabled));
    this.slider.value=String(Math.round(this.soundVolume*100));
    this.status.textContent=!this.enabled?"Music off":this.error??
      (this.started?"Playing":"Starts after your first click or key press");
  }
}
export function setupSoundtrack(initial:SoundtrackScene="shop"):SceneSoundtrack{return new SceneSoundtrack(initial);}
