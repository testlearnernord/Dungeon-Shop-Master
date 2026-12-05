# HQ hero animation curation — #489 (partial)

## Entry gate from #488

PR #496 merged as `0a5f0dc6172cd0eaddeead53b826f30abfef383d` after both required CI and manual HQ validation passed at `8b4efd2124f9034cd701baf2f040e5c6978b0d95`. The [actual successful manual run](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47460400253) checked 3/3 offline contracts and 14/14 Babylon body/clip pairs, four independent 65-bone skeletons, 260 distinct animation targets, exactly zero paused-peer matrix delta, zero browser exceptions and zero skeletons after disposal. Seven captured frames and the JSON report were inspected; no obvious gross deformation at the sampled frames. No claim of full-motion or artistic acceptance. Source commit and both original GLBs remain unchanged.

## Local review tool

From this checkout, using Node 22:

```sh
npm ci
node tools/asset_generation/serve_hq_hero_curation.mjs
```

Open [the local review page](http://127.0.0.1:5178/tests/fixtures/hqHeroCuration.html). Stop the server with Ctrl+C. The loopback server generates the candidate GLBs in an OS temporary directory, serves only the two exact candidate paths, and removes temporary data on normal shutdown. No generated candidate is committed, shipped, or copied into public/. The page is not part of the production game or simulation.

Both bodies show the same canonical source ID at a shared normalized playback time. Search by original name, source ID or tentative semantic action. Use play/pause, loop, speed, scrub, reset, front/side/back comparison, drag orbit and zoom. Ground, skeleton and animated hip axes are optional overlays. The review-only grip selector offers sword/shield, spear and staff proxies. Each follows a provisional geometric frame derived from animated wrist and finger landmarks; dimensions are approximate and the combined shelf sword/shield GLB is not reused as a wearable model. These proxies intentionally do not repair finger poses or determine final production attachment sockets. No final whitelist yet.

Draft decisions are per-source, include separate female and male judgments, overall disposition, chosen semantic action, replacement and reason. Overall acceptance requires both bodies marked accepted and a known semantic ID; duplicate requires another source ID; non-unreviewed dispositions require a reason. The local browser stores draft decisions for the audited source version. Export all 135 records to JSON for review and handoff; import requires matching source version and a complete unique ID inventory. Exported drafts are not production approval. The smoke-test record is synthetic test data, never a real decision.

## Validation and open work

The manual `hq-hero` scope of Full browser regression additionally runs `probe_hq_hero_curation.mjs`, which is intended to exercise initialization, search, scrub/play, camera, overlays, rejected invalid acceptance, draft saving/export and persistence. It is not part of the required CI; the initial implementation passed in PR #497. Review JSON and diagnostic PNGs are uploaded by the manual scope. Run locally after installing Chromium or dispatch against the current review branch.

The initial checked-in draft in #498 contained one evidenced technical `REPAIR REQUIRED` disposition (`male-025`, both bodies) and 134 UNREVIEWED sources; see the latest batch below for current dispositions. No accepted or rejected clip. Fresh review sessions initialize from the project draft; existing browser drafts take precedence, and the explicit Load project draft action requires confirmation before replacing local work. Draft export includes the current 33-action coverage matrix, distinguishing draft acceptance, pending review and missing tentative candidates. This is not a production whitelist. Apply the current bulk selection policy below; review selected prompt-style candidates and flagged critical transitions in actual motion, with both bodies, inspecting loop seams, feet, wrists and shoulders, root motion and grip. The male-025 defect is recorded but not repaired; compare alternatives before choosing a repair. Four provisional semantic gaps remain open. No production integration before final visual and semantic acceptance.

### First review UI run

Manual run [47462270397](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47462270397) on `0f7255a0`: all three offline contracts and all 14 representative Babylon playback pairs passed again. The new review UI loaded both rigs and all 135 clips without browser exceptions, then failed the exact-ID search assertion. The actual failure screenshot shows `male-025` also matching `female-025` by substring, and the two body labels reversed relative to the rendered bodies. Commit `cee5ee23` fixes both; `cac38a1f` checks both exact IDs and tightens the scrub assertion. No new UI validation pass or artistic review is claimed. Dispatch a fresh manual HQ run on the latest branch head.

## Workbench delivery and full-library evidence package

PR #497 merged as `949cd3838a3b48e26b40d8317c965bab09d37a03`. Required CI 47463803449 and [manual HQ run 47465921146](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47465921146) passed on `b2223e66`. Both review screenshots and the JSON report were inspected; this verified the workbench, not artistic approval. The previous search and range-fill errors are resolved.

The next partial package adds the `hq-hero-motion` manual scope to the existing workflow. It runs the original offline and representative Babylon checks, the new full-library CPU motion probe, and the expanded review smoke with `--capture-all`. The latter captures one labelled front/side sheet per source ID at 0%, 50%, 100%, each tile showing both target bodies, plus weapon proxy screenshots. These are deterministic static comparison samples, not video or a final motion verdict. New grip tests require both bodies' proxies to follow animated landmarks across scrubbing, with finite transforms and no stale equipment. No generated model or review image is written to public/.

The numerical probe samples 13 normalized times for each of the 270 body/clip pairs (3,510 poses, expected 66,740,895 vertex/pose samples given the audited vertex counts). It records full mesh bounds, eight skeletal landmarks, maximum adjacent-sample local joint rotation, endpoint rotation and landmark differences, and near-floor toe landmark travel. Thresholds are triage hints, not calibrated anatomical criteria. Large intended movements and non-looping clips must not be rejected automatically; toe travel alone is not foot sliding. The probe never marks clips accepted/rejected. Detailed and compact reports are saved in temporary storage and uploaded with the contact sheets. Explicit `hq-hero` remains the shorter focused smoke; ordinary PR CI is unchanged.

Run the full package against the latest branch:

```sh
gh workflow run full-browser-ci.yml --ref main -f suite=hq-hero-motion
```

Or locally, with dependencies and Chromium installed:

```sh
node tools/asset_generation/probe_hq_hero_motion.mjs
node tools/asset_generation/probe_hq_hero_curation.mjs --capture-all
```

**#498 acceptance:** run 47468232895 verified the numerical probe, grip proxies, curation smoke and all 135 static comparison sheets; see the first comparative batch below. Evaluate actual motion using the workbench and compare alternatives before recording final dispositions. Full visual motion review, final wearable socket calibration and whitelist remain open.

## First comparative curation batch (partial)

PR #498 merged as `b03210db542f39b7f23aaf2892609e00c78c8a72`. Required CI and [full motion run 47468232895](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47468232895) passed: 3,510 sampled poses, 66,740,895 finite vertex/pose samples, 135 contact sheets, priorities 3 HIGH / 101 INSPECT / 31 NORMAL. No visual acceptance follows from those numbers. This batch inspected the actual front/side sheets of all 12 death, roll/dive and spear candidates and their numerical reports. These are sampled comparisons, not complete motion review.

| Action | Preferred next review | Alternatives / reason |
| --- | --- | --- |
| Death | female-042 | Ends prone on both bodies; sampled minima +0.001939/-0.001791. male-040 similar but more clipping. female-036 and male-025 require ground/wrist repair. male-014 ends standing and is excluded from the death shortlist, not globally rejected. male-027 remains a fall/throw candidate. |
| Evasive roll | female-063, with optional height correction | Both bodies clip ground; minima -0.066170/-0.064856, less than male-006 (-0.089300/-0.095138). Dive variants female-004 and male-024 have an extended airborne midpoint; roll semantics unconfirmed. |
| Spear thrust | female-005 | Lower sampled penetration than male-063; both similar in static comparisons. Right-hand-only proxy misses the extended left hand. Compare geometric two-hand alignment and palm orientation without changing the source motion. |

Project draft: 4 REPAIR REQUIRED (female-036, female-063, male-006, male-025), 131 UNREVIEWED, 0 accepted. Twelve records have evidence notes. No globally rejected or duplicate source is inferred from sampled poses. Preferred candidates are not a production whitelist.

### Preview experiments and motion evidence

The local workbench generates a proposed vertical-only correction for female-063 from 61 even samples of the actual skinned meshes and independently checks the 60 intervening times. The profile is capped at 0.09 source units and 0.7 units/s, leaving horizontal movement, rotations and source GLBs unchanged. The reported residual tolerance (-0.02) is diagnostic; failure to meet it is not acceptance. Preview defaults off and resets on other clips. These provisional engineering limits are not calibrated artistic criteria. The two-hand spear proxy aligns the shaft through both grip centers and reports palm-axis alignment, left grip distance and whether the left grip lies on the finite shaft. It does not curl hands or perform IK; a mathematical fit is not a believable grasp.

The manual `hq-hero-curation` scope runs offline/Babylon regressions, expanded curation smoke and five front/side MP4 sequences sampled at approximately 24 fps: female-042 death; female-063 original and corrected; female-005 right-hand and two-hand previews. This is deterministic rendering of the actual interpolated poses, not a second game simulation. It uploads the videos, screenshots and numerical repair/fit report. The regular PR gate is unchanged. Manual run [47531481359](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47531481359) and required CI 47531183421 passed on `c68252078eecc2cebcfa71628c93b0aeac5bc7fc`. FFmpeg was installed exclusively for the manual curation suite. Artifact 15937881779 contains all five videos (327 frames, 960×400), reports and stills. Sampled video frames at 6 fps were inspected, not real-time playback. #499 merged as `378913dae2c6ee4835340be975287a54f22f29b3`. Dense roll minima female -0.127341 → -0.037341 and male -0.120523 → -0.030523 fail the -0.02 preview tolerance on both bodies. Two-hand spear alignment fixes the shaft-axis distance at sampled phases but palm-axis alignment remains poor; neither preview is a final repair.

```sh
gh workflow run full-browser-ci.yml --ref hq-heroes/489-first-curation -f suite=hq-hero-curation
```

## Bulk curation — preset fast path and targeted prompt shortlist

Owner instruction (2026-12-05): accelerate curation in large batches; known standard Tripo presets do not require individual artistic review by default. Names distinguish 61 preset-style exports and 74 prompt-style exports in the audit; this is a naming inference, not authenticated provider provenance. All 270 body/clip pairs were already numerically sampled in #498. Reused the complete artifact 15910925845 and inspected 30 targeted front/side sheets (both bodies, 0/50/100%) in this batch; did not replay all clips. Draft ACCEPTED now means selection via the owner-authorized preset fast path. For prompt-style clips the shortlist remains UNREVIEWED until targeted motion review; these are not 25 randomly unprocessed records. REJECTED means excluded from the initial production selection (scope or redundant coverage), not necessarily poor quality, no source deletion and no claims of exact duplicates. Body verdicts remain UNREVIEWED for excluded alternatives without individual approval. Keep known repair dispositions. The existing diagnostic thresholds are triage hints, not blanket rejection criteria. Expected motion, such as toe travel on a walk, does not independently block selection.

**Historical first bulk draft:** 19 ACCEPTED (preset draft), 87 REJECTED (initial-set exclusion), 4 REPAIR REQUIRED, 25 UNREVIEWED (targeted shortlist). This is not a production whitelist. One representative per family where practical; native-body alternatives remain available in the original GLBs if the chosen cross-body version fails. No gameplay, CI trigger, required PR gate or source asset changes. The existing manual motion shortlist now reads the explicitly selected unresolved draft records, rather than recapturing the five historical preview sequences.

### Semantic coverage (draft, 33 actions)

| Action | Draft accepted preset | Targeted motion candidate | Repair recorded |
| --- | --- | --- | --- |
| `hero.idle` | female-030, female-041 | female-000, female-044, female-049 | — |
| `hero.walk` | female-020 | — | — |
| `hero.run` | female-058 | — | — |
| `hero.turn` | — | — | — |
| `shop.inspect` | female-013 | — | — |
| `shop.pickup` | — | female-028 | — |
| `shop.carry.one_hand` | — | female-007 | — |
| `shop.carry.two_hand` | — | female-016 | — |
| `shop.wait` | female-001 | — | — |
| `shop.request.attention` | — | female-026 | — |
| `shop.conversation` | female-018, male-037, male-048, male-056 | — | — |
| `shop.checkout.wait` | — | female-047 | — |
| `shop.checkout.paid` | — | female-046 | — |
| `dungeon.party.gesture` | female-024 | female-054 | — |
| `dungeon.chest.open` | — | female-039 | — |
| `dungeon.loot.search` | — | female-048 | — |
| `combat.idle` | — | female-008, female-012 | — |
| `combat.attack.melee.unresolved` | — | female-006, female-017, female-037 | — |
| `combat.attack.spear` | — | female-005 | — |
| `combat.attack.unarmed` | male-019 | — | — |
| `combat.defend.parry` | — | female-061 | — |
| `combat.defend.block` | — | female-064 | — |
| `combat.defend.roll` | — | — | female-063, male-006 |
| `combat.cast.offensive` | female-051 | female-056 | — |
| `combat.heal.spell` | — | female-062 | — |
| `combat.heal.item` | — | female-034 | — |
| `combat.hurt` | female-014, female-015, female-021, female-025, female-038 | — | — |
| `combat.death` | female-042 | — | female-036, male-025 |
| `combat.grapple.grabbed` | — | — | — |
| `combat.grapple.thrown` | — | female-004, male-027 | — |
| `combat.attack.sword_shield` | — | — | — |
| `combat.move.backstep` | — | — | — |
| `combat.grapple.escape` | — | — | — |

Rows with no candidate require a deliberate fallback or new source, not a false acceptance. Existing hero heading can provide turn-in-place presentation without inventing motion; use existing idle/wait for checkout only as an explicit fallback. Sword/shield assignment remains dependent on the three unresolved melee candidates and actual equipped grip. Backstep, grapple grabbed and escape still lack confirmed assets; preserve committed motor cues and existing presentation fallbacks until a proper visual solution is verified. For thrown, distinguish impact/landing from survival recovery. Chest/loot clips need actual low interaction fit; two-hand carry has a stationary handling candidate but no approved gait. Run loop seam, death/corpse contact timing, and staff/weapon fit remain integration gates. Do not equate draft selection with shipping or owner artistic approval.

### Single targeted batch capture

The existing `hq-hero-curation` manual scope uses the checked-in project draft, not local smoke edits. Its `--motion-shortlist` captures every UNREVIEWED record with a selected action (25 currently), using stable clip IDs as file names, with existing sword/shield proxies for melee/parry/block, two-hand spear proxy for thrust, staff proxy for offensive casting and bare motion for the rest. The report lists requested and actually encoded sequences and checks their counts. It does not regenerate the 135 contact sheets or the five historical previews. The historical #499 artifact remains the evidence for the roll/death/spear experiments. The standard PR gate and 20-minute explicit capture timeout are unchanged. Manual run [47533309774](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47533309774) and required CI 47533158145 passed on `009f220aa4f7e7de4d6605b1ec5227345f9e0460`. The archive [15938084259](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47533309774/artifacts/15938084259) contains 25/25 requested MP4s, 1,771 decoded frames, no browser errors; all frame counts matched the report. Nine evenly spaced frames per video were inspected in both views, not real-time playback. #500 merged as `366229d9fca4c5b54c4f922333b70359f9f1a6f7`. Dispatch once for the retained shortlist:

```sh
gh workflow run full-browser-ci.yml --ref hq-heroes/489-bulk-curation -f suite=hq-hero-curation
```

## Final source disposition batch (draft catalog)

All 25 retained candidates have been assigned a reasoned decision from the #500 sequences. All 135 source IDs now have dispositions: **37 ACCEPTED, 93 REJECTED, 5 REPAIR REQUIRED, zero UNREVIEWED**. Accepted = curated body-motion draft, not final equipped artistic approval or production cutover. The 19 initial preset choices used the owner-approved fast path; 18 additional selected candidates were reviewed using actual decoded sequences (9 sampled frames each, both bodies/views). All 25 MP4s are preserved in the linked artifact; original GLBs remain immutable. No exact duplicate claims.

The standard dive female-004 shows a forward somersault and recovery, with much less sampled ground penetration than the failed AI rolls. Select it in place of further repair of female-063 and male-006, but verify crop and blend against actual dodge timing. female-017 is now a selected sword/shield body-motion candidate, not an unresolved label; final sword direction/impact remains open. female-039 and female-048 fail their intended low chest/open and corpse/search semantics. female-005 retains a real thrust but still requires grip repair. The two death and two AI-roll repair records remain preserved even though alternatives are selected.

### Current semantic selection and explicit remaining gaps

| Action | Selected draft IDs | Retained repair defects | Integration gate / proposed temporary fallback |
| --- | --- | --- | --- |
| `hero.idle` | female-000, female-030, female-041 | — | Contextual cue/loop and equipment validation in integration. |
| `hero.walk` | female-020 | — | Contextual cue/loop and equipment validation in integration. |
| `hero.run` | female-058 | — | Contextual cue/loop and equipment validation in integration. |
| `hero.turn` | — | — | Use committed heading with neutral/locomotion blend; no root-motion navigation. |
| `shop.inspect` | female-013 | — | Contextual cue/loop and equipment validation in integration. |
| `shop.pickup` | female-028 | — | Contextual cue/loop and equipment validation in integration. |
| `shop.carry.one_hand` | female-007 | — | Contextual cue/loop and equipment validation in integration. |
| `shop.carry.two_hand` | female-016 | — | Stationary hold only. Moving two-hand cargo needs verified upper-body hold over gait or a dedicated clip; no dropping/phantom cargo. |
| `shop.wait` | female-001 | — | Contextual cue/loop and equipment validation in integration. |
| `shop.request.attention` | female-026 | — | Contextual cue/loop and equipment validation in integration. |
| `shop.conversation` | female-018, male-037, male-048, male-056 | — | Contextual cue/loop and equipment validation in integration. |
| `shop.checkout.wait` | female-047 | — | Contextual cue/loop and equipment validation in integration. |
| `shop.checkout.paid` | female-046 | — | Contextual cue/loop and equipment validation in integration. |
| `dungeon.party.gesture` | female-024, female-054 | — | Contextual cue/loop and equipment validation in integration. |
| `dungeon.chest.open` | — | — | No accepted clip. If actual caller exists, use a short low reach from female-028 as temporary presentation only, not a fake lid/loot event; dedicated lid-opening clip preferred. |
| `dungeon.loot.search` | — | — | No accepted clip. Test held crouch/downward reach from female-028 against existing presentRemainsSearch progress, not an actual new search animation; dedicated low search preferred. |
| `combat.idle` | female-008, female-012 | — | Contextual cue/loop and equipment validation in integration. |
| `combat.attack.melee.unresolved` | — | — | Retired provisional family; actual sword/shield mapped to female-017. |
| `combat.attack.spear` | — | female-005 | female-005 retained for grip repair; no approved equipped thrust. Keep this explicit blocker until per-body socket/hand fit is demonstrated or replacement supplied. |
| `combat.attack.unarmed` | male-019 | — | Contextual cue/loop and equipment validation in integration. |
| `combat.defend.parry` | female-061 | — | Contextual cue/loop and equipment validation in integration. |
| `combat.defend.block` | female-064 | — | Contextual cue/loop and equipment validation in integration. |
| `combat.defend.roll` | female-004 | female-063, male-006 | female-004 dive somersault selected; phase crop, ground and actual dodge-duration match required. |
| `combat.cast.offensive` | female-051, female-056 | — | Contextual cue/loop and equipment validation in integration. |
| `combat.heal.spell` | female-062 | — | Contextual cue/loop and equipment validation in integration. |
| `combat.heal.item` | female-034 | — | Contextual cue/loop and equipment validation in integration. |
| `combat.hurt` | female-014, female-015, female-021, female-025, female-038 | — | Contextual cue/loop and equipment validation in integration. |
| `combat.death` | female-042 | female-036, male-025 | Contextual cue/loop and equipment validation in integration. |
| `combat.grapple.grabbed` | — | — | No authored victim hold. Existing Troll animated left-hand attachment is authoritative; test a held/posed guard while attached, with no autonomous world movement; dedicated victim clip preferred. |
| `combat.grapple.thrown` | male-027 | — | male-027 impact/landing only. Existing committed flight and holder release remain authoritative; living recovery needs verified blend/get-up. |
| `combat.attack.sword_shield` | female-017 | — | female-017 forward extension; final equipped socket/strike orientation and contact phase required. |
| `combat.move.backstep` | — | — | No authored backstep. Test reversed/cropped walk cycle facing the committed target; strip root displacement, never change retreat direction or speed. |
| `combat.grapple.escape` | — | — | No authored victim escape. Test short defensive recovery/parry only on committed escape cue; dedicated struggle/break-free clip preferred. |

The fallback entries are proposals grounded in existing heading, motor and physical presentation owners; they are not implemented or validated. The selected ID list is a compact **draft whitelist input**, not a runtime asset manifest or authorization to ship missing essential actions. Production whitelist generation and final gate remain open until the spear fit and explicit fallbacks/replacements are accepted and tested. No save, gameplay, source asset or CI changes in this decision batch.

### Targeted replacement requests (if not resolved by verified presentation fallback)

- **Chest open:** stand facing a knee-high chest, hinge at hips and bend knees, both hands reach low to the front edge, lift lid forward/up to chest height, pause, lower hands and recover. Feet planted; never raise arms overhead, never move the root horizontally. 2–3 s.
- **Corpse search:** crouch/kneel beside a body at floor level; both hands reach down and search with small controlled alternating hand movements, hold low search loop, separate rise/recovery if supported. No standing or chest-level gesture; no root motion.
- **Troll grabbed:** suspended victim, feet off ground, torso tensed, arms bent struggling near the grip, legs dangling/kicking subtly, stable root and neutral facing, no free translation. Loopable 2–3 s, no falling or escape.
- **Troll escape:** from suspended victim/struggle pose, pull arms inward and twist away sharply, then separate into guarded recovery. No self-propelled translation or impact; existing holder releases the actor. 1–1.5 s.
- **Backstep:** combat guard, two controlled backward steps facing forward with feet alternating and knees bent, no turn around or jump; in-place/root compensated, seamless stride cycle.
- **Spear if attachment calibration fails:** two-handed grip at fixed spacing, dominant hand behind, support hand forward; one straight thrust and controlled recovery without opening/regripping fingers or crossing wrists, stable forward guard, no root motion; approximately 1.5–2 s. Both hands follow a single rigid shaft axis throughout.

#489 remains open for essential action coverage/verified fallbacks and final production whitelist, not for unprocessed source clips. Next focus: resolve the genuinely missing actions and grip at the existing visual owner; avoid another full-library review.

## Compact draft library (next partial delivery)

`node tools/asset_generation/build_hq_hero_library.mjs --verify` creates both bodies in memory, using the existing audited candidate retargeter and the complete accepted two-body draft inventory. To export, pass an absolute external output directory instead of `--verify`; the generator refuses repository-local output or overwriting different files. The manifest is explicitly DRAFT_NOT_FOR_RUNTIME, records source and draft hashes, content-addressed asset filenames, per-action selected IDs (including empty gaps), body byte counts and checks. No unresolved, rejected or repair-required clip is included. This includes exclusion of female-005; the spear is not solved.

The compactor walks core glTF mesh/skin/image/animation references, repacks only referenced buffer views, remaps accessors, reloads the result and reverses the mapping to compare retained graph and exact referenced bytes against the full candidates. It rejects unsupported extensions, sparse accessors and unexpected catalog state. No animation sampling, texture conversion, retarget algorithm change or root-motion repair is introduced. Actual connector-side JavaScript execution on both repository GLBs verified 37 selected clips per body and identical repeated output; female 22,414,176 -> 11,765,716 bytes, male 19,227,252 -> 8,801,996 bytes (50.61% combined reduction versus the full candidate GLBs). This was the pure candidate/compactor implementation, not native Node CLI, browser, or final runtime approval.

Use the existing Full browser regression workflow's new focused `hq-hero-library` scope to exercise the selection contracts and actual generated compact GLBs in the shared Babylon fixture. The probe requires the exact selected ID set on four independent actors, plays every selected clip on both bodies, verifies bone matrices and peer isolation, and checks disposal. Seven targeted screenshots and the report/manifest are retained. The new scope is manual only; it is not an expansion of required PR CI. Actual Actions execution remains pending at this checkpoint.

No draft GLBs enter public/ or the repository. No production integration, source deletion, new simulation authority or final semantic approval. Next: verify this package, then resolve remaining action/weapon gaps (especially spear), design the shared factory and production asset pipeline under the existing #489/#490 gates.


## Retained spear thrust: bounded wrist-fit candidate

The existing two-hand proxy geometrically aligns the shaft through both animated grip centers but does not align the palms. The new review-only `Spear (bounded wrist repair)` option is enabled only for female-005. For each newly sampled authored pose, it iterates a shortest rotation toward the unoriented shaft axis in each wrist parent's local coordinates, recomputing grip centers after corrections. The total rotation budget is provisionally 60 degrees per wrist. Only linked wrist rotations change; positions, forearms, fingers, root and immutable source files remain unchanged. Authored wrist quaternions are restored before every clip change or sample and when disabling the repair. This is not two-bone IK or a closed-finger grasp, and does not guarantee fixed spacing along the shaft, a physically believable grip or continuous angular motion.

The manual curation probe samples 61 fractions on both actual bodies, recording original/repaired/restored rotations, palm-axis alignment, hand separation spread, finite-shaft coverage, wrist pivot drift, correction angles and adjacent-frame correction jumps. It checks bounds, restoration and deterministic reverse seek, not an arbitrary artistic pass threshold. The existing FFmpeg path adds original two-hand and repaired front/side comparison videos even though the retained record is REPAIR REQUIRED. Evidence: `spear-wrist-fit.json`, `grip-spear-wrist-fit.png`, `motion-spear-original.mp4`, `motion-spear-wrist-fit.mp4`. Required CI and manual curation gate pending. The 37-clip compact catalog and runtime spear fallback remain unchanged; no production cutover or curation approval is claimed.


### Measured wrist-fit result and continuous candidate

PR #516 merged as fc8d1a3097f7d2bac5886da11b218b0933e30150. Required CI 47562496584 and manual curation run 47563361543 passed. Artifact 15951058700 contains both 48-frame comparison videos and 61 samples per body. Mean absolute palm-axis alignment female 0.580 → 0.982, male 0.458 → 0.968; no support grip outside the proxy shaft. However maximum adjacent correction jumps were 119.412° and 119.428° respectively, with both wrists reversing near fractions 18/60 and 25/60. Support-hand separation still varied by 0.390 and 0.394 source units respectively after correction. Sampled video frames were inspected; this is not final motion acceptance. Instantaneous wrist fit is rejected for runtime use.

The follow-up review-only continuous profile caches 61 actual corrective rotations per wrist, converts them to shortest rotation vectors, applies a centered triangular filter and bidirectional slew limit, then linearly interpolates rotation vectors before converting back to quaternions. The provisional 60° absolute budget and 10° per 1/60 normalized phase cap are geometric engineering constraints, not anatomical guarantees. A pure test checks the correction ball, 120 half-step intervals and deterministic sampling, including abrupt reversals and antipodal representations. The browser independently samples 121 phases per body, checks wrist pivot drift, the 5° half-step rate cap and reverse seek, reports residual grip/spacing quality and absolute wrist-pose jumps, and captures a third motion video. No source clip or compact whitelist changes; runtime spear fallback remains. Even with continuous correction, the wide variation in grip separation and open finger posture may require a new authored thrust or arm/finger IK. The new candidate's CI and manual curation gate are pending.
