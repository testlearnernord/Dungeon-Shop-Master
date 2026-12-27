import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {generateExpeditionLayout,dungeonNeighbors,dungeonShortestPath,tileAt,isPilotSanctuary}
  from "../../src/game/dungeonLayout.ts";
import {resolveDungeonSite} from "../../src/game/dungeonRegeneration.ts";
import {emptySpatialDungeonWorld,prepareSpatialDungeonCombat,settleSpatialDungeonCombat,type SpatialDungeonReplay}
  from "../../src/game/spatialDungeonExploration.ts";
import {advanceDungeonMonsterWorld,MONSTER_STEP_TICKS,
  type DungeonMonsterState} from "../../src/game/dungeonMonsterWorld.ts";

import {createGroupCombat,captureGroupCombatFrame,groupCombatReplayFromFrames} from "../../src/game/groupCombat.ts";
import {ghoulPackActorId,observedGhoulPackSize,ghoulSiteCombatProfile} from "../../src/game/ghoulPack.ts";

const seed=7351;
const floor=1;
const layout=generateExpeditionLayout(seed,floor);

test("world-clock packs roam rarely, only over real edges and at half hero speed",()=>{
  let world=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const start=world.monsters??[];
  assert(start.length>0);
  assert.equal(start.length,layout.features.filter(f=>f.kind==="monster").length);
  let moves=0,stationary=0;
  for(let tick=MONSTER_STEP_TICKS/2;tick<=24000;tick+=MONSTER_STEP_TICKS/2){
    const next=advanceDungeonMonsterWorld(world,layout,1,tick);
    for(const previous of world.monsters??[]){
      const current=next.monsters?.find(m=>m.id===previous.id);
      assert(current);
      const distance=Math.abs(previous.x-current.x)+Math.abs(previous.z-current.z);
      assert(distance<=1,"no monster may teleport across two cells");
      if(distance){
        moves++;
        assert(tick-previous.lastMoveTick>=MONSTER_STEP_TICKS);
        assert.equal(current.lastMoveTick,tick);
        assert(dungeonNeighbors(layout,previous).some(p=>
          p.x===current.x&&p.z===current.z));
        assert.notEqual(tileAt(layout,current.x,current.z),"wall");
      }else stationary++;
    }
    world=next;
  }
  assert(moves>0,"a long unattended dungeon eventually produces real roaming");
  assert(stationary>moves*2,"Ghoul packs remain idle most of the time");
});

test("one saved pack cannot move before its movement interval or through an occupied next tile",()=>{
  const initial=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const monster=initial.monsters![0];
  const target=dungeonNeighbors(layout,monster)[0];
  assert(target);
  const manual:DungeonMonsterState={...monster,mode:"ROAMING",target,
    nextDecisionTick:0,lastMoveTick:0};
  const world={...initial,monsters:[manual,...initial.monsters!.slice(1)]};
  const tooSoon=advanceDungeonMonsterWorld(world,layout,1,MONSTER_STEP_TICKS/2);
  assert.deepEqual(tooSoon.monsters![0],manual);
  const blocked=advanceDungeonMonsterWorld(world,layout,1,MONSTER_STEP_TICKS,[target]);
  assert.deepEqual(blocked.monsters![0],manual);
  const walking=advanceDungeonMonsterWorld(world,layout,1,MONSTER_STEP_TICKS);
  assert.deepEqual([walking.monsters![0].x,walking.monsters![0].z],
    [target.x,target.z]);
  assert.equal(walking.monsters![0].lastMoveTick,MONSTER_STEP_TICKS);
});

test("monster identity follows site generation; death removes the pack and regeneration resets it",()=>{
  const original=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const monster=original.monsters![0];
  const world={...original,
    resolvedFeatureIds:[monster.id],
    siteCycles:resolveDungeonSite([],monster.id,1)};
  const dead=advanceDungeonMonsterWorld(world,layout,1,400);
  assert(!dead.monsters?.some(m=>m.id===monster.id));
  const revived=advanceDungeonMonsterWorld(dead,layout,10,5000);
  const current=revived.monsters?.find(m=>m.id===monster.id);
  assert(current);
  assert.equal(current.siteCycle,1);
  assert.deepEqual([current.x,current.z],[monster.homeX,monster.homeZ]);
  assert.equal(current.mode,"IDLE");
});

