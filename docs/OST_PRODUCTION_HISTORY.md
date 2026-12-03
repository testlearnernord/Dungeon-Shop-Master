# Dungeon Shop Master OST — production history and Suno provenance

> **Historical production notebook, reconstructed from the November 2026 ChatGPT/Suno collaboration and checked against the repository on 2026-12-02.**
>
> **Do not treat this notebook as an active audio-routing contract.** For the current runtime selection and filenames, check [soundtrackPolicy.ts](../src/soundtrackPolicy.ts), [Asset Ownership](ASSET_OWNERSHIP.md) and actual MP3 files. The purpose of this document is to preserve *how the music was made*: musical families, source/crop/cover workflows, important prompts and parameter choices, failures and creative intent.
>
> **Evidence labels:** CONFIRMED IN CHAT = explicitly discussed or specified in the production conversation; VERIFIED IN REPO = current source/file path; NOT RECOVERED = an exact Suno setting, parent audio, final selection or source prompt cannot be established from the available conversation. A proposed prompt is not proof that the final accepted MP3 was produced with it. No audio has been independently audited to establish melodic similarity.

## 1. Why this document exists

The original OST experimentation happened across many iterations in one long chat. Later conversations can know the final track names without knowing the precise source track, 20–50-second crop, Cover/Extend choice, Style prompt, Lyrics field, Audio Influence, Weirdness or why a version was rejected. **Do not reconstruct missing parameters by guessing.** When provenance matters, consult this notebook and the original Suno project/version history.

The owner asked ChatGPT to develop original game music with Suno, including an independently chosen piece as a creative gift. The resulting music is a **human–AI collaboration**: concepts and in one case an explicitly composed short motif supplied by ChatGPT; selection, prompting, editing, rendering, curation and integration performed together with the owner and Suno.

### Original Alpha 005 scene playlist (historical snapshot, 2026-12-02)

| Scene | Current default | Alternates |
| --- | --- | --- |
| Main menu | The Things That Remain | — |
| Shop | Behind the Fifth Door – Quiet Hours | The Lean Season |
| Dungeon/table observation | Beneath the Threshold V2 | Beneath the Surface |
| Ordinary combat | Blood on Credit | No Safe Passage |
| Boss combat | Blood on Credit | Desperate Measures |

Canonical audio files: public/audio/the-things-that-remain.mp3, behind-the-fifth-door-quiet-hours.mp3, beneath-the-threshold-v2.mp3, blood-on-credit.mp3, the-lean-season.mp3, beneath-the-surface.mp3, no-safe-passage.mp3, desperate-measures.mp3. The repository also contains preserved historical/source MP3s. This table describes the runtime before the new collection, not what the owner had planned at every point in November.

**Important source distinction:** [Asset Ownership](ASSET_OWNERSHIP.md) records that the canonical menu track came from an explicitly uploaded “The Things That Remain (1).mp3”, and that the separate root “The Things That Remain.mp3” is *not the same blob*. Do not silently substitute one for the other.

## 2. Successful creative method

1. **Find a compelling short source first.** Generate a roughly one-minute instrumental idea, or compose a small seed; judge melodic recognition *separately* from general sonic vibe.
2. **Crop the strongest motif, commonly ~20–52 seconds.** Include a coherent phrase and ideally its repeat; avoid using merely the loudest section.
3. **Cover rather than Extend for substantial transformation.** Extend repeatedly wandered into new compositions; “Get Full Song” can join the original and extended sections but does not ensure the motif stays.
4. **Preserve motif, radically change arrangement when warranted.** Familiar melodic identity across shop/dungeon/combat is useful only when their musical energy genuinely differs.
5. **Use wordless female voice as an instrument when appropriate.** The most successful prominent female-vocal experiment had non-lexical “hmm/ooh/ah” shapes, not a fully sung narrative.
6. **Test in-game function, not just standalone beauty.** Shop music must survive repetition and not compete with play; dungeon music should encourage observation/exploration; combat must reach its energetic center immediately, because encounters can be short. Short musical loops can be selected in the engine, irrespective of total Suno output length.
7. **Stop when an experiment is exhausted.** Many successive covers lost the motif or kept the wrong source's mood. Keep good source tracks and rejected variants separate.

