# Floor 01 – The Forgotten Catacombs (pilot)
Owner approved the six-room concept, optional Galvik, shop gear advantage, shared entrance and voluntary parties. Save migration explicitly waived. Simulation version 56; start a new campaign. Legacy Floor 01 remains available through generateLegacyFloorOne; active generateExpeditionLayout uses the authored 25x23 pilot. Floors 02–10 unchanged.

## This implementation slice
- Five accessible rooms (entrance, crypt, guardroom, treasury, descent) plus one reserved sealed room. Two independent ordinary paths to fixed stairs; no traps or boss. Three single-Ghoul renewable sites (one in crypt, two in guardroom), ordinary treasure chest; existing autonomous parties, equipment and farming/return rules.
- Protected entrance: monster path step/roaming/targeting/spawn excludes the sanctuary. No mandatory intervention.
- Monster renewal 3–5 minutes staggered, ordinary chest 10 minutes, shared committed clock. Preserve living monsters and occupied-site safety.
- Two authored wall seals and pure opening-preview function tested with actual BFS. Sealed chamber stays solid rock until authoritative world overlay integration. No player-facing power claims yet.
- No save migration. Existing legacy coordinate-dependent regression fixtures outside slim CI need rebaselining; do not treat them as new-layout tests.

## Remaining approved scope, NOT implemented by this slice
1. Persisted mutable geometry overlay with all AI/render/save/replay consumers using same effective map; Wallbreaker target validation and actual wall rendering, unique relic room, generic one-owner relic system; candidate Forgotten Crystal +25 max mana (real mana usage prerequisite).
2. Kill-attributed persistent monster XP, levels and reward scaling (#579); Divine Healing, Empower, Decoy; no costs/balance finalized. Do not claim concepts execute before real commands exist.
3. Tettel body retrieval by the boots and cellar Graveyard (#577). Hero corpse loot frozen separately (#578).
4. Actual no-intervention / solo/party / equipment / long farming and regeneration playtest and tuning. Three sites and shorter respawns are initial knobs, not proven balance.
