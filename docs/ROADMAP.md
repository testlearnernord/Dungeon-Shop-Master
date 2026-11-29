# Active roadmap — Alpha v52

> Current contract: Alpha v52 (Room-first Dungeon, first discovery, timed remains recovery and used-equipment commerce). See [Dungeon Reforged](DUNGEON_REFORGED.md) for the matched geometry and campaign comparison, followed by visual acceptance. The displayed release is V.005 ALPHA; the strict save schema remains v52. This is the active backlog, not a numbered PR sequence. Completed features and old experiments are not tasks. Use [Architecture](ARCHITECTURE.md) for current runtime and [Prior v48 evidence](ALPHA_V48_ACCEPTANCE.md) for evidence.

## P0 / P1 — owner-approved continuation

- #405 Recovery Integrity merged: a twelve-day abandoned-remains grace window and active search precedence preserve a unique Surveyor's Plan while preventing a permanent expansion lock.
- #407 World Continuity merged: dawn releases stale employee service claims and routes, preserves collected cargo and position; wider cart/hero continuity acceptance remains open.
- #408 V.005 title menu and adaptive soundtrack merged: 422 core tests, 18 browser cases and Pages asset verification passed; actual listening and manual gameplay acceptance remain open. No schema change.
- Next: combat liveness and retreat geometry; then living economy, voluntary debt repayment, commerce forecast consolidation and fishing/consumable integration. Prioritize proven faults and short targeted regressions. See issue #406 for the larger queue; later content remains deferred.

## P1 — current acceptance

