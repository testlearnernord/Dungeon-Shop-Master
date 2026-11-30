# World Echoes, sleep and replay consolidation

Audit checkpoint: main `fc73b1608d20578cceb8fc18c1fb92b1459bf04f` (2026-11-30). Runtime unchanged by this audit. Findings are based on the source entry points and repository code search; do not treat search absence as a whole-program dead-code proof.

## Ownership and retirement candidates

| Surface / source | Current responsibility | Disposition |
| --- | --- | --- |
| `src/game/gameState.ts` / GameStore | Authoritative committed WorldEvent list, dungeon state and saved recording IDs | Keep. No second simulation or recording authority. |
| `src/game/worldFeedProjection.ts` | Projects committed events and successive state deltas into WorldFeedEntry/WorldFeedTarget; nine existing categories | Keep as canonical presentation semantics. |
| `src/worldEventFeedHud.ts` | Global toast subscriber, category preferences, seen IDs, pending queue capped at ten | Keep UI; split collection from rendering. The cap applies to toasts only, not missed events. |
| `src/dayHud.ts`, `src/reportPresentation.ts`, index.html | Latest three events, latest 100 current-day events and category counts; also visitor reconciliation, day and roster UI | Retire redundant event panels only after replacement. Preserve visitor reconciliation and physical customer callbacks. Preserve access to meaningful commerce and survival facts not currently covered by World Echoes. |
| `src/merchantLedger.ts` | Frozen accounting, ledger persistence/navigation. `safeChronicle`, `relevantEvents` are constructed but not displayed; `_onWatch` is unused | Keep accounting. Replace old chronology with canonical missed echoes. Remove test-only legacy fields and dead callback after migration. |
| `src/replayDisclosure.ts` | Session-based spoiler concealment used by day HUD; viewer marks recordings observed | Review removal with old day reports. Preserve any intentional disclosure behavior elsewhere before deleting. |
| `src/expeditionArchiveHud.ts`, `src/game/expeditionArchive.ts` | H archive, search, saved highlights, replay bookmarks | Keep canonical historical library. It is not a second recorder. |
| `src/game/dungeonViewer.ts`, `dungeonReplayScene.ts`, `dungeonReplayPlayback.ts` | Live map, hero following, historical expedition playback, recorded encounter entry points | Keep shared runtime. Review redundant archive picker/preview UX only after replacement and test migration. The scene name does not imply obsolete code. |
| `partyBossReplay`, `dungeonReplay`, `groupReplayPresentation.ts` | Different recorded data scopes, shared group combat frame presentation | Keep both until an explicit compatibility and semantic equivalence review; no format rewrite just for naming symmetry. |
| `src/immersiveUi.css` selector #level6-expedition-events | Search found only CSS reference, no current markup | Candidate for deletion after checking generated/dynamic markup. |

Prior legacy audit already records the retirement of the solo Floor-6 boss replay and separate day-batch simulation. Do not revive either. The V Combat Lab is an intentional developer tool, not a production replay fallback.

## Exact sleep boundary and data flow

