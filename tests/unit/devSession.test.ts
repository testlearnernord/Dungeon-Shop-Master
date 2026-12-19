import {test} from "node:test";
import assert from "node:assert/strict";
import {createDevSession} from "../../src/game/devSession.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {manaAvailable} from "../../src/game/galvikPowers.ts";
import {createSave,serializeSave,parseSave} from "../../src/game/campaignSave.ts";
import {bagCapacity,bagCapacityLabel} from "../../src/game/economy.ts";

test("dev shop starts stocked, permits overflow, removes stock and crafts with real costs",()=>{
  const store=new GameStore(createDevSession());
  const e=store.state.shopEconomy;
  assert.equal(e.slots.length,8);
  assert.ok(e.slots.every(s=>s.itemId&&s.quantity===s.capacity));
  assert.equal(bagCapacityLabel(store.state),"∞");
  assert.ok(Object.values(e.bag).reduce((a,b)=>a+b,0)>24);
  store.purchase("bread",50,1);
  assert.equal(store.state.shopEconomy.bag.bread,e.bag.bread+50);
  assert.equal(store.state.shopEconomy.balance,9900);
  store.transfer(e.slots[0].id,"bread","remove",5);
  assert.equal(store.state.shopEconomy.bag.bread,e.bag.bread+55);
  store.craftAtForge("forged-spear");
  assert.equal(store.state.shopEconomy.bag["forged-spear"],1);
  assert.equal(store.state.shopEconomy.materialStorage.coal,99);
  store.refillDevResources();
  assert.equal(store.state.shopEconomy.materialStorage.coal,100);
  assert.equal(store.state.shopEconomy.balance,10000);
  assert.equal(store.state.shopEconomy.bag["forged-spear"],1);
});

test("dev mana stays full through repeated real casts, invalid actions stay blocked",()=>{
  const store=new GameStore(createDevSession());
  store.enableLiveDungeon();
  store.advanceWorldTime(50);
  const mana=manaAvailable(store.state);
  for(let i=0;i<15;i++){
    const p={x:12,z:10};
    assert.equal(store.castTerrain(3,"light",p,false).action,"light-kindled");
    assert.equal(store.castTerrain(3,"light",p,true).action,"light-extinguished");
  }
  assert.equal(manaAvailable(store.state),mana);
  assert.equal(store.state.galvik.spent,0);
  const before=store.state;
  assert.equal(store.castTerrain(3,"light",{x:0,z:0},false).action,undefined);
  assert.equal(store.state,before);
});

test("dev flag cannot enter a normal save or bypass normal limits",()=>{
  const normal=new GameStore(),initial=normal.state;
  normal.refillDevResources();
  assert.equal(normal.state,initial);
  assert.equal(bagCapacity(initial),24);
  assert.equal(normal.purchase("bread",25,1),"Not enough gold.");
  const flagged={...initial,devMode:true as const};
  assert.throws(()=>serializeSave(flagged),/devMode/);
  assert.throws(()=>createSave(createDevSession()));
  const envelope=createSave(initial);
  assert.throws(()=>parseSave(JSON.stringify({...envelope,payload:flagged})),/devMode/);
  assert.deepEqual(parseSave(serializeSave(initial)),initial);
});
