# Hero Traits 2.0

**Owner-approved design; automated verification passed on 1814833. Manual acceptance pending.** Alpha campaign simulation version 55, display label V.005 ALPHA unchanged. No v54 migration. The nine approved sprites were supplied by the owner at main f303af5 and moved without changing their bytes to `public/assets/traits/`.

## Generation

Each new adventurer owns a permanent list of 0–3 unique IDs from the complete catalog. No required positive/neutral/negative slot, no duplicate, no rejection of contradictory or same-category combinations. Trait-count weights are the proposed initial tuning approved for this implementation: 0 = 10%, 1 = 25%, 2 = 45%, 3 = 20%. Within each count all subsets are intended to be equiprobable. There are 130 possible sets. All three positives, all three negatives or all three neutrals each have probability 0.20/84 (approximately one in 420). Category is descriptive, not a balance guarantee. Trait order is presentation-only.

`generateHeroTraits` uses exactly three seeded draws regardless of count. Identity, base stats, starting wallet and subsequent PRNG stream position are not deliberately changed by a larger trait list. Decisions may still change actual campaign evolution.

## Real effects

| Trait | Category | Production effect |
| --- | --- | --- |
| Brave | positive | Greater willingness to challenge known foes. |
| Careful | positive | Earlier resupply, more cautious visible pack assessment, higher health requirements for descent. |
| Generous | positive | May wait for companions and accompany a safe upward withdrawal. |
| Quiet | neutral | Descriptive only for now. |
| Curious | neutral | Shadow utility exploration preference; not active. |
| Talkative | neutral | Descriptive only for now. |
| Reckless | negative | Greater risk tolerance, delayed resupply and less willingness to wait. |
| Greedy | negative | May approach exposed treasure, smaller salvage return threshold when prepared. |
| Stubborn | negative | Shadow utility commitment preference; not active. |

All existing active checks read actual membership. No blanket bonus for three positives, no nerf for three negatives, no changes to base HP/STR/AGI/INT, combat math or RNG-driven outcomes. Existing readiness gates continue to apply. Where careful and reckless meet at the same health threshold, careful takes priority; other existing predicates retain their individual semantics (e.g. willingness, actual party composition and survival). Trait order cannot determine conflict precedence. Greedy/careful salvage rules precede the larger reckless threshold. The full strategic utility evaluator remains observational.

## Persistence and visibility

The sole canonical format is `traits: readonly TraitId[]`. Strict validation rejects missing arrays, unknown IDs, duplicates, more than three entries, and all old category objects. Old campaign versions require New Game, not conversion. New ordinary expedition recordings capture the entering personality in the appearance snapshot; historical cards without actual captured data leave it unknown. The combat laboratory uses its explicit deterministic personality.

The shared Hero Card variants, LIVE grouped portraits and physical roster board read the same catalog and actual original sprites. Native titles and expanded keyboard-focus descriptions identify category and existing behavior; descriptive and shadow-only effects are marked honestly. Expanded cards distinguish an empty list from unrecorded facts. No new stats, remote knowledge, or gameplay side effects from the HUD.

## Verification

Focused generation test uses 100,000 deterministic samples, all 130 subsets, same RNG consumption, absence of duplicate IDs and all three same-category rare sets. Save validation and mixed-trait readiness, historical snapshots, and real sprite paths are covered. Browser checks cover roster, grouped LIVE portraits and actual image loading. The temporary targeted PR workflow was used for verification and removed before merge. Automated checks do not constitute manual gameplay or visual acceptance.

Galvik's Inn (#447) and future conversation/relationship mechanics remain unapproved ideas. Adding or removing traits during a hero's life, new personality traits and production utility activation are outside this scope.

### Focused verification follow-up

Run 46955253860 on 6410e48: 212/214 contracts passed, including all 100,000 generation samples, the nine PNGs, conflicting/empty trait save round trips, recorded personality, and the complete LIVE world contract file. Both UI browser checks passed; regular CI and progression workflow passed. Two legacy party fixtures failed: a healer was given a sword instead of a class weapon; a full-day snapshot expected the original party to survive autonomous shop returns. The follow-up corrects the class weapon and tests actual mutual consent, physical crossing, preserved party identity, save/reload and dawn continuation, without forcing a later group to stay together. No runtime change. Repeat only repaired contracts and the not-yet-executed adventurer/obsolete-access checks, plus standard CI. Follow-up run 46958641631 passed both contracts and browser jobs; regular CI 46958641461 and focused progression run 46958641519 also passed on 1814833. The two repaired party tests passed. Remove only the temporary workflow and record this evidence before requesting merge review.
