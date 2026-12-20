import assert from "node:assert/strict";
import test from "node:test";
import {
  COMBAT_STEP_SECONDS, encounterTeamOutcome, recordCombatEncounter,
  stepCombatEncounter, type EncounterPipeline,
} from "../../src/game/combatEncounter.ts";
import {
  createGroupCombat, resolveGroupCombat, stepGroupCombat,
} from "../../src/game/groupCombat.ts";

test("one group-capable encounter driver owns real tick and phase order",()=>{
  const state={time:0,outcome:"fighting",calls:[] as string[],journal:[] as string[]};
  const pipeline:EncounterPipeline<typeof state,string,string>={
    beforeActors:(s,dt,frame)=>{
      assert.equal(s.time,dt,"one authoritative clock advance");
      s.calls.push("before");frame.cues.push("before");
    },
    actors:()=>["hero","troll","companion"],
    updateActor:(s,id,_,frame)=>{
      s.calls.push(id);frame.cues.push(id);
    },
    projectiles:(s,_,frame)=>{
      s.calls.push("projectiles");frame.cues.push("projectiles");
    },
    finish:(s,_,frame)=>{
      s.calls.push("finish");frame.cues.push("finish");
      s.outcome="heroes";
    },
    commit:(s,frame)=>{
      s.calls.push("commit");s.journal.push(...frame.cues);
    },
  };
  const result=stepCombatEncounter(state,COMBAT_STEP_SECONDS,pipeline);
  const order=["before","hero","troll","companion","projectiles","finish","commit"];
  assert.deepEqual(state.calls,order);
  assert.deepEqual(result,order.slice(0,-1));
  assert.deepEqual(state.journal,result);
  assert.equal(state.time,COMBAT_STEP_SECONDS);
  assert.deepEqual(stepCombatEncounter(state,COMBAT_STEP_SECONDS,pipeline),[]);
  assert.equal(state.time,COMBAT_STEP_SECONDS,"finished encounters do not advance time");
  assert.deepEqual(state.calls,order,"a completed encounter cannot execute again");
  assert.throws(()=>stepCombatEncounter(state,NaN,pipeline),RangeError);
  assert.throws(()=>stepCombatEncounter(state,0,pipeline),RangeError);
});

test("winner selection is identical for a boss pair and ordinary actor groups",()=>{
  const h={team:"heroes" as const,hp:15};
  const m={team:"monsters" as const,hp:25};
  assert.equal(encounterTeamOutcome([h,m]),"fighting");
  assert.equal(encounterTeamOutcome([{...h,hp:0},m]),"monsters");
  assert.equal(encounterTeamOutcome([h,{...m,hp:0}]),"heroes");
  assert.equal(encounterTeamOutcome([{...h,hp:0},{...m,hp:0}]),"draw");
  assert.equal(encounterTeamOutcome([h,{...h,hp:0},m]),"fighting");
  assert.throws(()=>encounterTeamOutcome([]),RangeError);
});

test("the single recorder preserves initial capture, exact 60Hz ticks and pending cue order",()=>{
  const state={time:0,outcome:"fighting",value:0};
  const recorded=recordCombatEncounter({
    state,maxSeconds:3,captureEvery:8,
    isFighting:world=>world.outcome==="fighting",
    step:(world,dt)=>{
      world.time+=dt;world.value++;
      if(world.value===17)world.outcome="heroes";
      return [world.value];
    },
    capture:(world,cues)=>({
      ticks:world.value,events:[...cues],
    }),
  });
  assert.equal(recorded.state.value,17);
  assert.deepEqual(recorded.frames.map(frame=>frame.ticks),[0,8,16,17]);
  assert.deepEqual(recorded.frames[0].events,[]);
  assert.deepEqual(recorded.frames[1].events,[1,2,3,4,5,6,7,8]);
  assert.deepEqual(recorded.frames[2].events,[9,10,11,12,13,14,15,16]);
  assert.deepEqual(recorded.frames[3].events,[17]);
  assert.throws(()=>recordCombatEncounter({
    ...{state},maxSeconds:91,captureEvery:8,
    isFighting:()=>true,step:()=>[],capture:()=>0,
  }),RangeError);
});

