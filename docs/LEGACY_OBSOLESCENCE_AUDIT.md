# Legacy boundaries — current runtime

Alpha v54, source checkpoint 2026-11-30. These are completed removals, not a todo list.

| Retired | Current authority |
| --- | --- |
| Numbered shop/away/transit aliases and two gates | Unnumbered cursed shop, shopRoom, explicit shop/away/transit, single portal |
| Floor-specific ordinary exploration checkpoints | dungeonWorlds for Floors 1–9 |
| Abstract loot haul tokens | Real inventory.finds and paid physical buyback |
| Separate day-batch dungeon resolver | Shared saved world clock and LIVE scheduler |
| Solo Floor-6 preview, motor and replay adapters | groupCombat, unique Floor-10 party boss, V Combat Lab |
| Fixed gameplay fight horizons | Natural outcomes, shared progress and physical retreat |
| Quote checkout and synthetic day-sale runtime | Real reserved carts and staffed payment; direct read-only shopperIntents forecast |
| Night-only hero/replay projections, unused ledger chronicle fields | Shared Board, Expedition Archive, canonical World Echoes and sleep folio |
| Old-save adapters | Strict current schema v54, no migrations |

#426 removes the remaining old generic Recent Events/Full Day Report DOM, private report categorizer and spoiler-only disclosure hooks; its required CI/merge was pending at this checkpoint. #427 is the final regression gate. Do not treat pending removals as already deployed.

## Not dead code

- Historical bounded combat constants and atomic/multi-step spatial wrappers still serve diagnostics and tests; the live one-step wrapper shares that implementation. They are not parallel authoritative engines.
- The current Combat Lab/model inspector and recording picker are live dependencies. Audit their callers before removing them.
- Mana is reachable stock/loot but lacks regular purchase demand; fishing records catches without an economic product. Those are design decisions, not proven dead code.
- Optional party-state compatibility comments and any obsolete checkpoint fields need actual validator and fixture review before a breaking schema cleanup.

Retain negative regression guards. Check static/dynamic references, generated assets, actual runtime entry points and tests before removal. No asset deletion, branch deletion or history rewrite under a documentation cleanup. Historical reports are indexed in [History](HISTORY.md); active priorities are in [Roadmap](ROADMAP.md). See [CI policy](CI_POLICY.md) and [Asset ownership](ASSET_OWNERSHIP.md).
