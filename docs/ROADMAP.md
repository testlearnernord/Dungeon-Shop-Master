# Active roadmap — V.005 ALPHA

Strict campaign schema: v55. Trait 2.0 candidate, based on main f303af5, 2026-12-02. The roadmap is ordered work, not a feature announcement or a chronological PR diary. [Architecture](ARCHITECTURE.md) describes the runtime; [History](HISTORY.md) holds old reports.

## Completed consolidation

#418–427 and #429 are merged, including the final regular CI and full-day sleep audit. Historical target gaps and tab-scoped sleep recap recovery remain documented limitations. No alternate event HUD or save authority.

## P0 — dungeon movement, party AI and combat pacing

Owner priority: [issue #428](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/428). This precedes broad economy work.

1. #430 merged: added detached movement diagnostics and bounded known-route evasion, preserving visible reacquired threats. The entrapment extension records bounded committed movement, escalates stalls through the same threat policy and allows desperate connected breakouts or ordinary contact combat. Measure with the short movement audit below before claiming campaign-wide improvement.
   Diagnose actual LIVE group/solo movement: positions, route objectives, visible threats, remembered threats, tactical overrides, reversals, progress and real encounters. Reproduce the reported advance/retreat/LOS oscillation with short deterministic tests. Distinguish intentional backtracking, safety waits and unavoidable danger from a pathological loop.
2. Correct reproduced causes in the existing connected walker and party negotiation. Commit to coherent engagement, support or withdrawal where justified; re-evaluate when conditions actually change. Preserve honest perception, party cohesion, safe retreat, real stairs and collisions. No omniscient route, forced engagement, teleport, second AI or unconditional time cap.
3. #431 merged: extended the production combat comparison to mixed tank/DPS/healer parties as well as solo builds and actual 1–3 Ghoul packs. Measure fight duration distribution, damage, effective healing, deaths, retreats, win rates, attack cadence and inactivity for matched levels, gear, HP and supplies.
4. Tune Ghoul durability and outgoing damage together, with evidence. Initial hypotheses for comparable fair fights: solo 15–30 s, ordinary party 20–45 s, challenging packs 35–60 s. These are design targets, not minimum fight lengths or proven balance. Easy victories may remain short. No artificial replay slowdown or music-driven simulation padding; leave the unique boss unchanged unless separate evidence justifies a change.
5. Check role value and the existing shared 60-Hz motor. Verify that stronger gear still matters and progress does not stall. Distinguish repeated tactical movement from arena stalemate/heal loops. Keep changes isolated, compare before/after, and run focused regression first.

### Post-#441 audit checkpoint

#434 and #441 are merged. [Gameplay loop audit](GAMEPLAY_LOOP_AUDIT.md) records the historical five-day results, economic reconciliation and controlled combat evidence. #441 adds novice initiative, local support and reachable chest priority; controlled combat results are unchanged, but autonomous campaign impact is not yet demonstrated. First priority is the existing five-day matched workflow with individual novice stagnation measurements, then focused causal traces. Do not treat activity as progress or controlled fight outcomes as party formation evidence.

### Owner playtest acceptance #445 (active)

See [issue #445](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/445) for exact Day 2/3 reproductions and visual acceptance. #443/#444 are merged; full utility scorer remains shadow-only. P0: depleted-floor individual recovery, actual small-salvage expectations, continuous staggered renewal, no stale occupancy or permanent spawn camping. Both solo and voluntary party strategies must remain viable. P1: compact LIVE portrait/floor controls, one party display, actual floor counts and read-only camera footprint; enclosed stone stairwell with unchanged walking/navigation. Candidate changes require focused tests, matched economy/depth/retreat evidence and manual browser acceptance. Timing values are hypotheses, not accepted balance. No separate permanent workflow.

Current-source follow-up: elapsed-tick renewal, owned treatment on a safe exhausted route, expected small-salvage starter affordability, compact LIVE controls with camera footprint and enclosed visual stone stairs are already implemented. The remaining P0 candidate addresses indefinite patient-party waiting on a completed shared route and immediate reformation despite differing saved stair intentions. Verify the integrated split/physical-step/reload fixture and existing party/recovery contracts before merge. The owner screenshots, exact campaign trace, matched economy/depth evidence and manual visual acceptance remain outstanding.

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

### Short movement audit

Run `node --experimental-strip-types tools/analysis/dungeon-movement-audit.mjs` on a checked-out revision. Default seeds 7351, 42, 2026, 9321, 2,400 ticks per seed (two real minutes); pass a seed and tick count to focus. This advances the real headless GameStore with no fabricated equipment, sales or shop service. It reports per-group movement decisions, waits, revisits, consecutive A-B-A reversals and tactical reversals, discoveries, site resolutions and scheduled encounter entries. A trace of individual samples can be emitted with DSM_MOVEMENT_TRACE=1. These counters are observations, not proof that each reversal is wrong; legitimate withdrawal and changed contacts need separate review. No arena balance change in this step. Prepared heroes and parties may actively approach a visible idle or returning Ghoul without waiting for aggro. Group willingness is a heuristic based on real gear, health, relative experience, class synergy, perceived pack size and traits, not a guaranteed combat outcome. Actual pursuers take priority; an urgent withdrawal is never overridden by optional hunting.

### Focused ordinary combat party pacing

Run `node --experimental-strip-types tools/analysis/ordinary-combat-party-pacing.mjs 7351 1,4,8` or the focused CI audit (two seeds, three representative floors). The current production HP/damage profile is the baseline. Compare only hypothetical actor inputs (+50% HP alone, +50% HP with -15% raw damage, +85% HP with -20% raw damage, rounded to integers). These are experiments, **not approved balance settings**. The production 60Hz motor, formation, actor identity, actual available site pack, and gear remain fixed within each matched scenario. Seven solo/party compositions and four preparation profiles separate ordinary healthy T1, injured T1 with Herbs, T2 prepared and underprepared stress cases. Distinguish natural wins/retreats/losses/draws from right-censored observations at 90 seconds; no runtime time cap. Compare completed durations and win medians, outcomes, casualty exposure, attack/hit counts, effective healing and longest no-HP-change interval. Logs provide per-preparation solo/party summaries per seed/floor; artifacts retain all cases and stratified summaries. Do not treat the balanced sample as natural expedition frequencies. No HP/damage, boss, economy, or save changes are part of the measurement PR. A later tuning PR must choose parameters against the observed data.

### First production pacing candidate

#431 measured 280 matched scenarios per variant (1,120 fights in total). Healthy T1 early parties finished in approximately 4–5 seconds per seed median, while Floor 8 solo encounters were substantially longer. Global +50% HP alone raised observed hero deaths from 12 to 19 across 480 hero exposures; the damage-reduced variants each had 11 deaths, but deep solo win rates fell and three cases per modified variant remained unresolved at the 90-second observation horizon. These are controlled samples, not campaign probabilities.

#432 merged production profile for ordinary Ghouls: Floors 1–3 +85% HP / -20% raw damage; Floors 4–6 +50% HP / -15% raw damage; Floors 7–9 +25% HP / -10% raw damage (conservative extrapolation, not previously measured). Integer rounding may leave small damage values unchanged. Elite Ghouls, Cave Troll, hero stats, pack identity and the 60Hz motor stay unchanged. Current fights retain their exact recorded seeded specs; save validation recognizes the exact prior canonical profile, with no arbitrary HP allowance or schema change.

The focused workflow now compares production inputs on exact base and candidate revisions, not multipliers applied twice. Added living Ghoul frame occupancy in hurt and cases without a monster attack. These are diagnostic proxies, not proof of stunlock. Keep any poise/interrupt adjustment separate until the measured attack participation supports it. Re-run matched audit and progression checks before calling this final balance.

### Matched early progression and merchant loop

Compare exact pre-#430 main (7b87e8f6ec42f591dfbc33239e9b03cdf38cdfc8) against current candidate after #432 using the same audit-only runner, two seeds (7351, 42), five days each, and two service policies (absent and forge-used). This is eight short campaigns, not a 100-day sweep. Production GameStore, scheduler, combat, loot, cash, restocking, forge and receipt mutations are used; storefront service is idealized every 200 ticks. No simulated pedestrian movement, Tettel workload, human play, or granted credit in these two policies. A separate credit/employee test remains necessary.

The optional 50-tick loop sampler observes the same actual hero positions on both revisions, counts repeated reversals, discoveries and physical portal arrivals with carried items. It does not interpret each wait/reversal as a bug; arrival inventory can repeat across visits and is not unique loot production. Actual recovered-goods payments, material and T2 stock conservation are separately tracked. Summaries compare depth, levels, survival, unique settled encounters, return frequency, stock, receipts, treasury and paid upgrades. Early results cannot establish long-run stability or Floor-10 accessibility. No runtime changes in this audit PR. Do not select balance changes until the comparison is read.

### Current retreat and pack continuity work (#443)

The seed-42 immediate retreat loop is reproduced. The candidate binds ordinary LIVE exits to actual unoccupied adjacent map edges and persists the health and casualties of ordinary pack members between fights. Validate the original loop, save/load, reward conservation and live presentation, then compare the matched five-day campaigns. Measure retreat starts, successful arena exits, deaths during retreat, map recontacts and actual shop arrivals separately. No final balance claim; no unrelated feature expansion. See [Gameplay Loop Audit](GAMEPLAY_LOOP_AUDIT.md).

### Correct strategic withdrawal before further balance changes

#433's two five-day supplied campaigns exposed a regression after #430–432: rapid participant stair reversals rose from 32 to 255, repeated sampled map reversals from 1,742 to 3,491, completed fights fell from 189 to 132, bought materials from 125 to 75 and paid sales from 1,050g to 829g. Total deaths remained 3 in each treatment. The unsupplied campaigns improved repeated reversals from 14,573 to 3,737. The combined comparison cannot isolate individual causes.

One concrete source-level defect: a real ascent discarded the previous tactical/strategic withdrawal and allowed the same known upper floor to immediately recommend re-entry. Keep a voluntary upper-floor reconsideration in the existing individual plan, including the previous depth, crossing tick, health and readiness. No lower-floor coordinates are carried upstairs. Real new loot, improved health/preparation, urgent resupply and further ascent are not vetoed. If nothing improves, the hero may reassess after 1,200 ticks (60 unpaused seconds); this is a bounded preference, not a locked staircase, and does not freeze an exhausted floor until dawn. The existing party negotiation honors caution rather than silently dragging the hero back downstairs. Save field is optional and strictly validated; no migration or schema-version bump. Test actual crossing, reload, unchanged-condition rejection, real improvement and later retry.

Repeat the exact same five-day/two-seed/absent+forge-used audit against immediate post-#433 main (1560530352158d9220eb15ea86ed07b2f866f9ed). Inspect total crossings, repeated reversals, movement/discovery, fights and economy, not only the 600-tick reversal count: delaying a bad loop is not sufficient. Record crossing examples and reasons. No HP, XP, reward, enemy or merchant changes. Historical #434 results show mixed movement outcomes but large reductions in rapid stair reversals in both supplied seeds. See the [audit](GAMEPLAY_LOOP_AUDIT.md); post-#441 campaign confirmation remains open.

## Strategic hero utility (experimental)

[Hero strategic utility](HERO_STRATEGIC_UTILITY.md): shadow-only deterministic scoring and actual visit feedback observation after #443. Existing decision and tactical owners remain authoritative. Validate matched real-campaign observations and identical outcomes with shadow disabled/enabled before any activation or persistent-memory change. Merchant and physical employee validation remain separate priorities.

### Trait 2.0 acceptance

Owner-approved variable 0–3 traits, shared authored art and membership checks; see [Hero Traits](HERO_TRAITS.md). Validate generation distribution, mixed/empty traits, current v55 round trips, recorded-vs-live disclosure and desktop portrait/card presentation. No new social systems or production utility activation. #447 is a non-binding vision only. Prior #446 browser run 46936664308 had two cellarAccess.spec.ts failures even though contracts and four comparison campaigns passed; manual owner feedback was favorable but those failures remain open and are not silently accepted by this feature.
