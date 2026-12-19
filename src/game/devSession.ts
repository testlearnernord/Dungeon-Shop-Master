import {createGameState,type GameState} from "./gameState.ts";
import {resolveFurniturePlacement} from "./furniturePlacement.ts";
import {transferShelf,WHOLESALE_GOODS,type ItemId} from "./economy.ts";

// Test resources stay finite so prices, receipts and recipe consumption remain observable.
export function refillDevResources(state:GameState):GameState{
  if(!state.devMode)return state;
  const economy=state.shopEconomy,materials=economy.materialStorage;
  return {...state,shopEconomy:{...economy,balance:Math.max(10000,economy.balance),
    materialStorage:{"iron-ore":Math.max(100,materials["iron-ore"]),
      coal:Math.max(100,materials.coal),"ghoul-leather":Math.max(100,materials["ghoul-leather"])}}};
}

export function createDevSession():GameState{
  const fresh=createGameState();
  const bag={...fresh.shopEconomy.bag};
  for(const item of WHOLESALE_GOODS)bag[item.id]=20;
  let state=refillDevResources({...fresh,devMode:true,shopEconomy:{...fresh.shopEconomy,bag}});
  const stock:ItemId[]=["bread","healing-herb","iron-sword","leather-vest","spear","staff","bread","healing-herb"];
  for(const draft of [{id:"shelf-1",x:-7,z:0,rotation:0},{id:"shelf-2",x:7,z:0,rotation:2}] as const){
    const placed=resolveFurniturePlacement(state,draft);
    if(placed.problem)throw Error(placed.problem);
    state=placed.state;
  }
  for(const [i,item] of stock.entries()){
    const slot=state.shopEconomy.slots[i];
    const stocked=transferShelf(state,slot.id,item,"stock",slot.capacity);
    if(stocked.state===state)throw Error(stocked.message);
    state=stocked.state;
  }
  return state;
}
