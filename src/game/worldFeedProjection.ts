import type {GameState,WorldEvent} from "./gameState.ts";
import {dungeonRewardTokens,mergeRewardTokens,rewardTokenName,type RewardToken} from "./rewardTokens.ts";

/** The ONE global world feed reads committed events and actual state deltas.
 * This is not an alternate world clock, loot generator or party simulator. */
export type WorldFeedCategory=
  "death"|"boss"|"combat"|"levelup"|"party"|"treasure"|"trap"|"depth"|"travel";
export const WORLD_FEED_CATEGORIES:readonly WorldFeedCategory[]=[
  "death","boss","combat","levelup","party","treasure","trap","depth","travel",
];
export type WorldFeedTarget=
  |{kind:"roster";heroId:string}
  |{kind:"death-footage";heroId:string;signalId:string}
  |{kind:"hero";heroId:string}
  |{kind:"floor-site";floor:number;x:number;z:number;heroId:string}
  |{kind:"combat";fightId:string}
  |{kind:"recorded-fight";eventId:string;featureId:string;siteCycle:number}
  |{kind:"party-boss-recording";eventId:string}
  |{kind:"hero-profile";heroId:string};

export interface WorldFeedEntry{
  readonly id:string;
  readonly category:WorldFeedCategory;
  readonly priority:1|2|3;
  readonly title:string;
  readonly detail:string;
  readonly target:WorldFeedTarget;
  readonly rewards?:readonly FloorRewardFeedback[];
  /** Identity only, captured at the same committed event boundary. Never
   * enrich a death signal with current floor, gear or hidden combat facts. */
  readonly participants?:readonly {readonly id:string;readonly name:string}[];
  /** Compact live-card facts from the same observation as detail. No
   * location lookup or parsing display strings in the notification HUD. */
  readonly card?:{
    readonly summary:string;
    readonly rows:readonly {readonly label?:string;readonly tokens:readonly RewardToken[]}[];
  };
}

export interface FloorRewardFeedback{
  readonly heroId:string;readonly floor:number;readonly x:number;readonly z:number;
  readonly tokens:readonly RewardToken[];
  readonly label?:string;
}

const heroName=(state:GameState,id:string)=>
  state.adventurers.find(hero=>hero.id===id)?.name??"An adventurer";

const findHero=(state:GameState,id:string)=>
  state.adventurers.find(hero=>hero.id===id);

function participantIdentities(state:GameState,ids:readonly string[]){
  return [...new Set(ids)].flatMap(id=>{
    const hero=findHero(state,id);
    return hero?[{id:hero.id,name:hero.name}]:[];
  });
}

function eventEntry(event:WorldEvent,state:GameState):WorldFeedEntry|null{
  if(event.type==="hero-death-signal"&&event.adventurerId){
    return {id:event.id,category:"death",priority:3,
      title:"LIFE-SIGNATURE EXTINGUISHED",
      participants:participantIdentities(state,[event.adventurerId]),
      detail:event.message+" · A magical signal, not a report of where or how.",
      target:{kind:"death-footage",heroId:event.adventurerId,
        signalId:event.id}};
  }
  if(event.type==="temporary-party-join"&&event.adventurerId){
    const party=state.dungeonParties?.find(p=>
      p.memberIds.includes(event.adventurerId!));
    const names=(party?.memberIds??[event.adventurerId]).map(id=>
      heroName(state,id));
    // Two members joining on one committed movement tick are one echo.
    // The same group forming again on a later tick is a new occurrence.
    return {id:party?"party:"+event.day+":"+(event.worldTick??state.worldClock.tick)+":"+
        [...party.memberIds].sort().join("+"):event.id,
      category:"party",priority:2,title:"TEMPORARY PARTY FORMED",
      participants:participantIdentities(state,party?.memberIds??[event.adventurerId]),
      detail:names.join(" + ")+
        (party?" · Floor "+party.floor:" · Companions joined"),
      target:observedFloorTarget(state,event.adventurerId)};
  }
  if(event.type==="shop-arrival"&&event.adventurerId){
    return {id:event.id,category:"travel",priority:1,
      title:"AN ADVENTURER RETURNS",
      participants:participantIdentities(state,[event.adventurerId]),
      detail:heroName(state,event.adventurerId)+" returned to Galvik's shop.",
      target:{kind:"roster",heroId:event.adventurerId}};
  }
  return null;
}
/** Tile is the actual persisted hero position after the committed site
 * resolution, not a guessed treasure marker or passive omniscient route. */
