import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {galvikLevel,galvikProgress,galvikUnlockBlock,formatGalvikXp,awardGalvikXp} from "../../src/game/galvikProgression.ts";
import {craftAtCellarForge} from "../../src/game/cellarForge.ts";
import {buybackAtChest} from "../../src/game/dungeonBuyback.ts";
import {BUYBACK_DOCK} from "../../src/game/buybackChestPlacement.ts";
import {cartTotal,payReservedShopCart} from "../../src/game/shopCarts.ts";
import {createStockedShopState} from "./shopFixtures.ts";
import {reserveWantedItems} from "./physicalCheckoutFixture.ts";
import {projectShopRewards} from "../../src/game/shopRewardProjection.ts";
import {createSave,parseSave,serializeSave} from "../../src/game/campaignSave.ts";
import {createDevSession} from "../../src/game/devSession.ts";

test("one level table defines every unlock boundary and the next five milestones",()=>{
  const base=createGameState(7351);
  assert.equal(base.galvikXpTenths,0);
  assert.deepEqual(galvikProgress(base).upcoming.map(m=>m.level),[2,3,4,5,6]);
  for(const [feature,xp,level] of [["wall",200,2],["forge",600,3],["fishing",1200,4],["water",2100,5],["graveyard",2100,5],["light",3300,6]] as const){
    const below={...base,galvikXpTenths:xp-1},exact={...base,galvikXpTenths:xp};
    assert.match(galvikUnlockBlock(below,feature)!,new RegExp("level "+level));
    assert.equal(galvikUnlockBlock(exact,feature),null);
    assert.equal(galvikLevel(exact),level);
    assert.equal(galvikUnlockBlock(createDevSession(),feature),null);
  }
  assert.equal(galvikProgress({...base,galvikXpTenths:5000}).target,null);
  assert.equal(formatGalvikXp(207),"20.7");
  assert.equal(awardGalvikXp({...base,galvikXpTenths:Number.MAX_SAFE_INTEGER-1},100),Number.MAX_SAFE_INTEGER);
});

test("real paid checkout grants value based XP once; Tettel pays half XP, not half gold",()=>{
  const base=createStockedShopState(7351);
  const hero=base.adventurers[0],id=hero.id;
  const ready={...base,galvikXpTenths:199,adventurers:base.adventurers.map(h=>h.id===id?{
    ...h,status:"at-shop" as const,floor:"shop" as const,gold:100,health:Math.max(1,h.health-20),
    inventory:{...h.inventory,bread:0,healing:0},equipment:{weapon:null,armor:null}}:h)};
  const {state:held,cart}=reserveWantedItems(ready,id),value=cartTotal(cart);
  assert.equal(held.galvikXpTenths,199);
  for(const employee of [undefined,"Tettel"]){
    const paid=payReservedShopCart(held,id,true,employee).state;
    const gain=value*(employee?5:10);
    assert.equal(paid.galvikXpTenths,199+gain);
    assert.equal(payReservedShopCart(paid,id).state,paid);
    const rewards=projectShopRewards(held,paid,employee?"employee":"checkout");
    assert.deepEqual(rewards[0].tokens.filter(t=>t.kind==="xp"||t.kind==="level"),[
      {kind:"xp",amount:gain/10},{kind:"level",amount:2}]);
    assert.deepEqual(projectShopRewards(held,paid,"restore"),[]);
    assert.deepEqual(parseSave(serializeSave(paid)),paid);
  }
});

test("real material intake earns fractional XP, failed buybacks cannot earn anything",()=>{
  const base=createGameState(7351),hero=base.adventurers.find(h=>h.status==="at-shop"&&h.floor==="shop")!;
  const ready={...base,adventurers:base.adventurers.map(h=>h.id===hero.id?{...h,inventory:{...h.inventory,finds:{"iron-ore":1,coal:1}}}:h)};
  const paid=buybackAtChest(ready,hero.id,BUYBACK_DOCK);
  assert.notEqual(paid,ready);
  const expense=ready.shopEconomy.balance-paid.shopEconomy.balance;
  assert.equal(paid.galvikXpTenths,expense*2);
  assert.equal(buybackAtChest(paid,hero.id,BUYBACK_DOCK),paid);
  assert.equal(projectShopRewards(ready,paid,"buyback")[0].tokens.find(t=>t.kind==="xp")?.amount,expense/5);
});

test("unlocked crafts and landed catches award only after valid commits, failed gates are inert",()=>{
  const base=createGameState(7351);
  const stocked={...base,shopEconomy:{...base.shopEconomy,materialStorage:{"iron-ore":1,coal:1,"ghoul-leather":0}}};
  assert.equal(craftAtCellarForge(stocked,"forged-staff").state,stocked);
  const workshop={...stocked,galvikXpTenths:600};
  for(const [quality,hand,award] of [[undefined,false,30],[undefined,true,40],["Fine",true,60],["Superior",true,80],["Masterwork",true,100]] as const){
    const forged=craftAtCellarForge(workshop,"forged-staff",quality,hand).state;
    assert.equal(forged.galvikXpTenths,600+award);
    assert.equal(craftAtCellarForge(forged,"forged-staff").state,forged);
  }
  const store=new GameStore(base);store.enableLiveDungeon();
  const locked=store.state;
  assert.match(store.recordCellarCatch(),/level 4/);
  assert.match(store.castWallbreaker(1,"crypt-shortcut"),/level 2/);
  assert.match(store.dispatchCorpseRecovery("unknown"),/level 5/);
  assert.match(store.castTerrain(2,"water",{x:9,z:4},true).message,/level 5/);
  assert.match(store.castTerrain(3,"light",{x:12,z:10},false).message,/level 6/);
  assert.equal(store.state,locked);
  store.purchase("bread",1,1);
  assert.equal(store.state.galvikXpTenths,0);
  store.restore({...store.state,galvikXpTenths:1200});
  store.recordCellarCatch();
  assert.equal(store.state.galvikXpTenths,1230);
  assert.equal(projectShopRewards({...store.state,galvikXpTenths:1200,cellarFishCaught:0},store.state,"fish")[0].tokens.at(-1)?.amount,3);
});

test("v63 strictly validates merchant XP and rejects old checkpoints",()=>{
  const base=createGameState(7351),save=createSave(base);
  assert.throws(()=>parseSave(JSON.stringify({...save,simulationVersion:62})),/incompatible/);
  for(const value of [-1,1.2,"20",undefined,Number.MAX_SAFE_INTEGER+1]){
    assert.throws(()=>parseSave(JSON.stringify({...save,payload:{...save.payload,galvikXpTenths:value}})),/galvikXpTenths/);
  }
});
