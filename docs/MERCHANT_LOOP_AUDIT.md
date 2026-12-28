# Merchant loop — v62 measurement checkpoint

Refs #599, #376, #595. No gameplay, price, reward, tier, save schema, or
equipment-art change. The purpose is to establish a reliable measurement
before designing new merchant unlocks or special equipment.

## Premium demand and counter trial (#599, #619)

Run from the repo root with Node 24. Save each JSON report before rerunning.

    AUDIT_DAYS=3 AUDIT_SEED=7351 AUDIT_MODES=forge,forge-used AUDIT_COMMISSION_DEMAND=1 AUDIT_STATE_DIGEST=1 node tools/analysis/gameplay-100day-audit.mjs
    AUDIT_DAYS=3 AUDIT_SEED=7351 AUDIT_MODES=forge AUDIT_COMMISSION_TRIAL=1 AUDIT_STATE_DIGEST=1 node tools/analysis/gameplay-100day-audit.mjs

Repeat the first command with seed 42. Each row describes one run. Adding
used gear purchasing produced the same counts and gross sales per seed.

| Seed | Forecasts | No premium upgrade | Insufficient gold | Other basket | Matching premium shelf | Confirmed offers | Gross sales |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 42 | 46 | 31 | 3 | 12 | 0 | 0 | 755g |
| 7351 | 62 | 31 | 0 | 25 | 0 | 6 | 872g |

Counts describe scripted decisions, not unique visitors. The observer asks
the real gear preference function whether the same hero could want a premium
item at its catalog price, then checks actual funds and allocated shelf lines.
A different basket takes precedence over a request even when gold remains.
Only an available order after the request starts counts as an offer. Other
needs, pending carts/contracts, held units and unconfirmed forecasts are
separate buckets (all zero here). The baseline lets offers expire.

The trial accepts the first craft request with materials available, scores
six ideal strikes through the store and services the buyer's actual counter
ticket. It attempts one order per run. It never credits a missing return.
Inspect commissionTrial for the accepted ID, quote, ticks, equipment and
first sampled post-payment expedition. An absent paid tick means no observed
payment. The shop is scripted every 200 ticks. No human timing, employee
workload or browser movement is inferred.

Seed 7351, forge only, day 3. At tick 73,200 adventurer-5 requested a
Fine or better forged spear (clock-6220). One ore and one coal from the
buyback-funded reserve went into a Masterwork spear. The buyer paid 25g
at 74,600, a wait of 1,400 ticks. At 75,000 the hero was exploring Floor 07
with that weapon and grade. Gross sales rose from 872g to 897g and final
cash from 218g to 247g. The cash difference includes other transactions.
The six baseline offer observations do not imply six distinct buyers or
six lost sales. This single paired result supports a longer trial before
changing prices or unlocking rewards.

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

## Matched Galvik intervention — two-seed v62 checkpoint

Run one game day per treatment using the same scripted `forge-used`
storefront, same seed, world clock and actual shopping/forge commands:

    AUDIT_DAYS=1 AUDIT_SEED=7351 AUDIT_MODES=forge-used AUDIT_GALLERY_TREATMENTS=passive,kindle-shortcut AUDIT_PROGRESSION_LOOP=1 node --max-old-space-size=6144 --experimental-strip-types tools/analysis/gameplay-100day-audit.mjs

Repeat with `AUDIT_SEED=42`. The output contains two reports tagged with
`galleryIntervention.treatment`. The opt-in diagnostic chooses at most
three unlit tiles along the geometric shortest stairs-to-stairs route,
greedily maximizing newly illuminated route cells. It uses the real terrain
preview and GameStore cast, verifies mana payment, and preserves physical
tiles. All casts execute before advancing time. This is a fixed intervention,
not an optimized human strategy or a portable light item simulation.

| Observation | 7351 passive | 7351 lit | 42 passive | 42 lit |
| --- | ---: | ---: | ---: | ---: |
| Mana spent at tick 0 | 0 | 30 | 0 | 30 |
| Dark cells on 27-cell route | 15 | 0 | 15 | 0 |
| Dark floor cells | 64 | 33 | 68 | 37 |
| Committed Floor 3 → 4 crossings | 2 | 6 | 7 | 7 |
| Sampled total hero ticks on Floor 3 | 62,598 | 97,599 | 132,996 | 100,797 |
| Heroes reaching Floor 4 or deeper | 6 | 9 | 8 | 8 |
| Deepest floor reached | 5 | 5 | 5 | 5 |
| Paid items | 35 | 40 | 36 | 36 |
| Paid gross sales (gold) | 288 | 317 | 254 | 267 |
| Shop treasury at dawn | 90 | 101 | 66 | 93 |
| T2 units crafted | 7 | 7 | 5 | 6 |
| Paid T2 units | 4 | 4 | 2 | 3 |
| Deaths | 0 | 0 | 0 | 0 |

All four runs passed their ledger conservation checks; no failed checkout
was recorded. The three casts cost 30 mana and removed 15 dark route cells
in both seeds. More paid gold was observed in both lit runs, but crossings,
dwell time and crafting changed differently by seed. The second seed
already had seven descents without intervention and did not improve that
count. Neither run demonstrates a universal benefit or that a torch predicts
the same outcomes: permanent fixed lights alter both monster and hero sight,
and changed travel can change RNG exposure, combat, and shopping. One day
and two seeds are not balance evidence. The scripted shop is not browser
pedestrian/service timing.

## First preparation candidate — carried light (proposal, not implemented)

A real, purchasable **torch bundle** for Lantern Galleries is the smallest
candidate to test under #595. A paid checkout transfers limited charges to
the hero's actual inventory; no free stock, remote requests, player-issued
expedition permission, or artificial sight bonus. A hero anticipating dark
passages may choose to buy it after essential healing/food and before optional
expensive gear if budget allows. Charging and pricing are open for owner
review; model finite unpaused-world duration, not a UI timer.

- A hero chooses to ignite one torch when approaching a dark, known passage;
  no foreknowledge of unrevealed monsters or treasure. Party members can
  benefit from the same carried source while nearby. It must not reveal
  other rooms or permanently light the map.
- Project one moving, wall-bounded source into current local sight. Hero and
  monster vision both react to actual light; carrying it can attract trouble.
  Preserve conservative historic sight and existing physical route choice,
  no teleport, automatic combat buff or separate sight engine. Use the same
  source coverage rules as the floor's lanterns with a provisional three-step
  footprint subject to review. Paused gameplay freezes charge use.
- Require visible flame, hand-held or externally mounted source using the
  existing rig/attachment path, warm local lighting, ignite and burn-out
  effects and mixer cues. No general equipment-model overhaul.
- Use real supplier purchase, bag, shelf and cart, receipt, owned units and
  use records. Broaden strict schema only if necessary for actual inventory
  and expiry; no compatibility migration, and no free kit on loading.
- Test same-seed, same-stock-shop runs with torch unavailable/available, with
  and without fixed Galvik lights; record demand, prices, paid units, fire
  use, route crossings, encounters and money. A purchase must not become a
  false guarantee of survival or floor access.
- The next floor-specific option could be wading gear for Floor 02 that
  mitigates depth-one movement cost without making depth-two tiles walkable.
  That is a separate proposal, not part of this candidate.

No new item, charges, price, tier, image/mesh redesign, or save fields are
introduced by the audit. Review the first equipment mechanics before coding
their economy, runtime, rendering and save contract as a feature.
