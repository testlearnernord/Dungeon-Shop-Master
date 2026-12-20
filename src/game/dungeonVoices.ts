import type {LiveFloorHero as Hero,LiveFloorSpectatorFrame as Floor} from "./liveFloorSpectator.ts";
import type {CombatantSpec,GroupCombatCue,GroupReplayFrame} from "./groupCombat.ts";
import {asksForHelp,phrasing} from "./heroVoice.ts";

export interface Utterance {
  heroId:string;
  text:string;
  thought?:boolean;
  peer?:string;
  reply?:string;
  kind:string;
  priority:number;
  galleryParty?:string;
}

function moment(hero:Hero,peer:Hero|undefined,selected:boolean):Utterance|null{
  const f=hero.observation;
  if(!f)return null;
  const say=(kind:string,text:string,priority:number,to?:Hero,reply?:string):Utterance=>
    ({heroId:hero.id,kind,text,priority,peer:to?.id,reply});
  const variation=(kind:string,...lines:string[])=>phrasing(hero,kind,Math.floor(f.tick/50),lines);
  const think=(kind:string,...variants:string[]):Utterance|null=>selected?
    {...say(kind,variation(kind,...variants),1),thought:true}:null;
  if(f.warning&&peer)return say("trap",variation("trap","Careful. That tile got me once.","Wait. I’ve stepped on that stone before."),5,peer,
    f.warning==="detour"?"Good catch. We’ll go around.":"No way around it, then.");
  if(f.action==="PREPARING_TO_FIGHT"&&peer)
    return say("engage",hero.traits.includes("quiet")?"Ready?":"Here we go. Stay close.",3,peer);
  if(f.action==="SEEKING_SUPPORT"&&!f.companions.length&&!hero.partyId)
    return say("support",asksForHelp(hero,f.tick,!!f.sighted),5);
  if(f.action==="ESCAPING"&&peer&&hero.health<.4*hero.stats.maxHealth)
    return say("retreat","I’m hurt. We need to move!",5,peer);
  switch(f.action){
    case "BREAKING_LOS":return think("cover","Round that corner. Out of sight.","I need cover.");
    case "WAITING_FOR_SAFETY":if(!f.sighted)return think("wait","I can’t see it. That’s not the same as gone.");break;
    case "CORNERED":case "TRAPPED":return think("corner","No way through.","I’m boxed in.");
    case "DESPERATE_ESCAPE":return think("escape","This is going to hurt.","Here goes nothing.");
  }
  if(f.enteredDarkness&&hero.inDarkness&&peer?.inDarkness&&hero.partyId&&hero.partyId===peer.partyId&&!f.action)
    return {...say("darkness",variation("darkness","Stay close. I can barely see.","Mind your step. It’s dark here."),3,
      peer,variation("dark-reply","Right behind you.","I’m here.")),galleryParty:hero.partyId};
  if(f.rally)return say("rally",variation("rally","Going after the troll? So am I.","You there! Fancy our chances together?"),3);
  if(peer&&peer.observation?.tick===f.tick){
    const other=peer.observation;
    if(f.intended==="ascend"&&hero.plannedAction==="ascend"&&other.intended==="stay"&&
      (f.changed||other.changed)&&hero.health<hero.stats.maxHealth)
      return say("ascend",variation("ascend","I’m heading up. I’ve had enough.","I need to get off this floor."),4,peer,
        peer.plannedAction==="ascend"?"I’ll walk you up.":peer.plannedAction==="stay"?"Go on. I’m staying here.":undefined);
    if(f.intended==="stay"&&hero.plannedAction==="stay"&&other.intended==="descend"&&
      peer.plannedAction==="stay"&&(f.changed||other.changed))
      return say("stay","Can we stay a little longer?",3,peer,"All right. The stairs can wait.");
    if(other.loot==="coal"&&!hero.traits.includes("quiet"))
      return say("chest","Anything good in there?",3,peer,"Depends. Do you collect coal?");
    if(f.loot!=="staff"&&f.loot!=="spare-staff"&&f.loot!=="wrong-staff"&&other.loot==="staff"&&peer.role==="healer"&&!hero.traits.includes("quiet"))
      return say("gift",variation("gift","That one suits you.","Now there’s a proper staff."),2,peer);
    if(f.joined&&hero.partyId&&hero.partyId===peer.partyId&&hero.partyMemberIds.length===2)
      return say("join",variation("join","Just the two of us, then.","Good. An extra pair of eyes."),2,peer);
  }
  switch(f.loot){
    case "masterwork":return think("masterwork","A masterwork. Who left this in a chest?","A masterwork. I’m keeping this one.");
    case "staff":return think("staff","Oh, that fits my hand nicely.","Now that’s a staff.");
    case "spare-staff":return think("spare","Two staves. I could take up drumming.","A spare. For the shop, perhaps.");
    case "wrong-staff":return think("wrong","A staff. I’m sure someone can use it.");
    case "wrong-spear":return think("wrong","Which end do I heal people with?");
    case "spear":return think("spear","Much better reach.");
    case "sword":return think("sword","Now I’ve got something to stand behind.");
    case "vest":return think("vest","A little padding never hurt.");
    case "herb":return think("herb","Oh, thank the gods. A healing herb.","I needed that.");
    case "coal":return think("coal",hero.traits.includes("greedy")?"Coal. Just what my purse needed.":"Coal. The forge can use that.");
  }
  if(f.survivedAtOne&&hero.health===1)return think("survived","One breath. Then another.","I’m alive? Oh, good.");
  if(f.water==="enter")return peer?
    say("ford",variation("ford","Keep your pack high!","Mind the drop. It’s deep here."),2,peer,"I’ve got my footing."):
    think("ford","So much for dry boots.","That’s colder than it looks.");
  if(f.water==="leave")return think("bank","I can feel the stone again.","Now to get the water out of my boots.");
  if(!f.changed)return null;
  if(f.reason==="low-health"&&hero.plannedAction==="shop")
    return think("injury","I need to patch myself up.","Back to the shop. While I can still walk.");
  if(f.reason==="gear-purchase-resupply"&&hero.plannedAction==="shop"&&!hero.equipment.weapon)
    return think("supplies","That should pay for a weapon.");
  if(f.reason==="new-salvage-haul"&&hero.plannedAction==="shop")
    return think("haul","Time to turn all this weight into gold.");
  if(f.reason==="recent-depth-withdrawal")return think("withdraw","Not going back down there just yet.");
  if(hero.plannedAction==="descend")return think("descend","Right. Down we go.","Time to go deeper.");
  if(hero.plannedAction!=="stay")return null;
  if(f.shortOnGold&&hero.goal==="farm")return think("farm","A few more coins. Then a proper weapon.","Can’t buy steel with good intentions.");
  if(hero.goal==="farm"&&!hero.equipment.weapon)
    return think("unarmed","Bare hands. This should be interesting.","I could use a weapon.");
  if(f.needsPractice)return think("training","I need a bit more practice down here.");
  if(hero.goal==="test-gear"&&hero.equipment.weapon)
    return think("gear","Let’s see what this "+hero.equipment.weapon.toLowerCase()+" can do.");
  return null;
}