**User's recurrent negative tests:** cozy retail/elevator music, cartoon-coming-of-age funk, generic melancholic fantasy, “Sauron's forge” hammering/war drums, anime/J-rock triumphant chorus (“Digimon opening”), Viking choir/heroic trailer, theatrical sung lyrics, excessive church organ, all-purpose cinematic strings and abstract chaotic arrangements without a hummable motif.

## 3. Family A — The Last Warm Light (historical)

Earlier foundational family (CONFIRMED IN CHAT as named works; exact Suno generation prompts/settings NOT RECOVERED):

| Track | Intended role / character | Known relation |
| --- | --- | --- |
| The Last Warm Light | Small fragile sanctuary / shop (~2:35) | Original thematic basis |
| Beneath the Surface | Suspicious dungeon exploration (~3:10) | Variation of Last Warm Light |
| Steel in the Dark | Ordinary combat (~3:08) | Variation of Last Warm Light |
| Trial by Iron | Cave Troll / boss (~2:42 candidate) | Variation of Last Warm Light |
| Something Is Wrong | Uncanny exploration (~floors 11–14 concept) | Reversed Last Warm Light used as inspiration |
| The Hollow Drums | Primitive/tribal wood percussion (~3:25; floors 16–19 concept) | Further variation |
| No One Is Coming | Dark funeral/music-box and organ experiment | Additional concept |
| Still Breathing / No One Returns | Victory/defeat stinger experiments | Cover beginnings often copied too much; not confirmed accepted |

Some historical MP3s still exist in the repository, but presence is **not** evidence of selection for the current soundtrack.

## 4. Family B — The Price of Safety (historical)

- **The Price of Safety – Melody**: independent catchy source (~0:52), A minor, hammered dulcimer, guitar and reed-organ elements (CONFIRMED IN CHAT).
- **The Price of Safety – Version 2**: expanded (~2:58); deemed overblown.
- **The Price of Safety – Shopversion**: restrained (~2:13) intended as the usable shop variation.
- **Blood Has Its Price V3**: faster combat transformation (~1:06, 132 BPM).
- **A Debt Unpaid V2**: dungeon exploration (~2:29); dark trip-hop, metallic mallets, plucked oud, electronic bass, intentionally no dominant organ.

Exact accepted source clips and final Suno slider values were **not recovered**.

## 5. Family C — The Lean Season → Desperate Measures

This is the most important proven **creative lineage** in the production conversation. Track bytes do not themselves prove the exact transformation settings.

~~~text
The Lean Season — original ~1-minute melody / gloomy economic shop mood
    ├── The Lean Season Melody — ~0:22 cropped hook
    └── The Lean Season – Shop Song — ~3:00 Cover
           └── related ~1-minute Lean Season source / musical family
                 └── Fortune Returns (fem vocals) — ~3:00 warmer Cover
                       └── Desperate Measures — ~3:00 intense Cover, 142 BPM
~~~

The owner explicitly reported **Desperate Measures as the standout, ~9/10**, with a strong recurring original motif and prominent wordless female vocal melody. It became a benchmark for judging new music. Earlier creative decisions reserved its highly recognizable female voice for boss fights; later experiments explored the same track for both regular and boss battles. **Current code** lists it as a boss alternate, while Blood on Credit is the default.

Known Suno links (CONFIRMED IN CHAT):
- The Lean Season early favorite: https://suno.com/song/05055004-f486-4455-82f3-9cb6dbaff17d
- The Lean Season – Shop Song: https://suno.com/song/a230fb13-c095-4e04-aee7-8b666c26cbde

**Provenance gaps:** exact seed prompt for the first Lean Season, crop's final time bounds, exact Audio Influence / Style Influence / Weirdness and Lyrics fields for the accepted Fortune Returns and Desperate Measures are **NOT RECOVERED** from this log. Inspect the relevant Suno versions before claiming exact settings.