const duel={
  bounds:{minX:-10,maxX:10,minZ:-10,maxZ:10},
  actors:[
    {id:"hero",team:"heroes" as const,role:"tank" as const,
      style:"melee" as const,x:-3,z:0,hp:90,maxHp:90,
      damage:13,armor:4,speed:3,reach:1.7,healCharges:1},
    {id:"enemy",team:"monsters" as const,role:"monster" as const,
      style:"melee" as const,x:3,z:0,hp:70,maxHp:70,
      damage:8,armor:2,speed:2.8,reach:1.7,meleeAbility:"heavy" as const},
  ],
};

test("real ordinary group combat uses the same 60Hz driver without changing replay v1",()=>{
  const a=resolveGroupCombat(duel,15);
  const b=resolveGroupCombat(duel,15);
  assert.deepEqual(a,b);
  assert.equal(a.replay.version,1);
  assert.equal(a.replay.frames[0].t,0);
  assert(a.replay.frames.length>2);
  assert(a.replay.frames.every(frame=>frame.actors.length===2));
  assert.deepEqual(a.replay.cues,a.state.events);
  const manual=createGroupCombat(duel);
  while(manual.outcome==="fighting"&&manual.time<15-0.0001)
    stepGroupCombat(manual,COMBAT_STEP_SECONDS);
  if(manual.outcome==="fighting")manual.outcome="draw";
  assert.deepEqual(a.state,manual);
});

import {combatHealUsesHerb} from "../../src/game/rewardTokens.ts";
test("combat feedback identifies only actually consumed herbs, not later innate heals",()=>{
  const specs=[{id:"healer",healCharges:1},{id:"other",healCharges:0}] as unknown as import("../../src/game/groupCombat.ts").CombatantSpec[];
  const cues=[
    {t:1,actorId:"healer",kind:"heal" as const,targetId:"other",amount:10},
    {t:2,actorId:"other",kind:"heal" as const,targetId:"other",amount:8},
    {t:3,actorId:"healer",kind:"heal" as const,targetId:"other",amount:15},
  ];
  assert(combatHealUsesHerb(specs,cues,0));
  assert(!combatHealUsesHerb(specs,cues,1));
  assert(!combatHealUsesHerb(specs,cues,2));
});

import {createGameState} from "../../src/game/gameState.ts";
import {generateExpeditionLayout,dungeonNeighbors} from "../../src/game/dungeonLayout.ts";
import {advanceDungeonMonsterWorld} from "../../src/game/dungeonMonsterWorld.ts";
import {emptySpatialDungeonWorld,advanceSpatialDungeonPartyStep,chooseDungeonTravelStep} from "../../src/game/spatialDungeonExploration.ts";
import {selectKnownResourceSite} from "../../src/game/dungeonDecisions.ts";
import {observedGhoulPackSize,ghoulSiteCombatProfile,ghoulPackCount,isEliteGhoulSite} from "../../src/game/ghoulPack.ts";
import {canGroupChallengeVisiblePacks,canSoloChallengeVisiblePack,chooseOrdinarySupport,chooseRememberedThreatReaction} from "../../src/game/dungeonThreatDecisions.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
test("novice group readiness and spectator pack data share the real site generation",()=>{
  const seed=7351,layout=generateExpeditionLayout(seed,1);
  const world=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const monster=world.monsters![0],source={x:monster.homeX,z:monster.homeZ};
  const heroes=createGameState(seed).adventurers.slice(0,2).map((h,i)=>{
    const hero={...h,floor:1 as const,status:"exploring" as const,role:i===0?"tank" as const:"healer" as const,
      level:1,equipment:{weapon:null,armor:null},traits:["generous","quiet","stubborn"] as const};
    return {...hero,health:heroProgression(hero).maxHealth};
  });
  assert(!canSoloChallengeVisiblePack(heroes[0],layout,monster));
  assert(canGroupChallengeVisiblePacks(heroes,layout,[monster]));
  assert.equal(observedGhoulPackSize(layout,source,monster.siteCycle),1);
  const feature=layout.features.find(f=>f.id===monster.id)!;
  const approach=dungeonNeighbors(layout,feature)[0];
  const contact=advanceSpatialDungeonPartyStep(heroes,{...world,
    heroes:heroes.map(h=>({heroId:h.id,...approach,visited:[approach.z*layout.width+approach.x]})),
    monsters:[{...monster,x:feature.x,z:feature.z}]},seed,1,undefined,
    {deferCombat:true,tacticalStep:feature});
  assert(contact.pendingCombat);
  const enemy=contact.pendingCombat.options.actors.find(a=>a.team==="monsters")!;
  assert.equal(enemy.maxHp,ghoulSiteCombatProfile(layout,source,monster.siteCycle).maxHp);
  assert.equal(enemy.damage,ghoulSiteCombatProfile(layout,source,monster.siteCycle).damage);
});

