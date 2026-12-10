import assert from "node:assert/strict";
import test from "node:test";
import { heroDisplayNames, heroPortraitIndex, legacyHeroPortraitIndex, heroNameGender, portraitGender, HERO_FIRST_NAMES, HERO_SURNAMES, generateHeroName, FEMALE_PORTRAITS, MALE_PORTRAITS, UNSPECIFIED_PORTRAITS } from "../../src/game/heroIdentity.ts";
import { createGameState, advanceDay } from "../../src/game/gameState.ts";
import { generateAdventurer, generateStartingPopulation, type AdventurerState } from "../../src/game/adventurers.ts";
import { SeededRandom } from "../../src/game/random.ts";
import {BASE_GAME_HERO_PORTRAITS,isBaseGameHeroPortrait,isBaseGameLegacyPortrait} from "../../src/game/heroPortraitCatalog.ts";
import {PORTRAIT_COUNT,LEGACY_PORTRAIT_COUNT} from "../../src/game/portraitAtlas.ts";
import { finishLiveDungeonDay } from "../../src/game/liveDungeonRuntime.ts";
import { lastWorldTickOfDay } from "../../src/game/worldClock.ts";
import { createSave, parseSave } from "../../src/game/campaignSave.ts";

test("duplicate display names remain unique across active and fallen history without modifying saves", () => {
  const original = createGameState();
  const base = original.adventurers[0];
  const history = [
    { ...base, id: "adventurer-1", name: "Iris Stone", status: "dead" as const },
    { ...base, id: "adventurer-2", name: "Iris Stone", status: "at-shop" as const },
    { ...base, id: "adventurer-25", name: "Iris Stone", status: "exploring" as const },
    { ...base, id: "adventurer-26", name: "Hale Vale", status: "exploring" as const },
  ];
  const state = { ...original, adventurers: history };
  const before = structuredClone(state);
  const labels = heroDisplayNames(state.adventurers);
  assert.equal(labels.get("adventurer-1"), "Iris Stone");
  assert.equal(labels.get("adventurer-2"), "Iris Stone #2");
  assert.equal(labels.get("adventurer-25"), "Iris Stone #3");
  assert.equal(labels.get("adventurer-26"), "Hale Vale");
  assert.deepEqual(state, before);
  const later = [...history, { ...base, id: "adventurer-37", name: "Iris Stone" }];
  assert.equal(heroDisplayNames(later).get("adventurer-2"), "Iris Stone #2");
  assert.equal(heroDisplayNames(later).get("adventurer-37"), "Iris Stone #4");
  assert.equal(heroDisplayNames([...later].reverse()).get("adventurer-2"), "Iris Stone #2");
  assert.equal(legacyHeroPortraitIndex("adventurer-1","Bram Flint"),0);
  assert(isBaseGameLegacyPortrait(legacyHeroPortraitIndex("adventurer-25","Finn Moss")));
  assert.notEqual(legacyHeroPortraitIndex("adventurer-25","Finn Moss"),24);
  assert(heroPortraitIndex("adventurer-1","Bram Flint")>=LEGACY_PORTRAIT_COUNT);
  assert(heroPortraitIndex("adventurer-25","Finn Moss")>=LEGACY_PORTRAIT_COUNT);
  for(const hero of history){
    assert.equal(portraitGender(heroPortraitIndex(hero.id,hero.name)),heroNameGender(hero.name));
  }
  assert.equal(heroPortraitIndex("adventurer-2","Iris Stone #2"),heroPortraitIndex("adventurer-2","Iris Stone"));
});

test("display identity is deterministic across long campaigns and save reload", () => {
  let state = createGameState();
  for (let i = 0; i < 100; i++) state = advanceDay(state).state;
  const original = heroDisplayNames(state.adventurers);
  const loaded = parseSave(JSON.stringify(createSave(state)));
  assert.deepEqual(heroDisplayNames(loaded.adventurers), original);
  assert.equal(new Set(original.values()).size, original.size);
  assert.deepEqual(loaded, state);
});

test("every generated name is paired only with its authored portrait category",()=>{
  for(let serial=1;serial<=150;serial++)for(const first of HERO_FIRST_NAMES){
    const id="adventurer-"+serial,name=first+" Stone";
    assert.notEqual(heroNameGender(name),"unspecified");
    assert.equal(portraitGender(heroPortraitIndex(id,name)),heroNameGender(name));
    assert.equal(heroPortraitIndex(id,name),heroPortraitIndex(id,name+" #2"));
  }
  const training=heroPortraitIndex("lab-1","Unnamed training hero");
  assert(isBaseGameHeroPortrait(training));
  assert.equal(portraitGender(training),portraitGender(legacyHeroPortraitIndex("lab-1","Unnamed training hero")));
});

