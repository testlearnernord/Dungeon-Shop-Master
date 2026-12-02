# Tettel · Konzeptart (Dezember 2026)

![Tettel, Galviks Kellergehilfe](assets/tettel-concept.webp)

**Visuelles Referenzkonzept, vom Projektinhaber am 2. Dezember 2026 bestätigt.** Die Datei ist eine verkleinerte WebP-Vorschau der generierten Originalillustration (Original: `tettel_der_schräge_kellergehilfe.png`, 1448 × 1086 Pixel). Das Bild ist **keine Tripo-Eingabedatei in voller Auflösung** und **kein bereits spielbares Mesh**.

## Charakterdesign

- **Silhouette:** gebeugter, hagerer, humanoider Kellerbewohner; lange Arme, große geschickte Hände, nackte breite Füße; anatomisch an den bisherigen Ghoul angelehnt
- **Gesicht:** gelblich blickende, neugierige Augen, schiefes breites Grinsen, wirre helle Haare; unheimlich, aber nicht aggressiv
- **Kleidung:** geflickte Lederschürze und rostrote Lumpen, Lederbänder, Schlüsselbund, Werkzeug- und Arbeitstaschen
- **Palette:** gebrochenes Knochenweiß, schmutziges Lederbraun, Rostrot und matte Messingdetails
- **Rolle:** Galviks eigenwilliger Kellerbewohner und Shop-Mitarbeiter; Kasse und Regalauffüllung statt Kampf

## Produktionshinweise

Für das spätere Tripo-Modell eine einzelne freigestellte Ganzkörperansicht ohne Text/Panelrahmen nutzen, **nicht** das gesamte Concept Sheet als Bild-zu-3D-Eingabe. Vor dem Rigging Arbeitsbewegungen und Handreichweite berücksichtigen: Idle, Walk, Carry Walk, Pick Up, Restock/Place, Cashier Idle und Cashier Interact. Proportionen und Artstyle des Ghouls dienen als Referenz, nicht als direkt wiederverwendbarer Mesh-Nachweis.

**Status:** visuelles Konzept freigegeben; Modell, Rig, Arbeitsanimationen und Integration stehen aus. Keine Änderungen an Tettels aktueller Spiellogik.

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
- Transitions use gentler Babylon blending; the oversized name label has been reduced for his 1.65m model. Failed carry/coin prompts remain archived and are **not** turned into automatic checkout or walking poses.
- Remaining visual review: actual apron skinning, finger-to-prop offsets, foot contact and gesture cutpoints. These cannot be certified by numerical tests alone.