type Turn=Utterance&{start:number;end:number};
const available=(h:Hero)=>h.health>0&&!h.inCombat&&h.activity!=="portal";
/** Times are world ticks. A reply is permitted only after an uninterrupted
 * displayed line and another proximity, presence and intent check. */
export class FloorVoices {
  private active:Turn|null=null;
  private readonly spent=new Map<string,number>();
  private next=0;
  private floor=0;
  private lastTick=-1;
  cancel(){this.active=null;}
  sample(view:Floor,selected:string|null,visible:(hero:Hero)=>boolean,tick=view.worldTick):Turn|null{
    if(view.floor!==this.floor||tick<this.lastTick){
      this.active=null;this.spent.clear();this.floor=view.floor;this.next=0;
    }
    this.lastTick=tick;
    const here=(id:string)=>view.heroes.find(h=>h.id===id&&available(h));
    const valid=(line:Turn)=>{
      const h=here(line.heroId),p=line.peer?here(line.peer):null;
      if(!h||!visible(h)||line.thought&&selected!==h.id)return false;
      if(line.peer&&(!p||h.x!==p.x||h.z!==p.z||!visible(p)))return false;
      if(line.galleryParty)return !!h.inDarkness&&!!p?.inDarkness&&
        h.partyId===line.galleryParty&&p.partyId===line.galleryParty;
      if(line.kind==="support")return h.observation?.action==="SEEKING_SUPPORT"&&!h.partyId;
      if(line.kind==="rally")return !!h.observation?.rally&&!h.partyId;
      if(line.kind==="ascend"||line.kind==="stay")
        return h.plannedAction===line.kind&&!!p&&p.observation?.intended===(line.kind==="ascend"?"stay":"descend");
      return true;
    };
    const a=this.active;
    if(a&&!valid(a))this.cancel();
    if(a&&this.active&&tick>=a.end){
      this.active=null;
      if(a.reply&&a.peer&&tick-a.end<6){
        this.active={kind:"answer",galleryParty:a.galleryParty,heroId:a.peer,peer:a.heroId,text:a.reply,priority:a.priority,start:tick,end:tick+38};
        this.spent.set(a.peer,tick+140);
      }
      this.next=tick+24;
    }
    let choice:Utterance|undefined;
    if((this.active?.priority??0)<3&&tick>=(this.spent.get("wall")??0)){
      const witness=view.heroes.find(h=>h.sawWallOpen&&available(h)&&visible(h)&&
        view.heroes.some(p=>p.id!==h.id&&available(p)&&p.x===h.x&&p.z===h.z));
      if(witness)choice={heroId:witness.id,kind:"wall",priority:3,
        text:phrasing(witness,"wall",tick,["Did you see that wall come down?","That wasn’t a doorway a moment ago."])};
    }
    for(const h of view.heroes){
      const f=h.observation;
      if(!available(h)||!f||tick<f.tick||tick-f.tick>16||this.active?.priority===5)continue;
      if(h.id===this.active?.heroId&&this.active.start>=f.tick)continue;
      const p=view.heroes.find(other=>f.companions.includes(other.id)&&available(other)&&
        other.x===h.x&&other.z===h.z&&visible(other));
      const line=moment(h,p,h.id===selected);
      if(!line||line.priority<=(this.active?.priority??0)||line.priority<=(choice?.priority??0))continue;
      if(tick<(this.spent.get(h.id+"/"+line.kind)??0)||
         line.priority<4&&(tick<this.next||tick<(this.spent.get(h.id)??0)))continue;
      if(visible(h))choice=line;
    }
    if(choice){
      const h=here(choice.heroId)!;
      if(choice.kind==="wall")this.spent.set("wall",tick+50);
      this.spent.set(h.id+"/"+choice.kind,tick+400);
      this.spent.set(h.id,tick+(h.traits.includes("talkative")?110:h.traits.includes("quiet")?280:180));
      this.active={...choice,start:tick,end:tick+(choice.reply?32:47)};
    }
    return this.active;
  }
}

