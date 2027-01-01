import assert from "node:assert/strict";
import test from "node:test";
import {GameStore} from "../../src/game/gameStore.ts";
import {createGameState,advanceDay,SIMULATION_VERSION,type GameState} from "../../src/game/gameState.ts";
import {createEmptyShelfSlots} from "../../src/game/economy.ts";
import {nextShelfId,replaceShelfPlacement,MAX_SHOP_SHELVES} from "../../src/game/shopLayout.ts";
import {SHELF_SLOT_COUNT,shelfServicePoint} from "../../src/game/furnitureRegistry.ts";
import {createShopRoomGeometry,excavateShopRoomCell,type ShopRoomGeometry} from "../../src/game/shopRoomGeometry.ts";
import {shopServiceReachabilityProblem} from "../../src/game/shopServiceReachability.ts";
import {createShopRoutePlanner,pathToShelfAccess,pathToShopGoal,isObstructed} from "../../src/game/shopperNavigation.ts";
import {forecastShoppingIntents} from "../../src/game/shopperIntents.ts";
import {payWantedItems} from "./physicalCheckoutFixture.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {shopPortalServicePoint} from "../../src/game/shopPortal.ts";
import {surveyorPlanSource,claimSurveyorPlan} from "../../src/game/dungeonDiscovery.ts";
import {generateExpeditionLayout,dungeonNeighbors,dungeonShortestPath} from "../../src/game/dungeonLayout.ts";
import {advanceSpatialDungeonPartyStep,emptySpatialDungeonWorld} from "../../src/game/spatialDungeonExploration.ts";
import {buybackAtChest} from "../../src/game/dungeonBuyback.ts";
import {BUYBACK_DOCK} from "../../src/game/buybackChestPlacement.ts";

const origin=shopPortalServicePoint("entering");

/** Build a legal expanded-shop fixture from the real discovery source and
 * paid buyback. Only the test's initial dungeon positioning is arranged;
 * no synthetic discovery receipt or bypass of the expansion guard. */
function unlockedCampaign(seed=7351):GameState{
  const state=createGameState(seed),source=surveyorPlanSource(seed);
  const layout=generateExpeditionLayout(seed,source.floor);
  const feature=layout.features.find(f=>f.id===source.siteId)!;
  const at=dungeonNeighbors(layout,feature).find(p=>!layout.features.some(f=>f.x===p.x&&f.z===p.z))!;
  assert(at);
  const party=state.adventurers.slice(0,2).map(h=>({...h,status:"exploring" as const,
    floor:source.floor,shopStayDays:0}));
  const world={...emptySpatialDungeonWorld(),heroes:party.map(h=>({
    heroId:h.id,x:at.x,z:at.z,
    visited:[...new Set(dungeonShortestPath(layout,layout.entrance,at)
      .map(p=>p.z*layout.width+p.x).concat(layout.entrance.z*layout.width+layout.entrance.x,at.z*layout.width+at.x))],
  }))};
  const result=advanceSpatialDungeonPartyStep(party,world,seed,1,
    new Set(party.map(h=>h.id)),{tacticalStep:feature});
  const plan=claimSurveyorPlan(null,seed,1,result,party);
  assert(plan);
  // Arrange the returning seller at the shop for this commerce/furniture
  // fixture; the dedicated discovery tests cover the source ownership.
  const atShop:GameState={...state,shopEconomy:{...state.shopEconomy,balance:22},uniqueRelics:[{id:"surveyor-plan",status:plan.status,heroId:plan.heroId,foundDay:plan.foundDay,cycle:plan.cycle}],
    dungeonWorlds:[{floor:source.floor,world:{...result.world,heroes:[]}}],
    adventurers:state.adventurers.map(h=>h.id===plan.heroId?
      {...h,status:"at-shop",floor:"shop",inventory:{...h.inventory,finds:{}}}:h)};
  const purchased=buybackAtChest(atShop,plan.heroId,BUYBACK_DOCK);
  assert.equal(purchased.uniqueRelics?.find(r=>r.id==="surveyor-plan")?.status,"purchased");
  const store=new GameStore(purchased);
  for(const tier of [1,2,3])assert.equal(store.unlockShopExpansion(tier),"Shop expansion unlocked.");
  assert.deepEqual(parseSave(JSON.stringify(createSave(store.state))),store.state);
  return store.state;
}
function openWing():ShopRoomGeometry{
  let room:ShopRoomGeometry={...createShopRoomGeometry(),expansionTier:3};
  for(let x=8;x<=13;x++)for(let z=-5;z<=5;z++){
    const cut=excavateShopRoomCell(room,{x,z});
    assert(cut.ok,"mining must open "+x+","+z);
    room=cut.room;
  }
  return room;
}
const first={id:"shelf-1" as const,x:11,z:0,rotation:2 as const};

