import test from "node:test";
import assert from "node:assert/strict";
import {homeSpeech,homeLines,cartBeat,CART_VOICE,journeyAt,hatchFall,wellFall,IMPACT,DROP,ARRIVAL,GRIP,SHOP_BLINK,RESCUE_END,rescueBeat} from "../../src/game/escapeJourney.ts";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";

test("the twenty visits keep their order through reload and wrap to the three doors",()=>{
  const state=createGameState(7351);
  let store=new GameStore({...state,shopClosed:true});
  for(const [index,name] of ["choices","leash","daylight","trapdoor","ferry","wake","market","table","retirement","replacement","stairs","lastCustomer","mimic","well","boot","penny","ghoul","glass","credits","home","choices"].entries()){
    assert.equal(journeyAt(store.beginEscape()),name);
    assert.deepEqual(store.state,{...state,shopClosed:true,escapeAttempts:index+1});
    store=new GameStore(parseSave(JSON.stringify(createSave(store.state))));
  }
});

test("the hatch and well share gravity and clamp at their own contact frames",()=>{
  for(const clock of [hatchFall,wellFall]){
    assert.equal(clock.sample(clock.release).depth,0);
    assert.equal(clock.sample(clock.release+1).drop,9.81/2);
    assert.equal(clock.sample(clock.impact-.001).landed,false);
    for(const t of [clock.impact,clock.impact+.12,100])
      assert.deepEqual(clock.sample(t),{drop:clock.travel,depth:1,landed:true});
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

test("only completed visits leave rare keepsakes, independent of simulation and reloads",()=>{
  const state=createGameState(7351);
  const visits=new GameStore(state);
  for(let i=0;i<80;i++){
    visits.beginEscape();
    const before=visits.state;
    const earned=i===26?1:i===68?2:0;
    visits.finishEscape();
    visits.finishEscape();
    assert.deepEqual(visits.state,earned?{...before,escapeKeepsakes:(before.escapeKeepsakes??0)|earned}:before);
    assert.deepEqual(parseSave(JSON.stringify(createSave(visits.state))),visits.state);
  }
  assert.equal(visits.state.escapeKeepsakes,3);
  const skip=new GameStore({...state,escapeAttempts:26});
  assert.equal(journeyAt(skip.beginEscape()),"market");
  skip.beginEscape();
  skip.finishEscape();
  assert.equal(skip.state.escapeKeepsakes,undefined);
  for(const escapeKeepsakes of [-1,.5,4])assert.throws(()=>createSave({...state,escapeKeepsakes}));
});

test("the cart wakes before speech, leaves a pause, then reveals Tettel before the cut",()=>{
  assert.equal(cartBeat(1).blackout,1);
  assert(cartBeat(4.79).blackout>cartBeat(4.79,true).blackout);
  assert.equal(cartBeat(7).blackout,0);
  assert.equal(cartBeat(CART_VOICE).caption,"");
  assert(cartBeat(CART_VOICE+1.28).jaw>.4);
  assert.equal(cartBeat(CART_VOICE+1.77).jaw,0);
  assert.match(cartBeat(CART_VOICE+2.6).caption,/finally awake/);
  assert.equal(cartBeat(15.8).change,0);
  assert.equal(cartBeat(17).phase,"grin");
  assert.equal(cartBeat(17).caption,"");
  assert.equal(cartBeat(18).change,1);
  assert.equal(cartBeat(18.9,true).blackout,0);
  assert.equal(cartBeat(19.9).blackout,1);
  assert.equal(cartBeat(20).done,true);
});

test("the companion speaks only her part and lets the portrait have the last word",()=>{
  for(const name of Object.keys(homeLines) as Array<keyof typeof homeLines>){
    let previous=0;
    for(const [a,b,her,words] of homeLines[name]){
      assert(a>previous&&b>a);
      const speech=homeSpeech(name,(a+b)/2);
      assert.equal(speech.jaw>0,her);
      assert.equal(speech.speechTime,her?(a+b)/2-a:undefined);
      assert.equal(homeSpeech(name,a).speechTime,her?0:undefined);
      assert.equal(speech.caption,(her?"":"Galvik: ")+words);
      assert.deepEqual(homeSpeech(name,b),{caption:"",jaw:0});
      previous=b;
    }
  }
  assert.match(homeSpeech("tomorrow",1.3).caption,/I’d like that/);
});
