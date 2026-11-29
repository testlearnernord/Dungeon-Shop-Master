# Legacy and obsolescence — current boundaries

> Reviewed against Alpha v40, main after #374 (25 November 2026). The former dated cleanup matrix is available in this file's Git history. Completed removals are not pending work.

| Retired | Canonical current authority |
| --- | --- |
| Numbered shop/away/transit aliases and two gates | Unnumbered cursed shop, shopRoom, explicit shop/away/transit, single portal |
| Floor-specific ordinary exploration checkpoints | dungeonWorlds for Floors 1–9 |
| Abstract loot haul tokens | Actual owned inventory.finds, paid buyback |
| Separate day-batch dungeon resolver | Shared saved world clock and LIVE scheduler |
| Old solo Floor-6 preview, motor and replay adapters | Production groupCombat, Floor-10 party boss, V Combat Lab |
| Old fixed fight horizons | Natural outcomes, shared progress and physical retreat |
| Legacy quote checkout | Actual reserved carts, staffed payment, visit identity |
| Old-save compatibility | Strict current Alpha schema (v52 at the audit checkpoint), no migrations |

Do not reintroduce these as helpers, fallback modes or compatibility adapters. Retain negative regression tests that enforce removal. Check actual references, computed imports, dynamic assets, build generators and saved contracts before deleting anything. No asset removal or history rewrite without separate authorization. [Asset ownership](ASSET_OWNERSHIP.md), [Architecture](ARCHITECTURE.md) and [CI policy](CI_POLICY.md) govern current changes.

The table above records previously completed removals, not a new whole-repository dead-code proof. In v52, `shopperIntents.ts` still calls `economy.ts::tradeAtStartOfDay` on a virtual state; this is active forecast debt, not a second committed sales authority. Do not delete it before intent equivalence is covered. Mana potions remain reachable stock/loot, but lack regular purchase demand. Fishing is reachable but its persisted count has no economic output. See the [v52 audit checkpoint](ROADMAP.md#alpha-v52-audit-checkpoint--29-november-2026) for outstanding verification.

Additional source search: `SPATIAL_DUNGEON_COMBAT_SECONDS` is a historical 35-second diagnostic constant still referenced by `tools/analysis/ordinary-balance-targets.mjs` and `tests/unit/liveDungeonWorld.test.ts`, not a production termination limit. `simulateSpatialDungeonPartyDay` is the common spatial implementation used by `advanceSpatialDungeonPartyStep`; multi-step/atomic wrappers are test helpers, not evidence of a separate live engine. `bossModelLab.ts` is reachable through `combatLabController.ts` and is a deliberate developer tool. Do not remove any of these solely because of their names. Optional `dungeonParties` still carries an old v13 compatibility comment (`gameState.ts`, `campaignSave.ts`); inspect current fixtures and canonicalize only with an explicit schema decision if needed.
