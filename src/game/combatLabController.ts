import {battleAction} from "../combatInterface.ts";
import type {Engine} from "@babylonjs/core/Engines/engine";
import type {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import type {Scene} from "@babylonjs/core/scene";
import type {GameStore} from "./gameStore.ts";
import type {GameSfx} from "../gameSfx.ts";
import {CombatLabSfxDebugPanel} from "../gameSfxDebug.ts";
import {DeveloperCombatLab} from "./developerCombatLab.ts";
import {BossModelLab} from "./bossModelLab.ts";

/** Owns the V hotkey and presentation lifecycle only. Every test encounter
 * uses DeveloperCombatLab and the same GroupCombat motor as the live world. */
export class CombatLabController {
  private readonly panel=document.querySelector<HTMLElement>("#arena-hud")!;
  private readonly audio=document.querySelector<HTMLButtonElement>("#lab-audio")!;
  private readonly modelPanel=document.querySelector<HTMLElement>("#arena-model-panel")!;
  private readonly modelToggle=document.querySelector<HTMLButtonElement>("#arena-model-toggle")!;
  private readonly lab:DeveloperCombatLab;
  private readonly sfxLab:CombatLabSfxDebugPanel;
  private modelLab:BossModelLab|null=null;
  private readonly pressed=new Set<string>();
  private active=false;
  constructor(
    private readonly engine:Engine,private readonly canvas:HTMLCanvasElement,
    private readonly shopCamera:UniversalCamera,store:GameStore,
    private readonly onActiveChange:(active:boolean)=>void,
    private readonly sfx?:GameSfx,
    onFightChanged?:(boss:boolean,cue:number)=>void,
    onSkipIntro?:(seconds:number)=>void,
  ){
    this.lab=new DeveloperCombatLab(engine,canvas,this.panel,store,sfx,onFightChanged,onSkipIntro);
    this.sfxLab=new CombatLabSfxDebugPanel(sfx);
    document.querySelector("#open-arena")!.addEventListener("click",()=>this.open());
    document.querySelector("#close-arena")!.addEventListener("click",()=>this.close());
    document.querySelector("#restart-arena")!.addEventListener("click",()=>this.restart());
    this.modelToggle.addEventListener("click",()=>this.toggleModelLab());
    this.modelAction(false);
    battleAction(this.audio,"speaker","Audio","Audio settings (M)",true);
    this.audio.addEventListener("click",()=>this.setAudio(this.audio.getAttribute("aria-expanded")!=="true"));
    const sfxToggle=this.panel.querySelector<HTMLButtonElement>("#arena-sfx-debug-toggle")!;
    sfxToggle.addEventListener("click",()=>{this.lab.showSetup(false);this.setAudio(false);});
    this.panel.querySelector("#lab-setup")!.addEventListener("click",()=>{
      if(sfxToggle.getAttribute("aria-expanded")==="true"){
        sfxToggle.click();
        this.lab.showSetup(true);
      }
      this.setAudio(false);
    });
    const ui=(event:KeyboardEvent)=>event.target instanceof Element&&
      !!event.target.closest("#music-panel, #arena-sfx-debug, #arena-lab-panel, .battle-top, .battle-deck, .hero-combat-roster");
    window.addEventListener("keydown",event=>{
      if(!document.querySelector<HTMLElement>("#world-hero-card")?.hidden)return;
      if(!this.active){
        if(event.code==="KeyV"&&!event.repeat&&!document.querySelector("dialog[open]")&&
          !document.body.classList.contains("dungeon-active")){
          event.preventDefault();event.stopImmediatePropagation();this.open();
        }
        return;
      }
      if(event.code==="Escape"&&this.audio.getAttribute("aria-expanded")==="true"){
        event.preventDefault();event.stopImmediatePropagation();this.setAudio(false);this.audio.focus();return;
      }
      if(this.modelLab){
        if(event.code==="Escape"||event.code==="KeyV"){
          event.preventDefault();event.stopImmediatePropagation();
          if(event.code==="Escape")this.toggleModelLab();else this.close();
        }
        return;
      }
      if(event.code==="Escape"&&sfxToggle.getAttribute("aria-expanded")==="true"){
        event.preventDefault();event.stopImmediatePropagation();sfxToggle.click();sfxToggle.focus();return;
      }
      if(event.code==="Escape"&&!this.panel.querySelector<HTMLElement>("#arena-lab-panel")!.hidden){
        event.preventDefault();event.stopImmediatePropagation();this.lab.showSetup(false);return;
      }
      if(ui(event)&&event.code!=="Escape"&&event.code!=="KeyV")return;
      event.preventDefault();event.stopImmediatePropagation();
      if(event.repeat)return;
      if(event.code==="KeyV"||event.code==="Escape")this.close();
      else if(event.code==="Space"||event.code==="Enter")this.lab.skipIntro();
      else if(event.code==="Tab")this.lab.nextFocus();
      else if(event.code==="KeyM"){this.setAudio(true);document.querySelector<HTMLButtonElement>("#music-toggle")?.focus();}
      else this.pressed.add(event.code);
    },true);
    window.addEventListener("keyup",event=>{
      this.pressed.delete(event.code);
      if(!this.active||this.modelLab||ui(event))return;
      event.preventDefault();event.stopImmediatePropagation();
    },true);
    window.addEventListener("blur",()=>this.pressed.clear());
    canvas.addEventListener("pointerdown",event=>{
      if(!this.active||this.modelLab)return;
      event.preventDefault();event.stopImmediatePropagation();
      if(!this.lab.isIntroActive&&document.pointerLockElement!==canvas)
        void canvas.requestPointerLock();
    },true);
    document.addEventListener("mousemove",event=>{
      if(this.active&&!this.modelLab&&!this.lab.isIntroActive&&document.pointerLockElement===canvas)
        this.lab.turnCamera(event.movementX,event.movementY);
    },true);
  }
  get isActive():boolean{return this.active;}
  get currentScene():Scene|null{return this.active?(this.modelLab?.scene??this.lab.currentScene):null;}
  open():void{
    if(this.active||document.querySelector("dialog[open]")||
      document.body.classList.contains("dungeon-active"))return;
    this.shopCamera.detachControl();
    if(document.pointerLockElement)void document.exitPointerLock();
    this.active=true;
    this.onActiveChange(true);
    this.pressed.clear();
    this.panel.hidden=false;
    this.panel.dataset.devLab="true";
    this.panel.dataset.modelViewer="false";
    this.modelPanel.hidden=true;
    document.body.classList.add("arena-active");
    this.lab.open();
    this.sfxLab.setAvailable(true);
  }
  close():void{
    if(!this.active)return;
    this.active=false;
    this.setAudio(false);
    this.modelLab?.dispose();this.modelLab=null;
    this.modelPanel.hidden=true;
    this.modelAction(false);
    this.panel.dataset.modelViewer="false";
    this.panel.dataset.devLab="false";
    this.lab.close();
    this.sfx?.endArena();
    this.sfxLab.setAvailable(false);
    this.onActiveChange(false);
    this.pressed.clear();
    if(document.pointerLockElement)void document.exitPointerLock();
    this.panel.hidden=true;
    document.body.classList.remove("arena-active");
    this.shopCamera.attachControl(this.canvas,true);
    this.canvas.focus();
  }
  private setAudio(open:boolean):void{
    document.body.classList.toggle("lab-audio-open",open);
    this.audio.setAttribute("aria-expanded",String(open));
  }
  private modelAction(open:boolean):void{
    battleAction(this.modelToggle,open?"arrow-left":"grid",open?"Battle":"Models",
      open?"Return to battle":"Inspect 3D models");
  }
  restart():void{if(this.active&&!this.modelLab)this.lab.restart();}
  private toggleModelLab():void{
    if(!this.active)return;
    if(this.modelLab){
      this.modelLab.dispose();this.modelLab=null;
      this.modelPanel.hidden=true;
      this.panel.dataset.modelViewer="false";
      this.modelAction(false);
      this.lab.restart();
      this.sfxLab.setAvailable(true);
      return;
    }
    if(document.pointerLockElement)void document.exitPointerLock();
    this.lab.showSetup(false);
    this.setAudio(false);
    this.lab.suspendForModelInspector();
    this.sfx?.endArena();
    this.sfxLab.setAvailable(false);
    this.pressed.clear();
    this.modelPanel.hidden=false;
    this.panel.dataset.modelViewer="true";
    this.modelAction(true);
    this.modelLab=new BossModelLab(this.engine,this.canvas,this.modelPanel);
  }
  update(dt:number):void{
    if(!this.active)return;
    if(this.modelLab)return;
    this.lab.update(dt,this.pressed);
  }
}
