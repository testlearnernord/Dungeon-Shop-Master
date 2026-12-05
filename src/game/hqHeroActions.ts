/** Presentation vocabulary; the generated library manifest supplies the
 * actual available clips. Missing actions never masquerade as an attack,
 * loot, payment or other committed event. */
export const HQ_HERO_ACTIONS = [
  "hero.idle",
  "hero.walk",
  "hero.run",
  "hero.turn",
  "shop.inspect",
  "shop.pickup",
  "shop.carry.one_hand",
  "shop.carry.two_hand",
  "shop.wait",
  "shop.request.attention",
  "shop.conversation",
  "shop.checkout.wait",
  "shop.checkout.paid",
  "dungeon.party.gesture",
  "dungeon.chest.open",
  "dungeon.loot.search",
  "combat.idle",
  "combat.attack.melee.unresolved",
  "combat.attack.spear",
  "combat.attack.unarmed",
  "combat.defend.parry",
  "combat.defend.block",
  "combat.defend.roll",
  "combat.cast.offensive",
  "combat.heal.spell",
  "combat.heal.item",
  "combat.hurt",
  "combat.death",
  "combat.grapple.grabbed",
  "combat.grapple.thrown",
  "combat.attack.sword_shield",
  "combat.move.backstep",
  "combat.grapple.escape"
] as const;
export type HqHeroAction = typeof HQ_HERO_ACTIONS[number];
export interface HqHeroActionEntry {
  readonly id: string;
  readonly clips: readonly string[];
}
export type HqHeroSelection =
  | {readonly status:"selected";readonly action:HqHeroAction;readonly clip:string}
  | {readonly status:"missing";readonly action:HqHeroAction};

export class HqHeroActionCatalog {
  private readonly actions = new Map<HqHeroAction,readonly string[]>();
  constructor(entries:readonly HqHeroActionEntry[], available:readonly string[]) {
    const allowed = new Set<string>(HQ_HERO_ACTIONS);
    const inventory = new Set(available);
    const assigned = new Set<string>();
    if(inventory.size!==available.length||!inventory.size)throw Error("Invalid HQ hero inventory");
    for(const entry of entries){
      const action=entry.id as HqHeroAction;
      if(!allowed.has(action)||this.actions.has(action))throw Error("Unknown or duplicate HQ action: "+action);
      for(const clip of entry.clips){
        if(!inventory.has(clip)||assigned.has(clip))throw Error("Unknown or duplicate HQ clip: "+clip);
        assigned.add(clip);
      }
      this.actions.set(action,Object.freeze([...entry.clips]));
    }
    if(this.actions.size!==allowed.size||assigned.size!==inventory.size)throw Error("Incomplete HQ semantic catalog");
  }
  select(action:HqHeroAction,variant=0):HqHeroSelection {
    if(!Number.isSafeInteger(variant)||variant<0)throw RangeError("Invalid HQ clip variant");
    const clips=this.actions.get(action);
    if(!clips)throw Error("Unknown HQ action: "+action);
    return clips.length?{status:"selected",action,clip:clips[variant%clips.length]}:{status:"missing",action};
  }
}
