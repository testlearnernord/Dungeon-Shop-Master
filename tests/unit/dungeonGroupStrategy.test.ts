import assert from "node:assert/strict";
import test from "node:test";
import {createGameState,advanceDay} from "../../src/game/gameState.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {
  generateExpeditionLayout,dungeonNeighbors,
} from "../../src/game/dungeonLayout.ts";
import {
  chooseSpatialDungeonStep,choosePartyDungeonStep,
  type SpatialDungeonHeroProgress,
} from "../../src/game/spatialDungeonExploration.ts";
import {
  negotiatePartyFloorDecisions,
} from "../../src/game/dungeonParties.ts";
import type {HeroDungeonDecision} from "../../src/game/dungeonDecisions.ts";
import type {AdventurerState} from "../../src/game/adventurers.ts";

const SEED=7351;
function heroes():AdventurerState[]{
  return createGameState(SEED).adventurers.slice(0,3).map((hero,index)=>({
    ...hero,status:"exploring" as const,floor:1 as const,
    role:(["tank","healer","DPS"] as const)[index],
    equipment:{weapon:"Iron Sword",armor:"Leather Vest"},
    traits:["brave","quiet","stubborn"] as const,
    health:hero.stats.maxHealth,
  }));
}
const decision=(goal:HeroDungeonDecision["goal"],action:HeroDungeonDecision["action"]):
  HeroDungeonDecision=>({goal,action});
function negotiate(
  group:readonly AdventurerState[],items:readonly HeroDungeonDecision[],
):readonly HeroDungeonDecision[]{
  const byId=new Map(group.map((hero,index)=>[hero.id,items[index]]));
  const input=structuredClone([...byId]);
  const output=negotiatePartyFloorDecisions(group,byId);
  assert.deepEqual([...byId],input,"Source proposals must be immutable");
  return group.map(hero=>output.get(hero.id)!);
}

test("voluntary companions choose safe descent over solo gear testing",()=>{
  // The healer must own a class weapon; a sword is not usable healer gear.
  const group=heroes().slice(0,2).map(h=>({
    ...h,equipment:{...h.equipment,weapon:h.role==="healer"?"Staff":"Iron Sword"},
  }));
  const intentions=[decision("progress","descend"),decision("test-gear","stay")];
  assert.deepEqual(negotiate(group,intentions),[
    decision("progress","descend"),decision("test-gear","descend"),
  ],"A healthy armed companion can decide to try a deeper level");
  assert.deepEqual(negotiate([group[1],group[0]],intentions.toReversed()),
    [decision("test-gear","descend"),decision("progress","descend")],
    "Roster order cannot change the negotiated intent");
});

test("risk vetoes descent; patient heroes may wait but never heal for free",()=>{
  const [first,second]=heroes();
  const injured={...second,health:Math.round(second.stats.maxHealth*0.68)};
  const patient={...first,traits:["generous","quiet","stubborn"] as const};
  const go=decision("progress","descend");
  const wait=decision("caution","stay");
  assert.deepEqual(negotiate([patient,injured],[go,wait]),[
    decision("progress","stay"),wait,
  ],"Generous explorers can wait for an injured companion");
  const impatient={...patient,traits:["generous","quiet","reckless"] as const};
  assert.deepEqual(negotiate([impatient,injured],[go,wait]),[go,wait],
    "No party leader forces a reckless adventurer to delay");
  const noSupplies={...injured,equipment:{weapon:null,armor:null}};
  assert.deepEqual(negotiate([first,noSupplies],[go,wait]),[go,wait]);
});