**Failed derivative experiments:** repeated instrumental Covers stripping female vocals yielded poor results; a “No Easy Coin”/ordinary-combat approach was abandoned. An experiment with male wordless vocals was perceived as comically inappropriate; raw “Hmm/Hah/Oh” Lyrics fields encouraged exaggerated vocal performance. A 40-second crop of Desperate Measures's strongest female-vocal hook was also tested as a melancholic Cover; changing male/female and raising Weirdness to 100% briefly seemed promising, then was rejected.

## 6. Family D — Melody Experiment #07 → V.005 Alpha OST

The production chat went through many **rejected original themes** before #07:
- “The House Always Wins” V1: unusual 103 BPM noir/funk with Weirdness 60%; too chaotic and no singable melody.
- V2: 98 BPM marimba and clean repeated hook, Weirdness 25%; sounded like a generic retail simulator.
- “Something Beneath the Floor”: ~92 BPM industrial trip-hop; sounded like a 24/7 Orc armor forge.
- “The Fifth Floor”: ~91 BPM cleaner guitar/piano; elevator music.
- “The Crooked Promise”: ~88 BPM D minor sparse motif; too melancholic, too near The Lean Season.
- “A Devil's Bargain”: ~116 BPM cheeky dark-funk idea; resembled a coming-of-age cartoon.
- “Melody Experiment #06”: ~108 BPM A minor dry muted guitar/bass/drums; six generations, final sounded okay-good overall but lead motif not isolated enough.
- **Melody Experiment #07**: same essential palette with the lead guitar made explicitly clear; owner approved it as the source for further covers.

### Melody Experiment #07 — recorded initial recipe (PROMPT FROM CHAT)

- Mode: Create New, Suno v6, instrumental ON, approximately 1:00.
- Weirdness 30%, Style Influence 80%, Variety Normal, Max Mode off, no source.
- Original prompt:

~~~text
Original instrumental indie game soundtrack, 108 BPM, A minor, 4/4. Dry muted electric guitar, deep slightly overdriven melodic bass, tight punchy acoustic drums, restrained analog synth chords. A strong, clearly audible electric guitar lead plays a memorable four-bar melody from the opening seconds. The melody has a distinctive rhythmic opening, a surprising upward leap and a satisfying descending resolution. Repeat the exact hook twice before introducing any variation. Let the lead melody dominate the mix, with bass and drums supporting rather than competing. Strong steady groove, minor-key tension, subtle harmonic movement, tight intimate production, slightly gritty organic character. Maintain the same instrumental palette throughout. Clear musical phrases, breathing space between notes, repetition and recognizable melodic identity. No wandering improvisation, no competing melodies, no long intro, no vocals, no cinematic climax.
~~~

This is a **proposed/used prompt from the chat**, not independent confirmation that a specific final MP3 originated from its precise text.

### Behind the Fifth Door — initial shop Cover

- Proposed source: Melody Experiment #07 (~1:01).
- Proposed Cover settings: instrumental ON, ~3:00, Weirdness 25%, Style Influence 75%, Audio Influence 70%, standard variety, Max off.
- Character: recognizable muted-guitar hook and bass/drums in a lived-in underground setting.
- **Result:** owner liked the full shop song, but later found it already too powerful/loud for hours of shop play, and too musically similar to initial combat Cover.

### Behind the Fifth Door – Quiet Hours — accepted subdued shop version

- Proposed source: Melody Experiment #07 rather than the too-loud three-minute Cover.
- Proposed Cover settings: instrumental ON, ~3:00, Weirdness 20%, Style Influence 85%, Audio Influence 50%.
- Promised treatment: less forceful guitar, rounded bass, minimal dry percussion, softer dynamics, avoid melancholy and elevator music.
- Owner explicitly approved Quiet Hours as new V.005 shop music.
- **Current runtime source:** public/audio/behind-the-fifth-door-quiet-hours.mp3.

### Blood on Credit — combat variations and eventual runtime track

Initial attempt from a short *Behind the Fifth Door* excerpt (~25–40 sec) used ~138 BPM, aggressive guitar/bass/drums, Weirdness 35%, Style 85%, Audio 60%, instrumental. Owner said “not bad” but **too similar to the already loud shop original**. The first attempted fix was to **quiet the shop version**.