- `src/main.ts` already captures the pre-rest state in SleepSession and advances the shared physical/world tick pipeline, then commits dawn. The ledger currently opens with the pre-rest and dawn snapshots; accounting is deliberately frozen before new-day physical services. Preserve that boundary.
- Collect canonical echo projections at the same successive committed state boundaries as the live feed. A single start/end comparison is insufficient: combat start/end, party changes, level-up and reward deltas can occur between snapshots. Do not recreate missed notices from raw event messages using a second classifier.
- During the black screen, route projected entries to an ordered deduplicated sleep collection, not the toast queue or its seen/expiry lifecycle. Add explicit occurrence time from authoritative world tick; do not infer it from browser time. Do not instantiate toast DOM or timers while resting. Handle interruption, new game and campaign load explicitly.
- Record the actual sleep interval (including the committed dawn boundary, excluding subsequent new-day physical actions). Reuse the frozen accounting boundary, rather than redefining sales as overnight-only. Distinguish day totals from overnight deltas.
- Existing categories omit normal transactions; keep these in the ledger. Do not promise full coverage of raw WorldEvents by the nine current echo categories. Assess uncovered user-important facts before deleting old panels.
- Use one shared target router (currently in `main.ts`) for live toasts and ledger entries. An ended fight must link to the exact recorded event/encounter, not a stale live fight ID or another fight at its location. Death links use existing committed death-footage lookup. For expired or absent footage, show the truthful fallback with no resimulation. Preserve hero inspection and live location targets as distinct from historical footage.
- Ledger replay navigation must suspend the current page and restore it on return, without settling a second day or accidentally resuming the physical clock. The current ledger already tracks pending view state; verify replay navigation and error handling explicitly.
- Save/reload currently restores ledger accounting via LedgerBoundary indices. Ephemeral projected deltas cannot necessarily be reconstructed from those indices. Before wiring a persistent recap, verify whether existing save contracts can represent exact recap data. If a schema change is required, stop for an explicit decision rather than silently dropping data or manufacturing it. No save version change in this audit.
- Retention currently keeps today plus two completed days and up to twelve pinned recordings. Keep these rules; do not make a second replay store.

## Dependency and test migration checklist

Code-search hits at the audit checkpoint:
- #world-events: index.html, dayHud.ts, styles.css, uiTheme.css, immersiveUi.css; browser contracts hudMouseMode and temporaryParties.
- #day-history: index.html, dayHud.ts, styles.css, immersiveUi.css; economy and campaign browser contracts.
- reportPresentation: dayHud.ts and unit/reportPresentation and temporaryPartyFeedback.
- safeChronicle/relevantEvents: merchantLedger.ts and unit/bedtimeLedger. _onWatch: merchantLedger.ts declaration only; main supplies an unused callback.
- hasObservedReplay: replayDisclosure and dayHud; observeReplay: replayDisclosure and dungeonViewer; expedition-observed: replayDisclosure and dayHud.
- #dungeon-replay-select: index.html, styles.css, dungeonViewer and browser contracts dungeonReplay, temporaryParties, ghoulCrypt, liveBoardSignals, liveFloorSpectator. Migrate useful coverage before removing the secondary selector. Do not delete the replay viewer because these tests reference older navigation.

## Ordered implementation gates

1. Finish #418–420 and verify exact-head CI and full-day sleep audit; reconcile stacked branches.
2. Extract canonical echo collection and routing from toast rendering; maintain live behavior. Unit tests: successive deltas, per-occurrence deduplication, campaign reset and >10 missed entries.
3. Connect sleep start/finish/interruption to collection, no DOM/timers; test no skipped physical/world ticks, no duplicate wake toasts and correct dawn boundary.
4. Add a missed-echoes chapter to the existing ledger, exact replay links and ledger return. Establish persistence contract before shipping.
5. Remove obsolete event surfaces and spoiler-only hooks once their meaningful coverage is replaced; keep required shop reconciliation and financial information. Consolidate archive navigation only where redundant. Remove associated CSS and migrate tests.
6. Measure again using one representative full-day performance audit and targeted overnight/replay browser contracts. Compare like-for-like seed, start tick and workloads. No arbitrary long simulation sweep or gameplay balancing.

Acceptance: identical authoritative state evolution for equivalent tick/input sequences, accurate missed echoes, immutable recordings, no repeated settlement, no hidden paint, no duplicate notifications. No new gameplay, balance change, assets, save version or replay format migration in this audit.

## Implementation #423: sleep capture boundary

The existing collection cursor routes its canonical batches into a session-local, uncapped recap while resting. The completed recap freezes immediately after the dawn reducer and before physical new-day services, even when both share one tick. Observation ticks are not claimed as original per-event timestamps. Campaign reset clears old capture; interrupted sleep returns committed partial notices. Active toast timers pause and no new toast DOM is created while resting. Until #424 provides the actual ledger chapter, the captured entries are delivered once to the existing filtered/capped toast queue at wake, preserving the previous presentation fallback; the complete recap remains available in memory. This fallback is not the final ledger UX. No persistence contract, target rewriting or save version changes in this PR. Existing canonical IDs still govern deduplication (including their current limitations). The full-day audit adds a real DOM mutation check and recap boundary assertions; no long campaign sweep.

