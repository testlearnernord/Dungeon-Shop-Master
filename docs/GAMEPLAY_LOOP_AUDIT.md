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

Results: pending execution of the focused workflow. Do not report the historical data as post-#441 results.

## Open investigation priorities

1. Compare individual novice stagnation, actual weapon acquisition and party participation after #441. Trace longest cases through committed goals, visible threats, reachable resources and support choices; do not infer a bug from one counter.
2. Isolate T1-only, consumables-only and supplied/forge policies; then extend to ten days only if warranted.
3. Compare physical staff service with and without Tettel; track queue waits, task completion, blocked jobs and stock availability.
4. Test credit-enabled service and independent gold-source reconciliation. Credit repayment requires paid checkout and preserves 14g; possible liquidity or repayment traps remain hypotheses.
5. Inspect used-gear circulation, corpse recovery, discovery-to-expansion and long-run demand. Manual acceptance remains open.

No gameplay parameters, save schema, CI definitions or production runtime were changed by this audit.
