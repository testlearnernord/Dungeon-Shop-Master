import {CART_VOICE} from "./game/escapeJourney.ts";
import {registerSoundGain} from "./game/registerAudio.ts";
import {
  blankSfxDebugFilters,passesSfxDebugFilter,sfxDetails,
  SFX_OWNERS,SFX_FAMILIES,
  type GameSfxCue,type SfxAxis,type SfxOwner,type SfxFamily,type SfxDebugFilters,
} from "./sfxCatalog.ts";
export type { GameSfxCue } from "./sfxCatalog.ts";
import {
  SFX_SAMPLE_DIR,SFX_SAMPLE_FILES,hasRecordedSfx,selectSfxSample,
} from "./gameSfxSamples.ts";

export type SfxDebugStatus="triggered"|"filtered"|"muted"|"throttled"|"loading"|"blocked";
export interface SfxDebugEvent {
  readonly cue:GameSfxCue;
  readonly status:SfxDebugStatus;
  readonly audition:boolean;
}

/**
 * Curated Troll MP3s and Ghoul WAVs replace synthesized creature cues; others
 * remain explicit prototypes. Presentation never modifies combat or replay.
 */
export interface SoundPosition { readonly x: number; readonly z: number; readonly y?:number }
export interface SoundListener extends SoundPosition { readonly yaw: number }

const STORAGE_KEY = "dungeon-shop-master-sfx-v1";
const DEFAULT_VOLUME = 0.65;
const SPACING: Partial<Record<GameSfxCue, number>> = {
  "troll-step": 0.19, "hero-step": 0.13, "troll-breath": 2.8,
  "ghoul-aggro": 1.8, "ghoul-growl": 2.2, "ghoul-attack": .35,
  "ghoul-hurt": .13, "ghoul-stagger": .30, "ghoul-death": .12,
  "ghoul-claw-whiff": .09, "ghoul-claw-hit": .09,
  "ghoul-leap-takeoff": .4, "ghoul-leap-air": .4, "ghoul-leap-land": .3,
  "troll-grunt": 0.65, "boss-hurt": 0.48, "lava-burn": 0.45, "rock-crumble": 0.15,
  "fishing-cast": .30,"fishing-bite": .30,"fishing-flick": .12,
  "fishing-miss": .20,"fishing-catch": .4,
  "forge-hammer": .16,"forge-leather": .16,
};

function loadSfxPreferences(): { enabled: boolean; volume: number } {
  const defaults = { enabled: true, volume: DEFAULT_VOLUME };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return defaults;
    const pref = value as Partial<typeof defaults>;
    return {
      enabled: typeof pref.enabled === "boolean" ? pref.enabled : defaults.enabled,
      volume: typeof pref.volume === "number" && Number.isFinite(pref.volume)
        ? Math.max(0, Math.min(1, pref.volume)) : defaults.volume,
    };
  } catch { return defaults; }
}

export class GameSfx {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly sampleBuffers=new Map<string,AudioBuffer>();
  private readonly sampleLoading=new Set<string>();
  private readonly sampleFailures=new Set<string>();
  private readonly sampleSources=new Set<AudioBufferSourceNode>();
  private readonly sampleSequences=new Map<GameSfxCue,number>();
  private lavaSource: AudioBufferSourceNode | null = null;
  private lavaOscillator: OscillatorNode | null = null;
  private galvikMode=false;
  private galvikDrone:{oscillators:OscillatorNode[];gain:GainNode}|null=null;
  private readonly toggle: HTMLButtonElement;
  private readonly slider: HTMLInputElement;
  private enabled: boolean;
  private volume: number;
  private arenaMixActive = false;
  private arenaVolume = 0.40;
  private inArena = false;
  private variation = 0;
  private readonly last = new Map<GameSfxCue, number>();
  private previewDebug = false;
  private debugFilters:SfxDebugFilters=blankSfxDebugFilters();
  private debugObserver:((event:SfxDebugEvent)=>void)|null=null;

  constructor() {
    const pref = loadSfxPreferences();
    this.enabled = pref.enabled;
    this.volume = pref.volume;
    this.toggle = document.querySelector<HTMLButtonElement>("#sfx-toggle")!;
    this.slider = document.querySelector<HTMLInputElement>("#sfx-volume")!;
    this.toggle.addEventListener("click", () => {
      this.enabled = !this.enabled;
      this.persist();
      if (this.enabled) this.preloadSamples();
      this.syncMaster();this.syncGalvikDrone();
      this.syncAmbient();
      this.render();
    });
    this.slider.addEventListener("input", () => {
      const value = Math.max(0, Math.min(1, Number(this.slider.value) / 100));
      if (this.arenaMixActive) this.arenaVolume = value;
      else { this.volume = value; this.persist(); }
      if (this.enabled && this.soundVolume > 0) this.preloadSamples();
      this.syncMaster();this.syncGalvikDrone();
      this.syncAmbient();
      this.render();
    });
    const unlock = (event: Event) => {
      if (event instanceof KeyboardEvent &&
          (event.repeat || ["Tab", "Shift", "Control", "Alt", "Meta", "Escape"].includes(event.key))) return;
      if (this.enabled) this.preloadSamples();
    };
    // Real user gesture, capture phase: survives pointer lock and game controls.
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    this.render();
  }

