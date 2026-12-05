# Shared HQ hero visual contract — #490 (partial)

The normal-use visual owner remains `src/game/heroVisual.ts`. The following modules are an opt-in HQ foundation, not a second gameplay engine or a shipped replacement.

| Module | Contract |
| --- | --- |
| `heroIdentity.ts` | `hqHeroBodyForIdentity(id,name)` uses authored portrait categories. Unspecified names use an immutable ID fallback; unresolved historical names return null and retain legacy presentation. |
| `hqHeroSceneAssets.ts` | Scene-lifetime cache, independently cloned skeletons and animation groups, explicit async rejection and disposal. |
| `hqHeroActions.ts` | Validates the complete manifest inventory and semantic vocabulary; missing actions are explicit. |
| `hqHeroAnimationController.ts` | Caller-clocked normalized pose sampling and weighted transition lifecycle; no animation-driven gameplay. |
| `hqHeroSockets.ts` | Class-valid committed gear part/tier projection, source-rest calibration and animated world-space hand/torso landmarks. |

The #503 scene asset owner and #504 semantic controller passed required CI and compact browser runs 47538490898 and 47539043032 respectively. PR #505 passed required CI and manual compact browser run 47540279955. The physical calibration package adds a shared across-palm axis from wrist, index, middle, pinky and thumb landmarks; the two-handed spear frame follows the line between both grip centers. Neither changes finger pose. The review-only geometry now uses this same math and can be scaled with the preview body. Sword/right, shield/left, spear/right and staff/right are the provisional attachment policy; vest uses a torso landmark, not a fitted garment. Unknown or off-class equipment never projects a weapon. Both tiers derive from the existing gear catalog. No asset ownership or stats change.

A provisional common scale derives from the measured female rest height (0.9790715575 source units) and a nominal 1.80-world-unit target. Male rest height uses the same scale, preserving the source ratio. This is not a claim about intended final stature, orientation, dynamic feet contact or camera clearance. The browser test temporarily scales both preview bodies, samples actual linked bone transforms and proxy props, checks anchor position and reports hand separation and palm alignment. That does not repair the unapproved female-005 spear motion. A geometric attachment can still clip through open fingers. T1/T2 rendered mesh differentiation, fitted vest, safe base clothing, back attachment, root-motion compensation, posed ground contact, actual wearable weapons and visual approval remain open. No draft assets enter public/ or the production build.

## Isolated deployment preview

`npm run assets:hq-preview` starts the opt-in development server on port 5179. The browser fixture at `/Dungeon-Shop-Master/tests/fixtures/hqHeroPlayback.html` exposes the explicit `window.hqProbe.initializeDeployed("/Dungeon-Shop-Master/")` diagnostic. `npm run verify:hq-preview` generates the compact library in an external temporary directory, builds that fixture with Vite's normal Pages base, verifies emitted manifest/GLB bytes, then opens the built fixture with Chromium and loads both bodies via real HTTP requests (no route substitution). It records a report and screenshot and removes the temporary binary/build/cache trees on exit.

The draft-only manifest lives at `assets/models/hq-hero-preview/hq-heroes.draft-manifest.json` relative to the preview base. Body files retain their content-addressed draft names. The loader validates exact semantic assignments and filename/body/hash metadata. The staging plugin verifies actual SHA-256 and GLB headers before emission. No changes to normal predev/prebuild, no default gameplay fetch, no public/ copy and no production dist/ publication. Normal Pages verification explicitly rejects a leaked preview directory. The opt-in deployment passed required CI and manual run 47541081421 (#506). Production activation remains blocked on the existing curation and physical-fit gates.

## Wearable weapon candidate

The existing gear generator derives eight independent grip-centered GLBs (sword, shield, spear and staff, each T1/T2) without changing the normal shelf generation. The isolated preview emits content-addressed weapon files and hq-gear-preview.json. HqWeaponAssets shares templates within a scene; HqHeroWearableWeapons creates only equipped class-valid parts, follows the sampled hand landmarks, removes old gear on tier/class changes and disposes with the actor. A real HTTP preview checks both rigs and all six class/tier combinations, empty/off-class equipment, hidden actor behavior and cleanup. PR #507 passed required CI and manual run 47541975974. Grip origin/scale and one-handed spear carry are provisional; two-hand attack fit, shield orientation, clothing and fitted vests remain visual gates. No changes to normal game assets or gameplay.

## Migration gates

Keep the existing factory and procedural callers in the shop, combat arena, dungeon replay, reference view, Galvik's table and corpse search until each adapter passes the relevant visual and physical gates. Abstract map markers stay lightweight. Portrait face/hair/color work requires separately demonstrated identity preservation; do not project a flat atlas onto a head and claim success. #489 still owns missing semantic coverage and final curation; #490 still owns the common production-ready asset and visual contract. #491–#494 remain open.