function observedFloorTarget(state:GameState,heroId:string):WorldFeedTarget{
  const hero=findHero(state,heroId);
  if(!hero||typeof hero.floor!=="number")return {kind:"hero",heroId};
  const world=state.dungeonWorlds.find(entry=>entry.floor===hero.floor)?.world;
  const progress=world?.heroes.find(entry=>entry.heroId===heroId);
  return progress?
    {kind:"floor-site",floor:hero.floor,x:progress.x,z:progress.z,heroId}:
    {kind:"hero",heroId};
}
/** One typed ownership-delta projection powers both the existing World
 * Echo detail and the transient world-space reward icons. */
function newDungeonLoot(before:GameState,after:GameState,memberIds:readonly string[]){
  const tokens=mergeRewardTokens(memberIds.flatMap(id=>dungeonRewardTokens(before,after,id)));
  return {items:tokens.filter(t=>t.kind!=="gold").map(t=>t.amount+" "+rewardTokenName(t)).join(" · "),
    gold:tokens.find(t=>t.kind==="gold")?.amount??0,tokens};
}
function floorRewards(before:GameState,after:GameState,ids:readonly string[],includeXP=false):FloorRewardFeedback[]{
  return ids.flatMap(heroId=>{
    const target=observedFloorTarget(after,heroId);
    const tokens=dungeonRewardTokens(before,after,heroId,includeXP);
    return target.kind==="floor-site"&&tokens.length?
      [{heroId,floor:target.floor,x:target.x,z:target.z,tokens}]:[];
  });
}

/** A genuine co-located party is a single event recipient even though each
 * individual hero retains their own HP and physical loot ownership. Only
 * members with this SAME committed category+tick are coalesced. */
function siteParticipants(
  event:WorldEvent,before:GameState,after:GameState,
  newEvents:readonly WorldEvent[],category:"treasure"|"trap"|"depth",
):readonly string[]{
  const id=event.adventurerId!;
  const party=[...(after.dungeonParties??[]),...(before.dungeonParties??[])]
    .find(p=>p.memberIds.includes(id));
  const candidate=party?.memberIds??[id];
  const same=(e:WorldEvent):boolean=>
    e.type==="dungeon-live"&&e.worldTick===event.worldTick&&
    (category==="depth"?
      (e.floorAction==="ascend"||e.floorAction==="descend")&&
      !!e.adventurerId&&findHero(before,e.adventurerId)?.floor!==
        findHero(after,e.adventurerId)?.floor
      :e.dungeonHighlight===category);
  const participating=new Set(newEvents.filter(same).map(e=>e.adventurerId));
  return [...new Set(candidate.filter(heroId=>participating.has(heroId)))]
    .sort();
}

