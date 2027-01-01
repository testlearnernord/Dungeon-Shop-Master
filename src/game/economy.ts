import {WORKMANSHIP,rank,changeGrades,slotGrades,premium,removeGrade,type Grade,type Quality} from "./gearQuality.ts";
import type { AdventurerState } from "./adventurers.ts";
import { HEALING_HERB_HP, WAYBREAD_HP } from "./combatVitality.ts";
import {heroProgression} from "./heroProgression.ts";
import {SHELF_SLOT_COUNT} from "./furnitureRegistry.ts";
import {gearForItem,needsGearUpgrade,gearFromName} from "./gearCatalog.ts";
import type { GameState, ShopEconomyState } from "./gameState.ts";

export const ITEMS = [
  { id: "healing-herb", name: "Healing Herb", color: "#64a84b", wholesaleCost: 3, salePrice: 6, kind: "healing", healing: HEALING_HERB_HP },
  { id: "mana-potion", name: "Mana Potion", color: "#548bd2", wholesaleCost: 4, salePrice: 7, kind: "supply", healing: 0 },
  { id: "iron-ore", name: "Iron Ore", color: "#9a9289", wholesaleCost: 2, salePrice: 3, kind: "material", healing: 0 },
  { id: "coal", name: "Coal", color: "#444950", wholesaleCost: 2, salePrice: 3, kind: "material", healing: 0 },
  { id: "ghoul-leather", name: "Ghoul Leather", color: "#6c7453", wholesaleCost: 4, salePrice: 6, kind: "material", healing: 0 },
  { id: "bread", name: "Waybread", color: "#c79246", wholesaleCost: 2, salePrice: 4, kind: "healing", healing: WAYBREAD_HP },
  { id: "iron-sword", name: "T1 Sword & Shield", color: "#a4b4c3", wholesaleCost: 5, salePrice: 9, kind: "weapon", healing: 0 },
  { id: "spear", name: "T1 Spear", color: "#b9afa4", wholesaleCost: 5, salePrice: 9, kind: "weapon", healing: 0 },
  { id: "staff", name: "T1 Staff", color: "#8374bc", wholesaleCost: 5, salePrice: 9, kind: "weapon", healing: 0 },
  { id: "leather-vest", name: "T1 Leather Vest", color: "#805338", wholesaleCost: 5, salePrice: 8, kind: "armor", healing: 0 },
  { id: "forged-sword-shield", name: "T2 Sword & Shield", color: "#d0b36c", wholesaleCost: 0, salePrice: 26, kind: "weapon", healing: 0 },
  { id: "forged-spear", name: "T2 Spear", color: "#d0b36c", wholesaleCost: 0, salePrice: 25, kind: "weapon", healing: 0 },
  { id: "forged-staff", name: "T2 Staff", color: "#a98fe0", wholesaleCost: 0, salePrice: 25, kind: "weapon", healing: 0 },
  { id: "ghoul-leather-vest", name: "T2 Ghoul Leather Vest", color: "#647d61", wholesaleCost: 0, salePrice: 23, kind: "armor", healing: 0 },
] as const;

export type ItemId = (typeof ITEMS)[number]["id"];
/** Only real shop merchandise requires physical GLB models. Raw materials
 * are bought directly from adventurers and are never shelf displays. */
export const SHELF_GOODS = ITEMS.filter(item=>item.kind!=="material");
export const WHOLESALE_GOODS = SHELF_GOODS.filter(item=>item.wholesaleCost>0);
export const isWholesaleGood=(id:ItemId):boolean=>
  WHOLESALE_GOODS.some(item=>item.id===id);
export const isShelfGood=(id:ItemId):boolean=>SHELF_GOODS.some(item=>item.id===id);
export type ItemDefinition = (typeof ITEMS)[number];
export type MaterialItemId=Extract<ItemDefinition,{kind:"material"}>["id"];
export const MATERIAL_ITEMS=ITEMS.filter(item=>item.kind==="material");
export const isMaterial=(id:ItemId):id is MaterialItemId=>
  MATERIAL_ITEMS.some(item=>item.id===id);

export interface Slot {
  id: string;
  shelfId: string;
  index: number;
  /** Owner assignment; persists at zero stock until explicitly cleared. */
  itemId: ItemId | null;
  qualities?:readonly Quality[];
  quantity: number;
  capacity: number;
}

export const ECONOMY = {
  bagCapacity: 24,
  slotCapacity: 5,
  startingGold: 20,
  breadTarget: 2,
  healingTarget: 1,
} as const;