Additional prompts then asked for wordless female vocals:
- Early female-vocal Cover proposal: Melody Experiment #07, ~140 BPM; Weirdness 40%, Style Influence 85%, Audio Influence 55%, instrumental OFF and female voice.
- “Blood on Credit V2”: source again proposed as #07, ~144 BPM, aggressive female wordless hook; Weirdness 40%, Style Influence 85%, Audio Influence 45%.
- “Blood on Credit V3: Hostile Encounter”: proposed ~148 BPM, aggressive fragmented low-register source motifs, hard breakbeats, low short female accents (no soaring anime chorus); Weirdness 35%, Style Influence 90%, Audio Influence 30%.
- These later prompts were **attempts**, not proof of the successful released MP3's generation parameters. The owner reported repeated Covers sounded too friendly or like an anime opening, especially when using Quiet Hours as the actual source for multiple experiments.
- **Current runtime:** public/audio/blood-on-credit.mp3; default ordinary and boss combat.

### Beneath the Threshold V2 — dungeon

- Exploratory version proposed as a quiet-hypnotic but tension-filled Cover at ~100 BPM from Quiet Hours, Weirdness 30%, Style 80%, Audio 65%.
- Because that source tended to carry its friendly shop harmonies, a V2 was proposed **from Melody Experiment #07**, ~104 BPM, minor-key tension, pulsing bass, restrained breakbeats and eerie plucks; instrumental ON, Weirdness 35%, Style Influence 85%, Audio Influence 55%, target ~3:00.
- The owner explicitly noted he had been using *Quiet Hours* as a Cover source throughout a series of tests. Therefore **do not claim a definitively confirmed parent for the final exported Beneath the Threshold V2 without Suno version history**.
- **Current runtime:** public/audio/beneath-the-threshold-v2.mp3 for dungeon / Galvik's table listening.

## 7. The Things That Remain — original main-menu composition

**Creative agreement (CONFIRMED IN CHAT):** The owner gave ChatGPT completely free musical choice as a gift and agreed to produce and integrate the resulting music. ChatGPT chose the main menu, named the work *The Things That Remain* and supplied an original short melody sketch as WAV and MIDI plus a Cover prompt. The owner rendered it in Suno, praised it and added the MP3 to GitHub. This is the explicitly intended human–AI collaborative signature piece.

**Seed motif as described at creation:**
- ~31.5 seconds, 96 BPM, D minor, 4/4.
- Short recurring synthetic melody with bass and restrained pulse, delivered as WAV and MIDI in the original conversation; those transient chat artifacts are **not established as durable repository paths**.
- Intended main-menu arrangement: muted clean electric guitar, warm slightly overdriven bass, dry broken-beat drums, faint dusty analog synthesizer, a single distant female alto with rare wordless humming.
- Avoid full lyrics, epic fantasy choir, pop chorus and dramatic buildups.

**Exact Suno Styles prompt supplied in the chat:**

~~~text
Original dark indie game main menu theme, 96 BPM, D minor, 4/4. Use the uploaded four-bar guitar motif as the unmistakable signature of the piece; keep its distinctive rhythm, note intervals and rests. Introduce the motif immediately, repeat it clearly, then let it move between muted clean electric guitar and a single distant female alto singing wordless vowels. Warm slightly overdriven bass, dry restrained broken-beat drums, muted low toms and a faint dusty analog synthesizer. Steady understated forward motion, tense minor-key harmonies with one strange unresolved turn. Intimate, physical and patiently watchful; neither cozy nor gloomy, neither heroic nor theatrical. The music belongs to a stubborn place that has survived longer than the people passing through it. Sparse vocal appearances, no lyrics, no chorus, no giant builds. Evolving texture around an unchanged memorable motif, clean spacing, seamless-feeling return to the opening phrase for a game menu loop.
~~~

**Exact Custom Lyrics field supplied (stage directions only):**

~~~text
[Instrumental intro - begin with the supplied guitar motif]

[Instrumental - repeat signature motif, introduce restrained drums and bass]

[Single distant female alto - soft wordless vocalise following the main melody, no words]

