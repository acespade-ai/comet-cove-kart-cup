# Comet Cove Kart Cup

An original pseudo-3D kart racer in plain JavaScript and canvas — no
libraries, no network requests, every sprite hand-drawn in code.

Race 3 laps of the Comet Cove circuit against 7 rival karts (Pippa, Bruno,
Wren, Casper, Moss, Tilda and Odo). Start 4th on the grid, grab glowing
item crates for a Comet Boost, Bubble Guard, Glitter Bomb or Slick Peel,
drift through the harbour hairpin and over Comet Ridge, hit the boost pads
on the downhill, and cross the finish line first.

## Play

Open `game/index.html` in desktop Chrome, or serve `game/` with any static
server.

- **↑ / W** accelerate, **↓ / S** brake, **← → / A D** steer
- **Shift** drift — hold through a corner, release for a boost
- **Space** use the item in your slot
- **Mouse** hold the left or right side of the track to steer

Items are comeback-weighted: leaders draw defence, the back of the pack
draws boosts and glitter bombs. The HUD shows your lap, place, lap time,
held item, speed and a live minimap of all eight karts.

Two more ways to gain places: rev the throttle in the final countdown
second for a **rocket start** (hold it the whole countdown and you'll flood
the engine), and tuck in behind a rival to charge a **slipstream** boost
and slingshot past. **P / ESC** pauses mid-race.

## Layout

- `game/src/track.js` — the circuit: curves, hills, scenery, item rows
- `game/src/karts.js` — player physics, drift, rival AI, standings
- `game/src/items.js` — item crates, weighted draws, hazards
- `game/src/render.js` — pseudo-3D projection and all canvas painting
- `game/src/hud.js` — lap counter, minimap, title/countdown/results
- `game/src/effects.js` — particle pool: drift smoke, boost flames, confetti
- `game/src/ghost.js` — best-lap ghost recording, live delta, minimap marker
- `game/src/commentary.js` — event-driven race caller ticker
- `game/src/audio.js` — WebAudio synth engine and effects
- `game/src/shots.js` — deterministic screenshot scenes
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/acespade-ai/comet-cove-kart-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/acespade-ai/comet-cove-kart-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
