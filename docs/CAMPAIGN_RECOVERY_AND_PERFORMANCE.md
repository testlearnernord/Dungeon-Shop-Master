# V62 campaign recovery and simulation performance — 2026-12-28

Refs #428, #599, #376, #623, #294. Baseline #628/#629, navigation and monster corrections #630/#633; no economy or progression rebalance in this checkpoint.

## Recovered evidence

All eight original 100-day reports from the December 27 [baseline](CAMPAIGN_BASELINE_V62.md) were recovered. An additional matched post-fix experiment produced one full report and seven incomplete campaigns. The original baseline and post-fix raw reports, daily JSONL files, logs and SHA256 manifest were archived together in the project owner's private archive `DSM-v62-campaign-recovery-2026-12-28.zip`. [The post-fix daily summary](campaign-v62-post-fix-daily.csv) retains all 575 completed days in the repository. The diagnostic runner was stopped, not resumed; daily observations are not loadable save states.

| Seed | Store | Light | Observed days / 100 | Deaths | Deepest | Shop gold | Living hero gold |
|---|---|---|---:|---:|---:|---:|---:|
| 42 | absent | passive | 100 | 10 | 8 | 20 | 9,224 |
| 42 | absent | kindle-shortcut | 90 | 11 | 8 | 20 | 10,040 |
| 42 | forge | passive | 42 | 13 | 10 | 3 | 8,959 |
| 42 | forge | kindle-shortcut | 45 | 6 | 10 | 4 | 10,629 |
| 7351 | absent | passive | 99 | 6 | 8 | 20 | 9,663 |
| 7351 | absent | kindle-shortcut | 93 | 6 | 8 | 20 | 10,329 |
| 7351 | forge | passive | 60 | 54 | 10 | 2 | 6,082 |
| 7351 | forge | kindle-shortcut | 46 | 26 | 10 | 0 | 9,394 |

Only seed 42 absent/passive has a 100-day matched final report. Adjacent sampled A–B–A–B continuation reversals fell from 104,887 / 271,930 (38.57%) to 1,784 / 248,145 (0.72%). World site cycles: 108 → 104; deaths: 6 → 10. XP growth was observed on day 100 in both. This is strong evidence against the particular navigation pathology, not proof of improved survival or overall balance. In the other seven cases, the last observed day still had an XP change among living heroes, but none of the post-fix forge cases reached the historical post-boss stagnation window (day 69 onward). No claim that all campaign stalls are fixed.

## Merchant signal — separate liquidity and veteran demand

From day 20 onward the four post-fix forge cases ended 94 of 117 observed days with at most 5 gold in the treasury; all four finished their observed intervals with 0–4 shop gold and 6,082–10,629 living hero gold. The scripted procurement policy buys eligible salvage as long as it can afford it. This is not a measured physical-store policy or proof of a structural loss. Valuable inventory is not cash.

| Seed / light | Last ten observed days | Bread sold | Healing herbs sold |
|---|---:|---:|---:|
| 42 passive | 33–42 | 288 | 74 |
| 42 kindle-shortcut | 36–45 | 89 | 29 |
| 7351 passive | 51–60 | 79 | 134 |
| 7351 kindle-shortcut | 37–46 | 238 | 130 |

Supply sales have not uniformly collapsed. Aggregate sales do not identify veteran buyers, usage or need; compare per-role/level/gear cohort and unmet demand before tuning. Equipment saturation at T2, limited meaningful quality goals and gold accumulating with living heroes justify a scoped veteran-economy design. Distinguish gold transfer (hero pays shop, shop pays materials/staff) from a net sink (real upkeep/service/material cost removes gold from circulation). Do not invent compulsory purchases, passive taxes or arbitrary durability to force a target.

## Performance checkpoint

A one-day, same-seed and same-policy real GameStore comparison (seed 42, forge, kindle-shortcut, progression loop, commission-demand and state-digest enabled, CPU profiling on) compared the composite merged baseline with the optimized candidate. Same host, different concurrent load: wall time 29.4s → 9.1s (about 3.2x faster in this sample). CPU profile elapsed 29.28s → 8.85s. The complete JSON report and the daily JSONL were identical; state digest `a00e967b1ac4df8cfbdc96695023f3baeb57ddba28c1b8f7cba3fc3eeab344c7`. These numbers are not a 100-day speed estimate or browser FPS benchmark.

- The canonical expedition geometry is memoized in a bounded 64-entry LRU, keyed by seed, floor and applicable persistent/timed interventions. Own and freeze returned geometry; never freeze saved terrain edits. Stair memoization is restricted to these immutable layouts. No new map, scheduler, RNG, simulation shortcut or persistent data.
- Grid BFS avoids per-cell neighbor-object allocation while retaining cardinal tie order, flood depth and wall rules.
- 108/108 core unit tests passed; the wider focused suite passed 114/115. The remaining `dungeonLayout.test.ts` shaped-room/no-spur assertion also fails on the unmodified baseline (not in normal core CI). Keep that separate under #574; do not weaken the test or redesign maps in this change.
- New tests cover cache identity and eviction, seed/terrain/light/water changes, immutable ownership and exact reference BFS paths.

## Operational rule

Normal PR CI remains unchanged. Manual workflow `Long-run Gameplay Simulation Audit` has a new `matched-v62-compare` scope: 15 days, two seeds × two storefront policies × two lighting policies, separately isolated jobs. A bounded simulation-step timeout leaves time for artifact upload; every completed day is appended to a newly claimed JSONL file, and completed reports are atomically replaced. Use a fresh working directory per local invocation. This protects observations after normal controlled failure/timeouts, not runner loss or forced cancellation before upload; it does not resume saved games. The original opt-in long campaign remains available and now includes partial daily telemetry. Do not automatically start either matrix.

For precise local parity, run the following in a fresh directory against the desired checkout (Node 22 or newer and installed dependencies):
```sh
AUDIT_DAYS=1 AUDIT_SEED=42 AUDIT_MODES=forge \
AUDIT_GALLERY_TREATMENTS=kindle-shortcut AUDIT_PROGRESSION_LOOP=1 \
AUDIT_COMMISSION_DEMAND=1 AUDIT_PULSE=1 AUDIT_STATE_DIGEST=1 \
node --experimental-strip-types /path/to/repo/tools/analysis/gameplay-100day-audit.mjs
```

Compare complete reports, daily rows and digest. Use short matched comparisons for new changes; return to late post-boss cases only for a specific remaining question. Manual play, rendering, price balance and employee service remain open.