[Instrumental - muted electric guitar returns to the original hook]

[Brief female humming - low, intimate, no dramatic sustained notes]

[Instrumental - repeat the opening motif, restrained ending suitable for looping]
~~~

**Suno settings specified:** Cover with uploaded WAV motif; Instrumental OFF; Vocal Gender Female; target 2:30–3:00; Weirdness 28%; Style Influence 78%; Audio Influence 65%; Variety Normal; Max Mode OFF.

**Exact Exclude Styles field supplied:**

~~~text
epic fantasy, anime opening, heroic anthem, orchestral trailer, Viking folk, medieval tavern, cozy shop simulator, cheerful cartoon, elevator jazz, industrial metal, blacksmith hammering, melancholic piano ballad, power metal, choir, operatic vocals, lyrical singing, pop chorus, giant crescendo
~~~

**Suno result shared by owner:** https://suno.com/s/2MXSW23Ydft7JfXv

The owner later re-shared an additional *The Things That Remain* link elsewhere, https://suno.com/s/u43bRXEFt9BNJGpC. **These may be different Suno versions; do not identify either URL as byte-identical to current runtime audio without checking the source.** Current canonical runtime file: public/audio/the-things-that-remain.mp3. The original collaboration mentioned explicit credit to ChatGPT for musical concept/melody, Suno for production, and the owner for rendering/curation.

**Update to old chat state:** At creation the game did not yet have a main menu. As of the current code review (2026-12-02), it *does*; the original “not implemented yet” instruction is historical, not the current situation.

### A Place to Return — original-motif shop reinterpretation (2026-12-02)

**Owner accepted as a shop version.** Unlike the initially proposed Cover of the finished menu track, the owner used `The_Things_That_Remain_Original_Motif` directly. This is a separate arrangement of the original signature motif, not a confirmed derivative of either finished menu MP3.

- Model/mode: Suno v6 Cover (result screenshot).
- Duration target: 3:00; Weirdness 55%; Style Influence 90%; Audio Influence 25%; Variety Normal; Max Mode Off; Personalize Off; no vocal gender visibly selected.
- Instrumental treatment requested; exact instrumental toggle, Lyrics field, parent URL and any crop boundaries not recovered.
- Styles (owner supplied verbatim):

~~~text
Soundtrack, instrumental; playful low bassoon, plucked contrabass, eerie celesta, muted wooden percussion and dark pizzicato strings reshape the motif into sly, off-kilter patterns. Subtle cavernous ambience, intimate gothic-fantasy textures, restrained dynamics and seamless background mix; unhurried, gently loping pulse with unusual minor-key turns.
~~~

- Exclude Styles (owner supplied verbatim):

~~~text
Vocals, female vocals, humming, singing, whispering, choir, chanting, human voice, vocal pads, vocal chops, breathy textures, operatic vocals, cinematic orchestration, epic fantasy, trailer music, ambient synth pads, pop chorus
~~~

- Accepted export supplied in chat: `A Place to Return.mp3`; 179.931 seconds, stereo MP3, 44.1 kHz, 320 kbps, 7,197,257 bytes, Git blob SHA `5b99b1266f461fab009754a7a7144477b5c0a312`.
- Historical default at `public/audio/a-place-to-return.mp3` on December 2; explicitly superseded and removed from the current tree on December 3. Git history retains the original.
- Creative rationale: a contrasting, chamber-like instrumental palette with a sly, restrained pulse rather than reusing the finished menu arrangement. Owner reported the result was excellent as shop music. Exact melodic fidelity, seamless loop and in-game mixing acceptance remain open.

### A Place Beneath — dungeon exploration

Owner accepted the second, darker exploration direction on 2026-12-02. Proposed source: full A Place to Return Cover, Suno v6, instrumental, 3:00, Weirdness 55%, Style Influence 90%, Audio Influence 35%. Exact final generation settings and source URL are not independently confirmed. The first attempt was rejected as insufficiently threatening; the subsequent direction emphasized dissonant low strings, hollow percussion and an unfamiliar fragmented motif. Accepted export: 179.618 s, 7,184,718 bytes, Git blob `431842b89f98bc341d7bb2968cb57c1b82223db1`; historical runtime `public/audio/a-place-beneath.mp3`, retired December 3.