/** One shared real purchasing preference for physical customers, quote
 * forecasting, and restock petitions. Injured heroes without supplies
 * prioritize survival. Healthy heroes buy class-relevant permanent gear
 * before spending the same money on an extra loaf of bread.
 *
 * A preference does NOT grant an item, reserve a shelf or make a sale.
 * Mana Potions intentionally remain excluded until they have a real use. */
export function preferredShopItemOrder(
  hero:Pick<AdventurerState,"role"|"level"|"stats"|"health"|"inventory"|"equipment">,
):readonly ItemId[]{
  const weapon:readonly ItemId[]=hero.role==="tank"
    ?["forged-sword-shield","iron-sword"]:
    hero.role==="DPS" ?["forged-spear","spear"]:
    ["forged-staff","staff"];
  const equipment:readonly ItemId[]=[
    ...weapon,"ghoul-leather-vest","leather-vest"];
  const supply:readonly ItemId[]=["healing-herb","bread"];
  const healthRatio=hero.health/heroProgression(hero).maxHealth;
  const urgent=healthRatio<0.60||
    (healthRatio<0.80&&hero.inventory.healing===0&&hero.inventory.bread===0);
  return urgent?[...supply,...equipment]:
    [...equipment,"bread","healing-herb"];
}

/** Preference is independent of shelves. Preserve workmanship on a tier
 * upgrade. A T2 owner seeks the next workmanship grade. */
export function gearDemand(hero:AdventurerState,id:ItemId){
  const gear=gearForItem(id);
  if(!gear)return null;
  const current=gearFromName(hero.equipment[gear.slot]);
  const finish=hero.equipment[`${gear.slot}Quality`];
  const compatible=current?.slot===gear.slot&&(current.role==="all"||current.role===hero.role);
  const minimum:Quality|undefined=gear.tier===2&&compatible?
    (current.tier===2?premium(WORKMANSHIP[rank(finish)+1]):finish):undefined;
  const price=ITEMS.find(i=>i.id===id)!.salePrice;
  // No premium request on credit. Ordinary necessities retain credit eligibility.
  const target=hero.gold>=price?minimum:undefined;
  if(!needsGearUpgrade(hero.role,hero.equipment,id,target))return null;
  return {minimum:target,price};
}

/** A veteran can deliberately plan a return for a real upgrade without
 * knowing Galvik's current stock. Use the exact shop order and catalog prices.
 * Starter gear and urgent medical purchases retain their existing policy.
 * A spare dose is budgeted when the hero owns no recovery supplies. */
export function affordableForgedUpgrade(hero:AdventurerState):ItemId|null{
  if(hero.level<4||hero.health/heroProgression(hero).maxHealth<.65)return null;
  const reserve=hero.inventory.bread+hero.inventory.healing===0
    ?ITEMS.find(item=>item.id==="bread")!.salePrice:0;
  const budget=hero.gold-reserve;
  for(const id of preferredShopItemOrder(hero)){
    const gear=gearForItem(id);
    if(!gear||gear.tier!==2)continue;
    const demand=gearDemand(hero,id);
    if(!demand)continue;
    const equipped=gearFromName(hero.equipment[gear.slot]);
    if(!equipped||equipped.slot!==gear.slot||
      (equipped.role!=="all"&&equipped.role!==hero.role))continue;
    if(budget>=demand.price)return id;
  }
  return null;
}

/** Instance-owned slots: stable identities, real goods and cart references.
 * Newly built shelving is EMPTY, never a source of free merchandise.
 */
export function createEmptyShelfSlots(shelfId:string):Slot[]{
  return Array.from({length:SHELF_SLOT_COUNT},(_,index)=>({
    id:`${shelfId}-slot-${index+1}`,shelfId,index,
    itemId:null,quantity:0,capacity:ECONOMY.slotCapacity,
  }));
}

/** Five Waybread orders remain affordable even after a busy run of returns. */
export const DEFAULT_BUYBACK_RESERVE=10;
export function buybackReserve(economy:ShopEconomyState):number{
  return economy.buybackReserve??DEFAULT_BUYBACK_RESERVE;
}
export function buybackBudget(economy:ShopEconomyState):number{
  return Math.max(0,economy.balance-buybackReserve(economy));
}

export function createEconomy(): ShopEconomyState {
  return {
    balance: ECONOMY.startingGold,
    bag:Object.fromEntries(ITEMS.map(item=>
      [item.id,item.id==="healing-herb"?5:
        item.id==="mana-potion"?3:item.id==="bread"?2:0])) as Record<ItemId,number>,
    materialStorage:{"iron-ore":0,coal:0,"ghoul-leather":0},
    // Merchandising begins only after the player builds a real shelf.
    slots:[],
    dailySales: { day: 1, units: 0, revenue: 0 },
  };
}

