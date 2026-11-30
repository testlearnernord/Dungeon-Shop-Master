# CI Policy (V.005, impact-aware PR gate)

The required PR pipeline is a **fast defect gate**, not a 100-day campaign and not a cosmetic screenshot inspection. A passing PR gate does not certify every gameplay or rendering system.

## Required on each pull request

**Build and unit tests** (stable required check name): every PR runs the impact-policy tests, `npm ci`, `npm run build` (including TypeScript), `npm run verify:pages`, and the selected unit contracts. Even documentation-only PRs retain seven quick foundational unit files: world clock, combat encounter, cart settlement, save cadence, Pages assets, music assets and soundtrack policy. The complete existing curated core suite remains mandatory for gameplay changes outside the narrowly listed presentation scopes, and for unknown or shared inputs.

**Browser core smoke** (stable required check name): the job always reports a check; if the impact policy selects no browser work it explicitly reports that fact without installing Chromium. The canonical full gate is still `npm run test:smoke` (12 files, 18 smoke cases). No test files or assertions were removed.

| Scope | Unit selection | Browser selection |
| --- | --- | --- |
| Documentation | Foundational | None |
| Offline analysis | Foundational + audit tests | None; explicit campaign workflow still applies |
| Known audio presentation | Foundational + audio tests | Audio, menu, arena, lab and cashier |
| Known main-menu, commerce or combat modules | Entire curated core + relevant extra units | Explicit related smoke files |
| Changed unit or browser spec | Foundational + changed unit files | Changed browser specs in full |
| Shared state, main entry, global styling, assets, packages, CI, fixtures or unknown files | Entire curated core | Entire curated smoke |
| `full-ci` PR label | Entire curated core | Entire curated smoke |

Scopes are unioned, never first-match for the whole PR. Exact file mapping lives in `tools/maintenance/ci_scope.mjs`; a new/unclassified runtime file intentionally triggers the broad gate until reviewed. A removed runtime file also triggers the broad gate. The selector compares the actual synthetic PR merge tree against its first parent, with rename detection disabled so old and new paths are included. Missing ancestry or diff errors fall back to the full gate. Each job prints the selected files and reasons. Changes to CI itself deliberately exercise the entire curated gate. Apply `full-ci` to demand the broad gate, or run the manual full regression before substantial releases. The label is not permission to bypass tests.

The browser job retains its 30-minute aggregate budget, and individual Playwright deadlines remain unchanged. The unit job has a 15-minute aggregate budget for full-core plus explicitly changed tests; no new runtime cap. No blanket campaign simulations. Report measured performance only after actual runs.

The explicit file names in `package.json` are authoritative. An `@ci-smoke` tag on another test does not enroll it in CI. The standalone Galvik table camera-handoff job was removed: its `observationTransition.spec.ts` remains available manually, while pure camera-orientation contracts run in the core unit gate. The advisory module graph audit also does not block every PR; run it when deleting source code or before releases.

## Manual regression

`npm run test:unit` runs **all** remaining deterministic unit tests. `npm test` runs **all** remaining Playwright tests (after installing Chromium). Actions > **Full browser regression** runs both complete suites, the module graph audit and collects failure artifacts. Use targeted tests on changes to fishing, battle visuals, Galvik's Table handoff, HUD interactions, performance, or multi-day campaign progression. The 100/200-day campaign and boss-readiness matrices are manual-dispatch only; branch names no longer launch them automatically. Existing narrow credit and upgrade experiments retain their explicit triggers. Use targeted build/unit/browser checks for presentation changes, core checks for geometry, and short focused simulations (normally 10–20 days) only where gameplay consequences warrant them. Reserve 100/200-day campaigns for significant balance milestones or a concrete long-horizon question. They are not a routine merge gate.

The repo intentionally deletes obsolete positive Floor-6 solo-boss/per-hero-permit Playwright checks, rather than preserving assertions that contradict the current single-portal/Floor-10-party design. Former-floor regression *guards* that reject obsolete save shapes remain valid and must not be dropped just because their names mention Floor 6.

## Change policy

1. If a removed PR smoke check catches a real regression, restore it (or a faster targeted equivalent) and document why.
2. Do not make production behavior wrong to satisfy an old test. Investigate outdated fixtures and remove tests only when the behavior is genuinely retired or duplicate.
3. Keep the new-playthrough save contract strict. No old-save migrations.
4. Keep the deployment workflow untouched. It builds and verifies the actual Pages output on `main`.
5. Report actual CI results and measured runtime, not estimated speedups. Passing a subset is not passing the full regression.

