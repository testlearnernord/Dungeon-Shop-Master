import assert from "node:assert/strict";
import test from "node:test";
import {WorldClockPacer} from "../../src/game/worldClockPacer.ts";
import {GalvikInterventionSession} from "../../src/game/galvikInterventionSession.ts";

test("Galvik freezes the shared pacer, preserves other pause owners and drops paused elapsed time",()=>{
  const pacer=new WorldClockPacer();
  const galvik=new GalvikInterventionSession(pacer);
  let ticks=0;
  const advance=(n:number)=>{ticks+=n;};
  assert.equal(galvik.enter(false),false);
  pacer.step(25,false,advance);
  assert.equal(galvik.enter(true),true);
  pacer.step(9000,false,advance);
  assert.equal(ticks,0);
  pacer.setPaused("menu",true);
  galvik.sync(false);
  assert.equal(galvik.isActive,false);
  assert.equal(pacer.isPaused,true);
  pacer.setPaused("menu",false);
  pacer.step(25,false,advance);
  assert.equal(ticks,0);
  pacer.step(25,false,advance);
  assert.equal(ticks,1);
});
