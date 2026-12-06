# HQ Hero Visuals 2.0 — release and completion status

**Baseline:** 2026-12-05, main `0afc2ec967aa8ec75ea0e471522c4c31bcba5532` (PR #519).
**Release:** [existing GitHub Pages site](https://testlearnernord.github.io/Dungeon-Shop-Master/) — [deployment 47577798558](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47577798558) completed successfully.
**Verification:** [required CI 47575651957](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47575651957) and [manual HQ gate 47576781447](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47576781447) passed. The latter tested ordinary dist, three visible HQ shop visitors, 12 published HQ assets totaling 20,796,091 bytes, and absence of test-only clock and dungeon controls. No second Pages site, save namespace, schema migration or gameplay rewrite. This is a provisional production release, not completion of the epic or artistic approval.

## Work-package ledger

| Issue | Status | Delivered | Remaining / next action |
| --- | --- | --- | --- |
| #487 | Open — partially delivered, released | Shared HQ system deployed on existing site | Complete B–G and owner acceptance; do not close yet |
| #488 | Closed — complete | Rig audit, 135 source clips, 270 body/clip candidates; deterministic cross-rig tooling, immutable sources (#496) | No new work unless a replacement source rig/clip needs validation |
| #489 | Open — partially delivered | All 135 source dispositions (37 accepted draft, 93 rejected, 5 repair required), compact generation, browser review tooling, both-body playback | New authored spear thrust, roll, backward/turn, grab/lift/throw and interaction semantics; verify grip/contact/loops and obtain visual approval |
| #490 | Open — core contract implemented | Scene-owned assets, independent skeletons, deterministic body/portrait-category identity, semantic poses, root compensation, ground calibration, clothing, wearable T1/T2 gear, failure handling | Final garment/boot seams, sockets and grip, stowed weapons where appropriate, portrait-derived face/hair/color (separate design/validation); complete per-body fit and performance |
| #491 | Open — provisionally live | Normal shop idle/walk/browse/wait/attention/checkout/conversation, supported small single-unit carrying and gear | Actual shelf pickup, larger/multiple cargo, buyback, exact shelf/counter alignment; full commerce/credit/reload/dawn and multi-visitor art/performance acceptance |
| #492 | Open — provisionally live | Shared combat arena/Lab/boss presentation for supported committed cues; natural full Ghoul/Troll Lab scenarios passed (#518) | Spear and unsupported staff melee, backstep, roll, physical grapple/throw and unarmed defense; hit timing/weapon fit, live actual campaign battles, archive/seek/reload and real-device acceptance |
| #493 | Open — bounded detail live | Selected LIVE hero / lead detail, committed movement, tokens/fog, resource teardown, suspension for arena and restoration | Table miniatures, historical/reference/companions and remains/loot/portal visuals; measured overview representation decision, physical handoff/picking and art acceptance |
| #494 | Open — provisional activation complete | Normal Vite/Pages asset staging and validated publication (#519), exact release browser smoke, fallback retained | Full surface/clip coverage, broader regression and owner acceptance, real-device FPS/cold/warm load/draw calls/heap/GPU resource profiling; remove procedural callers only when proven unused |

There are no open implementation PRs at the release baseline. The six incomplete packages B–G remain open; the parent is not another completed package. Do not equate 37 selected clips with 37 fully approved semantic actions.

## Animation ledger

Source `assets/tripo/hq-heroes.curation-draft.json`: 135 recorded dispositions (37 ACCEPTED, 93 REJECTED, 5 REPAIR REQUIRED); original bytes preserved. Two compact body GLBs each contain the 37 selected clips. Semantic vocabulary: 33 actions, 25 with at least one selected clip, 8 with no accepted mapping: `hero.turn`, `dungeon.chest.open`, `dungeon.loot.search`, `combat.attack.melee.unresolved`, `combat.attack.spear`, `combat.grapple.grabbed`, `combat.move.backstep`, `combat.grapple.escape`. Mapped does not imply usable in every current caller: uncropped roll and physical throw remain legacy despite retained source candidates. See actual `hqShopCue.ts`, `hqCombatCue.ts`, `hqDungeonDetail.ts`.

Spear: #516/#517 attempted bounded correction of female-005 and verified that residual alignment/hand spacing still fail review. Keep it out of the selected library. Request a replacement authored two-handed thrust with stable relative grip and verify on both bodies. Do not silently approve the existing clip or change the motor.

## Actual surface matrix

| Surface | Normal representation at release |
| --- | --- |
| Physical shop visitors | HQ on supported cues; legacy for unsupported interactions/cargo, missing identity and load failures |
| Combat / V Lab / ordinary Ghoul and Cave Troll arena | HQ for supported locomotion, idle, sword/unarmed, cast/heal, parry, hurt/death; legacy on unsupported phases and missing identity/equipment/failed assets |
| LIVE selected map hero / individual lead | At most one HQ rig per map scene; legacy during combat, loot/portal and unsupported states |
| LIVE neutral full-floor overview and companions | Existing lightweight procedural models/tokens; no silent heavyweight full-map conversion |
| Galvik's Table | Existing procedural miniatures |
| Historical dungeon/combat replays and static reference | Legacy where historical identity is unavailable or integration not done; do not invent a name from today's roster |
| Remains/loot search | Existing representation and committed search progress |
| Portraits | Existing authored portraits, unchanged; no face texture projection or generated individual hair implemented |
| Galvik, Tettel, Ghoul, Troll | Outside hero migration; existing assets unchanged |

Runtime call-site audit by source search: `heroVisual.ts` remains used by `npcVisualSystem.ts`, `liveGroupCombatArena.ts`, `dungeonReplayScene.ts`, `dungeonViewer.ts`, `galviksTableDiorama.ts`; the remains presenter consumes the existing model contract. No deletion in this reconciliation; full module-graph cleanup gate still outstanding.

## Evidence and limits

- #488 closed after structural and playback gates. #502 compact library; #503–#512 shared actor/gear/shop; #513 combat; #514–#515 map; #516–#517 rejected spear-repair experiments; #518 complete real Lab outcomes; #519 normal activation.
- [#515 browser run 47560992256](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47560992256): Floor 1 neutral/selected/warm-neutral meshes 729/741/734, skeletons 2/3/2, transforms 155/224/155, groups 30/67/30; repeated warm counts unchanged, clock remained 50. Headless median RAF interval 216.7/50 ms is confounded by personal fog; not hardware FPS or a claim that HQ increases performance.
- [#518 browser run 47568111694](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47568111694): full natural Ghoul and Troll Lab encounters, committed phase/anchor checks, HQ/legacy exclusivity and motor/campaign immutability. Not full actual campaign battle/recorded replay acceptance.
- [#519 manual run 47576781447](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47576781447): focused units, compact Babylon playback, deployed verification fixture and actual game smoke, normal production build, Pages guard tests and actual non-E2E dist smoke passed.
- Original epic required final approval before normal cutover. Owner explicitly changed release priority to provisional activation on the one existing Pages site, to evaluate live models. Final quality and coverage gates remain; this is not a waiver of all acceptance criteria.

## Remaining repository backlog at baseline

14 open issues (7 HQ issues including epic; 7 other issues), zero open PRs. Status is an assessment of issue content and delivered work, not an assertion that an agent is currently executing a task.

| Issue | Classification | Next step |
| --- | --- | --- |
| #428 | Ongoing gameplay quality | Trace remaining stationary/no-XP spans, reversals and actual risk/party/resupply decisions after #486; prioritize reproducible serious defects |
| #376 | Ongoing merchant progression | Demand/economy/Tettel workload and meaningful player agency; design new mechanics before implementing |
| #294 | Manual acceptance, pending | Current-main real play, shop/dawn/reload, UI, sound, visuals, device performance; record revision and evidence |
| #460 | Open investigation | Re-run focused soundtrack scope on current main; diagnose ambient crossfade volume failure before changing code |
| #449 | Provisional design, not implemented | Specify mana potion to out-of-combat bandage replacement based on actual economy/recovery; no implementation authorization yet |
| #447 | Icebox, unapproved | Optional paid lodging/Inn concept; no implementation |
| #448 | Icebox, unapproved | Fishing/Tettel progression and rare cosmetic reward idea; no implementation |

Previously delivered standalone changes are not reopened solely for manual acceptance. See #294 and [Roadmap](ROADMAP.md).

## Recommended execution order

1. Owner plays the now-live single Pages build. Record concrete visual defects with hero/role/equipment, surface, animation and screenshot/video. Prioritize visible failures over speculative refactoring.
2. #489/#492: replacement spear source, roll/backstep and grapple cues; make weapon contact and transitions credible without motor changes. #490: garment, footwear and weapon fit as indicated by play.
3. #491: close the remaining physical shop interaction gaps. #493: finish applicable 3D surfaces, preserve cheap abstract representations and resolve recorded identity without save migration or fabricated appearance.
4. #494/#294: verify cross-surface consistency, actual current-format reload, performance and owner acceptance; then remove proven-unused legacy code. Keep #428 and #376 as independent ongoing tracks; #460 can be investigated separately.

## Owner playtest follow-up — shop gait

2026-12-05: owner reported excessive limb/body animation speed despite normal shop travel speed. The previous projection compressed complete female-020 walk (2.3333333 s) and female-007 one-hand carry walk (3.9583333 s) into the same legacy procedural 2π/8 s cycle. This candidate uses the audited source durations at nominal actual speed, preserving measured-speed scaling and all movement, traffic, checkout and save contracts. The focused unit test verifies original source durations, quarter/loop sampling and half-speed scaling. This is a timing correction, not proof of perfect foot planting; owner in-game review is still required. Combat and map locomotion use separate sampling paths and are unchanged.

## Owner playtest follow-up — shop model continuity

PR #521 also changes the normal shop adapter to retain the ready HQ body across confirmed pickup, cart carrying, conversation with cargo, buyback, and equipment changes. Existing cart meshes are borrowed together at the animated grip, preserving their original ownership and local transforms; no extra objects, quantities or commerce events are fabricated. Stationary hold and neutral inspection are deliberately conservative substitutes for unsupported height-specific reach/buyback gestures. Multiple/bulky props use provisional spaced offsets, not approved packing or grip fit. Loading/failed/unresolved assets or real rendering errors retain legacy. The focused renderer fixture verifies both bodies, no legacy flashes during cart/equipment transitions, multiple stock clones, release without disposal and exact restored transforms. Unit tests cover the cue and audited gait timing. Required CI and manual HQ gate are pending for the expanded head; in-game cadence, foot planting, clipping and multi-item fit still need owner review. Combat and map representations are unchanged.
