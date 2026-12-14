import {battleAction,paintBattleTitle} from "../combatInterface.ts";
import type {Engine} from "@babylonjs/core/Engines/engine";
import type {Scene} from "@babylonjs/core/scene";
import type {GameStore} from "./gameStore.ts";
import type {GameSfx} from "../gameSfx.ts";
import {appendCombatFrame} from "./combatRecording.ts";
import {
  developerPresentationTime,LAB_CAPTURE_STRIDE,
} from "./developerCombatPresentation.ts";
import {LiveGroupCombatArena,type CombatArenaView} from "./liveGroupCombatArena.ts";
import {
  createGroupCombat,stepGroupCombat,captureGroupCombatFrame,
  type GroupCombatOptions,type GroupCombatState,type GroupReplayFrame,
} from "./groupCombat.ts";
import {
  buildDeveloperCombat,developerHeroFromRoster,randomDeveloperHeroes,
  DEFAULT_DEVELOPER_HERO,DEFAULT_DEVELOPER_CONFIG,labEquipment,productionLabHero,captureLabEncounters,
  type DeveloperCombatConfig,type DeveloperHero,
} from "./developerCombatScenario.ts";

import {gearFromName,GEAR_BY_ITEM} from "./gearCatalog.ts";
import {heroCombatAttributes} from "./heroProgression.ts";
import {BOSS_INTRO_SECONDS,GROUP_COMBAT_INTRO_SECONDS} from "./groupCombatIntro.ts";

const number=(input:HTMLInputElement,min:number,max:number)=>
  Math.max(min,Math.min(max,Number(input.value)||min));
const option=(text:string,value:string)=>new Option(text,value);

/**
 * A disposable 60Hz balance laboratory behind V. Uses the exact production
 * GroupCombat motor and production 3D spectator; nothing is written to
 * GameStore, the world clock, campaign RNG or a persisted replay.
 * A separate editable input panel allows real stat experiments.
 */
export class DeveloperCombatLab {
  private readonly setup:HTMLButtonElement;
  private readonly panel:HTMLElement;
  private readonly renderer:LiveGroupCombatArena;
  private readonly opponent:HTMLSelectElement;
  private readonly enemyCount:HTMLSelectElement;
  private readonly ghoulFloor:HTMLSelectElement;
  private readonly arena:HTMLSelectElement;
  private readonly heroCount:HTMLSelectElement;
  private readonly heroSlot:HTMLSelectElement;
  private readonly roster:HTMLSelectElement;
  private readonly heroRole:HTMLSelectElement;
  private readonly heroHp:HTMLInputElement;
  private readonly heroDamage:HTMLInputElement;
  private readonly heroArmor:HTMLInputElement;
  private readonly heroAgility:HTMLInputElement;
  private readonly heroHeals:HTMLInputElement;
  private readonly heroWeapon:HTMLSelectElement;
  private readonly heroArmorTier:HTMLSelectElement;
  private readonly heroLevel:HTMLInputElement;
  private readonly heroCurrentHp:HTMLInputElement;
  private readonly mode:HTMLSelectElement;
  private readonly capture:HTMLSelectElement;
  private captured:ReturnType<typeof captureLabEncounters>=[];
  private readonly seed:HTMLInputElement;
  private readonly status:HTMLElement;
  private readonly pauseButton:HTMLButtonElement;
  private readonly cinematicsButton:HTMLButtonElement;
  private readonly speed:HTMLSelectElement;
  private heroes:DeveloperHero[]=[{...DEFAULT_DEVELOPER_HERO}];
  private previewNames=new Map<string,string>();
  private state:GroupCombatState|null=null;
  private options:GroupCombatOptions|null=null;
  private frames:GroupReplayFrame[]=[];
  private ticks=0;
  private session=0;
  private accumulated=0;
  private presentedTime=0;
  private lastRenderedTime=-1;
  private statusElapsed=0;
  private paused=false;
  private active=false;
  /** Local developer presentation preference, not part of any game save. */
  private cinematicsEnabled=true;

