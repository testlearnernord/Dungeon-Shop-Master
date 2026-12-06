# HQ hero appearance — portrait-linked identity and face feasibility

## Invariants

- The existing canonical portrait index, body category and saved hero ID/name remain unchanged. No new save fields, RNG, equipment authority, race stats or runtime AI service.
- One shared presentation resolves a stable appearance key. Shop, combat and selected dungeon detail use that same owner. Historical identities without a known name remain unresolved; legacy portraits are technical image fallbacks only.
- Reference metadata describes visible portrait art, not reconstructed hidden anatomy. It is not approval of a face texture, hair mesh, morph, race or equipment item.
- Source GLBs, skeletons and animation keys remain immutable. The two existing HQ rigs remain canonical.

## Phase A/B — merged foundation

`hqHeroAppearance.ts` records all 64 expansion tiles (H026–H089, indices 25–88), visually reviewed row-major from the actual atlas. Form, visibility, headwear, skin/hair color hints, visible beard and cloth accent are separate. A hood does not become an equipped armor item. Visible nonhuman forms (orc-like, skeletal, scaled, horned) require specialized head work rather than a human face projection. Elf/dwarf-like references may require separate ear/shape modules; the humanlike texture strategy is only a starting point. No guessed hidden details. Atlas metadata is a provisional artistic annotation and can be corrected by owner review.

The shared garment owner blends 38% muted portrait accent into the existing class tunic color; armor tiers, weapons, boots and trousers remain unchanged. Six bounded accent keys per class share material instances; no per-hero unique GPU texture or geometry. This is the first actual appearance change, not face customization.

`hqHeroHeadAudit.ts` inspects the actual decoded rig position, primary UV, triangle indices and skin influence buffers for both bodies in the existing compact Babylon browser gate. A provisional source neck-height cut distinguishes head, body and mixed triangles; a 128x128 pixel-center coverage raster flags coarse head/body overlaps. Report includes bounds, head-joint weight range, material class, texture sizes/UV channel and morph target count. Green=head, blue=body, yellow=mixed, red=head/body overlap. Narrow overlaps can be missed; the audit does not prove a facial UV island is safe, identify the front direction, or authorize texture painting. Review the report and PNGs before designing the bake. No geometry mutation.

Existing manual suite produces `female-head-uv.png`, `male-head-uv.png` and `headAudit` in the Babylon report artifact. Focused tests cover identity stability, complete references and UV overlap. The source rig audit already recorded a single mesh/material, three textures, 65 bones per body; female 16,012 vertices / 17,280 triangles, male 22,017 / 38,866. Actual primary UV evidence from [manual run 47682121387](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/47682121387): female 1,169 head vertices / 1,270 head triangles / 70 mixed triangles; male 1,348 / 2,362 / 162. Both have 4096² albedo, zero coarse head/body overlap, zero degenerate head UV triangles and no morph targets. Mixed boundaries and narrow overlap still need inspection. #525 merged as 63f23628a57560244be6fda21149945ae9c8144c after required CI 47680919350 and the manual gate succeeded.

## Next implementation blocks

1. Appearance Lab candidate: the explicit `?appearance-lab` URL on the ordinary site boots the shared presentation owner instead of a campaign. All 64 references, either rig, pose scrubbing, class/armor, orbit/zoom, coarse actual UV map, source mesh point/UV picking and opt-in raw albedo inspection. No source mutation. The camera defaults use the current rig head joints; front/back follow existing garment review conventions. Raw albedo orientation and anatomical landmarks remain uncalibrated. Browser and owner verification pending.
2. First 8 portrait-derived neutral face references: select diverse visible humanlike examples; do not generate hidden faces or force nonhuman forms onto the human UV. Establish front orientation, eye/nose/mouth landmarks and texture seam/mask. Bake only the head surface; preserve body/neck match, lighting-independent albedo and original UVs. Use an opt-in preview and check both rigs before production.
3. Hair, beard and headwear modules with per-body Head socket fitting and bounded shared material/geometry lifetime. Prevent hair/hood intersections, no phantom equipped helmet. Long hair may require separate skinning; don't attach arbitrary loose geometry to the head and call it accepted.
4. Supported morphs or offline geometry variants after topology audit; preserve skin weights, normals, neck seam, rig transforms and original animation semantics. Nonhuman portrait forms may require genuinely different head geometry rather than cosmetic tint. No runtime random reshuffle.
5. Expand to full supported portrait inventory; explicit neutral fallbacks and art review for each unimplemented reference. Verify continuity across shop, battle and dungeon, real campaign/replay, repeated loads and resource budget. Update #490/#494 acceptance and preserve v55 save contract.

Owner-approved intent is portrait-led individual faces. The merged foundation implements color variation; the developer Lab candidate adds inspection only. No individual face texture, hair, headwear or morph production asset yet.
