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

## Layout

- `game/src/track.js` — the circuit: curves, hills, scenery, item rows
- `game/src/karts.js` — player physics, drift, rival AI, standings
- `game/src/items.js` — item crates, weighted draws, hazards
- `game/src/render.js` — pseudo-3D projection and all canvas painting
- `game/src/hud.js` — lap counter, minimap, title/countdown/results
- `game/src/audio.js` — WebAudio synth engine and effects
- `game/src/shots.js` — deterministic screenshot scenes
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)
