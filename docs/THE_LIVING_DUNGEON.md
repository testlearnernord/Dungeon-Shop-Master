# The Living Dungeon — design contract

> Current contract: Alpha v54 (Room-first Dungeon). Current design contract. Room-first geometry is described in [Dungeon Reforged](DUNGEON_REFORGED.md). See [Game Bible](GAME_BIBLE.md) and [Architecture](ARCHITECTURE.md).

## The experience

The player is **Galvik, the cursed merchant**, not the commander of the adventurers. He arranges physical goods, chooses whom to serve, controls automatic material intake and negotiates loans, and witnesses consequences. Different named heroes have independent lives, goals, inventory, health, class traits, paths and relationships. The dungeon moves while the shop is open; nobody waits for Galvik to hit “next day.”

A strong playable day offers competing stock/service decisions and a few *recognizable* developments in customers' expeditions. Time advancing alone is not gameplay.

## The one world contract

- `GameStore` and the saved `worldClock` own time and mutations, never the renderer. One world tick equals 50 ms; movement advances at 50-tick checkpoints; combats settle real 60-Hz actor steps. Pausing a viewer or watching a recording is read-only.
- Each hero may **stay, descend, ascend or return to the cursed shop** according to personal needs, discovered paths, surviving resources and any real Temporary Party. No direct player-issued party, attack or waypoint commands.
- A shop return uses legitimate visited path/backtracking and a saved timed portal step; a hero cannot conjure a shortcut or full map knowledge. A physical shop departure begins **health-dependent world-tick recovery** before reentry on the existing dungeon movement clock.
- Treasure, monster sites, traps, site generations, one-time boss victories, equipment and gold must remain actual saved consequences. Renewable common sites are not infinite per-person loot duplicators.
- The compact Event Feed/Archive shows genuine outcomes. The magical wall Board, roster and compact HUD share committed hero facts; detailed navigation and combat observation use explicit viewers. This does not change autonomous hero perception. Recordings never re-simulate, reroll, invent a win or play hit sounds again on seek.

## Implemented dungeon shape

| Place | Current design and implementation |
| --- | --- |
| Ordinary **Floors 1–9** | Physical, seeded, connected maps with the existing dungeon layout, heroes, resources and LIVE floor travel. Shared map support **does not** establish unique fully authored art/gameplay for each deeper floor |
| **Floor 10** | One Cave Troll encounter entered only by an actual saved, authorized 2–3-hero Temporary Party at the lower stair of Floor 9. Shared group combat at 60 Hz, bounded recordings, boss event and actual outcome |
| **Galvik's cursed shop** | A separate *unnumbered* realm accessible by the return option. One normal physical portal/threshold for shop traffic; do not label it Dungeon Floor 5 |

Alpha v54 is the only supported campaign schema. Reject v53 and earlier explicitly; no migration or legacy adapter. Current-format Save/Load must be deterministic. The canonical shop uses `shopRoom`, `portal`, and hero places `shop`, `away`, `transit`; ordinary maps use `dungeonWorlds`. Floor-10 willingness is evaluated from current preparation, not a saved permission field. The solo boss, old day motor and abstract loot counter are retired.

## V0.004 A–D monster-world (merged in #336–339)

One persistent Ghoul-Pack world actor exists per active ordinary dungeon monster site generation on Floors 1–9. Each actor saves its true tile, origin, decision timer, mode and site cycle. Rare deterministic roaming uses real connected dungeon paths and **100 world ticks per monster tile** compared with 50 per hero tile. All movement runs in the existing LIVE world event, never the spectator or a second AI scheduler.

Ghoul sight uses the canonical geometric line-of-sight test (five-tile range). A visible hero or Temporary Party interrupts roaming and starts CHASING. When the target disappears behind walls or leaves vision, only the last truly observed location remains available; SEARCHING ends after three blind checks and a pack returns to its original home. Real collisions reserve one site and enter the existing 60-Hz GroupCombat. Site death, renewal, loot and replay are settled through the same authoritative dungeon world. After the first encounter settles, the map pack retains exact per-actor HP and dead slots; subsequent combat reconstructs only surviving IDs. No passive healing. Full clearance settles the single deferred reward pot, and a new site generation starts pristine. Ordinary LIVE retreat requires a currently free adjacent map edge, rechecked during combat, and records the actual escape step; blocked exits cannot manufacture separation. The surviving pack is released from its arena reservation at settlement and resumes its normal 100-tick map movement cadence from that tick. Escaping heroes remember the opponent's actual encounter tile and the committed exit edge. The next movement decision can use that observation before monsters move again; it does not grant immunity, hidden positions, free healing or a second movement event. Genuine renewed contact remains possible.