  constructor(
    engine:Engine,canvas:HTMLCanvasElement,
    host:HTMLElement,private readonly store:GameStore,
    private readonly sfx?:GameSfx,
    private readonly onFightChanged?:(boss:boolean,cue:number)=>void,
    private readonly onSkipIntro?:(seconds:number)=>void,
  ){
    this.panel=host.querySelector<HTMLElement>("#arena-lab-panel")!;
    this.renderer=new LiveGroupCombatArena(engine,canvas,host,this.sfx);
    if(import.meta.env.VITE_HQ_SHOP_PREVIEW==="1"){
      (window as Window & {__hqCombatPreviewSnapshot?:()=>unknown}).__hqCombatPreviewSnapshot=()=>this.renderer.inspectHqPreview();
      if(import.meta.env.VITE_E2E==="1"){
        // Verification only: advance the actual paused Lab motor in compact
        // checkpoint batches. Never advance the campaign or create poses.
        (window as Window & {__hqCombatPreviewAdvance?:(samples:number)=>unknown}).__hqCombatPreviewAdvance=samples=>{
          if(!this.active||!this.state||!this.paused||this.renderer.isIntroActive||
            !Number.isSafeInteger(samples)||samples<1||samples>20)
            throw Error("HQ evidence requires an active paused Lab without intro");
          const campaign=this.store.state;
          const result=[];
          for(let i=0;i<samples&&this.state.outcome==="fighting";i++){
            this.simulateTicks(LAB_CAPTURE_STRIDE);
            this.capturePendingFrame();
            const committed=JSON.stringify(this.state);
            this.presentFrame();
            if(JSON.stringify(this.state)!==committed||this.store.state!==campaign)
              throw Error("Combat presentation mutated motor or campaign");
            result.push({
              frame:this.frames.at(-1),outcome:this.state.outcome,
              visuals:this.renderer.inspectHqPreview(),
              hits:this.state.events.filter(e=>e.kind==="hit").length,
            });
          }
          this.paintStatus();
          return result;
        };
      }
    }
    const get=<T extends Element>(selector:string)=>host.querySelector<T>(selector)!;
    paintBattleTitle(get(".battle-title"),"training");
    this.setup=get("#lab-setup");
    battleAction(this.setup,"settings","Setup","Battle setup");
    battleAction(get("#lab-dismiss"),"close","Close","Close setup",true);
    battleAction(get("#lab-random"),"spark","Randomize","Randomize heroes and start a fight");
    battleAction(get("#lab-start"),"swords","Start fight","Start configured fight");
    battleAction(get("#lab-step"),"arrow-right","Step","Advance one tick (1/60 s)");
    battleAction(get("#restart-arena"),"rotate","Restart","Restart battle",true);
    battleAction(get("#close-arena"),"shop","Shop","Return to shop (V / Esc)");
    this.setup.addEventListener("click",()=>this.showSetup(!!this.panel.hidden));
    get("#lab-dismiss").addEventListener("click",()=>this.showSetup(false));
    this.opponent=get("#lab-enemy");
    this.enemyCount=get("#lab-enemy-count");
    this.ghoulFloor=get("#lab-ghoul-floor");
    this.arena=get("#lab-arena");
    this.heroCount=get("#lab-hero-count");
    this.heroSlot=get("#lab-hero-slot");
    this.roster=get("#lab-roster");
    this.heroRole=get("#lab-hero-role");
    this.heroHp=get("#lab-hero-hp");
    this.heroDamage=get("#lab-hero-damage");
    this.heroArmor=get("#lab-hero-armor");
    this.heroAgility=get("#lab-hero-agility");
    this.heroHeals=get("#lab-hero-heals");
    this.heroWeapon=get("#lab-hero-weapon");
    this.heroArmorTier=get("#lab-hero-armor-tier");
    this.heroLevel=get("#lab-hero-level");
    this.heroCurrentHp=get("#lab-hero-current-hp");
    this.mode=get("#lab-mode");
    this.capture=get("#lab-capture");
    this.seed=get("#lab-seed");
    this.status=get("#lab-status");
    this.pauseButton=get("#lab-pause");
    this.cinematicsButton=get("#lab-cinematics-toggle");
    this.speed=get("#lab-speed");
    this.panel.hidden=true;
    this.seed.value=String(DEFAULT_DEVELOPER_CONFIG.seed);
    this.opponent.addEventListener("change",()=>this.limitEnemyCount());
    this.mode.addEventListener("change",()=>{this.limitEnemyCount();this.loadSelectedHero();});
    this.capture.addEventListener("change",()=>{this.limitEnemyCount();if(this.capture.value)this.start();});
    this.heroCount.addEventListener("change",()=>{
      this.saveSelectedHero();
      const count=Number(this.heroCount.value);
      while(this.heroes.length<count)this.heroes.push({
        ...DEFAULT_DEVELOPER_HERO,label:"Training hero "+(this.heroes.length+1)});
      this.heroes.length=count;
      this.selectHero(0);
    });
    this.heroSlot.addEventListener("change",()=>this.loadSelectedHero());
    for(const element of [this.heroRole,this.heroHp,this.heroDamage,
      this.heroArmor,this.heroAgility,this.heroHeals,this.heroWeapon,this.heroArmorTier,this.heroLevel,this.heroCurrentHp]){
      element.addEventListener("change",()=>{this.saveSelectedHero();this.loadSelectedHero();});
    }
    this.roster.addEventListener("change",()=>this.importRosterHero());
    get<HTMLButtonElement>("#lab-random").addEventListener("click",()=>{
      const seed=Math.floor(Math.random()*0xffffffff)>>>0;
      this.seed.value=String(seed);
      this.capture.value="";
      this.limitEnemyCount();
      this.heroes=randomDeveloperHeroes(seed,Number(this.heroCount.value));
      this.selectHero(0);
      this.start();
    });
    get<HTMLButtonElement>("#lab-start").addEventListener("click",()=>this.start());
    this.cinematicsButton.addEventListener("click",()=>{
      this.cinematicsEnabled=!this.cinematicsEnabled;
      if(!this.cinematicsEnabled)this.skipIntro();
      this.renderer.setCinematicsEnabled(this.cinematicsEnabled);
      this.paintCinematicsButton();
    });
    this.paintCinematicsButton();
    this.pauseButton.addEventListener("click",()=>{
      this.paused=!this.paused;
      // An explicitly paused test must show the EXACT committed state.
      // Do not leave its visible HP/position a tenth of a second behind.
      if(this.paused)this.capturePendingFrame();
      this.presentFrame();
      this.paintStatus();
    });
    get<HTMLButtonElement>("#lab-step").addEventListener("click",()=>{
      if(!this.active||!this.state)return;
      this.paused=true;
      this.simulateTicks(1,true);
      this.presentFrame();
      this.paintStatus();
    });
    this.loadSelectedHero();
  }
  private paintCinematicsButton():void{
    this.cinematicsButton.setAttribute("aria-pressed",
      String(this.cinematicsEnabled));
    battleAction(this.cinematicsButton,"play","Intro",
      this.cinematicsEnabled?"Disable cinematics and skip intro":"Enable cinematics for next fight");
  }
  get isActive():boolean{return this.active;}
  get currentScene():Scene|null{return this.active?this.renderer.currentScene:null;}
  get isIntroActive():boolean{return this.renderer.isIntroActive;}
  skipIntro():void{
    const seconds=this.renderer.introDurationSeconds;
    this.renderer.skipIntro();
    if(seconds>0)this.onSkipIntro?.(seconds);
  }
  nextFocus():void{this.renderer.nextFocus();}
  turnCamera(dx:number,dy:number):void{this.renderer.turnCamera(dx,dy);}

