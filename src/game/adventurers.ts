import type {EquipmentQuality,QualityMap} from "./gearQuality.ts";
import { SeededRandom } from "./random.ts";
import {generateHeroTraits,type TraitId} from "./traitCatalog.ts";
import { ECONOMY, ITEMS,type ItemId } from "./economy.ts";
import {heroProgression} from "./heroProgression.ts";
import {generateHeroName} from "./heroIdentity.ts";
import type { WorldEvent } from "./gameState.ts";

export type AdventurerRole = "tank" | "DPS" | "healer";
export type AdventurerStatus = "exploring" | "traveling" | "at-shop" | "returning" | "expedition" | "departing" | "off-duty" | "dead";
export type DungeonFloor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface AdventurerState {
  readonly id: string;
  readonly name: string;
  readonly role: AdventurerRole;
  readonly stats: {
    readonly strength: number;
    readonly agility: number;
    readonly intellect: number;
    readonly maxHealth: number;
  };
  readonly traits: readonly TraitId[];
  readonly level: number;
  readonly xp: number;
  readonly health: number;
  readonly gold: number;
  readonly equipment: EquipmentQuality & { readonly weapon: string | null; readonly armor: string | null };
  readonly inventory: { readonly bread: number;
    readonly healing: number;
    /** Real generated goods owned by this individual; not Galvik's stock. */
    readonly grades?:QualityMap;
    readonly finds?:Partial<Record<ItemId,number>>;
  };
  /** Numbered depth ONLY while in the dungeon; the cursed shop and off-duty
   * days and portal transit are non-numeric places, never fake dungeon floors. */
  readonly floor: DungeonFloor | "shop" | "away" | "transit";
  /** The real numbered depth at which this hero can resume after visiting
   * Galvik's unnumbered cursed shop. Old saves omit it and resume Floor 1. */
  readonly lastDungeonFloor?:1|2|3|4|5|6|7|8|9;
  readonly status: AdventurerStatus;
  readonly shopStayDays: number;
  /** Earliest world tick for reentry after an observed shop exit. */
  readonly offDutyUntilTick: number | null;
  /** Last actual exit from Galvik, not an assumed successful purchase. */
  readonly lastShopExitTick?:number;
}

const roles: readonly AdventurerRole[] = ["tank", "DPS", "healer"];

export function generateAdventurer(serial: number, rngState: number,
  history:readonly Pick<AdventurerState,"id"|"name"|"status">[]=[],
): { adventurer: AdventurerState; rngState: number } {
  const random = new SeededRandom(rngState);
  const name = generateHeroName(random,history,`adventurer-${serial}`);
  const role = roles[random.int(roles.length)];
  const maxHealth = (role === "tank" ? 55 : 40) + random.int(11);
  const adventurer: AdventurerState = {
    id: `adventurer-${serial}`,
    name,
    role,
    stats: {
      strength: 5 + random.int(6),
      agility: 5 + random.int(6),
      intellect: 5 + random.int(6),
      maxHealth,
    },
    traits: generateHeroTraits(random),
    level: 1,
    xp: 0,
    health: maxHealth,
    gold: 5 + random.int(11),
    equipment: { weapon: null, armor: null },
    inventory: { bread: 0, healing: 0 },
    floor: 1,
    status: "exploring",
    shopStayDays: 0,
    offDutyUntilTick: null,
  };
  return { adventurer, rngState: random.state };
}

/** Adventurers heal injuries, never consume provisions just because a day passed.
 * Waybread is inexpensive +8 HP first aid; herbs heal +18 HP. One dose a day,
 * with bread reserved for smaller wounds when both supplies are available.
 * Post-shop recovery may consume a dose at its actual world tick. */
export function useHealingSupplies(hero: AdventurerState, day: number, worldTick?:number): {
  adventurer: AdventurerState; events: WorldEvent[];
} {
  const maxHealth=heroProgression(hero).maxHealth;
  if (hero.status === "dead" || hero.health >= maxHealth)
    return { adventurer: hero, events: [] };
  const missing = maxHealth - hero.health;
  const herb = ITEMS.find(item => item.id === "healing-herb")!;
  const bread = ITEMS.find(item => item.id === "bread")!;
  const useHerb = hero.inventory.healing > 0 &&
    (missing > 12 || hero.inventory.bread === 0);
  const used = useHerb ? herb : hero.inventory.bread > 0 ? bread : null;
  if (!used) return { adventurer: hero, events: [] };
  const restored = Math.min(missing, used.healing);
  const inventory = { ...hero.inventory,
    bread: hero.inventory.bread - (used.id === "bread" ? 1 : 0),
    healing: hero.inventory.healing - (used.id === "healing-herb" ? 1 : 0),
  };
  return {
    adventurer: { ...hero, health: hero.health + restored, inventory },
    events: [{
      id: `day-${day}:${hero.id}:healed`+(worldTick===undefined?"":":"+worldTick), type: "healed", day,
      ...(worldTick===undefined?{}:{worldTick}),
      adventurerId: hero.id, itemId: used.id, quantity: 1,
      message: `${hero.name} used ${used.name} and recovered ${restored} HP.`,
    }],
  };
}

export function generateStartingPopulation(rngState: number): { adventurers: readonly AdventurerState[]; rngState: number } {
  const random = new SeededRandom(rngState);
  const adventurers:AdventurerState[]=[];
  for(let index=0;index<10;index++){
    const generated = generateAdventurer(index + 1, random.state,adventurers);
    random.state = generated.rngState;
    const hero = generated.adventurer;
    adventurers.push(index < 3
      ? { ...hero, floor: "shop" as const, status: "at-shop" as const }
      : { ...hero, floor: (1 + random.int(4)) as DungeonFloor });
  }
  return { adventurers, rngState: random.state };
}
