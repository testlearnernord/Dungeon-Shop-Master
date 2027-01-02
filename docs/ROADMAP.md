# Active roadmap — V.005 ALPHA

Current owner direction: lightweight LIVE combat dioramas and concurrent Galvik terrain editing are implemented. The Lantern Galleries now have stronger cool/warm contrast and local light affects hero attack recovery in the existing LIVE arena. Validate readability and balance across more parties. Portable torches and wading boots are deferred. Dioramas are a presentation-only slice; visible combat actors now share the existing HQ floor budget. Visual/hardware acceptance remains open.

## Current gameplay contract — Alpha v63 (The Progression of Galvik)

- **The cursed threshold (#648, #650)** shares the intro seal with shop traffic, supports closing and reopening and offers twenty playable attempts. Dev Mode lets the player select each one at the seal or continue in order. The original seven end with the village market (#654). The Body of Galvik ties the tunnel cuffs and daylight burn to the same skin that rests in the coffin. Check the merchant’s provisional face, wrist movement, shoulder clearance, seated posture, Tettel’s gaze, the one-eye reveal and the forge, rod and shop grips on hardware under #294. The new shift line is captioned. Record it with the remaining escape dialogue after staging is settled. The next seven include two contract outcomes, a quiet reunion, two persistent souvenirs and a weaponless dash through the Floor 10 foundry (#655). The final six visit a free boot, a toll, a party of ghoul hunters, Tettel’s table, a sham victory and a walk home with Galvik’s lost love. Check the two toll outcomes, the glass lift, the rolling credits and the homecoming voice balance, hand contact and bedroom landing on hardware under #294. Check the chase, the awakening on the cart, speech sync, the dissolve into Tettel’s grin, the silent reunion and comfort on the spiral stairs under #294. Compare one and three live door views with a busy shop, check the held step through each door and the ferry landing behind the closed seal on hardware under #294. Check mouse feel across the seal (#652), recoil and drop comfort, wind and impact timing, the market mix, blink timing, grip alignment, daylight contrast, SFX balance and simultaneous Tettel and customer crossings on a real device under #294.
- **The Price of Bread (#646)** follows a debtor into a trap and demonstrates Wallshaper on Galvik’s table. Check voice and music balance, the Day 1 clock after Skip and full playback, recovery around corners and across the ramp, and table to LIVE continuity on target hardware under #294.
- Previous gameplay baseline: [#608](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/608), commit `680bcf5` (v62), includes the matched lighting audit, #607 gallery lighting, #606 merchant-loop diagnostics, #604 direct world brushes and redesigned Floors 02–03, plus #603 fishing cleanup and physical catch finish. Owner waived save compatibility: v63 requires New Game and rejects v62 and earlier. Manual visual, audio, performance and balance acceptance remains open.
- **The Progression of Galvik (#636):** merchant XP is earned from completed checkout, material buyback, forge work and landed fish; level milestones unlock existing powers and facilities. The current compact shop HUD shows progress and the next five milestones using shared icons and feedback. See the [progression contract](GALVIK_PROGRESSION.md); initial balance and manual visual/audio acceptance remain open.
- **Dev Mode** starts a temporary, pre-stocked shop from the title screen. Unlimited merchant bag and mana, six preset quickbar slots, 10,000 gold and 100 of each forge material. Use Shop details → Management & reports → Dev Mode to refill gold/materials or discard the session. Reload also discards it. No autosave, import, export, backup writes or quickbar persistence in this mode. Normal campaigns use v63, 24 bag units and regular mana costs. Dev Mode bypasses all Galvik level gates.
- Floor 01 is the Forgotten Catacombs, including its authored seals and the cursed Forgotten Crystal; Tettel’s Graveyard recovery unlocks +25 mana capacity. Floor 02 is The Flooded Halls: four chambers selected from six named basin templates, with different physical wings, two bank routes and a drowned central sluice. Depth 1 slows ordinary movement; depth 2 is impassable. Every site and descent has an initial route without intervention.
- Galvik selects a direct world brush from the bottom dock: Wallshaper (LMB break 20 mana, RMB raise 10); Tideweaver (LMB raise/RMB drain, 5 per depth); Lightweaver (LMB kindle 10, RMB extinguish 5). No confirmation rail. Persistent tile edits use the same validated state as navigation and save/load. Costs are provisional; blocked actions never spend mana. Base capacity 100, regeneration 1 per five game minutes, fish restore up to 15. The rejected Dredge-to-pond ore recovery is deleted. Ordinary chest loot and the existing mana recovery are unchanged. A genuine catch lifts a 3D fish from the pond on its line, then waits for the physical landing to finish before the next bite.
- Tettel accepts one explicit corpse recovery assignment, uses the physical shop portal, searches the source floor, drags the body back by the boots through intervening stairs and deposits it in the cellar Graveyard. Ordinary automatic hero corpse looting remains frozen. Unique relic ownership is canonical in `uniqueRelics.ts`, not a separate duplicate inventory; the Surveyor's Plan can be purchased for 12 gold or recovered through the Graveyard. No automatic relic respawn after collector death.
- [#593](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/593) added personal forge requests, six-hit two-face hand forging, Common/Fine/Superior/Masterwork grades independent of tier, real quality through stock and combat. Quick forge produces Common. Customer pickup still requires physical commerce. [#592](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/592) added event-grounded speech and trap knowledge; long-term Hero Memory & Relationships (#566) remains frozen.
- Floor 03 is a bespoke six-chamber Lantern Galleries layout with an optional dark central shortcut and lit perimeter alternative. Local connected light sources illuminate three tiles in cardinal path distance; darkness restricts sight and raises known-route cost. At a dark LIVE encounter tile heroes spend 0.10 s longer recovering after melee attacks and offensive casts. Local light restores normal timing on the next combat update. The viewer uses dim ambient stone, actual scoped warm point lights and distinct gallery dressing, not dark-painted floor cells. Historical sight is conservative; archived expeditions snapshot terrain rather than replaying terrain change history. Floors 04–09 remain unchanged; Floor 10 remains the single real Cave Troll party encounter. See the [terrain contract](TERRAIN_INTERVENTION.md) for implementation and outstanding acceptance.

## Current development order

**2026-12-28 stability checkpoint:** #628, #629, #630 and #633 merged. [Recovered campaign evidence and performance checkpoint](CAMPAIGN_RECOVERY_AND_PERFORMANCE.md): all eight original reports and 575 post-fix daily observations preserved; one matched 100-day report, seven partial scenarios. The #636 foundation shipped in #637 at `c32c59a` with [Pages run 52557994419](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/52557994419). First-session work covers #638 and part of #621. Veteran spending remains a separate design under #635, #376 and #599. Distinguish merchant liquidity from actual hero expenditure and retain #428/#294 manual acceptance. No automatic long campaigns or new tier/durability mechanics until their scoped design is approved.

[Priority index #623](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/623) · #617 exposes current commission requests upstairs. The #618 and #619 trial pairs next-day delivery with counter collection. #599 separates minimum-grade commissions from ordinary stockouts. The [merchant audit](MERCHANT_LOOP_AUDIT.md) records one naturally generated order through paid pickup and equipped re-entry. The new progression gates change the opening economy, so earlier v62 evidence is historical. Check short representative v63 sessions before #635 veteran economy; align #621 onboarding and #620 environmental arena work with the same trajectory. HQ review #622 is deferred.

| Issue | Scope | State |
| --- | --- | --- |
| [#640](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/640) | The Price of Bread | #644 keeps all ten cameras live and synchronizes Galvik’s monologue through delayed playback. Verify the door, cellar, Voice control and handoff on the reporting GPU under #294. #621 retains the first commission and playtesting. |
| [#638](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/638) | The first day of Galvik | Cash reserve, discounted material sales, skippable live service hints and missed unlocks. Keep #621 open for real commission teaching and a first-time playtest. |
| [#636](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/636) | The Progression of Galvik | Initial levels 1–6, earned XP, shared HUD and existing facility/power access; manual pacing, interface and audio acceptance pending |
| [#594](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/594) | Flooded Halls and mana | Direct water editing plus six templates merged; rejected pond salvage removed in v62 |
| [#595](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/595) | Floor 03: light, visibility, autonomous route decisions | Six authored galleries and local lighting merged; observer lighting and compact brush feedback refined by the gallery rendering change; local attack recovery implemented, manual art/audio/interaction and balance remain open |
| [#603](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/603) | Actual fish landing and removal of Dredge | v62 merged; [fishing contract](FISHING.md), difficulty owner review |
| [#599](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/599) | Real dungeon discovery → buyback → forge → stocking → paid sale → expedition | [v62 measured baseline](MERCHANT_LOOP_AUDIT.md); two-seed matched light intervention measured; portable torches and wading boots deferred by owner to preserve optional environmental influence |
| [#596](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/596) | Floors 04–09, reusable room challenges | Design backlog after Floor 03 |
| [#597](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/597) | Floor 10 arena threshold, readiness and actual result | Design backlog |
| [#598](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/598) | Floors 11–20, second chapter | Concept only; no production expansion |

Parent design/quality tracks: #574 (dungeon), #567 (Galvik), #376 (merchant), #428 (autonomous quality), #579 (monster progression), #577 (corpse recovery), #294 (manual acceptance). Keep these open until their full criteria are met. Preserve one world clock, real ownership, no compulsory intervention, no unlimited rewards. Owner review remains necessary for new economy numbers, abilities, enemies and progression gates.

Strict campaign schema: v63. Prior checkpoint #616 (`73648f1`) included concurrent terrain editing and the LIVE combat dioramas from #613. #636 adds merchant progression; #635 remains a subsequent design and acceptance track. This is the current work index, not a feature announcement. [Architecture](ARCHITECTURE.md) describes the runtime; [History](HISTORY.md) links prior evidence.

## Hero voices

Shop, LIVE floor and live combat reactions now use existing receipts, choices and observed events. Gallery parties can warn each other when stepping out of the light. Carried torches remain a proposal. Remembered trap locations affect movement. Long-term social memory remains on hold. Named forge requests hold a real item of the promised quality until pickup or expiry. The hand forge uses six strikes and two faces. Tune grade frequency and timing after playtesting. Savings targets and mentor roles still need gameplay rules before heroes can claim them.

## Shop interface review

[Shop interface #586](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/586)
continues the [shared LIVE design](UI_DESIGN_SYSTEM.md) after #585.
Review the shop at desktop and narrow widths, occupied quickbar slots,
checkout timing, fishing cues, crew priorities and the three ledger chapters.
The opt-in HUD preview test saves runtime captures with the CI run.
Owner visual review remains open. The campaign schema is unchanged.

## Frozen epic — HQ Hero Visuals 2.0 (#487)

Owner-approved visual modernization, not a gameplay rewrite. **Provisionally live on the existing single Pages site** since #519 (main `0afc2ec`; required CI 47575651957, manual gate 47576781447, deployment 47577798558 all successful). No save or schema changes. See [HQ release status and issue ledger](HQ_HERO_RELEASE_STATUS.md) for exact evidence, current surface matrix and outstanding acceptance criteria.

- #488 closed: 135 source clips, 270 body/clip candidates; structural, retarget and playback gates passed.
- #489 open: all source dispositions recorded; 37 selected clips, 93 rejected, 5 require repair. Missing semantic coverage and final visual approval remain. Replacement two-handed spear thrust requested after #516/#517 experiments failed grip-fit acceptance.
- #490 open: shared presentation, identity, scene caches, gear and skinned clothing implemented; final fit and sockets remain; merged appearance foundation covers 64 reference profiles, bounded tunic accents and actual head UV audit; merged developer Appearance Lab adds portrait/rig review and UV inspection; eight calibrated neutral face candidates are technically validated but failed art acceptance. Lab-only #530 combined skin/shape/hair/beard technically passed but failed owner art review. #531 two-portrait anatomical replacement technically passed and owner confirmed improved anatomy; final art remains open. Next Lab-only candidate addresses actual neck closure, winding/lighting, oral geometry and gaze; no gameplay rollout or mass expansion. See [appearance plan](HQ_HERO_APPEARANCE.md).
- #491 open: #521 normal HQ commerce continuity and audited gait correction deployed; exact shelf reach, multi/bulky cargo fit, complete commerce/reload/dawn and human acceptance remain.
- #492 open: normal HQ combat/Lab/boss active for supported phases; full natural Lab outcomes verified (#518). #522 merged after both gates: distance-driven forward/reverse gait, cropped roll, armed guard and unarmed forearm defense, provisional contact timing, expanded Lab regression. Merged #523 physical grapple continuity uses provisional held/fall poses; spear/staff melee, dedicated grab animation, real campaign fights, historical replay and fit/timing acceptance remain.
- #493 open: bounded selected LIVE detail and resource handoff verified (#514/#515); neutral overview, companions, table, historical/reference and remains surfaces retain legacy where not migrated.
- #494 open: provisional normal Pages activation complete; final cross-surface coverage, hardware performance, human acceptance and legacy retirement remain. Do not equate release with completion. Keep original GLBs, save schema, gameplay authority and lightweight overview intact.

Next: #532 passed technical gates but owner rejected head/nape alignment, mouth-corner pigment and static-looking gaze. Anatomical Pass 2 candidate addresses all three in the existing Lab with contour anchoring, conservative oral masking and actual iris movement; both rig gates passed and owner confirmed improved gaze/blink/mouth. Pass 3 (#534) passed both gates and owner confirmed substantial but incomplete neck/shoulder improvement. Pass 4 (#535) passed the automatic HQ gate and owner confirmed overall improvement but identified a female anterior throat spike, excess posterior fullness on both and male lateral neck bulk. The final directional contour candidate targets these defects while retaining the verified baseline; #536 passed and deployed; owner accepts female front/back and male bulk, but requests additional female sagittal depth and gentler posterior curve on both. #537 passed and owner provisionally accepted the neck (minor female profile thinness deferred). Freeze the baseline; anatomical groom candidate adds distinct hair and eyebrows to H027/H030 only; #538 passed and owner accepted hair/brows provisionally. Next facial detail candidate adds blink-bound lashes and H030 expression-bound short beard; #539 passed technical gates; owner accepted H027 lashes but rejected H030 beard (coarse pasted-on strands and nasal intrusion). Refine H030 with narrow curved tubes, nose/lip exclusion and reversible stubble undertone; #540 passed and owner confirmed improved beard. Freeze the accepted pilots; human-only base-game scope candidate restricts the common portrait catalog to 34 approved human references, defers 30 fantasy/ambiguous references without deleting atlas cells, and keeps human complexion/portrait likeness, garment fit, performance and cross-surface validation open; equipped spear/grapple source gaps remain open, followed by shop polish and applicable dungeon/replay surfaces; finish #294/#494 acceptance and safe cleanup. The single existing Pages release and v55 schema remain unchanged. Do not reopen completed standalone changes solely for centralized manual acceptance.

## Ongoing gameplay quality — Living Dungeon (#428)

A permanent cross-cutting track, not an unconditional P0 blocker. Critical reproducible expedition stalls, broken gameplay contracts or conservation failures take immediate priority; other approved work may proceed in parallel.

- Delivered: #430–#434 movement and combat tuning; #441 novice initiative; #443 physical retreat/persistent pack damage; #444 observed bounded shop retries (full strategic utility remains shadow-only); #446/#462 depleted-route recovery, elapsed renewal and independent stair intentions; #457/#477 bounded entrapment/evasion; #486 physical retreat settlement continuity, actual sight-based exploration and observed-landmark re-survey. Do not reopen these as unimplemented tasks.
- Next: use current-main causal traces of stationary/no-XP spans, remaining reversals, actual threat/route/party decisions and resupply; distinguish legitimate caution/waiting from a defect. Reassess combat pacing and role/gear leverage only when evidence warrants it. Preserve real LOS, voluntary strategies, natural combat and one 60-Hz motor.
- #486 intermediate matched campaign evidence showed greatly reduced immediate same-pack recontact and repeated reversals but weaker novice progression and more stationary intervals in one candidate. The final re-survey follow-up is merged; do not present intermediate candidate metrics as final main results. See #428/#486 and their linked audit runs.
- #445 and #475 implementation issues are closed. Exact original owner save was unavailable. Manual acceptance is consolidated in #294; reproduce any remaining defect before further changes.

## Merchant gameplay and progression (#376)

Use #636 as the merchant progression spine; #635 addresses high-level hero purchasing and gold sinks separately without forced system links or unapproved higher tiers. Develop meaningful player agency while Tettel performs normal service, actual commerce and reinvestment, demand/stock/liquidity/debt, T2 saturation, used-gear circulation, discovery progression and existing employee service reliability. Compare short representative campaigns where useful; scripted storefronts are not physical browser service or human play. Design new mechanics before committing. No arbitrary durability, free rewards, duplicate economy or mandatory busywork.

## Scoped design and investigation

- #449: provisional replacement of underused mana potions with out-of-combat bandages. Inspect existing healing/retreat/recovery, demand, real inventory and paid commerce before deciding numbers or implementing. Not a finalized specification.
- #460: unresolved ambient soundtrack volume handoff diagnostic. #461 added diagnostics; #480 replaced the trio. Run the existing focused soundtrack test on current main before any production fix; do not equate replacement tracks or lean CI with resolution.

## V.005 release acceptance (#294)

Central manual gameplay and visual checklist, including all transferred acceptance from #445, #465–#467, #475–#476 and #482/#484. Verify current-main physical shop, dawn/reload, Surveyor's Plan, furniture/stairs, Tettel, LIVE selection/markers/rewards, portraits/legacy fallback, music, replay and real-device performance. #494 owns detailed HQ visual cutover acceptance. Record reproducible issues separately; do not leave completed implementation issues open solely for centralized acceptance. A green CI is not human acceptance.

## Ideas / icebox — no implementation authorization

- #447: optional paid Galvik's Inn/guest house and possible relationships.
- #448: exploratory fishing, Tettel progression and rare cosmetic rewards. Meaningful fishing integration remains open; fish award Galvik XP. Tettel gains no fishing XP.
- Longer-term save/roster/event/recording growth, validation latency and dependency cleanup: open a focused task when measured evidence justifies it.
- Additional floors, T3, new monsters, employee types, topology, broader lore and the 100-floor ambition remain uncommitted.

## Verification and issue lifecycle

Follow [AGENTS.md](../AGENTS.md) and [CI policy](CI_POLICY.md). Use targeted unit/browser checks and short matched comparisons first; long campaigns only for a concrete balance question or owner request. Preserve exact case identities and distinguish automated, browser and human acceptance. No migrations, fabricated rewards, parallel simulation, disabled tests or permanent CI expansion.

Use `Closes #N` for fully delivered standalone implementation issues and `Refs #N` for partial work, epics, standing quality trackers, diagnostics and acceptance. Transfer remaining manual checks to #294 explicitly before closing an implementation issue; preserve meaningful evidence and reopen/file a focused defect if reproduced. Keep active docs and linked issue bodies current in the same PR. Do not close an epic until its release gates are satisfied.

### Reusable focused diagnostics

- Movement: `node --experimental-strip-types tools/analysis/dungeon-movement-audit.mjs` (default seeds 7351, 42, 2026, 9321, 2400 ticks each; optional seed/tick arguments and DSM_MOVEMENT_TRACE=1). Counts are observations, not proof of pathological behavior.
- Ordinary combat: `node --experimental-strip-types tools/analysis/ordinary-combat-party-pacing.mjs 7351 1,4,8`; use the existing focused production comparison workflow, matched actor inputs and natural 60-Hz outcomes. Observation horizons are not runtime caps.
- Use the existing manual Full browser regression, smallest relevant scope, for known browser gaps. See #460 and #294.
- [Gameplay loop audit](GAMEPLAY_LOOP_AUDIT.md) and [pre-reconciliation roadmap](https://github.com/testlearnernord/Dungeon-Shop-Master/blob/bf11085470d3c972c3c93c56161c452826d5453e/docs/ROADMAP.md) retain historical measurement methods, tuning hypotheses and old candidate plans; they are evidence, not execution instructions.

**Current HQ appearance checkpoint (2026-12-11):** Human-only roster #541 merged (34 active, 30 archived); #546 established H027/H030/H038/H042, H042 provisionally accepted. #548 merged and deployed; owner provisionally accepted H038, both female collars substantially improved with one residual facet. Four neutral pilots frozen. Owner requires [shared facial expression foundation](HQ_HERO_FACIAL_EXPRESSIONS.md) before the remaining 30 identities. Extended #549 Lab candidate: seven emotion presets and blink companions, twenty bilateral controls, bounded mixing, clearance diagnostics, anchored brows/lashes/beard, synchronized jaw, and a pure committed-event projector. Both #549 exact-head gates passed and merged (`2f3d944`); owner approved the facial direction and requested expansion on 2026-12-11. [Four-pilot workflow](HQ_HERO_PORTRAIT_WORKFLOW.md) and [30-portrait individual inventory](HQ_HERO_PORTRAIT_INVENTORY.md) gate future roster work. Next: four-pilot expression acceptance and targeted corrections, then roughly six individually briefed humans per coherent batch, then shared production event adapters and performance/cross-surface gates. Remaining models unchanged; art, skin detail, runtime integration and hardware performance remain open.

**HQ animation/face contract:** The #549 Lab candidate also defines facial and attention policies for all 33 current semantic actions, procedural speaker/listener articulation, posed world-point gaze and clip playback. Before production cutover, connect real dialogue roles/targets and action timing, blend action acting with committed-event emotion, check every semantic action and representative clip/rig variants, and address out-of-range attention with bounded head/body steering. See [facial expression contract](HQ_HERO_FACIAL_EXPRESSIONS.md).

**Current production candidate:** [Batch I](HQ_HERO_PRODUCTION_BATCH_01.md) adds H028/H034/H044/H050/H053/H058 to the four reference pilots in the Lab. Ten candidates, four neutral references previously accepted; six new candidates require technical and individual art review. Owner subsequently requested all 30 candidates in one coherent implementation pass; [full roster](HQ_HERO_PRODUCTION_FULL_ROSTER.md) adds the remaining 24 provisional identities, including mature, asymmetric and covered portraits. All 30 new candidates remain visually unapproved. No production face cutover yet.

**Equipment visual overhaul — FROZEN indefinitely (owner direction 2026-12-11).** Preserve current shop item and wearable equipment, including painted shoes/trousers and armor, as acknowledged visual debt. No cosmetic equipment remodeling/material upgrades or new clothing meshes until explicitly reopened; critical functional regressions remain eligible for targeted fixes. Not a blocker for character art and runtime facial integration. Existing equipment work/acceptance is partial, not completed by this freeze.


### 2026-12-11 HQ runtime checkpoint

Owner provisionally accepted all 34 human Lab faces. CI optimization #551 merged after both exact-head gates passed. Next: shared anatomical runtime staging, then full six-shard roster regression, Shop/Live Dungeon/combat/replay surface verification, real-device performance and default cutover. No cosmetic equipment work. See [runtime integration ledger](HQ_HERO_RUNTIME_INTEGRATION.md).


### 2026-12-12 HQ loading checkpoint

#553 and #554 merged; all 34 offline anatomy payloads generated and required browser shop gate used baked data. Body/gear stage is the next measured bottleneck. Candidate parallel template preparation, menu transport warmup, bounded cross-scene bytes and one dormant selected-detail actor; measure the subphases before changing rendering or animation quality. See [runtime ledger](HQ_HERO_RUNTIME_INTEGRATION.md).


### LIVE multi-actor checkpoint

Owner reports Shop performance good and requests multiple concurrent HQ heroes in LIVE Dungeon. Candidate bounded floor/party roster (8 residents, 2 pending); selection no longer controls the sole high-quality actor. Preserve fog, combat and special-action handoffs, legacy fallback. See [runtime ledger](HQ_HERO_RUNTIME_INTEGRATION.md).


### Portrait headwear correction

Owner requested review and improvement of all ten active covered portraits after successful LIVE multi-actor test. Independent cloth module, individualized hood aperture/rear volume, wraps and hat. See [headwear audit](HQ_HERO_HEADWEAR_AUDIT.md); rendered acceptance pending.


Owner confirms #558 clipping correction; six true hoods require second silhouette pass (open neck, side drape, crown and nape). Do not reopen unrelated hair/gear art. New candidate retains mandatory fitted hair clearance and headwear evidence gates; visual acceptance remains pending.


Living Heroes V1 candidate after #559: real shop facts, personality expression calibration, actual displayed customer speech and paused dialog facial clock, destination attention, non-gait LIVE idle facial clock and replay-safe absolute samples. No gameplay or save changes, equipment remains frozen. Next: cross-surface acceptance, explicit observed dungeon/encounter emotion facts, bounded head steering and missing functional clips; no default activation before final gates.


Living Heroes V2 candidate: real linked Head tracking, observed contacts, dungeon and combat emotional awareness, live saved traits and replay-terminal settlement. No body/AI/save changes. Next full cross-surface validation, outstanding semantic clips and default-cutover review; equipment remains frozen.


HQ Animation Completion candidate: seven missing semantic slots now selectable (one source repair, six derived motions), unknown melee intentionally unsupported. Actual combat and remains adapters connected; chest candidate remains review-only. Complete technical gates and manual art checks before HQ RC; no gear thaw.


**HQ RC checkpoint (2026-12-13):** #562 exact-head gates passed and merged (`2fc5bb6`). [Release-candidate audit](HQ_HERO_RELEASE_CANDIDATE.md) records actual surface coverage and open gates. Full roster matrix and real LIVE floor/arena saved-fixture test are explicitly scoped to RC; no default activation. Historical exploration, table miniatures, real-device and owner art acceptance remain open. No equipment thaw.


**Owner override (2026-12-13):** Hero Memory & Relationships #566 frozen indefinitely, not next after HQ. #563 merged 82ddff6 with all 34 identities and both real LIVE tests green. Immediate priority extreme CI reduction: ordinary PR TypeScript, the curated unit suite and the menu smoke suite; all HQ/RC/roster/headwear/scheduled checks manual. Actual Pages deployment retains baked build/verification. #564/#565 remain outstanding, no new gameplay epic authorized. See CI_POLICY.md.

**Owner stop decision (2026-12-13):** finish only #564 historical exploration and #565 Galvik's Table in that order, then CUT / pause HQ development. No automatic follow-on features, no automatic Hero Memory, no equipment thaw. Technical/visual acceptance and default-mode decision are not silently implied; report unresolved items and wait for owner direction.

**HQ final implementation candidate (2026-12-13):** #569 merged 225a4b6 (lean CI green, manual archive verification pending); #565 tabletop uses shared shop HQ templates, bounded three residents/one pending, close-range static LOD without head morphs, correctly scaled local equipment, legacy overflow and combat/search/portal, teardown away/floor/arena/sleep. Targeted `hq-table` manual evidence pending. After this candidate merges, stop active HQ development as instructed. No default anatomy activation, no new features, no Hero Memory or equipment thaw. Remaining visual/performance decisions require owner direction.
