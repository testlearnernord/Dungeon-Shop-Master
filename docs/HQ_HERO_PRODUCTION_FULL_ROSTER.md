# Full human production — 30 additional Lab candidates

Owner instruction 2026-12-11 supersedes the sequential six-at-a-time implementation gate: author all 30 candidates together, then review. This is not a waiver of exact-head CI or individual visual approval. Four existing pilots remain protected. Batch I six are unchanged in their profile values; 24 additional candidates are listed below. Original atlas inspected at `cb6c851f911c5e1a32d033ad5836f55e2668b635`; [inventory](HQ_HERO_PORTRAIT_INVENTORY.md) remains the reference for unknown features. All descriptions refer to artwork, not real ethnicity or age.

| ID | Rig | Individual visible-reference brief | Candidate groom |
|---|---|---|---|
| H032 | female | [object Object] | silver-veteran |
| H043 | female | [object Object] | copper-crown-braids |
| H046 | female | [object Object] | gray-coil-updo |
| H051 | male | [object Object] | ivory-hood-veteran |
| H055 | female | [object Object] | copper-side-braid |
| H056 | male | [object Object] | gray-curtain |
| H059 | female | [object Object] | golden-flow |
| H060 | male | [object Object] | brown-hood-elder |
| H063 | female | [object Object] | long-gold-banded-locks |
| H066 | female | [object Object] | rough-dark-wisps |
| H068 | male | [object Object] | golden-youth-curls |
| H069 | female | [object Object] | brown-scarf-braids |
| H071 | female | [object Object] | patterned-dark-side-locks |
| H072 | male | [object Object] | green-hood-veteran |
| H074 | male | [object Object] | dark-moustache-sweep |
| H075 | female | [object Object] | spring-copper-curls |
| H077 | female | [object Object] | purple-gold-wrap |
| H078 | male | [object Object] | blue-hood-white-beard |
| H081 | male | [object Object] | weathered-wide-hat |
| H082 | male | [object Object] | rugged-heavy-beard |
| H083 | female | [object Object] | red-scarf-curls |
| H087 | male | [object Object] | young-fringe-hood |
| H088 | female | [object Object] | swept-dark-marked-locks |
| H089 | female | [object Object] | green-hood-white-waves |

## Owner acceptance and runtime integration (2026-12-11)

The owner reviewed all 30 additional candidates and provisionally accepted every one. Together with H027, H030, H038 and H042, the 34-human roster has provisional visual acceptance (recorded on PR #550). This supersedes earlier pending visual review wording, not technical or final release acceptance. #550 was owner-merged before the full serial regression finished; the replacement targeted gate in #551 passed and merged. Full six-shard regression, real-device budget and production cutover remain open.

The next shared-runtime slice attaches the same anatomical head and face acting to existing presentation requests on the ordinary site with `?hq-anatomy=1`. Default rendering remains unchanged until the release gates pass. No parallel Pages deployment or save format. See [runtime integration ledger](HQ_HERO_RUNTIME_INTEGRATION.md).

## Technical and visual gates

- 30 distinct signed source-space profile rows and the four frozen pilots, with shared expression and gaze system; no new source GLB or animation set.
- Full roster exact coverage in unit and browser regression; every candidate uses guarded anatomical fitting, all 37 morph targets, oral and groom anchors, conversation and gaze tests. CI has not yet been run against the full roster at authoring time.
- Head-only cloth surfaces use fitted scalp geometry and vertex colors; no equipment model, shop item, clothing or runtime activation changes. Hood/scarf/hat are provisional portrait accessories, not equipment slots. No claim of cloth physics, collision-proof coverage or final material quality.
- Mature vertex pigment creases, markings and beard lengths are provisional approximations. Hidden hair, exact eye colors, marks, symmetry and jewelry require individual comparison. H053 markings remain open from batch I. Long hair and headwear shoulder clearance must be reviewed.
- Lessons: reuse topology and expression contracts, not identity values; covered portraits need an independent silhouette; do not infer anatomy from pigment; technical pass never substitutes for art approval. Capture and correct the complete roster in review groups; no production cutover until visual and performance gates pass.
