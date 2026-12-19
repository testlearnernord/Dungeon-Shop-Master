import {test} from "node:test";
import assert from "node:assert/strict";
import {GameStore} from "../../src/game/gameStore.ts";
import {createGameState} from "../../src/game/gameState.ts";
import {applyGalleryTreatment} from "./gallery-preparation-audit.mjs";

function setup(seed){
  const store=new GameStore(createGameState(seed));
  store.enableLiveDungeon();
  return store;
}
test("matched treatment casts real local lights without editing hero or merchant inventories",()=>{
  for(const seed of [0,1,42,7351]){
    const passive=setup(seed),active=setup(seed),initial=passive.state;
    const a=applyGalleryTreatment(passive,"passive"),b=applyGalleryTreatment(active,"kindle-shortcut");
    assert.equal(passive.state,initial);
    assert.equal(a.manaBefore,a.manaAfter);
    assert.equal(a.casts.length,0);
    assert.equal(a.darkRouteCellsBefore,b.darkRouteCellsBefore);
    assert.equal(b.darkRouteCellsAfter,0);
    assert.equal(b.casts.length,3);
    assert.equal(b.manaBefore-b.manaAfter,b.casts.reduce((n,c)=>n+c.cost,0));
    assert.deepEqual(active.state.adventurers,passive.state.adventurers);
    assert.deepEqual(active.state.shopEconomy,passive.state.shopEconomy);
    assert.equal(active.state.worldClock.tick,passive.state.worldClock.tick);
  }
});
test("unknown treatment fails instead of silently reporting a passive run",()=>{
  assert.throws(()=>applyGalleryTreatment(setup(42),"typo"),/Unknown gallery treatment/);
});
