# When the Mountain Calls — an ASCII roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Ezreal23/mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Ezreal23/mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

One @ adventurer crosses a seeded mountain pass of nine connected
regions, one keyboard turn at a time. Each seed sets exactly one quest —
recover the Sun Relic, break the pass curse, or drive out the beast —
with a true clue at the trailhead signpost. Gear found in the pass gates
the danger: crampons for ice, a rope for crevasses, a lantern for the
dark, grave salt for the curse, a bronze bell for the beast. Settle the
quest and the pass changes behind you — an avalanche seals a gate, a
goat crack opens, storm wolves come down — so the way back is a new
route, not a corridor. Death ends the run and reports its outcome.

The tactical heart is the ordinary encounter: enemies telegraph a
wind-up before they strike, so every fight is a choice — trade blows,
brace, shove them onto ice, fire or scree (the same slide and terrain
rules apply to @ and to wolves), throw a stone to draw them off, ring
the bell, or step away and let the ground fight.

## Play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) — no network requests, no build step. Add
`?seed=N` for a specific mountain.

- Move: WASD / arrows / hjkl (bump a foe to strike)
- `.` wait · `B` brace · `F` shove · `T` throw stone · `G` ring bell
- `N` new seed · `R` retry this seed

## Structure

- `game/src/seeded-rng.js` — the pass as a pure function of its seed
- `game/src/pass-world.js` — nine regions, quest, clue, gear placement
- `game/src/turn-rules.js` — turns, telegraphed enemies, terrain tactics
- `game/src/draw-pass.js` — ASCII map plus seed/quest/clue/gear panel
- `game/src/boot-game.js` — keyboard wiring and screenshot scenes
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  the output and writes `dossier.json` with the vendored make.fun library
- `tools/verify-game.mjs` — headless connectivity and random-play checks
- `tools/capture-shots.mjs` — screenshots from the game's own renders

Original game. ASCII art drawn in code; no external art assets.
