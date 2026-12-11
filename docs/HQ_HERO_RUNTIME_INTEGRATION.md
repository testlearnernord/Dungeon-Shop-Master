# HQ anatomical runtime integration — staging contract

## Status (2026-12-11)

Owner reviewed and provisionally accepted all 34 human appearances. This is visual approval of Lab candidates, not final in-game approval. CI optimization #551 merged after both exact-head gates passed. Full roster regression for #550 is still outstanding.

## Implementation

- Existing shared HqHeroPresentationScene owns the source asset cache, per-actor anatomical lifecycle, animation sampling and disposal. Build garments from the original mesh first. No additional avatar or simulation. Failed anatomy explicitly falls back to the existing HQ model.
- Same ordinary game URL with `?hq-anatomy=1` enables staging on scene bootstrap; the default remains unchanged. No alternate deployment, test clock, save namespace, equipment slot or save migration.
- Shop: actual camera, shelf and counter targets from the existing observation path. Explicit active customer bark during conversation can speak; a conversation without speaker evidence remains a listener. No invented partner or dialogue.
- Dungeon selected detail: existing walk/idle pose and gait time. Low-cost abstract map is unchanged.
- Combat and replay: bounded committed cue prefix, actual referenced actor coordinates from the latest observed frame, no future cues. Absolute emotion sampling is seek-safe; live transition smoothing and target height calibration remain review work.
- Diagnostic anatomy status is exposed in shop/combat adapters. Existing equipment remains frozen; fitted portrait accessories are not gameplay equipment.

## Gates / next work

1. Exact-head normal CI and targeted browser gate, plus actual same-site opt-in shop smoke.
2. Run six-shard full roster functional regression from #551; investigate all real failures.
3. Exercise multiple simultaneous heroes, scene disposal, fallback, shop dialogue, selected dungeon detail, combat and replay seek on real hardware. Profile generation time, render cost and memory. No performance certification yet.
4. Bind real dialogue speaker ownership and committed shop/dungeon world-event facts; improve explicit target points and temporal blending where it does not compromise seek determinism.
5. Owner in-game review, then default activation and removal of the temporary switch in a separate accepted milestone. Do not retire legacy fallback until proven safe. Preserve the indefinite cosmetic equipment freeze.

Lesson: shared topology does not imply shared mutable actor meshes. Preserve canonical identity, build source-dependent garments before head replacement, and keep presentation-only facts out of the game motor.


## Owner runtime performance feedback (2026-12-11)

#552 same-site staging passed targeted CI and was owner-tested: functionality broadly works, but loading a hero stalls the Shop on arrival, selected LIVE Dungeon detail (TAB), and combat. Treat load latency/main-thread stalls as the P0 before further face acting or default activation. No measured owner FPS or duration yet.

Performance candidate: separate the identical CPU anatomy/groom/neck/37-target preparation from Babylon actor installation; use a single Web Worker for runtime, with transferable GPU-ready buffers and a page-lifetime LRU of at most eight completed entries / approximately 128 MiB of payload. Coalesce pending requests. Use content-addressed rig URL plus portrait and head joint as cache key. Keep synchronous Lab review on the same preparation path. Batch morph registration with frozen updates, cap runtime shader influencer count at five (the actual non-custom maximum, not the available target count), yield between GPU modules and serialize uploads. Actor-local morph weights, gaze, skinning, geometry and disposal remain independent; do not share mutable scene resources across scenes. Retain the accepted skinned-mesh culling policy pending a dedicated bounds audit. Expose worker, queue, upload, max-step and cache timings in existing diagnostics; measure browser long tasks. No performance guarantee from headless CI; repeated same-portrait loads, cold loads, memory and real-device FPS require review. Worker failure falls back to original HQ appearance. Full roster regression still required before default cutover.
