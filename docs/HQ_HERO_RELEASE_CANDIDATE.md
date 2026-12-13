# HQ Release Candidate — verification ledger (2026-12-13)

Baseline: `2fc5bb603607aa1ddecaf21bcc8837c19c9e13bd` (#562), exact-head CI [49150830541](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/49150830541) and HQ gate [49150830530](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/49150830530). Both passed. 48 sampled poses, two bodies, eight actions, zero measured neck gap. 38 actual source groups including one spear repair candidate, six lazy derived groups, 32/33 semantic entries selectable. These are technical results, not final authored/artistic coverage.

## Surface audit / actual remaining gates

| Surface / owner | Present HQ route | Required RC evidence / limitation |
| --- | --- | --- |
| Ordinary shop / npcVisualSystem + hqShopVisualAdapter | Runtime anatomy opt-in, physical props and committed gesture projection | Required ordinary Pages baked shop smoke already exists. Owner real-device/cold/warm, actual credit/modal, multi-cart and shelf heights still pending. |
| LIVE floor / dungeonReplayScene + hqDungeonDetail | Bounded 8 residents, 2 pending, independent of TAB; actual search-progress pose | New real saved 3-hero/2-floor test: ready anatomical actors, no duplicate legacy meshes, focus/reset, switch and resource teardown, unchanged campaign. |
| LIVE party detail | Shared detail owner | Full actual party route and combat transition still requires targeted evidence. |
| LIVE arena / liveGroupCombatArena + hqCombatVisualAdapter | Independent anatomical actors using captured spec/equipment and committed tape | New genuine saved encounter, ready anatomy, no map residents during arena, unchanged campaign and cleanup. Full simultaneous party/Troll/escape and real-device validation still open. |
| Recorded combat arena / same adapter | Captured specs and explicit recorded outcomes where supported | Seek, death, physical grapple and exact historical identity/gear need dedicated browser evidence. |
| Archive exploration / dungeonReplayScene.setReplay | Procedural replay hero and companions | Still legacy; must not count as migrated. Separate implementation before broad default cutover. |
| Galvik's Table / galviksTableDiorama | Procedural lightweight miniature hero factory | Still legacy. Need bounded shared miniature policy, actual resource/performance measurements; do not turn table into a heavy arena. |
| Dungeon static/development preview / dungeonViewer | Procedural reference figure | Explicit developer/reference exception pending owner decision. |
| V developer combat Lab / developerCombatLab | Shared arena adapter | Existing focused tests; repeat actual HQ role/gear scenario acceptance. |
| Appearance Lab | All 34 human portraits, two rigs | Run all six functional shards (6+6+6+6+6+4). Capture evidence; artApproved remains false. |

## RC execution

- Ordinary PR checks and targeted baked Pages gate remain unchanged. The named HQ RC branch runs the existing full functional roster matrix plus a dedicated scoped LIVE surfaces job. Explicit manual `hq-release-candidate` repeats it; ordinary PRs do not launch the long matrix.
- The new Playwright RC job explicitly enables HQ in a dev-only E2E server. Uses existing seed/save and actual 60-Hz world-clock fixture, not invented frames or test-only production APIs. This checks worker generation, not baked network transport; ordinary Pages smoke independently checks baked path. Captures frame interval p50/p95/max, load wall times, mesh/skeleton/group counts, readiness, visible actor uniqueness, and campaign equality. Headless/virtualized numbers are telemetry, not player FPS guarantees.
- Completion requires all six roster jobs' actual identity logs (34 unique active IDs) and actual LIVE surface evidence, not merely a workflow name. No default activation, no deletion of legacy code, no equipment art thaw until remaining surfaces, failure/recovery behavior, representative full motion and real-device owner acceptance are resolved.
- Known intentional limitations: unknown melee/historical unsupported staff strike fallback, chest candidate Lab-only, provisional foot contacts/finger alignment and headwear visual acceptance; no invented gameplay.
- This candidate adds a test harness and audit; no simulation, save format, art, or default-mode changes. Results pending exact-head execution.


### First RC run (head f7667a9, 49154345205)

All six actual roster jobs completed successfully: 34 unique active portraits (6+6+6+6+6+4). The real LIVE floor test passed with three ready anatomical actors, no duplicate legacy meshes, floor 2 transition and return, full viewer teardown, unchanged campaign. Worker-path virtual CI sample: initial three-model readiness 57.016 s, return 9.572 s; 24 frame intervals p50 166.7 ms, p95 183.4 ms, max 283.4 ms. This is slow software-rendered CI telemetry, not a player GPU benchmark. Arena fixture failed before opening arena (expected a fight after one spatial step). Replace the stale first-step assumption with the existing natural crossing-fight scheduler contract (seed 7351, bounded 10000 ticks), select an actual supported sampled phase, validate checkpoint through save codec and retain all real arena assertions. No rendering/gameplay change. Exact-head rerun remains required; no cutover or art approval.


### Second RC run (head d0991ca, 49155995725)

Core CI passed. Genuine saved arena test passed: visible anatomical adventurer-6 in actual cast phase, no duplicate legacy body for that actor, no retained HQ map actor, full teardown and unchanged persisted campaign. 22.602 s first visible hero readiness, virtual worker-path frame gap p50 216.6 ms / p95 233.3 ms. Second participant was still loading when the sample was taken; this does not certify simultaneous full-party combat. The floor test failed before seeding, at first new-game IndexedDB opening (existing five-second storage timeout), not at dungeon rendering. Cause of the delayed database open is unconfirmed. RC setup now writes the authentic fixture once via CampaignStorage in a same-origin isolated fixture document before game boot, verifies readback, then loads the real saved campaign and verifies unchanged persisted state. Removes the redundant fresh-game boot/overwrite/reload from these seeded scenarios. No interception of gameplay pages, fake storage, production timeout changes, or retry of failed transactions. Ordinary new-game/load regression remains unchanged. Exact-head full RC rerun required.


### Final #563 technical RC evidence and owner CI override (2026-12-13)
Exact head 8763f50: CI 49156586419 and Full browser regression 49156586399 both successful, actual 34 unique identity logs, both actual saved LIVE cases and unchanged campaigns. Floor cold 82.266s/return 17.233s; arena first visible HQ 30.856s, only one actor ready at sample. Virtual worker path, not real-device or party certification. Squash merge 82ddff6cee368c4dc07686a85371b68d7e4d9a4b. Owner orders extreme CI slimming: expensive scopes manual only; no scheduled or automatic roster, headwear, targeted or RC. Preserve the explicit final release acceptance requirement. Hero Memory #566 frozen indefinitely. Remaining #564/#565 and manual visual/performance/cutover gates remain open.
