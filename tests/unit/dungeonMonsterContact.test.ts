import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {FloorVoices} from "../../src/game/dungeonVoices.ts";
import {selectLiveFloorSpectatorFrame} from "../../src/game/liveFloorSpectator.ts";
import {activateLiveDungeon} from "../../src/game/liveDungeonRuntime.ts";
import {generateExpeditionLayout,dungeonNeighbors,dungeonShortestPath,isPilotSanctuary}
  from "../../src/game/dungeonLayout.ts";
import {emptySpatialDungeonWorld,spatialRetreatDestination}
  from "../../src/game/spatialDungeonExploration.ts";
import {advanceDungeonMonsterWorld}
  from "../../src/game/dungeonMonsterWorld.ts";
import {chooseDungeonThreatReaction}
  from "../../src/game/dungeonThreatDecisions.ts";
import {willingToTravelTogether} from "../../src/game/dungeonParties.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";

const seed=7351,layout=generateExpeditionLayout(seed,1);

function chasedHero():{
  store:GameStore;heroId:string;featureId:string;x:number;z:number;
}{
  const initial=createGameState(seed);
  const hero=initial.adventurers.find(h=>
    h.status==="exploring"&&h.floor===1);
  assert(hero);
  const generated=advanceDungeonMonsterWorld(
    emptySpatialDungeonWorld(),layout,1,0);
  const packs=generated.monsters??[];
  const pack=packs.find(m=>dungeonNeighbors(layout,m).some(p=>
    !packs.some(other=>other.id!==m.id&&other.x===p.x&&other.z===p.z)&&
    (p.x!==layout.entrance.x||p.z!==layout.entrance.z)));
  assert(pack);
  const target=dungeonNeighbors(layout,pack).find(p=>
    !packs.some(other=>other.id!==pack.id&&other.x===p.x&&other.z===p.z)&&
    (p.x!==layout.entrance.x||p.z!==layout.entrance.z));
  assert(target);
  const visited=[layout.entrance.z*layout.width+layout.entrance.x,
    target.z*layout.width+target.x];
  const world={...generated,heroes:[{
    heroId:hero.id,...target,visited,
  }],monsters:packs.map(monster=>monster.id===pack.id
    ?{...monster,mode:"CHASING" as const,target,
      targetHeroId:hero.id,lastKnown:target,lastSeenTick:0,lostSightChecks:0}
    :monster)};
  const seeded={...initial,dungeonWorlds:[{floor:1 as const,world}]};
  return {store:new GameStore(activateLiveDungeon(seeded)),heroId:hero.id,
    featureId:pack.id,x:target.x,z:target.z};
}

/** Block both real edges of a narrow corridor with real seeded packs.
 * A finished diagnostic counter does not stop a living explorer. No
 * movement/AI pause or synthetic encounter is used to arrange contact. */
function blockedContactFixture(size:1|2){
  const initial=createGameState(seed);
  const party=initial.adventurers.filter(h=>h.status==="exploring"&&h.floor===1&&
    willingToTravelTogether(h)).slice(0,size).map(h=>{
      const weak={...h,traits:["generous","quiet","stubborn"] as const,
        equipment:{weapon:null,armor:null},gold:0};
      return {...weak,health:heroProgression(weak).maxHealth};
    });
  assert.equal(party.length,size);
  // All other sites are resolved below. Neither their original feature
  // coordinates nor distance determine pursuit, but the authored entry
  // sanctuary explicitly excludes Ghouls. Both packs must be able to move.
  const at=layout.tiles.flatMap((tile,i)=>tile!=="wall"?
    [{x:i%layout.width,z:Math.floor(i/layout.width)}]:[]).find(p=>
      (p.x!==layout.entrance.x||p.z!==layout.entrance.z)&&
      !isPilotSanctuary(layout,p)&&dungeonNeighbors(layout,p).length===2&&
      dungeonNeighbors(layout,p).every(n=>!isPilotSanctuary(layout,n)));
  assert(at,"Expected a real non-entrance tile with exactly two open edges");
  const exits=dungeonNeighbors(layout,at);
  const generated=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const blockers=generated.monsters!.slice(0,exits.length).map((pack,i)=>({
    ...pack,...exits[i],mode:"CHASING" as const,target:at,
    targetHeroId:party[0].id,lastKnown:at,lastSeenTick:0,lostSightChecks:0,
  }));
  assert.equal(blockers.length,2);
  const visited=dungeonShortestPath(layout,layout.entrance,at).map(p=>p.z*layout.width+p.x);
  const world={...generated,monsters:blockers,
    resolvedFeatureIds:layout.features.filter(f=>!blockers.some(m=>m.id===f.id)).map(f=>f.id),
    heroes:party.map(h=>({heroId:h.id,...at,visited:[...visited]}))};
  const reaction=chooseDungeonThreatReaction(layout,world,party,party);
  assert(reaction&&!reaction.step,"Fixture must really leave no safe walking edge");
  const ready=activateLiveDungeon({...initial,
    adventurers:initial.adventurers.map(h=>party.find(p=>p.id===h.id)??
      {...h,status:"at-shop" as const,floor:"shop" as const,shopStayDays:0}),
    dungeonWorlds:[{floor:1 as const,world}],
    dungeonParties:size===2?[{memberIds:party.map(h=>h.id),floor:1 as const,formedDay:1}]:[],
  });
  return {store:new GameStore(ready),party,heroId:party[0].id,
    featureId:blockers[0].id,...at};
}

