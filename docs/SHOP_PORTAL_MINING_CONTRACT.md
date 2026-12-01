# One cursed shop portal and consistent mined surfaces

> Current contract: Alpha v54.

## One physical entrance/exit

- `shopPortal.ts` owns the **one** shop doorway at X = **-4 m**, its inside/outside thresholds, the 2.4 m corridor and distinct traffic lanes (incoming X = -4.57 m, outgoing X = -3.43 m). Shopkeeper, NPC traffic and clearance tests refer to these same constants.
- The obsolete right opening near X = +4 m is **permanent colliding rock**. No saved actor can select `level4` or `level6` as a gate, the old second corridor and animated right barrier are removed, and an older Alpha save is not converted.
- `npcVisualSystem.ts` owns actual Babylon motion and the single moving `cursed-portal-door`; `npcTraffic.ts` owns lane yielding, spawn spacing and congestion recovery; `shopTraffic.ts` stores a strict single-door `doorY.portal` checkpoint. None of these calculate loot, checkout, gold or expedition decisions.
- A character departing physically still finishes the real outside crossing. Autonomous dungeon return and off-duty rotation remain the separate authoritative LIVE world-clock decision.

## Identical space reserved for blueprints and traffic

- `SHOP_PORTAL_BUILD_CLEARANCE` blocks the live doorway and approach. The former right opening is ordinary continuous solid wall for furniture placement; it is not a second service lane or reserved furniture footprint. Actual footprint and reachability validation still apply.
- `furniturePlacement.ts` and the P/N blueprint UI use the same authoritative `GameStore.previewFurniturePlacement` / `placeFurniture` contracts; a forbidden preview is red/invalid, and clicking cannot commit it.
- Existing shelf/counter collisions, staff service reachability, checkout queues, actor occupancy and excavated floor support remain mandatory. This change does **not** permit furniture on solid rock or in a corridor merely because the Blueprint ghost can be aimed there.
- Wall-mounted objects still respect their own support validation. The former right exit remains physically sealed and non-mineable. Mineable wall faces still have actual pick geometry.

## Shop, cellar, mining, dungeon surfaces

- `dungeonSurfaces.ts` still bakes exactly **three** deterministic material textures per Babylon scene: stone, flagstone and timber. No new texture asset, RNG consumer or lighting system was introduced.
- `caveSurfaceProjection.ts` defines **2 m per texture repeat** from world XYZ. `applyCaveWorldUV` uses actual mesh positions and face normals, not each box's width/depth.
- Original shop floor/walls/ceiling, new 1 m mined floor/ceilings/exposed faces, cellar floor/walls and the read-only dungeon floor spectator now share the authored stone/flagstone family. The spectator remains a distinct overview with tinted room squares; it is **not** a claim that the top-down tiles are a seamless first-person continuous world.
- Excavation topology stays renderer-independent in `shopRoomGeometry.ts` and `shopWallFaces.ts`: only real connected side-rock cells can be removed. `shopRoomVisuals.ts` continues rebuilding only changed rock/floor meshes, not the full cave or the gameplay world.
- Cave world-space UV projection applies to **unrotated box geometry only**, not the rotated cellar ramp or decorative timber. No changes to physical footprints, mining cooldown, tool costs, player collisions or excavation saves.

## Alpha save policy

Alpha v54 is the only supported campaign schema. Reject v53 and earlier explicitly; no migration or legacy adapter. Current-format Save/Load must be deterministic. The room, one portal and hero place keys are canonical; the old numerical shop/transit aliases are removed.

## Checks

- Unit tests: singleton portal lane/path, live-portal no-build footprint, former-wall preview + commit acceptance, strict traffic checkpoint + old-format rejection, world UV continuity across original/mine/cellar and old combat/checkout contracts.
- Browser smoke: one physical visible portal, permanently sealed right rock, normal NPC arrival and departure, existing checkout/visitor/clock/cellar suite.
- Build and Pages verification, module graph and strict current-save roundtrip must remain green.

**Manual sign-off still required:** mine both shop wings and the cellar on a real GPU, check texture scale and seams with torches on; try P/N repositioning at the actual portal and the former wall; cross the true portal, jam the gate with simultaneous customers, test the former right tunnel, and evaluate FPS/lighting. Automated tests cannot certify beauty.

## Quality pass (B01, B03–B06, B08)

- The two side wings include their corner rows (local Z = ±7). The outer rim, live portal and private passage remain protected. Corner excavation regenerates exposed boundaries and leaves no obsolete original side-wall column when the entire wing is opened. Existing saves remain valid; no schema change or migration.
- Original side walls reach the full 15m cell boundary, including the cellar rear/front joins. Mined floors, ceilings and rock faces keep their existing incremental rebuild and common 2m UV projection.
- Bedroom masonry and floor skin use that same world projection; obsolete overlay slabs and the floating bedroom entrance sign are removed. Stone/floor texture courses and noise repeat across tile edges. Shelf numbers and assignment notes face the local customer side.
- Shelf blueprints use the shared exposed-rock wall resolver, then normal floor footprint and service checks; the HUD ignores invisible mining proxy meshes and rejects cross-level surface hits. Private and public service objects retain their intentional room policies. Full wall/furniture modularization is tracked separately.
- Manual visual acceptance of texture repeat, corner geometry, label orientation and placement remains required.

- Review follow-up: the first exposed shop end cap overlaps the original front/rear wall at all four corners without changing logical rock-face coordinates or the cellar. Recognized visible structural meshes occlude blueprint rays even when ordinary interaction picking is disabled. Browser regressions exercise both real rays.

## Quality pass: wall lighting and secret passage (B02/B07)

- `wallTorch.ts` provides one low-poly wall bracket, timber handle, iron cup, emissive flame and existing-count PointLight design in the shop, bedroom, cellar and stair corridor. No particles, extra lights or per-frame torch callbacks. Original decorative flames and unsupported globes are replaced; the independent bedside candle remains unchanged.
- Side sconces are architectural modules that follow the first connected rock face in their authored row after topology changes. They are not yet player-movable furniture; that extension is separate from the visual/support correction. No new saved lighting state.
- The full-size fixed portrait retains its actual hinge and door animation. `secretPassage.ts` owns the shared dimensions and conservative complete angular sweep plus stair landing clearance. New placement rejects obstructions through the same preview/commit validator; opening or closing an obstructed existing layout is refused with a specific furniture hint.
- New games place the desk and chest along the front-left wall, the bed clear of the landing on the right, and the candle near the rear-right corner. Old authored coordinates remain loadable in v54, with no silent repositioning. Existing obstructed layouts need manual P relocation before the door can operate; this does not migrate or rewrite a campaign.
- Focused contracts are integrated into the existing furniture/room unit suites and seven-case browser gate. Actual wall rays verify all seven mounts and the two side sconces on mined rock; the real portrait opens and reloads without intersecting furniture. Manual art/lighting acceptance remains required.
