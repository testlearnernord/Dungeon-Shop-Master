import {GameStore} from "../../src/game/gameStore.ts";
import assert from "node:assert/strict";
import test from "node:test";
import {createGameState,advanceDay,type GameState} from "../../src/game/gameState.ts";
import {summarizeLedger} from "../../src/game/merchantLedgerSummary.ts";
import {ITEMS,ECONOMY,type ItemId} from "../../src/game/economy.ts";
import {buybackAtChest,availableChestMaterials,dungeonBuybackPrice,wantsChestBuyback,availableUsedGear,acceptUsedGearAtChest,wantsUsedGearVisit}
  from "../../src/game/dungeonBuyback.ts";
import {BUYBACK_DOCK} from "../../src/game/buybackChestPlacement.ts";
import {serializeSave,parseSave} from "../../src/game/campaignSave.ts";
import {generateExpeditionLayout,dungeonNeighbors} from "../../src/game/dungeonLayout.ts";
import {dungeonRoomPurposeAt,dungeonRoomPurposes} from "../../src/game/dungeonRoomPurpose.ts";
import {advanceSpatialDungeonPartyStep,emptySpatialDungeonWorld} from "../../src/game/spatialDungeonExploration.ts";
import {distributeDungeonFinds,rollDungeonSiteLoot,rollDungeonTreasureLoot}
  from "../../src/game/dungeonLoot.ts";

function stockedHero():GameState {
  const base=createGameState(7351);
  const id=base.adventurers[0].id;
  return {...base,adventurers:base.adventurers.map(hero=>hero.id!==id?hero:{
    ...hero,status:"at-shop" as const,floor:"shop" as const,
    health:hero.stats.maxHealth,
    inventory:{...hero.inventory,finds:{"iron-ore":2,"coal":1}},
  })};
}

test("one physical drop-off transfers real materials and gold once",()=>{
  const before=stockedHero(),id=before.adventurers[0].id;
  assert.equal(availableChestMaterials(before,id).length,2);
  const after=buybackAtChest(before,id,BUYBACK_DOCK);
  assert.notEqual(after,before);
  assert.equal(before.adventurers[0].inventory.finds?.["iron-ore"],2);
  assert.equal(after.adventurers[0].gold,before.adventurers[0].gold+6);
  assert.equal(after.shopEconomy.balance,before.shopEconomy.balance-6);
  assert.deepEqual(after.shopEconomy.materialStorage,{"iron-ore":2,coal:1,"ghoul-leather":0});
  assert.deepEqual(after.shopEconomy.bag,before.shopEconomy.bag);
  const receipts=after.events.slice(before.events.length);
  assert.equal(receipts.length,3);
  assert.equal(new Set(receipts.map(e=>e.id)).size,3);
  assert(receipts.every(e=>e.type==="hero-buyback"&&e.quantity===1&&e.cost===2));
  assert.strictEqual(buybackAtChest(after,id,BUYBACK_DOCK),after);
  assert.deepEqual(parseSave(serializeSave(after)),after);
});
test("merchant ledger keeps material purchases separate from revenue",()=>{
  const state=stockedHero(),id=state.adventurers[0].id;
  const purchased=buybackAtChest(state,id,BUYBACK_DOCK);
  const summary=summarizeLedger(purchased,advanceDay(purchased).state);
  assert.equal(summary.buybacks.length,3);
  assert.equal(summary.buybackCost,2*dungeonBuybackPrice("iron-ore")+dungeonBuybackPrice("coal"));
  assert(summary.buybacks.every(b=>summary.receipts.every(r=>r.id!==b.id)));
});
test("closed, remote, absent and unaffordable chest actions are no-ops",()=>{
  const base=stockedHero(),id=base.adventurers[0].id;
  const closed={...base,buybackChestOpen:false};
  const broke={...base,shopEconomy:{...base.shopEconomy,balance:0}};
  const absent:GameState={...base,adventurers:base.adventurers.map(h=>h.id===id?
    {...h,status:"exploring" as const,floor:1 as const}:h)};
  for(const state of [closed,broke,absent]){
    assert.equal(wantsChestBuyback(state,id),false);
    assert.strictEqual(buybackAtChest(state,id,BUYBACK_DOCK),state);
  }
  assert.strictEqual(buybackAtChest(base,id,{x:0,z:0}),base);
  assert.deepEqual(parseSave(serializeSave(closed)),closed);
});
test("partial payment leaves unpaid materials and all non-material finds owned",()=>{
  const base=stockedHero(),id=base.adventurers[0].id;
  const withHerb:GameState={...base,adventurers:base.adventurers.map(h=>h.id===id?
    {...h,inventory:{...h.inventory,finds:{...h.inventory.finds,"healing-herb":1}}}:h)};
  const bag=Object.fromEntries(ITEMS.map(item=>[item.id,item.id==="bread"?ECONOMY.bagCapacity:0])) as Record<ItemId,number>;
  const full={...withHerb,shopEconomy:{...withHerb.shopEconomy,bag}};
  const after=buybackAtChest(full,id,BUYBACK_DOCK);
  assert.equal(after.adventurers[0].inventory.finds?.["healing-herb"],1);
  assert.deepEqual(after.shopEconomy.bag,bag);
  const poor={...full,shopEconomy:{...full.shopEconomy,buybackReserve:0,balance:2}};
  const partial=buybackAtChest(poor,id,BUYBACK_DOCK);
  assert.equal(partial.shopEconomy.balance,0);
  assert.equal(partial.adventurers[0].inventory.finds?.["iron-ore"],1);
  assert.equal(partial.adventurers[0].inventory.finds?.coal,1);
  assert.equal(partial.adventurers[0].inventory.finds?.["healing-herb"],1);
  assert.strictEqual(buybackAtChest(partial,id,BUYBACK_DOCK),partial);
});
test("site loot and multi-hero ownership are deterministic and never duplicate items",()=>{
  const roll=rollDungeonSiteLoot(7351,3,"crypt:site",0,"treasure");
  assert.deepEqual(roll,rollDungeonSiteLoot(7351,3,"crypt:site",0,"treasure"));
  assert.ok(roll.itemIds.length>=1&&roll.itemIds.length<=3);
  const heroes=createGameState(7351).adventurers.slice(0,3);
  const items:ItemId[]=["coal","iron-ore","coal","healing-herb"];
  const first=distributeDungeonFinds(heroes,items,"crypt:site",0);
  assert.deepEqual(first,distributeDungeonFinds(heroes,items,"crypt:site",0));
  const count=first.reduce((total,hero)=>total+
    Object.values(hero.inventory.finds??{}).reduce((n,q)=>n+(q??0),0),0);
  assert.equal(count+first.reduce((n,h)=>n+h.inventory.healing,0),items.length);
  assert.equal(heroes.every(hero=>hero.inventory.finds===undefined),true,
    "The supplied adventurer snapshot must remain untouched");
});


