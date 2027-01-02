# Asset ownership — runtime, sources and generated outputs

> Current asset ownership contract. Historical B1/B2 moves are preserved in Git history. This is an asset path/provenance contract, not an audio/visual quality sign-off. See [Great Cleanup audit](https://github.com/testlearnernord/Dungeon-Shop-Master/blob/2ffe54525d01077a4f4153774823dcd44700dc60/docs/CLEANUP_AUDIT.md) and [Monster Asset Pipeline](MONSTER_ASSET_PIPELINE.md).

## Runtime soundtrack: exact stable paths

| Music scene | Canonical runtime file |
| --- | --- |
| Title / The Things That Remain | `public/audio/the-things-that-remain.mp3` |
| Shop / A Place to Return – Reimagined | `public/audio/a-place-to-return-reimagined.mp3` |
| Dungeon / A Place Beneath – Deep Below | `public/audio/a-place-beneath-deep-below.mp3` |
| Combat and boss / A Place to Die – Reimagined V10 | `public/audio/a-place-to-die-reimagined-v10.mp3` |
| Shop previous / Behind the Fifth Door – Quiet Hours | `public/audio/behind-the-fifth-door-quiet-hours.mp3` |
| Dungeon previous / Beneath the Threshold V2 | `public/audio/beneath-the-threshold-v2.mp3` |
| Combat and boss previous / Blood on Credit | `public/audio/blood-on-credit.mp3` |
| Shop alternate / The Lean Season | `public/audio/the-lean-season.mp3` |
| Dungeon alternate / Beneath the Surface | `public/audio/beneath-the-surface.mp3` |
| Ordinary fight alternate / No Safe Passage | `public/audio/no-safe-passage.mp3` |
| Boss alternate / Desperate Measures | `public/audio/desperate-measures.mp3` |

`src/soundtrack.ts` uses `import.meta.env.BASE_URL + "audio/" + filename`; Vite's GitHub Pages base is `/Dungeon-Shop-Master/`. All eleven canonical scene MP3s must remain at their current URLs and must not be re-encoded, renamed or replaced by cleanup without explicit owner approval. The four Alpha 005 uploads were relocated by exact Git blob identity from owner commit `cc3c798`, including the explicitly uploaded `The Things That Remain (1).mp3` version. The other root `The Things That Remain.mp3` is a distinct source and remains unchanged. The owner explicitly approved replacing the three December 2 tracks on December 3. Their old runtime paths and root copies were removed; the three approved new root uploads were moved to distinct cache-safe public URLs by exact blob identity. The title track and independent older scores are unchanged. V10 LIVE entry uses 20 s; older scores retain the 5.2 s / 13.5 s cues and local cinematic timing is unchanged. Dungeon-to-fight fades use 450 ms, fight-to-dungeon 1.4 s, with the exploration bed advancing silently during observed combat. Acoustic acceptance is open; no beat-perfect synchronization is claimed.

### Prologue narration

`public/audio/voice/galvik-prologue.mp3` is an original English performance generated for Galvik with OpenAI Sound, mastered from a continuous 104.5-second take as mono speech. Keep this file unchanged as the voice reference. The active `galvik-prologue-alric.mp3` carries all 27 [prologue captions](ESCAPE_DIALOGUE.md) on a 106.6-second, 48 kHz mono timeline. It retains the original “Well, love.” and “Mind the bloody spikes!” at the same offsets. The source intervals 0.66–2.56 and 58.87–61.32 seconds start at 33.82 and 59.84 seconds, respectively. All other dialogue is new English speech produced for this game with OpenAI Sound. Mix the V2 Galvik performance for the counter and urgent calls, and use the warmer V3 treatment of the same voice for the portrait, aftermath and grave. Tettel and Alric have separate parts. The track contains speech only. Voice follows Effects on entry and has a screening-only toggle. The shop soundtrack continues into play.

The film renders the shop and the live table using existing Tettel, hero, ghoul, plate, masonry and spell assets. The two actors belong to the film only. No new rig, screenshot or alternate dungeon artwork is required.

### Threshold recordings

The original instrumentals `public/audio/the-long-way-home.mp3` (59 s, looping) and `public/audio/a-hero-at-last.mp3` (15.65 s, one shot with an edited wind-down) were generated for this game. The field ambience is `public/audio/sfx/barley.mp3`. The five original mono mixes under `public/audio/voice/` are retained as source assets and excluded from the walk home. They are `lane`, `bread`, `slow`, `hand` and `tomorrow`. The two scores, ambience and speech were generated for this game with OpenAI Sound. The four earlier solo assets `boot`, `penny`, `ghoul` and `glass` remain verified but unused. The winter supper uses a procedural spoon tap. The seal strike, auction bell and applause use the existing effects mixer. The companion uses the shared HQ female rig with portrait 49, a brown gown, a plait and pendant. The return uses the existing bedroom painting.

The 18 `threshold-*.mp3` files are original OpenAI Sound performances cut into 124 mono segments for the [threshold script](ESCAPE_DIALOGUE.md). Each file has 48 kHz speech encoded at 80 kbit/s with silent gaps between takes. Keep the corresponding millisecond offsets and alternate customer takes in `escapeVoiceCues.ts` in sync with edits. Only the market, grave reunion and auction use matching takes. The Pages verifier requires the active reels and checks the published bytes. No speech file contains a score.

### Exact duplicate removal (B1 merged as #237)

Before historical PR #237, `No Safe Passage.mp3` in the root **and** `public/audio/no-safe-passage.mp3` had the same Git blob SHA `a911c4a43359e98229d281d6a985bf75701e07f3`, each **7,152,000 bytes**. The root path is not the music load target. B1 removed the **root duplicate only**. The exact music bytes remain in `public/audio/no-safe-passage.mp3` and in Git history. This saves 7,152,000 bytes from the *current tracked tree*, **not** automatically the repository's historical Git storage.

The three new Reimagined exports have one current tracked runtime copy each. The unrelated remaining root-level MP3 songs are **not** being removed or renamed. Superseded bytes remain in normal Git history; there is no history rewrite.

## Creature SFX

- `public/audio/sfx/ghoul/`: **21 WAV files** used by LIVE, replay and V Combat Lab through recorded group cues.
- `public/audio/sfx/cave-troll/`: **11 MP3 files** supporting the original Troll cinematic and attacks.
- `src/gameSfxSamples.ts` and `src/sfxCatalog.ts` declare the approved sample paths and cues. `src/game/groupCombatSfx.ts` derives opt-in Ghoul cues from actual motor events. `src/gameSfx.ts` owns gain, mute, preload, panning and throttling, **never** gameplay decisions.
- Existing `tests/unit/gameSfxSamples.test.ts` checks all **32** creature sample files. The 32 binaries stay unchanged.

## Tripo and generated models

| Asset path / class | Role | Safeguard |
| --- | --- | --- |
| `assets/tripo/source/tripo_convert_2f6b9c66-0c5e-4c3b-8410-2277a099e788.glb` | Original Ghoul export | Required build source |
| `assets/tripo/source/tripo_convert_6edd4581-b0ef-49c3-9b0d-ebbee934e866.glb` | Ghoul combat idle source | Required build source |
| `assets/tripo/source/tripo_convert_ad846d87-3b98-4c37-a128-20fc302b37c7.glb` | Archived Troll Grab/Throw source, original Git blob `d1f42cc107cc733d94874c7315871373e0071f75` | Required build source; DO NOT delete |
| `public/assets/models/ashen-tunnel-mauler-tripo.glb` | Curated Troll input | Required build source and model comparison |
| `public/assets/models/ashen-tunnel-mauler-tripo-combat.glb` | Merged combat runtime model | Build-generated; ignored |
| `public/assets/models/dungeon-ghoul-tripo.glb` | Consolidated Ghoul runtime model | Build-generated; ignored |
| `assets/tripo/source/tripo_convert_eacb9990-b07c-4509-af44-a55dada97868.glb` | Tettel source: 66 joints, 11 clips | Retain unchanged as exact canonical source |
| `public/assets/models/tettel-tripo.glb` | Authored Tettel runtime visual | Predev/prebuild generated exact-byte copy, ignored by Git |
| `assets/tripo/source/female body 3d model (2).glb` and `assets/tripo/source/muscular male 3d model (1).glb` | HQ hero source archives (65/70 clips); #488 offline audit/candidate generation | Immutable; never copied to Pages or deleted; see [HQ rig audit](HQ_HERO_RIG_AUDIT.md) |
| `assets/tripo/hq-heroes.audit.json`, `hq-heroes.candidates.json`, `hq-heroes.semantics.json` | Measured source inventory, structural candidate availability and provisional action mapping | Not a curated runtime whitelist; generated candidate GLBs remain outside the repository |
| `assets/tripo/hq-heroes.curation-draft.json`, `tools/asset_generation/build_hq_hero_library.mjs` | Complete draft selection and compact two-body generator | Immutable sources and external staging; manifest retains draft provenance. Owner-directed provisional normal Vite/Pages activation emits only compact content-addressed selected bodies and generated wearable models, validates the final dist inventory, and does not place generated HQ files in public/. Final artistic approval remains open. |
| Other original GLBs in `assets/tripo/source/` | Provenance archives | Preserve until substantive rig/clip audit |
| Other `public/assets/models/*.glb` | Committed game assets | Preserve; not all are generator outputs |

Both generated combat models are produced by `npm run dev` / `npm run build` pre-scripts on clean checkouts. Removing source exports or relocating them without updating generators would break the build, whether or not a developer has an old generated model locally.

## Rules for subsequent cleanups

- Classify source, runtime, generated and preview files separately. Hash-identical assets are not automatically safe to remove without checking code and source provenance.
- Preserve all approved audio and animated model bytes, all clip names and 65-bone rig constraints.
- Update build inputs, runtime URLs, manifests and browser tests **together** for any future move.
- Test with a fresh production build, unit tests, Pages-compatible audio and actual browser playback. Merged D1 #242 `npm run verify:pages` checks the actual `dist/` folder in both PR CI and Pages deploy, including exact copied bytes of all `public/audio/` and `public/assets/models/` assets. The full visual/audible sign-off is not proven by byte hashes.
- Never migrate to Git LFS or rewrite history without separate owner approval.

## Personality trait sprites

Owner-provided art from main f303af5: nine 256px PNGs were moved byte-for-byte from root `assets/` to `public/assets/traits/`. No regenerated alternatives or duplicated runtime/source copies. The canonical paths are returned by `traitAssetPath`; the public Vite base path is supplied by presentation consumers. Verify all nine PNGs and their deployed copies before release.

## HQ anatomical head pilot (developer Lab only)

`public/assets/hq-head-pilot/portrait-26.json` and `portrait-29.json` are small derived mesh datasets from MakeHuman core graphics assets, CC0-1.0. Upstream: https://github.com/makehumancommunity/makehuman ; license: https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.ASSETS.md ; original base mesh `makehuman/data/3dobjs/base.obj` Git blob `d26635e9326e3cca30778fd7b9c00062b03cce09`. Each JSON embeds the exact seven target paths and Git blob identifiers; included `LICENSE.CC0.md` is the upstream asset license. No AGPL application code is copied. The source graphics files were decoded from text through GitHub, clipped to the original neck plane, triangulated and compacted; head shape and facial delta data are retained separately. The JSONs ship through normal Vite public asset copy and are loaded only by the explicit Lab pilot. No raw MakeHuman whole-body meshes, source GLBs or extra animation libraries ship. See the [appearance contract](HQ_HERO_APPEARANCE.md) for limitations.

The additional `oral-26.json` and `oral-29.json` datasets use `helper-upper-teeth`, `helper-lower-teeth` and `helper-tongue` groups of the same CC0 base OBJ and pinned identity blend. They contain only the compact indexed surfaces, with embedded provenance. The existing offline `tools/asset_generation/build_hq_anatomical_pilots.mjs` now verifies both head and oral JSONs byte-for-byte; no external runtime downloads or new third-party licensing conditions.

The anatomical groom pilot uses original project-authored geometric curves and deterministic scalp/face fitting in `src/game/hqHeroAnatomicalGroom.ts`; no third-party hair textures, meshes, or program code are imported. Its two style/color selections follow the existing portrait metadata. The underlying head geometry retains the MakeHuman CC0 provenance above.

The anatomical facial detail candidate extends the original project-authored groom with tapered lashes and short beard strokes generated from the existing CC0 source topology and pilot-specific masks; no additional third-party assets or textures are imported.

Human-only base-game scope retains `public/assets/hero-portraits.webp` and `public/assets/hero-portraits-expansion.webp` unchanged; archived fantasy portrait slots remain in the original atlases with their original IDs. `heroPortraitCatalog.ts` controls eligibility; archived art is not a promise of future DLC or a destructive asset cleanup.
