# Dungeon Shop Master — living Game Bible

## Current gameplay baseline — Alpha v60 candidate (2026-12-17)

- [#594](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/594) merged as `e1381db`; exact-head CI [49899131862](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/49899131862) passed. This is technical evidence, not owner visual, audio, performance or campaign-balance acceptance. Current-format saves only; start a new game. No migration from v59 or earlier.
- Floor 01 is the Forgotten Catacombs, with authored Wallbreaker seals, the cursed Forgotten Crystal and persistent shared geometry. The crystal kills its first collector; recovery through Tettel's Graveyard unlocks +25 mana capacity. Floor 02 is The Flooded Halls: four seeded basin templates, alternate banks and a drowned central sluice. Deep water delays ordinary movement, not tactical combat responses. Heroes use observed information and remembered traps, never remote commands.
- Galvik's powers: Wallbreaker (20 mana), Ebb (35; lowers water for 60 unpaused real seconds), Dredge (25; moves loose salvage to the pond). Base capacity 100, regeneration 1 per five game minutes of committed time, landed fish restore up to 15. No charge for a blocked cast. Free observation and tactical pause remain available. A real submerged chest can loosen one deposit; Dredge and a landed fish settle one Iron Ore into the workshop reserve, not hero cash or extra loot.
- Tettel accepts one explicit corpse recovery assignment, uses the physical shop portal, searches the source floor, carries the body back through intervening stairs and deposits it in the cellar Graveyard. Ordinary automatic hero corpse looting remains frozen. Unique relic ownership is canonical in `uniqueRelics.ts`, not a separate duplicate inventory; the Surveyor's Plan can be purchased for 12 gold or recovered through the Graveyard. No automatic relic respawn after collector death.
- [#593](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/593) added personal forge requests, six-hit two-face hand forging, Common/Fine/Superior/Masterwork grades independent of tier, real quality through stock and combat. Quick forge produces Common. Customer pickup still requires physical commerce. [#592](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/592) added event-grounded speech and trap knowledge; long-term Hero Memory & Relationships (#566) remains frozen.
- Floor 03 (Lantern Galleries) retains its seeded geometry and site identities but derives a static dark shortcut and lit alternative from the actual connected map. Darkness caps shared sight at two tiles and adds a preference cost to known route search; LIVE, personal fog and table render the same mask. Lumen temporarily restores normal sight and removes the dark-route preference for heroes and monsters alike. It costs a provisional 30 mana and lasts 60 unpaused real seconds; saved `galvik.lumenUntil` uses the committed clock. Blocked casts cost nothing. Current sight changes, but historical visited-position sight remains conservative: no retrospective discovery or extra persistent memory is fabricated. No new items or enemies. Historical replays retain the static lighting blueprint; transient light history is not recorded. Floors 04–09 retain the existing generator; Floor 10 remains the single real Cave Troll party encounter. New floor themes, enemies, tiers, reward gates and Floors 11–20 are design proposals, not shipped features. HQ visual and wearable-art work stay frozen; retain the lean CI and outstanding manual gates.

> Current contract: Alpha v60 (Forgotten Catacombs, Flooded Halls and forge workmanship). Current design and lore; [Architecture](ARCHITECTURE.md) and [Roadmap](ROADMAP.md) distinguish implementation and acceptance.

Ordinary chambers have deterministic presentation themes: pillared hall, burial crypt, treasure vault, guardroom and eligible deep forgotten workshop. Vault chests contain two or three ordinary goods, and eligible deep Forgotten Workshops contain existing forge salvage. All rewards come from genuine physical site contact and existing party ownership. Crypt chests replace mana slots with herbs and guardrooms replace those slots with T1 gear; all chest weapon slots can yield any existing starter class weapon. The campaign-unique Surveyor's Plan is a deep treasure discovery, acquired through physical buyback for 12 gold or the Graveyard, enabling shop expansion tiers 2 and 3. Its single relic record persists after collector death; no automatic respawn.


**Combat contract:** All live encounters and the isolated Combat Lab use the same 60-Hz group motor, hero attributes, gear, tactics, defense and physical retreat policy. Enemy abilities and terrain may differ; hero rules do not. There is no elapsed-time fight cap. After 30 seconds without an effective HP cue or measurable retreat advance, the shared progress policy requests retreat; persistent blockage can resolve as a recorded stalemate. Combat can cross day boundaries. Stored positions are capped at 2,401 frames, preserving the initial frame and latest minute at 10 Hz; older positions are thinned, not the combat events.

## Hero voices and remembered traps

Heroes can express an actual need, purchase, debt repayment, item gain, retreat or request for help. Focus a customer with the crosshair or select an explorer to see private thoughts. Companions can answer one another while together. Survivors remember the location of a trap that hurt them on that floor. A travelling party can use a member’s experience to take a known detour. The warning reveals nothing about a reset. If there is no safe route, crossing still risks normal damage.

## 1. Identity and player experience — LOCKED

**Dungeon Shop Master** is a dark-fantasy first-person shopkeeping game. The player is **Galvik**, a greedy, sharp-tongued merchant bound to his cursed shop. Galvik's dark humor belongs in character and atmosphere; the player UI must remain legible and fair.

- **Player fantasy:** run a tangible cave shop, order and arrange goods, serve individual adventurers, issue credit and profit from danger while discovering what happens to real recurring customers.
- **Heroes have agency:** equipment, budgets, needs, traits, goals, risk and actual damage matter. They choose purchases and expeditions themselves. Galvik can influence them *indirectly* by what he sells, not command their attacks or movement. Heroes can have zero to three distinct traits, including several positive or negative traits. Personality is not a mandatory balanced bundle; see [Hero Traits](HERO_TRAITS.md).
- **Consequences are genuine:** a bought sword, armor or herb must affect authentic inventory/combat/recovery rather than trigger a fake “you saved them” event. Real death, debt, finite treasure and unlucky decisions remain possible.
- **Three progression tracks:** Galvik's shop/economy, individual hero lives/relationships, and persistent dungeon discoveries/difficulty. A compelling day yields visible choices, not simply an extra ledger entry.
- **Tone:** atmospheric and sometimes cruel, with coherent character and dungeon history. Avoid detached features, lore patchwork and arbitrary comedic UI abuse.

## 2. Implemented now

**Release status:** Alpha v60 campaign schema; V.005 ALPHA is the displayed title and HUD label. No final release or manual acceptance claim.

| System | Implementation status |
| --- | --- |
| Physical shop and customer economy | **IMPLEMENTED:** first-person room, mining, modular four-slot shelves, furniture/portrait placement, real inventory and wholesale, unpaid carts, staffed receipt minigame, debt, saved physical NPC traffic and service decisions |
| Cellar and forge | **IMPLEMENTED:** portrait passage, stairs, fishing, physical automatic material intake, class-compatible T2 crafting and physical merchandise; Galvik's Table shares the LIVE projection and camera handoff |
| One saved paced world | **IMPLEMENTED:** same deterministic 50-ms world clock for in-day shop, spatial expeditions and actual fight scheduling. Bed interaction closes the day |
| Heroes and renewable dungeon | **IMPLEMENTED core, PARTIAL art/content:** saved autonomous goals, real class-dependent capped progression, seeded connected **ordinary Floors 1–9**, common-site regeneration, Temporary Parties and physically connected shop-return journeys. Unique authored deep-floor content and full-run tuning remain unfinished |
| Boss | **IMPLEMENTED LIVE:** one Cave Troll on **Floor 10**, fought by an actual prepared **2–3-hero Temporary Party** in the shared 60-Hz motor; saved event/replay, telegraphs, dodge/parry, grabs, throws and lava. |
| LIVE information and observer | **IMPLEMENTED core:** global World Feed, worldwide Hero Cards, in-world Board, bounded magical death signals, history, read-only LIVE spectator for ordinary Floors **1–9**, optional 3D fights and authentic Floor-10 party recordings. Observation never controls a hero |
| Replay and night accounts | **IMPLEMENTED core:** immutable recorded fights, today plus two prior days of rolling footage and up to 12 player-pinned recordings; three-chapter nightly merchant accounts and missed World Echoes |
| Quality and tooling | **IMPLEMENTED trial:** real Tripo Ghoul, crypt arena, multi-Ghoul fights, V Developer Combat Lab and interpolated presentation, 21 Ghoul WAV + 11 Troll MP3 samples, distinct battle music |
| Release acceptance | **PARTIAL:** two 200-day Forge campaigns completed with genuine boss victories; manual shop, combat, visual/audio/FPS acceptance remains open |

**Implemented does not mean final polish.** The Tripo troll/ghoul rig, hit contact alignment, audio mix, multiple-enemy camera composition and hardware FPS still require actual human observation. All externally added animation sources must remain intact until explicitly reviewed.

## 3. Core gameplay rules — LOCKED

Ordinary combat and autonomy: All live encounters and the isolated Combat Lab use the same 60-Hz group motor, hero attributes, gear, tactics, defense and physical retreat policy. Enemy abilities and terrain may differ; hero rules do not. There is no elapsed-time fight cap. After 30 seconds without an effective HP cue or measurable retreat advance, the shared progress policy requests retreat; persistent blockage can resolve as a recorded stalemate. Combat can cross day boundaries. Stored positions are capped at 2,401 frames, preserving the initial frame and latest minute at 10 Hz; older positions are thinned, not the combat events. Visible pack composition, HP, gear, experience and traits guide hunting and pursuit. Heroes can trap themselves in dead ends; repeated ineffective flight or waiting raises local desperation, allows a risky connected breakout, or leads to a normal physical confrontation. Safe openings still take precedence, and personality changes willingness rather than combat stats. Ordinary LIVE retreat requires a currently open neighboring map tile; the arena cannot grant an escape into a blocked route. Wounded Ghouls and pack casualties persist until the site is cleared and renewed. The final clearing party receives the site's one deferred reward; no passive enemy healing in the initial policy. Shopkeeper influence remains indirect. [Prior v48 evidence](https://github.com/testlearnernord/Dungeon-Shop-Master/blob/2ffe54525d01077a4f4153774823dcd44700dc60/docs/ALPHA_V48_ACCEPTANCE.md) and [issue #294](https://github.com/testlearnernord/Dungeon-Shop-Master/issues/294).

### Shop

- Fresh campaigns have **no shelves** and no magically stocked display. Build independent four-slot shelves and fill them from Galvik's real bag. Galvik assigns sellable products to individual slots (even without inventory); assignments survive stock depletion and shelf relocation until explicitly changed or cleared. Purchasing wholesale costs actual gold.
- Furniture and excavation follow a **single** physical placement and reachability contract. Moving fixtures cannot trap customers, bypass queue access or destroy required bed/staff-side access.
- Customers reserve merchandise in **unpaid carts**. Only completed staffed checkout creates sales income; approved credit is a debt, not a cash sale. Unserved goods return, not vanish or become fabricated purchases.
- Restock requests and queue traffic follow genuine simulation and saved world time. The player must physically deliver service; **F** is only a hotbar shortcut.
- Real **outside-gate departure** starts bounded recovery on the existing world clock. Injury and owned supplies determine its duration. Recovery consumes an owned healing dose at its scheduled deadline; additional owned doses can extend treatment if the same resupply threshold is still unmet. No free HP or instant teleport.

### Heroes, combat and records

- Heroes have independent HP, equipment, gold, inventory, roles, intentions and histories. **No hunger or starvation.** Waybread and Healing Herbs restore HP; a monster attack or actual trap may cause a fatal zero-HP outcome.
- Parties are voluntary and temporary. A shared chest, enemy or renewable site cannot be consumed once *per member*; finite treasure and recorded fight outcome belong to the actual encounter.
- All combat results come from deterministic actual steps. Boss cinematics, spectator cameras, animation, music and SFX can only *present* authentic cues.
- The magical LIVE Board and E/R roster expose committed current hero health, level, role, gear, floor and activity. This is a merchant information tool, not hero AI knowledge or control. Historical records never borrow present data; detailed geometry and combat footage remain explicit viewer actions.
- The compact timeline covers today and the previous two completed days. At most 12 manually saved authentic recordings persist beyond the rolling retention policy. A marker without video must never become manufactured footage.
- The authored Cave Troll presentation is the quality reference for shared combat. LIVE entry from World Echoes, map or hero view goes directly to the current committed fight with HUD and camera available. The world continues. Local recorded playback and Combat Lab retain optional cinematics (ordinary 5.2 s, boss 13.5 s); Dungeon Viewer LIVE music starts the default V10 fight track at its measured louder section (20 s); historical selections retain their corresponding 5.2 s / 13.5 s cues. Exploration-to-fight fades use 450 ms and return fades 1.4 s, retaining the exploration playhead silently during observed combat. Manual skip supports the selected scores. Acoustic and visual acceptance of the final changes remains open.

## 4. Implemented topology and open content

The [Living Dungeon design](THE_LIVING_DUNGEON.md) supplies the deeper current contract.

- **IMPLEMENTED design topology:** the shop is Galvik's single cursed, **unnumbered realm**, not ordinary Dungeon Floor 5. Normal arrivals and exits use one physical threshold, and the saved `shopRoom` and hero `"shop"` location are canonical in Alpha v60. Historic room names are source-module labels, not extra saved doors or a numbered shop.
- Heroes choose **stay / deeper / higher** based on individual medium-term goals such as farming, testing gear, survival or progress. Plans and actual inter-floor movement persist; authored deep-floor variety remains open.
- **IMPLEMENTED core:** from any ordinary floor an upward/return choice may lead by physically connected, saved backtracking and timed portal transit to Galvik's shop. This is an expedition abort, not a free teleport; actual 3D crossing/reentry still requires playtesting.
- Returning customers recover outside both shop and dungeon for an initial **20–240 unpaused seconds** (initial tuning), then resume at their remembered floor entrance. Checkout, credit and walkout eligibility follow the current actual shop visit.
- Common opponents, traps and chests refresh on saved intervals across ordinary Floors 1–9; unique boss victories and persistent discoveries do not respawn as common loot.
- **IMPLEMENTED gate:** ordinary Floors 1–9 lead to the **Floor-10 Cave Troll**, which requires a real saved Temporary Party of two or three independently ready heroes. They evaluate actual preparation and reach the lower stair together; the merchant has no permission action. Alpha v60 is the only supported campaign schema. Reject v59 and earlier explicitly; no migration or legacy adapter. Current-format Save/Load must be deterministic. Authored variety and manual gameplay acceptance remain open.
- Full 100-floor progression is a long-range fiction/ambition, **not** a claim of implemented, promised or budgeted launch content.

## 5. Galvik and the story

**LOCKED:** Galvik is a cursed merchant whose greed is central to the shopkeeper fantasy. He has a past, tangible personal objects in his room and a darkly comic voice. Heroes die, survive, return and carry their own consequences. The dungeon must have a coherent identity rather than being a random backdrop to separate shop and arena games.

**OPEN / NON-CANON:** precise origin and enforcement of Galvik's curse, whether dead adventurers become Ghouls, a singular extremely greedy adventurer becoming a bound shopkeeper, potential transfer of the curse to another character, 400-year service, a new protagonist/NG+, the ending choice, specific alliances and a broader 100-floor mythology. These are promising *story concepts*, not locked implemented triggers. A previously discarded amulet should not be smuggled back as a mandatory explanation.

**Implemented:** the physical cellar, fiancée portrait passage, open side aisles, fishing pond and functional forge exist. The pond is usable on first arrival. At the anvil, Galvik can hold a missing upgrade for a paying customer until their original deadline. The customer still needs a stocked shelf and checkout. Gear quality ranges from Common through Fine and Superior to Masterwork. It affects combat independently of tier. Hand forging rewards accurate strikes on both faces. Quick forge produces Common. Only the shop has mineable walls. T1 gear is wholesale; T2 class-specific weapons and armor are crafted using owned materials. **Deferred:** expanded material economy, permanent social leadership and individual hero wearable rigs remain separate design work, not automatic commitments. Any new monster or hero must respect actual rig/equipment requirements and the existing [asset pipeline](MONSTER_ASSET_PIPELINE.md).

## 6. Rejected or superseded

- Hunger/starvation, including disguised stamina-as-hunger systems.
- Fake Morning / Midday / Evening authoritative engine phases and mandatory three-phase dungeon snapshots; the saved world clock replaced them.
- Endless automatic permanent replay video storage, fabricated missing expedition footage or resimulating a watched fight.
- Multiple independent fight engines or a second dungeon authority for better-looking viewers.
- Mandatory travel back through every dungeon floor or arbitrary five-floor shop outposts in the **approved target design**.
- Promoting a speculative curse-transfer ending, a concept image or an AI sketch straight to canon.

## 7. Decision hygiene

Gameplay changes must update the **existing** status lines rather than prepend another dated PR paragraph. Mark **IMPLEMENTED**, **PARTIAL**, **PLANNED**, **OPEN**, **REJECTED** or **HISTORICAL** accurately. Only explicit owner approval locks previously open lore or mechanics. Git history is the detailed chronology.

**Recovered Goods Chest:** a fixed, hinged shop chest marked SELL LOOT HERE. Open accepts affordable ore, coal and Ghoul Leather before the customer browses; closed skips intake. E or click toggles acceptance. Other finds stay owned. Actual paid receipts feed the workshop reserve and merchant expense ledger. No manual loot purchasing screen.

### Tettel and employees

Tettel (prototype name) is Galvik's first employee, outwardly almost identical to the dungeon Ghoul. Non-aggressive and persistent, he returned despite Galvik's initial hostility. Galvik hid him in the cellar when he frightened customers. Over decades of watching Galvik he learned basic shelf and register work. He is reliable but slower than the player, and frightened customers never tip him. His tasks are restocking, cashier service and optional charity. C2 adds actual physical restocking from the shared bag through the cellar chest. Tettel never sets shelf assignments; he reserves matching units, carries them to a reachable assigned slot, and returns unused stock if Galvik takes over. D adds autonomous cashier service at the real register. Tettel earns no customer tip; Galvik's manual checkout takes precedence. E adds opt-in charity as existing full-price credit, not a gift: Tettel approaches a waiting petitioner, rechecks need and available stock, and grants one item through the same debt ledger as Galvik. Manual conversation takes precedence. See [Employee Foundation](EMPLOYEE_FOUNDATION.md).

**The Fallen:** Ordinary-floor dead heroes leave persistent physical remains. Automatic adventurer corpse looting is frozen. Galvik may dispatch Tettel for one real recovery job; he carries the body back to the cellar Graveyard. Used gear remains a manual purchase at the Recovered Goods chest, unlike automatic materials. Price, demand and presentation remain subject to playtesting.

### Sleep, observation and gameplay priorities

The canonical World Echoes projection observes successive committed states (`worldFeedProjection.ts`, `worldFeedCollection.ts`). During rest, `sleepEchoCapture.ts` routes every collected echo into an uncapped chronological recap instead of live toasts. Capture freezes after the dawn reducer and before new-day physical services. The Merchant Ledger shows three chapters: The Reckoning, Goods & Receipts, and While You Were Sleeping. Exact available recordings use the existing viewer; no matching recording means no replay link. Viewing from the ledger suspends its page and pauses the world, then returns to the same chapter. Same-tab reload restores the pending recap through the validated ledger session marker; cross-session recap persistence is not implemented. Interrupted rest returns committed partial notices to the live feed. No second simulation or save schema change.

The owner prioritizes purposeful dungeon movement and believable party decisions over new content. Legitimate caution and retreat remain important; repeated advance/withdrawal with no progress is a defect to investigate. Ordinary battles should offer meaningful exchanges and role contributions; duration, Ghoul HP and damage remain balance questions, not established targets in the runtime. See [Roadmap](ROADMAP.md).

### Base-game hero scope
Recruitable adventurers use human portrait references only. Elves, dwarves, orcs, skeletal, scaled, horned and other ambiguous exotic fantasy forms are deferred; potential later expansion is not a committed feature. Monsters and Tettel are unaffected. Preserve human diversity, all existing classes and gameplay rules. The 34 approved human expansion portraits use the shared identity projection; 30 deferred art slots remain archived in the immutable atlas. No race gameplay or DLC system is introduced.
