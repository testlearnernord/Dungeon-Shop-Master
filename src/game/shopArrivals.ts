import type { AdventurerState } from "./adventurers.ts";
import type { WorldEvent } from "./gameState.ts";

export function arrivalEvent(hero: AdventurerState, day: number): WorldEvent {
  return {
    id: `day-${day}:${hero.id}:shop-arrival`,
    type: "shop-arrival",
    day,
    adventurerId: hero.id,
    message: `${hero.name} emerged at Galvik\'s cursed shop.`,
  };
}