### A Place to Die — combat

Owner accepted the second combat direction on 2026-12-02. The first attempt was rejected because the persistent original melody sounded oddly cheerful. The revised proposal deconstructed the motif into unresolved chromatic fragments and emphasized rhythmic bass, percussion and wordless female contralto. Proposed source: A Place Beneath Cover, v6, 3:00, Weirdness 65%, Style Influence 90%, Audio Influence 20%, Instrumental Off, Female. Final generation metadata is not independently confirmed. Accepted export: 180.062 s, 7,202,481 bytes, Git blob `1a73591ae9d37ece9a25a60722a2a5adb6e2c3f1`; historical runtime `public/audio/a-place-to-die.mp3`, retired December 3.

### The Things That Remain Collection — historical December 2 runtime direction

Menu remains The Things That Remain. New defaults are A Place to Return, A Place Beneath and A Place to Die. Former defaults and original alternatives remain selectable. The supplied files have distinct onset periodicities (roughly 95.2, 96.8 and 96.8 BPM respectively); these estimates do not establish harmonic or phase alignment. The runtime keeps the dungeon bed advancing silently across observed fights and returns to its current playhead. No game state, score bytes, or SFX change is implied by the adaptive mixer; final listening acceptance is open.

### The Things That Remain – Reimagined (2026-12-03)

The owner explicitly selected three new exports to fully replace the December 2 shop, exploration and battle tracks. The menu remains unchanged. The new public paths contain the exact uploaded bytes (44.1 kHz stereo MP3); the superseded files and redundant root copies are removed from the current tree, not history.

| Scene | Accepted file | Duration | Git blob |
| --- | --- | --- | --- |
| Shop | `public/audio/a-place-to-return-reimagined.mp3` | 180.010 s | `7a279fd01e832c69b3ee92d7fe7c202bd93136da` |
| Dungeon | `public/audio/a-place-beneath-deep-below.mp3` | 180.062 s | `3e4e2b92bdfa6b6e3f859ba21bb231fe64cc953c` |
| Combat and boss | `public/audio/a-place-to-die-reimagined-v10.mp3` | 179.644 s | `0b23a563dde211da6fb019fddab8eb3022ca6a56` |

**Production chain:** original A Place to Die → A Place Beneath – Reimagined → A Place to Return – Reimagined → A Place Beneath – Deep Below → male V4 → 39-second M.Vocal Crop → female V10. The intervening shop-derived V3 dungeon cover sounded too similar to the shop; Deep Below used a more radical reinterpretation.

**Proposed successful-direction settings** (from the supplied prompts, not verified Suno export metadata): Shop Cover of A Place Beneath – Reimagined, Weirdness 55 / Style 90 / Audio 35, instrumental; Deep Below Cover of the new shop, 65 / 95 / 15, instrumental; V10 Cover of A Place to Die – Reimagined M.Vocal Crop (39 s), 35 / 75 / 65, Instrumental Off, Female. All v6, 3:00, Max Off, Variety Normal, Personalize Off. V10 uses sustained open vowels and alternates contralto and instrumental passages. Parent URLs and crop endpoints not recovered.

**Failed battle directions:** prominent electric guitar and lost motif; sparse male voice/drums V4 accepted for timbre but too slow; 148 BPM V5 short and voiceless; V6 vocal percussion dominated; V7–V9 repeatedly lacked voices despite male selection and a vocal crop. Switching the gender selector to Female produced vocals according to owner feedback; this is not proof of a Suno bug. V10 explicitly uses the female contralto arrangement.

**Signal analysis:** mono 11.025 kHz decoded onset spectral-flux autocorrelation indicates a strong ~97 BPM periodicity for shop and dungeon; combat has competing ~95.5 and ~128 BPM peaks, not a verified beat grid. Median one-second RMS approximately -14.3 / -14.6 / -12.6 dBFS. V10 opening is quiet (-49 dBFS first second), with sustained ~-13 dBFS two-second windows from ~20 s. Use a track-specific 20 s LIVE cue, keep existing 450 ms entry / 1.4 s return and 2.4 s ambient crossfades, and preserve the silent advancing dungeon bed. Do not time-stretch, alter approved MP3 bytes, or claim beat-perfect transitions. Actual in-game listening remains open.