test("new hero names are unique in starting rosters and full active populations",()=>{
  assert.equal(new Set(HERO_FIRST_NAMES).size,HERO_FIRST_NAMES.length);
  assert.equal(new Set(HERO_SURNAMES).size,HERO_SURNAMES.length);
  assert(HERO_FIRST_NAMES.length>=100&&HERO_SURNAMES.length>=100);
  for(let seed=0;seed<64;seed++){
    const initial=generateStartingPopulation(seed);
    assert.deepEqual(initial,generateStartingPopulation(seed));
    const history=[...initial.adventurers];
    let rng=initial.rngState;
    for(let serial=11;serial<=100;serial++){
      const generated=generateAdventurer(serial,rng,history);
      const unreserved=generateAdventurer(serial,rng);
      const {name:_name,...actual}=generated.adventurer;
      const {name:_unreservedName,...expected}=unreserved.adventurer;
      assert.deepEqual(actual,expected,"Name collision must not reroll gameplay");
      assert.equal(generated.rngState,unreserved.rngState);
      history.push(generated.adventurer);rng=generated.rngState;
    }
    const names=history.map(hero=>hero.name);
    const portraits=history.slice(0,20).map(hero=>heroPortraitIndex(hero.id,hero.name));
    assert.equal(new Set(portraits).size,20,"Standard active roster has distinct portraits");
    assert(history.every(hero=>isBaseGameHeroPortrait(heroPortraitIndex(hero.id,hero.name))),
      "Even above human portrait capacity, ordinary identities never select deferred or legacy art");
    assert.equal(new Set(names).size,100);
    assert.equal(new Set(names.map(name=>name.split(" ")[0])).size,100);
    assert.equal(new Set(names.map(name=>name.split(" ")[1])).size,100);
    assert(names.every(name=>!name.includes("#")));
  }
});

test("new hero names reserve fallen history and exhaust authored combinations without suffix numbers",()=>{
  const all=HERO_FIRST_NAMES.flatMap(first=>HERO_SURNAMES.map(last=>({
    name:first+" "+last,status:"dead" as const,
  })));
  const random=new SeededRandom(7351),reference=new SeededRandom(7351);
  reference.int(HERO_FIRST_NAMES.length);reference.int(HERO_SURNAMES.length);
  const first=generateHeroName(random,all);
  assert.equal(random.state,reference.state);
  assert.match(first,/^[A-Za-z]+ [A-Za-z]+-[A-Za-z]+$/);
  const second=generateHeroName(new SeededRandom(7351),[...all,{name:first,status:"dead"}]);
  assert.notEqual(first,second);
  assert(!second.includes("#"));
  const duplicate=generateAdventurer(1,7351).adventurer;
  const replacement=generateAdventurer(2,7351,[{...duplicate,status:"dead"}]).adventurer;
  assert.notEqual(replacement.name,duplicate.name);
});

test("new hero names are reserved by the actual dawn influx and saved unchanged",()=>{
  const initial=createGameState(7351,{dailyInflux:8,maxActive:100});
  const fallen:AdventurerState={...initial.adventurers[0],status:"dead",health:0};
  const state={...initial,adventurers:[fallen,...initial.adventurers.slice(1)],
    worldClock:{...initial.worldClock,tick:lastWorldTickOfDay(1)},
    liveDungeon:{...initial.liveDungeon,enabled:true}};
  const next=finishLiveDungeonDay(state).state;
  assert.equal(next.adventurers.length,18);
  assert.deepEqual(next.adventurers.slice(0,10).map(h=>h.name),state.adventurers.map(h=>h.name));
  const names=next.adventurers.map(h=>h.name);
  assert.equal(new Set(names).size,18);
  const living=next.adventurers.filter(h=>h.status!=="dead").map(h=>h.name.split(" "));
  assert.equal(new Set(living.map(n=>n[0])).size,living.length);
  assert.equal(new Set(living.map(n=>n[1])).size,living.length);
  assert.deepEqual(finishLiveDungeonDay(state).state,next);
  const portraits=next.adventurers.filter(h=>h.status!=="dead").map(h=>heroPortraitIndex(h.id,h.name));
  assert.equal(new Set(portraits).size,portraits.length);
});

test("portrait expansion assigns every atlas slot exactly one authored category",()=>{
  const pool=[...FEMALE_PORTRAITS,...MALE_PORTRAITS,...UNSPECIFIED_PORTRAITS];
  assert.equal(pool.length,PORTRAIT_COUNT);
  assert.deepEqual([...pool].sort((a,b)=>a-b),Array.from({length:89},(_,i)=>i));
  const selected=new Set<number>();
  for(let serial=1;serial<=150;serial++)for(const first of HERO_FIRST_NAMES){
    const id="adventurer-"+serial,name=first+" Blackthorn";
    const index=heroPortraitIndex(id,name);
    assert.equal(heroPortraitIndex(id,name+" #2"),index);
    selected.add(index);
  }
  assert.deepEqual([...selected].sort((a,b)=>a-b),
    [...BASE_GAME_HERO_PORTRAITS].sort((a,b)=>a-b));
});