test("new-game shop starts with NO fixed shelves, no display stock and a usable four-slot N blueprint",()=>{
  const state=createGameState(7351),store=new GameStore(state);
  assert.equal(state.simulationVersion,SIMULATION_VERSION);
  assert.deepEqual(state.shopLayout.shelves,[]);
  assert.deepEqual(state.shopEconomy.slots,[]);
  assert.equal(nextShelfId(state.shopLayout),"shelf-1");
  assert.equal(SHELF_SLOT_COUNT,4);
  assert(state.shopEconomy.bag.bread>0,"real starter inventory remains in the bag");
  assert.deepEqual(parseSave(JSON.stringify(createSave(state))),state);
  const placement={id:"shelf-1" as const,x:-7,z:0,rotation:0 as const};
  assert.equal(store.previewFurniturePlacement(placement),null);
  assert.strictEqual(store.state,state,"preview cannot manufacture shelves");
  assert.equal(store.placeFurniture(placement),"Shelf placement saved.");
  assert.deepEqual(store.state.shopEconomy.slots,createEmptyShelfSlots("shelf-1"));
  assert.equal(store.state.shopLayout.shelves.length,1);
  assert.equal(nextShelfId(store.state.shopLayout),"shelf-2");
  assert.deepEqual(parseSave(JSON.stringify(createSave(store.state))),store.state);
});

test("first built shelf in a real mined wing has four empty, stable slots and movable stock",()=>{
  const room=openWing(),initial=unlockedCampaign();
  const store=new GameStore({...initial,shopRoom:room});
  assert.equal(store.previewFurniturePlacement(first),null);
  assert.equal(store.placeFurniture(first),"Shelf placement saved.");
  const state=store.state;
  assert.deepEqual(state.shopLayout.shelves,[first]);
  assert.deepEqual(state.shopEconomy.slots,createEmptyShelfSlots("shelf-1"));
  assert.deepEqual(state.shopEconomy.bag,initial.shopEconomy.bag);
  assert.equal(state.shopEconomy.balance,initial.shopEconomy.balance);
  assert.deepEqual(state.shopCarts,initial.shopCarts);
  assert.equal(shopServiceReachabilityProblem(state.shopLayout,room),null);
  for(let slot=0;slot<SHELF_SLOT_COUNT;slot++){
    const dest=shelfServicePoint(first,slot);
    assert(!isObstructed(dest,state.shopLayout,room));
    assert(pathToShelfAccess(origin,state.shopLayout,first.id,slot,room));
    assert(pathToShopGoal(dest,{x:0,z:0},state.shopLayout,room));
  }
  const moved={...first,x:11.25};
  assert.equal(store.previewFurniturePlacement(moved),null);
  assert.equal(store.placeFurniture(moved),"Shelf placement saved.");
  assert.deepEqual(store.state.shopEconomy.slots,state.shopEconomy.slots,
    "moving furniture preserves IDs, goods and quantities");
  const saved=parseSave(JSON.stringify(createSave(store.state)));
  assert.deepEqual(saved.shopLayout,store.state.shopLayout);
  assert.deepEqual(saved.shopEconomy.slots,store.state.shopEconomy.slots);
});