## Implementation #424: missed echoes folio

The existing Merchant Ledger has a third folio, “While You Were Sleeping”. It receives the frozen complete capture, displays all canonical entries in observation order, and does not enqueue completed-rest echoes as duplicate live toasts. Interrupted rests still use the ordinary queue. Exact recorded-fight and party-boss targets and existing death-footage lookup are eligible for historical playback; live locations and start signals without an exact recording remain descriptive rows. The shared main target router opens the existing viewer. Ledger suspension keeps the physical clock paused; returning restores the same folio without settlement. Existing tab-scoped accounting recovery now optionally stores and validates recap entries and their boundary, not recording data or another campaign. Missing/invalid capture is explicitly unavailable rather than reconstructed; no durable campaign schema change. Full-day audit verifies all rows and same-tab reload; targeted replay navigation coverage remains to be expanded. Exact historical targets for additional event categories and durable cross-session recovery remain follow-ups. No legacy panel removals in this PR.

## Implementation #425: replay contract and first legacy removal

Before removing visible event panels, the explicit full-day audit must open a genuinely recorded missed echo from the new folio, verify its exact recording selection, release the E2E world-pause override, and confirm the real ledger/replay locks preserve the authoritative day, tick, and shop snapshot. It then checks return to the same folio and focused button, no duplicate wake toasts, and reload recovery. The deterministic fresh-day scenario is required to yield at least one eligible recording; if that assumption fails, prepare a genuine recorded encounter fixture rather than weakening the assertion. The unused accounting projections `relevantEvents` and `safeChronicle` are retired; repository search found only their definition, old tests and audit documentation. Accounting, physical visitors, old day HUD panels and archive navigation remain unchanged until coverage of their meaningful information is established. No save schema or balance change.

## Implementation #426: retire parallel event panels

After the #425 replay contract passed, the old three-event list and capped raw day report were removed from the management HUD. World Echoes is the canonical live notification surface and the merchant ledger owns the captured sleep recap. Sales receipts, campaign controls, physical visitor reconciliation, hero roster and expedition archive remain. Raw event data, commerce, world clock and save schema are untouched. Miscellaneous raw messages (including consumption and party departures) no longer have a generic UI history; this does not assert that every raw event is already an Echo. Any important missing player-facing information should be added deliberately to the canonical surfaces, not by resurrecting a parallel log. The now-unreferenced report categorizer and session-only replay disclosure module, related selectors, and old report-only test are removed. Tests that referenced the removed DOM migrate to retained surfaces, committed party events and the canonical projection. Existing legacy browser scenarios remain otherwise unchanged and may expose pre-existing fixture drift; no new long-run audit is requested.

## Implementation #427: final consolidation gate

The #424 full-day audit completed 28,800 actual world ticks in 7.432 s (fresh deterministic campaign, GitHub-hosted runner); #425 also passed the real recorded-echo roundtrip with the E2E pause override released. Repeat the same explicit full-day audit on the post-#426 tree, including absence of both old event panels, one canonical live feed, retained sales ledger, saved replay navigation, reload, and normal clock resumption after closing the restored folio. No additional long-run campaign sweep. Fix the confirmed same-day party occurrence collision: real `temporary-party-join` events carry `worldTick` from the movement scheduler, so group identity now includes this tick; co-located member joins on one tick still coalesce, but later reformation is a distinct echo. Regression coverage routes both occurrences into the existing sleep collector. No changes to raw event generation, party AI, simulation, save format, or recording retention.

Remaining scoped limitations: recap persistence is tab-scoped; not every raw event is a World Echo; historical links are only offered where an existing exact recording can be resolved. The secondary dungeon recording picker is still a live programmatic dependency of the viewer and is not deleted in this package. The final gate does not claim whole-program legacy elimination or full campaign-state equivalence from elapsed timings alone. Record the actual #427 run results before claiming completion.
