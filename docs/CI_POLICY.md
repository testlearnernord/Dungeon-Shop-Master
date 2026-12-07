# CI Policy (V.005, fixed minimal PR gate)

The default PR gate is a small defect screen, not an exhaustive regression or a performance benchmark. The owner explicitly requested a substantially smaller gate after repeated unrelated browser timeouts. Never report a lean pass as a complete gameplay certification.

## Required on each pull request

Both existing required check names remain stable.

- **Build and unit tests:** install, TypeScript/Vite build, actual Pages distribution verification, and six deterministic unit files covering the world clock, combat authority, physical checkout, shop traffic, save cadence and shared dungeon threat decisions.
- **Browser core smoke:** three tagged cases covering New Game/Load Game, actual paid checkout and the LIVE dungeon clock/reload. The independent non-modal checkout, wall/excavation/blueprint and other browser checks remain available on demand, not on every PR.
- No path-based escalation, label-based escalation or automatic long simulation. The removed `full-ci` label has no CI effect. Both required job names remain stable. A lean pass does not erase any known failure.

## Manual regression

Actions > **Full browser regression** is the existing manual entry point. Choose the smallest applicable scope: `dungeon` runs five focused unit files (threat, contact, route preview, Ghoul packs and physical returns); `soundtrack` runs the focused table ambient-handoff browser test; `unit` runs all unit tests; `browser` runs all browser tests; `full` runs both and the module graph audit. A narrow exception runs the existing hq-hero-library scope automatically on PRs to main touching anatomical head/neck/preview modules, the Appearance Lab, pilot assets, presentation tests or the HQ Pages release probe. This reuses the same job, inventory and evidence upload; it does not expand the fixed core CI or launch any other regression scope. Manual dispatch remains available for all scopes. Use `npm run test:unit:dungeon`, `npm run test:unit`, or a specific Node/Playwright file locally. There are no duplicate extended curated inventories.

The explicit `hq-hero` scope runs the HQ hero binary contracts, representative Babylon playback and the focused curation UI smoke. The separate `hq-hero-motion` scope adds full-library CPU motion diagnostics and all 135 static comparison sheets; it is deliberately opt-in rather than part of ordinary development or the required PR gate. The `hq-hero-curation` scope runs the focused smoke plus the explicitly selected unresolved project-draft shortlist of motion videos and proposed repair evidence; it does not regenerate the full-library static sheets. These manual scopes upload diagnostic JSON, PNG and, where relevant, MP4 evidence without shipping generated candidates. A structural, playback or review-tool pass is not artistic approval.

All specialized balance, progression, employee throughput and full-day sleep diagnostics are manual-dispatch only; no branch, path or label automatically launches them. The existing Long-run Gameplay Simulation Audit has mutually exclusive dispatch scopes: living-economy (default), upgrade-demand, employee-credit, boss-readiness and long-campaign. Choosing a focused audit cannot start either of the long matrices. The 100/200-day campaign and boss-readiness matrices are for significant balance milestones or a concrete long-horizon question. Use focused fixtures and short matched comparisons first. This change does not remove unique behavioral regression coverage from the repository, and the known failures in existing open PRs still need investigation and targeted verification before merging.

The repo intentionally deletes obsolete positive Floor-6 solo-boss/per-hero-permit Playwright checks, rather than preserving assertions that contradict the current single-portal/Floor-10-party design. Redundant full sleep cycles in visual tests are removed; the dedicated real bedtime/ledger test and full-day sleep audit retain that behavior. Former-floor regression *guards* that reject obsolete save shapes remain valid and must not be dropped just because their names mention Floor 6.

## Change policy

1. If a removed PR smoke check catches a real regression, restore it (or a faster targeted equivalent) and document why.
2. Do not make production behavior wrong to satisfy an old test. Investigate outdated fixtures and remove tests only when the behavior is genuinely retired or duplicate.
3. Keep the new-playthrough save contract strict. No old-save migrations.
4. Keep the deployment workflow untouched. It builds and verifies the actual Pages output on `main`.
5. Report actual CI results and measured runtime, not estimated speedups. Passing a subset is not passing the full regression.

The targeted **Employee physical throughput audit** runs only via manual dispatch. Two matched policies use real browser callbacks; the spec skips unless `EMPLOYEE_AUDIT_POLICY` is set. This is diagnostic, not part of the ordinary required smoke gate.