## 8. Other experiments not accepted as core current runtime

| Experiment | Known outcome |
| --- | --- |
| No Refunds for the Dead | Complete female-lyric title song in ~126 BPM alternative rock; felt conspicuously AI-generated (“Viking hip-hop queens and kings”); maybe credits-only, not main menu |
| The Man Behind the Counter | Noir/trip-hop sung lyric concept, ~96 BPM, but the explicit “shop simulator” lyrics felt too literal |
| The Light Stays On | Subtler full-lyric rewrite; full lyric-singing was ultimately set aside for ordinary game scores |
| Echoes of What Remains | Attempt to turn 40-second Desperate Measures vocal hook into ~71 BPM melancholic melody; initially wordless female; later male at 100% Weirdness, ultimately rejected |
| The Gilded Descent | Floor-70 prestige/dark luxury shop concept; first sounded more like exploration; final acceptance not established |
| The Quiet Vein / Four Hundred Years Underground | Quieter shop/maintenance concept; initial attempt too idyllic/elf-like, subsequent rougher idea not selected |
| Fortune Returns (fem vocals) | Warmer Lean Season branch; served as the important parent for Desperate Measures, not itself benchmark favorite |

The prominent external aesthetic reference was *Gladius* by bignic from *Domina*: strong rhythmic foundations, compelling string/electric-guitar entry and emotional propulsion without a generic heroic-fantasy musical arc. This was an **inspiration**, not a source track uploaded for sampling. No claim is made here of direct audio copying.

## 9. Practical rules for future Suno work

- **Write generation settings for every candidate**, including model, mode, parent Suno URL, exact crop range, source clip duration, instrumental/vocal status, lyrics, Styles/Exclude text, Weirdness, Style/Audio Influence, Variety, Duration and Max Mode.
- **Record acceptance separately from upload and runtime use.** A song can be uploaded yet remain a rejected prototype, and a user preference at one date can be superseded by current code.
- **Preserve selected seeds and cropped clips as independent assets if available and authorized.** Do not move or replace canonical runtime MP3s just to organize history.
- **Do not infer production settings from the audio file.** The MP3 is evidence of sound, not an export of Suno's generation metadata.
- **Do not claim to have listened to a linked Suno track unless audio was actually loaded and evaluated.** Screenshots show names/settings, not sound quality.
- **Avoid Suno slider superstition.** Different experiments changed multiple parameters at once, so anecdotal success at 100% Weirdness or one Audio Influence number is not causal proof.
- **Do not normalize every track to one template.** Select sound families and scene functions consciously. The original strong tracks arose from particular motifs and lucky arrangements, not a guaranteed prompt formula.

### Template for the next produced song

~~~text
Track title:
Date:
Intended game scene:
Suno URL / project version:
Generation mode (New / Cover / Extend):
Exact parent track URL:
Crop start/end time (if any):
Model:
Duration:
Instrumental:
Vocal gender and lyric / wordless treatment:
Styles prompt (verbatim):
Custom Lyrics (verbatim):
Exclude Styles (verbatim):
Weirdness:
Style Influence:
Audio Influence:
Variety:
Max Mode:
Owner feedback and acceptance decision:
Exported file name / SHA if archived:
Current runtime path if implemented:
Additional notes / uncertainty:
~~~

## 10. Notes on completeness

This is **a substantial historical reconstruction, not an export of every Suno generation**. There were dozens of experiments, alternative covers and restarts. The conversation preserves many *proposals*, but does not consistently record which final audio generation was accepted, the exact settings shown in Suno, or the Crop timeline endpoints. To fill gaps, use the owner's Suno generation history or original chat screenshots/audio files and update this notebook with specific verifiable facts.

**Do not turn uncertainties into invented provenance.** This notebook is designed to survive context changes and to keep the lessons from many failed generations accessible to future collaborators.
