# HQ facial expressions — shared development contract

Status: PARTIAL / first Lab candidate. Owner decision on 2026-12-11 after deployed #548: H038 provisionally accepted; female neck-to-chest shading nearly corrected, one small polygonal spot remains. All four neutral pilots (H027/H030/H038/H042) are now the protected reference set. The owner explicitly requests meaningful sadness, anger, shock and other emotions before the remaining 30 human identities. Neutral identity, skin, groom, rig and animation contracts must not change as a side effect of expression work.

## First implementation block

- Existing licensed blink, smile, jaw-open and independently aimed eye spheres remain the neutral/manual baseline. No changes to the pinned CC0 source asset bytes.
- `hqHeroFacialExpressions.ts` defines 12 FACS-inspired action parameters: inner/outer brow raise, brow lowering/contraction, lid widen/squint, cheek raise, mouth frown/stretch, lip press, nasal wrinkle, licensed smile and jaw opening. The ten new procedural fields are artist-authored source-space deltas, not downloaded certified FACS targets. Per-body measured eye and mouth landmarks anchor the fields; differential identity mapping preserves the individually sculpted face.
- Seven composite morph targets (happy, sad, angry, surprised, fear, pain, disgust) are compiled per fitted identity. Total head, brow and relevant facial-detail targets: ten, including the three existing manual targets. The existing actual triangle/barycentric anchors transfer each composite to brow hairs, lash strands and beard geometry; lower teeth and tongue use the matching existing jaw motion. Collar/bridge vertices and eye sphere geometry remain protected. No new scene objects per emotion.
- Independent gaze, automatic/manual blink and existing smile/open controls retain neutral behavior. One emotion active at a time; transition through neutral at nominal 0.22 seconds per direction, frame time bounded. Full blink takes priority over the emotion, temporarily attenuating the entire expression; portrait-specific resting lid/gaze offsets fade out as an emotion enters. The preset crossfades manual smile/open rather than adding unrestricted mouth shapes. This is a conservative first policy, not fully independent production facial muscles.
- Appearance Lab exposes neutral plus seven presets, intensity (0–1) and reset. The browser gate exercises actual head/brow movement, jaw synchronization, intensity, neutral reset and posed seam; captures each expression on all four pilots. Existing neutral, gaze, blink, mouth, groom and pose checks remain. No gameplay, save, production renderer or new Pages entry point.
- Triangle safety checks compare the incremental new field against the inherited smile/open baseline at sampled .25/.5/.75/1 intensities. Back off strength if area ratio <.35 or normal dot <.45. This does not guarantee absolute mesh quality, lip/teeth or iris occlusion, arbitrary mixed manual controls, nor artistic expression quality. Source preflight on unwarped female/male head data identified both usable fields and severe normal changes in inherited open/smile deltas; retain those as an explicit review risk rather than claiming the new incremental check certifies them.

## Lessons learned / requirements for the next block

1. Preserve the accepted neutral identity. Expressions are reversible offsets, not replacement portraits, skin recoloring or gameplay personality.
2. Deform actual skin, not merely brow hairs. Brow/lash/beard attachment needs the exact same target geometry and weight. Lower jaw, teeth and tongue must agree; verify lip seal, upper teeth visibility, blink and eye widening from multiple angles.
3. Signed fields and sampled landmarks beat arbitrary stacked warps. Review meaningful brow/corner/lid displacement, direction, silhouette and expression readability, not just target count or a nonzero delta. A technically safe small field can be visually inadequate; owner art review decides.
4. Keep time and authority separate: presentation emotions must eventually consume committed gameplay facts, not generate them. No HP, decisions, personality, economy, RNG or simulation changes from rendering.
5. Keep resource lifetime with existing preview owner. Do not construct new meshes or textures on every emotion change. Only the four pilots are authorized for the first review; no automatic expansion.
6. Existing #548 residual female collar facet is a nonblocking known defect. H038 static lip seal, groom/eye clipping during expressive motion and source mouth deformation remain visual review items.

## Roadmap / acceptance ledger

| Work | Status |
| --- | --- |
| Freeze four pilot neutral baselines, record #548 owner review | Implemented in docs |
| Shared first-pass recipe compiler, 7 presets, anchor propagation, Lab controls | Candidate implemented; CI and owner review pending |
| All four real-rig expression screenshots and reset/jaw checks | Browser regression pending |
| Visual tuning of emotions (especially sad/angry/fear), independent left/right action controls and safe corrective combinations | Open; follow-up after review |
| Full facial action library (roughly 20–30 controls), independent blink/eye widening, lip seal and natural transitions | Planned, not complete |
| Event-driven emotion projection in shop/combat/dungeon/replay, with priority/decay/personality modulation and perf budget | Planned; no campaign activation |
| Individual remaining 30 human portrait briefs and models | Blocked on shared facial expression visual review; see [portrait workflow](HQ_HERO_PORTRAIT_WORKFLOW.md) |

## Visual acceptance

Review all four pilots at matching camera/lighting in neutral and each expression, at close-up and actual gameplay scale. Observe eyebrows, eyelids, lips, mouth corners, teeth, beard and seam during entry/exit, manual blink, gaze, head motion and intensity changes. Verify distinct sadness, anger, fear, surprise, pain, happiness and disgust. Review screenshots and actual live Lab, not just green checks. Once first-pass emotions are accepted, add bilateral independent channels and corrective shapes only where required. No claim that all 34 portraits or production emotional behavior are ready.