Ordinary exploration now distinguishes actual walked tiles from sight-derived knowledge. The connected navigator seeks the nearest observed vantage point bordering unknown space; already observed rooms are transit, not coverage obligations. Co-located companions pool real observations without changing individual saved paths. Known stairs, chest goals and physical returns can use observed connected routes; real combat and treasure still require contact. LIVE explorers do not sweep stale monster home coordinates after sight exhaustion. After a genuinely exhausted route and strategic reassessment, a sufficiently healthy resident who still wants to stay may commit a personally seen room landmark for re-survey. Arrival allows another reassessment and another known landmark, not a reward or a hidden enemy locator. Existing resource, threat, stair, homeward and recovery policies outrank the survey. The optional validated waypoint lives in the existing plan; v55 saves without it remain valid. Existing physical-travel readiness thresholds remain a conservative exposure heuristic, not a room-clearing quota. Campaign-wide effects require matched evaluation.

Autonomous heroes and co-located Temporary Parties may flee on actual adjacent tiles, seek to break sight, move toward a genuinely visible helper or approach the threat based on health, equipment and traits. No instant rescue, secret route or spectator-issued navigation orders are allowed. Hero route hints and a monster's **single red next-tile arrow** are observer-only previews; fights never exist merely because a visual marker was drawn.

