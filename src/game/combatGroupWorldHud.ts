import {Vector3} from "@babylonjs/core/Maths/math.vector";
import type {Engine} from "@babylonjs/core/Engines/engine";
import type {Scene} from "@babylonjs/core/scene";
import {CombatDamageNumbers,combatHudProjector,paintCombatHealthPlate,type CombatHudPoint}
  from "./combatHudProjection.ts";
import type {CombatantSpec,GroupCombatCue,GroupReplayFrame} from "./groupCombat.ts";
import {combatHealUsesHerb} from "./rewardTokens.ts";
import {itemIcon} from "../uiIcons.ts";

type HealthPlate={root:HTMLElement;fill:HTMLElement;label:HTMLElement};

/**
 * Shared world labels for live, recorded and training arenas.
 * Neither HP differences nor floating numbers are written to GameState.
 */
export class CombatGroupWorldHud{
  private readonly root=document.createElement("div");
  private readonly plates=new Map<string,HealthPlate>();
  private readonly damageHost=document.createElement("div");
  private readonly numbers:CombatDamageNumbers;
  private current:GroupReplayFrame|null=null;
  private previous:GroupReplayFrame|null=null;
  private cueIndex=0;
  private cueTime:number;
  constructor(
    private readonly engine:Engine,
    private readonly canvas:HTMLCanvasElement,
    host:HTMLElement,
    private readonly specs:readonly CombatantSpec[],
    cueStartTime=0,
    private readonly displayName?:(id:string)=>string,
    private readonly observerId?:string,
  ){
    this.cueTime=cueStartTime;
    if(!observerId)this.root.id="group-combat-world-hud";
    this.root.className="arena-world-hud";
    this.root.setAttribute("aria-hidden","true");
    for(const spec of specs){
      if(spec.id===observerId)continue;
      const root=document.createElement("div");
      root.className="arena-actor-plate";
      root.dataset.actor=spec.team==="monsters"?"boss":"hero";
      root.dataset.actorId=spec.id;
      if(spec.specialAbility==="grapple-throw")root.dataset.boss="true";
      const label=document.createElement("span");
      label.className="arena-actor-label";
      const track=document.createElement("span");
      track.className="arena-health-track";
      const fill=document.createElement("span");
      fill.className="arena-health-fill";
      track.append(fill);root.append(label,track);
      this.root.append(root);
      this.plates.set(spec.id,{root,fill,label});
    }
    this.damageHost.className="arena-damage-numbers";
    this.root.append(this.damageHost);
    this.numbers=new CombatDamageNumbers(this.damageHost);
    host.append(this.root);
  }

  /** Hide future committed HP while the merchant is watching an intro.
   * Visibility only, never a source of combat data or battle timing. */
  setIntroActive(active:boolean):void{
    this.root.style.visibility=active?"hidden":"visible";
  }

  show(frame:GroupReplayFrame):void{
    if(this.current?.t===frame.t)return;
    this.previous=this.current;
    this.current=frame;
    // Cues for archived group combats may be outside frame payload. The
    // *recorded* HP delta is authoritative; suppress popups on replay seeks,
    // reloads, reverse scrubs or frame gaps instead of inventing hits.
    const previous=this.previous;
    if(!previous||frame.t<=previous.t||frame.t-previous.t>.25){
      this.numbers.reset();
      return;
    }
    const old=new Map(previous.actors.map(actor=>[actor.id,actor]));
    for(const actor of frame.actors){
      if(actor.id===this.observerId)continue;
      const prior=old.get(actor.id);
      const diff=prior?actor.hp-prior.hp:0;
      if(Math.abs(diff)<.5)continue;
      const spec=this.specs.find(s=>s.id===actor.id);
      this.numbers.push((diff>0?"+":"")+Math.round(diff),
        diff>0?"heal":spec?.team==="heroes"?"troll":"hero",
        new Vector3(actor.x,spec?.specialAbility==="grapple-throw"?7.2:this.observerId?1.52:2.5,actor.z));
    }
  }