test("a real blocked escape is a private thought and ends at physical contact",()=>{
  const {store,heroId}=blockedContactFixture(2);
  const voices=new FloorVoices();
  store.advanceWorldTime(50);
  const blocked=selectLiveFloorSpectatorFrame(store.state,1)!;
  assert.equal(voices.sample(blocked,null,()=>true),null);
  const line=voices.sample(blocked,heroId,()=>true);
  assert.equal(line?.kind,"corner");
  assert(line?.thought);
  store.advanceWorldTime(50);
  const fight=selectLiveFloorSpectatorFrame(store.state,1)!;
  assert(fight.heroes.some(h=>h.id===heroId&&h.inCombat));
  assert.equal(voices.sample(fight,heroId,()=>true),null);
});

test("pursuing Ghoul crosses onto a stationary hero and starts exactly one true GroupCombat",()=>{
  const {store,heroId,featureId,x,z}=blockedContactFixture(1);
  store.advanceWorldTime(50);
  assert.equal(store.state.liveDungeon.combats.filter(f=>
    f.encounter.featureId===featureId).length,0);
  store.advanceWorldTime(50);
  const fights=store.state.liveDungeon.combats.filter(f=>
    f.encounter.featureId===featureId);
  assert.equal(fights.length,1);
  const fight=fights[0];
  assert.deepEqual(fight.heroIds,[heroId]);
  assert.deepEqual([fight.encounter.x,fight.encounter.z],[x,z]);
  assert.equal(fight.startedTick,100);
  assert.equal(fight.frames.length,1);
  assert.equal(fight.state.time,0);
  assert.equal(fight.arrivals[0].steps.at(-1)?.action,"combat");
  const world=store.state.dungeonWorlds.find(w=>w.floor===1)!.world;
  assert.equal(world.monsters?.find(m=>m.id===featureId)?.mode,"ENGAGED");
  assert.deepEqual(parseSave(JSON.stringify(createSave(store.state))),
    store.state);
});

test("stationary contact resumes deterministically and never creates duplicate fight/site rewards",()=>{
  const {store,featureId}=blockedContactFixture(1);
  store.advanceWorldTime(100);
  const checkpoint=parseSave(JSON.stringify(createSave(store.state)));
  const resumed=new GameStore(checkpoint);
  store.advanceWorldTime(610);
  resumed.advanceWorldTime(610);
  assert.deepEqual(store.state,resumed.state);
  const captures=store.state.events.filter(event=>
    event.dungeonReplay?.encounters.some(e=>e.featureId===featureId));
  assert(captures.length<=1,
    "each world Ghoul pack may settle at most one physical combat encounter");
  assert.equal(new Set(store.state.liveDungeon.combats.map(f=>
    f.encounter.floor+":"+f.encounter.featureId)).size,
    store.state.liveDungeon.combats.length);
  assert.deepEqual(parseSave(JSON.stringify(createSave(store.state))),
    store.state);
});

test("LIVE shop-bound hero reacts to a true visible pursuer without losing its committed return",()=>{
  const {store:seeded,heroId}=chasedHero();
  const state=seeded.state;
  const current=state.adventurers.find(h=>h.id===heroId)!;
  const hero={...current,health:Math.max(1,Math.floor(current.stats.maxHealth*.4))};
  const ready={...state,adventurers:state.adventurers.map(h=>
    h.id===heroId?hero:h),
    liveDungeon:{...state.liveDungeon,heroes:[],
      returns:[{heroId,fromFloor:1 as const,startedTick:0,
        phase:"backtrack" as const}]}};
  const before=ready.dungeonWorlds.find(w=>w.floor===1)!.world;
  const expected=chooseDungeonThreatReaction(layout,before,[hero],
    ready.adventurers);
  assert(expected&&expected.action==="ESCAPING");
  const old=before.heroes.find(h=>h.heroId===heroId)!;
  const store=new GameStore(ready);
  store.advanceWorldTime(50);
  const after=store.state;
  const journey=after.liveDungeon.returns.find(r=>r.heroId===heroId);
  assert(journey,"a tactical dodge must not cancel the actual shop-bound journey");
  const progress=after.dungeonWorlds.find(w=>w.floor===1)!.world.heroes
    .find(h=>h.heroId===heroId);
  assert(progress);
  assert.deepEqual({x:progress.x,z:progress.z},expected.step);
  assert(dungeonNeighbors(layout,old).some(p=>
    p.x===progress.x&&p.z===progress.z),"the evasive step is one real tile");
  assert.deepEqual(parseSave(JSON.stringify(createSave(after))),after);
});

