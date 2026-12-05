# Hero strategic utility (experimental, shadow-only)

**Status: PARTIAL experimental scorer and observer, not production behavior.** Parent: verified #443. No second simulation, saved field, RNG, clock or gameplay change. Weights are explicitly initial hypotheses. Do not treat agreement with today's rule cascade as correctness, or disagreement as improved outcomes.

## Direction

Each eligible ordinary explorer considers exploration, known treasure, visible hunt, local party opportunity, shallower/deeper travel, resupply and waiting. Legal actions are separated from numeric preference. Own HP, class gear, wallet, carried goods, personal map knowledge, currently perceived threats and peers drive the scores. Personality factors use membership of the canonical v55 trait array (brave/careful/generous, curious, reckless/greedy/stubborn), including empty and same-category combinations. Quiet/talkative have no invented strategic effects; curious/stubborn remain shadow-only. See [Hero Traits](HERO_TRAITS.md).

Forced urgent return or an already committed backtrack wins over elective preferences. Existing depth readiness and withdrawal constraints apply. A known local opportunity can compete against shopping. Current-plan commitment fades over 1200 ticks; stubborn heroes receive a stronger initial bonus. This is a scored proposal, not a complete future switching policy. Do not infer a safe route, available shop goods, a guaranteed party or a boss admission from a high score. Floor 9/10, active combat, corpse searches, physical checkout and tactical movement are outside the first experiment.

## Personal experience

The audit observer records actual per-hero shop receipts and explicit unavailable walkouts until an actual outer-gate departure. No need/cannot afford is not stock failure. A visit with both service and unavailable is mixed, not a complete failure. Consecutive wholly unavailable visits reduce the elective shop score by at most 30 points with decay over 14400 ticks. Actual later service resets that count. This memory lives only in the observer, not the campaign. It cannot grant shelf knowledge or prevent emergency return. Persistent visit feedback, exact item-level need and memory of combat outcomes are later design and save-contract work, not yet implemented.

## Shadow validation

Run on this revision only:
```sh
node --experimental-strip-types --test tests/unit/heroStrategicUtility.test.ts
AUDIT_DAYS=5 AUDIT_SEED=42 AUDIT_MODES=absent,forge-used AUDIT_PROGRESSION_LOOP=1 AUDIT_UTILITY_SHADOW=1 node --max-old-space-size=6144 --experimental-strip-types tools/analysis/gameplay-100day-audit.mjs
```
Repeat with seed 7351 if justified. No new permanent CI workflow. The optional module is loaded only with the explicit shadow flag; historical baseline runner copies do not need it. JSON contains actual-plan vs shadow-winner cross counts, traits, feedback exposure and bounded disagreements including component scores. The live campaign must remain bit-for-bit unchanged when the observer is enabled (compare all non-shadow fields, accounting for metadata). The sampling cadence is 200 ticks, not every decision. Audit storefront is idealized; no actual Tettel traffic. First verify unit tests and the read-only invariant before interpreting scores. No production activation until reviewed. A later matched candidate should preserve real movement/party/combat ownership and measure oscillation, repeated visits, death, progression, supply and costs.

## Verified parent checkpoint

#443 at 0899a44: CI 46875058424 and progression run 46875058452 succeeded. Compared to scheduler-only 28e5190 in both supplied seeds, need-without-return intervals 5832 -> 2354, starter-weapon exposure 4450 -> 1219, portal visits 58 -> 71, sales 1018g -> 1080g, armed 28 -> 29, ordinary wins 179 -> 189, deaths 4 -> 3, treasury 337g -> 302g. In absent shops visits 89 -> 260 with no purchases. These findings motivate bounded shop feedback rather than forcing visits or pretending that an empty shop has stock. No merge or deployment implied.


## First observed campaign and revision

[Run 46907124885](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46907124885) on c12d55a passed focused tests, TypeScript build and exact same-revision report/state-digest parity, seed 42, one full day each with absent and forge-used scripted service. Identical state samples do not prove every unsampled transient, but no observed gameplay difference. Both treatments had identical non-shadow reports.

| Service | Samples | Comparable plans | Agreement | Forced samples | Proposed shop | Proposed party |
|---|---:|---:|---:|---:|---:|---:|
| absent | 925 | 903 | 639 | 422 | 571 | 30 |
| forge-used | 1050 | 1024 | 780 | 212 | 239 | 36 |

Absent: 22 walkouts, 0g paid; supplied: zero walkouts, 321g paid. Shadow proposals are sampled time exposure, not decisions taken. In supplied, 105 explore -> ascend comparisons and 12 hunt -> ascend suggest overbroad upward eligibility. Initial scorer mistakenly used next-depth readiness as a reason to leave current terrain; correct to existing canonical current-depth experience/readiness, actual class weapon, reckless Floor-2 exception and resident health. A visible unsafe pack alone belongs to tactical response; only an unsafe position with no local frontier, known chest, viable hunt or visible support can independently motivate strategic ascent. This is a conservative shadow hypothesis, not a safety guarantee or change to the live motor. Current-floor readiness helper is merely exported, original callers unchanged.