test("visible chest is an actual route goal before walking it; hidden or guarded loot is not free",()=>{
  const base=generateExpeditionLayout(7351,1);
  const width=9,height=7;
  const tiles=Array.from({length:width*height},(_,i)=>i>=width+1&&i<=width+7?"corridor" as const:"wall" as const);
  const chest={id:"visible-chest",x:5,z:1,kind:"treasure" as const,subtype:"chest"};
  const hidden={...chest,id:"hidden",x:5,z:4};
  const layout={...base,width,height,tiles,features:[chest,hidden],rooms:[],entrance:{x:1,z:1}};
  const h=createGameState(7351).adventurers[0];
  const hero={...h,floor:1 as const,status:"exploring" as const,
    equipment:{weapon:null,armor:null},traits:["generous","quiet","stubborn"] as const};
  const progress={heroId:hero.id,x:2,z:1,visited:[width+2]};
  const world={...emptySpatialDungeonWorld(),heroes:[progress],monsters:[]};
  const goal=selectKnownResourceSite(layout,progress,world,"treasure",[hero]);
  assert.equal(goal?.id,chest.id);
  assert.deepEqual(chooseDungeonTravelStep(layout,[progress],new Set(),{routeToResource:goal!}),{x:3,z:1});
  assert.equal(selectKnownResourceSite(layout,progress,{...world,resolvedFeatureIds:[chest.id]},"treasure",[hero]),null);
  const guard={id:"guard",x:6,z:1,homeX:6,homeZ:1,siteCycle:0,mode:"IDLE" as const,lastMoveTick:0,nextDecisionTick:0};
  assert.equal(selectKnownResourceSite(layout,progress,{...world,monsters:[guard]},"treasure",[hero]),null);
});
test("support meets safely rather than swapping tiles; visible empty memory clears",()=>{
  const base=generateExpeditionLayout(7351,1);
  const width=9,height=7;
  const tiles=Array.from({length:width*height},(_,i)=>i>=width+1&&i<=width+7?"corridor" as const:"wall" as const);
  const layout={...base,width,height,tiles,features:[],rooms:[],entrance:{x:1,z:1}};
  const heroes=createGameState(7351).adventurers.slice(0,2).map(h=>({...h,floor:1 as const,status:"exploring" as const,
    health:heroProgression(h).maxHealth,equipment:{weapon:null,armor:null},
    traits:["generous","quiet","stubborn"] as const}));
  const monster={id:"ghoul",x:1,z:1,homeX:1,homeZ:1,siteCycle:0,mode:"CHASING" as const,lastMoveTick:0,nextDecisionTick:0,targetHeroId:heroes[0].id};
  const positions=heroes.map((h,i)=>({heroId:h.id,x:3+i*2,z:1,visited:[width+3+i*2]}));
  const world={...emptySpatialDungeonWorld(),heroes:positions,monsters:[monster]};
  assert.deepEqual(chooseOrdinarySupport(layout,world,heroes[0],heroes,monster,[monster]),{peerId:heroes[1].id,step:{x:4,z:1}});
  assert.deepEqual(chooseOrdinarySupport(layout,world,heroes[1],heroes,monster,[monster]),{peerId:heroes[0].id,step:null});
  const memory={monsterId:monster.id,x:1,z:1,seenTick:50};
  assert.equal(chooseRememberedThreatReaction(layout,{...world,monsters:[]},[heroes[0]],memory,undefined),null);
});