test("real vault and workshop contents share one room classification and bounded loot rolls",()=>{
  let workshops=0,vaults=0,crypts=0,guardrooms=0,cryptReplacements=0,guardReplacements=0;
  for(const seed of [42,7351,9321,2026])for(const floor of [1,5,9]){
    const map=generateExpeditionLayout(seed,floor);
    assert.deepEqual(dungeonRoomPurposes(map),dungeonRoomPurposes(generateExpeditionLayout(seed,floor)));
    for(const f of map.features.filter(f=>f.kind==="treasure")){
      const theme=dungeonRoomPurposeAt(map,f);
      if(theme==="vault")vaults++;
      if(theme==="workshop")workshops++;
      if(theme==="crypt")crypts++;
      if(theme==="guardroom")guardrooms++;
      for(let cycle=0;cycle<24;cycle++){
        const roll=rollDungeonTreasureLoot(seed,map,f,cycle);
        const ordinary=rollDungeonSiteLoot(seed,floor,f.id,cycle,"treasure");
        assert.deepEqual(roll,rollDungeonTreasureLoot(seed,map,f,cycle));
        assert(roll.itemIds.length>=1&&roll.itemIds.length<=3);
        if(theme==="vault")assert(roll.itemIds.length>=2);
        else if(theme==="workshop"){
          assert(["iron-ore","coal"].includes(roll.itemIds[0]));
          assert.equal(roll.itemIds.length,ordinary.itemIds.length);
        }else if(theme==="crypt"||theme==="guardroom"){
          assert.equal(roll.itemIds.length,ordinary.itemIds.length);
          for(let index=0;index<ordinary.itemIds.length;index++){
            if(ordinary.itemIds[index]!=="mana-potion")
              assert.equal(roll.itemIds[index],ordinary.itemIds[index]);
            else if(theme==="crypt"){
              cryptReplacements++;
              assert.equal(roll.itemIds[index],"healing-herb");
            }else{
              guardReplacements++;
              assert(["iron-sword","spear","staff","leather-vest"].includes(roll.itemIds[index]));
            }
          }
        }else assert.deepEqual(roll,ordinary);
        assert(!roll.itemIds.some(id=>id.startsWith("forged-")||id==="ghoul-leather-vest"||id==="ghoul-leather"));
      }
    }
  }
  assert(vaults>0&&workshops>0&&crypts>0&&guardrooms>0);
  assert(cryptReplacements>0&&guardReplacements>0);
});
test("workshop treasure settlement awards real owned salvage exactly once per site cycle",()=>{
  const seed=7351,floor=7;
  const map=generateExpeditionLayout(seed,floor);
  const feature=map.features.find(f=>f.kind==="treasure"&&dungeonRoomPurposeAt(map,f)==="workshop");
  assert(feature,"Seeded deep workshop must have a real treasure site");
  const at=dungeonNeighbors(map,feature).find(p=>!map.features.some(f=>f.x===p.x&&f.z===p.z));
  assert(at,"Choose an actual free adjacent approach so the return step cannot trigger another site");
  const base=createGameState(seed).adventurers[0];
  const hero={...base,floor:7 as const,status:"exploring" as const};
  const initial={...emptySpatialDungeonWorld(),heroes:[{
    heroId:hero.id,...at,visited:[at.z*map.width+at.x],
  }]};
  const expected=rollDungeonTreasureLoot(seed,map,feature,0);
  const once=advanceSpatialDungeonPartyStep([hero],initial,seed,2,
    new Set([hero.id]),{tacticalStep:feature});
  assert(once.world.resolvedFeatureIds.includes(feature.id));
  assert.equal(once.ticks[0].gainedLoot,1);
  const awarded=expected.itemIds[0];
  assert(["coal","iron-ore"].includes(awarded));
  assert((once.ticks[0].adventurer.inventory.finds?.[awarded]??0)>=1);
  const back=advanceSpatialDungeonPartyStep([once.ticks[0].adventurer],once.world,seed,2,
    new Set([hero.id]),{tacticalStep:at});
  const again=advanceSpatialDungeonPartyStep([back.ticks[0].adventurer],back.world,seed,2,
    new Set([hero.id]),{tacticalStep:feature});
  assert.equal(again.ticks[0].gainedLoot,0);
  assert(!again.ticks[0].replay.steps.some(s=>s.action==="treasure"&&s.featureId===feature.id));
  // Isolate the existing physical chest settlement using the actual awarded
  // inventory; no fixture-created materials. Travel itself is covered by
  // the existing LIVE and browser tests.
  const start=createGameState(seed);
  const returned={...again.ticks[0].adventurer,floor:"shop" as const,status:"at-shop" as const};
  const stocked={...start,adventurers:start.adventurers.map(h=>h.id===returned.id?returned:h),
    shopEconomy:{...start.shopEconomy,balance:100}};
  const sold=buybackAtChest(stocked,returned.id,BUYBACK_DOCK);
  assert(sold.shopEconomy.materialStorage[awarded as "coal"|"iron-ore"]>0);
  assert(sold.shopEconomy.balance<stocked.shopEconomy.balance);
  assert.equal(sold.adventurers.find(h=>h.id===returned.id)!.inventory.finds?.[awarded]??0,0);
  assert.strictEqual(buybackAtChest(sold,returned.id,BUYBACK_DOCK),sold);
});

