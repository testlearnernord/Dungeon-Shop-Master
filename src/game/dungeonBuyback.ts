import {awardGalvikXp,GALVIK_XP} from "./galvikProgression.ts";
import {gradedLabel,changeGrades,qualityTag,type Quality} from "./gearQuality.ts";
import {buybackDock} from "./buybackChestPlacement.ts";
import {currentShopVisitEvents} from "./npcVisitors.ts";
import type {GameState,WorldEvent,ShopEconomyState} from "./gameState.ts";
import {MATERIAL_ITEMS,ITEMS,bagCapacity,buybackReserve,buybackBudget,DEFAULT_BUYBACK_RESERVE,type MaterialItemId,type ItemId} from "./economy.ts";
import {availableRelicOffers,UNIQUE_RELICS} from "./uniqueRelics.ts";

export interface ChestMaterial {
  readonly heroId:string;
  readonly itemId:MaterialItemId;
  readonly count:number;
  readonly price:number;
}
export function dungeonBuybackPrice(id:MaterialItemId):number{
  const item=MATERIAL_ITEMS.find(entry=>entry.id===id);
  if(!item)throw new RangeError("The chest accepts workshop materials only.");
  return Math.max(1,Math.min(item.wholesaleCost,item.salePrice-1));
}
/** Read-only real material ownership, not a separate offer inventory. */
export function availableChestMaterials(state:GameState,heroId?:string):readonly ChestMaterial[]{
  return state.adventurers.flatMap(hero=>{
    if((heroId!==undefined&&hero.id!==heroId)||hero.status!=="at-shop"||
      hero.floor!=="shop"||hero.health<=0)return [];
    return MATERIAL_ITEMS.flatMap(item=>{
      const count=hero.inventory.finds?.[item.id]??0;
      return count>0?[{heroId:hero.id,itemId:item.id,count,price:dungeonBuybackPrice(item.id)}]:[];
    });
  });
}
export function wantsChestBuyback(state:GameState,heroId:string):boolean{
  if(!state.buybackChestOpen||state.shopCarts.some(c=>c.heroId===heroId)||
    state.shopRequests.some(r=>r.heroId===heroId))return false;
  if(currentShopVisitEvents(state.events,state.day,heroId).some(e=>
    e.type==="hero-buyback"||e.type==="discovery-buyback"||e.type==="relic-buyback"||e.type==="sale"||e.type==="shop-credit"||e.type==="shop-walkout"))return false;
  const hero=state.adventurers.find(h=>h.id===heroId);
  if(!hero)return false;
  return availableRelicOffers(state,heroId).length>0||availableChestMaterials(state,heroId).some(o=>
    o.price<=buybackBudget(state.shopEconomy)&&hero.gold<=Number.MAX_SAFE_INTEGER-o.price&&
    state.shopEconomy.materialStorage[o.itemId]<Number.MAX_SAFE_INTEGER);
}
/** The only buyback mutation. One atomic paid drop-off; one auditable
 * receipt per unit, using the existing expense ledger contract.
 * The physical motor supplies its reached position; headless fixtures
 * explicitly model an ideal service arrival at that same dock. */
export function buybackAtChest(state:GameState,heroId:string,position:{x:number;z:number}):GameState{
  if(!Number.isFinite(position.x)||!Number.isFinite(position.z)||
    Math.hypot(position.x-buybackDock(state.shopLayout).x,position.z-buybackDock(state.shopLayout).z)>.3||
    !wantsChestBuyback(state,heroId))return state;
  const hero=state.adventurers.find(h=>h.id===heroId)!;
  const finds={...hero.inventory.finds};
  const reserve={...state.shopEconomy.materialStorage};
  const floor=buybackReserve(state.shopEconomy);
  let balance=state.shopEconomy.balance,gold=hero.gold;
  const receipts:WorldEvent[]=[];
  let uniqueRelics=state.uniqueRelics??[];
  // Buy unique relics first; the remaining balance funds ordinary materials.
  for(const offer of availableRelicOffers(state,heroId)){
    const def=UNIQUE_RELICS.find(r=>r.id===offer.id)!;
    if(balance-floor<def.price||gold>Number.MAX_SAFE_INTEGER-def.price)continue;
    balance-=def.price;gold+=def.price;
    uniqueRelics=uniqueRelics.map(r=>r.id===offer.id?{...r,status:"purchased" as const}:r);
    receipts.push({id:"day-"+state.day+":"+heroId+":relic-buyback:"+def.id,type:"relic-buyback",day:state.day,adventurerId:heroId,relicId:def.id,cost:def.price,message:"Galvik acquired "+def.name+" from "+hero.name+"."});
  }
  for(const offer of availableChestMaterials(state,heroId)){
    const id=offer.itemId,price=offer.price;
    const n=Math.min(offer.count,Math.floor((balance-floor)/price),
      Math.floor((Number.MAX_SAFE_INTEGER-gold)/price),Number.MAX_SAFE_INTEGER-reserve[id]);
    if(n<=0)continue;
    balance-=n*price;gold+=n*price;reserve[id]+=n;
    const remaining=(finds[id]??0)-n;
    if(remaining===0)delete finds[id];else finds[id]=remaining;
    const prefix="day-"+state.day+":"+heroId+":hero-buyback:"+id+":";
    const prior=state.events.filter(e=>e.id.startsWith(prefix)).length;
    const label=MATERIAL_ITEMS.find(m=>m.id===id)!.name;
    for(let i=1;i<=n;i++)receipts.push({
      id:prefix+(prior+i),type:"hero-buyback",day:state.day,adventurerId:heroId,
      itemId:id,quantity:1,cost:price,
      message:"Galvik bought 1 "+label+" from "+hero.name+" for "+price+" gold.",
    });
  }
  if(!receipts.length)return state;
  return {...state,galvikXpTenths:awardGalvikXp(state,receipts.reduce((sum,r)=>sum+(r.type==="hero-buyback"?(r.cost??0)*GALVIK_XP.materialBuyback:0),0)),
    adventurers:state.adventurers.map(h=>h.id===heroId?
    {...h,gold,inventory:{...h.inventory,finds}}:h),
    uniqueRelics,
    shopEconomy:{...state.shopEconomy,balance,materialStorage:reserve},
    events:[...state.events,...receipts]};
}

