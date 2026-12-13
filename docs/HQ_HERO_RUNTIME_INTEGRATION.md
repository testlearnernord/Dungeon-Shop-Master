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


## Offline anatomy asset pipeline (2026-12-12)

#553 passed both exact-head gates and merged as 2ca5f27. Its CI software-rendering sample reported 30.64 s total actor readiness (15.43 s body/gear, 3.02 s head assets, 8.28 s preparation wait including 7.30 s CPU worker, 3.90 s staged upload; maximum measured upload slice 84.1 ms). Whole startup/observation long tasks peaked at 1.617 s; attribution is not established. These are headless CI numbers, not user hardware or FPS.

Owner approved offline pre-baking of all 34 fixed human identities. Normal production Vite build generates a separate content-addressed, gzip-compressed HQA1 library from the exact compact Babylon bind geometry and the same approved CPU preparation code; each identity round-trips losslessly, retains 37 targets, and records the actual bind-space signature, digest and byte counts. Build-only headless Babylon uses no GPU or material decoding. Cache by source/rig/lockfile hash; generate in bounded parallel workers. Targeted HQ CI and Pages deployment require the complete library; unrelated core CI and Lab-only shards avoid duplicate baking. Development keeps the worker fallback. The runtime worker validates the manifest, exact rig signature, digest, decoded bounds and buffers, then transfers GPU-ready arrays; worker generation occurs only on fallback. Same page-lifetime LRU and staged actor-local uploads. No eager download of all 34. Expose baked/worker source, decode time and fallback reason in diagnostics. No visual simplification, gameplay, equipment, save or default switch change.

Next: verify actual cold/warm baked loads and release byte size, then optimize the still-expensive shared GLB/gear instantiation and first shaders, consider background preloading and actor reuse. A short loading transition at game/arena entry is permissible design work; no blocking screens for shop arrivals or TAB. No loading screen added in this candidate. Full roster visual and technical gates, owner real-device performance and default activation remain open.


