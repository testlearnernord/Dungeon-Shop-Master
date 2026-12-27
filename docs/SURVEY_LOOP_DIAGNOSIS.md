# Repeated survey movement on Alpha v62

Investigated on main `6bc3866`. Refs #428, #599, #629. Diagnostic only. No campaign, balance, save format or CI changes.

## Screen across the eight 100-day reports

Count living explorers on the same floor as their survey waypoint, at most one cardinal step from it, with the waypoint on an authored feature. These are day 100 endpoints. Neither continued oscillation nor resolution of the feature can be inferred from this count alone.

| Seed | Merchant | Passive | Kindle shortcut |
| --- | --- | ---: | ---: |
| 42 | absent | 0 | 16 |
| 7351 | absent | 15 | 14 |
| 42 | forge | 8 | 18 |
| 7351 | forge | 13 | 11 |

The pattern also appears without Galvik. These two seeds do not establish an effect size for lighting or trade. In the seed 42 forge/lighting run, adventurer-26 separately alternates between (5,13) and (6,13) in the last five daily Floor 7 samples with descent intent and no survey waypoint. Investigate stair navigation separately.

## Controlled reproduction

Use a fully explored floor, no active threats and a reached waypoint on a resolved site. The Floor 9 veteran has 20 ore, no gold, a cleared Troll and one known available chest. Only the initial waypoint changes between arms.

| Seed 42 | Retained waypoint, repeating positions |
| --- | --- |
| Floor 1 monster-0 | (5,8) and (5,7) |
| Floor 1 treasure-0 | (5,17) and (5,16) |
| Floor 9 monster-1 | (8,5) and (8,4) |

All three repeat for 12 movement intervals. Removing the waypoint alone lets Floor 1 choose the same room from its neighbor. Starting with the next personally known survey target lets all three leave the pair. A separate due-time control in `renewalProbe` shows why staggered arrivals matter. Two opposite-phase walkers keep the site occupied at every sample. Vacating it permits renewal with the same cooldown. Preserve this protection.

1. In `spatialDungeonExploration.ts`, ordinary travel finds no path step at the survey destination. With no remaining frontier, the resolved-site fallback steps off the feature.
2. That movement prevents the completed outcome required by `sharedRouteExhausted` in `liveDungeonRuntime.ts`. Unchanged plans retain the waypoint and route back. Recovery, real haul evaluation and replacement survey selection can be starved.
3. Floor 9 also has an independent mismatch. A known chest is selected in `dungeonDecisions.ts` while `canLoot` excludes boss-ready heroes even after victory. The same exclusion appears in `liveFloorSpectator.ts`. A controlled post-victory trial allowing chest pursuit reaches treasure-0 at (10,4) in three steps. Preserve pre-victory boss commitments and physical loot constraints.

## Reproduction

Run in a disposable working directory with Node 24 and set ROOT to the repository root. The snapshot is a raw diagnostic state, independent of normal save slots. The branch window advances the real store for 120 movement intervals without further merchant commands. It samples only initial explorers targeting resolved features and counts uninterrupted two-tile alternation across all 121 observations. Occupancy is sampled after movement and can miss transient vacancies within a tick.

```sh
node "$ROOT/tools/analysis/survey-loop-observations.mjs" /path/to/reports/*/gameplay-100day-audit.json
node "$ROOT/tools/analysis/survey-loop-audit.mjs"
AUDIT_DAYS=14 AUDIT_SEED=42 AUDIT_MODES=absent AUDIT_GALLERY_TREATMENTS=kindle-shortcut \
  AUDIT_PROGRESSION_LOOP=1 AUDIT_SURVEY_SNAPSHOT_DAY=14 \
  node "$ROOT/tools/analysis/gameplay-100day-audit.mjs"
node "$ROOT/tools/analysis/survey-loop-window.mjs" survey-42-absent-kindle-shortcut-day14.json 1
```

## Paired live campaign window

The first 14 daily progression records matched the original 100-day report exactly. Seed 42, absent merchant, lit shortcut, Floor 1, day 14, tick 374450 through 380450. Five explorers targeted monster-0 and eleven targeted treasure-0. The independent experimental copy returned no ordinary movement step when LIVE had already reached the survey waypoint, after the existing resource/frontier/route checks and before stepping off a resolved feature. This allows the normal completion and replanning path to run at the landmark. The chest gate was unchanged in this comparison.

| Same initial cohort | Main | Experimental copy |
| --- | ---: | ---: |
| Strict alternation throughout | 16/16 | 0/16 |
| Distinct tiles per hero, range | 2–2 | 12–32 |
| Monster site occupied samples | 121/121 | 6/121 |
| Treasure site occupied samples | 121/121 | 3/121 |
| Monster generation | 48 → 48 | 48 → 49 |
| Treasure generation | 22 → 22 | 22 → 23 |

Both were overdue at capture (due ticks 365520 and 289450 respectively). The chest first became vacant at sample 3 and the monster site at sample 4, counting from zero. The test only measures five in-game hours. It cannot establish long-term economic effects, new survival rates or the incidence of other loops.

Before shipping, exercise same-tile parties, no alternative destination, safe recovery, fresh frontier priority, preview parity, save/load, pre/post-boss behavior and the eight matched 100-day runs. Track actual repeated movement and overdue occupancy in addition to endpoint proximity. Keep ordinary evacuation when a hero has no new destination.