/** Wholesale salvage is a voluntary exchange of stored inputs. Like a
 * wholesale order it has no adventurer, sale receipt, tip or XP award. */
export function salvagePrice(id:MaterialItemId):number{
  return Math.floor(dungeonBuybackPrice(id)/2);
}
export function salvageLimit(economy:ShopEconomyState,id:MaterialItemId):number{
  if(economy.balance>=DEFAULT_BUYBACK_RESERVE||!MATERIAL_ITEMS.some(item=>item.id===id))return 0;
  const price=salvagePrice(id);
  return price?Math.min(economy.materialStorage[id],Math.ceil((DEFAULT_BUYBACK_RESERVE-economy.balance)/price)):0;
}
export function sellStoredMaterial(state:GameState,id:MaterialItemId,quantity:number):GameState{
  const economy=state.shopEconomy,stock=economy.materialStorage;
  if(!Number.isSafeInteger(quantity)||quantity<1||quantity>salvageLimit(economy,id))return state;
  const price=salvagePrice(id);
  return {...state,shopEconomy:{...economy,balance:economy.balance+price*quantity,
    materialStorage:{...stock,[id]:stock[id]-quantity}}};
}

/** Used gear is never auto-purchased. Offers are projections of real ownership. */
export function usedGearPrice(id:ItemId):number{
  const item=ITEMS.find(i=>i.id===id);
  if(!item||(item.kind!=="weapon"&&item.kind!=="armor"))throw new RangeError("Not equipment.");
  return Math.max(1,Math.floor(item.salePrice/2));
}
export interface UsedGearOffer {readonly heroId:string;readonly itemId:ItemId;readonly quality?:Quality;readonly count:number;readonly price:number}
export function availableUsedGear(state:GameState,heroId:string):readonly UsedGearOffer[]{
  const hero=state.adventurers.find(h=>h.id===heroId);
  if(!hero||hero.status!=="at-shop"||hero.floor!=="shop"||hero.health<=0)return [];
  return ITEMS.filter(i=>i.kind==="weapon"||i.kind==="armor").flatMap(item=>{
    const count=hero.inventory.finds?.[item.id]??0;
    return count>0?[{heroId,itemId:item.id,count,price:usedGearPrice(item.id),...qualityTag(hero.inventory.grades?.[item.id]?.[0])}]:[];
  });
}
/** A separate intent: material receipts must not prevent a manual gear offer. */
export function wantsUsedGearVisit(state:GameState,heroId:string):boolean{
  return state.buybackChestOpen&&!state.shopCarts.some(c=>c.heroId===heroId)&&
    !state.shopRequests.some(r=>r.heroId===heroId)&&
    !currentShopVisitEvents(state.events,state.day,heroId).some(e=>
      e.type==="sale"||e.type==="shop-credit"||e.type==="shop-walkout")&&
    availableUsedGear(state,heroId).length>0;
}
/** Explicit acceptance at the physical dock, one item per transaction. */
export function acceptUsedGearAtChest(state:GameState,heroId:string,itemId:ItemId,position:{x:number;z:number}):GameState{
  if(!wantsUsedGearVisit(state,heroId)||!Number.isFinite(position.x)||!Number.isFinite(position.z)||
    Math.hypot(position.x-buybackDock(state.shopLayout).x,position.z-buybackDock(state.shopLayout).z)>.3)return state;
  const offer=availableUsedGear(state,heroId).find(o=>o.itemId===itemId);
  const hero=state.adventurers.find(h=>h.id===heroId);
  if(!offer||!hero||state.shopEconomy.balance<offer.price||
    hero.gold>Number.MAX_SAFE_INTEGER-offer.price||
    Object.values(state.shopEconomy.bag).reduce((a,b)=>a+b,0)>=bagCapacity(state))return state;
  const finds={...hero.inventory.finds};
  if(offer.count===1)delete finds[itemId];else finds[itemId]=offer.count-1;
  const stock=offer.quality?changeGrades(state.shopEconomy,itemId,
    [...(state.shopEconomy.grades?.[itemId]??[]),offer.quality]):state.shopEconomy;
  const inventory=changeGrades(hero.inventory,itemId,hero.inventory.grades?.[itemId]?.slice(1)??[]);
  const prefix="day-"+state.day+":"+heroId+":hero-buyback:"+itemId+":";
  const serial=state.events.filter(e=>e.id.startsWith(prefix)).length+1;
  const receipt:WorldEvent={id:prefix+serial,type:"hero-buyback",day:state.day,
    adventurerId:heroId,itemId,quantity:1,cost:offer.price,
    message:hero.name+" sold used "+gradedLabel(ITEMS.find(i=>i.id===itemId)!.name,offer.quality)+" for "+offer.price+" gold."};
  return {...state,adventurers:state.adventurers.map(h=>h.id===heroId?
    {...h,gold:h.gold+offer.price,inventory:{...inventory,finds}}:h),
    shopEconomy:{...stock,balance:state.shopEconomy.balance-offer.price,
      bag:{...state.shopEconomy.bag,[itemId]:state.shopEconomy.bag[itemId]+1}},
    events:[...state.events,receipt]};
}