  /** Defense labels come only from committed motor events, never inferred
   * from a limb animation. Seeking or reopening cannot replay past labels. */
  showCues(events:readonly GroupCombatCue[],frame:GroupReplayFrame):void{
    const time=frame.t;
    if(time<this.cueTime-1e-6||time-this.cueTime>.75||
        this.cueIndex>events.length){
      this.cueIndex=0;
      while(this.cueIndex<events.length&&events[this.cueIndex].t<=time+1e-6)
        this.cueIndex++;
      this.cueTime=time;
      return;
    }
    const poses=new Map(frame.actors.map(actor=>[actor.id,actor]));
    while(this.cueIndex<events.length&&
        events[this.cueIndex].t<=time+1e-6){
      const cue=events[this.cueIndex++];
      if(cue.t<=this.cueTime+1e-6)continue;
      if(cue.kind==="heal"&&combatHealUsesHerb(this.specs,events,this.cueIndex-1)){
        const healer=poses.get(cue.actorId);
        if(healer)this.numbers.push("−1","heal",new Vector3(healer.x,3.8,healer.z),itemIcon("healing-herb"));
      }
      if(cue.kind!=="parry"&&cue.kind!=="dodge")continue;
      const actor=poses.get(cue.actorId);
      if(!actor||cue.actorId===this.observerId)continue;
      this.numbers.push(cue.kind==="parry"?"PARRY!":"DODGE!",
        cue.kind==="parry"?"heal":"hero",
        new Vector3(actor.x,this.observerId?1.4:2.4,actor.z));
    }
    this.cueTime=time;
  }

  render(scene:Scene,frameDt:number):void{
    const frame=this.current;
    if(!frame)return;
    const project=combatHudProjector(scene,this.engine,this.canvas);
    const actors=new Map(frame.actors.map(actor=>[actor.id,actor]));
    // Plate boxes use the same clamp values as the stylesheet. Reserve lanes
    // in cast order, without measuring text or forcing reflow each frame.
    const placed:Array<CombatHudPoint & {width:number}>=[];
    const vw=window.innerWidth;
    const stride=36;
    for(const spec of this.specs){
      if(spec.id===this.observerId)continue;
      const slot=this.plates.get(spec.id)!;
      const actor=actors.get(spec.id);
      if(!actor){slot.root.hidden=true;continue;}
      const isBoss=spec.specialAbility==="grapple-throw";
      const name=isBoss?"Cave Troll":spec.team==="monsters"?"Ghoul":
        this.displayName?.(spec.id)??spec.role;
      const anchor=project(new Vector3(actor.x,isBoss?7.4:this.observerId?2.08:2.55,actor.z));
      let point:CombatHudPoint|null=null;
      if(anchor){
        const width=isBoss?Math.max(164,Math.min(236,vw*.13)):Math.max(142,Math.min(204,vw*.11));
        const x=Math.min(vw-width/2,Math.max(width/2,anchor.x));
        const minY=80,maxY=window.innerHeight-84;
        const y=Math.max(minY,Math.min(maxY,anchor.y));
        const nearby=placed.filter(p=>Math.abs(p.x-x)<(p.width+width)/2+4);
        for(let lane=0;lane<=Math.ceil((maxY-minY)/stride);lane++){
          // Prefer the space above the head. Allow a lower lane at the header.
          const candidate=y-lane*stride>=minY?y-lane*stride:
            y+(lane-Math.floor((y-minY)/stride))*stride;
          if(candidate>maxY||nearby.some(p=>Math.abs(p.y-candidate)<stride-1))continue;
          point={x,y:candidate};
          placed.push({...point,width});
          break;
        }
      }
      paintCombatHealthPlate(slot.root,slot.fill,slot.label,point,actor.hp,spec.maxHp,name);
    }
    this.numbers.render(project,frameDt);
  }
  dispose():void{
    this.numbers.reset();
    this.root.remove();
    this.plates.clear();
    this.current=null;this.previous=null;
  }
}
