# Dungeon Shop Master · Immersive UI Contract

### Cave Troll presentation quality rule (owner LOCKED; current Floor 10)

The Cave Troll arena's framing, volumetric art, directional lighting, 3D character animations, focus/fly controls, world-space health plates and hit effects are the **reference for every opt-in fight**. Different enemies get different authored arenas and attacks; Temporary Parties add actors and bars without downgrading the presentation. The ordinary LIVE/replay dungeon map stays abstract. The common stage and world-projection implementation is `combatSpectatorStage.ts` and `combatHudProjection.ts`; the Crypt is a themed art variant, not an alternate combat engine. The Floor-10 Temporary Party boss uses the shared 60-Hz group motor; the former Level-6 solo arena remains a historical/training visual reference.


The burial court and volcanic mine share one scene-local stone material pair per stage, contact shading and inlaid brass. Only the small deterministic CPU map buffers are reused across scene disposal. Static fittings are batched by finish. The mine platform follows the combat motor’s world-space lava radius. Its colour and rim never decide hazards. All decorative time samples come from the rendered combat frame. No animated surface advances the world. Review the initial camera and a low oblique angle in both stages, and keep the hit cues and plate text legible.

> **Current implementation contract, reviewed 2026-11-18.** Read this
> alongside [GAME_BIBLE](GAME_BIBLE.md), [ARCHITECTURE](ARCHITECTURE.md)
> and [ROADMAP](ROADMAP.md). Implemented capabilities and future packages
> are distinguished there; package numbers are not reserved.

## Prologue and first sale

New Game opens with the shop at rest. Watch Prologue is available alongside an existing save. Keep Voice, Pause / Resume (Space) and Skip (Esc) in the upper matte. In preview, Esc returns to the menu. Voice follows Effects on entry and can be changed for the film alone. If playback is blocked, offer Play voice and Captions only before advancing. The lower matte carries English dialogue even with audio off. Show the speaker above each opening caption. The Voice button controls all three speakers for this screening. Keep captions readable across the short fades, including when speech is off. Reduced motion holds one live composition per shot. Fade the title and mattes out into the ordinary first-person shop.

Keep the action above the subtitle matte. Show the pressure plate before Galvik shouts, hold on the fallen debtor after the warning, and track Tettel from the side of his grip. Lead the eye into the crypt on the return to the table. The wall rises to the adventurer’s right after “I know.”. Use the same stone relief, dark cut surfaces and room colours on both sides of the playable table transition.

The first-sale cue lives in the service brief with Galvik’s eye, highlighted keys and its own Skip control. Skipping the film leaves the playable tips available. Dismissing tips has no effect on future prologue playback.

## Galvik progression (v63)

The left shop glance owns the merchant level and narrow violet XP bar beneath the existing day/gold row. Click to open a compact bronze disclosure with the next five authored milestones, existing ability/item sprites, short labels and cumulative thresholds. It uses the same dismissal behavior, spacing, palette, dialog hiding and input modes as shop details. An earned level briefly glows and plays a mixer-controlled SFX; real committed shop rewards use the existing floating XP/level tokens. No new modal, art atlas, state authority or feedback engine. Honor reduced motion; the current cap shows MAX and accrued XP. See [progression](GALVIK_PROGRESSION.md).

## Galvik direct terrain tools (v63)

The bottom dock selects a brush, never a confirmation sheet. Hover a visible
tile for left/right action, cost and rejection reasons. A stationary click casts;
dragging still orbits. Active brushes reveal the divine floor perspective while
preserving the inspected dossier. The right rail remains observation information,
not an action form. Local effects continue during tactical time freeze; no
presentation frame mutates campaign rules. A fight on the floor does not disable the brushes; invalid tile edits still show their specific rejection reason. See [terrain contract](TERRAIN_INTERVENTION.md).

## Purpose
Galvik's **unnumbered cursed shop** is a first-person **cave**, not a desktop dashboard. Gameplay,
exploration and characters should remain visible; management is accessible
through contextual controls and focused overlays.

Reference art is **inspiration**, not a rigid wireframe or production asset.
This document is a maintainable implementation contract.

## Three information layers
1. **Glance HUD**: day, gold, core actions, active population, six item slots,
   plus a **conditional** compact live-service strip. Idle state is collapsed
   and translucent. No broad opaque backgrounds or second dashboard.
2. **Context world UI**: action toast, hero nameplate, item request, a small
   real-shelf crosshair action cue, placement previews, bed prompts and
   spectator context. Icons and short numeric labels first.
3. **Management**: roster, wholesale, debt book, credit dialogue, the staffed
   register, merchant ledger, build editor and campaign controls. Darker
   focused overlays are appropriate when readable records require space.

