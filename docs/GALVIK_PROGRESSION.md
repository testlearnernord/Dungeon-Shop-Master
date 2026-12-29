# The Progression of Galvik — Alpha v63 (#636)

Owner-approved merchant progression spine; first playable implementation. Hero levels and hero gold remain separate. This does not resolve veteran hero saturation or authorize new gear tiers.

## Milestones

| Level | Cumulative XP | Existing capability unlocked |
| --- | ---: | --- |
| 1 | 0 | Shop, Tettel, ordinary commerce, T1 merchandise, observation and time freeze |
| 2 | 20 | Wallshaper on Floor 01 (both directions) |
| 3 | 60 | Cellar forge, existing T2 recipes, handwork and named commissions |
| 4 | 120 | Cave fishing and its existing mana recovery |
| 5 | 210 | Tideweaver on Floor 02 and Graveyard recovery/placement |
| 6 | 330 | Lightweaver on Floor 03 |

The existing physical cellar fixtures stay visible in their authored positions before their unlock; their interactions and relocation are gated. No new geometry, duplicate item catalog, or imagined construction system. Earned or secondhand merchandise remains an authentic item, independent of forge access. The Surveyor's Plan and Forgotten Crystal retain their discovery requirements and unique effects. Environmental interaction is optional and ordinary dungeon paths remain independently viable.

## Experience

| Committed action | XP |
| --- | ---: |
| Galvik personally receives paid merchandise checkout | 1 per gold of merchandise |
| Tettel completes the same paid checkout | 0.5 per gold of merchandise |
| Actual dungeon material buyback | 0.2 per gold paid |
| Quick forge | 3 |
| Completed handwork — Common / Fine / Superior / Masterwork | 4 / 6 / 8 / 10 |
| Actual paid commission (additional, at pickup) | 8 |
| Successful landed catch | 3 |

No XP for purchase, reserve, restock, credit, tips, debt principal, cancelled/failed actions, unfulfilled commissions, spell spam or save/replay. Rates and milestones are provisional. Max authored level is 6; accumulated experience continues for future levels. Dev Mode bypasses all level gates without creating a campaign save.

## Architecture and presentation

- `galvikProgression.ts` owns the integer-tenths XP ledger rules, milestone table and shared access predicate. Strict `GameState.galvikXpTenths` is the only saved progression field, not a second store or persisted level. Save v63 rejects v62 and older. All derivation is deterministic.
- Canonical checkout, buyback, forge and fishing transactions award once at commit; the terrain/forge/recovery/furniture owners enforce their shared gates. No UI, simulation event replay or new timer awards XP.
- `galvikProgressHud.ts` projects committed values into the existing left shop glance and disclosure; the next five actual authored milestones reuse Galvik sprites, interface and item atlas. Native button, existing dismissal handling, responsive theme, reduced-motion support. Level-up glow and a short bronze/glass SFX reuse the existing audio mixer. The shared shop reward projection appends XP and attained level to its real floating receipt, forge, catch or buyback bubble. Restore is silent.
- First-pass automated evidence: 225 existing focused regression tests and 5 new progression tests passed locally; additional commission assertion and browser fixture adaptations included. The local browser installation is incomplete, so real browser/visual/audio acceptance must use hosted CI and owner playtesting. No 100-day simulation was launched. v62 long-run evidence remains historical, not directly comparable to the gated opening.

## Acceptance and follow-through

Keep #636 open until visual review (desktop/compact HUD), audible level-up/mute, early-level cadence, facility rejection feedback, and a short fresh campaign confirm pacing. Keep #294 manual release acceptance, #567 Galvik, #376 merchant and #635 veteran gold sinks open. Higher levels and additional abilities should extend the same table and existing committed transaction owners; do not artificially connect fishing to dungeon chests.