test("starter weapon finds include all roles without more ordinary item slots",()=>{
  const counts=new Map<ItemId,number>();
  for(let cycle=0;cycle<512;cycle++){
    const items=rollDungeonSiteLoot(7351,1,"treasure-0",cycle,"treasure").itemIds;
    assert(items.length>=1&&items.length<=3);
    for(const id of items)counts.set(id,(counts.get(id)??0)+1);
  }
  for(const id of ["iron-sword","spear","staff"] as const)assert((counts.get(id)??0)>0);
  assert(!counts.has("forged-spear")&&!counts.has("ghoul-leather"));
});

test("real guardroom and crypt treasure uses the same once-only physical settlement",()=>{
  // The authored Floor 01 is no longer a random room kit; choose an
  // ordinary generated floor where both themes can contain real chests.
  for(const theme of ["guardroom","crypt"] as const){
    let sample:{seed:number;feature:ReturnType<typeof generateExpeditionLayout>["features"][number];at:{x:number;z:number}}|undefined;
    for(let seed=7351;seed<7451&&!sample;seed++){
      const map=generateExpeditionLayout(seed,4);
      for(const feature of map.features){
        if(feature.kind!=="treasure"||dungeonRoomPurposeAt(map,feature)!==theme)continue;
        if(!rollDungeonSiteLoot(seed,4,feature.id,0,"treasure").itemIds.includes("mana-potion"))continue;
        const at=dungeonNeighbors(map,feature).find(p=>
          !map.features.some(f=>f.x===p.x&&f.z===p.z));
        if(at){sample={seed,feature,at};break;}
      }
    }
    assert(sample,"Find a seeded real room chest with a replaced mana slot");
    const {seed,feature,at}=sample,map=generateExpeditionLayout(seed,4);
    const base=createGameState(seed).adventurers[0];
    const hero={...base,floor:4 as const,status:"exploring" as const,
      inventory:{...base.inventory,bread:ECONOMY.breadTarget,healing:ECONOMY.healingTarget}};
    const world={...emptySpatialDungeonWorld(),heroes:[{
      heroId:hero.id,...at,visited:[at.z*map.width+at.x],
    }]};
    const items=rollDungeonTreasureLoot(seed,map,feature,0).itemIds;
    assert(!items.includes("mana-potion"));
    const expected=distributeDungeonFinds([hero],items,feature.id,0)[0];
    const once=advanceSpatialDungeonPartyStep([hero],world,seed,2,
      new Set([hero.id]),{tacticalStep:feature});
    const after=once.ticks[0].adventurer;
    assert.equal(once.ticks[0].gainedLoot,1);
    assert.deepEqual(after.equipment,expected.equipment);
    assert.deepEqual(after.inventory.finds,expected.inventory.finds);
    assert(once.world.resolvedFeatureIds.includes(feature.id));
    const back=advanceSpatialDungeonPartyStep([after],once.world,seed,2,
      new Set([hero.id]),{tacticalStep:at});
    const again=advanceSpatialDungeonPartyStep([back.ticks[0].adventurer],back.world,seed,2,
      new Set([hero.id]),{tacticalStep:feature});
    assert.equal(again.ticks[0].gainedLoot,0);
    assert.deepEqual(again.ticks[0].adventurer.inventory.finds,after.inventory.finds);
  }
});

