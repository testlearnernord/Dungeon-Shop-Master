# HQ Hero Visuals 2.0 — release and completion status

**Baseline:** 2026-12-05, main `0afc2ec967aa8ec75ea0e471522c4c31bcba5532` (PR #519).
**Release:** [existing GitHub Pages site](https://testlearnernord.github.io/Dungeon-Shop-Master/) — [deployment 47577798558](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47577798558) completed successfully.
**Verification:** [required CI 47575651957](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47575651957) and [manual HQ gate 47576781447](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47576781447) passed. The latter tested ordinary dist, three visible HQ shop visitors, 12 published HQ assets totaling 20,796,091 bytes, and absence of test-only clock and dungeon controls. No second Pages site, save namespace, schema migration or gameplay rewrite. This is a provisional production release, not completion of the epic or artistic approval.

**Latest verified main before this candidate (2026-12-06):** `5a04bb556f8a4a0a2b447e04ab5301375408d5c7` (#521). [Required CI 47645964612](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47645964612), [manual HQ gate 47654934146](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47654934146) and [Pages deployment 47664322532](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47664322532) succeeded. The subsequent combat candidate #522 merged as `4bd46761a362bee5afb4b6b8b5248c10892d3140` after required CI 47671069634 and manual HQ gate 47671284579 succeeded (the initial isolated Babylon playback failure passed on unchanged-head retry). Pages deployment 47672630828 succeeded. #523 subsequently merged as `fccaacf99c8084f66a3d1690654eb7349a9d2865`; required CI 47673012887, manual HQ gate 47673185730 and Pages deployment 47674130444 all succeeded.

**Appearance foundation:** #525 merged as `63f23628a57560244be6fda21149945ae9c8144c` after required CI 47680919350 and manual HQ gate 47682121387 passed. Both decoded rigs have zero coarse head/body UV overlap and no existing morphs; see [appearance contract](HQ_HERO_APPEARANCE.md). Pages deployment 47683370572 succeeded. #526 developer Appearance Lab merged as `6107c69bbc9776e20b7a609b371e66aa865c27d9` after required CI 47683698347 and manual HQ gate 47684675498; Pages deployment 47689789826 succeeded. Eight experimental face candidates merged in #527; calibrated both-rig coverage and framing merged in #529 (81b92edcca94baf3b7f4d3e0ce474fdff9e1b9c8, CI 47799649099 / HQ gate 47802631419). Owner confirmed corrected eyes/camera but rejected likeness and skin/seam quality. Combined identity readability candidate remains Lab-only and pending validation.

## Work-package ledger

| Issue | Status | Delivered | Remaining / next action |
| --- | --- | --- | --- |
| #487 | Open — partially delivered, released | Shared HQ system deployed on existing site | Complete B–G and owner acceptance; do not close yet |
| #488 | Closed — complete | Rig audit, 135 source clips, 270 body/clip candidates; deterministic cross-rig tooling, immutable sources (#496) | No new work unless a replacement source rig/clip needs validation |
| #489 | Open — partially delivered | All 135 source dispositions (37 accepted draft, 93 rejected, 5 repair required), compact generation, browser review tooling, both-body playback | New authored spear thrust, roll, backward/turn, grab/lift/throw and interaction semantics; verify grip/contact/loops and obtain visual approval |
| #490 | Open — core contract implemented | Scene-owned assets, independent skeletons, deterministic body/portrait-category identity, semantic poses, root compensation, ground calibration, clothing, wearable T1/T2 gear, failure handling | Final garment/boot seams, sockets and grip, stowed weapons where appropriate, portrait-derived face/hair/color (separate design/validation); complete per-body fit and performance |
| #491 | Open — provisionally live | Normal shop and #521 continuous pickup/carry/buyback/equipment representation; existing props borrowed at hand sockets | Exact shelf reach and cargo/grip fit, bulk/multiple cargo placement, full commerce/credit/reload/dawn and multi-visitor art/performance acceptance |
| #492 | Open — provisionally live | Shared combat arena/Lab/boss presentation for supported committed cues; natural full Ghoul/Troll Lab scenarios passed (#518) | Merged #522 adds distance-driven gait/reverse walk, cropped roll and provisional unarmed forearm defense. Merged #523 retains HQ during physical grapple/throw using provisional held and reviewed fall poses. Spear/unsupported staff melee remain legacy; contact, blend, weapon fit, real campaign battles and historical acceptance remain open. |
| #493 | Open — bounded detail live | Selected LIVE hero / lead detail, committed movement, tokens/fog, resource teardown, suspension for arena and restoration | Table miniatures, historical/reference/companions and remains/loot/portal visuals; measured overview representation decision, physical handoff/picking and art acceptance |
| #494 | Open — provisional activation complete | Normal Vite/Pages asset staging and validated publication (#519), exact release browser smoke, fallback retained | Full surface/clip coverage, broader regression and owner acceptance, real-device FPS/cold/warm load/draw calls/heap/GPU resource profiling; remove procedural callers only when proven unused |

There are no open implementation PRs at the release baseline. The six incomplete packages B–G remain open; the parent is not another completed package. Do not equate 37 selected clips with 37 fully approved semantic actions.

## Animation ledger

Source `assets/tripo/hq-heroes.curation-draft.json`: 135 recorded dispositions (37 ACCEPTED, 93 REJECTED, 5 REPAIR REQUIRED); original bytes preserved. Two compact body GLBs each contain the 37 selected clips. Semantic vocabulary: 33 actions, 25 with at least one selected clip, 8 with no accepted mapping: `hero.turn`, `dungeon.chest.open`, `dungeon.loot.search`, `combat.attack.melee.unresolved`, `combat.attack.spear`, `combat.grapple.grabbed`, `combat.move.backstep`, `combat.grapple.escape`. Mapped does not imply usable in every current caller: the roll is sampled over its cropped tumble interval in the candidate; physical throw remains legacy despite a retained source candidate. See actual `hqShopCue.ts`, `hqCombatCue.ts`, `hqDungeonDetail.ts`.

Spear: #516/#517 attempted bounded correction of female-005 and verified that residual alignment/hand spacing still fail review. Keep it out of the selected library. Request a replacement authored two-handed thrust with stable relative grip and verify on both bodies. Do not silently approve the existing clip or change the motor.

## Actual surface matrix

| Surface | Normal representation at release |
| --- | --- |
| Physical shop visitors | HQ for normal commerce including #521 pickup/carry/buyback and equipment changes; provisional cargo fit, legacy on unresolved identity or rendering failure |
| Combat / V Lab / ordinary Ghoul and Cave Troll arena | HQ for supported locomotion, idle, sword/unarmed, cast/heal, parry, hurt/death; candidate extends to reverse walk, roll and unarmed defense; legacy on unsupported melee/grapple and missing identity/equipment/failed assets |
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

PR #521 also changes the normal shop adapter to retain the ready HQ body across confirmed pickup, cart carrying, conversation with cargo, buyback, and equipment changes. Existing cart meshes are borrowed together at the animated grip, preserving their original ownership and local transforms; no extra objects, quantities or commerce events are fabricated. Stationary hold and neutral inspection are deliberately conservative substitutes for unsupported height-specific reach/buyback gestures. Multiple/bulky props use provisional spaced offsets, not approved packing or grip fit. Loading/failed/unresolved assets or real rendering errors retain legacy. The focused renderer fixture verifies both bodies, no legacy flashes during cart/equipment transitions, multiple stock clones, release without disposal and exact restored transforms. Unit tests cover the cue and audited gait timing. Required CI 47645964612, manual HQ gate 47654934146 and Pages deployment 47664322532 passed for #521. In-game cadence, foot planting, clipping and multi-item fit still need owner review. Map representation is unchanged.

## Combat visual continuity candidate — #492 / #489 / #490

The existing shared arena compressed the complete female-020 walk into a 2π/12 s procedural leg cycle (0.524 s instead of 2.3333333 s). The candidate integrates signed recorded displacement in the current movement episode, including interpolated endpoints; a nominal 2.5 world units/s maps to the audited full walk duration, stops do not advance gait and retreat reverses the clip without rotating the committed heading. This is provisional stride calibration, not measured foot lock. Armed stationary actors use the reviewed equipped guard candidate female-012; unarmed actors use female-008. Sword/unarmed attack sampling maps the draft midpoint contact pose to the motor's ordinary/heavy strike delay, without touching hit resolution.

The selected female-004 dive contains a run-up; only the interval from approximately 1.33 s through the end of the 2.7083333 s clip is sampled over the real 0.53 s dodge phase. The child visual yaw follows observed roll displacement; the authoritative anchor position and heading are unchanged. Unarmed tank parry uses the existing forearm brace (female-064) without creating a shield. Both are provisional visual approximations; actual equipped roll fit, seams, ground contact, interruption and smooth yaw/blending remain acceptance items. No rejected spear clip was re-enabled, no source GLB or curated manifest changed. Unsupported spear/staff melee, grapple hold and throw retain truthful legacy rendering until suitable equipped motion/physical socket integration is validated. The existing grip/lift/flight renderer and motor remain untouched.

Focused tests cover recorded distance, stopped/reversed travel, reverse seek, contact mapping, roll sampling and yaw, unarmed defense and source duration. The existing browser verification retains both natural Ghoul/Troll fights, adds a mixed three-hero Ghoul fight (unarmed tank, T2 spear DPS, T1 staff healer), and requires HQ continuity in observed movement/roll/parry phases while preserving actual outcome, exclusivity and committed anchor checks. Test execution is pending on this candidate; no full campaign battle, historical replay, human art or hardware acceptance is claimed.

### Required replacement motion

Spear source female-005 remains REPAIR REQUIRED. New Tripo prompt (same canonical rig for both bodies): `A grounded medieval fantasy fighter performs one compact two-handed spear thrust from a stable fighting stance. Both hands firmly grip the same straight imaginary horizontal spear shaft throughout: right hand at the rear near the hip, left hand forward with fixed separation. Keep palms closed around the shaft, wrists neutral, hands collinear and their relative spacing constant. Small controlled windup, one straight forward thrust at chest height, then retract along the same line and return to the original guard. No overhead swing, no kick, no release, no hand swap, no extra steps or root translation. Full body, feet planted, facing forward.` Verify both retargeted bodies, continuous grip axis/spacing and wrist orientation throughout, contact frame, recovery, feet and equipped T1/T2 shaft visibility. Do not select solely on a successful structural retarget.

## Physical grapple continuity candidate — #492 / #490 / #489

A separate placement child under the committed anchor carries the already existing Troll grip/flight presentation; in-place hip correction is relative to that child so it cannot erase the physical offset. The HQ Spine2 landmark aligns to the legacy eased torso target, including the actual animated Troll grip when attached. During committed flight the same existing motor-based path moves the child, while male-027 samples 1.5–2.25 s without an additional procedural full-body spin. Held pose freezes the first airborne sample as an explicitly provisional placeholder; no authored grab clip is approved or added. The placement resets on nonphysical cues; actual equipment follows world sockets. No save, combat motor or source-library edits. Natural Lab checkpoints check body exclusivity, anchor, finite placement, held torso alignment and reset if those phases occur. Dedicated held/escape animation, real campaign and historical seek consistency, flight/ground/weapon fit and owner art acceptance remain outstanding. New candidate pending required and manual gates.

## Pose transition candidate — #490 / #491 / #492

The shared animation controller can reconstruct two explicitly sampled clips and their blend weight, including on direct seek, and uses the actual outgoing clip for ground-lift interpolation. Combat derives a 120 ms smooth transition into eligible move/windup/recover phases from the last committed phase sample; no blend during strike, hurt, death, roll, grab or flight, nor across missing/physical source cues. Same-clip phases retain their original timing. Shop uses 160 ms presentation-clock blends between ordinary non-cargo actions; occupancy changes, carrying, long render gaps and suspension bypass/reset the transition. No new clock authority, source animation, gear or save changes. Short same-phase move/idle toggles in combat, cargo transitions, exact foot/contact/weapon fit and owner art acceptance remain open. Focused unit/renderer/production Lab tests added; gates pending. #523 gate passing is not dedicated authored grip/throw art approval or proof every natural phase occurred.

## Appearance foundation candidate — #490

#524 merged as `54c21a98a0f9f3062ea1e2a273c9c7f8789e4773` after required CI 47674386005 and manual HQ gate 47675129000 passed; Pages deployment 47676178939 succeeded. The new appearance candidate adds visually reviewed reference metadata for all 64 expansion portraits, stable shared resolution, bounded class/portrait tunic accents, and a read-only actual mesh UV/skin audit for both rigs in the existing browser gate. See [appearance plan and limits](HQ_HERO_APPEARANCE.md). No face bake, hair/headwear, morph, new lab, race gameplay or save changes yet. Both gates and art acceptance pending.

**Anatomical pilot candidate:** #530 merged `9d587d5ee53d315454ba94b08cd5318792aff4f5` (CI 47818559849 / HQ gate 47823066565). Owner rejected the combined procedural preview. A separate two-portrait CC0 anatomical mesh and expression pilot is in review; genuine head topology and eyes, shared neutral skin and three expression deltas. Authored complexion/hair/beard art and visual likeness remain unaccepted; no game cutover.

**Anatomical surface candidate:** #531 merged `e6ea9769e686abe1c5c2a33026a14d30ae6801c5` (CI 47854638864 / HQ gate 47861078517 / Pages 47870801824). Owner reports substantially improved anatomy but rejected final quality due to collar seams, flat appearance and incomplete oral anatomy. Next Lab-only candidate replaces overlapping collar with real clipped and stitched contours, fixes imported winding/normals, adds original CC0 dental/tongue surfaces with mouth-driven movement and subtle gaze. No production cutover or new hair/skin art claim. Pending both-rig gates and owner review.


**Anatomical Pass 2 candidate (2026-12-07):** #532 merged cb870eccddba719d5cc35016af780550431a75d9 after CI 47899391120 / HQ gate 47900797328. Owner confirmed improved oral anatomy and rear seam closure but rejected head alignment, dark mouth streaks and static-looking eyes. Branch `hq-anatomical-pass-2` addresses these three findings together using contour-anchored fitting, depth/topology-gated interior pigment and real pupil geometry movement. Both actual rig gates and owner review pending; no expansion or gameplay activation.


**Anatomical Pass 3 (superseded technical candidate status):** #533 merged ccdf4577e3ddda8910a5d15bc90cbb09a63ac435 after CI 47918219461 and HQ gate 47921986446; Pages 47926316677 succeeded. Owner confirmed gaze/blink and improved oral pigment, but rejected remaining neck silhouette kink and mild H027 mouth redness. Branch `hq-anatomical-pass-3` refines both sides of the stitched neck with actual sampled cross sections, bounded geometry/normal correction and smoother lower-head skin influences; H027 tint softened. Technical and visual gates pending. No productive rollout.


**Anatomical Pass 4 (historical candidate):** #534 merged 4463b4dfd698c720bd98b4b9342cf18e1a6839b3 after CI 47940300353 and HQ gate 47941012508. Pages 47944242668 succeeded. Owner confirmed substantial but incomplete neck improvement; Pass 3 core slope score fell 26.4%/28.5% for H027/H030. Pass 4 adds a bounded extended upper-rear/lower-side refinement on top of the accepted technical baseline, cumulative geometry guards, fixed camera views and additional browser diagnostics. Candidate gates and visual acceptance pending. Hair/brows/beard/skin remain deferred; no production cutover.


**Final neck contour candidate:** #535 merged 5785be98fffce3a6cbf81b2dde5aef3b81f8cd44 after CI 47945978490 and automatic HQ gate 47945978453. Owner confirmed strong overall progress but identified the female throat spike, excessive rear nape curvature on both, and male bulk. The next candidate preserves the verified Pass 4 geometry and targets those directional silhouette defects with explicit measured inset and cumulative safety. Gates and owner visual review pending. Automatic focused PR regression remains in place. No production activation.


**Sagittal finishing candidate:** #536 merged d6ef2eae1323939d6dcf18a7647f2c8499b5290c (CI 47953515775, automatic HQ gate 47953515698, Pages 47955760288). Owner confirmed H027 front/back and H030 bulk acceptable, but H027 side depth too thin and both posterior curves too extreme. Preserve #536; correct posterior sagittal curvature and add female depth without widening X or altering the front silhouette. Technical and visual gates pending; no production activation.


**Anatomical groom pilot:** #537 technically passed and deployed; owner accepted male neck and provisionally accepted female with slight residual thinness in profile. Freeze neck geometry. Two pilot-specific original sculpted lock/short-curl meshes and surface-anchored eyebrow strokes are the next Lab-only candidate. Automatic HQ regression and owner art review pending. Beard/lashes/complexion and garment/portrait quality remain pending; no productive rollout.


**Facial detail candidate:** #538 merged and deployed (Pages 48058194832); owner accepted current hair/brow quality provisionally. Preserve hair/brow and neck baseline. Both pilots now have upper-rim anchored lashes; H030 has short beard/moustache/cheek/sideburn geometry with expression-bound roots. Technical and visual gates pending. Complexion, garment and final portrait art deferred; no production cutover.


**Beard refinement candidate:** #539 passed and deployed; owner accepted female lashes, rejected H030 beard as pasted on and reported nasal hair. Replace broad cards with tapered short tubes and conservative nose/lip exclusions, add reversible soft stubble undertone. Hair, brows, lashes and neck unchanged. Technical and artistic gates pending; complexion and final portrait art remain open.


**Human-only base-game scope candidate:** #540 technically passed and owner confirmed improved stubble. Freeze the accepted pilot geometry. Owner has deferred nonhuman/exotic fantasy hero forms; the shared catalog now targets 34 approved human expansion portraits, retains 30 archived slots and restricts legacy fallback to nine approved human cells. No atlas renumbering, deletion, new DLC mechanics or save migration. Existing deferred assignments will resolve to human art; prior approved assignments remain unchanged. CI and HQ regression pending; final human portrait likeness and production performance are not accepted.


**HQ RC checkpoint (2026-12-13):** #562 exact-head gates passed and merged (`2fc5bb6`). [Release-candidate audit](HQ_HERO_RELEASE_CANDIDATE.md) records actual surface coverage and open gates. Full roster matrix and real LIVE floor/arena saved-fixture test are explicitly scoped to RC; no default activation. Historical exploration, table miniatures, real-device and owner art acceptance remain open. No equipment thaw.