  private resting=false;
  setResting(active:boolean):void{
    if(active===this.resting)return;
    this.resting=active;this.syncMaster();this.syncGalvikDrone();this.syncAmbient();
  }
  get soundEnabled(): boolean { return this.enabled&&!this.resting; }
  get soundVolume(): number {
    return this.resting?0:this.arenaMixActive ? this.arenaVolume : this.volume;
  }

  /** The arena SFX preset changes only the active preview mix. Exiting V
   * restores the exact shop settings, including any persisted custom volume. */
  setArenaMix(active: boolean): void {
    if (this.arenaMixActive === active) return;
    this.arenaMixActive = active;
    if (active) this.arenaVolume = 0.40;
    this.syncMaster();
    this.syncAmbient();
    this.render();
  }
  /** Original synthesized arcane ambience; obeys the existing SFX settings. */
  setGalvikMode(active:boolean):void{
    if(active===this.galvikMode)return;
    this.galvikMode=active;this.syncGalvikDrone();
    const ctx=this.unlock(),out=this.master;
    if(!ctx||!out)return;
    const now=ctx.currentTime;
    this.tone(out,now,.7,active?160:440,active?420:100,.14,"sine");
    this.tone(out,now+.07,.45,active?330:220,active?880:110,.07,"triangle");
    if(active)this.tone(out,now+.14,.7,760,520,.055,"sine");
  }
  playCisternDrop(high:boolean):void{
    const out=this.master;
    if(!out||!this.soundEnabled||!this.soundVolume||out.context.state!=="running")return;
    const now=out.context.currentTime,base=high?865:640;
    this.tone(out,now,.095,base,base*1.85,.074,"sine");
    this.tone(out,now+.115,.21,base,base*1.78,.023,"sine");
    this.tone(out,now+.285,.31,base*.97,base*1.72,.009,"sine");
  }
  private syncGalvikDrone():void{
    if(!this.galvikMode||!this.soundEnabled||this.soundVolume<=0){
      const old=this.galvikDrone;this.galvikDrone=null;
      if(old){const now=old.gain.context.currentTime;old.gain.gain.setTargetAtTime(0,now,.09);
        for(const osc of old.oscillators){osc.onended=()=>osc.disconnect();try{osc.stop(now+.35);}catch{}}
        const last=old.oscillators.at(-1);if(last)last.onended=()=>{last.disconnect();old.gain.disconnect();};
      }return;
    }
    if(this.galvikDrone)return;
    const ctx=this.unlock();if(!ctx||!this.master)return;
    const gain=ctx.createGain();gain.gain.value=0;gain.connect(this.master);
    const oscillators=[55,82.4,110.4].map(frequency=>{
      const osc=ctx.createOscillator();osc.type="sine";osc.frequency.value=frequency;
      osc.connect(gain);osc.start();return osc;
    });
    gain.gain.setTargetAtTime(.034,ctx.currentTime,.25);
    this.galvikDrone={oscillators,gain};
  }
  get debugActive():boolean { return this.previewDebug; }
  get previewFilters():SfxDebugFilters { return this.debugFilters; }

  /** Debug mode is available only inside an unsaved Level 6 training preview.
   * Filters reset on leaving, so no effect can leak into recorded battles/shop. */
  setPreviewDebugActive(active:boolean):void {
    if(this.previewDebug===active)return;
    this.previewDebug=active;
    this.debugFilters=blankSfxDebugFilters();
    this.last.clear();
    this.syncAmbient();
  }

  onPreviewCue(callback:((event:SfxDebugEvent)=>void)|null):void {
    this.debugObserver=callback;
  }

  togglePreviewGroup(axis:"owner",id:SfxOwner,mode:"solo"|"mute"):void;
  togglePreviewGroup(axis:"family",id:SfxFamily,mode:"solo"|"mute"):void;
  togglePreviewGroup(axis:SfxAxis,id:SfxOwner|SfxFamily,mode:"solo"|"mute"):void {
    if(!this.previewDebug)return;
    if(axis==="owner"){
      if(!SFX_OWNERS.some(item=>item.id===id))return;
      const owner=id as SfxOwner;
      if(mode==="solo"){
        this.debugFilters={...this.debugFilters,
          soloOwner:this.debugFilters.soloOwner===owner?null:owner,
          mutedOwners:new Set([...this.debugFilters.mutedOwners].filter(item=>item!==owner))};
      }else{
        const muted=new Set(this.debugFilters.mutedOwners);
        if(muted.has(owner))muted.delete(owner);else muted.add(owner);
        this.debugFilters={...this.debugFilters,mutedOwners:muted,
          soloOwner:muted.has(owner)&&this.debugFilters.soloOwner===owner
            ?null:this.debugFilters.soloOwner};
      }
    }else{
      if(!SFX_FAMILIES.some(item=>item.id===id))return;
      const family=id as SfxFamily;
      if(mode==="solo"){
        this.debugFilters={...this.debugFilters,
          soloFamily:this.debugFilters.soloFamily===family?null:family,
          mutedFamilies:new Set([...this.debugFilters.mutedFamilies].filter(item=>item!==family))};
      }else{
        const muted=new Set(this.debugFilters.mutedFamilies);
        if(muted.has(family))muted.delete(family);else muted.add(family);
        this.debugFilters={...this.debugFilters,mutedFamilies:muted,
          soloFamily:muted.has(family)&&this.debugFilters.soloFamily===family
            ?null:this.debugFilters.soloFamily};
      }
    }
    this.syncAmbient();
  }