test("authored pack estimates match real encounter seeds on every ordinary floor",()=>{
  for(const seed of [42,7351,0xffffffff])for(let floor=1;floor<=9;floor++){
    const layout=generateExpeditionLayout(seed,floor);
    for(const site of layout.features.filter(f=>f.kind==="monster"))for(const cycle of [0,1,4,8]){
      const authored=isEliteGhoulSite(layout,site,cycle)?1:ghoulPackCount(layout.seed,floor,site.x,site.z,cycle,1,2);
      assert.equal(observedGhoulPackSize(layout,site,cycle),authored);
    }
  }
});

import {predictDungeonHeroSteps} from "../../src/game/dungeonIntentPreview.ts";
test("LIVE forecast follows the projected resource target instead of reselecting a guarded chest",()=>{
  const base=generateExpeditionLayout(7351,1),width=11,height=5;
  const tiles=Array.from({length:width*height},(_,i)=>i>=width+1&&i<=width+9?"corridor" as const:"wall" as const);
  const guarded={id:"guarded",x:4,z:1,kind:"treasure" as const,subtype:"chest"};
  const safe={...guarded,id:"safe",x:9,z:1};
  const layout={...base,width,height,tiles,features:[guarded,safe],rooms:[],entrance:{x:1,z:1}};
  const hero={id:"scout",x:6,z:1,visited:[width+6],activity:"exploring" as const,
    inCombat:false,plannedAction:"stay" as const,goal:"loot-chest" as const};
  assert.deepEqual(predictDungeonHeroSteps(layout,{...hero,resourceTarget:safe})[0],{x:7,z:1});
  assert.deepEqual(predictDungeonHeroSteps(layout,{...hero,resourceTarget:null})[0],
    chooseDungeonTravelStep(layout,[{heroId:hero.id,x:hero.x,z:hero.z,visited:hero.visited}],new Set()));
});
test("real LIVE contact preserves the production layout seed on deeper floors",()=>{
  for(const floor of [2,7,9] as const){
    const seed=7351,layout=generateExpeditionLayout(seed,floor);
    const feature=layout.features.find(f=>f.kind==="monster")!;
    const approach=dungeonNeighbors(layout,feature)[0];
    const h=createGameState(seed).adventurers[0];
    const hero={...h,floor,status:"exploring" as const,health:heroProgression(h).maxHealth};
    const world={...emptySpatialDungeonWorld(),heroes:[{heroId:hero.id,...approach,
      visited:[approach.z*layout.width+approach.x]}]};
    const contact=advanceSpatialDungeonPartyStep([hero],world,seed,1,undefined,{deferCombat:true,tacticalStep:feature});
    assert(contact.pendingCombat);
    const enemies=contact.pendingCombat.options.actors.filter(a=>a.team==="monsters");
    const profile=ghoulSiteCombatProfile(layout,feature,contact.pendingCombat.siteCycle);
    assert(enemies.length>0&&enemies.length<=observedGhoulPackSize(layout,feature,contact.pendingCombat.siteCycle));
    for(const enemy of enemies){
      assert.equal(enemy.maxHp,profile.maxHp);assert.equal(enemy.damage,profile.damage);assert.equal(enemy.armor,profile.armor);
    }
  }
});

test("gallery darkness delays offensive cast recovery by six ticks without delaying release",()=>{
  const run=(dark:boolean)=>{
    const state=createGroupCombat(duel);
    const hero=state.actors.find(a=>a.team==="heroes")!;
    hero.phase="cast";hero.phaseAge=0;hero.targetId="enemy";
    let release=0,ticks=0;
    while(hero.phase==="cast"&&ticks<60){
      ticks++;
      stepGroupCombat(state,COMBAT_STEP_SECONDS,undefined,dark);
      if(!release&&state.projectiles.length)release=ticks;
    }
    return {release,ticks};
  };
  const normal=run(false),dark=run(true);
  assert(normal.release>0);
  assert.equal(dark.release,normal.release);
  assert.equal(dark.ticks-normal.ticks,6);
});
