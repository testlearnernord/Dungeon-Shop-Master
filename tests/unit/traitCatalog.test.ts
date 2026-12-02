import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {TRAIT_CATALOG,TRAIT_IDS,generateHeroTraits,isTraitId,traitAssetPath,traitDescription} from "../../src/game/traitCatalog.ts";
import {SeededRandom} from "../../src/game/random.ts";
import {createGameState} from "../../src/game/gameState.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {canRiskOrdinaryDescent,needsHealthResupply,needsExpeditionRecovery,salvageReturnThreshold} from "../../src/game/dungeonDecisions.ts";
import {recordedHeroCard} from "../../src/game/heroCardView.ts";
import type {SpatialDungeonReplay} from "../../src/game/spatialDungeonExploration.ts";
import type {AdventurerState} from "../../src/game/adventurers.ts";

test("all nine catalog sprites exist as 256px RGBA PNGs with honest descriptions",()=>{
  assert.equal(TRAIT_IDS.length,9);
  for(const id of TRAIT_IDS){
    assert(isTraitId(id));
    const png=readFileSync(new URL("../../public/"+traitAssetPath(id),import.meta.url));
    assert.equal(png.subarray(1,4).toString(),"PNG");
    assert.equal(png.readUInt32BE(16),256);
    assert.equal(png.readUInt32BE(20),256);
    assert.equal(png[25],6);
    assert(TRAIT_CATALOG[id].description.length>15);
    assert(traitDescription(id).includes(TRAIT_CATALOG[id].category));
  }
  assert(!isTraitId("constructor"));
  assert(!isTraitId("toString"));
  assert(!isTraitId(null));
});

test("seeded variable traits have no category quotas, duplicates or generation-order effects",()=>{
  const random=new SeededRandom(7351),repeat=new SeededRandom(7351);
  const counts=[0,0,0,0],categories={positive:0,negative:0,neutral:0};
  const seen=new Set<string>();
  for(let i=0;i<100000;i++){
    const expected=new SeededRandom(random.state);
    expected.next();expected.next();expected.next();
    const list=generateHeroTraits(random);
    assert.equal(random.state,expected.state);
    assert.deepEqual(list,generateHeroTraits(repeat));
    assert.equal(list.length,new Set(list).size);
    assert(list.every(isTraitId));
    counts[list.length]++;
    if(list.length===3&&list.every(id=>TRAIT_CATALOG[id].category===TRAIT_CATALOG[list[0]].category))
      categories[TRAIT_CATALOG[list[0]].category]++;
    seen.add(list.join(","));
  }
  for(const [i,p] of [0.10,0.25,0.45,0.20].entries())
    assert(Math.abs(counts[i]/100000-p)<.012);
  assert.equal(seen.size,130); // 1 + 9 + 36 + 84
  assert(Object.values(categories).every(n=>n>150&&n<350));
});

test("trait combinations use real readiness, caution precedence and no combat-stat buffs",()=>{
  const base=createGameState(7351).adventurers.find(h=>h.role==="tank")!;
  const prepared={...base,status:"exploring" as const,floor:3 as const,level:4,xp:300,
    equipment:{weapon:"Iron Sword",armor:"Leather Vest"},inventory:{bread:2,healing:2}};
  const max=heroProgression(prepared).maxHealth;
  const wounded={...prepared,health:Math.ceil(.60*max)};
  const normal:AdventurerState={...wounded,traits:[]};
  const reckless:AdventurerState={...wounded,traits:["reckless","greedy","stubborn"]};
  const careful:AdventurerState={...wounded,traits:["brave","careful","generous"]};
  const mixed:AdventurerState={...wounded,traits:["reckless","careful"]};
  assert(!canRiskOrdinaryDescent(normal));
  assert(canRiskOrdinaryDescent(reckless));
  assert(!canRiskOrdinaryDescent(careful));
  assert(!canRiskOrdinaryDescent(mixed));
  assert(needsHealthResupply(careful));
  assert(!needsHealthResupply(reckless));
  assert(needsExpeditionRecovery(mixed));
  assert.deepEqual(heroProgression(careful),heroProgression(reckless));
  const healthy={...prepared,health:max};
  assert.equal(salvageReturnThreshold({...healthy,traits:[]}),8);
  assert.equal(salvageReturnThreshold({...healthy,traits:["reckless","greedy"]}),6);
});

test("recorded traits come from the captured tape and absent data stays unknown",()=>{
  const record:SpatialDungeonReplay={version:1,day:1,heroId:"adventurer-1",floor:1,
    appearance:{role:"tank",equipment:{weapon:null,armor:null},traits:["brave","generous"]},
    steps:[{t:0,x:1,z:1,action:"enter",hp:55}],encounters:[],outcome:"exploring"};
  assert.deepEqual(recordedHeroCard(record,"Hero").traits,["brave","generous"]);
  assert.deepEqual(recordedHeroCard({...record,appearance:{...record.appearance,traits:[]}},"Hero").traits,[]);
  assert.equal(recordedHeroCard({...record,appearance:{role:"tank",equipment:{weapon:null,armor:null}}},"Hero").traits,null);
});