export function bagCapacity(state:GameState):number{
  return state.devMode?Number.MAX_SAFE_INTEGER:ECONOMY.bagCapacity;
}
export function bagCapacityLabel(state:GameState):string{
  return state.devMode?"∞":String(ECONOMY.bagCapacity);
}

function bagTotal(economy: ShopEconomyState): number {
  return Object.values(economy.bag).reduce((sum, quantity) => sum + quantity, 0);
}

export function buyWholesale(state: GameState, itemId: ItemId, quantity: number): { state: GameState; message: string } {
  const item = ITEMS.find((entry) => entry.id === itemId);
  if (!item || !Number.isSafeInteger(quantity) || quantity <= 0) {
    return { state, message: "Choose a valid item and a positive whole quantity." };
  }
  if (!isWholesaleGood(itemId))
    return {state,message:"Only T1 merchandise and supplies can be ordered wholesale. T2 must be forged."};
  const economy = state.shopEconomy;
  const cost = item.wholesaleCost * quantity;
  if (!Number.isSafeInteger(cost) || cost > economy.balance) return { state, message: "Not enough gold." };
  if (bagTotal(economy) + quantity > bagCapacity(state)) return { state, message: "Your inventory is full." };
  return {
    state: { ...state, shopEconomy: {
      ...economy, balance: economy.balance - cost,
      bag: { ...economy.bag, [itemId]: economy.bag[itemId] + quantity },
    } },
    message: `Bought ${quantity} ${item.name} for ${cost} gold.`,
  };
}

/** Employee cargo is a reservation of the existing bag, not a second stock count. */
export function reservedBagUnits(state:GameState,itemId:ItemId):number{
  return (state.commissions?.filter(c=>c.output===itemId&&c.grade).length??0)+state.employees.reduce((sum,e)=>sum+(e.restock?.itemId===itemId?e.restock.units:0),0);
}
export function availableBagUnits(state:GameState,itemId:ItemId):number{
  return Math.max(0,state.shopEconomy.bag[itemId]-reservedBagUnits(state,itemId));
}

export interface StockHold {heroId:string;itemId:ItemId;forgeOrder?:Grade}
/** One allocation for the shopping forecast, employee charity, discard and
 * save checks. An equivalent grade can move freely between bag and shelf. */
export function allocateOrders(slots:readonly Slot[],requests:Iterable<StockHold>){
  const free=new Map(slots.map(s=>[s.id,s]));
  const held=new Map<string,Slot>();
  for(const order of requests){
    if(!order.forgeOrder)continue;
    const quality=premium(order.forgeOrder);
    for(const slot of free.values()){
      if(slot.itemId!==order.itemId||!slot.quantity)continue;
      if(quality?!slot.qualities?.includes(quality):slot.quantity===(slot.qualities?.length??0))continue;
      held.set(order.heroId,slot);
      free.set(slot.id,slotGrades({...slot,quantity:slot.quantity-1},removeGrade(slot.qualities,quality)));
      break;
    }
  }
  return {free,held};
}
function movableGrades(state:GameState,itemId:ItemId){
  let grades=state.shopEconomy.grades?.[itemId]??[];
  let count=state.shopEconomy.bag[itemId];
  for(const c of state.commissions??[]){
    if(c.output!==itemId||!c.grade)continue;
    const quality=premium(c.grade);
    if(quality?!grades.includes(quality):count<=grades.length)return null;
    grades=removeGrade(grades,quality);
    count--;
  }
  return {grades,count};
}
export function unclaimedStock(state:GameState,itemId:ItemId){
  const orders=state.shopRequests.filter(r=>r.forgeOrder&&r.itemId===itemId);
  const {free,held}=allocateOrders(state.shopEconomy.slots.filter(s=>s.itemId===itemId),orders);
  const movable=movableGrades(state,itemId);
  const bag=Array.from({length:movable?.count??0},(_,i)=>movable?.grades[i]);
  let missing=!movable;
  for(const order of orders){
    if(held.has(order.heroId))continue;
    const index=bag.indexOf(premium(order.forgeOrder));
    if(index<0)missing=true;
    else bag.splice(index,1);
  }
  const shelf=[...free.values()].find(s=>s.quantity>0);
  return {missing,shelf,bag,freeBag:Math.min(availableBagUnits(state,itemId),bag.length)};
}

