# Dungeon Reforged — current geometry and content contract

V.005 ALPHA, strict campaign schema v55. The room-first generator is implemented, not a future candidate. The original implementation phases and matched historical evidence are preserved in [History](HISTORY.md).

## One seeded geometry

- `dungeonTopology.ts` defines ordinary Floors 1–9, a unique Floor-10 party boss and the unnumbered cursed shop.
- `dungeonLayout.ts` derives one deterministic tile grid. The authored first floor has two halls, a crypt, a guardroom and a vault. Opening the relic seal exposes its second vault. Generated ordinary floors have four or six variable chambers connected by a perimeter cycle and optional cross-link. Selected chambers have clipped corners or cruciform footprints; straight corridors can gain passing bays. Both stairs are reserved before feature placement. The existing 8/4/4 site budget is preserved. Room bounds are bounding boxes; use `dungeonRoomContains` and `dungeonRoomCells` for actual footprints.
- The same grid owns movement, collision, LOS, encounter geometry, feature identity, minimap, Table, LIVE viewer and replay. No separate maze overlay, observer-provided map knowledge or second navigation graph.
- `spatialDungeonExploration.ts` uses known routes and adjacent frontier steps; `dungeonThreatDecisions.ts`, `dungeonMonsterWorld.ts`, `heroPerception.ts` and `liveDungeonRuntime.ts` share that geometry and real scheduled movement. Co-located willing groups share actual route knowledge, not omniscient map data.
- Real contact composes combat from the local walkable geometry and authored pack generation; shared 60-Hz motor. No bypass of walls or free retreat.
- Site IDs, positions and explored indices are coupled to the save and recording contracts. Breaking geometry revisions require an explicit schema decision and fresh campaign; no migration.

## Room purposes and shared presentation

`dungeonRoomPurpose.ts` uses the authored purposes on Floor 1. On generated floors the largest open footprint becomes the Pillared Hall, a remaining treasure-rich chamber becomes the Vault, an eligible deep floor (5+) can have a Forgotten Workshop, remaining rooms alternate Crypt and Guardroom. Classification is shared by the real loot settlement and art, not independent loot generation.

Vault chests yield two or three ordinary goods; an eligible workshop guarantees one existing forge material within its ordinary drop count. Guardrooms replace otherwise unusable mana slots with T1 gear; crypts replace them with herbs. All normal weapon slots select from the three starter class weapons. No extra drop slots, T2 chest gear from these rules or free gold. Halls are landmarks.

`dungeonRoomArtPlan.ts`, `ghoulCryptArt.ts` and the shared feature props use actual room tiles and committed site state. The Table and full-size views share local geometry. The miniature masonry shares the viewer colour and relief maps with a single cave light and a low emissive fill. Halls have cream columns and compass stars, crypts have turquoise stelae and rosettes, vaults have gilded lanterns and lock dials, guardrooms have red chevrons and shields, and deep workshops have twin flues and copper cogs. Actual chests retain the single interactive chest silhouette. Room relief, inlays and corridor lanterns are cosmetic and cannot intercept a pick. The floor overlay follows the same carved tiles and known cells as the map. Wall borders stop at openings. Cracks, moss and ash are seeded on the shared floor overlay. Only the full-size view animates the room lamps, dust, kiln sparks and low crypt mist. Time Freeze holds the LIVE effects at the committed tick, replay seeks sample the recording time and reduced motion keeps a static sample. Full-floor overview uses room-purpose colors/hover; personal/historical maps retain fog. Spent chests and traps remain visible in their resolved pose where known; monsters disappear when defeated. Renewal and rewind read the appropriate committed state.

For a visual check run `DSM_CHAMBER_PREVIEWS=1 npx playwright test tests/unifiedLiveDungeonHud.spec.ts`. On a PR that runs the LIVE interface check, add `[chamber-preview]` to the head commit subject to collect the overview and chamber close-ups in the existing preview artifact. The broader `[hud-preview]` gallery is independent. A workshop is photographed only when it exists on a real deep floor. For short, HUD-free motion samples, use `DSM_CHAMBER_MOTION=1` or the explicit `[chamber-motion]` marker. This also takes the stills and advances one real world tick per captured frame (20 fps playback). These frames are visual evidence only and cannot measure hardware performance.

## Unique discovery and fallen heroes

- `dungeonDiscovery.ts` chooses one deterministic real chest on Floors 5–9, preferring a workshop, then vault or real chest fallback. The Surveyor's Plan has a single saved owner, acquired on actual treasure settlement. The carrier requests a real return. At the physical Recovered Goods dock Galvik pays 12g; ownership unlocks shop expansion tier 2 and later, not tier 1 or cellar access.
- `fallenHeroes.ts` keeps an ordinary-floor death tile independently of replay retention. The dead hero still owns unclaimed possessions. Real safe contact starts an exclusive five-second search (two movement steps); monster contact interrupts before settlement. Gold, materials, gear, supplies and the discovery follow the canonical ownership/recovery rules; no duplication or free loot.
- A dead carrier with remains reserves the unique plan for twelve days. Active searches take precedence; after grace, a genuine later generation of the original chest can transfer the unique claim if still eligible. The old body remains; the old owner cannot retain a second plan.
- Used equipment may be carried and explicitly offered at the existing physical dock. Bulk materials and the unique discovery use their existing paid intake. No new buyback authority.

## Acceptance and next work

Validate deterministic connectivity, boundary walls, rectangular dimensions, unique reachable sites, actual stairs, known routes, LOS, encounter geometry, party cohesion, shared visual transforms, site regeneration and current-format roundtrips. The current P0 is the observed repeated advance/retreat behavior and combat duration, not another geometry rewrite. See [Roadmap](ROADMAP.md) and issue #428. Use focused regressions and matched tests before a long simulation. Room art, gameplay, device FPS and manual audio acceptance remain open.

Permanent player-driven topology changes are not implemented. They would require authoritative geometry revision, route invalidation and historical geometry handling; seed-only reconstruction would no longer suffice.