test("co-located voluntary Temporary Party shares ONE physical Ghoul contact fight",()=>{
  const {store,party,featureId,x,z}=blockedContactFixture(2);
  store.advanceWorldTime(50);
  assert(store.state.dungeonParties.some(p=>
    p.memberIds.length===2&&party.every(h=>p.memberIds.includes(h.id))),
    "a stationary eligible Temporary Party remains saved until collision");
  store.advanceWorldTime(50);
  const fights=store.state.liveDungeon.combats.filter(c=>
    c.encounter.featureId===featureId);
  assert.equal(fights.length,1,
    "one Ghoul pack must never spawn separate battles per co-located hero");
  assert.deepEqual(fights[0].heroIds,party.map(h=>h.id));
  assert.equal(fights[0].encounter.x,x);
  assert.equal(fights[0].encounter.z,z);
  assert.equal(fights[0].arrivals.length,2);
  assert.equal(fights[0].frames.length,1);
  assert.equal(store.state.dungeonWorlds.find(w=>w.floor===1)!.world.monsters
    ?.find(m=>m.id===featureId)?.mode,"ENGAGED");
  const save=parseSave(JSON.stringify(createSave(store.state)));
  const resumed=new GameStore(save);
  store.advanceWorldTime(600);
  resumed.advanceWorldTime(600);
  assert.deepEqual(resumed.state,store.state,
    "the single shared combat result must resume deterministically");
});

test("a real evasive movement saves its observed threat and resumes deterministically",()=>{
  const {store:seeded,heroId,featureId}=chasedHero();
  const state=seeded.state;
  const current=state.adventurers.find(h=>h.id===heroId)!;
  const weak={...current,equipment:{weapon:null,armor:null}};
  const active={...state,adventurers:state.adventurers.map(h=>h.id===heroId?weak:h),
    liveDungeon:{...state.liveDungeon,heroes:[]}};
  const store=new GameStore(active);
  store.advanceWorldTime(50);
  const memory=store.state.liveDungeon.plans.find(p=>p.heroId===heroId)?.threatMemory;
  assert(memory,"A real evasion must record the last seen threat");
  assert.equal(memory.monsterId,featureId);
  assert.equal(memory.seenTick,50);
  const saved=createSave(store.state);
  const invalid=structuredClone(saved);
  const forged=invalid.payload.liveDungeon.plans.find(p=>p.heroId===heroId)!.threatMemory!;
  (forged as {seenTick:number}).seenTick=store.state.worldClock.tick+1;
  assert.throws(()=>parseSave(JSON.stringify(invalid)),/threatMemory/);
  const resumed=new GameStore(parseSave(JSON.stringify(saved)));
  store.advanceWorldTime(100);
  resumed.advanceWorldTime(100);
  assert.deepEqual(resumed.state,store.state);
});


test("arena retreat handoff uses only a genuine open cardinal dungeon edge",()=>{
  const map=generateExpeditionLayout(42,3);
  // The Lantern Galleries redesign replaced the legacy floor coordinates.
  const contact=map.tiles.flatMap((tile,i)=>tile!=="wall"?
    [{x:i%map.width,z:Math.floor(i/map.width)}]:[]).find(p=>
      dungeonNeighbors(map,p).length===2&&dungeonNeighbors(map,p).some(n=>
        !map.features.some(f=>f.x===n.x&&f.z===n.z&&f.kind!=="monster")));
  assert(contact,"The current authored layout must contain a two-edge contact");
  const world=emptySpatialDungeonWorld();
  const neighbors=dungeonNeighbors(map,contact);
  for(const p of neighbors){
    const exit={x:(p.x-contact.x)*6.75,z:(p.z-contact.z)*6.75};
    const open=spatialRetreatDestination(map,world,contact,exit);
    // A real unresolved noncombat site is also ineligible for a handoff.
    if(map.features.some(f=>f.x===p.x&&f.z===p.z&&f.kind!=="monster"))assert.equal(open,null);
    else assert.deepEqual(open,p);
    const occupied={...world,monsters:[{id:"monster-0",siteCycle:0,...p,
      homeX:p.x,homeZ:p.z,mode:"CHASING" as const,lastMoveTick:0,nextDecisionTick:0}]};
    assert.equal(spatialRetreatDestination(map,occupied,contact,exit),null);
  }
  assert.equal(spatialRetreatDestination(map,world,contact,{x:6.75,z:6.75}),null);
  const blocked=[{x:6.75,z:0},{x:-6.75,z:0},{x:0,z:6.75},{x:0,z:-6.75}].find(e=>
    !neighbors.some(n=>n.x===contact.x+Math.sign(e.x)&&n.z===contact.z+Math.sign(e.z)))!;
  assert(blocked);
  assert.equal(spatialRetreatDestination(map,world,contact,blocked),null);
});