  showSetup(open:boolean):void{
    this.panel.hidden=!open;
    this.setup.setAttribute("aria-expanded",String(open));
    if(open)this.mode.focus();
    else if(this.panel.contains(document.activeElement))this.setup.focus();
  }
  open():void{
    this.active=true;
    this.showSetup(false);
    this.refreshRoster();
    this.captured=captureLabEncounters(this.store.state);
    this.capture.replaceChildren(option("No captured fight",""),...this.captured.map(f=>option(f.label,f.id)));
    this.limitEnemyCount();
    this.selectHero(0);
    this.start();
  }
  close():void{
    this.active=false;
    this.panel.hidden=true;
    this.renderer.dispose();
    this.state=null;this.options=null;this.frames=[];
    this.accumulated=0;
    this.presentedTime=0;this.lastRenderedTime=-1;this.statusElapsed=0;
  }
  /** The asset inspector owns a different Babylon scene. Its activation
   * must dispose the Lab spectator, including cinematic/HP DOM overlays,
   * without discarding the local encounter configuration or touching GameStore.
   * Returning via restart constructs exactly one fresh observed fight. */
  suspendForModelInspector():void{
    if(!this.active)return;
    this.paused=true;
    this.renderer.dispose();
  }

  /** Full restart from the configured immutable fixture, no random reroll. */
  restart():void{if(this.active)this.start();}

