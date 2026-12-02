import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {evaluateHeroStrategicUtility,type HeroUtilityObservation} from "../../src/game/heroStrategicUtility.ts";

const source=createGameState(42).adventurers.find(h=>h.role==="tank")!;
const hero={...source,floor:1 as const,status:"exploring" as const,level:1,xp:0,
  gold:9,equipment:{weapon:null,armor:null},inventory:{bread:0,healing:0},
  traits:{positive:"brave",neutral:"quiet",negative:"stubborn"}};
const base:HeroUtilityObservation={hero:{...hero,health:heroProgression(hero).maxHealth},
  tick:14400,visitedCount:40,hasFrontier:false,knownChest:false,challengeablePack:false,
  unsafeVisiblePack:false,visibleSupport:false,inParty:false,backtracking:false};
const score=(o:HeroUtilityObservation,a:string)=>evaluateHeroStrategicUtility(o).candidates.find(c=>c.action===a)!;

test("affordable unarmed explorer on an exhausted floor favors actual resupply",()=>{
  assert.equal(evaluateHeroStrategicUtility(base).chosen,"shop");
  assert.equal(score(base,"descend").eligible,false);
  assert.equal(score(base,"loot").eligible,false);
  assert.equal(evaluateHeroStrategicUtility({...base,hero:{...base.hero,gold:8}}).chosen,"wait");
});
test("urgent health and committed return cannot be vetoed by shop feedback",()=>{
  const feedback={atTick:14000,outcome:"unavailable" as const,consecutiveUnavailable:8};
  const poor={...base.hero,gold:0,health:1,lastShopExitTick:14300};
  const o={...base,hero:poor,shopFeedback:feedback};
  assert.equal(evaluateHeroStrategicUtility(o).chosen,"shop");
  assert.equal(evaluateHeroStrategicUtility(o).forcedBy,"urgent-health");
  assert.equal(evaluateHeroStrategicUtility({...base,backtracking:true}).forcedBy,"committed-return");
});
test("unavailability lowers elective utility only with actual bounded feedback",()=>{
  const failed={...base,shopFeedback:{atTick:14000,outcome:"unavailable" as const,consecutiveUnavailable:9}};
  assert(score(failed,"shop").score<score(base,"shop").score);
  assert.equal(score({...failed,tick:30000},"shop").score,score({...base,tick:30000},"shop").score);
  assert.equal(score({...base,hero:{...base.hero,lastShopExitTick:14300}},"shop").eligible,false);
  assert.equal(score({...base,shopFeedback:{atTick:14000,outcome:"mixed",consecutiveUnavailable:9}},"shop").score,score(base,"shop").score);
});
test("personality and commitment change preferences but not hard eligibility",()=>{
  const armed={...base.hero,level:3,xp:200,equipment:{weapon:"Iron Sword",armor:"Leather Vest"}};
  const o={...base,hero:{...armed,health:heroProgression(armed).maxHealth},hasFrontier:true};
  const reckless={...o,hero:{...o.hero,traits:{positive:"brave",neutral:"curious",negative:"reckless"}}};
  assert(score(reckless,"descend").score>score(o,"descend").score);
  const incumbent={...base,prior:{heroId:hero.id,floor:1 as const,goal:"farm" as const,action:"stay" as const,updatedTick:14300}};
  assert(score(incumbent,"explore").score>score(base,"explore").score);
  assert.equal(score(incumbent,"explore").eligible,false);
  assert.deepEqual(evaluateHeroStrategicUtility(o),evaluateHeroStrategicUtility(structuredClone(o)));
});


test("destination readiness is not current-floor danger, and local alternatives matter",()=>{
  const resident={...base.hero,floor:3 as const,level:2,xp:100,
    equipment:{weapon:"Iron Sword",armor:null},gold:0,
    traits:{positive:"brave",neutral:"curious",negative:"stubborn"}};
  const o={...base,hero:{...resident,health:heroProgression(resident).maxHealth},hasFrontier:true};
  const r=evaluateHeroStrategicUtility(o);
  assert.equal(r.currentFloorUnderprepared,false);
  assert.equal(score(o,"descend").eligible,false);
  assert.equal(score(o,"ascend").eligible,false);
  assert.equal(score({...o,unsafeVisiblePack:true},"ascend").eligible,false);
  assert.equal(score({...o,hasFrontier:false,unsafeVisiblePack:true},"ascend").eligible,true);
  assert.equal(score({...o,hasFrontier:false,unsafeVisiblePack:true,visibleSupport:true},"ascend").eligible,false);
  const tooDeep={...o,hero:{...o.hero,floor:5 as const}};
  assert.equal(evaluateHeroStrategicUtility(tooDeep).currentFloorUnderprepared,true);
  assert.equal(score(tooDeep,"ascend").eligible,true);
});

test("healthy reckless unarmed resident on Floor 2 does not automatically need ascent",()=>{
  const o={...base,hero:{...base.hero,floor:2 as const,gold:0,
    traits:{positive:"brave",neutral:"curious",negative:"reckless"}},hasFrontier:true};
  assert.equal(evaluateHeroStrategicUtility(o).currentFloorUnderprepared,false);
  assert.equal(score(o,"ascend").eligible,false);
  assert.equal(score(o,"descend").eligible,false);
});