## Foundations
- Shop and LIVE share the `--ld-*` face, ink, gold, line, edge and shadow
  tokens from `src/liveDungeonInterface.css`. `src/shopInterface.css` owns
  the shop frame and sheets. Keep scene-specific rules scoped and reuse
  `uiIcon`, `itemIcon`, `renderHeroPortrait` and `echoIcon` across surfaces.
- A soft edge shade protects world-facing text. Use brass for actions,
  ivory for values and violet for Galvik. Keep explanatory copy in a
  titled control or a help disclosure. Preserve focus and short key cues.
- Sizes follow a 4px-based rhythm, with 32–44px interactive targets where
  space permits. Borders are subordinate to content, not the design itself.
- Shop and LIVE use a shared serif face and tabular figures. Test contrast
  against torchlight, dark rooms and bright effects.
- Core controls have stable DOM IDs, keyboard access, visible focus, semantic
  button text and shortcuts. `prefers-reduced-motion` must be respected.
- Tooltips may reveal text, but essential state must never be **icon-only**:
  quantities and danger states keep readable numbers or accessible labels.

## Icon registry
- All **items**: `public/assets/ui-item-icons.svg#<item-id>`, via
  `itemIcon()` in `src/uiIcons.ts`. Used by the stocking dock, wholesale,
  receipts, roster, wish bubbles and debt history.
- All **semantic controls**: `public/assets/ui-interface-icons.svg#<name>`,
  via `uiIcon()` and `setupInterfaceIcons()`. Do not introduce another
  competing atlas or emoji-based controls.
- The dynamic, canvas-rendered hero nameplate deliberately draws its own
  portrait, name, level, role, **real carried gold** and health bar, since
  it is rendered into a Babylon texture rather than the DOM.
- LIVE and recorded abstract encounter markers use the existing swords symbol
  in an alpha-enabled world-space emblem instead of a filled disc. LIVE
  counts are the actual starting participants, explicitly labeled AT START;
  current health and losses remain in the existing fight inspector. The
  same marker identity, picking and subjective fog rules remain in force.
- The live-service strip reuses `public/assets/ui-item-icons.svg` for a
  real restock item; do not create another request icon atlas. Gold uses
  the existing `public/assets/ui-gold.svg`.

