import test from "node:test";
import assert from "node:assert/strict";
import {journeyAt,IMPACT,DROP,rescueBeat} from "../../src/game/escapeJourney.ts";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";

test("the first three visits keep their order and the next three resume after reload",()=>{
  const state=createGameState(7351);
  let store=new GameStore({...state,shopClosed:true});
  for(const [index,name] of ["choices","leash","daylight","trapdoor","ferry","wake","choices"].entries()){
    assert.equal(journeyAt(store.beginEscape()),name);
    assert.deepEqual(store.state,{...state,shopClosed:true,escapeAttempts:index+1});
    store=new GameStore(parseSave(JSON.stringify(createSave(store.state))));
  }
});

test("impact and blinks separate the entrance, retrieval and shop at different frame rates",()=>{
  assert.equal(rescueBeat(.15).drop,0);
  assert.equal(rescueBeat(IMPACT).blackout,1);
  assert.equal(rescueBeat(IMPACT+1).drop,DROP+1.35);
  for(const fps of [10,30,60,144]){
    const phases=new Set<string>();
    for(let i=0;i<fps*12;i++){
      const frame=rescueBeat(i/fps);
      assert(frame.blackout>=0&&frame.blackout<=1);
      if(frame.blackout<.2)phases.add(frame.phase);
      if(frame.done)assert.equal(frame.blackout,1);
    }
    assert.deepEqual([...phases],["fall","entrance","drag","shop"]);
  }
  assert(rescueBeat(12).done);
});
