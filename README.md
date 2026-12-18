# Dungeon Shop Master

## Current gameplay baseline — Alpha v60 candidate (2026-12-17)

- [#594](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/594) merged as `e1381db`; exact-head CI [49899131862](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/49899131862) passed. This is technical evidence, not owner visual, audio, performance or campaign-balance acceptance. Current-format saves only; start a new game. No migration from v59 or earlier.
- Floor 01 is the Forgotten Catacombs, with authored Wallbreaker seals, the cursed Forgotten Crystal and persistent shared geometry. The crystal kills its first collector; recovery through Tettel's Graveyard unlocks +25 mana capacity. Floor 02 is The Flooded Halls: four seeded basin templates, alternate banks and a drowned central sluice. Deep water delays ordinary movement, not tactical combat responses. Heroes use observed information and remembered traps, never remote commands.
- Galvik's powers: Wallbreaker (20 mana), Ebb (35; lowers water for 60 unpaused real seconds), Dredge (25; moves loose salvage to the pond). Base capacity 100, regeneration 1 per five game minutes of committed time, landed fish restore up to 15. No charge for a blocked cast. Free observation and tactical pause remain available. A real submerged chest can loosen one deposit; Dredge and a landed fish settle one Iron Ore into the workshop reserve, not hero cash or extra loot.
- Tettel accepts one explicit corpse recovery assignment, uses the physical shop portal, searches the source floor, carries the body back through intervening stairs and deposits it in the cellar Graveyard. Ordinary automatic hero corpse looting remains frozen. Unique relic ownership is canonical in `uniqueRelics.ts`, not a separate duplicate inventory; the Surveyor's Plan can be purchased for 12 gold or recovered through the Graveyard. No automatic relic respawn after collector death.
- [#593](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/593) added personal forge requests, six-hit two-face hand forging, Common/Fine/Superior/Masterwork grades independent of tier, real quality through stock and combat. Quick forge produces Common. Customer pickup still requires physical commerce. [#592](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/592) added event-grounded speech and trap knowledge; long-term Hero Memory & Relationships (#566) remains frozen.
- Floor 03 (Lantern Galleries) retains its seeded geometry and site identities but derives a static dark shortcut and lit alternative from the actual connected map. Darkness caps shared sight at two tiles and adds a preference cost to known route search; LIVE, personal fog and table render the same mask. Lumen temporarily restores normal sight and removes the dark-route preference for heroes and monsters alike. It costs a provisional 30 mana and lasts 60 unpaused real seconds; saved `galvik.lumenUntil` uses the committed clock. Blocked casts cost nothing. Current sight changes, but historical visited-position sight remains conservative: no retrospective discovery or extra persistent memory is fabricated. No new items or enemies. Historical replays retain the static lighting blueprint; transient light history is not recorded. Floors 04–09 retain the existing generator; Floor 10 remains the single real Cave Troll party encounter. New floor themes, enemies, tiers, reward gates and Floors 11–20 are design proposals, not shipped features. HQ visual and wearable-art work stay frozen; retain the lean CI and outstanding manual gates.

A first-person dark-fantasy shopkeeping game about **Galvik**, a cursed merchant whose customers are autonomous adventurers. Stock a physical shop, serve actual customers, follow expeditions and witness the consequences of what they bought.

[Play on GitHub Pages](https://testlearnernord.github.io/Dungeon-Shop-Master/) · [Repository](https://github.com/testlearnernord/Dungeon-Shop-Master)

## Current Alpha

Current contract: V.005 ALPHA, strict campaign schema v60 (npm version and display label are independent). The Living Dungeon, physical shop, cellar, forge, Tettel, discovery and remains recovery are implemented. The room-first generator has connected chambers and alternate routes; all observers share the same geometry. Current-format Save/Load must be deterministic; no migration from v59 or earlier. Automated verification does not imply manual balance, visuals or audio acceptance. See [Roadmap](docs/ROADMAP.md) for active priorities. [Hero Traits](docs/HERO_TRAITS.md) documents variable personalities and their shared sprite catalog.

| Area | Implemented |
| --- | --- |
| Shop | First-person physical shop, mining, movable furniture, four-slot shelves, 24-unit bag, TAB inventory and six editable quickbar slots |
| Commerce | Wholesale T1 stock, actual physical customers, unpaid carts, staffed LIVE cashier, receipts, credit/debt, restock waits and automatic physical material buyback and explicit used-equipment purchase |
| World | One 50-ms saved world tick; 28,800 ticks per day (24 unpaused real minutes). Galvik's movable wall clock reads it. Bed accelerates the same ticks to dawn; three-chapter ledger with missed World Echoes |
| Dungeon | Authored Floors 01–02, existing seeded Floors 03–09, autonomous heroes and parties, real loot, traps, renewable Ghoul packs and returns |
| Boss | Floor-10 Cave Troll for eligible 2–3-hero parties; shared combat engine, unique grabs/throws and lava |
| Forge | Real material buyback, T2 class gear, named customer requests, two-face hand smithing and workmanship grades independent of tier |
| Cellar | Secret portrait passage, stairs, fishing pond, forge, Galvik's Table and Tettel's Graveyard |
| Observation | Knowledge-limited Board, World Echoes, Hero Cards, LIVE floor overview, table diorama and implemented matched-camera transition, opt-in 3D arenas |
| Replay / tools | Today plus two prior days of rolling footage; up to 12 pinned recordings; V opens isolated Combat Lab using production motor |
| Main menu | Explicit New Game / Load Game, validated import and backup recovery; the world does not start on the title screen |
| Audio | The Things That Remain – Reimagined: unchanged title theme; shop: A Place to Return – Reimagined; dungeon: A Place Beneath – Deep Below; combat and boss: A Place to Die – Reimagined V10; independent historical scores remain selectable |

All live encounters and the isolated Combat Lab use the same 60-Hz group motor, hero attributes, gear, tactics, defense and physical retreat policy. Enemy abilities and terrain may differ; hero rules do not. There is no elapsed-time fight cap. After 30 seconds without an effective HP cue or measurable retreat advance, the shared progress policy requests retreat; persistent blockage can resolve as a recorded stalemate. Combat can cross day boundaries. Stored positions are capped at 2,401 frames, preserving the initial frame and latest minute at 10 Hz; older positions are thinned, not the combat events.

LIVE entry from World Echoes, map or hero view goes directly to the current committed fight with HUD and camera available. The world continues. Local recorded playback and Combat Lab retain optional cinematics (ordinary 5.2 s, boss 13.5 s); Dungeon Viewer LIVE music starts the default V10 fight track at its measured louder section (20 s); historical selections retain their corresponding 5.2 s / 13.5 s cues. Exploration-to-fight fades use 450 ms and return fades 1.4 s, retaining the exploration playhead silently during observed combat. Manual skip retains the local cinematic cues. Acoustic and visual acceptance of the final changes remains open.

## Start playing

Build shelves with N, buy wholesale stock with B, organize your bag/quickbar with Tab and stock shelves physically. Serve customers at the staff side of the register with E. T1 sword/shield (Tank), spear (DPS), staff (Healer) and vest are wholesale; the four T2 products require the cellar forge. Purchase decisions and combat consequences belong to heroes, not player-issued commands.

### Common controls

| Input | Purpose |
| --- | --- |
| WASD / mouse / Shift | Move, look, sprint |
| 1–6 / mouse wheel | Select a custom quickbar slot |
| Tab | Open inventory; drag owned stock onto the six quickbar slots |
| Left / right click on shelf | Add / remove one item; the product assignment persists at zero stock |
| Middle-click on shelf | Assign selected quickbar product; click again with the same product (or an empty selection) to clear an empty, unreserved slot |
| Shift + left / right click | Fill / empty reachable slot, respecting stock rules |
| B / F | Open wholesale / select urgent restock item |
| E / hold E at bed | Interact / end the day |
| Y / N at a waiting gear seller | Accept one offered item / decline the offer |
| N | Build a shelf; interact with the fixed portrait to access the cellar |
| P / R / Q while placing | Move furniture / rotate |
| U / Shift+U | Mine exposed rock / unlock another expansion tier (shop tiers 2–3 require the purchased Surveyor's Plan), including in the cellar. Exposed stone and flagstone now share world-aligned UVs with the original shop and dungeon viewer |
| E at cellar pond | Cast a line; perform three quick accurate mouse flicks to catch a fish |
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