test("used equipment requires explicit dock acceptance and transfers actual stock and gold",()=>{
  const base=stockedHero(),id=base.adventurers[0].id;
  const state:GameState={...base,adventurers:base.adventurers.map(h=>h.id===id?
    {...h,inventory:{...h.inventory,finds:{"iron-sword":1}}}:h)};
  assert.equal(availableUsedGear(state,id)[0].price,4);
  assert.equal(wantsUsedGearVisit(state,id),true);
  assert.equal(wantsChestBuyback(state,id),false);
  assert.strictEqual(buybackAtChest(state,id,BUYBACK_DOCK),state);
  assert.strictEqual(acceptUsedGearAtChest(state,id,"iron-sword",{x:999,z:999}),state);
  const closed={...state,buybackChestOpen:false};
  assert.strictEqual(acceptUsedGearAtChest(closed,id,"iron-sword",BUYBACK_DOCK),closed);
  const after=acceptUsedGearAtChest(state,id,"iron-sword",BUYBACK_DOCK);
  assert.equal(after.shopEconomy.balance,state.shopEconomy.balance-4);
  assert.equal(after.shopEconomy.bag["iron-sword"],state.shopEconomy.bag["iron-sword"]+1);
  assert.equal(after.adventurers[0].gold,state.adventurers[0].gold+4);
  assert.equal(after.adventurers[0].inventory.finds?.["iron-sword"],undefined);
  assert.strictEqual(acceptUsedGearAtChest(after,id,"iron-sword",BUYBACK_DOCK),after);
  assert.equal(wantsUsedGearVisit(after,id),false);
  assert.deepEqual(parseSave(serializeSave(after)),after);
});

