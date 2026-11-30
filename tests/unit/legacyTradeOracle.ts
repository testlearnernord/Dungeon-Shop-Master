/** Frozen pre-#413 comparison implementation. TEST ONLY: never import
 * from src or use it to settle gameplay. Keep the independent 48-case
 * forecast regression while real till tests cover committed purchases. */
import type {AdventurerState} from "../../src/game/adventurers.ts";
import type {GameState,ShopEconomyState,WorldEvent} from "../../src/game/gameState.ts";
import {ECONOMY,ITEMS,preferredShopItemOrder,type ItemId} from "../../src/game/economy.ts";
import {equipOwnedGear} from "../../src/game/gearCatalog.ts";

export function historicalTradeProjection(state: GameState, day: number): {
  economy: ShopEconomyState; adventurers: readonly AdventurerState[]; events: WorldEvent[];
} {
  const events: WorldEvent[] = [];
  let economy: ShopEconomyState = {
    ...state.shopEconomy,
    slots: state.shopEconomy.slots.map((slot) => ({ ...slot })),
    dailySales: state.shopEconomy.dailySales.day === day
      ? {...state.shopEconomy.dailySales}
      : { day, units: 0, revenue: 0 },
  };
  // Array order breaks ties. Only customers already here may buy; new arrivals wait until tomorrow.
  const adventurers = state.adventurers.map((hero) => {
    if (hero.status !== "at-shop" || hero.health <= 0) return hero;
    let gold = hero.gold;
    let bread = hero.inventory.bread;
    let healing = hero.inventory.healing;
    let gearOwner=hero;
    // Sort the physical slots by THIS hero's condition and class.
    // The original slot order remains the stable tie-breaker. Forecasts
    // and the real cashier both read these exact same priorities.
    const preferences=preferredShopItemOrder(hero);
    const rank=(id:ItemId|null):number=>{
      if(id===null)return preferences.length;
      const index=preferences.indexOf(id);
      return index<0?preferences.length:index;
    };
    const prioritized=[...economy.slots].sort((a,b)=>
      rank(a.itemId)-rank(b.itemId));
    for (const slot of prioritized) {
      const item = ITEMS.find((entry) => entry.id === slot.itemId);
      if (!item || slot.quantity < 1) continue;
      const upgrade=equipOwnedGear(gearOwner,item.id);
      const need = item.id === "bread" ? Math.max(0, ECONOMY.breadTarget - bread)
        : item.id === "healing-herb"
          ? Math.max(0, ECONOMY.healingTarget - healing)
          : upgrade?1:0;
      const quantity = Math.min(need, slot.quantity, Math.floor(gold / item.salePrice));
      if (quantity <= 0) continue;
      const revenue = quantity * item.salePrice;
      gold -= revenue;
      if (item.id === "bread") bread += quantity;
      if (item.id === "healing-herb") healing += quantity;
      if(upgrade)gearOwner=upgrade;
      slot.quantity -= quantity;
      economy = {
        ...economy, balance: economy.balance + revenue,
        dailySales: { day, units: economy.dailySales.units + quantity, revenue: economy.dailySales.revenue + revenue },
      };
      events.push({
        id: `day-${day}:${hero.id}:sale:${slot.id}`, type: "sale", day, adventurerId: hero.id,
        itemId: item.id, quantity, revenue,
        message: `${hero.name} bought ${quantity} ${item.name} for ${revenue} gold.`,
      });
    }
    return gold === hero.gold ? hero : {
      ...gearOwner, gold, inventory: { ...gearOwner.inventory, bread, healing },
    };
  });
  return { economy, adventurers, events };
}