test("buying from newly constructed shelf drives forecast, sale and day simulation",()=>{
  const base=unlockedCampaign(),room=openWing();
  const store=new GameStore({...base,shopRoom:room,
    adventurers:base.adventurers.map((hero,index)=>index===0
      ?{...hero,status:"at-shop" as const,floor:"shop" as const,
        gold:100,inventory:{...hero.inventory,bread:0,healing:0}}
      :{...hero,status:"exploring" as const,floor:4 as const,shopStayDays:0}),
  });
  assert.equal(store.placeFurniture(first),"Shelf placement saved.");
  assert.equal(store.transfer("shelf-1-slot-2","bread","stock"),"Placed Waybread.");
  const plan=forecastShoppingIntents(store.state).get(store.state.adventurers[0].id);
  assert(plan?.items.some(item=>item.slotId==="shelf-1-slot-2"));
  const before=store.state;
  const paid=payWantedItems(before,before.adventurers[0].id);
  assert(paid.events.some(event=>event.type==="sale"&&event.saleChannel==="manual"&&
    event.id.includes(":sale:shelf-1-slot-2:manual")));
  assert.equal(paid.held.shopEconomy.balance,before.shopEconomy.balance);
  assert.equal(paid.state.shopEconomy.balance,before.shopEconomy.balance+4);
  assert.equal(paid.state.shopEconomy.slots.find(s=>s.id==="shelf-1-slot-2")?.quantity,0);
  const dawn=advanceDay(paid.state).state;
  assert.equal(dawn.shopEconomy.slots.length,4);
  assert(parseSave(JSON.stringify(createSave(dawn)))
    .shopEconomy.slots.some(slot=>slot.id==="shelf-1-slot-2"&&slot.quantity===0));
});

test("invalid new shelves are atomic and strict persistence rejects any orphan, missing or duplicate slots",()=>{
  const initial=createGameState(),store=new GameStore(initial);
  assert.equal(store.placeFurniture({id:"shelf-4",x:0,z:0,rotation:0}),
    "Only the next unused shelf can be built.");
  assert.strictEqual(store.state,initial);
  assert.notEqual(store.placeFurniture(first),"Shelf placement saved.",
    "a new shelf cannot be built inside unmined rock");
  assert.strictEqual(store.state,initial);
  const room=openWing(),built=new GameStore({...unlockedCampaign(initial.seed),shopRoom:room});
  assert.equal(built.placeFurniture(first),"Shelf placement saved.");
  const valid=createSave(built.state),clone=()=>structuredClone(valid);
  const missing=clone();
  missing.payload.shopEconomy.slots.pop();
  assert.throws(()=>parseSave(JSON.stringify(missing)),/four slots per placed shelf/);
  const orphan=clone();
  orphan.payload.shopEconomy.slots[0].shelfId="shelf-9";
  assert.throws(()=>parseSave(JSON.stringify(orphan)),/invalid slot ID/);
  const duplicate=clone();
  duplicate.payload.shopLayout.shelves.push({...duplicate.payload.shopLayout.shelves[0]});
  assert.throws(()=>parseSave(JSON.stringify(duplicate)),/unique|contiguous|ordered/);
  const invalid=replaceShelfPlacement(built.state.shopLayout,
    {id:"shelf-5",x:12,z:0,rotation:2},room);
  assert.strictEqual(invalid.layout,built.state.shopLayout);
  assert.equal(nextShelfId({shelves:Array.from({length:MAX_SHOP_SHELVES},
    (_,i)=>({id:`shelf-${i+1}` as `shelf-${number}`,x:0,z:0,rotation:0 as const}))}),null);
});

test("three deliberately built shelves use the same real mined-floor routes after rearranging",()=>{
  const room=openWing(),base=unlockedCampaign();
  const store=new GameStore({...base,shopRoom:room});
  const startShelves=[
    {id:"shelf-1" as const,x:-7,z:0,rotation:0 as const},
    {id:"shelf-2" as const,x:7,z:0,rotation:2 as const},
    {id:"shelf-3" as const,x:11,z:0,rotation:2 as const},
  ];
  for(const pose of startShelves)
    assert.equal(store.placeFurniture(pose),"Shelf placement saved.");
  assert.equal(store.state.shopEconomy.slots.length,3*SHELF_SLOT_COUNT);
  const layout=store.state.shopLayout,batch=createShopRoutePlanner(layout,room);
  const gateways=[shopPortalServicePoint("entering"),shopPortalServicePoint("leaving")];
  for(const shelf of layout.shelves)for(let slot=0;slot<SHELF_SLOT_COUNT;slot++){
    const target=shelfServicePoint(shelf,slot);
    for(const gate of gateways)
      assert.deepEqual(batch(gate,target),pathToShopGoal(gate,target,layout,room));
  }
  const changed={...startShelves[2],x:11.25};
  assert.equal(store.placeFurniture(changed),"Shelf placement saved.");
  const latest=createShopRoutePlanner(store.state.shopLayout,room);
  const goal=shelfServicePoint(changed,2);
  assert.deepEqual(latest(origin,goal),
    pathToShopGoal(origin,goal,store.state.shopLayout,room));
  assert.equal(shopServiceReachabilityProblem(store.state.shopLayout,room),null);
});