test("a regenerated pack never spawns on another pack already roaming across its home",()=>{
  const features=layout.features.filter(site=>site.kind==="monster");
  assert(features.length>=2);
  const first=features[0],second=features[1];
  const source=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const occupant=source.monsters!.find(m=>m.id===first.id)!;
  const existing={...occupant,x:second.x,z:second.z,
    lastMoveTick:0,nextDecisionTick:100000};
  const world={...emptySpatialDungeonWorld(),
    monsters:[existing],resolvedFeatureIds:[second.id],
    siteCycles:resolveDungeonSite([],second.id,1)};
  const refreshed=advanceDungeonMonsterWorld(world,layout,10,2000);
  const revived=refreshed.monsters!.find(m=>m.id===second.id);
  assert(revived);
  assert.equal(revived.siteCycle,1);
  assert.equal(revived.homeX,second.x);
  assert.equal(revived.homeZ,second.z);
  assert.notDeepEqual([revived.x,revived.z],[existing.x,existing.z]);
  assert.equal(new Set(refreshed.monsters!.map(m=>m.x+":"+m.z)).size,
    refreshed.monsters!.length);
  assert.deepEqual(advanceDungeonMonsterWorld(world,layout,10,2000),refreshed);
});

test("full LIVE world saves every offscreen floor and resumes monster clocks deterministically",()=>{
  const first=new GameStore(createGameState(seed));
  first.enableLiveDungeon();
  first.advanceWorldTime(600);
  assert.equal(first.state.dungeonWorlds.length,9);
  assert(first.state.dungeonWorlds.every(f=>Array.isArray(f.world.monsters)));
  const snapshot=parseSave(JSON.stringify(createSave(first.state)));
  assert.deepEqual(snapshot,first.state);
  const second=new GameStore(snapshot);
  first.advanceWorldTime(800);
  second.advanceWorldTime(800);
  assert.deepEqual(second.state,first.state);
  const tampered=structuredClone(createSave(first.state)) as any;
  // An engaged pack is checked against its reserved combat before the
  // generic monster-coordinate validator. Pick a non-engaged pack so this
  // corruption exercises the intended validator independently of geometry.
  const pack=tampered.payload.dungeonWorlds[0].world.monsters.find(
    (m:DungeonMonsterState)=>m.mode!=="ENGAGED");
  assert(pack,"Expected at least one unengaged pack on Floor 1");
  pack.x=-1;
  assert.throws(()=>parseSave(JSON.stringify(tampered)),/monsters/);
});

test("two simultaneously chasing packs cannot share the same hero contact tile",()=>{
  const initial=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const packs=initial.monsters!;
  assert(packs.length>=2);
  const others=packs.slice(2);
  const used=new Set(others.map(p=>p.x+":"+p.z));
  let center:{x:number;z:number}|null=null;
  let candidates:readonly {x:number;z:number}[]=[];
  for(let z=0;z<layout.height&&!center;z++)for(let x=0;x<layout.width;x++){
    const p={x,z};
    // The first open junction may be inside the protected entrance.
    if(tileAt(layout,x,z)==="wall"||isPilotSanctuary(layout,p)||used.has(x+":"+z))continue;
    const adjacent=dungeonNeighbors(layout,p).filter(n=>
      !isPilotSanctuary(layout,n)&&!used.has(n.x+":"+n.z));
    if(adjacent.length<2)continue;
    center=p;candidates=adjacent;break;
  }
  assert(center&&candidates.length>=2);
  const targetHeroId=createGameState(seed).adventurers[0].id;
  const relocated=packs.map((pack,index):DungeonMonsterState=>{
    if(index>1)return pack;
    const at=candidates[index];
    return {...pack,...at,mode:"CHASING",target:center!,
      lastKnown:center!,targetHeroId,lastSeenTick:0,
      lostSightChecks:0,lastMoveTick:0};
  });
  const world={...initial,monsters:relocated};
  const out=advanceDungeonMonsterWorld(world,layout,1,400,
    [{...center,heroId:targetHeroId}]);
  const arrived=out.monsters!.filter(pack=>
    pack.x===center.x&&pack.z===center.z);
  assert.equal(arrived.length,1,
    "exactly one pack may reserve an occupied hero cell this tick");
  assert([packs[0].id,packs[1].id].includes(arrived[0].id));
  assert.equal(new Set(out.monsters!.map(pack=>pack.x+":"+pack.z)).size,
    out.monsters!.length);
  assert.deepEqual(advanceDungeonMonsterWorld(world,layout,1,400,
    [{...center,heroId:targetHeroId}]),out,
    "simultaneous movement order must remain deterministic");
});

