# Cellar Forge V0.1 / V0.2 — material-to-gear contract

> Manual acceptance is tracked in #294.

## One physical chain, one source of authority

1. Ordinary committed dungeon **Ghoul fights** roll deterministic real loot,
   including **Ghoul Leather**. Iron Ore and Coal are existing dungeon salvage.
2. Living **physically returned** adventurers with affordable forge materials
   walk to the open Recovered Goods Chest before shopping. Galvik automatically
   pays the canonical price from real gold at its service dock.
   `dungeonBuyback.ts` moves the paid material into
   `shopEconomy.materialStorage`; the 24-slot bag remains for merchandise.
   Other finds and unpaid materials stay with their owner.
3. Galvik approaches the **physical anvil in the cellar**, uses E or clicks it,
   and deliberately forges one item. `cellarForge.ts` checks all inputs and
   bag capacity before one atomic transaction, consuming every input once.
4. Exactly one crafted T2 item enters Galvik's bag. Ordinary sales
   use a shelf. Accepted commissions reserve the unit for counter collection.
   Both use an unpaid cart and staffed checkout. Forging alone adds **zero merchant income**.
5. The hero equips only their **class-compatible** new gear, and the existing
   60Hz `groupCombat.ts` uses the same tier data as the UI and floor 10.

## Workmanship and hand forging

T1/T2 is the equipment tier. Each physical piece also has one grade.
Wholesale and Quick forge supply Common. Dungeon equipment rolls independently
for each actual drop from site, cycle, drop index and item ID without advancing
the combat RNG. The initial weights are 73/18/7/2. Better quality can replace
equipment of the same tier. Role restrictions and tier priority still apply.
Prices stay fixed so the buyer can always afford the quoted order.

| Grade | Score | Extra damage on weapon | Extra armor on weapon | Extra armor on vest |
| --- | ---: | ---: | ---: | ---: |
| Common | 0–47 | 0 | 0 | 0 |
| Fine | 48–71 | 1 | 0 | 1 |
| Superior | 72–89 | 1 | 1 | 2 |
| Masterwork | 90–100 | 2 | 1 | 3 |

Hold W or the bellows button to reach the gold band. Click each mark as its
ring closes, or aim with A/D and strike with Space. R turns the workpiece
after three contacts. The reverse requires three more. The vest uses tension
and rivets. Each recipe has its own beat and target sequence. A misplaced
blow lowers the score. Under 30% the piece needs attention before the next hit.
The modal pauses world time. Closing early spends nothing. The sixth contact
commits one recipe after replaying the inputs in the store and checking bag
space, supplies and the optional customer request. No partial work is saved.

## Customer orders

A missing standard T2 upgrade triggers the normal restock bubble. A T1 owner
with a premium finish seeks at least that finish on T2. A T2 owner can seek
the next existing grade up to Masterwork. This is a trial rule. A matching
shelf unit sells normally. Only an unmet, affordable quality goal produces
an offer at the waiting spot. There is no quality surcharge or premium credit.
The anvil lists offers by deadline. A Fine+ request also accepts Superior
or Masterwork. A lower result consumes materials and becomes ordinary
stock. The request remains open. Existing accepted orders without a minimum
retain their original terms.

During the short offer, decline to end the visit, ignore it for normal expiry,
or use the cellar directly for same-visit shelf service. Accept in the shop to
replace the timer with a commitment through the end of the next game day.
The buyer leaves normally. Their shopping budget excludes the agreed price
until payment. A fresh need, injury or fight does not teleport the buyer.

Forge for the named buyer or reserve a spare bag unit. The selected grade
occupies bag space and cannot be stocked, discarded or given on credit.
Release frees it without refunding materials. The buyer heads home via the
existing dungeon route when ready. Allow one extra day beyond the due date
for travel. Death, lost eligibility, insufficient gold, missed delivery or a
no-show frees the hold. A queued ticket survives midnight and interrupted
checkout. Only manual or employee checkout consumes the unit, equips it and
transfers the quoted gold. No commission tips, deposits or late fees.
See `tests/unit/forgeOrders.test.ts`.

## First-tier product matrix

| Hero | T1 wholesale | T2 forge-only | Primary authentic advantage |
| --- | --- | --- | --- |
| TANK | Sword & Shield (one Weapon item) | Forged Sword & Shield | Melee damage plus extra protection |
| DPS / DD | Spear | Forged Spear | Stronger damage and melee reach |
| HEALER | Staff | Forged Staff | Magic heal charges and magical/ranged attack |
| All | Leather Vest | Ghoul Leather Vest | Armor and lower actual trap damage |

