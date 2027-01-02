import test from "node:test";
import assert from "node:assert/strict";
import {journeyAt,IMPACT,DROP,ARRIVAL,GRIP,SHOP_BLINK,RESCUE_END,rescueBeat} from "../../src/game/escapeJourney.ts";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";

test("the seven visits keep their order through reload and wrap to the three doors",()=>{
  const state=createGameState(7351);
  let store=new GameStore({...state,shopClosed:true});
  for(const [index,name] of ["choices","leash","daylight","trapdoor","ferry","wake","market","choices"].entries()){
    assert.equal(journeyAt(store.beginEscape()),name);
    assert.deepEqual(store.state,{...state,shopClosed:true,escapeAttempts:index+1});
    store=new GameStore(parseSave(JSON.stringify(createSave(store.state))));
  }
});

test("impact and blinks separate the entrance, retrieval and shop at different frame rates",()=>{
  assert.equal(rescueBeat(.15).drop,0);
  assert.equal(rescueBeat(IMPACT).blackout,1);
  assert.equal(rescueBeat(IMPACT+1).drop,DROP+1.4);
  assert(DROP>=35&&IMPACT>3);
  assert.equal(rescueBeat(IMPACT+2.7).phase,"blackout");
  assert.equal(rescueBeat(IMPACT+4).phase,"entrance");
  assert.equal(rescueBeat(ARRIVAL+1).phase,"arrival");
  assert.equal(rescueBeat(GRIP+1).phase,"drag");
  assert.equal(rescueBeat(SHOP_BLINK+1).phase,"shop");
  for(const fps of [10,30,60,144]){
    const phases=new Set<string>();
    for(let i=0;i<fps*(RESCUE_END+1);i++){
      const frame=rescueBeat(i/fps);
      assert(frame.blackout>=0&&frame.blackout<=1);
      if(frame.blackout<.2)phases.add(frame.phase);
      if(frame.done)assert.equal(frame.blackout,1);
    }
    assert.deepEqual([...phases],["fall","entrance","arrival","drag","shop"]);
  }
  assert(rescueBeat(RESCUE_END).done);
});
