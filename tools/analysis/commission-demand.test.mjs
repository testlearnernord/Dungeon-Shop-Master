import {strikes} from "./commission-trial.mjs";
import {finishWork,PATTERNS} from "../../src/game/smithing.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {createStockedShopState} from "../../tests/unit/shopFixtures.ts";
import {forecastShoppingIntents} from "../../src/game/shopperIntents.ts";
import {startShopRequest} from "../../src/game/shopRuntime.ts";
import {ITEMS} from "../../src/game/economy.ts";
import {observeDemand} from "./commission-demand.mjs";

const staff="forged-staff";
const price=ITEMS.find(i=>i.id===staff).salePrice;
for(const [expected,weapon,gold,shelf,bread,request] of [
  ["noPremiumUpgrade","Staff",price,null,2,false],
  ["shortOnGold","Forged Staff",price-1,null,2,false],
  ["matchingShelf","Forged Staff",price,staff,2,false],
  ["otherBasket","Forged Staff",price,"bread",0,false],
  ["otherNeed","Forged Staff",price,null,0,false],
  ["unconfirmed","Forged Staff",price,null,2,false],
  ["offered","Forged Staff",price,null,2,true],
]){
  test("commission observation: "+expected,()=>{
    const s=createStockedShopState(42);
    const h=s.adventurers[1];
    const hero={...h,role:"healer",gold,inventory:{...h.inventory,bread,healing:1},
      equipment:{weapon,armor:"Ghoul Leather Vest",armorQuality:"Masterwork"}};
    const initial={...s,adventurers:[hero],shopEconomy:{...s.shopEconomy,
      slots:s.shopEconomy.slots.map((slot,i)=>i||!shelf?{...slot,itemId:null,quantity:0}:
        {...slot,itemId:shelf,quantity:1,qualities:shelf===staff?["Fine"]:undefined})}};
    const plan=forecastShoppingIntents(initial).get(hero.id);
    const state=request?startShopRequest(initial,hero.id,staff,"unavailable"):initial;
    const before=structuredClone(state);
    const counts={};
    observeDemand(counts,state,hero,plan);
    assert.deepEqual(counts,{forecasts:1,[expected]:1});
    assert.deepEqual(state,before);
  });
}

test("the scripted smith earns the finish with both faces of each recipe",()=>{
  for(const output of Object.keys(PATTERNS)){
    const events=strikes(output);
    assert.equal(finishWork(output,events),"Masterwork");
    assert.equal(finishWork(output,events.slice(0,-1)),null);
  }
});