function dungeonSiteEntry(event:WorldEvent,before:GameState,after:GameState,
  newEvents:readonly WorldEvent[]):WorldFeedEntry|null{
  if(event.type!=="dungeon-live"||!event.adventurerId)return null;
  const id=event.adventurerId;
  const oldHero=findHero(before,id),newHero=findHero(after,id);
  if(!oldHero||!newHero)return null;
  const depthChanged=oldHero.floor!==newHero.floor&&
    (event.floorAction==="ascend"||event.floorAction==="descend");
  const category:"treasure"|"trap"|"depth"|null=
    event.dungeonHighlight==="treasure"?"treasure":
    event.dungeonHighlight==="trap"?"trap":depthChanged?"depth":null;
  if(!category)return null;
  const ids=siteParticipants(event,before,after,newEvents,category);
  if(!ids.length)return null;
  const floor=category==="depth"?newHero.floor:oldHero.floor;
  const names=ids.map(heroId=>heroName(after,heroId)).join(" + ");
  const lead=ids[0];
  const key="world-site:"+event.day+":"+(event.worldTick??0)+":"+
    category+":"+floor+":"+ids.join("+");
  if(category==="treasure"){
    const gained=newDungeonLoot(before,after,ids);
    const contents=[gained.items,gained.gold?"+"+gained.gold+" gold":""]
      .filter(Boolean).join(" · ");
    return {id:key,category:"treasure",priority:2,
      title:ids.length>1?"PARTY CHEST LOOTED":"CHEST LOOTED",
      participants:participantIdentities(after,ids),
      detail:names+" · Floor "+floor+" · "+
        (contents||"No recoverable items"),
      target:observedFloorTarget(after,lead),rewards:floorRewards(before,after,ids),
      card:{summary:names+" · Floor "+floor,rows:[
        {label:gained.tokens.length?undefined:"No recoverable items",tokens:gained.tokens}]}};
  }
  if(category==="trap"){
    const hurt=ids.map(heroId=>{
      const previous=findHero(before,heroId),current=findHero(after,heroId);
      return previous&&current?{
        name:heroName(after,heroId),
        damage:Math.max(0,previous.health-current.health),
      }:null;
    }).filter((entry):entry is {name:string;damage:number}=>!!entry);
    const losses=hurt.map(entry=>entry.name+" −"+entry.damage+" HP").join(" · ");
    return {id:key,category:"trap",priority:2,
      title:ids.length>1?"PARTY TRIGGERED A TRAP":"TRAP TRIGGERED",
      participants:participantIdentities(after,ids),
      detail:"Floor "+floor+" · "+losses,
      target:observedFloorTarget(after,lead),
      card:{summary:"Floor "+floor,rows:hurt.map(entry=>({
        label:entry.name,tokens:[{kind:"hp",amount:-entry.damage}]}))}};
  }
  const action=newHero.floor>oldHero.floor?"DESCENDED":"ASCENDED";
  return {id:key,category:"depth",priority:2,
    title:ids.length>1?"PARTY "+action:"ADVENTURER "+action,
    participants:participantIdentities(after,ids),
    detail:names+" · Floor "+oldHero.floor+" → "+newHero.floor,
    target:observedFloorTarget(after,lead)};
}

/** Every recorded battle has an immutable encounter and a real result.
 * Coalesce the per-hero expedition tapes from the SAME completed fight into
 * one feed notice. Derive EXP/loot/gold from that checkpoint's actual deltas
 * rather than rerolling the drop table or reading an encounter prediction. */