test("a real dungeon upgrade keeps the old owned weapon and respects bounded carried finds",()=>{
  const base=createGameState(7351).adventurers[0];
  const hero={...base,role:"tank" as const,equipment:{weapon:"Iron Sword",armor:null}};
  const upgraded=distributeDungeonFinds([hero],["forged-sword-shield"],"upgrade",0)[0];
  assert.equal(upgraded.equipment.weapon,"Forged Sword & Shield");
  assert.equal(upgraded.inventory.finds?.["iron-sword"],1);
  assert.equal(hero.inventory.finds,undefined);
  const full={...hero,inventory:{...hero.inventory,finds:{"iron-ore":1000}}};
  assert.deepEqual(distributeDungeonFinds([full],["forged-sword-shield"],"upgrade",0),[full]);
});

test("the automatic budget protects real cash and is rechecked at the dock",()=>{
  const base=stockedHero(),id=base.adventurers[0].id;
  const store=new GameStore({...base,shopEconomy:{...base.shopEconomy,balance:13}});
  assert.equal(wantsChestBuyback(store.state,id),true);
  assert(store.setBuybackReserve(12));
  assert.equal(store.buybackAtChest(id,BUYBACK_DOCK),false);
  for(const amount of [-1,0.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])
    assert.equal(store.setBuybackReserve(amount),false);
  assert.equal(store.state.shopEconomy.buybackReserve,12);
  assert(store.setBuybackReserve(10));
  assert(store.buybackAtChest(id,BUYBACK_DOCK));
  assert.equal(store.state.shopEconomy.balance,11);
  assert.deepEqual(store.state.adventurers[0].inventory.finds,{"iron-ore":1,coal:1});
  assert.deepEqual(parseSave(serializeSave(store.state)),store.state);
  assert.throws(()=>serializeSave({...base,shopEconomy:{...base.shopEconomy,buybackReserve:-1}}));
});

test("relic and materials share a single budget, with no transfer below the floor",()=>{
  const base=stockedHero(),heroId=base.adventurers[0].id;
  const ready=(balance:number):GameState=>({...base,shopEconomy:{...base.shopEconomy,balance},
    uniqueRelics:[{id:"surveyor-plan",status:"carried",heroId,foundDay:1}]});
  const blocked=buybackAtChest(ready(21),heroId,BUYBACK_DOCK);
  assert.equal(blocked.uniqueRelics![0].status,"carried");
  assert.equal(blocked.shopEconomy.balance,15);
  for(const balance of [22,24]){
    const after=buybackAtChest(ready(balance),heroId,BUYBACK_DOCK);
    assert.equal(after.uniqueRelics![0].status,"purchased");
    assert.equal(after.shopEconomy.balance,10);
    assert.equal(after.shopEconomy.materialStorage["iron-ore"],(balance-22)/2);
    assert.equal(after.adventurers[0].gold,base.adventurers[0].gold+balance-10);
  }
});

test("stranded v63 shops can turn real materials into five bread without XP or revenue",()=>{
  for(const [seed,ore,coal] of [[42,12,3],[7351,8,7]]){
    const base=createGameState(seed);
    const stuck={...base,galvikXpTenths:496,shopEconomy:{...base.shopEconomy,balance:0,
      bag:{...base.shopEconomy.bag,bread:0,"healing-herb":0},
      materialStorage:{"iron-ore":ore,coal,"ghoul-leather":7}}};
    const store=new GameStore(parseSave(serializeSave(stuck)));
    assert.equal(store.state.shopEconomy.buybackReserve,undefined);
    assert.match(store.purchase("bread",1,1),/Not enough gold/);
    const before=store.state;
    for(const n of [0,1.2,-1,NaN,8])assert.equal(store.sellStoredMaterial("ghoul-leather",n),false);
    assert.equal(store.sellStoredMaterial("coal",coal+1),false);
    assert.equal(store.state,before);
    assert(store.sellStoredMaterial("ghoul-leather",5));
    assert.equal(store.sellStoredMaterial("iron-ore",1),false);
    assert.equal(store.state.shopEconomy.materialStorage["ghoul-leather"],2);
    assert.equal(store.state.shopEconomy.balance,10);
    assert.equal(store.state.events,before.events);
    assert.equal(store.state.shopEconomy.dailySales,before.shopEconomy.dailySales);
    assert.match(store.purchase("bread",5,2),/Bought 5 Waybread/);
    assert.equal(store.state.shopEconomy.balance,0);
    assert.equal(store.state.shopEconomy.bag.bread,5);
    assert.equal(store.state.galvikXpTenths,496);
    assert.deepEqual(parseSave(serializeSave(store.state)),store.state);
  }
});