  resetPreviewMix():void {
    if(!this.previewDebug)return;
    this.debugFilters=blankSfxDebugFilters();
    this.syncAmbient();
  }

  /** Explicit A/B sample button: bypass temporary preview category filters,
   * but respect the user's master SFX mute and volume setting. */
  audition(cue:GameSfxCue):void {
    if(!this.previewDebug)return;
    this.play(cue,undefined,undefined,true);
  }

  private logCue(event:SfxDebugEvent):void {
    if(this.previewDebug)this.debugObserver?.(event);
  }

  private passesPreviewMix(owner:SfxOwner,family:SfxFamily):boolean {
    return !this.previewDebug||passesSfxDebugFilter(owner,family,this.debugFilters);
  }

  private persist(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY,
        JSON.stringify({ enabled: this.enabled, volume: this.volume }));
    } catch { /* Private browsing is supported. */ }
  }

  private render(): void {
    this.toggle.textContent = this.enabled ? "SFX on" : "SFX off";
    this.toggle.setAttribute("aria-pressed", String(!this.enabled));
    this.slider.value = String(Math.round(this.soundVolume * 100));
  }

  private syncMaster(): void {
    if (this.master) this.master.gain.value = this.enabled ? this.soundVolume * 0.58 : 0;
  }

  /** Allocate only on a browser gesture or an allowed play attempt. */
  private unlock(): AudioContext | null {
    if (!this.enabled || this.soundVolume === 0 || typeof AudioContext === "undefined") return null;
    try {
      if (!this.context) {
        const ctx = new AudioContext();
        const master = ctx.createGain();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.knee.value = 12;
        limiter.ratio.value = 5;
        master.connect(limiter);
        limiter.connect(ctx.destination);
        this.context = ctx;
        this.master = master;
        this.syncMaster();
        const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2.5), ctx.sampleRate);
        const samples = buffer.getChannelData(0);
        // A private fixed noise source; never use the gameplay random stream.
        let seed = 0x7f4a7c15;
        for (let i = 0; i < samples.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          samples[i] = (seed / 2147483648) - 1;
        }
        this.noiseBuffer = buffer;
      }
      if (this.context.state === "suspended") {
        void this.context.resume().catch(() => { /* Sound remains optional. */ });
      }
      return this.context;
    } catch { return null; }
  }

  private route(position?: SoundPosition, listener?: SoundListener,register=false): GainNode | null {
    const ctx = this.context;
    if (!ctx || !this.master) return null;
    const output = ctx.createGain();
    if (position && listener) {
      const dx = position.x - listener.x, dz = position.z - listener.z;
      const distance = Math.hypot(dx, dz);
      output.gain.value = register?registerSoundGain(Math.hypot(distance,(position.y??0)-(listener.y??0))):Math.max(0.22, 1 / (1 + distance * 0.045));
      const stereo = ctx.createStereoPanner();
      const right = dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw);
      stereo.pan.value = Math.max(-0.72, Math.min(0.72, right / Math.max(5, distance)));
      output.connect(stereo);
      stereo.connect(this.master);
      if(register)window.setTimeout(()=>{output.disconnect();stereo.disconnect();},850);
    } else {output.connect(this.master);if(register)window.setTimeout(()=>output.disconnect(),850);}
    return output;
  }

  /** Decode each reviewed asset once after a user gesture. Never await the
   * network in the deterministic motor or on the cinematic's sound tick. */
  /** Decode on a real spectator gesture, without starting the Troll lava ambience. */
  prepareCombatSamples():void {this.preloadSamples();}

  private preloadSamples():void {
    const ctx=this.unlock();
    if(!ctx)return;
    for(const filename of SFX_SAMPLE_FILES)this.queueSample(filename,ctx);
  }

  private queueSample(filename:string,ctx:AudioContext):void {
    if(this.sampleBuffers.has(filename)||this.sampleLoading.has(filename)||
       this.sampleFailures.has(filename))return;
    this.sampleLoading.add(filename);
    void fetch(import.meta.env.BASE_URL+SFX_SAMPLE_DIR+filename.split("/").map(encodeURIComponent).join("/"))
      .then(response=>{
        if(!response.ok)throw new Error("SFX HTTP "+response.status);
        return response.arrayBuffer();
      })
      .then(bytes=>ctx.decodeAudioData(bytes))
      .then(buffer=>{this.sampleBuffers.set(filename,buffer);})
      .catch(error=>{
        this.sampleFailures.add(filename);
        console.warn("Recorded SFX unavailable:",filename,error);
      })
      .finally(()=>{this.sampleLoading.delete(filename);});
  }

  /** Stop arena samples on exit so long death rattles do not leak into the shop. */
  stopCombatSamples():void {this.stopSamples();}

  private stopSamples():void {
    for(const source of this.sampleSources){
      try{source.stop();}catch{ /* Already ended. */ }
      source.disconnect();
    }
    this.sampleSources.clear();
  }

  /** Same master, limiter, stereo/distance routing and SFX Lab controls as synths. */
  private playSample(cue:GameSfxCue,ctx:AudioContext,output:GainNode,
    now:number,heavy:boolean):boolean {
    const index=this.sampleSequences.get(cue)??0;
    const spec=selectSfxSample(cue,index,heavy);
    if(!spec)return false;
    const buffer=this.sampleBuffers.get(spec.file);
    if(!buffer)return false;
    const source=ctx.createBufferSource();
    source.buffer=buffer;
    source.playbackRate.value=cue==="troll-roar"?1:0.985+(index%3)*0.015;
    const envelope=ctx.createGain();
    const duration=Math.min(spec.maxSeconds,buffer.duration/source.playbackRate.value);
    const fade=Math.min(.13,duration*.23);
    envelope.gain.setValueAtTime(spec.gain,now);
    envelope.gain.setValueAtTime(spec.gain,now+Math.max(0,duration-fade));
    envelope.gain.linearRampToValueAtTime(.0001,now+duration);
    source.connect(envelope);envelope.connect(output);
    source.onended=()=>{
      this.sampleSources.delete(source);
      source.disconnect();envelope.disconnect();output.disconnect();
    };
    source.start(now);
    source.stop(now+duration+.005);
    this.sampleSources.add(source);
    this.sampleSequences.set(cue,index+1);
    return true;
  }

  private tone(
    out: AudioNode, at: number, duration: number,
    frequency: number, endFrequency: number, level: number,
    type: OscillatorType = "sine",
  ): void {
    const ctx = this.context!;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, frequency), at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), at + duration);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + Math.min(0.022, duration * 0.18));
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(envelope); envelope.connect(out);
    osc.start(at); osc.stop(at + duration + 0.015);
  }

  /** A placed loop uses the existing decoded sample cache and mix. Neither a
   * deferred decode nor an unavailable audio device can outlive the room. */
  placedAmbience(file:string,at:SoundPosition){
    const ctx=this.unlock(),master=this.master;
    if(ctx)this.queueSample(file,ctx);
    let voice:AudioBufferSourceNode|undefined,gain:GainNode|undefined,pan:StereoPannerNode|undefined;
    return {
      update:(listener:SoundListener,volume:number)=>{
        if(!ctx||!master)return;
        const buffer=this.sampleBuffers.get(file);
        if(!buffer)return;
        if(!voice&&volume>0){
          voice=ctx.createBufferSource();voice.buffer=buffer;voice.loop=true;
          gain=ctx.createGain();gain.gain.value=0;pan=ctx.createStereoPanner();
          voice.connect(gain);gain.connect(pan);pan.connect(master);voice.start();
        }
        if(!gain||!pan)return;
        const dx=at.x-listener.x,dz=at.z-listener.z;
        const right=dx*Math.cos(listener.yaw)-dz*Math.sin(listener.yaw);
        pan.pan.setTargetAtTime(right/Math.max(1,Math.hypot(dx,dz)),ctx.currentTime,.045);
        const audible=!document.hidden&&this.passesPreviewMix("world","environment");
        gain.gain.setTargetAtTime(audible?volume:0,ctx.currentTime,.065);
      },
      stop:()=>{voice?.stop();voice?.disconnect();gain?.disconnect();pan?.disconnect();},
    };
  }

  /** Decode the thunder while the customers approach. The birds belong
   * only to the market and follow the effects mix, independently of music. */
  marketAmbience(){
    const ctx=this.unlock();
    if(ctx)this.queueSample("market-lightning.mp3",ctx);
    const birds=new Audio(import.meta.env.BASE_URL+"audio/sfx/market-sparrows.mp3");
    birds.loop=true;birds.volume=0;
    let started=false;
    return {
      update:()=>{
        birds.volume=this.soundEnabled&&this.passesPreviewMix("world","environment")?this.soundVolume*.88:0;
        if(!started&&birds.volume>0){
          started=true;
          void birds.play().catch(()=>{});
        }
      },
      stop:()=>{birds.pause();birds.removeAttribute("src");birds.load();},
    };
  }

  visionVolume(family:"voice"|"environment"){
    return this.soundEnabled&&this.passesPreviewMix("world",family)?this.soundVolume:0;
  }
  /** Dialogue uses the same effects control, voice filter and peak limiter.
   * Keep decoded speech local to the current vision, outside the combat cache. */
  visionVoiceBus(){
    const ctx=this.unlock();
    if(!ctx||!this.master)return;
    const gain=ctx.createGain();
    gain.gain.value=1/.58;
    gain.connect(this.master);
    return {ctx,gain};
  }
  cartRide(){
    const clips=["prison-cart","awake"].map(name=>{
      const audio=new Audio(import.meta.env.BASE_URL+"audio/sfx/"+name+".mp3");
      audio.preload="auto";audio.load();return audio;
    });
    let started=false,spoken=false;
    const play=(audio:HTMLAudioElement)=>{void audio.play().catch(()=>{});};
    return {
      update:(time:number)=>{
        const [cart,prisoner]=clips;
        cart.volume=this.soundEnabled&&this.passesPreviewMix("world","environment")?this.soundVolume*.88:0;
        prisoner.volume=this.soundEnabled&&this.passesPreviewMix("world","voice")?this.soundVolume:0;
        if(!started){started=true;play(cart);}
        if(!spoken&&time>=CART_VOICE){spoken=true;play(prisoner);}
      },
      stop:()=>{for(const clip of clips){clip.pause();clip.removeAttribute("src");clip.load();}},
    };
  }

  /** Follow the displayed fall, even if a shader stalls. Stop at contact
   * or cancellation instead of letting a fixed-length whoosh play on. */
  shaftWind(){
    if(!this.soundEnabled||!this.passesPreviewMix("world","environment"))return;
    const ctx=this.unlock(),out=this.route();
    if(!ctx||!out||!this.noiseBuffer)return;
    const air=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    air.buffer=this.noiseBuffer;air.loop=true;
    filter.type="bandpass";filter.Q.value=.72;
    air.connect(filter);filter.connect(out);
    out.gain.value=0;
    air.start();
    return {
      follow:(depth:number)=>{
        out.gain.setTargetAtTime(.055+.34*Math.sqrt(depth),ctx.currentTime,.034);
        filter.frequency.setTargetAtTime(190+1080*depth,ctx.currentTime,.05);
      },
      stop:()=>{
        out.gain.setTargetAtTime(0,ctx.currentTime,.004);
        air.stop(ctx.currentTime+.02);
        air.onended=()=>{air.disconnect();filter.disconnect();out.disconnect();};
      },
    };
  }

  private noise(
    out: AudioNode, at: number, duration: number,
    cutoff: number, level: number, filterType: BiquadFilterType = "lowpass",
    playbackRate = 1,
  ): void {
    const ctx = this.context!;
    if (!this.noiseBuffer) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    source.playbackRate.value = playbackRate;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = cutoff;
    filter.Q.value = filterType === "bandpass" ? 0.8 : 0.2;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + Math.min(0.025, duration * 0.2));
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter); filter.connect(envelope); envelope.connect(out);
    source.start(at); source.stop(at + duration + 0.02);
  }

  play(cue: GameSfxCue, position?: SoundPosition, listener?: SoundListener,
    audition=false, heavy=false): void {
    const log=(status:SfxDebugStatus)=>
      this.logCue({cue,status,audition});
    if (!this.enabled || this.soundVolume <= 0){log("muted");return;}
    const details=sfxDetails(cue);
    if(!audition&&!this.passesPreviewMix(details.owner,details.family)){
      log("filtered");return;
    }
    const ctx = this.unlock();
    if (!ctx || ctx.state === "closed"){log("blocked");return;}
    const now = ctx.currentTime;
    const last = this.last.get(cue) ?? -Infinity;
    if (!audition && now - last < (SPACING[cue] ?? 0.045)){
      log("throttled");return;
    }
    if(hasRecordedSfx(cue)){
      const spec=selectSfxSample(cue,this.sampleSequences.get(cue)??0,heavy);
      if(!spec){log("blocked");return;}
      if(!this.sampleBuffers.has(spec.file)){
        this.queueSample(spec.file,ctx);
        log(this.sampleFailures.has(spec.file)?"blocked":"loading");
        return;
      }
    }
    const output = this.route(position, listener,cue==="register-cash");
    if (!output){log("blocked");return;}
    if(hasRecordedSfx(cue)){
      try{
        if(!this.playSample(cue,ctx,output,now,heavy)){log("blocked");return;}
      }catch(error){console.warn("Recorded SFX playback failed:",cue,error);log("blocked");return;}
      this.last.set(cue,now);log("triggered");return;
    }
    this.last.set(cue,now);
    log("triggered");
    const variant = (this.variation++ % 5) - 2;
    const pitch = 1 + variant * 0.035;
    const rumble = (d: number, f = 65, amp = 0.28) =>
      this.tone(output, now, d, f * pitch, f * 0.54 * pitch, amp, "triangle");
    const grit = (d: number, cutoff = 500, amp = 0.24) =>
      this.noise(output, now, d, cutoff, amp);
    switch (cue) {
      case "troll-breath":
        this.noise(output, now, .84, 190, .19, "lowpass", .67);
        this.tone(output, now, .75, 53*pitch, 48*pitch, .085, "triangle");
        break;
      case "tower-echo":
        for(const [delay,gain] of [[.11,.025],[.27,.014],[.42,.007]]){
          this.noise(output,now+delay,.21,680,gain,"bandpass");
          this.tone(output,now+delay,.19,112*pitch,72*pitch,gain*.73,"triangle");
        }
        break;
      case "market-fire":
        this.noise(output,now,1.9,390,.26,"lowpass",.56);
        for(let i=0;i<18;i++){
          const at=now+i*.09+.06*Math.sin(i*17+variant);
          this.noise(output,Math.max(now,at),.026+i%4*.015,1600+i%5*800,.1/(1+i%3),"highpass");
        }
        break;
      case "hero-step":
        this.noise(output, now, .12, 450, .12);
        this.tone(output, now, .09, 135*pitch, 78*pitch, .08, "triangle");
        break;
      case "hero-hurt":
        this.tone(output, now, .34, 240*pitch, 125*pitch, .20, "sawtooth");
        this.noise(output, now, .20, 800, .12, "bandpass");
        break;
      case "hero-attack":
        this.noise(output, now, .24, 1350, .21, "bandpass", 1.45);
        this.tone(output, now, .12, 420*pitch, 220*pitch, .07, "triangle");
        break;
      case "projectile":
        this.tone(output, now, .35, 640*pitch, 155*pitch, .16, "sine");
        this.noise(output, now, .25, 2200, .15, "bandpass", 1.7);
        break;
      case "shield-parry":
        this.tone(output, now, .28, 740*pitch, 310*pitch, .22, "triangle");
        this.tone(output, now+.025, .38, 1120*pitch, 550*pitch, .13, "sine");
        this.noise(output, now, .12, 2900, .17, "highpass");
        break;
      case "dodge":
        this.noise(output, now, .26, 1500, .17, "bandpass", 1.4);
        break;
      case "stagger":
        this.tone(output, now, .42, 125*pitch, 72*pitch, .22, "sawtooth");
        this.noise(output, now, .23, 520, .18);
        break;
      case "heal":
        this.tone(output, now, .64, 340*pitch, 580*pitch, .115, "sine");
        this.tone(output, now+.10, .57, 510*pitch, 810*pitch, .09, "sine");
        break;
      case "lava-burn":
        this.noise(output, now, .56, 1050, .20, "bandpass", .85);
        this.tone(output, now+.02, .30, 90*pitch, 66*pitch, .11, "triangle");
        break;
      case "troll-death":
        this.tone(output, now, 1.75, 116*pitch, 32*pitch, .36, "sawtooth");
        this.noise(output, now+.13, 1.6, 300, .29, "bandpass", .70);
        this.tone(output, now+1.15, .75, 80, 34, .34, "triangle");
        break;
      case "hero-death":
        this.tone(output, now, .72, 270*pitch, 65*pitch, .25, "sawtooth");
        this.noise(output, now+.12, .43, 420, .15);
        break;
      case "wall-raise":
        this.noise(output,now,.55,370,.3,"lowpass",.8);
        this.tone(output,now,.7,48,140,.27,"triangle");
        this.noise(output,now+.48,.19,2200,.19,"bandpass",1.3);
        break;
      case "water-rise":
        this.noise(output,now,.65,1400,.28,"bandpass",.8);
        this.noise(output,now+.12,.45,250,.32,"lowpass",.8);
        this.tone(output,now,.65,55,96,.18,"sine");
        for(let i=0;i<5;i++)this.tone(output,now+i*.09,.16,280+i*78,500+i*60,.07,"sine");
        break;
      case "water-drain":
        this.noise(output,now,.75,820,.22,"bandpass",1.0);
        this.tone(output,now,.72,155,44,.20,"sine");
        for(let i=0;i<6;i++)this.tone(output,now+i*.09,.15,520-i*55,125+i*12,.055,"sine");
        break;
      case "light-kindled":
        for(let i=0;i<4;i++)this.tone(output,now+i*.055,.64,330+i*165,440+i*220,.085,"sine");
        this.noise(output,now,.18,5100,.11,"highpass",.7);
        break;
      case "light-extinguished":
        this.tone(output,now,.48,740,110,.14,"triangle");
        this.noise(output,now,.3,750,.13,"bandpass",.9);
        break;
      case "cottage-knock":
        for(const delay of [0,.24,.63]){
          this.noise(output,now+delay,.076,820,.2,"bandpass");
          this.tone(output,now+delay,.15,144,82,.31,"sine");
          this.tone(output,now+delay,.11,311,262,.079,"triangle");
        }
        break;
      case "mimic-bite":
        // A heavy plank first, then several close, uneven fractures and
        // a wet compression. Leave a beat of silence before the gulp.
        this.noise(output,now,.081,890,.57,"lowpass");
        this.tone(output,now,.234,167,48,.43,"triangle");
        this.tone(output,now,.123,394,172,.17,"sine");
        for(const [delay,hz] of [[.048,2730],[.083,1790],[.102,3520],[.174,2230],[.252,1190]]){
          this.noise(output,now+delay,.044,hz,.38,"bandpass",1.24);
          this.tone(output,now+delay,.065,hz*.25,91,.12,"triangle");
        }
        this.noise(output,now+.103,.43,522,.35,"lowpass",1.75);
        this.tone(output,now+.172,.36,120,28,.26,"sine");
        break;
      case "mimic-swallow":
        this.noise(output,now,1.14,238,.36,"lowpass",.79);
        this.tone(output,now,1.18,98,31,.18,"triangle");
        for(let i=0;i<9;i++){
          const start=now+.06*i+.009*i*i;
          this.tone(output,start,.113,78+(i*91)%148,373-i*19,.1,"sine");
        }
        break;
      case "mimic-spit":
        this.tone(output,now,.45,62,317,.3,"triangle");
        this.noise(output,now+.08,.43,1480,.21,"bandpass",.76);
        this.noise(output,now+.4,.16,493,.23);
        break;
      case "stone-impact":
        // Crack, body weight and chips skittering away, then only the ring.
        this.noise(output,now,.095,3800,.47,"highpass",.83);
        this.noise(output,now,.32,780,.64,"lowpass",.7);
        this.tone(output,now,.46,182,34,.48,"triangle");
        for(const [delay,hz] of [[.084,980],[.17,1420],[.29,790],[.47,1210]]){
          this.noise(output,now+delay,.095,hz,.17/(1+delay*6),"bandpass");
        }
        this.tone(output,now+.071,2.77,1990,1730,.032,"sine");
        break;
      case "curse-impact":
        this.noise(output,now,.14,630,.35,"lowpass",.72);
        this.tone(output,now,.37,149,32,.32,"sine");
        this.tone(output,now+.04,1.52,1740,1440,.021,"sine");
        break;
      case "curse-drag":
        this.noise(output,now,.58,570,.105,"bandpass",.7);
        this.noise(output,now+.33,.34,1380,.063,"highpass",.9);
        this.tone(output,now+.54,.145,117,43,.115,"triangle");
        break;
      case "passing-bell":
        for(const [hz,gain] of [[146,.13],[301,.064],[431,.042],[793,.024],[1103,.019]])
          this.tone(output,now,3.8,hz,hz*.995,gain,"sine");
        this.noise(output,now,.085,975,.09,"bandpass",.72);
        break;
      case "portal-lock":
        for(const t of [now,now+.16]){
          this.noise(output,t,.12,680,.19,"bandpass",1.3);
          this.tone(output,t,.16,158,55,.2,"triangle");
        }
        this.tone(output,now+.18,.68,1140,1080,.036,"sine");
        break;
      case "binding-taut":
        this.noise(output,now,.55,1650,.065,"bandpass",2);
        this.tone(output,now,.96,84,218,.08,"triangle");
        this.tone(output,now+.03,.92,88,223,.056,"sine");
        break;
      case "timber-strain":
        for(let i=0;i<7;i++){
          const start=now+.043*i+.005*i*i;
          this.noise(output,start,.104,340+i*46,.065,"bandpass",2);
          this.tone(output,start,.092,(147+i*18)*pitch,105+i*17,.044,"triangle");
        }
        break;
      case "seal-stamp":
        this.noise(output,now,.095,2100,.47,"bandpass");
        this.noise(output,now+.017,.26,410,.34);
        this.tone(output,now,.19,166,68,.44,"triangle");
        this.tone(output,now+.041,.21,419,347,.084,"sine");
        break;
      case "supper-spoon":
        this.noise(output,now,.038,1800,.13,"bandpass");
        this.tone(output,now,.14,866,848,.18,"sine");
        this.tone(output,now,.26,2182,2177,.076,"sine");
        this.tone(output,now,.23,3130,3125,.036,"sine");
        break;
      case "auction-bell":
        this.noise(output,now,.046,2100,.21);
        this.tone(output,now,.97,1532,1526,.104,"sine");
        this.tone(output,now,.52,2707,2703,.048,"sine");
        this.tone(output,now,.4,3992,3983,.033,"sine");
        break;
      case "ovation":
        // Short bursts let the room cut the applause as a prop falls.
        this.noise(output,now,.58,890,.12,"bandpass");
        for(let i=0;i<32;i++){
          const at=now+.46*((i*.617+.15*variant+1)%1);
          this.noise(output,at,.035+i%3*.02,1460+471*(i%6),.128/(1+i%4),"bandpass",.81+i*.019);
        }
        break;
      case "copper-roll":
        for(let i=0;i<8;i++){
          const start=now+.135*i-.008*i*i,amp=.051-.004*i;
          this.noise(output,start,.05,1600,amp,"bandpass",1.3);
          this.tone(output,start,.13,2310*pitch,2230*pitch,amp,"sine");
        }
        break;
      case "curse-recoil":
        // Strain, release and a rapidly damped rubber twang.
        this.tone(output,now,.45,98,740,.12,"triangle");
        this.noise(output,now+.4,.54,440,.25,"bandpass",.8);
        for(let i=0;i<5;i++){
          const start=now+.4+i*.122;
          this.tone(output,start,.155,520-i*66,70+i*21,.23/(1+i),"triangle");
          this.tone(output,start+.09,.098,70+i*21,360-i*46,.14/(1+i),"sine");
        }
        break;
      case "wallbreaker":
        this.tone(output,now,.45,210,48,.21,"triangle");
        this.noise(output,now,.12,2100,.32,"bandpass",1.2);
        this.noise(output,now+.06,.74,440,.34,"lowpass",.8);
        for(let i=0;i<5;i++)this.noise(output,now+.14+i*.095,.13,800-i*80,.12,"bandpass",1);
        this.tone(output,now+.09,.95,68,25,.22,"sine");
        break;
      case "relic-lightning":
        this.noise(output,now,.13,4200,.36,"highpass",.8);
        this.noise(output,now+.025,.35,1250,.23,"bandpass",.7);
        this.noise(output,now+.07,1.35,230,.38,"lowpass",.8);
        this.tone(output,now+.02,.78,105,29,.26,"triangle");
        this.tone(output,now+.04,.42,1100,90,.085,"sawtooth");
        break;
      case "rock-crumble":
        this.noise(output, now, .56, 350, .30, "lowpass", .75);
        this.noise(output, now+.085, .28, 1500, .11, "bandpass");
        break;
      case "fishing-cast":
        this.noise(output,now,.32,1050,.20,"bandpass",.85);
        this.tone(output,now+.13,.22,280*pitch,110*pitch,.11,"sine");
        break;
      case "fishing-bite":
        this.noise(output,now,.19,1800,.22,"bandpass",1.1);
        this.tone(output,now+.05,.24,680*pitch,310*pitch,.17,"sine");
        break;
      case "fishing-flick":
        this.noise(output,now,.16,2300,.15,"bandpass",1.4);
        this.tone(output,now,.12,350*pitch,520*pitch,.08,"triangle");
        break;
      case "fishing-miss":
        this.tone(output,now,.34,190*pitch,85*pitch,.15,"triangle");
        this.noise(output,now+.08,.22,600,.08,"lowpass");
        break;
      case "register-cash":
        // Mechanical drawer snap, resonant brass bell and falling coins.
        this.noise(output,now,.065,1550,.24,"bandpass",1.3);
        this.tone(output,now,.075,185,90,.18,"triangle");
        this.noise(output,now+.085,.042,2600,.17,"bandpass",1.8);
        this.tone(output,now+.09,.48,1450,1440,.27,"sine");
        this.tone(output,now+.09,.32,2180,2150,.12,"sine");
        this.tone(output,now+.09,.20,3280,3190,.075,"triangle");
        for(let i=0;i<4;i++){
          const at=now+.16+i*.067;
          this.noise(output,at,.045,4100+i*300,.095,"bandpass",1.5);
          this.tone(output,at,.14,1850+i*310,1760+i*280,.09,"sine");
        }
        this.noise(output,now+.39,.075,850,.13,"bandpass");
        break;
      case "forge-hammer":
        this.noise(output,now,.065,2500,.19,"bandpass",1.8);
        this.tone(output,now,.34,980*pitch,920*pitch,.17,"triangle");
        this.tone(output,now,.48,1740*pitch,1690*pitch,.08,"sine");
        this.noise(output,now+.18,.055,2200,.11,"bandpass",1.3);
        this.tone(output,now+.18,.27,890*pitch,850*pitch,.13,"triangle");
        break;
      case "forge-leather":
        this.noise(output,now,.16,720,.13,"bandpass",.9);
        this.noise(output,now+.12,.14,1350,.09,"bandpass",1.2);
        this.tone(output,now+.19,.09,210*pitch,130*pitch,.055,"triangle");
        break;
      case "galvik-level-up":
        // Resonant glass and bronze, using the existing SFX mixer.
        this.tone(output,now,.82,770,770,.20,"sine");
        this.tone(output,now+.03,.66,1540,1525,.065,"triangle");
        this.tone(output,now+.12,1.08,1155,1155,.17,"sine");
        this.tone(output,now+.12,.78,2310,2280,.045,"sine");
        break;
      case "fishing-catch":
        this.tone(output,now,.22,460*pitch,650*pitch,.19,"sine");
        this.tone(output,now+.17,.38,630*pitch,970*pitch,.16,"triangle");
        this.noise(output,now+.03,.40,1800,.14,"bandpass");
        break;
    }
  }

  beginArena(): void {
    this.inArena = true;
    this.last.clear();
    this.stopAmbient();
    this.preloadSamples();
    this.syncAmbient();
  }

  endArena(): void {
    this.inArena = false;
    this.stopAmbient();
    this.stopSamples();
    this.last.clear();
  }

  private syncAmbient():void {
    if(!this.inArena||!this.enabled||this.volume<=0||
      !this.passesPreviewMix("world","environment")){
      this.stopAmbient();return;
    }
    this.beginAmbient();
  }

  private beginAmbient(): void {
    if (!this.inArena || !this.enabled || this.soundVolume <= 0 || this.lavaSource ||
      !this.passesPreviewMix("world","environment")) return;
    const ctx = this.unlock();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    source.playbackRate.value = 0.42;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 145;
    const gain = ctx.createGain();
    gain.gain.value = 0.047;
    source.connect(filter); filter.connect(gain); gain.connect(this.master);
    const oscillator = ctx.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = 0.26;
    const modulation = ctx.createGain();
    modulation.gain.value = 0.026;
    oscillator.connect(modulation); modulation.connect(gain.gain);
    source.start(); oscillator.start();
    this.lavaSource = source;
    this.lavaOscillator = oscillator;
  }

  private stopAmbient(): void {
    try { this.lavaSource?.stop(); } catch { /* Already stopped. */ }
    try { this.lavaOscillator?.stop(); } catch { /* Already stopped. */ }
    this.lavaSource?.disconnect();
    this.lavaOscillator?.disconnect();
    this.lavaSource = null;
    this.lavaOscillator = null;
  }
}

export function setupGameSfx(): GameSfx { return new GameSfx(); }
