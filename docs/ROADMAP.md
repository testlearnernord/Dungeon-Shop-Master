# Active roadmap — V.005 ALPHA

Strict campaign schema: v55. Reconciled on 2026-12-05 against main bf11085 after #486 and the two HQ source uploads. This is the current work index, not a feature announcement or chronological PR log. [Architecture](ARCHITECTURE.md) describes the runtime; [History](HISTORY.md) links prior evidence.

## Active epic — HQ Hero Visuals 2.0 (#487)

Owner-approved visual modernization, not a gameplay rewrite. Source male/female GLBs are on main. #488 is complete: 135 source clips, 270 offline body/clip candidates, focused structural and representative Babylon playback gates passed. #489 has completed all 135 source dispositions (37 selected draft clips); the compact-library generator is merged (#502; required CI passed, manual browser gate reported green by the owner). Equipped grip and missing semantic fallbacks/replacements remain open. #490's shared Babylon scene asset owner and independent actor factory merged (#503; CI and compact browser run 47538490898 passed). Stable authored identity, manifest-backed semantic selection and caller-clocked pose/transition control merged (#504; required CI and manual run 47539043032 passed). Physical calibration and shared animated socket math merged (#505; CI and manual run 47540279955 passed). Isolated Vite preview deployment, validated draft manifest and cache-safe Pages paths merged (#506; CI and manual run 47541081421 passed). Wearable weapons merged (#507; CI and manual run 47541975974 passed), including eight independent weapon GLBs and class/tier swaps on both rigs. Shared presentation merged (#508; CI and manual run 47542859798 passed), including horizontal root compensation and 962 independently sampled ground envelopes. Ground clearance and first opt-in shop bridge merged (#509; required CI and manual run 47545043117 passed). Small merchandise carry merged (#510; required CI and manual run 47546572377 passed), borrowing existing stock meshes with temporary occupied-hand suppression. Skinned clothing and T1/T2 vest surfaces merged (#511; CI and manual run 47548315011 passed). Inspected screenshots reveal rough garment hems and bare feet. Playable isolated HQ shop and boot coverage merged (#512; required CI and manual run 47549613094 passed). First shared combat arena integration merged (#513; required CI 47554604354 and manual run 47554642509 passed), with committed-phase cues and legacy fallback for unapproved spear, backward movement, roll and physical grapple. Selected LIVE floor/lead detail merged (#514; required CI 47557424873 and manual 47557536601 passed), bounded to one active HQ actor per map scene. Next candidate releases the map rig while an exclusive combat arena is open and adds actual isolated LIVE viewer selection/floor-switch/close checks, warm resource counts and headless cadence diagnostics. Neutral overview, companions, loot/portal interactions, historical identity gaps and diorama remain legacy. No production activation; full encounter/replay art acceptance is pending. Pickup reach, large/multiple goods, buyback and failures retain legacy. Final garment seams, visual fit and normal-use deployment remain pending. Actual production activation, posed ground and root motion, wearable mesh/clothing fit, spear repair and surface migration remain open. Compact draft binaries remain external staging, not a production whitelist or artistic acceptance. Follow the dependency order in #487: #488 rig/clip audit and consolidation (merged #496) → #489 visual curation → #490 shared factory → #491 shop, #492 combat/Lab/replay, #493 LIVE/table/remaining surfaces → #494 cutover, performance and acceptance. Preserve one shared visual owner, stable identity, existing assets, physical gameplay, simulation, save contract and lightweight overview. Do not silently add heavy continuous arena rendering to the abstract map. Each child records branch/PR/head, evidence, blockers and next action. No legacy cutover until the relevant gates pass.

## Ongoing gameplay quality — Living Dungeon (#428)

A permanent cross-cutting track, not an unconditional P0 blocker. Critical reproducible expedition stalls, broken gameplay contracts or conservation failures take immediate priority; other approved work may proceed in parallel.

- Delivered: #430–#434 movement and combat tuning; #441 novice initiative; #443 physical retreat/persistent pack damage; #444 observed bounded shop retries (full strategic utility remains shadow-only); #446/#462 depleted-route recovery, elapsed renewal and independent stair intentions; #457/#477 bounded entrapment/evasion; #486 physical retreat settlement continuity, actual sight-based exploration and observed-landmark re-survey. Do not reopen these as unimplemented tasks.
- Next: use current-main causal traces of stationary/no-XP spans, remaining reversals, actual threat/route/party decisions and resupply; distinguish legitimate caution/waiting from a defect. Reassess combat pacing and role/gear leverage only when evidence warrants it. Preserve real LOS, voluntary strategies, natural combat and one 60-Hz motor.
- #486 intermediate matched campaign evidence showed greatly reduced immediate same-pack recontact and repeated reversals but weaker novice progression and more stationary intervals in one candidate. The final re-survey follow-up is merged; do not present intermediate candidate metrics as final main results. See #428/#486 and their linked audit runs.
- #445 and #475 implementation issues are closed. Exact original owner save was unavailable. Manual acceptance is consolidated in #294; reproduce any remaining defect before further changes.

## Merchant gameplay and progression (#376)

Develop meaningful player agency while Tettel performs normal service, actual commerce and reinvestment, demand/stock/liquidity/debt, T2 saturation, used-gear circulation, discovery progression and existing employee service reliability. Compare short representative campaigns where useful; scripted storefronts are not physical browser service or human play. Design new mechanics before committing. No arbitrary durability, free rewards, duplicate economy or mandatory busywork.

## Scoped design and investigation

- #449: provisional replacement of underused mana potions with out-of-combat bandages. Inspect existing healing/retreat/recovery, demand, real inventory and paid commerce before deciding numbers or implementing. Not a finalized specification.
- #460: unresolved ambient soundtrack volume handoff diagnostic. #461 added diagnostics; #480 replaced the trio. Run the existing focused soundtrack test on current main before any production fix; do not equate replacement tracks or lean CI with resolution.

## V.005 release acceptance (#294)

Central manual gameplay and visual checklist, including all transferred acceptance from #445, #465–#467, #475–#476 and #482/#484. Verify current-main physical shop, dawn/reload, Surveyor's Plan, furniture/stairs, Tettel, LIVE selection/markers/rewards, portraits/legacy fallback, music, replay and real-device performance. #494 owns detailed HQ visual cutover acceptance. Record reproducible issues separately; do not leave completed implementation issues open solely for centralized acceptance. A green CI is not human acceptance.

## Ideas / icebox — no implementation authorization

- #447: optional paid Galvik's Inn/guest house and possible relationships.
- #448: exploratory fishing, Tettel progression and rare cosmetic rewards. Meaningful fishing integration remains open; fish-for-XP is not approved.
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
