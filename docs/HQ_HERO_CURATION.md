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

Both bodies show the same canonical source ID at a shared normalized playback time. Search by original name, source ID or tentative semantic action. Use play/pause, loop, speed, scrub, reset, front/side/back comparison, drag orbit and zoom. Ground, skeleton and animated hip axes are optional overlays. No weapon socket preview or final whitelist yet.

Draft decisions are per-source, include separate female and male judgments, overall disposition, chosen semantic action, replacement and reason. Overall acceptance requires both bodies marked accepted and a known semantic ID; duplicate requires another source ID; non-unreviewed dispositions require a reason. The local browser stores draft decisions for the audited source version. Export all 135 records to JSON for review and handoff; import requires matching source version and a complete unique ID inventory. Exported drafts are not production approval. The smoke-test record is synthetic test data, never a real decision.

## Validation and open work

The manual `hq-hero` scope of Full browser regression additionally runs `probe_hq_hero_curation.mjs`, which is intended to exercise initialization, search, scrub/play, camera, overlays, rejected invalid acceptance, draft saving/export and persistence. It is not part of the required CI and has not yet been executed at this checkpoint. Review JSON and diagnostic PNGs are uploaded by the manual scope. Run locally after installing Chromium or dispatch against `hq-heroes/489-animation-curation`.

All 135 actual curation decisions are still UNREVIEWED. Review native and transferred variants in actual motion; inspect loop seams, feet, wrists and shoulders, root motion, grip and transitions. Known male-025 ground penetration and the four provisional semantic gaps remain open. Add weapon socket preview, explicit coverage/whitelist validation, repair/replacement evidence and final owner review before closing #489. Preserve original assets and do not begin production hero integration.

### First review UI run

Manual run [47462270397](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47462270397) on `0f7255a0`: all three offline contracts and all 14 representative Babylon playback pairs passed again. The new review UI loaded both rigs and all 135 clips without browser exceptions, then failed the exact-ID search assertion. The actual failure screenshot shows `male-025` also matching `female-025` by substring, and the two body labels reversed relative to the rendered bodies. Commit `cee5ee23` fixes both; `cac38a1f` checks both exact IDs and tightens the scrub assertion. No new UI validation pass or artistic review is claimed. Dispatch a fresh manual HQ run on the latest branch head.