First offline bake CI (PR #554): all 34 entries generated and lossless round-trip verified, 374,430,420 compressed bytes (~357.1 MiB), 557,917,304 decoded bytes. Core CI passed; required real-browser bake gate rejected a downloaded payload digest, so the existing worker fallback ran and the gate correctly failed. HTTP transparent gzip decoding is a hypothesis, not a confirmed root cause. Publish opaque .hqa.bin filenames, record independent compressed/raw SHA-256, accept either transport representation only after exact digest/size validation, and log response metadata on mismatch. The 34-entry and runtime baked-only gates remain unchanged. The 7–19 MB per-identity samples also motivate further lossless package-size reduction before default cutover; no art cuts.


## Shared body load / TAB reuse candidate (2026-12-12)

#554 passed exact-head CI and targeted baked runtime gate, merged as 11ae036. CI sample: baked source, 0 ms anatomical generation, 256.9 ms decode, 1.438 s preparation wait, 3.192 s staged uploads (28 ms max slice), 19.269 s body/gear stage, 25.171 s total. Compared with #553, anatomy wait fell 82.6%; separate software-rendered samples are not a controlled hardware benchmark. The remaining body/gear phase includes template IO/parse, cloning, garment construction and equipment; do not infer which dominates until measured.

Next candidate: overlap body and weapon template loading, cache immutable embedded content-addressed GLB bytes across scenes (10 entries, 32 MiB estimated completed payload), prefetch on the ordinary title menu only when anatomy staging is enabled, and serialize/yield between actor clone, equipment and garment stages. Preserve per-scene Babylon resources, skinning, all 37 body clips and equipment art. Record separate body/weapon template wait, clone, gear, garment and queue timing. For opted-in selected LIVE detail, retain at most one hidden, ready prior actor while switching to another selection; cancel pending actors, restore legacy visibility, disable picking, evict on replacement and dispose on deselection/scene close. No extra active model or gameplay state. Tests cover GLB headers, single-entry lifecycle, stage cancellation/order and real shop timing. Cross-surface reuse, real hardware, shader prewarming, initial loading transition and further asset-size reduction remain open. No default anatomy activation, save change or equipment redesign.


## Multi-actor LIVE Dungeon staging (2026-12-12)

Owner reports good Shop performance on the deployed optimization path; no numerical hardware benchmark and no global performance sign-off. #555 passed exact-head gates and merged as 8616e6b. Owner requested removal of single-selected-hero limitation. Candidate makes LIVE floor and LIVE party detail independent of camera focus with up to 8 scene-owned HQ actors, including hidden residents, and at most 2 pending constructions. Eligible visible heroes receive HQ; focus only prioritizes admission under pressure, then retain existing visible actors. Hidden ready residents may be reused within the same budget; fog and legacy visibility are authoritative. Combat, looting, portal and historical surfaces retain their existing specialized presentation; clear on empty selection set, floor/scene transition or exclusive arena. Unopted runtime retains selected-only behavior. Tests cover admission and mocked three-actor lifecycle/visibility, cancellation by teardown, TAB retention. Shop unchanged; actual multi-actor GPU memory/FPS and real LIVE verification still open. No gameplay, save, equipment art, or default cutover.


## Owner headwear feedback (2026-12-12)

Owner reports good performance and LIVE multi-actor operation after #556; headwear art remains poor, especially hoods. Dedicated ten-identity portrait cloth pass (see HQ_HERO_HEADWEAR_AUDIT.md); no equipment thaw, no new default cutover, no claim of measured hardware performance or art acceptance. Offline bake regenerates the revised assets automatically; keep full roster and visual evidence gates.


2026-12-13: #557 technical/40-image capture passed and merged; owner reports frequent hair-through-headwear clipping. Headwear hair pass trims all ten source grooms and rejects fitted hair triangles contacting the existing fabric; offline only, baked payload validation and focused browser diagnostics. Art approval remains open; see HQ_HERO_HEADWEAR_AUDIT.md.


Owner confirms #558 hair clipping resolved; remaining complaint is hood-versus-cap silhouette. Hood-only open-neck v2 candidate revises six hoods, preserves wraps/hat, head binding and hair contact gate. No shoulder garment or equipment change. See HQ_HERO_HEADWEAR_AUDIT.md.


2026-12-13 Living Heroes V1 candidate: committed timestamped shop sale/credit/walkout facts now project into runtime faces through a bounded last-256 event index cached by immutable store references. Source clock is explicit 50ms world ticks; unknown, future, remote dungeon and old-visit facts ignored. Existing saved personality traits modulate only facial expressiveness and actual speech amplitude; no AI/RNG/save changes. Actual visible customer bark owns articulation even when holding/walking; credit HUD explicitly presents its opening line once. A separate bounded cosmetic clock continues face-only articulation/attention during the paused modal, then listens. Shop movement looks toward actual route waypoint, existing shelf/player/till attention retained. Live emotions blend through neutral; discontinuities, hidden resets and combat/replay stay absolute. Visible admitted LIVE dungeon actors get bounded 12Hz face-only idle/heading samples, not gait-reset clocks, no additional admission/fog/pose work. Identity-derived phase offsets reduce synchronized idle faces. Existing body animation/gear, 37 morphs, baked assets and equipment freeze unchanged. Diagnostic sample reports requested acting (not measured rendered morphology), automated real Pages gate asserts live samples. Head/torso IK, multi-turn free dialogue, real audio lip sync, dungeon event/party loss/victory facts, full combat personality propagation and cross-surface manual review remain separate work; no default activation. #559 silhouette visual acceptance remains open.


2026-12-13 Living Heroes V2 candidate: bounded additive actual linked Head joint steering against sampled animation and fitted skin matrices; restore previous correction before sampling, reject behind/invalid targets, solve remaining gaze after correction, no body-root or weapon/contact clip edits. Live floor uses observer-specific tile LOS for actual local pursuers/idle nearby contacts; party detail uses co-located visible members. Current saved traits propagate to LIVE dungeon/combat (recorded only when captured), personal treasure/trap and explicit threat states, local same-encounter death witnesses, actual terminal victory/retreat and post-settlement tapes provide read-only emotion facts. Death witness proximity is not full arena LOS; no remote life signal. Explicit recorded outcome only at terminal prefix. Recent index bounded to 256 events / 100 ticks, no persistence or simulation changes. Real Lab head steering diagnostics plus existing seam and gaze gates. Full visual/posed headwear acceptance, neck/torso IK, real dialogue and complete combat/roster gates remain open. No default activation or equipment thaw.


2026-12-13 Animation Completion candidate: 37 curated source clips remain unchanged. Stage female-005 as an explicit REPAIR_CANDIDATE (38 source groups), six lazily constructed actor-local retimed/masked motion recipes (turn, guarded backstep, held, escape, remains search, low chest approximation). 32/33 semantic entries selectable; unknown melee intentionally missing. Real combat cues select spear (T1/T2), reverse travel, turn and actual escape/held; actual saved remains progress drives HQ crouch without double lowering, existing search bar retained. Confirmed pickup can use reviewed low reach with existing borrowed cargo. Spear shaft follows both palms with conservative <=60deg linked wrist correction, reject degraded alignment, no mesh edits. Lab equipment selector and actual linked-joint diagnostics; 2 reference rigs x 8 motions x 3 phases checked for finite joints, changing pose, neck seam and spear diagnostics. Chest is a review-only approximation, no live lid/timed authority; exact shelf height, finger IK, turn foot locking, pose comfort, grip continuity and all-surface art/performance remain open. No default activation, raw curation changes, AI/save/equipment art changes. Existing historical unsupported staff melee remains explicit fallback.


**HQ RC checkpoint (2026-12-13):** #562 exact-head gates passed and merged (`2fc5bb6`). [Release-candidate audit](HQ_HERO_RELEASE_CANDIDATE.md) records actual surface coverage and open gates. Full roster matrix and real LIVE floor/arena saved-fixture test are explicitly scoped to RC; no default activation. Historical exploration, table miniatures, real-device and owner art acceptance remain open. No equipment thaw.
