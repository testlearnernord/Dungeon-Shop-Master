# CI policy — owner-directed minimal automatic gate (2026-12-13)

Supersedes earlier automatic HQ and scheduled regression policies. The owner wants extreme CI reduction and no automatic expensive repeat testing. #563 passed both exact-head workflows (49156586419 / 49156586399), 34 unique active human identities and both real LIVE surface cases before merge 82ddff6. This is the preserved RC baseline, not complete art/performance acceptance.

## Every ordinary PR: exactly two small jobs
- **Build and unit tests** (existing check name retained): npm ci, TypeScript `npm run typecheck` (tsc -b), the curated deterministic core files (world clock, combat encounter, physical checkout authority, shop traffic, save cadence, dungeon threat decisions, authored floor/terrain contracts and the short fishing reel/landing contracts). No Vite bundle, generated asset rebuild, anatomy bake, dist verification or Tettel motion/arm-only tests in this job. The latter two remain in the manual unit suite.
- **Browser core smoke** (existing check name retained): one existing actual title/menu New Game/Load Game/save smoke case, including its existing Tettel check. The LIVE UI, combat diorama/arena and physical fishing landing checks run only for their changed source/test paths. The combat overview gate reuses one existing browser fixture, not a new job or HQ gate. Not the checkout, live clock, HQ or full regression suites. Ten-minute job cap. No blanket retries.
- No automatic HQ-specific, roster, headwear, RC, scheduled or long-run workflow. Cancel superseded PR runs. No placeholder successes for omitted tests.
- Main's existing Pages deploy retains the real production build, required 34 baked anatomy assets, exact dist verification and publish. Thus a lean PR pass no longer proves a production bundle; deployment can fail, and must be checked. For changes to Vite/config/assets/build scripts run a real build manually before merging.