test("two packs crossing each other's occupied edge cannot pass through one another",()=>{
  const initial=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const packs=initial.monsters!;
  assert(packs.length>=2);
  const used=new Set(packs.slice(2).map(pack=>pack.x+":"+pack.z));
  let from:{x:number;z:number}|null=null;
  let to:{x:number;z:number}|null=null;
  for(let z=0;z<layout.height&&!from;z++)for(let x=0;x<layout.width;x++){
    // The first open junction may be inside the protected entrance.
    if(tileAt(layout,x,z)==="wall"||isPilotSanctuary(layout,{x,z})||used.has(x+":"+z))continue;
    const neighbor=dungeonNeighbors(layout,{x,z})
      .find(p=>!isPilotSanctuary(layout,p)&&!used.has(p.x+":"+p.z));
    if(neighbor){from={x,z};to=neighbor;break;}
  }
  assert(from&&to);
  const world={...initial,monsters:packs.map((pack,index):DungeonMonsterState=>{
    if(index===0)return {...pack,...from!,mode:"ROAMING",target:to!,
      lastMoveTick:0};
    if(index===1)return {...pack,...to!,mode:"ROAMING",target:from!,
      lastMoveTick:0};
    return pack;
  })};
  const next=advanceDungeonMonsterWorld(world,layout,1,400);
  for(let i=0;i<2;i++){
    assert.deepEqual([next.monsters![i].x,next.monsters![i].z],
      [world.monsters[i].x,world.monsters[i].z],
      "a simultaneous swap must not pass two solid Ghoul packs through each other");
  }
  assert.equal(new Set(next.monsters!.map(pack=>pack.x+":"+pack.z)).size,
    next.monsters!.length);
});