function recordedVictoryEntry(
  event:WorldEvent,before:GameState,after:GameState,
  newEvents:readonly WorldEvent[],
):WorldFeedEntry|null {
  if(event.type!=="dungeon-live"||!event.adventurerId)return null;
  const replay=event.dungeonReplay;
  const encounter=replay?.encounters.find(e=>
    e.combat.outcome==="heroes"&&e.combat.frames.length>0);
  if(!replay||!encounter)return null;
  const generation=encounter.siteCycle??0;
  const matching=(candidate:WorldEvent):boolean=>{
    if(candidate.type!=="dungeon-live"||
       candidate.worldTick!==event.worldTick||
       candidate.day!==event.day||!candidate.adventurerId)return false;
    const tape=candidate.dungeonReplay;
    return tape?.floor===replay.floor&&tape.encounters.some(e=>
      e.featureId===encounter.featureId&&
      (e.siteCycle??0)===generation&&e.combat.outcome==="heroes")===true;
  };
  const linked=newEvents.filter(matching);
  const ids=[...new Set(linked.map(e=>e.adventurerId!))].sort();
  if(!ids.length)return null;
  const saved=linked.find(e=>e.dungeonReplay)!;
  const gains=ids.map(id=>{
    const old=findHero(before,id),hero=findHero(after,id);
    if(!old||!hero)return null;
    return {name:hero.name,xp:Math.max(0,hero.xp-old.xp)};
  }).filter((value):value is {name:string;xp:number}=>value!==null);
  const experience=gains.filter(g=>g.xp>0).map(g=>
    g.name+" +"+g.xp+" XP").join(" · ");
  const loot=newDungeonLoot(before,after,ids);
  const rewards=[
    experience||"No XP awarded",
    loot.items||"No items found",
    loot.gold?"+"+loot.gold+" gold":"",
  ].filter(Boolean).join(" · ");
  const key="fight-victory:"+event.day+":"+(event.worldTick??0)+":"+
    replay.floor+":"+encounter.featureId+":"+generation;
  return {id:key,category:"combat",priority:2,
    title:ids.length>1?"PARTY VICTORIOUS":"DUNGEON VICTORY",
    participants:participantIdentities(after,ids),
    detail:ids.map(id=>heroName(after,id)).join(" + ")+
      " · Floor "+replay.floor+" · "+rewards,
    target:{kind:"recorded-fight",eventId:saved.id,
      featureId:encounter.featureId,siteCycle:generation},
    rewards:floorRewards(before,after,ids,true),
    card:{summary:ids.map(id=>heroName(after,id)).join(" + ")+" · Floor "+replay.floor,
      rows:[
        ...gains.filter(g=>g.xp>0).map(g=>({label:ids.length>1?g.name:undefined,tokens:[{kind:"xp" as const,amount:g.xp}]})),
        ...(!experience?[{label:"No XP awarded",tokens:[]}]:[]),
        {label:loot.items?undefined:"No items found",tokens:loot.tokens},
      ]}};
}

/** A level-up is a committed before/after character change, not a calculated
 * milestone guess. Each hero receives their own click target, even if an
 * entire party levels up at the same shared world tick. */
function heroLevelUps(before:GameState,after:GameState):
  readonly WorldFeedEntry[] {
  return after.adventurers.flatMap(hero=>{
    const previous=findHero(before,hero.id);
    if(!previous||hero.level<=previous.level)return [];
    const earned=Math.max(0,hero.xp-previous.xp);
    const target=observedFloorTarget(after,hero.id);
    const tokens:RewardToken[]=[{kind:"level",amount:hero.level}];
    // XP is already visible on the actual combat victory reward, if any.
    if(earned)tokens.push({kind:"xp",amount:earned});
    const rewards:FloorRewardFeedback[]=target.kind==="floor-site"?[{heroId:hero.id,floor:target.floor,x:target.x,z:target.z,tokens}]:[];
    return [{id:"hero-level:"+hero.id+":"+hero.level+":"+after.day,
      category:"levelup" as const,priority:2 as const,
      title:"HERO LEVEL UP",
      participants:participantIdentities(after,[hero.id]),
      detail:hero.name+" · Level "+previous.level+" → "+hero.level+
        (earned?" · +"+earned+" XP":""),
      target:{kind:"hero-profile" as const,heroId:hero.id},rewards,
      card:{summary:hero.name+" · Level "+previous.level+" → "+hero.level,
        rows:earned?[{tokens:[{kind:"xp" as const,amount:earned}]}]:[]}}];
  });
}

