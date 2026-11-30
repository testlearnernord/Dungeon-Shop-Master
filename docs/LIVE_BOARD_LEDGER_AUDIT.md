# Observation, World Echoes and merchant ledger — current contract

Strict Alpha v54. This file owns the observation and sleep presentation contract; it is not a second world model.

## Current facts, live signals and historical footage

- `heroCardView.ts` supplies the shared current hero projection for the Board, roster and inspector. The hero's personal perception remains limited to actual observed tiles and contacts. Observer selections never feed AI.
- `worldFeedProjection.ts` projects committed events and actual successive deltas into canonical entries and exact target identities. `worldFeedCollection.ts` observes every relevant committed transition and deduplicates occurrence IDs. Live toast preferences and queue limits apply to presentation, not observation or collection.
- `worldEventFeedHud.ts` is the canonical live notification surface. Its death signal is not omniscient knowledge of the death cause; clicks follow actual committed targets.
- `expeditionArchive.ts` and the H Archive list genuine recorded highlights and bookmarks. `replayRetention.ts` retains footage for the current day plus two prior days and up to twelve pinned recordings; expired footage does not erase the underlying facts. Ordinary spatial tapes and Floor-10 group tapes reuse the common recorded combat presentation. No replay re-simulation.
- The generic Recent Events and Full Day Report surfaces are being retired by #426; that PR was pending at the source checkpoint. Sales receipts, buyback log, debt book, current roster and Expedition Archive retain their own responsibilities. Not every raw event is a World Echo.

## Rest and dawn

1. Hold E at the bed. The browser advances the real shared physical/world callbacks in bounded batches behind the rest screen, without hidden roster-board texture or day-HUD painting.
2. `sleepEchoCapture.ts` collects canonical entries in observation order, without the live toast cap or category filtering. Existing toast timers pause; completed-rest entries are not delivered again as wake toasts. Interrupted rests release already committed partial notices.
3. At dawn, freeze the recap immediately after the day reducer, before the next physical service step. Observation ticks are not necessarily exact original event timestamps. Preserve visits, carts, employee work and committed event identities.
4. `merchantLedger.ts` displays The Reckoning, Goods & Receipts, and While You Were Sleeping. Accounting covers the closing day, while the missed echoes cover the actual rest interval.
5. `ledgerSleepEchoes.ts` validates the recap boundary and resolves only an exact extant recording. Ordinary recorded victories, party-boss recordings and resolved death footage can link to the shared viewer. Live-only starts/locations, expired or unresolvable recordings are descriptive rows. No unrelated tape substitution.
6. Historical navigation suspends the folio and pauses world time. Returning restores the same chapter and focus without another settlement. The existing tab-scoped session marker restores a pending folio after reload; missing or invalid recap is explicitly unavailable. Durable cross-session recap persistence is not implemented.

The #425 real replay contract passed the full-day audit and is merged. #427 extends the normal-wake gate and corrects same-day party formation identity; its merge was pending at this checkpoint. See [Roadmap](ROADMAP.md) and [implementation evidence](WORLD_ECHOES_SLEEP_AUDIT.md). The archive picker remains a live programmatic dependency, not a removable dead module.

## Verification

Check actual shared tick counts, frozen dawn boundary, no hidden toast creation or duplicate wake notices, accurate replay selection, unchanged world state during ledger playback, return and reload. The full-day sleep audit is explicit; a passing fresh-campaign timing is not a stocked-shop benchmark or a manual playtest.

[Architecture](ARCHITECTURE.md) · [World clock](LIVING_WORLD_CLOCK.md) · [Floor spectator](FLOOR_SPECTATOR_CONTRACT.md)
