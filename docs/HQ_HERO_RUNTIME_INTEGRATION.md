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