[Issue #294](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/294) is the current gameplay acceptance tracker.

- Play ten actual Galvik days; verify merchant choice, meaningful sales, shortages, credit, automatic chest intake before shopping, open/closed and insufficient funds behavior, forge-to-shelf-to-paid-sale, repeat visits and real recovery/return.
- Verify LIVE direct entry from World Echoes and map, ordinary/boss score cue, animations, camera controls, replays and real-device FPS. Inspect the final #374 presentation changes.
- Check fresh Alpha v52 Save/Load, current visit identity, real portal/bed/cellar clearance and cross-day encounter continuity. File reproducible bugs instead of restarting general balance research.

The completed two pre-chest v40 200-day Forge campaigns reached and beat Floor 10; the controlled matrix confirms T2 leverage. The owner waived waiting for the four remaining 100-day jobs. Do not restart blanket long-run audits without a specific regression or owner request. No further balance adjustment is assumed. The v41 economy and v42 movement cadence have changed; historical audit figures do not validate the new pacing. The matched v42 ten-day Forge comparison ran successfully; it is a single-seed diagnostic, not proof of final balance.

## P3 — art backlog

Shared deterministic hall, vault, crypt and guardroom art: verify visual clarity, textured room landmarks, floor inlays, corridor lanterns, lighting and prop placement in the actual table, LIVE and replay views. Shaped chambers and corridor passing bays need visual acceptance; full-floor room colors and hover descriptions identify existing room purposes without exposing extra information in personal fog or historical views. Resolved chests and traps remain visible in their spent pose subject to the existing fog policy; validate the real props, minimap state and renewal/rewind appearance in both views. Long-run audits remain reserved for concrete balance questions. Functional room slice A connects existing vault/workshop treasure with the physical material buyback and forge. Functional slice B differentiates guardroom and crypt chest contents without extra drop slots and fixes the old tank-only weapon roll. Validate T1/herb demand against this candidate before any further loot tuning. Halls remain landmarks. First unique discovery and persistent remains: verify real recovery, carrier death, purchase, save/load and shop tier 2 unlock. The v52 candidate adds timed exclusive searches, shared visual progress, and explicit physical resale of acquired equipment. Prioritize interruption, exact mid-search reload, used-gear offer expiry and actual merchant acceptance before additional discoveries or permanent dungeon modifications. [Issue #334](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/334) is historical crypt-polish context.

## Future design — not committed implementation

Additional authored deep-floor variation, new monsters, equipment tiers, repairs, broader relationships and lore are possible design topics, not scheduled tasks. Curse origin, Ghoul identity, transfer/ending and 100-floor ambitions remain open. Do not treat a concept as canon.

## Release gates

One saved world and combat authority, physical transactions, deterministic current-format saves, green relevant build/unit/browser checks and explicit manual acceptance. No old-save migration, fabricated loot or XP. A green scripted audit is not a physical playtest or proof of final balance.

- Pacing acceptance: check faster LIVE motion, pursuit escape, real return journeys, encounter density, shop arrivals and frame pacing without changing the world day or combat speed.

## Next integration priorities

- Validate observed threat memory against repeated evasive routes and co-located party behavior; inspect the corrected room texture on the actual Table-to-LIVE transition.
- Autonomous boss progression verified in two matched 45-day campaigns; validate elective class/tier gear demand and post-boss trade continuity; no new content or parallel AI. Fishing and mana potion integration remain separate design tasks.

- Next integration after elective resupply acceptance: resolve the gameplay roles of fishing and mana potions; assess the active forecast adapter for direct read-only planning only after proving current behavior and preserving cart/visit parity.

## Employee Management V0.001

- A/B: merged, saved employee identity, peaceful Ghoul presentation, shared physical route, task priorities.
- C1: merged (#385); persistent shelf assignments via quickbar and middle-click, physical paper slips, reload coverage passed. Manual visual acceptance open.
- C2: implemented physical pickup/delivery/return and shared bag reservations (#386); merged; visual acceptance pending.
- D: merged after green unit and browser CI; physical staff dock and shared front cart, three-second service timer, canonical payment without tips, manual takeover; manual visual acceptance pending.
- E: matched credit-demand audit passed (see prior credit-demand evidence); owner approved opt-in physical credit work. Employee credit service merged after 373 core unit and 14 browser tests passed; visual acceptance pending.
- F: combined physical commerce, collision recovery and reachable stock claims passed the initial F3 gate (382 core / 15 browser); matched two-profile physical audit passed. Final consolidated workflow merged in #392; later Tettel work/idle fixes merged in #396. Manual visual acceptance and longer multi-seed balance remain open. No extra employee types planned before the core merchant progression loop is evaluated.

## Alpha v52 audit checkpoint — 29 November 2026

Baseline: `b7963a3e53a53c195e409d232ff20bac05a35810` (merged #403). The complete Git tree was enumerated (658 entries); selected runtime files, active docs, open issues and CI were inspected. No complete source import graph, full test execution, asset playback or human gameplay session was performed: the local execution environment could not resolve github.com. GitHub connector reads worked. This is a partial audit, not a release acceptance.

Verified CI: [#403 CI](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46146561799), head `474f098c7c24b8ffb4edb8dc91b99ce93e291f19`: build/Pages verification and 411/411 core unit tests passed; 15 browser smoke cases passed (13.1 min). Long-run audit skipped. Main [deployment](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46152439055) succeeded. No fresh tests were executed in this audit.

| Priority | Finding / evidence | Next verification |
| --- | --- | --- |
| P0 partially mitigated (#407) | Bedtime fast-forwards dungeon events without physical shop callbacks; employee service claims are now cleared at closure while cargo and position survive. | Check remaining cart, off-duty hero and cross-day encounter cases. |
| P0 mitigated (#405) | Historical risk: discovery regeneration blocked by abandoned remains. Now later real chest generation may replace a dead carrier after twelve days unless a search is active. | Validate actual end-to-end recovery, purchase and expansion in manual play. |
| P0 risk | `combatProgress.ts` refreshes its 30-second watchdog on positive hit/heal/landing/lava cues, even without net combat progress. Frame storage is bounded by `combatRecording.ts`, not cue history. | Target a stable healing/damage cycle; measure encounter duration, actual progress and saved cue size. Do not restore an arbitrary fight cap. |
| P1 confirmed gap | `shopCredit.ts:52–104` increases outstanding debt; `debtBookHud.ts:33` explicitly states repayment is not available. | Add an actual physically settled, auditable repayment policy only after agreeing on survival-credit priority; currently treat all credit as a subsidy, not expected revenue. |
| P1 confirmed gap | `gameStore.ts:223–228` records fish count only. `economy.ts:10,29,64,119` still sells and starts with mana potions excluded from purchase preference; `dungeonLoot.ts` still rolls mana in some chests. | Decide a useful product from fishing and defer/remove or deliberately integrate mana. No parallel resource engine. |
| P1 risk | `fallenHeroes.ts` recovers gear and `gearCatalog.ts` retains displaced gear; `dungeonBuyback.ts` purchases gear at half retail. Same-class/tier upgrades eventually stop. | Compare matched short v52 scenarios: equipment by source, new/used sales, forge output, gold, supplies, rejected offers and T2 saturation. No arbitrary durability. |
| P1 debt | `shopperIntents.ts:25–66` still runs `tradeAtStartOfDay` on a virtual state; authoritative physical sale remains separate. | Verify multi-customer/cart/credit intent equivalence before replacing the projection adapter. |
| P2 | Discovery changes `unlockShopExpansion` only; no automatic cellar unlock or new resources. Employee defaults all Off; restocking/cashier/credit are real but manual acceptance remains open. | Play the first complete merchant-to-discovery loop, including staff workload and the actual value of additional shop space. |
| P3 | Floor 10 remains the content endpoint; 100 floors are ambition, not implementation. | No floors 11–20 or T3 until the current loop, world continuity and material demand are accepted. |
| P4 | `replayRetention.ts` bounds footage, not event metadata; `finishLiveDungeonDay` retains dead roster and remains while spawning replacement heroes. | Profile save size, validation latency and event/roster growth at 10/30/100 days; establish an ownership-preserving retention policy if required. |

Open issue #400 is no longer an unimplemented feature proposal: #402 and #403 implement the discovery lifecycle and recovery. Keep acceptance open for actual loss/recovery, purchase and expansion. Issue #376 is a historical baseline: #377 (Combat Lab), #378 (Board/Roster), #382 (autonomous boss entry), #383 (elective upgrade demand) and #399 (class-aware chest rewards) are merged. Verify remaining issues against current behavior rather than repeating their old claims.

Repository hygiene: paginated branch inventory returned 393 branches including the audit branch if present at listing time; no deletion authorization was assumed. Check merged/squashed ancestry, open PRs and protected references before removal. Preserve diagnostic branches with unique evidence.

Remaining audit: full module graph and dynamic references; exact save validation edge cases; NPC/employee pathing and service contention; all test fixtures/workflows and branch ancestry; asset ownership and manual visuals/audio/FPS; v52 targeted simulations and 10 actual merchant days. Do not claim these areas are verified. No gameplay or save changes are part of this documentation checkpoint.
