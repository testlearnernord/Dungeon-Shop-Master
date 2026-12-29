import {withUnlockedGalvik} from "../galvikFixture.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {GameStore} from "../../src/game/gameStore.ts";
import {createStockedShopState} from "./shopFixtures.ts";
import {parseSave,serializeSave} from "../../src/game/campaignSave.ts";
import {FORGE_OUTPUTS,type ForgeOutput} from "../../src/game/cellarForge.ts";
import {applySmithInput,beginWork,finishWork,PATTERNS,workGrade,type SmithInput} from "../../src/game/smithing.ts";
import {equipOwnedGear,equipmentEffects} from "../../src/game/gearCatalog.ts";
import {heroCombatAttributes} from "../../src/game/heroProgression.ts";
import {distributeDungeonFinds} from "../../src/game/dungeonLoot.ts";
import {availableUsedGear,acceptUsedGearAtChest} from "../../src/game/dungeonBuyback.ts";
import {buybackDock} from "../../src/game/buybackChestPlacement.ts";
import {receivedTreasure} from "../../src/game/dungeonVoiceFacts.ts";

function sequence(output:ForgeOutput,offset=0){
  const events:SmithInput[]=[];
  const {beat,marks}=PATTERNS[output];
  for(const [i,x] of marks.entries()){
    if(i===3)events.push({type:"turn",at:beat*4+offset});
    const at=(i+(i<3?2:4))*beat+offset;
    if(i%3===0)events.push({type:"heat",at:at-(i===0?1:.92)},{type:"cool",at});
    events.push({type:"strike",at,x});
  }
  return events;
}
const item="forged-staff";
function workshop(){
  const state=withUnlockedGalvik(createStockedShopState(7351));
  const adventurers=state.adventurers.map((h,i)=>i!==1?{...h,gold:0}:{...h,gold:30,
    equipment:{weapon:"Staff",weaponQuality:"Fine" as const,armor:null},
    inventory:{...h.inventory,bread:2,healing:1}});
  return new GameStore({...state,adventurers,shopEconomy:{...state.shopEconomy,
    materialStorage:{"iron-ore":3,coal:3,"ghoul-leather":2}}});
}

test("all four patterns reward centering, alternating faces and hitting the beat",()=>{
  assert.deepEqual([47,48,71,72,89,90].map(workGrade),["Common","Fine","Fine","Superior","Superior","Masterwork"]);
  for(const output of FORGE_OUTPUTS){
    const events=sequence(output);
    assert.equal(finishWork(output,events),"Masterwork",output);
    assert.equal(finishWork(output,events.filter(e=>e.type!=="turn")),null);
    assert.equal(finishWork(output,events.filter(e=>e.type!=="heat")),null);
    assert.notEqual(finishWork(output,sequence(output,PATTERNS[output].beat*.47)),"Masterwork");
    assert.equal(finishWork(output,events.map(e=>e.type==="strike"?{...e,x:.01}:e)),null);
  }
  const w=beginWork(item);
  assert.equal(applySmithInput(w,{type:"strike",at:-1,x:.24}),w);
  assert.equal(applySmithInput(w,{type:"strike",at:0,x:NaN}),w);
});

test("incomplete work is free, a real order consumes one recipe and refuses replay",()=>{
  const store=workshop(),id=store.state.adventurers[1].id;
  store.startShopRequest(id,item,"unavailable");
  const pending=store.state,request=pending.shopRequests[0].eventId;
  assert.equal(store.finishSmithing(item,sequence(item).slice(0,-1),request).grade,null);
  assert.equal(store.state,pending);
  assert.equal(store.finishSmithing(item,sequence(item),request).grade,"Masterwork");
  const forged=store.state;
  assert.equal(forged.shopEconomy.materialStorage.coal,2);
  assert.equal(forged.shopEconomy.bag[item],1);
  assert.equal(forged.shopEconomy.balance,pending.shopEconomy.balance);
  assert.equal(store.finishSmithing(item,sequence(item),request).grade,null);
  assert.equal(store.state,forged);
});

test("mixed stacks conserve a single premium unit through bulk stocking, returns, checkout and combat",()=>{
  const store=workshop(),buyer=store.state.adventurers[1],slot=store.state.shopEconomy.slots[0].id;
  const reload=()=>store.restore(parseSave(serializeSave(store.state)));
  store.craftAtForge(item);
  store.finishSmithing(item,sequence(item));
  reload();
  assert.deepEqual(store.state.shopEconomy.grades?.[item],["Masterwork"]);
  store.transfer(slot,item,"stock",2);
  reload();
  store.transfer(slot,item,"remove");
  assert.deepEqual(store.state.shopEconomy.grades?.[item],["Masterwork"]);
  assert.equal(store.state.shopEconomy.slots[0].qualities,undefined);
  store.transfer(slot,item,"stock");
  store.pickUpShopItem(buyer.id,slot);
  reload();
  assert.equal(store.state.shopCarts[0].lines[0].quality,"Masterwork");
  assert.equal(store.state.shopEconomy.slots[0].qualities,undefined);
  store.returnShopCart(buyer.id);
  assert.deepEqual(store.state.shopEconomy.slots[0].qualities,["Masterwork"]);
  store.pickUpShopItem(buyer.id,slot);
  store.payReservedCart(buyer.id);
  reload();
  const after=store.state.adventurers[1];
  assert.equal(after.equipment.weaponQuality,"Masterwork");
  assert.deepEqual(after.inventory.grades?.staff,["Fine"]);
  assert.equal(after.inventory.finds?.staff,1);
  const plain=heroCombatAttributes({...after,equipment:{weapon:"Forged Staff",armor:null}});
  assert.equal(heroCombatAttributes(after).damage,plain.damage+2);
  assert.equal(heroCombatAttributes(after).armor,plain.armor+1);
  assert.equal(store.state.shopEconomy.slots[0].quantity,1);
  assert.equal(store.state.shopEconomy.slots[0].qualities,undefined);
});