The targeted **Employee physical throughput audit** runs only when its explicit spec/workflow changes or via manual dispatch. Two matched policies use real browser callbacks; the spec skips unless `EMPLOYEE_AUDIT_POLICY` is set. This is diagnostic, not part of the ordinary required smoke gate.

The exact ordinary-combat matrix is opt-in via manual dispatch or the `combat-audit` PR label. It requires identical case identities, including generated pack size and site. A geometry replacement can change those identities without changing combat rules; unmatched matrices are not a valid A/B comparison. Use the core combat regressions and targeted diagnostics for such changes. The exact-match check itself remains strict.

### Targeted living-economy comparison

The owner-approved package 04 uses a specific 10-day, two-seed matched comparison of `forge` (decline used gear) and `forge-used` (one explicitly accepted eligible shortage per hero/service sample, retaining 5g). The production GameStore and existing scripted storefront remain the authority; the latter idealizes arrival at the actual dock and does not model human timing or NPC walking. Both modes use the same shelf targets and material/forge policies. Audit-only code separates material, discovery and used-gear expenses and counts merchant stock (bag/shelf/unpaid cart), living/dead equipped and carried gear, gross-affordable upgrades and actual sale/credit units. It cannot trace individual fungible items back to their origin after stocking. T2 merchant stock conservation includes real used purchases. This is a short screening run, not evidence of late-campaign saturation; zero observed T2 used offers are inconclusive. The branch-specific workflow does not trigger on unrelated PRs and does not launch the long-run matrix. No production balance changes are inferred from the setup alone.

The **Full-day sleep timing audit** is a separate explicit diagnostic, triggered only by its own spec/workflow changes or manual dispatch. It measures the real bed, world/NPC/employee callbacks and durable checkpoint for one fresh default-priority campaign (28,800 ticks from midnight). It has a bounded 180s completion budget, logs actual progress and phase timings even when incomplete, and is not part of the standard PR gate. The audit is skipped in ordinary Playwright runs unless explicitly enabled.

Legacy commerce determinism diagnostics (18 and 55 days in equipmentTrade/economy) remain explicit opt-in via `DSM_LONG_LEGACY_AUDIT=1 npm run test:unit` or targeted node test invocation. These previously non-curated files now exercise short real till contracts by default when touched; do not activate both long campaigns for a mechanical removal of a dead runtime export. Independent pre-refactor forecast parity remains in a test-only oracle; it cannot be imported by production commerce.

### Nested sleep CPU attribution

Baseline #417: actual 28,800 ticks in 33.929s, world-step inclusive 21.5245s, NPC step 0.3074s, traffic snapshot 0.0348s, validation/notification 0.1431s, employee step 0.1075s. Fresh default campaign only. The optional E2E profiler now splits the world step into scheduler (inclusive), dispatched event kinds (movement, combat, visitor, report), request reconciliation, synchronous store notifications and dawn reducer. Day HUD presentation and visitor reconciliation have separate nested counters. Parent/child counters overlap; do not add them together as total runtime. Other store notifications also have a separate label. Production does not install a profiler; no gameplay ticks, event ordering, save validation, rendering behavior or data schema change. The new short test checks profiled and unprofiled stores for identical state and notification order. One explicit full-day audit is triggered by its changed spec, not a long campaign sweep.

### Browser dependency discovery

The E2E-only Vite optimizer scans the actual app entry, browser scene probe and shelf fixture at startup and explicitly includes the probe's Babylon imports. This addresses recurring dev-server navigation/dynamic-import failures during the real forge and combat-lab browser contracts. Ordinary development, production bundling, gameplay assertions and CI scope are unchanged. The combat lab also asserts no main-frame navigation after boot. Verify with the ordinary required gate; this is a proposed infrastructure fix, not proof that the original failure was exclusively Vite.

### Suspend invisible projections during rest

The #419 nested full-day audit completed 28,800 ticks in 29.822s: world-step 19.5271s, inclusive store-world-notify 17.3489s, scheduler 2.1200s (movement 1.914s, combat 0.1917s), day HUD DOM paint 1.7903s and visitor reconciliation 0.5747s. This is a single fresh empty-shop run, not a stocked-shop benchmark. Store notifications dominate; the physical roster board repaints and uploads a 1536x960 dynamic texture even without scene rendering. The first targeted optimization pauses ONLY the board paint and day HUD DOM paint during sleep. Both flush the latest committed state at wake or interrupted sleep, including late portrait loading. Physical NPC reconciliation, request resolution, worker callbacks, world feed and persistence remain live. Added explicit board paint instrumentation and full-day/short overnight assertions for final projection flush, unchanged tick counts, staffed checkout and save/reload. No runtime improvement claimed until the new audit. No schema or balance change.
