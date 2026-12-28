import {GEAR_BY_ITEM} from "../../src/game/gearCatalog.ts";
import {PATTERNS} from "../../src/game/smithing.ts";
import {availableForgeOrders} from "../../src/game/forgeOrders.ts";
import {FORGE_RECIPES} from "../../src/game/cellarForge.ts";

// Idealized two-face smith. All strikes are scored by GameStore.
export function strikes(output){
  const {beat,marks}=PATTERNS[output];
  const events=[{type:"heat",at:0},{type:"cool",at:.95}];
  marks.forEach((x,i)=>{
    const at=(i+2)*beat;
    if(i===3)events.push({type:"turn",at});
    events.push({type:"strike",x,at});
    if(i<5)events.push({type:"heat",at},{type:"cool",at:at+(6+3*beat)/41});
  });
  return events;
}

export function tryOrder(store,heroId,trial){
  if(trial.eventId)return;
  const order=availableForgeOrders(store.state).find(o=>o.heroId===heroId&&o.action==="craft"&&!o.dueDay);
  if(!order)return;
  const {eventId,output,minimum}=order;
  const materials=store.state.shopEconomy.materialStorage;
  if(Object.entries(FORGE_RECIPES[output]).some(([id,n])=>materials[id]<n)){
    trial.missingMaterials++;
    return;
  }
  store.answerCommission(eventId,true);
  const c=store.state.commissions?.find(c=>c.eventId===eventId);
  if(!c)throw Error("Commission acceptance failed");
  const {grade,message}=store.finishSmithing(output,strikes(output),eventId);
  if(!grade||!store.state.commissions?.some(c=>c.eventId===eventId&&c.grade===grade))throw Error(message);
  Object.assign(trial,{eventId,heroId,output,minimum,grade,price:c.price,ordered:store.state.worldClock.tick});
  console.log("AUDIT_ORDER",JSON.stringify(trial));
  return output;
}

export function collectOrder(store,trial){
  if(!trial.eventId||trial.paid!==undefined)return false;
  const {heroId,price}=trial;
  if(!store.state.shopCarts.some(c=>c.heroId===heroId&&c.lines[0]?.slotId==="commission"))return false;
  const before=store.state.shopEconomy.balance;
  const buyer=()=>store.state.adventurers.find(h=>h.id===heroId);
  const gold=buyer().gold;
  store.payReservedCart(heroId,false);
  if(store.state.shopEconomy.balance!==before+price||buyer().gold!==gold-price||
    store.state.commissions?.some(c=>c.eventId===trial.eventId))throw Error("Commission settlement failed");
  const gear=GEAR_BY_ITEM[trial.output];
  if(buyer().equipment[gear.slot]!==gear.name||buyer().equipment[gear.slot+"Quality"]!==trial.grade)
    throw Error("Buyer did not equip the commissioned grade");
  trial.paid=store.state.worldClock.tick;
  trial.equipped=buyer().equipment;
  if(!store.completePhysicalShopExit(heroId,13))throw Error("Commission exit failed");
  return true;
}
