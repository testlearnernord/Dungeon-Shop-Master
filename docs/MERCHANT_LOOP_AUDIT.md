# Merchant loop — v62 measurement checkpoint

Refs #599, #376, #595. No gameplay, price, reward, tier, save schema, or
equipment-art change. The purpose is to establish a reliable measurement
before designing new merchant unlocks or special equipment.

## Restored diagnostics

- The ledger accounting projection is pure and can be tested without loading
  browser CSS, UI or Babylon. The same functions still serve the nightly ledger.
- The purchase-to-boss contract uses the current displayed equipment names
  while retaining stable saved gear IDs. Other tests select an actual ordinary
  guardroom/crypt chest instead of assuming the authored Catacombs are random.
- Geometry diagnostics now call the production walkability predicate: deep
  water is not a walkable tile. On the four sampled Floor 02 seeds, all actual
  walkable tiles and every authored site have starting routes.
- Current `relic-buyback` receipts are non-material discovery expenses.
  The historical `discovery-buyback` category remains understood by the ledger.
- Report first actual craft, paid T2 receipt, the same buyer's recorded shop
  exit and later sampled real dungeon exploration. The first craft is not
  necessarily the first sold item. Fungible gear does not gain invented
  individual provenance.

## One-day diagnostic run

    AUDIT_DAYS=1 AUDIT_SEED=7351 AUDIT_MODES=absent,forge-used AUDIT_PROGRESSION_LOOP=1 node --max-old-space-size=6144 --experimental-strip-types tools/analysis/gameplay-100day-audit.mjs

Same seed and horizon. The real world clock, combat, dungeon loot, material
ownership, shop mutations and receipts execute. The audit scripts idealized
service arrivals and stocking; it does not simulate browser NPC walking or a
human's response time. Neither treatment casts Galvik terrain spells. This
is a merchant-policy comparison, not a causal estimate of Galvik powers.

| Indicator | Merchant absent | Scripted active shop + forge + used gear |
| --- | ---: | ---: |
| Living heroes at dawn | 11 | 12 |
| Deaths | 1 | 0 |
| Deepest floor reached | 4 | 5 |
| Paid units (all items) | 0 | 35 |
| Gold from paid units | 0 | 288 |
| Treasury at dawn | 20 | 90 |
| Materials bought (ore / coal / leather) | 0 / 0 / 0 | 13 / 10 / 5 |
| Materials consumed (ore / coal / leather) | 0 / 0 / 0 | 5 / 5 / 4 |
| Materials left (ore / coal / leather) | 0 / 0 / 0 | 8 / 5 / 1 |
| Paid buyback expense, all types | 0 | 82 |
| T2 units crafted | 0 | 7 |
| T2 units paid and equipped | 0 | 4 |

The active run crafted one sword & shield, three spears, one staff and two
leather vests. Two spears and both vests sold; three T2 units remained stocked.
82g buyback = 66g materials + 4g used gear + 12g Surveyor's Plan. No deficit,
failed checkout or outstanding debt. Real material and T2 stock conservation
checks passed. This is a one-seed one-day smoke, not final balance evidence.

### Measured sequence (20 ticks per game minute)

- Tick 800 (40 game minutes): first T2 craft, sword & shield.
- Tick 22,400 (18h 40m): first paid T2 sale, forged spear to adventurer-5 for
  25g; same committed buyer exits the shop at that tick under scripted service.
- Tick 23,600 (60 game minutes after that sale): the same buyer is observed
  exploring Floor 04 with Forged Spear and Ghoul Leather Vest.

The large interval shows why recipe availability alone is not good evidence
of merchant progression; demand, class mix, budget and return timing matter.
It is not the lifetime lag of one specific crafted item.

## What to do next

Compare additional seeds and longer horizons, then test passive Galvik versus
real validated terrain casts with the same merchant staffing. Record recipe
availability, stocking delay, affordability, paid conversion, and the same
hero's next use in combat. Use actual browser service measurements separately.
Do not add gear tiers, recipe prices, or unlocks simply because one seed was
successful. First propose a specific preparation choice (e.g. local darkness
and real consumables, or risk/speed across water) for owner review under #595.