/** Live arena only. Read the presented half-second buffer, never a future
 * committed frame. Count successful casts in order (herbs are spent first). */
export class CombatVoices {
  private cursor=0;
  private readonly heals=new Map<string,number>();
  private active:Turn|null=null;
  private next=0;
  private initialized=false;
  sample(frame:GroupReplayFrame,cues:readonly GroupCombatCue[],actors:readonly CombatantSpec[],
    visible:(id:string)=>boolean):Turn|null{
    const actor=(id?:string)=>frame.actors.find(a=>a.id===id);
    const hero=(id?:string)=>actors.find(a=>a.id===id&&a.team==="heroes");
    const ready=(id?:string)=>{
      const a=actor(id);
      return a&&hero(id)&&a.hp>0&&a.phase!=="grabbed"&&a.phase!=="thrown"&&visible(a.id);
    };
    const nearby=(id:string,peer?:string)=>{
      const a=actor(id),b=actor(peer);
      return a&&b&&a!==b&&Math.hypot(a.x-b.x,a.z-b.z)<=9;
    };
    const active=this.active;
    if(active&&(frame.t>=active.end||!ready(active.heroId)||
      active.kind==="grab"&&actor(active.peer)?.phase!=="grabbed"))this.active=null;
    while(this.cursor<cues.length&&cues[this.cursor].t<=frame.t){
      const c=cues[this.cursor++],source=hero(c.actorId),target=hero(c.targetId);
      const healed=c.kind==="heal"&&(c.amount??0)>0;
      const count=(this.heals.get(c.actorId)??0)+1;
      if(healed)this.heals.set(c.actorId,count);
      if(!this.initialized||frame.t-c.t>.25)continue;
      const witness=(id:string)=>frame.actors.find(a=>nearby(a.id,id)&&ready(a.id));
      const say=(id:string,text:string,priority:number,peer?:string)=>{
        if(!ready(id)||priority<=(this.active?.priority??0)||priority<4&&frame.t<this.next)return;
        this.active={heroId:id,text,priority,peer,kind:c.kind,start:frame.t,end:frame.t+1.85};
        this.next=frame.t+(c.kind==="death"?5:3);
      };
      if(c.kind==="death"&&source){
        const ally=witness(source.id);
        if(ally)say(ally.id,"No. No, stay with me!",5);
      }else if(c.kind==="grab"&&target&&actor(target.id)?.phase==="grabbed"){
        const ally=witness(target.id);
        if(ally)say(ally.id,"It’s got you!",4,target.id);
      }else if(c.kind==="landing"&&target&&witness(target.id))say(target.id,"Still here!",3);
      else if(healed&&source&&target){
        if(source.magicHeals&&count===source.magicHeals+(source.healCharges??0)&&witness(source.id))
          say(source.id,"That was my last spell!",3);
        else if(nearby(target.id,source.id)&&ready(source.id))say(target.id,"I can stand. Thanks.",2,source.id);
      }
    }
    this.initialized=true;
    return this.active;
  }
}
