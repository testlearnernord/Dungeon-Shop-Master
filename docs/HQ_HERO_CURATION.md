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

The manual `hq-hero` scope of Full browser regression additionally runs `probe_hq_hero_curation.mjs`, which is intended to exercise initialization, search, scrub/play, camera, overlays, rejected invalid acceptance, draft saving/export and persistence. It is not part of the required CI and has not yet been executed at this checkpoint. Review JSON and diagnostic PNGs are uploaded by the manual scope. Run locally after installing Chromium or dispatch against `hq-heroes/489-animation-curation`.

The checked-in project draft now contains one evidenced technical `REPAIR REQUIRED` disposition (`male-025`, both bodies) and 134 UNREVIEWED sources. No accepted or rejected clip. Fresh review sessions initialize from the project draft; existing browser drafts take precedence, and the explicit Load project draft action requires confirmation before replacing local work. Draft export includes the current 33-action coverage matrix, distinguishing draft acceptance, pending review and missing tentative candidates. This is not a production whitelist. Review native and transferred variants in actual motion; inspect loop seams, feet, wrists and shoulders, root motion, grip and transitions. The male-025 defect is recorded but not repaired; compare alternatives before choosing a repair. Four provisional semantic gaps remain open. No production integration before final visual and semantic acceptance.

### First review UI run

Manual run [47462270397](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47462270397) on `0f7255a0`: all three offline contracts and all 14 representative Babylon playback pairs passed again. The new review UI loaded both rigs and all 135 clips without browser exceptions, then failed the exact-ID search assertion. The actual failure screenshot shows `male-025` also matching `female-025` by substring, and the two body labels reversed relative to the rendered bodies. Commit `cee5ee23` fixes both; `cac38a1f` checks both exact IDs and tightens the scrub assertion. No new UI validation pass or artistic review is claimed. Dispatch a fresh manual HQ run on the latest branch head.

## Workbench delivery and full-library evidence package

PR #497 merged as `949cd3838a3b48e26b40d8317c965bab09d37a03`. Required CI 47463803449 and [manual HQ run 47465921146](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47465921146) passed on `b2223e66`. Both review screenshots and the JSON report were inspected; this verified the workbench, not artistic approval. The previous search and range-fill errors are resolved.

The next partial package adds the `hq-hero-motion` manual scope to the existing workflow. It runs the original offline and representative Babylon checks, the new full-library CPU motion probe, and the expanded review smoke with `--capture-all`. The latter captures one labelled front/side sheet per source ID at 0%, 50%, 100%, each tile showing both target bodies, plus weapon proxy screenshots. These are deterministic static comparison samples, not video or a final motion verdict. New grip tests require both bodies' proxies to follow animated landmarks across scrubbing, with finite transforms and no stale equipment. No generated model or review image is written to public/.

The numerical probe samples 13 normalized times for each of the 270 body/clip pairs (3,510 poses, expected 66,740,895 vertex/pose samples given the audited vertex counts). It records full mesh bounds, eight skeletal landmarks, maximum adjacent-sample local joint rotation, endpoint rotation and landmark differences, and near-floor toe landmark travel. Thresholds are triage hints, not calibrated anatomical criteria. Large intended movements and non-looping clips must not be rejected automatically; toe travel alone is not foot sliding. The probe never marks clips accepted/rejected. Detailed and compact reports are saved in temporary storage and uploaded with the contact sheets. Explicit `hq-hero` remains the shorter focused smoke; ordinary PR CI is unchanged.

Run the full package against the latest branch:

```sh
gh workflow run full-browser-ci.yml --ref hq-heroes/489-motion-review -f suite=hq-hero-motion
```

Or locally, with dependencies and Chromium installed:

```sh
node tools/asset_generation/probe_hq_hero_motion.mjs
node tools/asset_generation/probe_hq_hero_curation.mjs --capture-all
```

**Current limitation:** the new numerical probe, grip proxies, coverage export and batch capture have not yet executed in a real checkout. Do not report the expected coverage as a result. Download the new evidence, prioritize concrete defects, evaluate actual motion using the workbench, and compare alternatives before recording further dispositions. Full visual motion review, final wearable socket calibration and whitelist remain open.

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

The manual `hq-hero-curation` scope runs offline/Babylon regressions, expanded curation smoke and five front/side MP4 sequences sampled at approximately 24 fps: female-042 death; female-063 original and corrected; female-005 right-hand and two-hand previews. This is deterministic rendering of the actual interpolated poses, not a second game simulation. It uploads the videos, screenshots and numerical repair/fit report. The regular PR gate is unchanged. The new implementation has not yet been executed; no repair success or full-motion review is claimed.

```sh
gh workflow run full-browser-ci.yml --ref hq-heroes/489-first-curation -f suite=hq-hero-curation
```

Next: inspect actual motion sequences and residuals, choose or revise the shortlist, then systematically continue through the remaining semantic families. #489 remains open; no production cutover.
