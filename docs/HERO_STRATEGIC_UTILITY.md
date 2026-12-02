# Hero strategic utility (experimental, shadow-only)

**Status: PARTIAL experimental scorer and observer, not production behavior.** Parent: verified #443. No second simulation, saved field, RNG, clock or gameplay change. Weights are explicitly initial hypotheses. Do not treat agreement with today's rule cascade as correctness, or disagreement as improved outcomes.

## Direction

Each eligible ordinary explorer considers exploration, known treasure, visible hunt, local party opportunity, shallower/deeper travel, resupply and waiting. Legal actions are separated from numeric preference. Own HP, class gear, wallet, carried goods, personal map knowledge, currently perceived threats and peers drive the scores. Personality factors use the existing traits (brave/careful/generous, curious, reckless/greedy/stubborn); quiet/talkative are not assigned invented strategic effects in this first experiment.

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