export function discardBag(state: GameState, itemId: ItemId): { state: GameState; message: string } {
  const item = ITEMS.find((entry) => entry.id === itemId);
  if (!item) return { state, message: "Choose a valid item." };
  if(isMaterial(itemId))return {state,message:"Raw materials are held in the workshop reserve, not the shop bag."};
  const economy = state.shopEconomy;
  if (availableBagUnits(state,itemId)<1) return {state,message:economy.bag[itemId]===0?"You're out of the selected item.":"That stock is reserved."};
  const spare=unclaimedStock(state,itemId);
  if(spare.freeBag<1)return {state,message:"That stock is reserved for a forge customer."};
  return {
    state: {
      ...state,
      shopEconomy:changeGrades({...economy,bag:{...economy.bag,[itemId]:economy.bag[itemId]-1}},
        itemId,removeGrade(economy.grades?.[itemId],spare.bag.at(-1))),
    },
    message: `Discarded ${item.name}. No gold refunded.`,
  };
}

/** Assign a sellable product without transferring any merchandise or gold. */
export function assignShelfItem(
  state:GameState,slotId:string,itemId:ItemId|null,
):{state:GameState;message:string}{
  const economy=state.shopEconomy;
  const slot=economy.slots.find(entry=>entry.id===slotId);
  if(!slot||(itemId!==null&&!isShelfGood(itemId)))
    return {state,message:"Choose a valid shelf slot and sellable item."};
  if(slot.itemId===itemId)return {state,message:"Assignment unchanged."};
  if(slot.quantity>0||state.shopCarts.some(cart=>cart.lines.some(line=>line.slotId===slotId)))
    return {state,message:"Remove all stock and wait for customer reservations before changing the assignment."};
  return {
    state:{...state,shopEconomy:{...economy,
      slots:economy.slots.map(entry=>entry===slot?{...entry,itemId}:entry)}},
    message:itemId===null?"Shelf assignment cleared.":"Assigned "+ITEMS.find(item=>item.id===itemId)!.name+".",
  };
}

export function transferShelf(
  state: GameState, slotId: string, itemId: ItemId, direction: "stock" | "remove",
  requestedUnits = 1,
): { state: GameState; message: string } {
  const item = ITEMS.find((entry) => entry.id === itemId);
  const economy = state.shopEconomy;
  const slot = economy.slots.find((entry) => entry.id === slotId);
  // Stock already carried in an unpaid cart is allocated to that original
  // slot. Do not reuse it for a different product or overflow on return.
  if (state.shopCarts.some(cart => cart.lines.some(line =>
    line.slotId === slotId)))
    return {state, message: "This shelf slot contains items held by customers."};
  if (item&&!isShelfGood(item.id))
    return {state,message:"Raw materials cannot be placed on shop shelves."};
  if (!item || !slot || (direction !== "stock" && direction !== "remove") ||
      !Number.isSafeInteger(requestedUnits) || requestedUnits < 1) {
    return { state, message: "Choose a valid item, slot and transfer direction." };
  }
  if (direction === "stock") {
    if (availableBagUnits(state,itemId)<1) return {state,message:economy.bag[itemId]===0?"You're out of the selected item.":"That stock is reserved."};
    if ((slot.itemId !== null && slot.itemId !== itemId) || slot.quantity >= slot.capacity) {
      return { state, message: "That slot is full or holds a different item." };
    }
  } else {
    if (slot.itemId !== itemId || slot.quantity < 1) return { state, message: "That slot is empty or holds a different item." };
    if (bagTotal(economy) >= bagCapacity(state)) return { state, message: "Your inventory is full." };
  }
  // One validated transaction for both single clicks and Shift+click;
  // never make per-frame stock changes or a separate bulk inventory.
  const units = direction === "stock"
    ? Math.min(requestedUnits, availableBagUnits(state,itemId), slot.capacity - slot.quantity)
    : Math.min(requestedUnits, slot.quantity, bagCapacity(state) - bagTotal(economy));
  const delta = direction === "stock" ? units : -units;
  const quantity = slot.quantity + delta;
  const bag=economy.grades?.[itemId]??[],shelf=slot.qualities??[];
  const toShelf=direction==="stock";
  const moving=toShelf?movableGrades(state,itemId)!.grades.slice(0,units):shelf.slice(0,units);
  const bagGrades=toShelf?moving.reduce<readonly Quality[]>((left,q)=>removeGrade(left,q),bag):[...bag,...moving];
  const shelfGrades=toShelf?[...shelf,...moving]:shelf.slice(units);
  return {
    state: { ...state, shopEconomy: {
      ...changeGrades(economy,itemId,bagGrades),
      bag: { ...economy.bag, [itemId]: economy.bag[itemId] - delta },
      slots: economy.slots.map((entry) => entry === slot ? slotGrades({...entry,quantity,itemId},shelfGrades) : entry),
    } },
    message: direction === "stock"
      ? units === 1 ? `Placed ${item.name}.` : `Placed ${units} ${item.name}.`
      : units === 1 ? `Returned ${item.name} to your inventory.`
        : `Returned ${units} ${item.name} to your inventory.`,
  };
}