Initial, deliberately small recipes:
- Each T2 weapon: **1 Iron Ore + 1 Coal**.
- T2 Ghoul Leather Vest: **2 Ghoul Leather**.
- No free materials, invented smithing timers, recipe RNG, T2 wholesale,
  offscreen auto-crafting, free shelves, or new merchant authority.

## Compatibility and visuals

- The existing `iron-sword` economic ID is now the Tank T1 Sword & Shield.
  The existing `leather-vest` is the T1 armor for every class.
  The two historical internal equipment labels `Iron Sword` and `Leather Vest`
  remain valid for real recorded T1 objects; the displayed names clearly show
  the tier. Other T1/T2 gear has distinct stable item IDs.
- The V0.2 equipment presentation pass replaces the initial stock fallback
  with separate authored GLBs for every weapon family and tier. Shelves
  and carried products share these canonical models; equipped heroes
  retain their role-specific meshes with tier details. See
  [Equipment presentation V0.2](EQUIPMENT_PRESENTATION_V02.md).
- Use the current simulation version from `gameState.ts`. Saved commissions are optional and validated when present. Current-format Save/Load must be deterministic.

## Verification and next step

- Real buyback payment, 3 material reserve values, exact recipe consumption,
  full bag rejection, true T2 sale/upgrades, class enforcement, 60Hz fight
  effect, Ghoul-only leather source and strict Save/Load have explicit tests.
- Human sign-off still requires physically using the cellar anvil, stocking a
  shelf, completing a staffed sale, seeing new weapon meshes and comparing
  fights without/with T2, plus FPS/audio inspection.
- Current acceptance belongs in [Roadmap](ROADMAP.md); prior forge evidence is indexed in [History](HISTORY.md).

### Reproducible counter trial

Seed 7351 in `forgeOrders.test.ts` uses Leif Heron as a healer. With the
Masterwork grade supplied directly at exit, he returned at tick 470 (23.5
seconds). The trial skips player travel, smithing time and physical queue
movement. After one 25g payment, the next expedition used 7 weapon damage
and 3 magic heals, up from 2 and 1. At the standard buyback prices, one
ore and one coal cost 4g together, leaving 21g before other costs. The
fixture supplies materials and checks the sale separately. This single
case cannot estimate organic conversion, failure rates or player effort.

## V0.2 B — autonomous supply chain

- A real chest or Ghoul victory can trigger a haul return at the canonical
  material threshold (four early-game units, higher for prepared explorers), only when LIVE settlement actually increases ownership. Dry fights
  and stale unsold stock alone do not restart a shop journey.
- Existing backtracking, the entrance tile and portal transit own arrival.
  Material ownership stays with the hero until the actual automatic paid drop-off.
- Credit uses canonical gear names and class/tier checks, consumes real stock
  and records debt without creating merchant revenue.
- Bounded integration fixtures use generated sites and the real 60Hz motor,
  with controlled prior inventory, position and budget; physical browser
  checkout also checks departure. Reentry now uses the shared health-dependent world-clock recovery.
  Historical integration fixtures are not a manual full-campaign sign-off.

- A won Ghoul encounter atomically resolves the site and removes the live map
  occupant in the same combat tick. Saving before the next movement step is
  valid; the strict validator is not relaxed to accept a defeated pack.

- The unique workshop moves and rotates through the existing P furniture editor. The entire rotated footprint and local positive-Z working approach must have floor support and remain free of other furniture, the stair landing and the pond basin. Preview, commit, save validation and employee navigation share that placement; the anvil, hearth, collision bodies, flame, light and craft sparks follow one visual root. The optional saved pose means default placement until the first move; no additional forge or recipe state is created.

## Automatic physical intake (introduced in Alpha v41)

The open Recovered Goods Chest replaces manual offer purchase UI. The existing customer motor walks to the reserved service dock, pauses for the drop-off gesture and invokes the sole paid buyback mutation once for the affordable haul. The unique chest can move through P and rotate through Q/R while no loot customer owns its dock. Its physical hull, service clearance, customer claims and buyback transaction use the same rotated saved shop-layout pose. One receipt per unit is committed atomically. Materials bypass the bag and enter the three workshop reserves. Insufficient funds leave unpaid goods with their owner; a closed chest is skipped. The player can toggle the real lid and acceptance with E or click; state is saved. The log is read-only. No new economy, automatic crafting or second pathfinding motor.