The exact ordinary-combat matrix is opt-in via manual dispatch only. It requires identical case identities, including generated pack size and site. A geometry replacement can change those identities without changing combat rules; unmatched matrices are not a valid A/B comparison. Use the core combat regressions and targeted diagnostics for such changes. The exact-match check itself remains strict.

### Historical targeted living-economy comparison

The owner-approved package 04 uses a specific 10-day, two-seed matched comparison of `forge` (decline used gear) and `forge-used` (one explicitly accepted eligible shortage per hero/service sample, retaining 5g). The production GameStore and existing scripted storefront remain the authority; the latter idealizes arrival at the actual dock and does not model human timing or NPC walking. Both modes use the same shelf targets and material/forge policies. Audit-only code separates material, discovery and used-gear expenses and counts merchant stock (bag/shelf/unpaid cart), living/dead equipped and carried gear, gross-affordable upgrades and actual sale/credit units. It cannot trace individual fungible items back to their origin after stocking. T2 merchant stock conservation includes real used purchases. This is a short screening run, not evidence of late-campaign saturation; zero observed T2 used offers are inconclusive. The focused comparison is a manual workflow and does not launch the long-run matrix. No production balance changes are inferred from the setup alone.

The **Full-day sleep timing audit** is a separate explicit diagnostic, triggered only by manual dispatch. It measures the real bed, world/NPC/employee callbacks and durable checkpoint for one fresh default-priority campaign (28,800 ticks from midnight). It has a bounded 180s completion budget, logs actual progress and phase timings even when incomplete, and is not part of the standard PR gate. The audit is skipped in ordinary Playwright runs unless explicitly enabled.

Legacy commerce determinism diagnostics (18 and 55 days in equipmentTrade/economy) remain explicit opt-in via `DSM_LONG_LEGACY_AUDIT=1 npm run test:unit` or targeted node test invocation. These previously non-curated files now exercise short real till contracts by default when touched; do not activate both long campaigns for a mechanical removal of a dead runtime export. Independent pre-refactor forecast parity remains in a test-only oracle; it cannot be imported by production commerce.

### Rest profiling and browser stability

The optional E2E profiler measures inclusive scheduler/notification/movement/combat and dawn costs, with physical visitor reconciliation separate from HUD paint. Parent and child counters overlap. Production does not install a profiler. During rest, the invisible roster-board texture and day HUD paint are suspended and flushed at wake; all physical callbacks and committed observations continue.

Fresh-campaign measurements are historical runner samples, not promised latency: #417 33.929s, #419 29.822s, #420 5.785–8.348s, #424 about 7.43s for 28,800 ticks. The #425 real replay roundtrip passed. See [World Echoes and sleep audit](WORLD_ECHOES_SLEEP_AUDIT.md) and [original attribution report](https://github.com/testlearnernord/Dungeon-Shop-Master/blob/2ffe54525d01077a4f4153774823dcd44700dc60/docs/CI_POLICY.md). The explicit full-day audit checks tick counts, hidden paint, echo order, recorded navigation and reload; #427 adds normal wake resumption and is pending merge at this checkpoint.

E2E Vite scans the real application and browser probes before startup, including their Babylon dependencies. The regular dev and production configuration remain unchanged. Combat Lab asserts no unexpected main-frame navigation; do not mask reloads with blanket retries or disable tests.

### Movement and ordinary combat acceptance

Issue #428 is the next P0. Reproduce path oscillation with actual scheduled group/solo steps, not sampled occupancy alone. Compare matched solo and mixed-party battles using the production composer and 60-Hz motor before changing Ghoul HP or damage. The current controlled matrix is solo-oriented and does not establish mixed-party pacing. Use focused fixtures and short matched comparisons first; run the broader economic audit after movement and combat tuning. See [Roadmap](ROADMAP.md).


The dedicated functional bedtime browser check uses an explicit paused late-day campaign with 240 ticks remaining before dusk. It retains the real hold-E, fade, interleaved sleep, dawn, save, ledger and archive path, asserts the captured tick interval and reports sleep progress on timeout. Visual-only bedroom/material checks stop at the actual bed interaction prompt. The separate opt-in full-day audit retains its midnight-to-dawn workload and assertions unchanged. Excavation fixture saves are seeded before the GameStore exists, to avoid a race with lifecycle autosave, then checked against both durable state and actual Babylon floor/ceiling meshes.
