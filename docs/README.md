# Documentation index

Current source checkpoint: [fb328b2](https://github.com/testlearnernord/Dungeon-Shop-Master/commit/fb328b2cad94b4beae1784f49fbbb5377d820c61), 2026-12-02. **V.005 ALPHA, strict campaign schema v54.** Source, tests and explicit owner decisions outrank prose. Open PRs are not merged functionality.

## Start here

- [Game Bible](GAME_BIBLE.md) — player experience, design and lore.
- [Architecture](ARCHITECTURE.md) — runtime authority and module boundaries.
- [Roadmap](ROADMAP.md) — current priorities, acceptance and open decisions.
- [Contributor contract](../AGENTS.md) — working rules.
- [CI policy](CI_POLICY.md) — required checks and targeted diagnostics.

## Active specialist contracts

| Domain | Contract |
| --- | --- |
| World and time | [Living World Clock](LIVING_WORLD_CLOCK.md), [Living Dungeon](THE_LIVING_DUNGEON.md) |
| Dungeon geometry | [Dungeon Reforged](DUNGEON_REFORGED.md), [LIVE map](LIVE_DUNGEON_REFRESH.md) |
| Observation, records and sleep | [Board, World Echoes and ledger](LIVE_BOARD_LEDGER_AUDIT.md), [Floor spectator](FLOOR_SPECTATOR_CONTRACT.md) |
| Progression | [Hero progression](HERO_PROGRESSION.md) |
| Merchant and workshop | [Inventory and quickbar](INVENTORY_QUICKBAR.md), [Cellar forge](CELLAR_FORGE_V01.md), [Shop portal and mining](SHOP_PORTAL_MINING_CONTRACT.md) |
| Staff | [Employee foundation](EMPLOYEE_FOUNDATION.md) |
| Presentation | [UI design](UI_DESIGN_SYSTEM.md), [Equipment presentation](EQUIPMENT_PRESENTATION_V02.md), [Monster asset pipeline](MONSTER_ASSET_PIPELINE.md), [Asset ownership](ASSET_OWNERSHIP.md) |
| Retired runtime | [Legacy boundaries](LEGACY_OBSOLESCENCE_AUDIT.md) |

## Evidence, not requirements

- [OST production history](OST_PRODUCTION_HISTORY.md) — historical Suno prompts, melody/Cover families, owner feedback, runtime references and explicit provenance gaps; not the active soundtrack routing contract.

- [Gameplay loop audit](GAMEPLAY_LOOP_AUDIT.md) — matched campaign evidence, individual progression, material/cash flows and open post-#441 validation.

- [Historical evidence index](HISTORY.md) links the original documents at an immutable Git revision. They are intentionally absent from the active tree.
- [World Echoes and sleep consolidation audit](WORLD_ECHOES_SLEEP_AUDIT.md) is the implementation record for the current PR series. Consult actual PR status for pending work.
- [Ghoul asset provenance](TRIPO_GHOUL_ASSET_AUDIT.md) and [Troll asset provenance](TRIPO_TROLL_ASSET_AUDIT.md) remain available for source ownership and animation inspection; their dated runtime claims are not current contracts.