## Explicit diagnostics only
Actions > Full browser regression, choose smallest applicable scope: `core-browser` original three tagged cases; `hq-unit` nine HQ unit contracts; `hq-fast` exact ordinary baked Pages/two-rig smoke; `hq-rc-surfaces` real LIVE fixture only; `hq-headwear` covered portraits; `hq-release-candidate` targeted baked gate + six roster shards + LIVE lifecycle; `hq-hero-library` library and roster; `hq-hero-evidence` complete captures; existing dungeon, soundtrack, unit, browser, full and motion/curation scopes remain manual. No branch-name escalation or cron. All nine specialized audits were already manual; retain them and test sources, they consume no automatic runner time.
- Select affected tests explicitly for critical changes and known failures; do not run all 34 for a UI change. Complete release-specific evidence still required before default HQ anatomy activation; no weakening assertions or treating skipped tests as passed. Green lean gate is not art, full gameplay, real-device or deployment certification.
- Owner requested less CI, not deletion of unique diagnostic source coverage. Preserve actual tests for investigation and future release milestones. Permanently delete only genuinely obsolete/duplicate tests after demonstrating their redundancy.
- Equipment cosmetics and Hero Memory & Relationships (#566) frozen indefinitely; no automatic resumption.

## Historical policy (retained for evidence only)

<details><summary>Prior policy and evidence; superseded by the rules above</summary>

# CI Policy (V.006, bounded PR gates and sharded HQ regression)

The default PR gate is a small defect screen, not an exhaustive regression or a performance benchmark. The owner explicitly requested a substantially smaller gate after repeated unrelated browser timeouts. Never report a lean pass as a complete gameplay certification.

## Required on each pull request

Both existing required check names remain stable.

- **Build and unit tests:** install, TypeScript/Vite build, actual Pages distribution verification, and eight deterministic unit files covering the world clock, combat authority, physical checkout, shop traffic, save cadence and shared dungeon threat decisions.
- **Browser core smoke:** three tagged cases covering New Game/Load Game, actual paid checkout and the LIVE dungeon clock/reload. The independent non-modal checkout, wall/excavation/blueprint and other browser checks remain available on demand, not on every PR.
- No path-based escalation, label-based escalation or automatic long simulation. The removed `full-ci` label has no CI effect. Both required job names remain stable. A lean pass does not erase any known failure.

## Manual regression

Actions > **Full browser regression** is the existing manual entry point. Choose the smallest applicable scope: `dungeon` runs five focused unit files (threat, contact, route preview, Ghoul packs and physical returns); `soundtrack` runs the focused table ambient-handoff browser test; `unit` runs all unit tests; `browser` runs all browser tests; `full` runs both and the module graph audit. A targeted automatic HQ job (same check name `Regression (hq-hero-library, automatic)`) runs on changes to HQ hero modules, pilot assets, HQ unit tests, the release probe or its workflow. It runs nine targeted unit files, builds and verifies the ordinary Pages site, checks exact 34-entry roster inventory, and exercises two contrasting actual rigs (H038 and H042) with all their functional checks and compact rendered-pixel evidence. Its 18-minute job and 10-minute probe limits fail closed; the 5–10-minute total PR goal is not a measured result. Do not waive a failing targeted gate. Manual dispatch remains available for all scopes. Use `npm run test:unit:dungeon`, `npm run test:unit`, or a specific Node/Playwright file locally. There are no duplicate extended curated inventories.

The explicit `hq-hero` scope runs the HQ hero binary contracts, representative Babylon playback and the focused curation UI smoke. The separate `hq-hero-motion` scope adds full-library CPU motion diagnostics and all 135 static comparison sheets; it is deliberately opt-in rather than part of ordinary development or the required PR gate. The `hq-hero-curation` scope runs the focused smoke plus the explicitly selected unresolved project-draft shortlist of motion videos and proposed repair evidence; it does not regenerate the full-library static sheets. These manual scopes upload diagnostic JSON, PNG and, where relevant, MP4 evidence without shipping generated candidates. A structural, playback or review-tool pass is not artistic approval.

All specialized balance, progression, employee throughput and full-day sleep diagnostics are manual-dispatch only; no branch, path or label automatically launches them. The existing Long-run Gameplay Simulation Audit has mutually exclusive dispatch scopes: living-economy (default), upgrade-demand, employee-credit, boss-readiness and long-campaign. Choosing a focused audit cannot start either of the long matrices. The 100/200-day campaign and boss-readiness matrices are for significant balance milestones or a concrete long-horizon question. Use focused fixtures and short matched comparisons first. This change does not remove unique behavioral regression coverage from the repository, and the known failures in existing open PRs still need investigation and targeted verification before merging.

The repo intentionally deletes obsolete positive Floor-6 solo-boss/per-hero-permit Playwright checks, rather than preserving assertions that contradict the current single-portal/Floor-10-party design. Redundant full sleep cycles in visual tests are removed; the dedicated real bedtime/ledger test and full-day sleep audit retain that behavior. Former-floor regression *guards* that reject obsolete save shapes remain valid and must not be dropped just because their names mention Floor 6.

## HQ regression and evidence (2026-12-11)

PR #550 was owner-merged as an explicit exception while the full browser probe was still running after 67 minutes. This is not a successful full regression or visual approval. The previous probe ran seven legacy face bakes and 34 detailed anatomical interactions serially, repeatedly capturing screenshots in CPU-rendered Chromium without a step timeout. The final assertion also incorrectly expected newly supported H051 to remain anatomically disabled. Correct the stale assertion; do not suppress a real runtime failure.

- `hq-hero-library` (manual or weekdays 02:23 UTC): retain the existing HQ library, preview and distribution checks and run six independent functional roster shards in parallel. Each shard checks the exact full inventory, ordinary Pages boot, no test-only controls and the assigned six (last shard four) identities; shard zero retains all four reference pilots, their contrast comparisons and the seven legacy bakes. Every identity still runs its original geometry, attachments, morph, gaze, animation and conversation assertions. Compact captures retain neutral, side and expression rendered pixel checks, not all historical camera/state screenshots.
- `hq-hero-evidence` (manual): same complete six-shard coverage with all original screenshots and diagnostic JSON. Use for visual review. `full` also includes the compact roster matrix plus ordinary full unit/browser regression. Existing manual motion, curation, dungeon and soundtrack scopes remain available.
- Each completed hero writes incremental diagnostic JSON and logs elapsed seconds. Matrix failures do not cancel other shards. A timeout is a failure, never an automatic pass. Scheduled runs are advisory for ordinary PRs, but complete roster evidence is required before HQ production activation and major shared-geometry milestones. Explicitly dispatch the full roster for broad identity changes; for individual changes run the relevant shard locally (`--scope=full --shard=N`) or dispatch the roster.
- Keep the ordinary CI job names and deployment workflow unchanged. This design deliberately rebuilds on isolated shard runners rather than transferring the asset-heavy dist; the extra parallel compute trades runner minutes for shorter wall time. Compare measured timings and adjust shard size/timeout after real runs. No source assets, gameplay, equipment, save format or art approval changed.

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


**Offline anatomy assets:** production builds and the automatic HQ gate require all 34 content-addressed baked payloads; the ordinary core PR job and six Lab-only roster shards explicitly skip duplicate baking. Cache generated bytes by source input hashes; validate published inventory and SHA-256. Initial cold generation has a separate bounded build step (10 minutes); measure impact on the overall 18-minute targeted job. Never pass the runtime bake check by allowing the worker fallback in required CI. No default feature activation implied.

**Portrait headwear evidence:** changes to anatomical headwear/groom trigger two parallel focused five-identity browser jobs, each capturing front/side/back/oblique and checking binding/toggle. Other HQ PRs skip these extra builds. Manual `hq-headwear` runs the same two shards. Existing fast gate, full roster and required offline-bake verification remain intact.


2026-12-13 RC scope: one explicitly named `hq-release-candidate` branch or manual `hq-release-candidate` suite runs the existing complete six-shard HQ roster matrix and a dedicated actual saved LIVE floor/arena lifecycle job. Ordinary PRs retain the existing small gate. The RC dev-only E2E flag enables actual HQ and worker fallback; the ordinary Pages probe independently requires baked anatomy. Do not treat skipped jobs or virtualized frame samples as final art or real-device performance certification. See HQ_HERO_RELEASE_CANDIDATE.md.


</details>