First report also shows 135 explore -> shop samples in absent service despite visit feedback. Do not assume feedback failed or helped from these counts alone. Add exact per-sample counterfactual removing only feedback, separating forced and discretionary comparisons, and count eligible shopping exposure, nonzero penalties, removed-feedback shop winners and changed recommendations. Stratified examples now retain up to three distinct heroes per disagreement type plus the latest example. The current feedback model still conflates successful purchases and material buyback as service, so item-specific failed needs and persistent learning remain open; do not activate the scorer on that evidence. Probe now uses two seeds, one day each, not another 100-day sweep. Remove the temporary verification workflow before merge.


## Verified revised shadow and first bounded active slice

[Run 46909508842](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46909508842) passed both seeds and both one-day treatments. All sampled states and non-shadow reports matched. The revised scorer has zero ascent proposals in supplied treatments and 17 in absent seed 7351 (all current-floor underprepared), versus overbroad upward eligibility previously. This does not establish that zero ascent is optimal.

Across absent treatments there were 987 free samples with unavailable feedback, 151 eligible shop samples, 886 nonzero penalties, and 148 shop winners with feedback removed. Only two recommendations switched away from shop (both to loot in seed 7351); 146 remained shop. This proves weak marginal influence under the sampled conditions, not actual prevented visits. In supplied treatments there was no unavailable feedback exposure.

First limited active candidate: on an otherwise eligible exhausted-route first-weapon retry, after the existing six-minute minimum, one wholly unavailable completed visit adds 2400 ticks (two unpaused minutes), two add 4800, three or more add at most 7200. The visit outcome is reconstructed from the existing saved ledger, shared with the shadow observer; no save fields or omniscient stock knowledge. Only explicit unavailable walkouts without any service count. Neutral, mixed or served visits reset the chain. No change to urgent resupply, new rewards, genuinely sale-worthy haul, already committed returns, party negotiation, combat or shop transactions. The eight-way utility scorer itself remains shadow-only. This is a conservative bounded retry hypothesis, not proof of optimal timing. A restocked shop cannot inform a hero remotely. Some additional waiting is expected when no alternative exists. Test exact same-revision shadow parity plus the exact parent 0899a44 in both one-day treatments and seeds. Observe failed visits, supplies and economy before wider activation; no permanent workflow.


## Active candidate probe: comparison harness correction

Run 46910788020 on de527b7 passed TypeScript, focused unit tests and exact shadow parity in both seeds. The final cross-revision comparison failed solely because the legacy comparison CLI expected one report per JSON file, while this probe writes two service treatments. The candidate itself completed both treatments. In the absent treatments, explicit walkouts fell from 22 to 20 (seed 42) and 34 to 32 (7351); supplied revenue remained 321g and 284g respectively, with unchanged supplied state digests versus the previous shadow probe. These are one-day results, not proof of long-term balance. Correct the comparison CLI to match nonempty reports by unique seed, service and horizon; reject duplicates and unmatched sets. Retarget the temporary probe to main following the verified #443 merge (b1ba697). No gameplay change in this correction. Full cross-revision output and main-target CI still required before merge.


## Merge acceptance

Verified candidate e70f346: [main-target CI](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46916111798), [focused shadow and parent comparison](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46916111781), and [five-day progression comparison](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/46916111755) succeeded. One-day matched active comparisons across seeds 42 and 7351: absent-shop portal arrivals 50 -> 46, unavailable walkouts 56 -> 52, unchanged two deaths and maximum depths per seed. Supplied-shop arrivals 29 -> 29, sales 605g -> 605g, merchant cash 227g -> 227g, three deaths unchanged, same state digests. The observer remains read-only. This is bounded evidence, not proof of long-term or visual behavioral acceptance.

Remove the temporary probe workflow before merge; retain reproducible scripts and focused tests. No runtime change in cleanup. Owner-approved future acceptance: solo and voluntary party strategies must both remain attractive under actual risks, gear, personality, shared rewards and experience. No mandatory group formation or artificial target ratio. Inspect real solo initiative, safe farming, party formation/dissolution, retreat and oscillation during manual play before wider utility activation. No new gameplay change until owner feedback.


## Owner playtest #445 — delivered implementation, manual acceptance open

The screenshot case Bram Vale (reckless tank, 24/58 HP, 25g, two herbs) was above the 40% emergency threshold but below 55% descent readiness. In the delivered #446 implementation, a safe exhausted route consumes one real owned supply at an ordinary movement opportunity, before individual planning; no free healing, movement during active combat, or observer influence. A moderately wounded resident with no supplies and sufficient gold may electively return after the existing exit window; genuine material proceeds may make a poor novice's starter purchase worthwhile without knowledge of the merchant's available stock or cash. Preserve urgent return, failed-recovery caution, actual stairs, shared combat and independent voluntary groups. New actual LIVE clears record exact optional resolvedTick alongside resolvedDay; previously recorded date-only clears retain their existing deadline, without timestamp invention or migration. Initial implemented elapsed timers (balance not accepted): Ghoul 5/7/9, trap 12/15/18, treasure 18/24/30 unpaused minutes. Only live occupancy blocks renewal; idle heroes may vacate an exhausted feature tile via one known non-feature edge. Verify conservation and matched campaign economy before calling timing balanced. These changes do not activate the utility scorer. #462 subsequently permits independent stair intentions on genuinely exhausted shared routes and prevents immediate conflicting party reformation. #486 preserves physical retreat settlement and honest sight-based exploration/re-survey. #445 is closed as implemented; current manual acceptance is #294 and remaining dungeon quality belongs to #428.
