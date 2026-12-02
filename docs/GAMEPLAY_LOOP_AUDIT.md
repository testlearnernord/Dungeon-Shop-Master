# Gameplay loop audit — Alpha v54

Source checkpoint: [post-#441 main](https://github.com/testlearnernord/Dungeon-Shop-Master/commit/fb328b2cad94b4beae1784f49fbbb5377d820c61), 2026-12-02. Evidence, not a balance specification. Refs #428, #376, #294.

## Verified historical campaign evidence

[PR #434 matched progression workflow](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46701440009): seeds 42 and 7351, five days, absent and forge-used. Both use the real GameStore and scheduler. Scripted storefront service every 200 ticks bypasses pedestrian timing and employee work. No credit granted. Four candidate campaigns and four baseline campaigns. These results precede #441.

| Seed / policy | Settled fights | Wins | Peak level | Deepest floor | Living / entrants | Armed living | T2 slots | Merchant gold |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| 42 absent | 29 | 20 | 1 | 4 | 19 / 20 | 0 | 0 | 20 |
| 42 forge-used | 70 | 61 | 5 | 5 | 19 / 20 | 12 | 5 | 120 |
| 7351 absent | 30 | 26 | 1 | 4 | 19 / 20 | 0 | 0 | 20 |
| 7351 forge-used | 78 | 74 | 6 | 7 | 19 / 20 | 13 | 6 | 123 |

Supplied runs had 148 fights versus 59 without service; 135 versus 46 wins. This is a combined shop policy effect, not an isolated causal estimate for any one item. Initial seven dungeon heroes may spawn on floors 1–4, so maximum depth 4 is not necessarily a descent.

Individual progression remains uneven: seed 7351 forge-used ended with one level-6 hero and a mean living level of 1.63. In both absent runs all living heroes remained level 1 despite having gold. Historical rapid stair reversals (before -> after #434): 42 absent 0 -> 10, supplied 51 -> 6; 7351 absent 25 -> 8, supplied 204 -> 8. Ordinary repeated movement is not necessarily pathological.

## Economic evidence

| Gold / units | 42 forge-used | 7351 forge-used |
| --- | ---: | ---: |
| Opening treasury | 20 | 20 |
| Paid sales | 371 | 481 |
| Wholesale cost | 171 | 214 |
| Buyback cost | 100 | 164 |
| Closing treasury | 120 | 123 |
| T2 crafted | 9 | 10 |
| T2 sold | 5 | 6 |
| Coal bought / consumed / remaining | 6 / 6 / 0 | 22 / 7 / 15 |

Both merchant cash balances and material ledgers reconcile. Across both supplied campaigns, 65 of 109 units sold were bread or herbs. No used gear purchased; one Surveyor's Plan purchased in seed 7351. No credit or repayment observation. Coal scarcity in seed 42 is measured, not proof of persistent imbalance. Mana potion is intentionally outside ordinary shopping preferences in current source. Fixed prices do not establish stable long-run monetary utility. The current dungeon gold creation estimate is a residual, not an independently reconciled source ledger.

## Current combat evidence

[PR #441 focused combat workflow](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46767114521) completed successfully. 280 controlled cases per revision across two seeds, three floors, four preparation levels and solo/party compositions. Healthy ordinary T1: 26/30 solo wins and 40/40 party wins; one party participant died. Controlled actor inputs are not natural campaign exposure. The sampled combat results remained identical before/after #441; this does not demonstrate that autonomous party formation or novice initiative improved.

## Current matched campaign follow-up

Use the existing focused progression workflow, unchanged, which compares post-#433 main against the candidate based on post-#441 main using identical audit-only runner and two seeds/policies. #434 artifacts above provide an intermediate historical checkpoint. The comparison spans multiple runtime changes, not #441 in isolation. No new gameplay or regular CI changes.

The individual sampler records first observed weapon, armor and XP milestones, consecutive 50-tick unarmed level-1 Floor-1 exploration intervals, observed party membership, affordability of a starter weapon, uninterrupted no-XP intervals, actual portal arrival counts and last observed state. These are endpoint observations: no-XP time is not necessarily idle or blocked, combat may occur between samples, and first milestones are upper bounds. Party membership is not proof of productive cooperation. No new RNG calls, mutation, event scheduling or simulated service.

Results: [PR #442 focused run 46772936555](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46772936555) succeeded; four artifact pairs, all eight campaigns completed. Regular CI succeeded on 25bacdaf. The following candidate results use post-#441 runtime, with the audit-only sampler.

| Seed / policy | Wins (#433 -> #441) | Retreats (#441) | Deaths | Peak level | Deepest | Armed living | Paid sales | Merchant gold | Novice intervals | Party share | Unaffordable share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 42 absent | 30 -> 37 | 2743 | 1 | 1 | 4 | 0 | 0 | 20 | 26440 | 69.6% | 23.1% |
| 42 forge-used | 92 -> 155 | 217 | 1 | 9 | 9 | 12 | 504 | 140 | 12601 | 66.0% | 69.8% |
| 7351 absent | 33 -> 54 | 2 | 0 | 2 | 4 | 0 | 0 | 20 | 26916 | 51.6% | 0.8% |
| 7351 forge-used | 75 -> 133 | 1 | 2 | 7 | 8 | 16 | 518 | 142 | 3342 | 10.4% | 54.1% |

Versus historical #434, supplied wins rose 135 -> 288, paid sales 852g -> 1022g and deepest 7 -> 9; deaths across all four treatments remained 4. Merchant cash independently reconciles: 20+504-204-180=140; 20+518-240-156=142. The combined comparison does not isolate a single #441 change.

### P0 regression: immediate retreat / re-entry

Seed 42 absent has 2737 ordinary solo DPS encounters on Floor 3 against one monster, W0/A0, entry HP below 50%. All had zero attack starts, zero damage dealt/received, zero healing and unchanged mean HP ratio (10/41); total arena duration 1642.2s, 0.6s per entry. The supplied version records 211 equivalent entries. These are replay-derived exposure counts, not simply inflated party event copies.

The uniquely matching final candidate in absent is adventurer-7, 10/41 HP, 12 XP, 14g, level 1, no gear. Its day-end position remains (8,12) on Floor 3 on all five days, goal resupply/shop, backtrack phase, threat memory monster-1 at (7,12). Zero successful progress across daily snapshots; exact combat identity linkage and movement between observations require a targeted trace. Trace contact, retreat settlement, threat position, return route and next encounter admission. Do not mask with arena time caps, healing grants or teleport. The underlying return path may be blocked; ensure legitimate pursuit and escape are preserved.

Repeated sampled map reversals versus #433: 42 absent 3675 -> 5166, supplied 2272 -> 5610; 7351 absent 62 -> 23, supplied 1219 -> 332. Improvement is seed-dependent, not a general movement fix. Novice party time is not equivalent to successful progression: supplied seed 7351 novice intervals fell from 11802 to 3342 while party share fell from 69.6% to 10.4%. In supplied seed 42, 69.8% of novice intervals remain below starter weapon price. Inspect poor heroes separately from return-path failures. No-XP interval chains break at sampling gaps including dawn; 28750 ticks is an observed within-chain span, not an upper bound on lifetime stagnation.

No further gameplay changes are included. Tettel, credit, physical checkout, long-run stability and isolation of individual #441 mechanisms remain untested.

### Targeted reproduction before correction

The existing campaign evidence identifies a repeat but not the exact re-entry mechanism. Source inspection finds that ordinary retreat settlement retains the existing spatial hero position and the unresolved pack; the pack may remain ENGAGED until the subsequent world movement pass. Threat selection excludes ENGAGED packs; contact arbitration runs after hero and monster movement. A remembered or different visible pack may block the available evasive route. These are candidate mechanisms, not yet a confirmed causal chain.

Run `node --experimental-strip-types tools/analysis/retreat-reentry-trace.mjs` from the repository root. This is a bounded first-day trace of seed 42, absent storefront policy, adventurer-7, with the original 200-tick scripted service and 50-tick world sampling. It stops after eight consecutive unchanged-HP, no-effect retreat recordings at the same floor/site generation/tile within 100 ticks of one another, or at the first day boundary. Each example includes the exact replay participant, site and settlement tick, actual movement decisions, prior and subsequent positions, nearby route options, real pack modes, plan and return journey. Full trace is exported as JSON. No invented health, loot, stock or encounter; no runtime changes. A temporary focused workflow on the diagnostic branch runs this probe only; remove that workflow before a permanent merge. Do not interpret workflow success as reproduction: inspect the explicit reproduced flag and trace. The fix and focused regression must follow verified causality, preserving real collisions and ordinary retreat. No further five-day sweep is needed solely to obtain this first trace.

### Verified seed-42 trace and retreat system audit

[Focused trace run 46849596891](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46849596891), artifact 15587973394, reproduced eight successive zero-effect retreats of adventurer-7 on day 1 by tick 7350 (10 total retreats observed). Same Floor 3, monster-0, generation 0, tile (8,12), 10 HP before and after each 0.6s arena retreat. At tick 7320 the actual retreat settled; at tick 7350 the movement decision WAITING_FOR_SAFETY named monster-1. Known return step (7,12) was occupied by monster-1; monster-6 and monster-7 were also chasing nearby. The hero did not move, and contact arbitration reopened monster-0 at (8,12). This confirms a specific arena-to-map separation failure interacting with legitimate blocked escape routes. Do not equate repeated arena exits with actual successful dungeon escapes or tune overall retreat frequency using the contaminated counts.

Source-confirmed current asymmetry: settleSpatialDungeonCombat persists hero HP and consumed herbs, but on a non-win retains the unresolved map pack without per-actor HP or casualties. prepareSpatialDungeonCombat reconstructs full canonical Ghoul specs on the next entry. The pack earns no partial kill rewards under the current all-or-nothing settlement. Damage and partial kills are therefore lost on re-entry. This is a separate continuity/design question, not a proven cause of the zero-damage loop.

Before choosing balance changes, measure retreat requests versus actual arena exits, failed exits/deaths and stalemates; separate strategic avoidance, voluntary resupply and tactical retreat. Track time to first retreat, HP at decision, damage and casualties during retreat, actual separation and LOS loss, same-site recontact within 100/600 ticks, successful portal arrival and survival. Stratify by role, traits, gear, supplies, party size, floor, pack size and relative strength; retain denominators and deduplicate party replay copies. Measure enemy damage/casualties discarded at unsuccessful settlement and subsequent encounter HP. Include party splits and whether one vulnerable member can trigger withdrawal; inspect speed, exit geometry, pursuit, collision and actor formation. No arbitrary desired retreat percentage or guaranteed escape.

Design candidates requiring separate approval: persistent pack member health and casualties scoped to site generation; explicit world-clock recovery (if any), physical retreat handoff and genuine continued pursuit; exact single ownership of rewards and no duplicate respawn/loot. Consider whether partial kills award rewards immediately or remain tied to eventual pack clearance, and how other expeditions encounter a wounded pack. The live viewer must eventually project actual surviving pack strength if this design is implemented. No balance or save schema changes in the audit; the separately identified retreat handoff correction is described below.

### First correction candidate (PR #443)

Ordinary LIVE arena exits are now constrained by the real adjacent dungeon edges of the contact tile. A cardinal exit must lead to a walkable tile with no pack and no unresolved noncombat site (the latter would otherwise skip the normal loot/trap settlement). Diagonal arena exits do not correspond to a map edge. The current committed map is checked each combat burst; if another pack blocks the selected exit, the shared motor cancels the retreat and can select another genuine exit, or continue ordinary combat. Successful retreat commits surviving members to the corresponding adjacent tile, preserves visited knowledge, HP and consumed supplies, and records the physical walk in the existing replay. No extra movement scheduler, immunity, teleport across the map, altered damage, new saved field, or guaranteed escape. A draw/stalemate is still not a successful retreat. Boss and Combat Lab retain the original arena-only policy. This is a conservative handoff, not a fully geometry-matched arena; unresolved noncombat tiles are deliberately excluded pending a dedicated physical site-arrival design.

Focused tests cover blocked, reopened and invalidated exits, canonical motor behavior, actual seed-42 neighbor geometry and the original campaign trace. CI and candidate reproduction results are pending. The temporary workflow is not part of the permanent regular CI. The owner requested a single coherent PR rather than separate tiny corrections. The candidate now also persists ordinary Ghoul actor health and casualties in the existing map pack. The optional generation-bound packHp vector is committed only on settlement, with stable actor-slot identities (zero means dead); the next encounter contains only surviving fighters with their exact remaining HP. No passive enemy healing in this first policy. A renewed site generation begins pristine. Save validation checks finite HP, canonical maximum and pack capacity and reconstructs an active wounded encounter from its exact saved health vector. Old untouched packs have no vector and use the original seeded initialization; no migration or schema bump.

The original site reward pot stays deferred until the entire pack is defeated; partial kills award no immediate gold, XP or loot, and the final clearing expedition receives the single original pot. Simultaneous elimination resolves the site without survivor rewards. This avoids duplicate settlement, but the eventual division of reward among expeditions is an open balance/design question. The initially admitted pack count remains fixed after the first settlement; a later narrow contact uses distinct open Crypt arena slots instead of deleting surviving fighters. Visible AI estimates use living count and group risk discounts injury conservatively. The LIVE inspector reads committed health and surviving counts, including the active combat frame. These changes do not alter the base combat stats or recovery rates.

Verify partial defeat, preserved identity, no duplicate rewards, strict save/reload and real repeated contact before merge. Re-run matched campaign comparisons once these focused checks pass. No new content or permanent CI gate. The temporary trace remains on the PR until validation is complete.

### Focused candidate results and next matched comparison

Run [46866161797](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46866161797) on 34e073a completed all 78 focused tests and the complete first day (tick 28799). The earlier candidate trace timed out because the diagnostic loop incorrectly waited for tick 28800, which GameStore cannot reach without bedtime; corrected the diagnostic boundary and added a monotonic guard. The original seed-42 hero had zero retreats and died at Floor 3 with 12 XP/14g. Whole day: 25 unique completed fights, 11 hero wins, 12 arena retreats, two monster wins. All 12 arena exits recorded separation in the sampled replay copy; no deaths among the requested retreat fights, five surviving injured enemies with 261 HP damage, no partial kills in this short run. This proves elimination of the original repeated sequence in this seed, not overall balanced retreat success. Owner explicitly confirmed no passive Ghoul recovery; only ordinary site regeneration after full clearance (2–4 days). Added explicit elapsed-day/renewal test. Next compare against exact pre-fix main 6bcce60, two matched seeds and absent/forge-used, five days each, with new read-only counters for requested vs completed retreat, death after first request, actual adjacent separation, first subsequent contact (same generation within 100/600 ticks), shop arrival before next contact, and wound/casualty continuity across fights. Pending matched results; temporary workflow removed before merge.

### Completed matched results for #443

[Run 46866651929](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46866651929), head 754d678, exact pre-fix main 6bcce60, four matched five-day pairs. All workflows succeeded. Unique completed fights, not participant copies:

| Seed / service | Hero wins before / after | Arena retreats before / after | Deaths before / after | Peak level | Deepest | Paid sales | Merchant gold |
|---|---:|---:|---:|---:|---:|---:|---:|
| 42 absent | 23 / 23 | 2743 / 12 | 1 / 2 | 1 / 1 | 4 / 4 | 0 / 0 | 20 / 20 |
| 42 forge-used | 91 / 102 | 217 / 12 | 1 / 3 | 9 / 10 | 9 / 9 | 504 / 546 | 140 / 162 |
| 7351 absent | 33 / 33 | 2 / 1 | 0 / 0 | 2 / 2 | 4 / 4 | 0 / 0 | 20 / 20 |
| 7351 forge-used | 91 / 69 | 1 / 0 | 2 / 1 | 7 / 3 | 8 / 5 | 518 / 481 | 142 / 161 |

All 25 candidate arena escapes have a physical adjacent handoff, compared with 2963 non-separated baseline escapes. Candidate 26 fights requested retreat, 25 escaped, one ended in monster victory; one hero death after first request. Same-pack next contact within 100 ticks fell from 2954 to 18. Only one candidate escape was followed by shop arrival before the next observed combat contact (baseline two); 24 next contacts, 20 same generation. 27 candidate next-completed-encounter continuity checks, zero mismatches; no natural partial kills in these four campaigns, so partial kills are covered by controlled regression only. Candidate supplied sales 1027g versus 1022g; both supplied merchant balances rose. The lower seed-7351 peak/depth and two additional deaths overall warrant monitoring, not a blanket combat buff. No boss victory claim. The combined fix does not isolate a causal contribution from each changed subsystem. These are idealized shop-service campaigns, not employee tests. The temporary workflow is no longer needed and is removed. Existing progression workflow supplies the next observation run; its historical baseline is older, so do not equate that contrast with the exact pre-#443 comparison.

### Return-demand audit (owner approved)

At the end of the matched candidate campaigns, two living unarmed heroes with at least 9g remain in each supplied scenario (seed 42: adventurer-19 and -20, both no portal arrivals; seed 7351: adventurer-16 and -19, one and zero portal arrivals). In absent service the equivalent counts are 15 and 19; many have already visited an empty shop, demonstrating that affordability alone cannot establish decision failure. Day-five snapshots cannot establish how long each had the funds. Add read-only resupply telemetry using existing health/haul/upgrade policy and class starter prices. Classify consecutive 50-tick samples by need and actual backtrack, saved shop plan without journey, or no return; isolate combat and remains search. Measure longest continuous uncommitted need per hero, recent shop exit and caution, stationary vs moving committed backtrack, and by-goal/action exposure. Count overlapping needs separately but total intervals only once. Neither stationary samples nor old injuries/loot or wallet affordability establish a bug. Future work: trace longest genuinely unserved cases, distinguishing stock, money, pathing, party decisions and old no-stock feedback before changing the return policy. No runtime, stock, price or threshold change in this telemetry extension.

### Resupply exposure results and scheduler distinction

[Run 46867656306](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46867656306), candidate 0efd26d; regular CI 46867651005 also succeeded. Five days per seed/service. The candidate numbers below are observational and include finished explorers; the older historical baseline of this existing workflow is not the exact pre-#443 revision.

| Seed / service | Eligible intervals | Need intervals | No return | Backtrack | Shop plan only |
|---|---:|---:|---:|---:|---:|
| 42 absent | 32335 | 26986 | 20524 | 6462 | 0 |
| 7351 absent | 36396 | 35620 | 32536 | 3084 | 0 |
| 42 forge-used | 32422 | 5382 | 3435 | 1947 | 0 |
| 7351 forge-used | 35849 | 5914 | 4984 | 930 | 0 |

Both supplied campaigns: affordable starter weapon 6046/7643 intervals without return (79.1%); armor 614/730 (84.1%); sufficient salvage 1759/2358 (74.6%); low health 0/729; T2 upgrade 0/46. Total overlapping-need union 8419/11296 intervals without a committed return (74.5%). These are hero-time intervals, not a count of heroes or failed shopping decisions. Old stock feedback and prior visit history are relevant. The initial result confirms a shopping-demand exposure, not a causal defect.

Source-confirmed scheduler concern: commitDungeonTick skips explorers whose liveDungeon.heroes record has finished=true; a route yielding completed without travel can set that flag, and finishLiveDungeonDay clears the records at dawn. Therefore some nominally exploring heroes cannot reconsider their needs or new opportunities during the rest of the day. Do not equate this with deliberate refusal to shop. Split finished vs non-finished endpoint intervals and transition intervals, with longest spans and examples. Also correct coordinate sampling: a hero can retain multiple per-floor exploration checkpoints, so indexing only by hero ID overwrote its current-floor coordinates. Earlier stationary/moving totals were incomplete; do not use them to diagnose pathing. The corrected sampler keys by floor and hero, reporting missing position intervals separately. Measure these distinctions before changing the scheduler or return policy. The underlying runtime has not changed in this extension. No new PR or workflow.
 
### Scheduler confirmation and isolated correction

[Run 46872523930](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46872523930) (379b1eb, CI 46872523897 succeeded). Corrected current-floor sampling produced zero missing return positions and no finished backtrack intervals. No-return exposure by scheduler state:

| Seed / service | Finished | Active | Transition | Total |
|---|---:|---:|---:|---:|
| 42 absent | 12776 | 7716 | 32 | 20524 |
| 7351 absent | 24136 | 8341 | 59 | 32536 |
| 42 forge-used | 2318 | 1112 | 5 | 3435 |
| 7351 forge-used | 1900 | 3080 | 4 | 4984 |

Supplied scenarios: 4218/8419 (50.1%) no-return intervals had both endpoints flagged finished. Of affordable-starter no-return intervals, 3670/6046 (60.7%) were finished. Seed 42 hero-8 was finished from tick 28850 to 57550 (28700 ticks = 1435 unpaused seconds), floor 1 (16,15), 109 known tiles, 9g, full/healthy 39 HP, no weapon or supplies, farm/stay, last shop exit tick 5000. Seed 7351 hero-12 had a 27850-tick finished span with 9g and no previous shop exit. Hero-10 had a 27400-tick finished span on Floor 4 carrying 9 materials and 62g. These are real frozen scheduler spans, not inferred refusal. Active no-return examples remain, including 28750 ticks of unchanged material need on Floor 4, so removing the flag alone does not establish a complete demand fix.

Owner approved correcting the legacy daily suspension. Remove finished-based eligibility, party and rendezvous gates; ordinary living heroes remain eligible even on completed routes. Preserve explicit non-exploring states, real combat reservations, return journeys, depth reconsideration, normal world cadence and current checkpoint structure. No repetitive completion events on unchanged quiet ticks. Added production-scheduler regression covering an exhausted floor, previously finished checkpoint, repeated same-day decisions and JSON reload. No change to shopping thresholds, affordability, loot or Ghoul parameters. The next comparison must separately assess active opportunity exposure, actual purchases, idle/event growth and runtime cost. Until verified, no claim of improved economic outcomes.

### Continuous scheduler result and exhausted-route resupply

[Run 46873444269](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46873444269), candidate 28e5190 (CI 46873444361 succeeded), compared to the candidate 379b1eb of run 46872523930, identical seed/service/5-day audit.

| Seed / service | Need without return before / after | Finished subset before / after | Portal arrivals | Paid gold | Peak level | Deepest | Deaths |
|---|---:|---:|---:|---:|---:|---:|---:|
| 42 absent | 20524 / 20899 | 12776 / 0 | 39 / 37 | 0 / 0 | 1 / 1 | 4 / 4 | 2 / 2 |
| 42 forge-used | 3435 / 3435 | 2318 / 0 | 32 / 32 | 546 / 546 | 10 / 10 | 9 / 9 | 3 / 3 |
| 7351 absent | 32536 / 34608 | 24136 / 0 | 62 / 52 | 0 / 0 | 2 / 2 | 4 / 4 | 0 / 0 |
| 7351 forge-used | 4984 / 2397 | 1900 / 0 | 30 / 26 | 481 / 472 | 3 / 6 | 5 / 6 | 1 / 1 |

All observed living no-return scheduler suspensions eliminated. Supplied total no-return exposure 8419 -> 5832 (30.7% lower), unique ordinary wins 171 -> 179, final armed living heroes 28 -> 28, merchant balance 323 -> 337. Final ledger events 1126 -> 1092 and 978 -> 1068 in supplied cases; not a controlled CPU benchmark. No new separation failure. Seed 42 hero-8 still has an entire 28750-tick active interval chain with 9g, no weapon, no supplies, 109 visited cells and no recent exit. Seed 7351 hero-12 similarly has 9g, 122 visited cells and no previous shop exit. Hero-3 on Floor 4 has an unchanged haul of 6 materials and T1 gear without returning. The scheduler no longer suppresses decisions, but requiring a fresh reward can prevent shopping on an exhausted route.

Candidate policy: on a completed route, use existing elective revisit interval (7200 ticks) and actual owned gold/gear/haul to allow an affordable first class weapon or an existing sale-worthy haul even without fresh rewards. Preserve current stair commitments, known reachable resource goals, cautious recovery, depth reconsideration and ready boss expeditions. No automatic purchase or extra healing; no shop stock omniscience. Use the existing physical return and portal. A failed visit can be reconsidered after six unpaused minutes, not every step. Tests cover affordability, no new reward, cooldown, existing physical portal and deterministic reload. Evaluate against the preceding candidate under identical scripted service; do not treat absent-shop trips as successful supply. No changes to prices, population, or loot generation.
 
## Open investigation priorities

1. Compare individual novice stagnation, actual weapon acquisition and party participation after #441. Trace longest cases through committed goals, visible threats, reachable resources and support choices; do not infer a bug from one counter.
2. Isolate T1-only, consumables-only and supplied/forge policies; then extend to ten days only if warranted.
3. Compare physical staff service with and without Tettel; track queue waits, task completion, blocked jobs and stock availability.
4. Test credit-enabled service and independent gold-source reconciliation. Credit repayment requires paid checkout and preserves 14g; possible liquidity or repayment traps remain hypotheses.
5. Inspect used-gear circulation, corpse recovery, discovery-to-expansion and long-run demand. Manual acceptance remains open.

The initial audit was read-only; #443 includes the explicitly approved retreat and pack-continuity correction. This latest measurement extension changes no production runtime or normal CI definition.
