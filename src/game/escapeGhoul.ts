import type {EscapeContext,EscapeStage,EscapeStory} from "./escapeStage.ts";
import {dialogue,thresholdLines as lines} from "./escapeDialogue.ts";
import {ease} from "./escapeJourney.ts";
import {escapeCast} from "./escapeCast.ts";
import {buildCryptCombatArenaArt} from "./cryptCombatArenaArt.ts";
import {ghoulView} from "./ghoulView.ts";
import {HUNT_BOUNDS,HUNT_GHOUL,huntingParties,huntWave} from "./ghoulHunt.ts";
import {combatInput} from "./combatInput.ts";
import {combatPlayerHud} from "./combatPlayerHud.ts";
import {meleeAbilityProfile} from "./combatMelee.ts";
import type {GroupActor} from "./groupCombat.ts";
import {COMBAT_STEP_SECONDS as tick} from "./combatEncounter.ts";
import {captureGroupCombatFrame,stepGroupCombat,type GroupCombatCue} from "./groupCombat.ts";
import {appendCombatFrame} from "./combatRecording.ts";
import {GroupCombatSoundCursor} from "./groupCombatSfx.ts";
import {hqCombatCue,hqCombatTransition} from "./hqCombatCue.ts";
import {animateCombatHero} from "./heroVisual.ts";

/** Finish a committed swing visually without stepping a settled motor. */
function followThrough(actor:GroupActor,extra:number):GroupActor{
  if(!extra||actor.phase==="dead")return actor;
  const age=actor.phaseAge+extra;
  if(actor.phase==="strike"||actor.phase==="recover"){
    const end=meleeAbilityProfile(actor.activeMeleeAbility,actor.reach).strikeEndSeconds;
    const recoveryAge=age-(actor.phase==="strike"?end:0);
    if(recoveryAge<0)return {...actor,phaseAge:age};
    if(recoveryAge<(actor.team==="heroes"?.38:.72))return {...actor,phase:"recover",phaseAge:recoveryAge};
  }
  return {...actor,phase:"move",phaseAge:age};
}

