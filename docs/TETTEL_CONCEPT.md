# Tettel · Concept art (December 2026)

![Tettel, Galvik's cellar assistant](assets/tettel-concept.webp)

**Visual reference concept approved by the project owner on December 2, 2026.** This file is a reduced WebP preview of the original generated illustration (original filename: `tettel_der_schräge_kellergehilfe.png`, 1448 × 1086 pixels). The preview is **not the original full-resolution Tripo input** and **not a playable 3D mesh**.

## Character design

- **Silhouette:** bent, gaunt humanoid cellar dweller; long arms, large dexterous hands, broad bare feet; anatomically related to the existing Ghoul
- **Face:** curious yellowish eyes, crooked wide grin, unkempt pale hair; unsettling but not aggressive
- **Clothing:** patched leather apron, rust-red rags, leather bindings, keys and work pouches
- **Palette:** off-white bone, dirty leather brown, rust red and muted brass accents
- **Role:** Galvik's eccentric cellar resident and employee; restocking and cashier work instead of combat

## Original production guidance

Use a single isolated full-body image without labels or panels for image-to-3D generation, **not** the entire concept sheet. Consider reach and hand placement for Idle, Walk, Carry Walk, Pick Up, Restock/Place, Cashier Idle and Cashier Interact. The Ghoul's proportions and art style are visual references, not proof of reusable geometry.

**Current status:** The concept, textured model, rig and first physical shop integration are implemented. The original notes above are retained as design provenance. Work animation polish remains subject to visual acceptance; no gameplay authority changes are part of this document.

## First real Tettel 3D shop visual

Owner-provided `assets/tripo/source/tripo_convert_eacb9990-b07c-4509-af44-a55dada97868.glb`: 36,918 triangles, 66 Mixamo-style bones, 11 source animation clips. `assets/tripo/tettel.manifest.json` documents actual clip indices and accepted/rejected candidates. The original source is preserved, and the predev/prebuild pipeline copies it byte-for-byte to `public/assets/models/tettel-tripo.glb`; `tettelVisual.ts` reads only the selected idle/walk in the physical shop. The pickup/restock and greeting clips are not yet bound to physical service events. The built-in peaceful Ghoul rendering path remains fallback-only.

Manual acceptance is still required: verify shop scale, apron clipping, facial appearance, walk loop/foot sliding and appropriate idle. No employee AI, movement, inventory, checkout or save changes are involved.

### V1 shop-visual acceptance criteria

- **Height:** `TETTEL_VISUAL_HEIGHT=1.65` metres, normalized to the source mesh bounds, while the 3D employee label floats 0.20m above the head. This affects *only* rendering, not the 0.30m employee route/collision radius.
- **Idle:** Tripo clip #9 causes hand-to-face proximity (source animation is unsuitable as a full loop). The shop instead uses a quiet 0–0.6-second segment of clip #1, whose arms stay low. A close-range browser review must still verify the seam and the apron.
- **Walk:** Tripo source clip #6 is the owner-approved quirky gait; keep its original 3.958-second motion first. Foot contacts and potential sliding relative to the real 1.47m/s shop movement must be checked visually before changing clip playback speed.
- **Apron:** The source contains one skinned mesh, not a separately simulated cloth object. Animation curation can avoid severe penetrations, but cannot repair painted skinning or cloth physics; any remaining defect requires a model/weight edit rather than more motion prompts.
- **Browser:** The real shop smoke now reports `tripoStatus`, `tripoError`, rig count, and normalized visual height. It cannot certify collision-free skinning from a still image; owner visual approval remains open.

## Animation polish V2 (presentation-only)

- `src/game/tettelMotion.ts` defines deterministic, read-only authored clip sampling. Idle clip #1 uses a **2.8-second eased forward/backward pulse** inside its original safe 0–0.6 second segment, removing the visible hard snap every 0.6 seconds without inventing motion. Clip #9 (raised hands) remains excluded.
- The approved walking clip #6 now follows **actual interpolated travel distance** rather than a free-running render-time timer. Calibrated to the previous nominal 1.47 m/s cadence, with movement pauses freezing gait and gross teleports ignored. The underlying route, travel speed and worker decisions remain untouched.
- A single one-shot gesture from pickup/restock clip #0 runs when Tettel actually arrives and begins **collect** or **deliver** at a physical storage/shelf dock. Collect samples an initial bending segment, deliver a later placing segment. Once the first 1.1 seconds pass, he returns to the calm idle and does not replay the gesture on every frame of a longer service.
- Transitions use gentler Babylon blending; the oversized name label has been reduced for his 1.65m model. Rejected Tripo cashier/coin prompts remain archived. V3 provides an independent, short procedural cashier reach that is purely visual and does not control checkout.
- Remaining visual review: actual apron skinning, finger-to-prop offsets, foot contact and gesture cutpoints. These cannot be certified by numerical tests alone.

### PR #458 Copilot review corrections

- Rendering no longer hard-rejects valid >0.30 m travel at low frame rates: the allowed distance is computed from elapsed committed worker ticks, the real 1.47 m/s employee speed and the 50 ms world tick. Render discontinuities remain rejected.
- Gait distance persists when movement is briefly blocked and resumes at its prior stride phase. An explicit visual reset still clears the accumulator.
- The one-shot restock animation derives its age from the saved `readySince` tick and the current committed world clock. Reloading a partially completed long delivery does not replay an expired placement. `serviceIdentity` includes the slot, phase and saved start tick for diagnostics.

## Tettel procedural arm animation V3

The owner-approved Tripo source remains untouched. The physical shop overlays **two-bone procedural arm targeting** on the sampled original clips. Compact supplies (herbs, bread and potions) use a single-hand carry pose; larger gear uses two outward-separated grips. The familiar walk continues to animate the lower body, and the original cargo GLB remains at its actual visual scale. A **two-beat cashier exchange** presents a right-hand receipt of payment followed by a left-hand return of change or a receipt, driven entirely from the saved `cashierReadySince` timer. Hand fingers slightly curl during holding and payment; without a real coin prop, this remains a stylized transaction rather than a physical currency transfer. Occasional deterministic, visual-only scratching near the left ear and subtle head turns bring the otherwise quiet idle to life. The scratch uses two distinct head-relative targets: the wrist stays outside the scalp and the fingers turn inward to approach the hair. In the owner GLB rest geometry, the old wrist x~.150 nearly intersected the head-weighted mesh's x~.145 outer edge; its new x~.283 target leaves roughly .138 source units for the hand itself. The source rig and all gameplay behavior remain untouched. No new animation export, Blender dependency, save shape, AI behavior, economy or inventory mutation is introduced. The optional pose overlay uses the real Mixamo arm/hand rig and never replaces the character if a joint is missing.

Visual acceptance remains open: verify right-hand placement on compact goods, two-handed spacing for armor/weapons, cheek/ear clearance during scratching, and apron skinning in the real shop. Actual item shapes and dimensions vary, so these curated grip poses are not full mesh-driven hand IK. The animations do not implement a physical coin transfer or a full cloth-simulation fix.

The visual loader now crossfades between distinct authored clips using the already established Tripo boss blending approach, then applies the arm correction to the resulting sampled rig. The old clip is released once the 0.18-second transition completes. This avoids abrupt joints on walk/idle/work switches without changing the saved movement state.

#### Procedural rig review corrections

The imported `Armature` root, not the higher-level scale pivot, now defines all authored hand targets and elbow poles. Targeting converts movement vectors through the full inverse parent matrix to preserve Babylon's glTF mirrored coordinate transform. The cashier presentation clock keeps advancing the underlying safe idle during the saved transaction. Carrying is suspended only for the brief authored placement gesture; on multi-unit shelf jobs the pose resumes while stock is still physically carried. The original source GLB and gameplay state remain unchanged.

## Tettel V5: actual palm orientation and contextual quiet gestures

- **Scratch:** The head-relative targets now place the wrist below and outside the hair while extending the fingers diagonally *along* the scalp. Source GLB finger joints define a real palm plane using Index1, Pinky1 and Middle1; its computed wrist roll faces that palm inward, preventing the old outward-facing greeting. The amount is blended with the original scratch envelope rather than flipping at the gesture's peak. A new measured-rig regression checks the normal direction in addition to the earlier head clearance. Visual acceptance is still required: skinned finger tips and the moving head may differ from the bind pose.
- **Quiet idle variants:** One mutually exclusive gesture per 27-second visual cycle, alternating a rare scratch, a restrained one-hand apron tug and a small finger fidget. Arm and finger overlays are sampled from existing joints; no new animation clips, particles, NPC behavior or save fields.
- **Attention:** The employee can glance slightly toward the nearest physically present shop visitor *in front of him*, based only on the committed `shopTraffic.actors` positions. The head yaw is clamped and smoothed; characters behind or more than 3.5m away are ignored. This is purely a read-only presentation cue, not awareness, perception, interaction or customer AI.
- **Unchanged:** Tripo GLB, authored walk, existing item-size-specific carry, cashier service timing, shop economy and employee routing. Remaining hand-object attachment precision and close-up physical visual validation are separate acceptance items.


## Tettel V6: palm-up cargo and live player/visitor attention

- **Carry:** The existing 66-joint Mixamo rig now pitches active hand fingers **forward over the real carried prop** before orienting the measured palm normal **toward world UP**. The previously accepted one-handed compact cargo and separated two-handed equipment handling remain intact. This is post-sample visual-only hand posing: the original authored walk, service timers, inventory and GLB remain untouched; final prop contact needs in-game review.
- **Look-at:** The same pure attention projection considers saved shop visitors and the actual `player-camera` position, preferring the player only when roughly as close as a hero. No targeting through floors, behind the worker or from spectator cameras. Head yaw is now visible (capped to 0.34 rad), includes pitch and interpolates smoothly; gaze remains a presentation effect rather than employee perception or decision making.
- **Diagnostics:** `lookYaw`, `lookPitch`, and `lookTargetKind` on the existing employee root support browser diagnosis without introducing save fields.
- **Regression:** Unit tests cover player/hero preference, invalid/off-floor positions, bounded turning, the source rig's finger direction, palm orientation and the mirrored Babylon transform. Browser visual acceptance for Tettel's actual palms, head direction and small-item contact remains open.


## Tettel V7: world-axis neck turning and palm-side correction

Owner playtest screenshots proved two earlier V6 limitations despite passing build checks: an intended left/right gaze visibly rolled the head sideways, and the head-scratch still exposed the open palm outward like a greeting. Both originated in rig-axis assumptions, not employee AI.

- **Head/neck:** Attention pitch from a higher player is subtracted from the original downward-positive nod (a positive world-right rotation would otherwise look downward). Rather than using `Quaternion.RotationYawPitchRoll` in the imported Head's tilted local basis, V7 applies true **world-vertical yaw** and a separate horizontal pitch axis through the full parent transform. A reflected glTF ancestor reverses axial-vector parity, now explicitly handled. The turn is distributed across `mixamorig:Neck` and `mixamorig:Head`, preserving the hunched shape while making tracking readable (up to 0.52 rad target yaw). The existing player/hero proximity and floor guards remain the authority for presentation look targets.
- **Scratch and carry:** Source-GLB knuckle geometry identifies **different anatomical signs for each hand**: the left-hand index-to-pinky cross indicates the back of the hand, but the right-hand cross already indicates the palm. V7 corrects the sign per hand and separately accounts for mirrored glTF ancestry. The left scratch palm turns toward the scalp; the right hand remains correctly palm-up when holding a loaf, and both hands remain anatomically correct for larger goods.
- **Tests:** Pure geometry regressions verify reflected-parent yaw produces an actual horizontal head turn with no tilt, and that real source knuckle positions yield the anatomical palm side. Both focused Tettel suites are now part of the existing compact core CI job; no additional CI jobs or gameplay authority changes.

Visual acceptance of head movement and scratch contact remains pending physical in-game inspection; passing numerical tests alone cannot certify Tettel's skinned mesh.


## Tettel V8: symmetrical gaze and rear-upper scalp scratching

The owner verified genuine player eye contact and the improved anatomical palm, but observed unequal visible left/right turn limits and scratching too far forward near the face. The original source GLB confirms that the safe idle introduces about five degrees of facial yaw relative to the body *before* any look-at. V8 therefore measures the current head facing from the bind-calibrated face-forward vector and compensates that authored neutral **only during actual player/hero gaze**. Equal physical gaze angles now resolve around the body-forward axis. The quiet authored idle remains unchanged when Tettel is unattended. The attention presence and correction fade smoothly together; head and neck still share the existing world-space yaw/pitch controller.

The scratch wrist is raised and moved behind the temple to the upper side/back hair. Fingertip targets sit closer to the scalp while remaining inward of the wrist. The calibrated scalp offsets are stored in Head-local coordinates from the **original bind transform**, then applied using the animated Head transform. The hand and palm therefore follow a turning head rather than remaining fixed in body-space. The established anatomical palm, carrying, cashier service, saved employee AI and original source GLB are unchanged. Physical mesh contact remains subject to visual playtest acceptance.