test("better finish at the same tier retains the old piece, never downgrades tier or ignores role",()=>{
  const owner=workshop().state.adventurers[1];
  const better=equipOwnedGear(owner,"staff","Superior")!;
  assert.equal(better.equipment.weaponQuality,"Superior");
  assert.equal(better.inventory.grades?.staff?.[0],"Fine");
  assert.equal(equipOwnedGear(better,"staff","Fine"),null);
  assert.equal(equipOwnedGear(better,"forged-spear","Masterwork"),null);
  const t2=equipOwnedGear(better,item)!;
  assert.equal(t2.equipment.weaponQuality,undefined);
  assert.equal(equipOwnedGear(t2,"staff","Masterwork"),null);
  const vest=equipOwnedGear(t2,"leather-vest","Masterwork")!;
  assert.equal(equipmentEffects(vest.role,vest.equipment).armor,7);
  const state=workshop().state;
  const offered={...state,buybackChestOpen:true,adventurers:state.adventurers.map(h=>h.id===better.id?better:h)};
  assert.equal(availableUsedGear(offered,better.id)[0].quality,"Fine");
  const bought=acceptUsedGearAtChest(offered,better.id,"staff",buybackDock(state.shopLayout));
  assert.deepEqual(bought.shopEconomy.grades?.staff,["Fine"]);
  assert.equal(bought.adventurers[1].inventory.grades,undefined);
});

test("loot grades repeat for the same drop and appear on both tiers and on spare gear",()=>{
  const owner=workshop().state.adventurers[1];
  for(const id of ["staff",item] as const){
    const grades=new Set();
    for(let i=0;i<240;i++){
      const get=()=>distributeDungeonFinds([owner],[id],"chest-5",i)[0];
      const next=get();
      assert.deepEqual(next,get());
      grades.add(next.equipment.weaponQuality);
      if(next.equipment.weaponQuality==="Masterwork")assert.equal(receivedTreasure(owner,next),"masterwork");
    }
    assert(grades.has("Masterwork"));
    assert(grades.has("Superior"));
  }
});

test("reject forged quality without inventory, a matching equipped item or valid grades",()=>{
  const store=workshop(),s=store.state;
  for(const grades of [{bread:["Fine"]},{staff:["Masterwork"]},{staff:["Bogus"]}]){
    assert.throws(()=>serializeSave({...s,shopEconomy:{...s.shopEconomy,grades:grades as never}}),/grades/);
  }
  const bad={...s,adventurers:s.adventurers.map(h=>({...h,equipment:{weapon:null,armor:null,armorQuality:"Fine" as const}}))};
  assert.throws(()=>serializeSave(bad),/quality/);
});

test("the commissioned grade follows its customer even when a different grade is on display",()=>{
  const store=workshop(),buyer=store.state.adventurers[1],slot=store.state.shopEconomy.slots[0].id;
  store.startShopRequest(buyer.id,item,"unavailable");
  store.finishSmithing(item,sequence(item),store.state.shopRequests[0].eventId);
  store.craftAtForge(item);
  store.transfer(slot,item,"stock",2);
  store.transfer(slot,item,"remove");
  assert.equal(store.state.shopRequests[0].forgeOrder,"Masterwork");
  const waiting=parseSave(serializeSave(store.state));
  assert.equal(waiting.shopEconomy.slots[0].quantity,1);
  assert.throws(()=>serializeSave({...waiting,shopEconomy:{...waiting.shopEconomy,grades:{}}}),/forgeOrder/);
  store.pickUpShopItem(buyer.id,slot);
  assert.equal(store.state.shopCarts.length,0);
  assert.match(store.discard(item,12),/reserved/);
  store.transfer(slot,item,"stock");
  store.pickUpShopItem(buyer.id,slot);
  assert.equal(store.state.shopCarts[0].lines[0].quality,"Masterwork");
  assert.equal(store.state.shopEconomy.slots[0].qualities,undefined);
});

test("charity transfers the actual grade once, with debt instead of merchant income",()=>{
  const store=workshop(),s=store.state,buyer=s.adventurers[1].id;
  store.restore({...s,adventurers:s.adventurers.map(h=>h.id===buyer?{...h,gold:0}:h)});
  store.finishSmithing(item,sequence(item));
  store.issueShopCredit(buyer);
  const after=parseSave(serializeSave(store.state));
  assert.equal(after.shopEconomy.balance,s.shopEconomy.balance);
  assert.equal(after.shopEconomy.bag[item],0);
  assert.equal(after.shopEconomy.grades,undefined);
  assert.equal(after.adventurers[1].equipment.weaponQuality,"Masterwork");
  assert.equal(after.shopDebts[0].outstandingGold,25);
});
