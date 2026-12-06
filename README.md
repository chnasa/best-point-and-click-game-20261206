# TIDEKEEPER — Relight the Lighthouse

[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/chnasa/best-point-and-click-game-20261206/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/chnasa/best-point-and-click-game-20261206/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

Entry for the make.fun bounty **Make the best point and click game**
(`best-point-and-click-game-20261206-2000`, Games, $100, 50 paid places, free entry).

**TIDEKEEPER — relight the lighthouse: 9 hotspots, 3 story puzzles, 1 remembering NPC, 2 tools, 3 endings.**

## The game

Mara, a young lighthouse keeper, must relight the lighthouse lamp before the
cargo ship comes tonight — on a bright daylight beach, in one painted scene.

**One rule, one sentence:** click to walk, click a hotspot to use it — light
the lamp before the cargo ship comes tonight.

**One central system:** the tide clock. Every finished puzzle moves its hand
one mark; the lamp lights only on mark 3. Turn it to mark 5 and the flood tide
takes the pier.

**Three chained story puzzles, not combine-everything-with-everything:**

1. Old Bram the fisherman holds the shed key until you return his lucky lure
   (found in the tide chest). He remembers: his dialogue changes after the deed.
2. The shed opens to lamp oil and a fresh wick — the two objects in the
   inventory strip.
3. The tower: fit the wick, pour the oil, turn the tide clock to the third
   mark, light the lamp.

Every failure names its reason and one line of advice
("The wick is dry — it needs oil first", "The tide is not right yet — the
clock says 1 mark to go"). Every ending names its cause.

**Three endings:** ON TIME (score 100, lamp lit on the third mark first try),
LATE BUT SAFE (third mark after false tries), TOO LATE (lamp lit past the
mark — the ship had turned back). Turning the clock to mark 5 floods the pier.

## Controls

- Mouse: click to walk; click a hotspot with the active verb. Hovering a
  hotspot names it; the cursor carries the verb (Walk / Look / Talk / Use).
- Click an inventory tool, then click the lamp with Use to apply it.
- Keyboard: `1-4` pick a verb, `Tab` cycles verbs, `Esc` pauses, `R` restarts.

## Play it

Static files, no build step, no network: serve `game/` and open
`game/index.html` in desktop Chrome, or run `node serve.ts` and open
http://localhost:8080.

## Structure (one job per file)

- `game/src/config.js` — constants, bright daylight palette, tide rules
- `game/src/world.js` — 9 named hotspots, puzzle chain, endings
- `game/src/npc.js` — Old Bram: dialogue that remembers (4 states)
- `game/src/inventory.js` — the 2-object strip (lamp oil + wick)
- `game/src/cursor.js` — answering verb cursor
- `game/src/walk.js` — Mara walks to the click, "On my way!" in the same frame
- `game/src/dialogue.js` — dialogue line + re-readable log
- `game/src/tideclock.js` — the tide clock, the one system that rules the game
- `game/src/render.js` — the painted daylight scene, HUD, inventory, dialogue
- `game/src/audio.js` — WebAudio synth (waves, steps, clicks, lamp chime)
- `game/src/input.js` — mouse + keyboard (verbs, Esc, R)
- `game/src/main.js` — boot + fixed-step loop + screenshot staging hook
- `game/src/random.js` — seeded RNG (mulberry32); no `Math.random`, no wall clock
- `game/src/shots.js` — deterministic `?shot=start|play|puzzle|end&seed=1` scenes

Pure Canvas 2D, zero dependencies. Original names, art, music and puzzles —
not a copy of any commercial game.

## Screenshots

`?shot=start|play|puzzle|end&seed=1`, 1280×720, deterministic byte-identical
on re-render. Cover (`1-start.jpg`): scene + Mara + labelled hotspots +
dialogue line + inventory strip with 2 objects, readable at 768×480.
