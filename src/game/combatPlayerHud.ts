import type {Engine} from "@babylonjs/core/Engines/engine";
import type {Scene} from "@babylonjs/core/scene";
import {CombatGroupWorldHud} from "./combatGroupWorldHud.ts";
import type {CombatantSpec,GroupActor,GroupCombatCue,GroupReplayFrame} from "./groupCombat.ts";

/** Project existing arena plates and real contact cues for an embodied actor.
 * The player sees their own resources even when looking away from the party. */
export function combatPlayerHud(scene:Scene,host:HTMLElement){
  const hud=document.createElement("div");
  hud.className="combat-player";
  hud.innerHTML=`<div class="combat-wave"><strong></strong><span></span></div>
    <div class="combat-contact"></div><div class="combat-crosshair"></div>
    <div class="combat-resources">
      <div><label></label><span class="arena-health-track"><i class="arena-health-fill"></i></span></div>
      <div><label></label><span class="arena-health-track"><i class="arena-health-fill"></i></span></div>
    </div><div class="combat-keys">WASD · Move　 LMB · Strike　 RMB · Parry / hold to block　 Space · Dodge</div>`;
  host.append(hud);
  const title=hud.querySelector("strong")!,line=hud.querySelector<HTMLElement>(".combat-wave span")!;
  const contact=hud.querySelector<HTMLElement>(".combat-contact")!;
  const gauge=hud.querySelectorAll<HTMLElement>(".arena-health-fill");
  const labels=hud.querySelectorAll("label");
  const engine=scene.getEngine() as Engine,canvas=engine.getRenderingCanvas()!;
  let plates:CombatGroupWorldHud|undefined,delta=0,feedback=0;
  const observer=scene.onAfterRenderObservable.add(()=>{
    if(!hud.hidden)plates?.render(scene,delta);
  });
  const put=(element:HTMLElement,text:string)=>{if(element.textContent!==text)element.textContent=text;};
  return {
    wave(specs:CombatantSpec[],id:string,name:(id:string)=>string,banner:string){
      plates?.dispose();
      plates=new CombatGroupWorldHud(engine,canvas,hud,specs,0,name,id);
      title.textContent=banner;
      feedback=0;
    },
    cue(e:GroupCombatCue,id:string){
      const hurt=e.kind==="hit"&&e.targetId===id;
      if(e.actorId!==id&&!hurt)return;
      const text=hurt?"−"+e.amount:e.kind==="parry"?"Parried":e.kind==="blocked"?"Blocked":
        e.kind==="dodge"?"Dodged":e.kind==="hit"?"Hit":e.kind==="miss"?"Miss":"";
      if(!text)return;
      feedback=.62;
      contact.textContent=text;
      hud.classList.toggle("wounded",hurt);
    },
    show(frame:GroupReplayFrame,events:GroupCombatCue[],a:GroupActor,dt:number,message:string,veil:number){
      delta=dt;
      plates?.show(frame);plates?.showCues(events,frame);
      put(line,message);
      put(labels[0],"HP  "+a.hp+" / "+a.maxHp);
      put(labels[1],"Stamina  "+Math.floor(a.stamina));
      gauge[0].style.width=100*a.hp/a.maxHp+"%";
      gauge[1].style.width=a.stamina+"%";
      feedback=Math.max(0,feedback-dt);
      contact.style.opacity=String(Math.min(1,feedback*5));
      if(!feedback)hud.classList.remove("wounded");
      hud.style.setProperty("--veil",String(veil));
    },
    dispose(){scene.onAfterRenderObservable.remove(observer);plates?.dispose();hud.remove();},
  };
}