export function projectWorldFeedChanges(
  before:GameState,after:GameState,
):readonly WorldFeedEntry[]{
  const results:WorldFeedEntry[]=[];
  const oldEvents=new Set(before.events.map(event=>event.id));
  const newEvents=after.events.filter(event=>!oldEvents.has(event.id));
  const unique=new Set<string>();
  for(const event of newEvents){
    let candidate=recordedVictoryEntry(event,before,after,newEvents)??
      dungeonSiteEntry(event,before,after,newEvents)??
      eventEntry(event,after);
    if(candidate&&!unique.has(candidate.id)){
      results.push(candidate);
      unique.add(candidate.id);
    }
  }
  for(const levelUp of heroLevelUps(before,after)){
    // Show XP once if a victory already displays the same hero\x27s gain.
    const rewards=(levelUp.rewards??[]).map(r=>results.some(e=>e.rewards?.some(other=>other.heroId===r.heroId&&other.tokens.some(t=>t.kind==="xp")))?
      {...r,tokens:r.tokens.filter(t=>t.kind!=="xp")}:r);
    if(!unique.has(levelUp.id)){
      results.push({...levelUp,rewards});unique.add(levelUp.id);
    }
  }
  const oldFights=new Set(before.liveDungeon.combats.map(f=>f.id));
  for(const fight of after.liveDungeon.combats){
    if(oldFights.has(fight.id))continue;
    const participants=fight.heroIds.map(id=>heroName(after,id));
    const monsters=fight.encounter.options.actors.filter(actor=>
      actor.team==="monsters").length;
    results.push({id:"fight:"+fight.id,category:"combat",priority:2,
      title:"LIVE DUNGEON ENGAGEMENT",
      participants:participantIdentities(after,fight.heroIds),
      detail:participants.join(", ")+" face "+monsters+
        (monsters===1?" Ghoul":" Ghouls")+
        " · Floor "+fight.encounter.floor,
      target:{kind:"combat",fightId:fight.id}});
  }
  const previousPartyBoss=before.liveDungeon.partyBossCombat;
  const currentPartyBoss=after.liveDungeon.partyBossCombat;
  if(currentPartyBoss&&currentPartyBoss.id!==previousPartyBoss?.id){
    const participants=currentPartyBoss.heroIds.map(id=>heroName(after,id));
    results.push({
      id:"boss-party:"+currentPartyBoss.id,
      category:"boss",priority:3,
      title:"FLOOR 10 · THE CAVE TROLL AWAKENS",
      participants:participantIdentities(after,currentPartyBoss.heroIds),
      detail:"TEMPORARY PARTY CHALLENGE · "+
        participants.join(" + ")+" · "+
        participants.length+" real adventurers enter the boss chamber.",
      target:{kind:"combat",fightId:currentPartyBoss.id},
    });
  }
  if(previousPartyBoss&&previousPartyBoss.id!==currentPartyBoss?.id){
    const won=!before.dungeonFloors.some(f=>f.floor===10&&f.cleared)&&
      after.dungeonFloors.some(f=>f.floor===10&&f.cleared);
    const survivorIds=previousPartyBoss.heroIds.filter(id=>
      (after.adventurers.find(hero=>hero.id===id)?.health??0)>0);
    const total=previousPartyBoss.heroIds.length;
    const replayEvent=newEvents.find(event=>!!event.partyBossReplay&&
      event.partyBossReplay.actors.some(actor=>
        previousPartyBoss.heroIds.includes(actor.id)));
    results.push({
      id:"boss-result:"+previousPartyBoss.id,
      category:"boss",priority:3,
      title:won?"THE CAVE TROLL HAS FALLEN":"THE CAVE TROLL ENDURES",
      participants:participantIdentities(after,previousPartyBoss.heroIds),
      detail:previousPartyBoss.heroIds.map(id=>heroName(after,id))
        .join(" + ")+(won?" · A historic party victory!":
        " · "+survivorIds.length+" of "+total+" survived the attempt."),
      target:replayEvent
        ?{kind:"party-boss-recording",eventId:replayEvent.id}
        :{kind:"roster",heroId:survivorIds[0]??previousPartyBoss.heroIds[0]},
    });
  }
  return results.sort((a,b)=>b.priority-a.priority||
    a.id.localeCompare(b.id));
}

export function initialWorldFeedCritical(state:GameState):WorldFeedEntry|null{
  const last=state.events.filter(event=>event.type==="hero-death-signal"&&
    event.day===state.day).at(-1);
  return last?eventEntry(last,state):null;
}