**V0.004 E observation hardening (#340):** Galvik's Table rebuilds Ghoul mesh identities when pack generations spawn or disappear, even without a resolved-site change. Regular movement only interpolates existing instances. A missed interval or day skip does not fabricate a travel animation. The full LIVE Viewer and Table continue reading the same saved world facts.

**V0.004 F step presentation (#341):** A monster's **100-world-tick movement interval** is a gameplay rule, **not** a mesh interpolation duration. The Ghoul visually traverses its one committed tile in a short **1.2-second walk burst** (heroes: **0.85 seconds**) and then idles until its next actually committed move. Both Galvik's Table and full LIVE Viewer use the same clamped visual phase. No continuous 5-second crawl, additional AI clock, or cosmetic prediction of future movement.

**V0.004 G authored observation animation (#342):** Ordinary LIVE Ghoul markers reuse a per-scene two-pose skinned GLB representation: actual `idle_combat` when standing and `walk_feral` only during the same saved 1.2-second single-cell movement. The shared skeletal rigs serve the full LIVE Viewer and Galvik's Table; each pack keeps only two lightweight mesh instances, and no additional movement authority, spawn or combat simulation is permitted. Rig animation is deliberately distinct from the dedicated full combat actor. Galvik's Table and LIVE Viewer both advance cosmetic one-tile walks via bounded render-frame deltas, not elapsed wall time, so a slow frame cannot swallow an entire 1.2-second walk before it is rendered. Browser smoke checks an actual 100-tick move in each observer and a rendered walk-to-idle transition.

**V0.004 H threat/contact acceptance (#343):** A hero's real saved return-to-shop backtrack is no longer immune to visible pursuit. A valid one-tile tactical escape temporarily takes priority over the already committed homeward route; the persistent return journey remains intact and the next normal step resumes real connected backtracking. Focused regression coverage exercises LOS blocked by genuine wall corners, three blind checks and reacquisition without hidden-location leakage, strict Save/Load during pursuit, co-located 2-hero Temporary Party monster contact reserving **one** GroupCombat, and exact resume without duplicate fights. The existing nine-floor offscreen roaming/identity tests remain intact.

**Still requiring human acceptance:** visually inspect actual moving models and red arrow readability in both viewer modes, longer multi-floor balance/performance runs, and focused exploration of uncommon contact/visibility edge cases. Automated acceptance does not replace real gameplay observation.

## Encounter and party expectations

- Temporary Parties are **situational and voluntary**. A co-located group must not collect one treasure, reward or enemy kill separately for each member.
- A Tank can absorb/parry, a DPS can hurt monsters, and a Healer can expend bounded *real* ability charges. Actual injuries, bought supplies, class-compatible T1/T2 weapon and armor and class-capped growth change battle behavior.
- **Cave Troll** is a dangerous group gate, not a farmable solo loot piñata. It has telegraphs, signature grab/lift/throw, lava, hit contact and cinematic flair. Preserve the high-quality existing look and audio in the actual Floor-10 encounter.
- All live encounters and the isolated Combat Lab use the same 60-Hz group motor, hero attributes, gear, tactics, defense and physical retreat policy. Enemy abilities and terrain may differ; hero rules do not. There is no elapsed-time fight cap. After 30 seconds without an effective HP cue or measurable retreat advance, the shared progress policy requests retreat; persistent blockage can resolve as a recorded stalemate. Combat can cross day boundaries. Stored positions are capped at 2,401 frames, preserving the initial frame and latest minute at 10 Hz; older positions are thinned, not the combat events.
- A real fight replay records participants, coherent HP/timing, cues, the immutable final result and genuine casualty signals. It is available from the correct committed World Feed event; no footage is manufactured for a marker without video.

## Shop and long-game decisions

- A physical picked item is an **unpaid cart** until the staffed register settles. Credit produces debt, not revenue. The open physical chest buys genuine forge materials before shopping and pays from Galvik's wallet; closed or unaffordable intake does not block the normal shop visit. Stock never silently appears on a shelf.
- A well-equipped healthy DPS should value a spear, a Tank sword/shield and a Healer a staff; a badly injured customer should value survival. A penniless customer can still petition for food before expensive equipment. These are implemented *initial* preferences, **not yet proven balanced**.
- Shop stock choices must affect the real expedition and combat chain. “You saved them” is only credible when a recording or controlled counterfactual supports the effect.
- Recovery lasts 400/1200/2400/4800 world ticks according to health and supplies. The next existing movement tick consumes an owned dose if needed, extends treatment if another dose is needed and available, or commits reentry at the remembered entrance. Untreated heroes keep a cautious plan instead of returning for unchanged injuries. Real same-day returns permit another checkout, never another payment for the same visit.
- Long-run games must avoid hundreds of meaningless return/walkout cycles and progression plateaus. Measure live survivors, debt, gold with dead heroes, hero stock, time away and equipment effects across multiple seeded campaigns.

## Controls, viewer and mood

- The player can inspect the shop Board, a global Hero Card, a floor-wide read-only LIVE Dungeon map, and a deliberately opened 3D battle. Camera movement is observation, not hero control.
- Present the observable **party roster at the edge of the fight**, not an enormous duplicate HUD. Use readable class/equipment/HP icons, actual attack/heal/defense cues and one consistent worldwide character identity.
- LIVE entry from World Echoes, map or hero view goes directly to the current committed fight with HUD and camera available. The world continues. Local recorded playback and Combat Lab retain optional cinematics (ordinary 5.2 s, boss 13.5 s); Dungeon Viewer LIVE music requests the corresponding cue with a 1.1 s crossfade, and its manual skip supports both scores. Acoustic and visual acceptance of the final changes remains open.
- Music, SFX, scene interpolation, character rigs and UI must survive save/reopen/seek. A renderer's appearance cannot determine a hit, level, loot or customer transaction.

## Retention and narrative boundaries

- The event timeline keeps **today plus the two previous completed days**. The player may permanently pin **up to 12** real recordings; otherwise large footage expires according to the saved policy. Never create unlimited archives.
- The physical cellar, pond, forge and table observation handoff exist. Further recipes and lore require design approval.
- The source of Galvik's curse, whether dead heroes become Ghouls, a 400-year contract and an eventual curse transfer remain **OPEN story exploration**, not canonical boss triggers.
- Hunger, mandatory morning/midday/evening engine stages and several unrelated shops are **rejected**.

## Remaining Alpha acceptance

1. 10-day hands-on campaign: shops, customers, hero identities, combat and return cycles remain intelligible and fun.
2. Review current matched movement and combat evidence before the merchant-loop audit; historical evidence is only a comparison reference.
3. Legitimate *in-world* Floor-9-to-10 party attempt, recovered/replayed after strict Save/Load, with no second combat simulation.
4. Actual browser NPC walking, one-portal access, cashier traffic, credit/request deadlines and cellar traversal through real obstacles.
5. Real-device combat animation, sounds, camera/focus, HUD and frame pacing evaluated independently from green CI.

The historical PR chronology belongs in Git commits, not in this living design document.

### Observed threat memory (v43)

A visible evasive response records the last seen pack tile and observation tick on the saved individual floor plan. LOS loss does not immediately reinstate the hazardous route. Use the existing visited and legitimately observed path graph with the remembered LOS zone excluded. Search safe frontiers, withdraw to a known upper staircase when blocked, or wait for the bounded memory to expire. Healthy armed companions may reassess the threat using the existing party risk rule. The memory is at most 20 scheduled map steps (50 seconds), not an omniscient tracking marker. Do not synthesize XP, loot, contact, or party membership. Shop-bound journeys remain committed; actual collision still enters the common combat motor.

### Autonomous boss progression (v44)

The existing Floor-9 rendezvous, physical staircase, saved party and shared 60 Hz boss motor are retained. The willingness policy requires actual class weapon and (except reckless heroes) armor; minimum levels 7/6/5, HP ratios .85/.75/.65, and readiness scores 9/8/7 for careful/ordinary/reckless respectively. Score is the existing ordinary readiness (level + armor + forged weapon + owned bread/herb + reckless trait), plus forged armor. Careful takes priority over reckless for thresholds. A group may seek the real stair only when all members independently qualify; crossing rechecks current preparation. These are starting tuning values, not final balance or combat bonuses. Galvik influences preparation via real purchases, not permission.

### Elective resupply (v45)

A level-4+ hero with at least 65% HP can consider replacing owned, compatible T1 equipment with T2 using the canonical purchasing order and catalog price. Reserve the price of a loaf when no healing supplies are owned. Only a real loot reward or a completed route can trigger this deliberate trip. The saved `lastShopExitTick` is written exclusively at an observed outer-gate crossing; the minimum elective revisit interval is 7200 world ticks (six unpaused minutes). Genuine emergency resupply and new-haul decisions are independent. Existing ready boss parties retain priority. After the boss is cleared, an exhausted Floor-9 route plus the existing material-haul threshold also motivates a return. Actual travel, buyback and purchases use existing systems; no hidden stock knowledge or guaranteed availability.

**The Fallen II:** Remains searches are exclusive, five-second physical actions on the shared world clock. The hero remains on the actual death tile; the monster world continues and contact combat cancels the search. Real ownership transfers only at completion. LIVE and Table project the saved progress and suppress movement hints; neither owns the timer.

### Retreat liveness verification

A retreat candidate's endpoint alone is not proof of reachability. Prefer a canonical exit with a clear static segment for every surviving hero, using body-radius wall clearance; retain the existing fallback ranking only if no common direct route exists. Actual movement still uses the shared collision integrator and can be obstructed by other actors. No new navigation engine, schema field, duration limit or invulnerability. The blocked-exit regression reconstructs the former endpoint-only ranking and exercises the real shared motor through JSON checkpoint reload. Combat herbs and innate magic both have finite, decrementing charges; an unbounded healing cycle is not established by the current cue-based inactivity rule. Existing progress and retreat tests are now in core CI. Cue-history growth and more complex detours remain separate audit questions.

### Current P0 acceptance: movement and combat

Owner-observed solo and Temporary Party advance/retreat/LOS oscillation needs a reproducible movement trace. Preserve known-route and sight constraints, party cohesion and real retreat while removing proven loops. Diagnose map movement separately from arena combat. Current ordinary Ghoul HP uses the shared `ghoulPack.ts` profile; compare mixed parties and solo roles against actual packs before changing durability and damage. No replay padding. See [Roadmap](ROADMAP.md) and issue #428.

The canonical World Echoes projection observes successive committed states (`worldFeedProjection.ts`, `worldFeedCollection.ts`). During rest, `sleepEchoCapture.ts` routes every collected echo into an uncapped chronological recap instead of live toasts. Capture freezes after the dawn reducer and before new-day physical services. The Merchant Ledger shows three chapters: The Reckoning, Goods & Receipts, and While You Were Sleeping. Exact available recordings use the existing viewer; no matching recording means no replay link. Viewing from the ledger suspends its page and pauses the world, then returns to the same chapter. Same-tab reload restores the pending recap through the validated ledger session marker; cross-session recap persistence is not implemented. Interrupted rest returns committed partial notices to the live feed. No second simulation or save schema change.

### Exhausted floors and waiting

A fully explored or temporarily exhausted floor does not suspend its living explorers until dawn. The existing movement event re-evaluates the same real threats, visible allies, known resource sites and strategic goals. Waiting without a viable step remains legitimate; no synthetic movement, rewards or repeated completion notices. The old finished marker no longer excludes a living explorer from the scheduler or party formation.

Exhausted ordinary route resupply: an affordable first class weapon or sale-worthy existing material haul may motivate an elective return on a completed route, even without new loot. Respect the existing 7200-tick revisit window, current stair commitments, caution, known resource goals and available-boss candidates. Use the existing physical backtrack and portal; never invent stock knowledge, purchases or healing.
