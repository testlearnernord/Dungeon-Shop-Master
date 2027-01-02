# Dungeon Shop Master

## Current gameplay contract — Alpha v63 (The Progression of Galvik)

- Previous gameplay baseline: [#608](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/608), commit `680bcf5` (v62), includes the matched lighting audit, #607 gallery lighting, #606 merchant-loop diagnostics, #604 direct world brushes and redesigned Floors 02–03, plus #603 fishing cleanup and physical catch finish. Owner waived save compatibility: v63 requires New Game and rejects v62 and earlier. Manual visual, audio, performance and balance acceptance remains open.
- **The Progression of Galvik (#636):** merchant XP is earned from completed checkout, material buyback, forge work and landed fish; level milestones unlock existing powers and facilities. The current compact shop HUD shows progress and the next five milestones using shared icons and feedback. See the [progression contract](docs/GALVIK_PROGRESSION.md); initial balance and manual visual/audio acceptance remain open.
- **Dev Mode** starts a temporary, pre-stocked shop from the title screen. Unlimited merchant bag and mana, six preset quickbar slots, 10,000 gold and 100 of each forge material. Use Shop details → Management & reports → Dev Mode to refill gold/materials or discard the session. Reload also discards it. No autosave, import, export, backup writes or quickbar persistence in this mode. Normal campaigns use v63, 24 bag units and regular mana costs. Dev Mode bypasses all Galvik level gates.
- Floor 01 is the Forgotten Catacombs, including its authored seals and the cursed Forgotten Crystal; Tettel’s Graveyard recovery unlocks +25 mana capacity. Floor 02 is The Flooded Halls: four chambers selected from six named basin templates, with different physical wings, two bank routes and a drowned central sluice. Depth 1 slows ordinary movement; depth 2 is impassable. Every site and descent has an initial route without intervention.
- Galvik selects a direct world brush from the bottom dock: Wallshaper (LMB break 20 mana, RMB raise 10); Tideweaver (LMB raise/RMB drain, 5 per depth); Lightweaver (LMB kindle 10, RMB extinguish 5). No confirmation rail. Persistent tile edits use the same validated state as navigation and save/load. Costs are provisional; blocked actions never spend mana. Base capacity 100, regeneration 1 per five game minutes, fish restore up to 15. The rejected Dredge-to-pond ore recovery is deleted. Ordinary chest loot and the existing mana recovery are unchanged. A genuine catch lifts a 3D fish from the pond on its line, then waits for the physical landing to finish before the next bite.
- Tettel accepts one explicit corpse recovery assignment, uses the physical shop portal, searches the source floor, carries the body back through intervening stairs and deposits it in the cellar Graveyard. Ordinary automatic hero corpse looting remains frozen. Unique relic ownership is canonical in `uniqueRelics.ts`, not a separate duplicate inventory; the Surveyor's Plan can be purchased for 12 gold or recovered through the Graveyard. No automatic relic respawn after collector death.
- [#593](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/593) added personal forge requests, six-hit two-face hand forging, Common/Fine/Superior/Masterwork grades independent of tier, real quality through stock and combat. Quick forge produces Common. Customer pickup still requires physical commerce. [#592](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/592) added event-grounded speech and trap knowledge; long-term Hero Memory & Relationships (#566) remains frozen.
- Floor 03 is a bespoke six-chamber Lantern Galleries layout with an optional dark central shortcut and lit perimeter alternative. Local connected light sources illuminate three tiles in cardinal path distance; darkness restricts sight and raises known-route cost. The viewer uses dim ambient stone, actual scoped warm point lights and distinct gallery dressing, not dark-painted floor cells. Historical sight is conservative; archived expeditions snapshot terrain rather than replaying terrain change history. Floors 04–09 remain unchanged; Floor 10 remains the single real Cave Troll party encounter. See the [terrain contract](docs/TERRAIN_INTERVENTION.md) for implementation and outstanding acceptance.

A first-person dark-fantasy shopkeeping game about **Galvik**, a cursed merchant whose customers are autonomous adventurers. Stock a physical shop, serve actual customers, follow expeditions and witness the consequences of what they bought.

[Play on GitHub Pages](https://testlearnernord.github.io/Dungeon-Shop-Master/) · [Repository](https://github.com/testlearnernord/Dungeon-Shop-Master)

## Current Alpha

Current contract: V.005 ALPHA, strict campaign schema v63 (npm version and display label are independent). The Living Dungeon, physical shop, cellar, forge, Tettel, discovery and remains recovery are implemented. The room-first generator has connected chambers and alternate routes; all observers share the same geometry. Current-format Save/Load must be deterministic; no migration from v62 or earlier. Automated verification does not imply manual balance, visuals or audio acceptance. See [Roadmap](docs/ROADMAP.md) for active priorities. [Hero Traits](docs/HERO_TRAITS.md) documents variable personalities and their shared sprite catalog.

| Area | Implemented |
| --- | --- |
| Shop | First-person physical shop, mining, movable furniture, four-slot shelves, 24-unit bag, TAB inventory and six editable quickbar slots |
| Commerce | Wholesale T1 stock, actual physical customers, unpaid carts, staffed LIVE cashier, receipts, credit/debt, restock waits and automatic physical material buyback and explicit used-equipment purchase |
| World | One 50-ms saved world tick; 28,800 ticks per day (24 unpaused real minutes). Galvik's movable wall clock reads it. Bed accelerates the same ticks to dawn; three-chapter ledger with missed World Echoes |
| Dungeon | Authored Floors 01–03, existing seeded Floors 04–09, autonomous heroes and parties, real loot, traps, renewable Ghoul packs and returns |
| Boss | Floor-10 Cave Troll for eligible 2–3-hero parties; shared combat engine, unique grabs/throws and lava |
| Forge | Real material buyback, T2 class gear, named customer requests, two-face hand smithing and workmanship grades independent of tier |
| Cellar | Secret portrait passage, stairs, fishing pond, forge, Galvik's Table and Tettel's Graveyard |
| Observation | Knowledge-limited Board, World Echoes, Hero Cards, LIVE floor overview, table diorama and implemented matched-camera transition, opt-in 3D arenas |
| Replay / tools | Today plus two prior days of rolling footage; up to 12 pinned recordings; V opens isolated Combat Lab using production motor |
| Main menu | New Game opens **The Price of Bread** with spoken English dialogue and captions. Voice toggles speech, Space pauses, Esc skips. Watch Prologue previews it with an existing save. Load Game, import, recovery and Dev Mode go straight to play |
| Audio | The Things That Remain – Reimagined: unchanged title theme; shop: A Place to Return – Reimagined; dungeon: A Place Beneath – Deep Below; combat and boss: A Place to Die – Reimagined V10; independent historical scores remain selectable |

All live encounters and the isolated Combat Lab use the same 60-Hz group motor, hero attributes, gear, tactics, defense and physical retreat policy. Enemy abilities and terrain may differ; hero rules do not. There is no elapsed-time fight cap. After 30 seconds without an effective HP cue or measurable retreat advance, the shared progress policy requests retreat; persistent blockage can resolve as a recorded stalemate. Combat can cross day boundaries. Stored positions are capped at 2,401 frames, preserving the initial frame and latest minute at 10 Hz; older positions are thinned, not the combat events.

LIVE entry from World Echoes, map or hero view goes directly to the current committed fight with HUD and camera available. The world continues. Local recorded playback and Combat Lab retain optional cinematics (ordinary 5.2 s, boss 13.5 s); Dungeon Viewer LIVE music starts the default V10 fight track at its measured louder section (20 s); historical selections retain their corresponding 5.2 s / 13.5 s cues. Exploration-to-fight fades use 450 ms and return fades 1.4 s, retaining the exploration playhead silently during observed combat. Manual skip retains the local cinematic cues. Acoustic and visual acceptance of the final changes remains open.

## Start playing

Build shelves with N, buy wholesale stock with B, organize your bag/quickbar with Tab and stock shelves physically. Serve customers at the staff side of the register with E. T1 sword/shield (Tank), spear (DPS), staff (Healer) and vest are wholesale; the four T2 products require the cellar forge. Purchase decisions and combat consequences belong to heroes, not player-issued commands.

### Common controls

| Input | Purpose |
| --- | --- |
| WASD / mouse / Shift | Move, look and sprint in the shop and beyond the seal |
| O at the violet seal | Close or reopen the shop to arriving adventurers. Visitors inside may finish shopping and Tettel can still pass. |
| E at the seal, then walk forward | Try twenty escape routes in turn. In Dev Mode, choose a numbered preview or **Next in order**. Use E or left-click to serve, fish, answer the contract, jump into the well, knock, pay the toll, pick up change or take her hand. Press Q to cut an attempt short and return to the till. |
| 1–6 / mouse wheel | Select a custom quickbar slot |
| Tab | Open inventory; drag owned stock onto the six quickbar slots |
| Left / right click on shelf | Add / remove one item; the product assignment persists at zero stock |
| Middle-click on shelf | Assign selected quickbar product; click again with the same product (or an empty selection) to clear an empty, unreserved slot |
| Shift + left / right click | Fill / empty reachable slot, respecting stock rules |
| B / F | Open wholesale / select urgent restock item |
| B → Recovered | Keep 10g by default for restocking, adjust the automatic purchase reserve or sell materials at a loss when short on cash |
| E / hold E at bed | Interact / end the day |
| Y / N at a waiting gear seller | Accept one offered item / decline the offer |
| N | Build a shelf; interact with the fixed portrait to access the cellar |
| P / R / Q while placing | Move furniture / rotate |
| U / Shift+U | Mine exposed rock / unlock another expansion tier (shop tiers 2–3 require the purchased Surveyor's Plan), including in the cellar. Exposed stone and flagstone now share world-aligned UVs with the original shop and dungeon viewer |
| E at cellar pond | From level 4, track the fish with alternating reel inputs and counter breakouts |
| R outside placement | Adventurer roster |
| G / H | Dungeon spectator / Expedition Archive |
| J / V | Employee priorities / Developer Combat Lab and asset inspector |
| M / Esc | Cursor mode / dismiss interaction |

The controls are context-sensitive; in-game prompts take priority. See [UI Design System](docs/UI_DESIGN_SYSTEM.md).



## Develop

Requires Node.js 22 and npm. The supported contributor workflow is GitHub branches and PRs; all repository prose and comments are English.

```bash
npm ci
npm run dev
npm run build
npm run verify:pages
npm run test:unit:core
npx playwright install chromium
npm run test:smoke
npm run test:unit
npm test
```

The asset generators run before dev/build. Preserve original source GLBs, approved audio and the Pages base path. The PR gate is a fixed lean unit/browser suite; targeted regression, full regression and long-run audits use manual dispatch. Labels never expand PR CI. See [CI policy](docs/CI_POLICY.md).

## Documentation

- [Contributor contract](AGENTS.md)
- [Documentation index](docs/README.md): current contracts and explicitly historical evidence
- [Architecture](docs/ARCHITECTURE.md) · [Game Bible](docs/GAME_BIBLE.md) · [Roadmap](docs/ROADMAP.md)
- [Historical evidence](docs/HISTORY.md)

Current source and tests outrank old prose. Historical reports are not implementation instructions. No extra simulation, fake rewards, hunger or old-save migrations.

### Recovered Goods Chest

The fixed chest reads **SELL LOOT HERE**. E or left-click toggles the actual hinged lid and saved intake state. Customers with affordable Iron Ore, Coal or Ghoul Leather visit the chest before shopping. Gold transfers through the existing buyback authority, and materials go directly into the workshop reserve. The campaign-unique Surveyor's Plan can also be purchased at the dock for 12 gold; carried used equipment requires Galvik's explicit acceptance (half its regular sale price, rounded down). Other finds remain owned. The former offers menu is a read-only Buyback log. No overdraft or fake income. A fresh v60 campaign is required.

### Dungeon autonomy

Hero and party tiles commit every 2.5 unpaused seconds, monsters no faster than every 5 seconds; arena combat runs at 60 Hz. Heroes remember actually seen threats and choose their own expeditions, resupply and boss readiness. Dungeon movement, party strategy and combat pacing are an ongoing quality track; critical reproducible regressions take priority while approved merchant and visual work can proceed in parallel. The frozen HQ hero visual modernization is tracked in #487/#488–#494; it is not a gameplay rewrite. The existing single Pages site provisionally uses HQ heroes on supported shop, arena and selected LIVE surfaces, with legacy fallback for unsupported actions/surfaces. Save storage and schema remain unchanged. See [issue #428](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/428) and the [Roadmap](docs/ROADMAP.md).

### Employee Management V0.001 A–E

Tettel, Galvik's peaceful Ghoul assistant, starts in the cellar. Open Employees (J) to assign priorities 1–9 or Off. He uses physical routes and existing world ticks to reach real work opportunities. All priorities begin disabled. Open the portrait passage to permit travel between cellar and shop. With Restocking enabled he reserves shared bag stock, collects it at the cellar chest, physically walks to assigned shelves and uses the existing shelf transfer. With Cashier enabled he serves the real front customer at the staff dock through the same register as Galvik, never earning tips. Galvik's open register session has priority. With Charity enabled he walks to a real waiting petitioner and grants an eligible in-stock item as existing full-price credit; Galvik's open conversation takes precedence. A fresh v60 campaign is required. See [Employee Foundation](docs/EMPLOYEE_FOUNDATION.md).

### Debt repayment

Living debtors automatically offer a partial or full principal payment after a real staffed checkout, retaining a provisional 14g supply reserve after basket and optional tip. Actual payments appear separately from merchandise sales in the register, nightly ledger and Book of Debts, including settled accounts. No passive collection or claims on dead heroes. Alpha v60 requires a fresh campaign.

### Continuous rest

Hold E at Galvik's bed to accelerate the ordinary world ticks behind the rest screen. The shop and dungeon share one timeline; Tettel continues enabled work. Midnight preserves visitor identity, baskets, requests and physical employee state. No calendar-driven healing or visit reroll. The canonical World Echoes projection observes successive committed states (`worldFeedProjection.ts`, `worldFeedCollection.ts`). During rest, `sleepEchoCapture.ts` routes every collected echo into an uncapped chronological recap instead of live toasts. Capture freezes after the dawn reducer and before new-day physical services. The Merchant Ledger shows three chapters: The Reckoning, Goods & Receipts, and While You Were Sleeping. Exact available recordings use the existing viewer; no matching recording means no replay link. Viewing from the ledger suspends its page and pauses the world, then returns to the same chapter. Same-tab reload restores the pending recap through the validated ledger session marker; cross-session recap persistence is not implemented. Interrupted rest returns committed partial notices to the live feed. No second simulation or save schema change. See [Board, World Echoes and ledger](docs/LIVE_BOARD_LEDGER_AUDIT.md).