/** A disposable encounter. No settlement against the real people in the shop. */
export function createGhoul({scene,lens,lamp}:EscapeStage,{state,sfx,overlay,player}:EscapeContext):EscapeStory{
  const {maxX,maxZ}=HUNT_BOUNDS;
  const flames=buildCryptCombatArenaArt(scene,{cx:0,cz:0,width:maxX*2,depth:maxZ*2},true);
  const light=lamp(0,2,0,"#c0f7e9",.84,8);
  for(const s of [-1,1])lamp(4*s,2.38,maxZ+.79,"#ff9353",3.9,10);
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const parties=huntingParties(state),cast=escapeCast(scene,"hunters",parties.flat(),"scaled");
  const hands=ghoulView(lens,HUNT_GHOUL),controls=combatInput(),voice=dialogue(sfx,["ghoul"]);
  const hud=overlay?combatPlayerHud(scene,overlay):null;
  const heading=lens.rotation.clone();
  lens.fov=.99;
  let settled=false,loaded=false;
  void hands.ready.then(ok=>{settled=true;loaded=ok;});
  sfx.prepareCombatSamples();
  const deadAt=new Map<string,number>();
  function start(index:number,hp?:number){
    const wave=huntWave(parties[index],hp);
    const {actors,state:fight,party}=wave;
    const history=[captureGroupCombatFrame(fight)];
    const audio=new GroupCombatSoundCursor(actors,0);
    for(const root of cast.roots)root.setEnabled(false);
    for(const h of party)cast.roots[h.slot].setEnabled(true);
    hud?.wave(actors,HUNT_GHOUL,id=>party.find(h=>h.id===id)?.name??"Ghoul",
      "The hunt  ·  "+(index+1)+" / "+parties.length);
    return {...wave,history,audio,index};
  }
  let wave=start(0);
  let time=0,age=0,interval=0,bank=0,moving=false,ended=false;
  function paintHeroes(extra=0){
    const {party,state:fight,history,actors}=wave;
    const frame=history[history.length-1];
    for(const hunter of party){
      const actor=fight.actors.find(a=>a.id===hunter.id)!;
      const root=cast.roots[hunter.slot];
      root.position.set(actor.x,-.045,actor.z);
      root.metadata??={};root.metadata.phase=actor.phase;
      const spec=actors.find(a=>a.id===actor.id)!;
      const pose=followThrough(actor,extra);
      const phaseAge=actor.phase==="dead"?fight.time-(deadAt.get(actor.id)??fight.time)+extra:pose.phaseAge;
      const at=frame.t+extra;
      const selected=hqCombatCue(spec,pose,at,phaseAge,history,fight.events);
      const blend=hqCombatTransition(spec,pose,at,phaseAge,history,fight.events,selected);
      const motion=selected.status==="hq"?selected:undefined;
      root.rotation.y=actor.heading+(motion?.visualYaw??0);
      const fallback=cast.pose(hunter.slot,motion?.action??"hero.idle",motion?.progress??0,
        {time:time+extra,worldTarget:[lens.position.x,1.42,lens.position.z]},blend,motion?.variant);
      if(fallback)animateCombatHero(fallback,pose.phase,time+extra,phaseAge);
    }
  }
  function contact(e:GroupCombatCue){
    const isPlayer=e.actorId===HUNT_GHOUL;
    hud?.cue(e,HUNT_GHOUL);
    if(e.kind==="death")deadAt.set(e.actorId,wave.state.time);
    if(e.kind==="attack"&&!isPlayer)sfx.play("hero-attack");
    if(e.kind==="death"&&!isPlayer)sfx.play("hero-death");
    if(e.kind==="hit"&&isPlayer)sfx.play("hero-hurt");
    if(e.kind==="parry"||e.kind==="blocked")sfx.play("shield-parry");
    if(e.kind==="dodge")sfx.play("dodge");
  }
  function advance(dt:number){
    const {state:fight,player:a,history,audio}=wave;
    const before=a.distanceTraveled;
    bank+=dt;
    while(bank+1e-9>=tick&&fight.outcome==="fighting"){
      bank-=tick;
      const events=stepGroupCombat(fight,tick,undefined,false,controls.sample(a.id,lens.rotation.y));
      for(const e of events)contact(e);
      if(events.length||fight.outcome!=="fighting"||fight.time-history[history.length-1].t>=.099)
        appendCombatFrame(history,captureGroupCombatFrame(fight));
    }
    moving=a.distanceTraveled>before;
    for(const sound of audio.advance(fight.events,fight.time+.0005)){
      const source=fight.actors.find(actor=>actor.id===sound.actorId);
      sfx.play(sound.cue,source,{x:a.x,z:a.z,yaw:lens.rotation.y});
    }
  }
  function caption(){
    if(interval)return wave.state.outcome==="retreat"?lines["ghoul.retreat"]:lines["ghoul.next"];
    if(!wave.index&&age<1.6)return lines["ghoul.awake"];
    if(!wave.index&&age<3.12)return lines["ghoul.hands"];
    if(age>(wave.index?3.2:5.72))return "";
    const lead=wave.party[0];
    return lead.buyer?lines["ghoul.buyer"]:wave.index===2?lines["ghoul.trio"]:
      wave.index?lines["ghoul.pair"]:lead.name+"? It’s me!";
  }
  return {
    controls,score:"combat",caption,
    castReady(expired=false){
      const ready=cast.ready(expired);
      if(expired&&!settled){settled=true;hands.dispose();}
      return ready&&(settled||expired);
    },
    walk(dt){
      if(ended)return 0;
      const was=age;
      time+=dt;age+=dt;
      if(!wave.index&&was<.48&&age>=.48)sfx.play("ghoul-growl");
      // A brief opening to see the hands and read the controls. Warmup and
      // between-wave frames never become free attacks or a catch-up burst.
      const grace=wave.index?1:2.4;
      if(interval){
        interval+=dt;
        if(interval>=2.6){
          wave=start(wave.index+1,wave.player.hp);
          controls.flush();
          age=interval=bank=0;
          player.rotation.setAll(0);lens.rotation.setAll(0);
          player.movement.resetRotationVelocity();
          sfx.play("portal-lock");
        }
      }else if(age>grace&&dt>0){
        advance(Math.min(dt,age-grace));
        if(wave.state.outcome!=="fighting"){
          moving=false;
          const cleared=wave.state.outcome==="retreat"||wave.state.outcome==="monsters";
          if(cleared&&wave.index+1<parties.length)interval=.001;
          else ended=true;
        }
      }
      const {state:fight,player:a,history}=wave;
      lens.position.set(a.x,1.42-(a.phase==="roll"&&!reduced.matches?.18*Math.sin(a.phaseAge/.53*Math.PI):0),a.z);
      light.position.copyFrom(lens.position);light.position.y+=.64;
      heading.copyFrom(lens.rotation);
      flames(time);paintHeroes(interval);
      hands.pose(followThrough(a,interval),time,0,moving,reduced.matches);
      const veil=interval?ease(interval,2,2.55):wave.index?1-ease(age,0,.54):0;
      const threat=fight.actors.find(h=>h.targetId===a.id&&(h.phase==="windup"||h.phase==="strike"&&!h.applied));
      let warning="";
      if(threat){
        const angle=Math.atan2(threat.x-a.x,threat.z-a.z)-lens.rotation.y;
        const label=Math.cos(angle)<-.55?"Behind you":Math.sin(angle)>.52?"Right":
          Math.sin(angle)<-.52?"Left":"Incoming strike";
        warning=label+" · "+wave.party.find(h=>h.id===threat.id)!.name;
      }
      hud?.show(history[history.length-1],fight.events,a,dt,interval?"":warning?warning:!loaded?"Claws unavailable · controls active":a.phase==="parry"?"Guarding":
        fight.retreat?"Retreat":wave.party.map(h=>h.name).join("  ·  "),veil);
      return ended?0:-1;
    },
    finish(t,still){
      const {state:fight,player:a,party}=wave;
      const dead=a.hp===0,draw=fight.outcome==="draw";
      const fall=dead?ease(t,0,.94):0;
      const killer=fight.events.find(e=>e.kind==="death"&&e.actorId===a.id)?.targetId;
      const sword=party.find(h=>h.id===killer)?.role==="tank";
      lens.position.y=1.42-1.23*fall;
      lens.rotation.set(heading.x*(1-fall)-.4*fall,heading.y,still?0:.89*fall);
      flames(time+t);hands.pose(followThrough(a,t),time+t,fall,false,still);paintHeroes(t);
      voice.update(dead&&sword&&t>.68?"ghoul":undefined);
      const line=dead?(sword?lines["ghoul.sword"]:lines["ghoul.spear"]):draw?lines["ghoul.draw"]:lines["ghoul.won"];
      const blood=dead&&t<.42;
      return {phase:dead?"slain":draw?"stalemate":"survived",caption:t>.68?line:"",
        flashColor:blood?"#9e1912":"#070509",
        blackout:blood?(still?.1:.64)*(1-ease(t,0,.42)):ease(t,3.54,4.68),done:t>4.9};
    },
    dispose(){controls.clear();hud?.dispose();hands.dispose();voice.dispose();},
  };
}
