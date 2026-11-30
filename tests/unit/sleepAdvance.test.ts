import assert from "node:assert/strict";
import test from "node:test";
import {advanceSleepSlice} from "../../src/game/sleepAdvance.ts";
import {advancePhysicalShopWorldTicks} from "../../src/game/shopWorldAdvance.ts";

test("sleep uses identical interleaved ordinary ticks under different slice budgets",()=>{
  function run(sleep:boolean){
    let tick=100,time=0;
    const history:string[]=[];
    const step=()=>advancePhysicalShopWorldTicks(1,()=>tick,
      ()=>{tick++;history.push("world:"+tick);},
      ()=>{history.push("npc:"+tick,"exit:"+tick,"employee:"+tick);});
    if(sleep)while(tick<147)advanceSleepSlice(()=>tick,147,step,()=>time++,4,7);
    else while(tick<147)step();
    return {tick,history};
  }
  assert.deepEqual(run(true),run(false));
});
test("each sleep slice yields at its count or time budget, with no dawn overshoot",()=>{
  let tick=0;
  assert.equal(advanceSleepSlice(()=>tick,100,()=>tick++,()=>0,12,8),8);
  let time=0;
  assert.equal(advanceSleepSlice(()=>tick,100,()=>tick++,()=>time++,3,8),3);
  assert.equal(advanceSleepSlice(()=>tick,12,()=>tick++,()=>0),1);
  assert.equal(advanceSleepSlice(()=>tick,12,()=>tick++,()=>0),0);
  assert.throws(()=>advanceSleepSlice(()=>tick,20,()=>{},()=>0),/exactly one/);
  assert.throws(()=>advanceSleepSlice(()=>tick,11,()=>tick++,()=>0),/bounds/);
});
