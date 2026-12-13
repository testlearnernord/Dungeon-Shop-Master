import test from "node:test";
import assert from "node:assert/strict";
import {hqAnatomyEnabled} from "../../src/game/hqAnatomyPolicy.ts";
test("HQ anatomy defaults on, keeps old bookmarked opt-in and explicit diagnostic opt-out",()=>{
  assert.equal(hqAnatomyEnabled(""),true);
  assert.equal(hqAnatomyEnabled("?hq-anatomy=1"),true);
  assert.equal(hqAnatomyEnabled("?appearance-lab=1"),true);
  assert.equal(hqAnatomyEnabled("?hq-anatomy=0"),false);
});