test("cautious climbers may be escorted but shop, death and opposite directions are hard limits",()=>{
  const [first,second]=heroes();
  const escort={...second,role:"healer" as const};
  const climb=decision("caution","ascend"),stay=decision("farm","stay");
  assert.deepEqual(negotiate([first,escort],[climb,stay]),[
    climb,decision("farm","ascend"),
  ]);
  const unsupported={...escort,role:"DPS" as const};
  assert.deepEqual(negotiate([first,unsupported],[climb,stay]),[climb,stay]);
  const shop=decision("resupply","shop");
  assert.deepEqual(negotiate([first,escort],[shop,stay]),[shop,stay],
    "Nobody votes away a genuine resupply need");
  assert.deepEqual(negotiate([first,escort],[climb,decision("progress","descend")]),
    [climb,decision("progress","descend")],
    "Ascend and descend goals are irreconcilable");
  const fallen={...escort,status:"dead" as const,health:0};
  assert.deepEqual(negotiate([first,fallen],[climb,stay]),[climb,stay]);
  assert.deepEqual(negotiate([first],[climb]),[climb],
    "Solo strategy is not modified by absent companions");
});

test("co-located parties share sight without rewriting personal travel or depending on roster order",()=>{
  const layout=generateExpeditionLayout(SEED,1);
  const entry=layout.entrance;
  const cell=(p:{x:number;z:number})=>p.z*layout.width+p.x;
  const a:SpatialDungeonHeroProgress={heroId:"a",...entry,visited:[cell(entry)]};
  const b:SpatialDungeonHeroProgress={heroId:"b",...entry,visited:
    layout.tiles.flatMap((t,i)=>t==="wall"?[]:[i])};
  const before=structuredClone([a,b]);
  assert(chooseSpatialDungeonStep(layout,a),"Novice alone has an unknown frontier");
  assert.equal(choosePartyDungeonStep(layout,[a,b]),null);
  assert.equal(choosePartyDungeonStep(layout,[b,a]),null);
  assert.deepEqual([a,b],before);
  assert.deepEqual(choosePartyDungeonStep(layout,[a]),chooseSpatialDungeonStep(layout,a));
  const next=dungeonNeighbors(layout,entry)[0];
  assert.throws(()=>choosePartyDungeonStep(layout,[a,{...b,...next}]),/separate tiles/);
});

test("real multi-day party strategy is reproducible after a v13 save/reload",()=>{
  const initial=createGameState(SEED);
  const first=heroes();
  const layout=generateExpeditionLayout(SEED,1);
  const entry=layout.entrance;
  const starting={
    ...initial,
    adventurers:initial.adventurers.map(h=>{
      const member=first.find(f=>f.id===h.id);
      return member??h;
    }),
    dungeonWorlds:[{floor:1 as const,world:{
      resolvedFeatureIds:[] as string[],heroes:first.map(h=>({
        heroId:h.id,...entry,
        visited:[entry.z*layout.width+entry.x],
      })),
    }}],
    dungeonParties:[{memberIds:first.map(h=>h.id),floor:1 as const,formedDay:1}],
  };
  assert.deepEqual(parseSave(JSON.stringify(createSave(starting))),starting);
  let continuous=starting;
  let resumed=parseSave(JSON.stringify(createSave(starting)));
  for(let i=0;i<18;i++){
    const a=advanceDay(continuous),b=advanceDay(resumed);
    assert.deepEqual(b.events,a.events,"Same actions, decisions and recordings");
    continuous=a.state;
    resumed=parseSave(JSON.stringify(createSave(b.state)));
    assert.deepEqual(resumed,continuous,"No hidden party RNG or re-resolved fight");
    const active=continuous.dungeonParties??[];
    assert(active.every(group=>group.memberIds.length>=2&&group.memberIds.length<=3));
    const unique=active.flatMap(group=>group.memberIds);
    assert.equal(unique.length,new Set(unique).size);
    const dayRecords=a.events.filter(e=>e.type==="dungeon-exploration");
    const played=new Set(dayRecords.map(e=>e.adventurerId));
    assert.equal(dayRecords.length,played.size,
      "A hero cannot be re-simulated as both companion and solo traveler");
    assert(dayRecords.every(e=>e.floorAction!==undefined||
      !e.dungeonReplay||e.dungeonReplay.outcome==="death"),
      "Only a dead hero can have actual expedition footage but no next floor choice");
  }
});
