# Portrait headwear cleanup — 2026-12-12

Owner: Shop and multi-actor LIVE Dungeon run well qualitatively; several portrait covers look poor, especially hoods. In-game screenshots show Leif Heron with a tight cap-like green silhouette, little face framing or cloth drape; dungeon screenshots are too distant for individual headwear acceptance. This pass is portrait-only, not wearable gear. Reviewed all 34 active identities by the canonical catalog and existing direct-atlas inventory (blob cb6c851f); binary atlas could not be reopened through the UTF-8 repository connector in this session. No new visual acceptance claimed.

| Stable ID / index | Reference / prior code risk | New candidate |
|---|---|---|
| H051 / 50 | Pale cream veteran hood; scalp shell loses opening and neck fall | Broad pale traveler aperture, rounded rear, cloth hem |
| H060 / 59 | Deep brown elder hood; shallow skull wrap, shadowed face | Deeper brown cavity, raised rear peak, narrower opening |
| H069 / 68 | Brown scarf, gray braids; generic cap | Layered diagonal wrap and forehead hem, retain braids |
| H072 / 71 | Deep green broad hood; cap-like silhouette | Widest ranger opening, longer rear and lower drape |
| H077 / 76 | Purple/gold wrap or hood; flat edge pigment | Diagonal layered wrap with modeled gold band, retain earrings |
| H078 / 77 | Blue/gold wizard hood; no volume / edging | Higher crown, broad beard clearance, separate gold edge |
| H081 / 80 | Weathered wide hat; scalp-following brim | Defined crown, thick curved brim, band and small adornment |
| H083 / 82 | Red scarf, loose curls; generic cap | Asymmetric folded red scarf, retain visible curls |
| H087 / 86 | Brown youthful hood; skull cap | Low brow aperture, smaller rear drape, retain clean-shaven fringe |
| H089 / 88 | Muted green elder hood; skull cap | Soft broad opening, rounded fall, retain white waves |

Six hoods, three wraps, one hat; remaining 24 active human portraits have no headwear. Deferred nonhuman/ambiguous portraits and legacy fallback slots are excluded.

## Implementation and gates

Independent rough fabric mesh, existing fitted face/skin/hair unchanged; hood is an authored front aperture plus outer/inner bag and rolled hem, not a scalp offset. Lower hem remains above the source collar to avoid pretending head-skinned fabric can safely cover shoulders. Wraps have fitted folds and layered bands; hat has independent crown, brim underside and band. Each cover retains original portrait palette and unique shape parameters. No cloth simulation, collision guarantee or shoulder cape. All existing 37 facial targets and offline worker pipeline preserved. No new equipment art or runtime activation. Report shape signature, vertex/triangle count, aperture size, rear overhang, top clearance and rim thickness; assert exact catalog coverage, validate all baked meshes, capture front/side/back/rear 3/4 in roster browser checks. All ten are CANDIDATE / visual review outstanding; no claim of art approval until actual rendered screenshots and owner in-game review. Performance and posed clipping must be reviewed.

Lessons: a scalp-normal offset is hair/root geometry, not a hood. Separate fabric from hair, author negative space, thickness and back volume; retain face and beard readability. Avoid head-bound shoulder geometry until independently weighted fabric exists.

Dedicated browser evidence: automatic two parallel five-identity shards on changes to anatomical groom/headwear, or manual `hq-headwear`. Each captures four viewpoints, checks the real fitted inventory and groom toggle/skin binding. No extra offline bake in those shards; the existing two-rig/runtime gate still requires the complete baked release. Evidence is not art approval.


## Hair-under-headwear correction (2026-12-13)

#557 merged as 13cf606 after both gates and 40 screenshot captures. Owner now reports frequent hair protruding through cloth. Pixel-coverage screenshots were insufficient to certify hair/cloth separation. Add all ten explicit hair envelopes: remove crown/back mass; retain conservative forehead/temple strips, scarf braids/curls, white side waves and hat hair below brim. Move H069 braid roots and cuffs down. Then test every candidate hair triangle against the fitted cloth using a spatial grid and conservative separating axes (including coplanar overlap), with source-scaled positive clearance; remove contacting triangles and tiny disconnected fragments; compact vertices and preserve color. Record generated/retained counts and re-test the retained hair mesh. Hair density requirements for covered portraits now use meaningful retained geometry, rather than the uncovered minimum of 2,000 vertices. All 24 uncovered identities, facial hair, eyes, morphs, cloth geometry and rig remain unchanged. Reject baked covered payloads without clearance evidence; existing offline bake regenerates automatically. Dedicated two-shard real browser evidence includes clearance reports for every cover. This is a conservative trim, not cloth simulation or full posed collision proof; visible hair amount, braid roots/cuffs, and face readability still require owner visual review. No runtime frame work or equipment thaw.


## Hood silhouette pass 2 (2026-12-13)

Owner confirms hair no longer clips after #558, but some hoods still read as hats/caps. Exact individual offenders were not named; all six true hood identities H051/H060/H072/H078/H087/H089 are revised. Existing three wraps and hat remain unchanged. The prior closed-back swept bag had a rear pole and short circular lip. Replace only hood geometry with a continuous seven-section crown/temple/jaw/nape shell and connected face-to-neck opening: no chin strap, no rear pole, broad lower U-shaped hem, recessed lining, vertical falling folds and separate side hems. H051 open traveler, H060 narrow shadowed elder, H072 wide deep ranger, H078 taller gold wizard, H087 low youthful brown, H089 soft green elder remain distinct. Neck clearance is constrained in source space; deliberately no new shoulder garment or skinning system. Preserve #558 hair envelopes and re-run actual fitted hair/cloth triangle clearance, including the newly shaped cloth. Add measured eye opening, lower opening, side fall, hem width/rear depth/clearance and rim length; reject missing open-neck geometry in baked payloads. Existing 10-identity four-angle gate remains mandatory; new shape contract and synthetic open-throat test added. No visual acceptance, posed cloth/body guarantee, or new measured hardware FPS implied by structural tests. Equipment freeze remains.
