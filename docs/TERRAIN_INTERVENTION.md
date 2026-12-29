# Galvik world brushes — Alpha v63

## Owner intent
Observation remains the primary experience; interventions are optional, local,
readable and consequential. Do not design a room whose only solution is a
player spell. The player's mouse acts on the actual world rather than a second
modal HUD. All valid casts emit a local animation and mixer-controlled sound;
denied casts neither spend mana nor generate a successful effect.

| Floor | Brush | Left click | Right click |
| --- | --- | --- | --- |
| 01 Forgotten Catacombs | Wallshaper | Destroy a dividing wall or authored seal (20) | Raise wall (10) |
| 02 Flooded Halls | Tideweaver | Dry → shallow → deep (5 per step) | Deep → shallow → dry (5 per step) |
| 03 Lantern Galleries | Lightweaver | Kindle local source (10) | Extinguish selected source (5) |

Wallshaper requires Galvik level 2, Tideweaver level 5 and Lightweaver level 6 (Dev Mode bypasses these gates). Locked tools and direct command paths share the same eligibility check. Mana costs are proposals for playtesting, not final balance. The cursor predicts
each action through the same command that commits it. Time freeze remains free;
stationary clicks cast, drag orbits, and returning to observation resumes time.
Selecting a brush uses the full divine map without closing the inspected dossier.
The pending spell effect uses presentation time, even while the world is paused.
The old timed Ebb/Lumen helpers remain internal regression fixtures; they are
not accessible from the new dock. Dredge is removed, including its saved state.

## Floors and meaningful choices

### Floor 02 — Flooded Halls

Four chambers from six basin templates are placed deterministically in the
mirrored plan. Dry bank routes remain passable from the start, and the short
drowned sluice can be opened locally. All authored features have a reachable
starting route. The water mask, slowness and impassability use the real grid.

| Template | Footprint and water identity | Example intervention |
| --- | --- | --- |
| Cistern | Deep basin, shallow service lane, raised side wings | Open a narrow way through; isolate a flank |
| Ford | Segmented shallows and deep center, narrow wings | Adjust a crossing between banks |
| Causeway | Dry cross, wet corners, axial alcoves | Deepen a flank while leaving the central route |
| Spillway | Wet transverse channel plus wing pockets | Reduce depth and open a faster crossing |
| Pump-house | Split pools and widened machinery recesses | Manipulate the dry central operating lane |
| Sunken vault | Dry center, descending perimeter and submerged recesses | Change the approach to treasure |

Water depth one slows ordinary hero and monster traversal, not the existing
60-Hz combat stage. Water and light can be edited throughout a fight. Water has no arena modifier. Depth two is impassable. Normal chest loot belongs to the actual hero. Water editing neither spawns ore
nor transfers materials to the cellar pond. Fishing does not award forge ore. Water shader, wet stone, waterline marks, piers,
bronze grates and chains are an initial visual treatment.

### Floor 03 — Lantern Galleries

Six authored chambers with actual different footprints and a connected
route graph: Lantern Court (entrance), Candle Chapel (lit refuge), Blind
Gallery (short dark middle approach), Watchers' Hall (right branch), Whispering
Crypt (left detour), Black Sanctum (descent). Seed mirrors the map.
The alternate perimeter route is lit without player input. Light sources
are local, illuminate within three reachable steps, and do not cross walls.
Light changes current hero and monster sight and known path cost; it can
reveal a danger to a hero *or* a hero to an enemy. Darkness is physical
dim lighting, not a second black tile material. Stone pillars, brass details,
funerary reliefs, candles and source motes distinguish gallery rooms.
The player can add or extinguish sources locally without global illumination.
Cool ambient fill (0.32) contrasts with warm connected lantern pools. The LIVE
encounter list shows the light condition and recovery effect. Each combat
batch samples current illumination at the encounter tile. Heroes in darkness
take six extra 60 Hz ticks (0.10 s) to finish melee recovery or an offensive
cast after release. Light restores normal timing at the next batch, including
an ongoing recovery. Damage, contact timing, healing and monster actions stay
unchanged. The motor still uses the original arena geometry. Saved fights resume
from committed state and terrain. Recordings show committed frames, with no
separate light timeline. The value is provisional.
Actual connected source coverage groups instanced stone and floor meshes by
their nearest (at most three) local lights; no warm spill crosses closed walls.
Brass lantern cages identify the source itself. The compact brush hint stays
above the bottom dock, leaving the world under the pointer unobstructed.

## State and invariants
- `terrainIntervention.ts` owns the pure preview/commit result; `GameStore`
  is the actual mutation boundary. Save v62 stores sorted per-floor overrides. Rejected Dredge and chest
  salvage coordinates are removed. No v61 migration.
- `dungeonWalkable` and the connected navigation graph give depth two and
  walls the same blocking semantics. Protect stairs, authored seals, relics,
  occupied tiles, monster homes, resident paths and corpse recovery. Floor 01
  currently also protects visited passages and known ongoing pursuits to avoid
  invalidating historical positional records. Wall breaking is restricted to
  actual dividing walls or authored seals; do not mine arbitrary bedrock.
- Active fights no longer lock the floor. All three brushes retain the normal
  tile, occupancy, connectivity and mana rules, including directly at contact
  (light and shallow water). Never replace the committed 60-Hz arena options,
  actors, clock or recordings on a cast. The strict checkpoint validator uses
  the existing arrival terrain snapshot to reconstruct the original formation.
  Retreat still requires a genuine current cardinal map exit, so Galvik can
  open or close routes while the arena runs. A finished tape retains arrival
  terrain unless its real retreat uses a newly passable tile; that tape shows
  settlement terrain. No new schema or per-cast replay timeline.
- Local light keeps conservative base-history visibility and does not fabricate
  remembered cells. Archive records snapshot geometry; no per-cast replay
  timeline yet.
- The existing table uses the same terrain state and masks; its miniature
  visual decorations are not a full duplicate of the new full-size art.
- Six distinct action cues use the game's existing SFX mixer; the five new
  cues are procedural and require listening acceptance. Geometry changes
  currently rebuild the overview scene; rapid brush response and effect overlap
  require real-device performance review.

## Acceptance and follow-ups
Run strict save round-trip, route-safe edits, protected/occupied tile checks,
64+ seeded original path checks, mana/no-op checks, actual left and right pointer
tests, and the common dungeon tests. Inspect both floor views from overview
and low oblique camera; verify no modal/side rail appears, cast feedback is
clear, lighting remains readable and water depth is distinguishable. Listen
to every cue in the existing mixer and test repeated clicks, freeze and
resume. Gate final quality on owner testing, not green unit tests alone.
Merchant equipment preparation, new enemy ecology, deeper reward and
template variations, additional floor design remain separately tracked.
