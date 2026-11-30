# Active roadmap — V.005 ALPHA

Strict campaign schema: v54. Source checkpoint: [2ffe545](https://github.com/testlearnernord/Dungeon-Shop-Master/commit/2ffe54525d01077a4f4153774823dcd44700dc60), 2026-11-30. The roadmap is ordered work, not a feature announcement or a chronological PR diary. [Architecture](ARCHITECTURE.md) describes the runtime; [History](HISTORY.md) holds old reports.

## P0 — finish the current consolidation

- #418–425: merged. Direct read-only shopping forecast and retired day-sale implementation; profiled continuous rest; suspended hidden board/day HUD painting; canonical World Echoes collection; complete sleep recap, actual ledger playback and reload/return coverage.
- [#426](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/426): pending required CI/merge at the checkpoint. Removes old Recent Events and Full Day Report surfaces and their private presentation/disclosure helpers, retaining committed facts, sales, roster and archive.
- [#427](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/427): pending required CI/merge; explicit full-day audit passed at review time. Corrects same-day party reformation identity and verifies restored folio closure resumes normal world time. Merge in dependency order only after verified gates.
- Existing historical target gaps and tab-scoped sleep recap recovery are documented limitations, not permission to invent footage or introduce a second save authority.

## P0 — dungeon movement, party AI and combat pacing

Owner priority: [issue #428](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/428). This precedes broad economy work.

1. Diagnose actual LIVE group/solo movement: positions, route objectives, visible threats, remembered threats, tactical overrides, reversals, progress and real encounters. Reproduce the reported advance/retreat/LOS oscillation with short deterministic tests. Distinguish intentional backtracking, safety waits and unavoidable danger from a pathological loop.
2. Correct reproduced causes in the existing connected walker and party negotiation. Commit to coherent engagement, support or withdrawal where justified; re-evaluate when conditions actually change. Preserve honest perception, party cohesion, safe retreat, real stairs and collisions. No omniscient route, forced engagement, teleport, second AI or unconditional time cap.
3. Extend the production combat comparison to mixed tank/DPS/healer parties as well as solo builds and actual 1–3 Ghoul packs. Measure fight duration distribution, damage, effective healing, deaths, retreats, win rates, attack cadence and inactivity for matched levels, gear, HP and supplies.
4. Tune Ghoul durability and outgoing damage together, with evidence. Initial hypotheses for comparable fair fights: solo 15–30 s, ordinary party 20–45 s, challenging packs 35–60 s. These are design targets, not minimum fight lengths or proven balance. Easy victories may remain short. No artificial replay slowdown or music-driven simulation padding; leave the unique boss unchanged unless separate evidence justifies a change.
5. Check role value and the existing shared 60-Hz motor. Verify that stronger gear still matters and progress does not stall. Distinguish repeated tactical movement from arena stalemate/heal loops. Keep changes isolated, compare before/after, and run focused regression first.

## P1 — validate the merchant progression loop

After movement and combat tuning, run representative matched progression/economy comparisons: hero depth and level, deaths, loot supply, material and used-gear buyback, T1/T2 demand, paid sales, credit and repayments, Galvik's balance, reinvestment, shelf shortages and Tettel's workload. Compare shop service policies and seeds; headless scripted storefronts are not physical browser service or human playtests.

- Validate the first complete recovery/discovery/expansion loop, including abandoned remains, exclusive searches, physical return, paid purchase and reload.
- Verify debt principal payments and supply reserve adequacy; track used-equipment recirculation versus forge demand and T2 saturation.
- Review fishing and mana potion integration separately: fishing currently records catches, and mana is not regular purchase demand. Decide meaningful products or removal before adding another economic subsystem.
- Preserve physical goods, inventory ownership, shared register, actual customer routes, one world and no free income.

## P1 — manual acceptance

[Issue #294](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/294) remains the gameplay acceptance tracker. Play real Galvik days with meaningful sales, shortages, restocking, chest trade, forge, recovery and employees. Check physical route/service contention, uninterrupted visits and carts across dawn, save/reload, room clarity, table handoff, replay navigation, actual music/animation and real-device FPS. A passing automated audit is not human acceptance.

## P2 — longer-term integrity

Review event/roster growth, retained recordings, save size and validation latency with representative campaigns. Inspect remaining archive navigation dependencies before removing a secondary picker. Assess any important raw messages that lack an appropriate canonical UI surface. Do not remove live dependencies or change a save schema merely for naming symmetry.

## Deferred

Additional floors beyond the unique Floor-10 boss, T3, new monsters, new employee types, permanent dungeon topology changes, broader lore and the 100-floor ambition remain uncommitted content until the core loop is fun and stable. No automatic expansion of scope.

## Verification policy

Use targeted unit/browser contracts and short matched simulations. Reserve long-run campaign sweeps for a concrete balance or progression milestone. Preserve exact case identities for controlled combat comparisons. Green relevant CI and explicit acceptance are separate gates. No legacy save migration, fabricated rewards, parallel simulation, or tests disabled to make a PR green.