test("a real LIVE retreat releases the pack and informs the next physical escape step",()=>{
  const initial=createGameState(seed);
  const original=initial.adventurers.find(h=>h.status==="exploring"&&h.role!=="healer");
  assert(original);
  const hero={...original,health:Math.floor(heroProgression(original).maxHealth*.25),
    floor:1 as const,equipment:{weapon:null,armor:null},gold:0,
    inventory:{...original.inventory,healing:0}};
  const site=layout.features.find(f=>f.kind==="monster"&&
    dungeonNeighbors(layout,f).length>=2&&
    dungeonNeighbors(layout,f).every(p=>dungeonNeighbors(layout,p).length>=2));
  assert(site,"Expected a real pack with onward escape routes");
  const path=dungeonShortestPath(layout,layout.entrance,site);
  assert(path.length>1);
  // A fully observed fixture with actual physical pack contact. The
  // existing monster-contact scheduler starts the fight, not a mock.
  const visited=layout.tiles.flatMap((tile,i)=>tile!=="wall"&&
    i!==site.z*layout.width+site.x?[i]:[]);
  const ready={...initial,
    adventurers:initial.adventurers.map(h=>h.id===hero.id?hero:
      {...h,status:"at-shop" as const,floor:"shop" as const,shopStayDays:0}),
    dungeonWorlds:[{floor:1 as const,world:{
      ...advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0),
      monsters:advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0).monsters!.filter(m=>m.id===site.id),
      resolvedFeatureIds:layout.features.filter(f=>f.id!==site.id).map(f=>f.id),
      heroes:[{heroId:hero.id,x:site.x,z:site.z,visited:[...visited,site.z*layout.width+site.x]}],
    }}]};
  const store=new GameStore(ready);
  store.enableLiveDungeon();
  store.advanceWorldTime(50);
  const fight=store.state.liveDungeon.combats.find(c=>c.heroIds.includes(hero.id));
  assert(fight,"A real adjacent Ghoul should enter the combat motor");
  for(let i=0;i<200&&store.state.liveDungeon.combats.some(c=>c.id===fight.id);i++)
    store.advanceWorldTime(10);
  const event=store.state.events.find(e=>e.adventurerId===hero.id&&
    e.dungeonReplay?.encounters.some(c=>c.featureId===site.id&&c.combat.outcome==="retreat"));
  assert(event?.dungeonReplay&&event.worldTick!==undefined,"Expected natural low-health retreat");
  const tail=event.dungeonReplay.steps.at(-1)!;
  assert.equal(tail.action,"walk");
  assert.equal(Math.abs(tail.x-site.x)+Math.abs(tail.z-site.z),1);
  const world=store.state.dungeonWorlds.find(w=>w.floor===1)!.world;
  const pack=world.monsters!.find(m=>m.id===site.id)!;
  assert.notEqual(pack.mode,"ENGAGED","The settled pack must be perceivable before the next map step");
  assert.equal(pack.lastMoveTick,event.worldTick,"Arena time must not bank an instant pursuit step");
  const plan=store.state.liveDungeon.plans.find(p=>p.heroId===hero.id);
  assert.equal(plan?.threatMemory?.monsterId,site.id);
  assert(plan?.threatMemory?.evasion,"The actual escape edge starts an evasion episode");
  assert(store.state.liveDungeon.returns.some(j=>j.heroId===hero.id),
    "Combat retreat keeps its physical homeward intention");
  const saved=parseSave(JSON.stringify(createSave(store.state)));
  const resumed=new GameStore(saved);
  // One normal movement opportunity, not a bespoke post-combat scheduler.
  store.advanceWorldTime(50);
  resumed.advanceWorldTime(50);
  assert.deepEqual(store.state,resumed.state);
  assert(!store.state.liveDungeon.combats.some(c=>c.heroIds.includes(hero.id)&&
    c.encounter.featureId===site.id),"A hero with a real open route should not instantly re-enter the same fight");
});