  private refreshRoster():void{
    this.roster.replaceChildren(option("Custom hero / enter values",""));
    for(const hero of this.store.state.adventurers.filter(h=>h.health>0))
      this.roster.add(option(hero.name+" · "+hero.role,hero.id));
    this.roster.value="";
  }
  private importRosterHero():void{
    const rosterHero=this.store.state.adventurers.find(h=>h.id===this.roster.value);
    if(!rosterHero)return;
    this.heroes[Number(this.heroSlot.value)]=developerHeroFromRoster(rosterHero);
    this.loadSelectedHero();
    this.roster.value="";
  }
  private selectHero(index:number):void{
    this.heroSlot.replaceChildren(...this.heroes.map((hero,i)=>
      option((i+1)+". "+hero.label,String(i))));
    this.heroSlot.value=String(Math.min(index,this.heroes.length-1));
    this.loadSelectedHero();
  }
  private loadSelectedHero():void{
    const hero=this.heroes[Number(this.heroSlot.value)]??this.heroes[0];
    if(!hero)return;
    this.heroRole.value=hero.role;
    const production=this.mode.value==="production";
    const derived=production?heroCombatAttributes(productionLabHero(hero,0)):hero;
    this.heroHp.value=String(derived.maxHp);
    this.heroDamage.value=String(derived.damage);
    this.heroArmor.value=String(derived.armor);
    this.heroAgility.value=String(derived.agility);
    this.heroHeals.value=String(hero.healCharges);
    this.heroLevel.value=String(hero.level??1);
    this.heroCurrentHp.value=hero.hp===undefined?"":String(hero.hp);
    const gear=hero.equipment??labEquipment(hero.role,hero.sword?1:0,hero.vest?1:0);
    this.heroWeapon.replaceChildren(option("Unarmed","0"),...Object.values(GEAR_BY_ITEM)
      .filter(g=>g.slot==="weapon"&&g.role===hero.role).map(g=>option(g.label,String(g.tier))));
    this.heroWeapon.value=String(gearFromName(gear.weapon)?.tier??0);
    this.heroArmorTier.value=String(gearFromName(gear.armor)?.tier??0);
  }
  private saveSelectedHero():void{
    const index=Number(this.heroSlot.value);
    const previous=this.heroes[index];
    if(!previous)return;
    const role=this.heroRole.value as DeveloperHero["role"];
    const {magicHeals,equipment,baseStats,...editable}=previous;
    const gear=labEquipment(role,Number(this.heroWeapon.value),Number(this.heroArmorTier.value));
    this.heroes[index]={
      ...editable,
      role,
      ...(role===previous.role&&magicHeals!==undefined?{magicHeals}:{}),
      ...(role===previous.role&&baseStats?{baseStats}:{}),
      equipment:gear,
      level:Math.floor(number(this.heroLevel,1,1000)),
      ...(this.heroCurrentHp.value===""?{hp:undefined}:{hp:number(this.heroCurrentHp,1,10000)}),
      maxHp:number(this.heroHp,1,10000),
      damage:number(this.heroDamage,1,1000),
      armor:number(this.heroArmor,0,1000),
      agility:number(this.heroAgility,0,1000),
      healCharges:number(this.heroHeals,0,10),
      sword:gear.weapon!==null,vest:gear.armor!==null,
    };
  }
  private limitEnemyCount():void{
    const troll=this.opponent.value==="cave-troll";
    for(const item of this.enemyCount.options)item.disabled=troll&&item.value!=="1";
    if(troll)this.enemyCount.value="1";
    const production=this.mode.value==="production";
    this.ghoulFloor.disabled=troll;
    this.enemyCount.disabled=production||troll;
    this.arena.disabled=production;
    if(production)this.arena.value=troll?"cave-troll":"crypt";
    for(const input of [this.heroHp,this.heroDamage,this.heroArmor,this.heroAgility])input.disabled=production;
    this.heroLevel.disabled=!production;
    const needsParty=production&&troll;
    this.heroCount.options[0].disabled=needsParty;
    if(needsParty&&this.heroes.length<2){
      this.heroes.push({...DEFAULT_DEVELOPER_HERO,role:"DPS",label:"Training hero 2"});
      this.heroCount.value="2";this.selectHero(0);
    }
    const locked=!!this.capture.value;
    for(const control of [this.mode,this.opponent,this.heroCount,this.heroSlot,this.roster,
      this.heroRole,this.heroWeapon,this.heroArmorTier,this.heroCurrentHp,this.heroHeals,this.seed])control.disabled=locked;
    if(locked){for(const control of [this.ghoulFloor,this.arena,this.enemyCount,this.heroHp,this.heroDamage,
      this.heroArmor,this.heroAgility,this.heroLevel])control.disabled=true;}
  }
  private config():DeveloperCombatConfig{
    this.saveSelectedHero();
    return {
      mode:this.mode.value as "production"|"custom",
      arena:this.arena.value as DeveloperCombatConfig["arena"],
      enemy:this.opponent.value as DeveloperCombatConfig["enemy"],
      enemyCount:Number(this.enemyCount.value),
      ghoulFloor:Number(this.ghoulFloor.value),
      heroes:this.heroes.map(h=>({...h})),
      seed:number(this.seed,0,0xffffffff),
    };
  }
  private snapshot():CombatArenaView{
    const options=this.options!,state=this.state!;
    const latest=this.frames.at(-1)!;
    return {
      heroes:options.actors.filter(a=>a.team==="heroes").map(a=>({
        id:a.id,role:a.role==="monster"?"DPS":a.role,
        ...(this.previewNames.has(a.id)?{name:this.previewNames.get(a.id)}:{}),
        equipment:a.equipment??{weapon:null,armor:null},
        health:state.actors.find(f=>f.id===a.id)?.hp??a.hp,
      })),
      combat:{
        id:"developer-combat-"+this.session,
        featureId:"lab-opponents",x:0,z:0,
        actors:options.actors,frame:latest,frames:this.frames,
        cues:state.events,
      },
    };
  }
  start():void{
    if(!this.active)return;
    try{
      const config=this.config();
      const captured=this.captured.find(f=>f.id===this.capture.value);
      const options=captured?structuredClone(captured.options):buildDeveloperCombat(config);
      const state=createGroupCombat(options);
      const boss=options.actors.some(a=>a.specialAbility==="grapple-throw");
      this.onFightChanged?.(boss,this.cinematicsEnabled?0:boss?BOSS_INTRO_SECONDS:GROUP_COMBAT_INTRO_SECONDS);
      this.renderer.dispose();
      this.renderer.setDeveloperTheme(captured?.arena??config.arena);
      this.renderer.setCinematicsEnabled(this.cinematicsEnabled);
      this.previewNames.clear();
      if(import.meta.env.VITE_HQ_SHOP_PREVIEW==="1"){
        options.actors.filter(a=>a.team==="heroes").forEach((a,i)=>{
          const label=captured?this.store.state.adventurers.find(h=>h.id===a.id)?.name:config.heroes[i]?.label;
          // Explicit visual-only identities for anonymous training slots;
          // never change the configured label, hero stats or saved identity.
          const name=!captured&&(!label||/^(Training hero(?: [0-9]+)?|Random hero [0-9]+)$/.test(label))
            ?["Ada Training","Gareth Training","Cora Training"][i]:label;
          if(name)this.previewNames.set(a.id,name);
        });
      }
      this.options=options;this.state=state;
      this.frames=[captureGroupCombatFrame(state)];
      this.session++;
      this.ticks=0;this.accumulated=0;this.paused=false;
      this.presentedTime=0;this.lastRenderedTime=-1;this.statusElapsed=0;
      this.renderer.watch(this.snapshot(),"recorded");
      this.showSetup(false);
      this.paintStatus();
    }catch(error){
      this.paused=true;
      this.status.textContent="Invalid test fixture: "+String(error);
    }
  }
  /** This is the ONLY place that captures an extra lab frame. Normal
   * tests still retain compact 10Hz checkpoints. Never call the 3D painter
   * from the 60Hz motor loop. */
  private capturePendingFrame():void {
    const state=this.state;
    if(!state)return;
    if(state.time>this.frames[this.frames.length-1].t+0.0001)
      appendCombatFrame(this.frames,captureGroupCombatFrame(state));
  }
  private simulateTicks(count:number,forceCapture=false):void{
    const s=this.state;
    if(!s||s.outcome!=="fighting")return;
    for(let i=0;i<count&&s.outcome==="fighting";i++){
      stepGroupCombat(s,1/60);
      this.ticks++;
      if(this.ticks%LAB_CAPTURE_STRIDE===0||
         s.outcome!=="fighting"||forceCapture)
        this.capturePendingFrame();
    }
    // The real motor performs NO GLB animation, HUD projection or renderer
    // work here. That happens once in presentFrame per display refresh.
  }
  private presentFrame():void {
    const state=this.state;
    if(!state||!this.renderer.isActive)return;
    const last=this.frames[this.frames.length-1].t;
    this.presentedTime=developerPresentationTime(
      state.time,this.accumulated,last,this.presentedTime,
      this.paused||state.outcome!=="fighting");
    // No point repainting the same saved model/HP when the test is paused.
    // Camera motion and the projected HUD still update independently.
    if(Math.abs(this.presentedTime-this.lastRenderedTime)<1e-7)return;
    this.renderer.show(this.snapshot(),this.presentedTime);
    this.lastRenderedTime=this.presentedTime;
  }
  update(dt:number,pressed:ReadonlySet<string>):void{
    if(!this.active)return;
    const bounded=Math.min(.1,Math.max(0,dt));
    const intro=this.renderer.isIntroActive;
    const state=this.state;
    if(state&&!intro&&!this.paused&&state.outcome==="fighting"){
      this.accumulated+=bounded*Number(this.speed.value);
      let steps=0;
      while(this.accumulated>=1/60&&steps<24){
        this.simulateTicks(1);
        this.accumulated-=1/60;
        steps++;
      }
      this.statusElapsed+=bounded;
      if(steps>0&&(this.statusElapsed>=.1||state.outcome!=="fighting")){
        this.statusElapsed=0;
        this.paintStatus();
      }
    }
    if(!intro)this.presentFrame();
    // ONE visual pass per screen frame, irrespective of how many 60Hz
    // simulation steps were processed on this frame.
    this.renderer.updateCamera(dt,pressed);
  }
  private paintStatus():void{
    const state=this.state;
    if(!state)return;
    const heroes=state.actors.filter(a=>a.team==="heroes");
    const foes=state.actors.filter(a=>a.team==="monsters");
    const living=(arr:typeof heroes)=>arr.filter(a=>a.hp>0).length;
    const action=this.paused?"Resume":"Pause";
    battleAction(this.pauseButton,this.paused?"play":"pause",action,action+" test",true);
    this.status.textContent=state.time.toFixed(2)+"s   ·   "+(state.outcome==="fighting"
      ?this.paused?"Paused":"Running":state.outcome.toUpperCase());
    this.status.title=
      (this.capture.value?"CAPTURED LIVE · ":this.mode.value.toUpperCase()+" · ")+"Test #"+this.session+" · "+state.time.toFixed(2)+"s · "+
      "Heroes "+living(heroes)+"/"+heroes.length+" · Monsters "+
      living(foes)+"/"+foes.length+" · "+
      (state.outcome==="fighting"?(this.paused?"PAUSED":"RUNNING"):
        "RESULT: "+state.outcome.toUpperCase())+
      " · "+state.events.filter(e=>e.kind==="hit").length+" landed hits";
  }
}