test("partially defeated pack retains wounds and stable survivor IDs; rewards settle only once",()=>{
  const floor=8 as const,map=generateExpeditionLayout(seed,floor);
  const initial=createGameState(seed);
  const hero={...initial.adventurers[0],floor,status:"exploring" as const};
  const source=map.features.find(f=>f.kind==="monster"&&observedGhoulPackSize(map,f,0)>=2&&
    dungeonNeighbors(map,f).length>0)!;
  assert(source);
  const path=dungeonShortestPath(map,map.entrance,source);
  assert(path.length>1);
  const approach=path.at(-2)!;
  const generated=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),map,1,0);
  const pack=generated.monsters!.find(m=>m.id===source.id)!;
  const maxHp=ghoulSiteCombatProfile(map,source,0).maxHp;
  const world={...generated,heroes:[{heroId:hero.id,x:pack.x,z:pack.z,
    visited:path.map(p=>p.z*map.width+p.x)}]};
  const first=prepareSpatialDungeonCombat([hero],{...source,x:pack.x,z:pack.z},map.seed,map,approach,0,true,"current",[maxHp,maxHp]);
  const encounter={featureId:source.id,floor,x:pack.x,z:pack.z,siteCycle:0,...first};
  const state=createGroupCombat(first.options);
  const start=captureGroupCombatFrame(state);
  // Controlled settlement fixture, not a claim about natural fight frequency.
  state.actors.find(a=>a.id===source.id)!.hp=0;
  state.actors.find(a=>a.id===ghoulPackActorId(source.id,1))!.hp=maxHp/2;
  state.outcome="retreat";state.time=1;
  const arrival:SpatialDungeonReplay={version:1,day:1,heroId:hero.id,floor,
    appearance:{role:hero.role,equipment:hero.equipment},
    steps:[{x:pack.x,z:pack.z,t:0,action:"enter",hp:hero.health},
      {x:pack.x,z:pack.z,t:.1,action:"combat",hp:hero.health,featureId:source.id}],
    encounters:[],outcome:"exploring"};
  const committed={...world,monsters:world.monsters!.map(m=>m.id===pack.id?{...m,packHp:[maxHp,maxHp]}:m)};
  const partial=settleSpatialDungeonCombat([hero],committed,1,encounter,state,
    groupCombatReplayFromFrames(first.options,state,[start,captureGroupCombatFrame(state)]),[arrival],seed);
  const wounded=partial.world.monsters!.find(m=>m.id===pack.id)!;
  assert.deepEqual(wounded.packHp,[0,maxHp/2]);
  assert.equal(partial.ticks[0].gainedGold,0);
  assert.equal(partial.ticks[0].adventurer.xp,hero.xp);
  assert(!partial.world.resolvedFeatureIds.includes(pack.id));
  const saved={...initial,adventurers:initial.adventurers.map(h=>h.id===hero.id?hero:h),
    dungeonWorlds:[{floor,world:partial.world}]};
  assert.deepEqual(parseSave(JSON.stringify(createSave(saved))),saved);
  const forged=structuredClone(createSave(saved));
  const target=forged.payload.dungeonWorlds![0].world.monsters!.find(m=>m.id===pack.id)!;
  (target as {packHp?:readonly number[]}).packHp=[0,0];
  assert.throws(()=>parseSave(JSON.stringify(forged)),/packHp/);
  const next=prepareSpatialDungeonCombat([hero],{...source,x:pack.x,z:pack.z},map.seed,map,approach,0,true,"current",wounded.packHp);
  const enemies=next.options.actors.filter(a=>a.team==="monsters");
  assert.deepEqual(enemies.map(a=>[a.id,a.hp,a.maxHp]),[[ghoulPackActorId(source.id,1),maxHp/2,maxHp]]);
  const final=createGroupCombat(next.options),entry=captureGroupCombatFrame(final);
  final.actors.find(a=>a.team==="monsters")!.hp=0;final.outcome="heroes";final.time=1;
  const win=settleSpatialDungeonCombat([hero],partial.world,1,{...encounter,...next},final,
    groupCombatReplayFromFrames(next.options,final,[entry,captureGroupCombatFrame(final)]),[arrival],seed);
  assert(win.world.resolvedFeatureIds.includes(pack.id));
  assert(!win.world.monsters!.some(m=>m.id===pack.id));
  assert.equal(win.ticks[0].gainedGold,4);
  assert.equal(win.ticks[0].adventurer.xp,hero.xp+24);
  assert.throws(()=>settleSpatialDungeonCombat([hero],win.world,1,{...encounter,...next},final,
    groupCombatReplayFromFrames(next.options,final,[entry,captureGroupCombatFrame(final)]),[arrival],seed),/already settled|invalid fighters/);
});


test("wounded pack does not regenerate over elapsed days; only cleared site renewal resets injuries",()=>{
  const start=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const pack=start.monsters![0];
  const wounded={...start,monsters:start.monsters!.map(m=>m.id===pack.id?{...m,packHp:[3]}:m)};
  const later=advanceDungeonMonsterWorld(wounded,layout,6,5*28800);
  assert.deepEqual(later.monsters!.find(m=>m.id===pack.id)?.packHp,[3]);
  const cleared={...later,resolvedFeatureIds:[pack.id],siteCycles:resolveDungeonSite(later.siteCycles??[],pack.id,6),
    monsters:later.monsters!.filter(m=>m.id!==pack.id)};
  const renewed=advanceDungeonMonsterWorld(cleared,layout,10,9*28800);
  const next=renewed.monsters!.find(m=>m.id===pack.id)!;
  assert.equal(next.siteCycle,pack.siteCycle+1);
  assert.equal(next.packHp,undefined);
});


test("historical off-floor exploration does not occupy a due monster spawn",()=>{
  const feature=layout.features.find(f=>f.kind==="monster")!;
  const initial=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
  const world={...initial,
    resolvedFeatureIds:[feature.id],
    siteCycles:[{id:feature.id,cycle:0,resolvedDay:1}],
    monsters:initial.monsters!.filter(m=>m.id!==feature.id),
    heroes:[{heroId:"historical",x:feature.x,z:feature.z,visited:[feature.z*layout.width+feature.x]}]};
  const occupied=advanceDungeonMonsterWorld(world,layout,10,9*28800,[world.heroes[0]]);
  assert(occupied.resolvedFeatureIds.includes(feature.id));
  const renewed=advanceDungeonMonsterWorld(world,layout,10,9*28800,[]);
  assert(!renewed.resolvedFeatureIds.includes(feature.id));
  assert.equal(renewed.monsters!.find(m=>m.id===feature.id)?.siteCycle,1);
});
