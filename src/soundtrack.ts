import {uiIcon} from "./uiIcons.ts";
import {SCENE_TRACKS,isAmbientScene,alignedAmbientTime,isFightScene,sceneFadeMs,selectedTrackIndex,liveCombatEntryCue,
  type SoundtrackScene} from "./soundtrackPolicy.ts";
export type {SoundtrackScene} from "./soundtrackPolicy.ts";

const PREFERENCE_KEY="dungeon-shop-master-music-v1";
type Preferences={enabled:boolean;volume:number;selected:Partial<Record<SoundtrackScene,string>>;legacy?:Partial<Record<SoundtrackScene,boolean>>};
const visionTrack=(scene:SoundtrackScene)=>scene==="market"||scene==="cart"||scene==="home"||scene==="credits";
const sceneKeys=Object.keys(SCENE_TRACKS) as SoundtrackScene[];
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
function loadPreferences():Preferences{
  const defaults:Preferences={enabled:true,volume:.35,selected:{}};
  try{
    const raw=window.localStorage.getItem(PREFERENCE_KEY);
    if(!raw)return defaults;
    const value=JSON.parse(raw) as Partial<Preferences>|null;
    if(!value||typeof value!=="object")return defaults;
    const selected:Preferences["selected"]={};
    for(const scene of sceneKeys){
      const index=selectedTrackIndex(scene,value.selected?.[scene],value.legacy?.[scene]);
      if(index>0)selected[scene]=SCENE_TRACKS[scene][index].file;
    }
    return {enabled:typeof value.enabled==="boolean"?value.enabled:defaults.enabled,
      volume:typeof value.volume==="number"&&Number.isFinite(value.volume)?clamp(value.volume):defaults.volume,selected};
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
  private readonly selected:Preferences["selected"];
  private dungeonBed:HTMLAudioElement|null=null;
  private scene:SoundtrackScene;
  private enabled:boolean;
  private volume:number;
  private arenaMixActive=false;
  private galvikMix=false;
  private galvikAudio:{context:AudioContext;filter:BiquadFilterNode;gain:GainNode;routed:Set<HTMLAudioElement>}|null=null;
  private resting=false;
  private visionGain=1;
  setVisionGain(gain:number){
    if(this.visionGain===gain)return;
    this.visionGain=clamp(gain);
    if(this.scene==="chase"&&!this.visionGain){
      this.cancelFade();this.pauseAll();return;
    }
    if(this.started&&this.animationFrame===null)this.audioFor(this.scene).volume=this.mixVolume;
  }
  private prologueGain=1;
  private prologuePaused=false;
  private arenaVolume=.16;
  private started=false;
  private error:string|null=null;
  private transitionId=0;
  private combatEntrySeconds=0;
  private liveCombatBaseSeconds:number|null=null;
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
    this.enabled=preferences.enabled;this.volume=preferences.volume;this.selected=preferences.selected;
    for(const scene of sceneKeys){
      // Temporary cue, same already-preloaded element. No new stream or
      // preference write when the player normally uses a different variant.
      if(scene==="chase")continue;
      this.tracks.set(scene,SCENE_TRACKS[scene].map((track,index)=>{
        const audio=new Audio(import.meta.env.BASE_URL+"audio/"+track.file);
        audio.id="music-"+scene+(index===0?"":index===1?"-previous":"-legacy")+"-audio";
        audio.loop=scene!=="cart"&&scene!=="credits";
        audio.preload=index===0&&scene!=="menu"&&!visionTrack(scene)?"metadata":"none";
        audio.volume=0;audio.hidden=true;audio.setAttribute("aria-hidden","true");
        audio.addEventListener("error",()=>{
          if(this.audioFor(this.scene)!==audio||!this.enabled)return;
          this.fail("Audio file unavailable");
        });
        panel.append(audio);return audio;
      }));
    }
    this.tracks.set("chase",[this.tracks.get("combat")![0]]);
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
      else if(this.enabled&&this.animationFrame===null)this.audioFor(this.scene).volume=this.mixVolume;
      this.renderUi();
    });
    this.variant.addEventListener("change",()=>{
      if(SCENE_TRACKS[this.scene].length<2)return;
      const previous=this.audioFor(this.scene);
      const choice=SCENE_TRACKS[this.scene][Number(this.variant.value)];
      if(!choice)return;
      this.selected[this.scene]=choice.file;this.savePreferences();
      if(previous!==this.audioFor(this.scene)&&this.liveCombatBaseSeconds!==null&&isFightScene(this.scene)){
        this.combatEntrySeconds=this.liveFightEntrySeconds(this.scene,this.liveCombatBaseSeconds);
      }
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
    return this.tracks.get(scene)![selectedTrackIndex(scene,this.selected[scene],false)];
  }
  private allTracks():HTMLAudioElement[]{return [...new Set([...this.tracks.values()].flat())];}
  private pauseAll():void{this.dungeonBed=null;for(const audio of this.allTracks()){audio.pause();audio.volume=0;}}
  get soundEnabled():boolean{return this.enabled;}
  /** Transient sleep presentation; do not overwrite saved music settings. */
  setResting(active:boolean):void{
    if(active===this.resting)return;
    this.resting=active;
    for(const audio of this.allTracks())audio.muted=active;
  }
  get soundVolume():number{return this.arenaMixActive?this.arenaVolume:this.volume;}
  setPrologueGain(gain:number):void{
    if(gain===this.prologueGain)return;
    this.prologueGain=clamp(gain);
    if(this.scene==="shop"&&this.started&&this.animationFrame===null)this.audioFor("shop").volume=this.mixVolume;
  }
  setProloguePaused(paused:boolean):void{
    if(this.prologuePaused===paused)return;
    this.prologuePaused=paused;
    if(!this.enabled||!this.started)return;
    if(paused){this.cancelFade();this.pauseAll();}
    else this.fadeTo(this.scene);
  }
  private get mixVolume():number{return this.visionGain*this.soundVolume*this.prologueGain*(this.galvikMix&&!this.galvikAudio?.routed.has(this.audioFor(this.scene))?0.36:1);}
  /** The track continues at its original playhead. A low-pass and attenuation
   * are presentation only, never persisted as a user volume setting. */
  setGalvikMix(active:boolean):void{
    if(active===this.galvikMix)return;
    this.galvikMix=active;
    if(active&&!this.galvikAudio&&typeof AudioContext!=="undefined"){
      try{
        const context=new AudioContext(),filter=context.createBiquadFilter(),gain=context.createGain();
        filter.type="lowpass";filter.frequency.value=Math.min(20000,context.sampleRate/2);
        filter.Q.value=.25;gain.gain.value=1;
        filter.connect(gain);gain.connect(context.destination);
        const routed=new Set<HTMLAudioElement>();this.galvikAudio={context,filter,gain,routed};
        for(const audio of this.allTracks()){
          try{context.createMediaElementSource(audio).connect(filter);routed.add(audio);}
          catch(error){console.warn("Galvik track filter unavailable",error);}
        }
        void context.resume().catch(()=>{});
      }catch(error){console.warn("Galvik music filter unavailable",error);}
    }
    const graph=this.galvikAudio;
    if(graph){
      const now=graph.context.currentTime;
      graph.filter.frequency.setTargetAtTime(active?520:Math.min(20000,graph.context.sampleRate/2),now,.12);
      graph.gain.gain.setTargetAtTime(active?.42:1,now,.12);
      if(active)void graph.context.resume().catch(()=>{});
    }
    if(this.enabled&&this.started&&this.animationFrame===null)this.audioFor(this.scene).volume=this.mixVolume;
  }
  setArenaMix(active:boolean):void{
    if(active===this.arenaMixActive)return;
    this.arenaMixActive=active;if(active)this.arenaVolume=.16;
    if(this.enabled&&this.started&&this.animationFrame===null)this.audioFor(this.scene).volume=this.mixVolume;
    this.renderUi();
  }
  get bossPlaybackSeconds():number|null{
    const audio=this.audioFor("boss");
    return !this.enabled||this.scene!=="boss"||audio.paused||!Number.isFinite(audio.currentTime)?null:audio.currentTime;
  }
  private liveFightEntrySeconds(scene:"combat"|"boss",cinematicCue:number):number{
    const track=SCENE_TRACKS[scene][selectedTrackIndex(scene,this.selected[scene],false)];
    return liveCombatEntryCue(track.file,cinematicCue);
  }
  restartBossTheme():void{if(this.scene==="boss")this.seekCombatTrack("boss",0);}
  skipBossIntro(seconds:number):void{if(this.enabled&&this.scene==="boss")this.seekCombatTrack("boss",Math.max(0,seconds));}
  skipCombatIntro(seconds:number):void{
    if(this.scene!=="combat"&&this.scene!=="boss")return;
    this.combatEntrySeconds=Math.max(0,seconds);
    if(this.enabled&&this.started)this.seekCombatTrack(this.scene,this.combatEntrySeconds);
  }
  private seekCombatTrack(scene:"combat"|"boss"|"chase",seconds:number):void{
    try{this.audioFor(scene).currentTime=seconds;}catch{/* Audio is optional. */}
  }
  setScene(next:SoundtrackScene,combatEntrySeconds?:number,live=false):void{
    if(this.scene===next&&combatEntrySeconds===undefined)return;
    // Keep the unmodified cinematic cue so LIVE variant changes can resolve
    // the new track independently. Local playback and manual seeks keep their cues.
    const base=Math.max(0,combatEntrySeconds??0);
    this.liveCombatBaseSeconds=live&&isFightScene(next)?base:null;
    const entry=this.liveCombatBaseSeconds!==null&&isFightScene(next)
      ?this.liveFightEntrySeconds(next,this.liveCombatBaseSeconds):base;
    if(this.scene===next){
      this.skipCombatIntro(entry);
      return;
    }
    const previous=this.scene;
    // Preserve the actual exploration playhead across observed fights, including rapid reversals.
    if(previous==="dungeon"&&isFightScene(next)){
      const bed=this.audioFor("dungeon");
      this.dungeonBed=bed.paused?null:bed;
    }else if(!isFightScene(next)){
      this.dungeonBed=null;
    }
    if(previous==="chase"||next==="chase"){
      this.cancelFade();this.pauseAll();
    }
    if(visionTrack(previous)){
      const tune=this.audioFor(previous);
      tune.pause();tune.volume=0;
    }
    // Leave the blackout in silence. A crossfade would bring the shop
    // score back under the first note of the cart cue.
    if(next==="cart"||next==="credits")this.pauseAll();
    if(visionTrack(next))this.audioFor(next).currentTime=0;
    this.scene=next;
    this.combatEntrySeconds=entry;
    if(this.enabled&&this.started)this.fadeTo(next,previous);
    this.renderUi();
  }
  private start():void{
    if(!this.enabled||this.prologuePaused)return;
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
    if(next==="chase"){
      if(!this.visionGain)return; // Muting and unmuting in the blackout must stay silent.
      this.seekCombatTrack("chase",liveCombatEntryCue(SCENE_TRACKS.chase[0].file,0));
      incoming.volume=this.mixVolume;
      void incoming.play().catch(()=>{if(id===this.transitionId)this.fail("Click to enable audio");});
      return;
    }
    const outgoing=this.allTracks().filter(track=>track!==incoming);
    const source=previous&&isAmbientScene(previous)&&isAmbientScene(next)&&
      previous!==next&&selectedTrackIndex(previous,this.selected[previous],false)===selectedTrackIndex(next,this.selected[next],false)&&
      selectedTrackIndex(next,this.selected[next],false)<2?this.audioFor(previous):null;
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
        if(!this.enabled||this.audioFor(this.scene)!==incoming&&incoming!==this.dungeonBed&&incoming.volume===0)incoming.pause();
        return;
      }
      if(synchronized)align();
      const fromIncoming=incoming.paused?0:incoming.volume;
      const fromOutgoing=outgoing.map(track=>track.paused?0:track.volume);
      const duration=sceneFadeMs(previous,next,synchronized);
      const beginning=performance.now();
      const frame=(now:number)=>{
        if(id!==this.transitionId)return;
        const progress=Math.min(1,(now-beginning)/duration);
        incoming.volume=clamp(fromIncoming+(this.mixVolume-fromIncoming)*progress);
        outgoing.forEach((track,i)=>{track.volume=clamp(fromOutgoing[i]*(1-progress));});
        if(progress<1)this.animationFrame=requestAnimationFrame(frame);
        else{this.animationFrame=null;outgoing.forEach(track=>{if(track!==this.dungeonBed)track.pause();});}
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
      enabled:this.enabled,volume:this.volume,selected:this.selected}));}catch{/* Optional storage. */}
  }
  private renderUi():void{
    const choices=SCENE_TRACKS[this.scene];
    const index=selectedTrackIndex(this.scene,this.selected[this.scene],false);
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
