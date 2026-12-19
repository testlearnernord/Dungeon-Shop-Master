# Cellar fishing — Alpha v62

The owner-rejected flooded-chest/Dredge/pond ore transfer has been removed.
Fishing keeps the existing successful-catch counter and recovery of up to 15
spent mana; ordinary dungeon chest loot and workshop material ownership are
unchanged. The strict v62 schema rejects v61 and older, including old salvage
fields in a forged v62 save. No migration (previous owner direction).

A successful reel bar commits exactly one catch in GameStore. The presentation
then uses the real hooked shadow coordinates, lifts a reused physical fish
mesh from below the water plane over 1.04 seconds, with a splash, tail movement,
raised rod and line attached to its mouth. It hangs in front of the camera for
the remainder of the 2.65-second render-clock sequence. Only after cleanup may
a new randomized bite occur. Escape removes the visuals and never revokes or
duplicates the committed catch. No 3D mesh, particle or animation awards loot.

Exact revised head `5161a2d` passed [CI run 50514423528](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/50514423528): 95 core units, menu smoke and a real alternating mouse input catch. The [water-exit and held-fish screenshots](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/50514423528/artifacts/17319983114) were inspected. Local build and Pages verification passed; deployment run 50514782942 succeeded. This is functional preview evidence, not owner art/audio acceptance.

## Difficulty investigation and proposed tuning (not implemented)

Current three-flick counter distances are 540, 743 and 945 raw pointer-lock
pixels (distance must be accumulated within a 400 ms sample; each counter has
a 1,750 ms deadline). The balance bar follows changing targets while gravity
pulls it down; its first breakout occurs after only 2.5–5 seconds, which is
less than the minimum uninterrupted 3.15 seconds to fill the bar in some runs.
Different mouse DPI and browser event cadence magnify this difficulty.

For owner playtest, propose first testing 300/420/540 px, a 550 ms sample,
a 2,200 ms counter deadline, and a first breakout of 4–6 s. Keep the same
alternating-button reel and three-flick counter, then measure successful catches
and average time with both a mouse and trackpad. Do not silently adopt these
numbers or add tiers. Unit and reproducible browser checks verify the normal
reel motor, not final difficulty or quality. See #603 and #294.
