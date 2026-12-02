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

Owner-provided `assets/tripo/source/tripo_convert_eacb9990-b07c-4509-af44-a55dada97868.glb`: 36,918 triangles, 66 Mixamo-style bones, 11 source animation clips. `assets/tripo/tettel.manifest.json` documents actual clip indices and accepted/rejected candidates. The original source is preserved, and Vite bundles it once using `?url`; `tettelVisual.ts` reads only the selected idle/walk in the physical shop. The pickup/restock and greeting clips are not yet bound to physical service events. The built-in peaceful Ghoul rendering path remains fallback-only.

Manual acceptance is still required: verify shop scale, apron clipping, facial appearance, walk loop/foot sliding and appropriate idle. No employee AI, movement, inventory, checkout or save changes are involved.
