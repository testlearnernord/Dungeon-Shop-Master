# Cellar fishing — Alpha v63

The owner-rejected flooded-chest/Dredge/pond ore transfer has been removed.
Fishing keeps the existing successful-catch counter and recovery of up to 15
spent mana; ordinary dungeon chest loot and workshop material ownership are
unchanged. Fishing unlocks at Galvik level 4 and each successful catch awards 3 merchant XP in the same commit, in addition to the existing mana recovery. The strict v63 schema rejects v62 and older, including old salvage fields in a forged current save. No migration (previous owner direction).

A successful reel bar commits exactly one catch in GameStore. The presentation
then uses the real hooked shadow coordinates, lifts a reused physical fish
mesh from below the water plane over 1.04 seconds, with a splash, tail movement,
raised rod and line attached to its mouth. It hangs in front of the camera for
the remainder of the 2.65-second render-clock sequence. Only after cleanup may
a new randomized bite occur. Escape removes the visuals and never revokes or
duplicates the committed catch. No 3D mesh, particle or animation awards loot.

Exact revised head `5161a2d` passed [CI run 50514423528](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/50514423528): 95 core units, menu smoke and a real alternating mouse input catch. The [water-exit and held-fish screenshots](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/50514423528/artifacts/17319983114) were inspected. Local build and Pages verification passed; deployment run 50514782942 succeeded. This is functional preview evidence, not owner art/audio acceptance.

## Counter timing and first breakout

A new fish can break out after 4–6 seconds, allowing accurate tracking to
land it before the first interruption. Later breakouts retain their original
2.5–5 second interval. Alternating reel controls, gravity, failure limits,
landing and rewards remain unchanged.

Each counter allows 2,200 ms to react. Pull 300, 420 and 540 pointer-lock
pixels respectively toward the arrow within a 550 ms sample. An expired
sample clears the displayed meter and the next mouse delta starts a fresh
attempt within the current deadline. Previous tuning required 540, 743 and
945 pixels within 400 ms and allowed only 1,750 ms per counter.

These settings are provisional. Verify comfortable input with a range of
mouse sensitivities and trackpads, including diagonal movement, repeated
attempts, failures, cancellation and a complete successful catch.