## World Echoes and transient feedback (owner UI refresh)
- World Echoes use one compact semantic emblem, event title and actual observed identity/context. Canonical item and gold art and signed XP/HP values replace repetitive reward prose. The existing complete report remains available through Details and the action's accessible name; no clipping or death-location inference.
- The existing event targets, two-card queue, dismiss/expiry, death acknowledgement, sleep capture and preset/category preferences remain authoritative. Category filters use shared icon toggles with native checkboxes; duration and importance retain native selection and exact values.
- The encounter emblem (#466) replaces the active fight disc. World Echoes show actual participant portraits through the existing atlas, compact reward rows and whole-card hover.
- Shared floating reward feedback (#467) is transparent: centered icon/amount groups, outlined source text, shadowed art, and a centered final row. Same-anchor receipts stack without merging ownership. The original lifetime, eight-bubble cap, distance scaling and reduced-motion behavior remain. Shop/forge/checkout/restock/fishing and LIVE floor rewards use the same renderer; ordinary NPC wishes are transparent with a stacked item/timer, while credit/angry warnings, long prompts and nameplates retain their backgrounds. No change to simulation or reward ownership. Owner visual acceptance remains open.

## Surface coverage
| Experience | Contract |
| --- | --- |
| Shop header / day / gold | Tiny top-left glance; extra details behind disclosure |
| Hotbar | Six floating bindings with quantity and bag capacity. Manual fill preserves occupied slots and prefers available goods |
| Commission anvil | An affordable minimum-grade request replaces the normal wish bubble. The shop, forge and anvil show the minimum with a + until the actual grade is held. The count opens a list with portraits, prices, remaining offer time and Accept / Decline. Accepted rows show the due day, Ready, In queue or At till. New arrivals expand for 6.5 seconds with one mixer-controlled hammer cue per batch. Restore is silent. |
| Live service strip | Conditional small top-center chips for ready-to-pay customers, live expiring restock and credit requests; **F/click selects stock**, no automatic merchant action |
| Physical shelf focus | The wooden slot remains the only pick/collision target; each stocked unit is a real GLB-derived 3D mesh sharing its loaded geometry, not a billboard or UI sprite. Aimed slot shows item/count/capacity, left/right one-unit clicks, Shift+click fills/empties physical stock, not the assignment; held-cart/bag warnings. Middle-click assigns/toggles the selected quickbar product; a small physical paper label on the shelf lip persists at zero stock. No assignment dialog |
| Controls | Collapsed by default, expandable above the measured dock |
| Visitors / roster | Small glance cluster, full cards and tactical details on demand |
| Trade window | Inventory, Market and Recovered share one wallet, capacity and exit. Search the catalog, select an item and quantity, then confirm one quoted purchase |
| Forge | Four recipes, selected output and material needs. Time-limited customer orders show buyer, cost, deadline and pickup status. Forge, reserve or release one unit. Work the anvil shows heat or tension, strike ring, six markers, grade and earned stats. Quick forge yields Common. |
| Fishing | The pond stays visible. Alternate the indicated mouse buttons while tracking. Match the gold direction with the cyan pull during an escape |
| Debt Book / begging | Shared icons and controls, ledger-like typography and readable debt |
| Merchant ledger | At rest, overnight change and dawn balances alongside four priority World Echoes. Separate receipt and chronological recording chapters |
| Cashier | Two-stage timed receipt overlay opened from the real staff socket; item pictograms, real collected gold and tip, paid receipt remains visible; **E** explicitly takes the next physically-ready customer's cart without a modal/pointer-lock roundtrip, **Esc** exits; the GameStore is the only payment authority |
| Blueprint / placement / mining | Context prompt and real-world ghost; not a permanent sidebar |
| World nameplates / request bubbles | Portrait, level, role, gold and HP; individual icon-based restock/credit requests with real deadlines; one optional short role/item-aware customer remark above a visible NPC at a time, without intercepting world input |
| Normal-floor / Troll spectator | Compact panels, optional controls legend, same focus style. The shared ordinary and Floor-10 stages support world-projected HP plates and cue-driven floating numbers: gold hero→boss, red boss→hero, orange lava, green healing. Numeric HP remains in the bottom HUD. |
| Combat Lab model inspector | In the existing spectator toolbar, `Models` opens an explicit read-only asset inspection panel with a browser-local GLB file input, accessible animation selector, drag-orbit/zoom camera and Escape-to-return behavior. No saved fighter or combat details are written. The regular battle HUD and cinematic are hidden while inspecting. |
| Audio / notifications / campaign | Consistent accessible controls; LIVE enters immediately, local playback can show cinematic titles. |

## Adventurer Board and roster

The magical wall board is an operational LIVE glance, not a second archive or an event-only list of question marks. It uses `liveRosterCards` from `heroCardView.ts`, the same current hero projection used by E/R and the compact day HUD. It shows active/shop/fighting/fallen counts, up to ten prioritized living heroes (shop, critical health, combat, then depth), role, level, floor/activity, party size, trait sprites and current committed HP. The physical board (not the E/R roster) shows two actual equipment icons from the shared SVG atlas, explicit T1/T2 badges, distinct crossed-out empty hand/vest symbols, and parallel HP and blue EXP meters. EXP displays level-local progress from the shared Hero Card XP projection, not total career XP. Empty symbols are not economic items. Overflow opens the roster. The 1536×960 texture is sampled on meaningful roster changes and world ticks, not per rendered frame. Wall dimensions and placement authority remain unchanged.

The E/R roster keeps the shared Hero Card renderer. Expanded entries span the full row rather than stretching the adjacent card; the summary becomes a collapse control instead of duplicating the expanded identity. Empty slots use role-appropriate muted art and explicit names. All current heroes share the same information policy. The roster is read-only with respect to expedition willingness; the former merchant permission controls are removed. Current facts do not grant hero AI omniscience; historical footage and event signals remain authentic and separate. No campaign writes from presentation except existing explicit merchant actions.

The nightly book has accounting, receipts and the missed World Echoes folio, not a second hero roster. Overnight unlocks use the same accounting boundary as the nightly book. The XP disclosure takes priority over World Echoes and request bubbles. The service brief hosts skippable first-day tips. Alpha v63 only, no save migration. See [LIVE_BOARD_LEDGER_AUDIT.md](LIVE_BOARD_LEDGER_AUDIT.md).

- **One portal visual and service contract:** current normal customer arrivals
  and exits share one cursed doorway in the physical shop. Retained
  old `level4/level6` physical traffic keys are retired, not two visible
  dungeon-floor directions. Do not restore legacy Floor 4/Floor 6 signage,
  unreachable checkout lines or blocked entry paths. Placement and
  reachability tests must follow the new geometry. The shared double door retracts behind
  its stone jambs. Face the violet seal for O (trading hours) or E (attempt
  escape). Closed appears beside the day.
  In Dev Mode only, E opens the shop-style escape picker. Use the mouse or arrow keys and Enter to choose a numbered preview from 01 to 20. Home and End focus the first and last choices. **Next in order** runs the regular cycle. Esc dismisses the picker. Walk through the seal to enter or press E again to disarm the door.
  Keep the original reticle, day, merchant status and quickbar while walking beyond the seal. Suppress stale shop interactions and keep the HUD read-only. Dialogue sits above the quickbar without a movement tutorial. Hide the shop HUD during scripted endings, the false victory and the playable Ghoul fight.
  The three rotunda signs are mounted below the HUD and lift as the doors open. Proximity releases a latch. Backing away keeps the view open. Crossing keeps the reticle, mouse and held movement without a flash or a second key press. The ferry returns facing into the shop, clear of the seal prompt.
  The Table walks use the ordinary movement and look controls on the selected miniature. Reduced motion skips the descending view. Keep the receipt legible under the glass. The mimic’s last coin lands on the real counter with a single chime and “Hundred and one.” Leave the regular return quip out.
  In the tunnel, attach the cords to the posed cuffs. In daylight the glow travels across the actual hands and coat. Reduced motion keeps the edge and omits the camera dip and flying embers. At the wake, hold the close-up through the single subtitle “Your shift.” and the closing eyelid. Keep the shot free of cash and register cues.
  Q returns to the till, including during the rescue. Reduced motion suppresses the tunnel pull, fall roll and ferry sway. The hatch sequence uses brief blackouts and captions between glimpses. Only a completed rescue can leave Galvik downstairs.
  Keep the [spoken lines](ESCAPE_DIALOGUE.md) readable with Effects off. Never read a control prompt aloud. Show only the chosen outcome. Keep return lines on captions. Leaving with Q stops the active take. Keep the market order visible through an early purchase and remove its E prompt immediately after accepting the input.
  In the village, show the order in the existing caption with E when the buyer is in reach. Left-click works too. Keep the two pennies on the dream counter only. The market tune uses Music. Birds, thunder, burning timber and the claw use Effects. Stop the tune and birds before the strike. Reduced motion replaces the bright flash with a dark transition and suppresses the final camera turn.
  Keep the same crosshair and shop controls for the second seven rooms. Show “Sit down · E” within reach on all four sides of the chair. Keep cast and reel prompts in the caption, including during Galvik’s first line. Use the same caption for the contract choice. In the tower the player steers up and down with mouse look and movement keys. Face the door at the top to trigger the exchange. Keep movement live until a Ghoul reaches Galvik. Give the run cue in text as well as sound. Show “Jump · E” in reach of the well. Walking stops at the rim. A click can capture the mouse but only a new E press starts the jump. Q returns to work without a souvenir. The troll chase has no combat HUD. Start V10 at 20 seconds on landing and cut it at lethal contact. Leave the score silent until the cart title. The cart title fades before the first glimpse of the road. The subtitle follows the recorded speech and clears before Tettel appears. Music controls the original 20-second orchestral cue. Effects controls the carriage and passenger. Reduced motion removes wagon sway, waking blur, the extra blink and the reunion head tilt.
  In attempt 17, keep mouse look and use WASD, left-click to strike, right-click to parry or hold a block and Space with a direction to dodge. Space alone moves backward. Show the hunt number, incoming direction, enemy arena plates, player HP and stamina, with controls below the gauges. Show hit, miss and defense feedback only on real contact cues. Keep the subtitle lane clear. Reduced motion removes dodge dip, idle sway and the death roll. Q or Esc abandons the fight.
  In the abandoned shop follow the dusty footprints through the portrait and down the stairs. Wait for the player to face Tettel at the grave and press E or left-click. Leave the embrace and return silent. In the snow, show the knock prompt only when facing the occupied window within reach. The third spoon beat cuts directly to the till.

  In the registry keep the prompt above the paper. Underline the printed REFUSE or SIGN field under the reticle. A hit outside both fields does nothing. Use E or left-click to confirm, ring the auction bell, bid at one copper or take her hand at the house. The auction board shows the current price. Waiting passes the lot to Tettel. The mock credits roll over the royal balcony and switch to individual cards under reduced motion. Apply the scroll mask only to the roll. The walk home waits for player movement between conversations and for explicit contact at the house. Leave the bedroom quiet after the final answer. Music controls the two scores. Effects controls voices and the field.
- **Floor 10 gate:** show a truthful blocked-party attempt when fewer than
  two living, eligible, saved temporary companions reach the real Floor-9
  lower stair. Respect autonomous medium-term goals; no merchant permission grants a party.
- **Knowledge safety:** no future-state backfill of earlier reports,
  guaranteed fatality labels for missing heroes, leaked sealed outcomes or
  extrapolated success odds. Warnings such as "unarmed" and "low HP"
  inform the merchant without redirecting autonomous hero decisions.
- **UX constraints:** physical board remains placeable without breaking
  wall support or player access; E/R keyboard and pointer-lock recovery
  continue; expanded UI supports many heroes and responsive widths.
  Contrast and reduced-motion settings must stay useful in the dark cave.

The worldwide Hero Cards, live event feed and shared 50-ms shop/dungeon world clock are **implemented**. Some in-world wall texture, notification styling, discoverability and timeline polish remain future UX work; this section is not evidence of a missing LIVE clock. The authority and observation boundary is defined in [LIVING_WORLD_CLOCK.md](LIVING_WORLD_CLOCK.md).

## Invariants and review gates
- Never hide a campaign save **error** behind a collapsed panel. The Alpha 005 title screen keeps New Game, Load Game, validated import and recovery when required. Its ornamental dial uses the existing Galvik eye. It never indicates the current campaign time. The speaker opens the same music and effects controls as the shop, Lab and dungeon. Escape closes audio before leaving the current view. The in-world New Game control is replaced by Save & Main Menu. No world tick or autosave before title selection.
- Never move purchase or movement authority into presentation helpers.
- All five shelf-good item symbols remain distinguishable and share exact IDs.
- HUD dimensions remain narrow at 390px, 800px, and desktop 1440px.
- The register's paid state must never imply that another cart is already paid. The next-customer action stays disabled until `readyCheckoutHeroId()` and a real unpaid cart agree; merely viewing the next receipt or pressing E does not transfer value. Do not reattach the camera between consecutive registered customers; restore it when the overlay actually closes.
- The game stays keyboard operable without pointer lock; do not force
  unnecessary Esc/M roundtrips to handle the hotbar or cashier. Modal focus
  and pointer-lock restoration must remain understandable.
- The `#shop-shelf-focus` ray projection is visual and non-clickable; it
  must hide when nothing relevant is aimed at or when a dialog, mining or
  furniture blueprint owns the interaction. It must never replace the
  authoritative `InteractionSystem` stock/remove ray.
- The `#shop-service-brief` must show only physically present customers'
  active needs or an actually ready cashier head. Its current implementation
  hides when irrelevant, or when an open dialog or furniture blueprint owns
  the screen. Mining mode does not presently hide the top service strip.
  The **F** shortcut only selects an existing hotbar item; no transfer,
  purchase, credit grant or reserve belongs in HUD code.
- Existing valid current-version saves, controls, dialogues and gameplay tests
  must continue working after UI changes; add visual/geometry checks for
  changed layout. Unsupported older campaigns are **not** silently migrated.
- The current automated checks include `shopUiPass.spec.ts`,
  `shopHudLayout.spec.ts`, `controlsDisclosure.spec.ts` and the
  existing crowded-shop browser flow. This does not replace human
  assessment of legibility and repeated-action friction.
- Shared combat HP plates and damage numbers hide during optional local intro only, remain noninteractive, respect camera projection and bounded screen placement, and never invent damage in saved replays. Floating numbers are decorative for assistive technology; the portrait strip keeps each hero’s numeric HP readable. Reserve separate lines for projected names when fighters overlap. The new grab has a readable windup label and distinct grab/throw status cues. On the Tripo renderer a caught hero's existing model is visibly held between the actual animated left thumb, index and middle finger from successful contact until release, following the wrist's 3D motion; the airborne model then separates continuously from that hand and lands at the real motor location. The segmented legacy renderer remains a simpler fallback; the HUD uses only real recorded HP/lava cues and must not invent a hit for a missed grip.
- The speaker opens one viewport-bounded grid in every scene with separate Music, Track and Effects rows. Hide Track for a single score. Short screens scroll inside the panel. `#music-toggle`/`#music-volume` control the scene MP3 player; `#sfx-toggle`/`#sfx-volume` independently control synthesized effect feedback and the Troll arena ambience. Each range has a visible label and accessible name; toggles report `aria-pressed`. V arena opens with a temporary balanced mix of **Music 16% / SFX 40%**. The two sliders show these actual active levels; arena edits last for that arena visit only, while the prior persisted shop volumes are restored on exit. Mute buttons keep their usual persistent behavior. The scene track selector offers the prior authored track for each gameplay scene; preferences are independent of campaign saves. The title menu uses its own theme. No new arena toolbar is introduced.
- **Training SFX Lab:** The opt-in `SFX Lab` toolbar control is visible only for the unsaved V training preview. Its small, scrollable overlay exposes accessible independent Solo/Mute buttons by source and type, Reset mix, an optional collapsible 19-cue audition library and a bounded read-only activity feed. `aria-pressed` reflects active filtering. It never replaces the separate global music/SFX controls, never opens for saved footage or while inspecting models, and must not steal Space/Enter intro skips when focused.
- LIVE entry from World Echoes, map or hero view goes directly to the current committed fight with HUD and camera available. The world continues. Local recorded playback and Combat Lab retain optional cinematics (ordinary 5.2 s, boss 13.5 s); Dungeon Viewer LIVE music starts the default V10 fight track at its measured louder section (20 s); prior selectable scores retain their authored 5.2 s/13.5 s cues. Combat entry fades over 450 ms and return over 1.4 s, retaining the exploration playhead. Manual skip supports selected scores. Acoustic and visual acceptance of the final changes remains open. Space/Enter skips an active local intro. V/Escape closes the Lab; Escape returns from the LIVE arena.
- Batch shelf fill/clear is implemented through `GameStore.transfer`. Customer remarks use the same read-only world projection as request bubbles, but never replace their item icon or timer. One speaker is rendered at a time; the rate limit and short lifetime prevent dialogue walls. Private thoughts appear only for a centered shop customer or selected LIVE explorer. Italics, dots and a thought label distinguish them from spoken turns. Only visible spoken turns drive speech animation. Hide stale queue requests on service. LIVE replies require a displayed opening and a nearby listener. Recorded footage and Combat Lab stay silent.

## World Wide Hero Cards · Single visual source of truth

The project uses exactly one shared `HeroCardView` read-only presentation
projection (`src/game/heroCardView.ts`) and one DOM renderer
(`src/heroCard.ts`) with variants `mini`, `expanded` and `combat`.
The same two hero portrait atlases (original `hero-portraits.webp` and
the owner-supplied `hero-portraits-expansion.webp`), stable `heroPortraitIndex`, `ui-interface-icons.svg` and `ui-item-icons.svg`
are mandatory everywhere. Existing equipment names and icon IDs must
not be duplicated or redesigned in another view.

Entry points:
- **Shop:** hover a projected actual NPC to preview Mini. Alt-click the
  NPC to open the non-modal expanded card. The world clock and customer
  collision/shelf-selection remain untouched.
- **World Echoes:** level-up `hero-profile` click opens the global expanded
  card directly. The Feed does not need to open/close the whole Board.
- **Adventurer Board:** same Mini summaries and Expanded contents, retaining
  its filters, LIVE observation and last known contact reports.
- **LIVE Dungeon:** hero hover uses the global Mini, selected hero uses
  Expanded, with personally visible fog information and route preview.
- **Dungeon archive:** the optional Profile button reveals an expanded card using only recorded
  role, gear, HP, day/position/action; missing historical stats are unknown.
- **LIVE fights, saved Group Combat and V Lab:** `CombatPartyRoster` shows
  Combat Compact for every participating hero. Role, equipment, phase,
  attack, defense and recorded stamina come from genuine actor specs/frames.
  The old floating **world-space** HP plates and damage numbers stay in
  place. The side roster never duplicates those HP bars.
- **Floor-10 boss:** one Compact version uses the same renderer. The
  original Cave Troll HP plates and cinematic remain.

A Card is NEVER another simulation authority. In recorded contexts it
must never borrow current XP, levels, attributes, gold, inventory or gear
from the live roster. Only the immutable replay's recorded fields are
shown. Missing data is deliberately left blank or explicitly unknown.
The global panel does not pause shop, dungeon or battle clocks.

Do not add new per-context stat tables, portrait crop algorithms or
secondary equipment item icon atlases. Do not remove 3D combat health
plates or hit feedback when cleaning obsolete HTML inspectors.

### V.004 Hero Inspection usability and acceptance

- In the first-person shop, **F** opens the full worldwide Hero Card for
  the actual projected customer under Galvik's reticle. It takes priority over
  the existing **F = urgent restock item** shortcut only when a real hero is
  targeted; otherwise the original item shortcut still works. The former I
  key has no Hero Card binding. The small crosshair
  prompt appears only for a real eligible nearby customer, not a fabricated
  customer. While the card is open, release mouse lock and temporarily
  detach Galvik's FPS camera inputs, **without pausing** the shared clock.
  Closing restores the previous UI focus and normal camera controls.
- **Alt + left-click** on an actual projected customer is intercepted on
  `pointerdown` in the capture phase. A shop shelf/customer click must NOT
  already run before the inspection action, transfer goods, create sales or
  request pointer lock. Plain click still uses the existing merchant controls.
- Mini Card hover remains on true physical/shop and LIVE spectator entry
  points, but the Adventurer Board's inline Mini summaries do not create a
  redundant second floating Mini within the native board dialog.
- Ordinary and Floor-10 boss Compact combat cards use independent focus targets
  and accessible inspection buttons. The HUD maps **real committed phases**
  to corresponding action glyphs (parry, dodge, casting/healing, strike,
  hurt, death) and uses genuine HP ratio for danger-state border treatment.
  No second health bar or combat result solver is created.
- **Coal** has its own pictogram in the one canonical item icon atlas.
  Abstract loot tokens are retired; actual owned finds use their own item icons. A regression prevents catalog items without art.
- Responsive checks on phone/tablet/desktop verify the expanded card and
  close control stay inside the viewport; restoring keyboard focus works
  on Escape. Browser validation verifies actual shop NPC inspection and
  existing LIVE combat/cards without modifying the game world.
- Automated layout tests are necessary but NOT an artistic manual sign-off:
  review portrait cropping, target spacing, mobile device feel and audio
  against the deployed Pages build separately.

## Arena, recordings and training

The shared battle header identifies the source and floor. Only actual LIVE observation gets a green signal. A historical map retains its own saved hero and fog. In the arena the minimap and historical sidebar give way to the same party portraits in both modes. Focus a portrait for camera follow or use its magnifier for the inspector. Hover or keyboard focus reveals its equipment and attributes. Each fighter has one world-anchored vitality bar. The name projection uses the same identities as the party strip.

LIVE never presents an intro, transport, speed setting or clock control. Historical expeditions and the Floor 10 party boss tape share the local seek rail, speed, restart and play/pause controls. The latter closes directly to the shop. The archive uses a compact portrait chronology and exposes highlights only on demand. A saved replay and its day filter keep their existing retention behavior.

## Combat Lab configuration

Use Setup to open the training drawer. Starting a fight closes the drawer. Pause, single-step, restart, speed and the cinematic toggle remain on the stage. Hover the local clock for the fixture breakdown. The model inspector and sound debugger remain separate tools. Inspecting a model suspends this local fight, and returning restarts its configured fixture.

Production rules expose role, level, starting HP and role-specific T1/T2 weapon/armor, with derived damage/armor/max HP read-only. Custom experiments expose manual final values. A captured LIVE encounter locks configuration while its exact initial options are replayed locally. Keep the configuration panel above actor plates; party cards belong on the opposite side on desktop. No hover overlay may block settings. Compact party cards are hidden in the narrow Lab layout rather than covering its controls. Both modes share the combat motor and renderer.

## Recovered Goods Chest

One procedural wooden/iron chest with hinged lid, sign SELL LOOT HERE and open/closed state. E or click toggles intake. A customer reaches its protected service dock using existing physical navigation before shelves or requests. Floating text reports paid material counts and gold expense from actual committed receipts. The Buyback Log is read-only, not an item-purchase menu. No second merchant inventory or service motor. Art and audio acceptance are separate from automated transaction checks.

The Employees (J) dialog is separate from the Adventurer Board. Each known employee has a status and supported task priorities Off/1–9. The dialog reports actual collection, delivery, return and blocked routes. Cashier shows walking/serving status; Charity (credit) shows walking to a petitioner or serving the request; all priorities start Off. The quickbar shows available stock and reserved quantity; the actual employee cargo projects saved state. Existing dialog pause and pointer-lock rules apply.

Used-equipment offers use a single world-anchored customer bubble at the physical buyback dock with the item, price, remaining time and Accept/Decline controls (Y/N while targeting the NPC). No automatic purchase or extra inventory owner. Both LIVE scales show the committed looting pose and a small progress strip.

## Sleep folio and historical navigation

The canonical World Echoes projection observes successive committed states (`worldFeedProjection.ts`, `worldFeedCollection.ts`). During rest, `sleepEchoCapture.ts` routes every collected echo into an uncapped chronological recap instead of live toasts. Capture freezes after the dawn reducer and before new-day physical services. The Merchant Ledger shows three chapters: The Reckoning, Goods & Receipts, and While You Were Sleeping. Exact available recordings use the existing viewer; no matching recording means no replay link. Viewing from the ledger suspends its page and pauses the world, then returns to the same chapter. Same-tab reload restores the pending recap through the validated ledger session marker; cross-session recap persistence is not implemented. Interrupted rest returns committed partial notices to the live feed. No second simulation or save schema change.

No duplicate completed-rest toasts. The parallel generic event panels are scheduled for retirement in #426; the sales ledger, roster, employee UI and Expedition Archive retain their own responsibilities. Do not expose a fabricated historical link or invent missing footage.

## Visual language pass — shared portrait identity and LIVE navigation

The original 25-slot atlas uses calibrated source centers instead of equal 5×5 cell crops. The owner-supplied expansion is a 1024×1024 lossless WebP, 8×8 row-major grid of exact 128px cells, global indices 25–88 (H026–H089). HTML and both canvas owners share one atlas selector and crop calculation; the original atlas stays byte-for-byte unchanged. New heroes draw from a larger authored first-name and family-name pool, preserving two name rolls on the existing RNG stream. Starting and dawn-influx recruitment reserve full names across all living and fallen heroes, preferring distinct given and family names among the living. Existing saved names remain immutable; historic duplicate labels still use the existing read-only disambiguation. Authored female/male portrait categories are selected deterministically from the saved name and stable ID. All identities, including the original sixty name combinations, use the new atlas by default. The original 25-slot atlas is a technical fallback only if the preferred atlas cannot load or decode (or a category has no expansion entries). DOM and canvas use the same compatible legacy fallback index and original calibrated crop. At recruitment, when multiple names meet the same diversity priority, prefer an unoccupied living expansion portrait without additional RNG draws. Existing identities acquire their new deterministic portrait once with this asset update; later recruitment, death, party or equipment changes do not reshuffle them. The 61 female/male expansion slots serve ordinary heroes; three expansion slots are reserved for custom/unnamed identities. Populations above compatible capacity may repeat expansion portraits instead of mixing legacy art into normal play. No new save fields or migration.

The LIVE whole-floor toolbar displays one portrait button per confirmed physically present hero, with role border, level, active combat indication and accessible name. Clicking follows the real hero and opens the existing global inspector, including arena focus for an actor in the observed fight; a different floor actor returns to the map. A departed hero disappears and a historical recording does not inherit the LIVE strip. No direct hero control or extra world state.

### Shared item glyphs and transient reward feedback

Canvas textures now decode symbols from the same existing SVG item/semantic atlases used by HTML. Physical shelf assignment slips use the actual assigned item's pictogram and slot number; the buyback log retains readable receipt text alongside signed item/gold icons. Real buyback settlements display a 2.8-second world-space reward bubble at the actual rotated dock, with goods surrendered and actual hero gold gained. The same renderer shows real per-recipient treasure and ordinary victory rewards on the currently observed LIVE floor using the canonical World Echoes stream and committed ownership deltas (including directly equipped items and healing supplies). No old receipts, hypothetical loot, sleeping recap playback or archived footage create new live effects. Bubbles are bounded, non-pickable, depth-tested, fade on real presentation time, and honor reduced-motion preferences. No new gameplay event or save authority.

### Physical transaction feedback and register sound

The shared bounded shop reward renderer observes exact committed Store transitions. Paid baskets, tips and principal repayments are grouped by actual customer: one register chime and one receipt bubble per paid checkout, whether Galvik or Tettel operated it. Credit never plays the cash cue. The synthesized mechanical drawer/bell/coin sound uses the existing SFX master, stereo position and register-specific three-dimensional distance falloff (zero at 20m). Its location follows the movable counter. Sleeping, loading, remote spectator modes and hidden tabs do not emit shop sounds or reward bubbles.

Physical shelf deposits, credit, paid buyback, forge input/output and fishing catches use the same icon vocabulary. Fishing still records only the actual catch counter, not a fictional inventory product. LIVE floor level-ups, completed remains recovery and committed healing where a physical hero is observable reuse the floor renderer. Existing arena combat HP feedback is retained; archives do not fabricate new transactions. No campaign schema or economy changes.

In the shared 3D combat HUD, recorded successful heal cues now identify actual Herb consumption from the initial combat charges (herbs precede innate healer spells). The herb pictogram appears above the consuming actor; existing HP gain numbers remain unchanged. No herb is shown for an innate spell, a failed heal, a seek or a past cue on entry.


## LIVE dungeon owner playtest #445 (implemented by #446/#462, visual acceptance in #294)

Use a compact row of styled numbered floor buttons and the existing grouped hero portraits as the visible selectors. Whole floor is an explicit neutral camera button. The internal selected-floor value remains shared with Galvik's Table and archive return. Remove the duplicate LIVE party rail and unreferenced symbol legend; use recorded party portraits to follow companions on the historical map. Stack the encounter under those portraits so that neither covers the other. Actual active counts appear in a compact footer with the existing interface icon atlas and accessible labels. A separate noninteractive north-up minimap SVG projects the spectator camera's ground footprint; it is not hero LOS, gameplay state or a minimap click target. Hidden knowledge remains governed by the existing personal-fog projection. Existing encounter, replay, combat and keyboard controls remain available. The implementation issue is closed; outstanding visual acceptance is consolidated in #294. No actual browser visual acceptance is claimed by this documentation update.

## Shared personality sprites (Trait 2.0)

Use the owner-supplied nine 256px transparent PNGs under `public/assets/traits/`. Positive green, neutral gray, negative red. The canonical catalog supplies the paths, accessible names, categories and real-effect descriptions. `renderHeroTraitStrip` is reused for compact/expanded/combat hero cards and LIVE portrait buttons. The physical board draws the same files on its existing canvas. Expanded cards identify a genuine empty list as “No personality traits”; unrecorded traits remain absent. Native titles and keyboard-focus descriptions are presentation only. Historical expedition cards may display captured traits, never a later roster lookup. No new gameplay or hidden-knowledge authority. See [Hero Traits](HERO_TRAITS.md).

### LIVE hero selection (#476)
On the LIVE floor map, portrait clicks, TAB cycling and direct map-token picks share the existing contextual dungeon profile, including personally observed tile, tactical step, visibility, actual HP and carried goods. They never open a second global profile. Pointer selection returns focus to the observation canvas; native keyboard activation retains toolbar focus. The global inspector remains available for explicit shop/world and separate opt-in arena inspection; historical footage retains recorded data.
