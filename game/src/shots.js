// shots.js — deterministic screenshot scenes for shots.json. Each scene sets
// real race state (grid slots, laps, items, standings) and lets the normal
// renderer paint it: grid, mid-race item row, boost chase, finish win.
import { SEG_LEN, TOTAL_LAPS } from './track.js';

export function stageShot(state, shot, helpers) {
  const { resetRace, toast } = helpers;
  resetRace();
  const player = state.player;
  const rivals = state.karts.filter((k) => !k.isPlayer);
  state.time = 42;

  if (shot === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.4;                       // big "3" over the grid
    state.place = 4;
    player.x = 0; player.z = 1650;   // camera sits back so both grid columns show
    return;
  }

  if (shot === 'race') {
    // Lap 2, chasing Pippa and Bruno into the item-crate row at segment 210.
    state.phase = 'race';
    const z = 192 * SEG_LEN;
    place(player, z, -0.18, 0.88);
    place(rivals[0], z + 1500, 0.34, 0.9);       // Pippa ahead right
    place(rivals[1], z + 2600, -0.4, 0.9);       // Bruno further ahead
    place(rivals[2], z - 1700, 0.5, 0.86);       // Wren behind
    place(rivals[3], z + 4200, 0.1, 0.9);
    place(rivals[4], z - 3400, -0.5, 0.84);
    place(rivals[5], z + 6000, -0.2, 0.88);
    place(rivals[6], z - 5200, 0.25, 0.82);
    for (const k of state.karts) { k.lap = 2; k.progress += state.trackLen; }
    player.item = 'glitter';
    state.place = 3;
    state.lapStart = state.time - 38.4;
    state.bestLap = 51.2;
    toast('Picked up Glitter Bomb — SPACE to use', 99);
    return;
  }

  if (shot === 'boost') {
    // Final lap, Comet Boost lit, drifting past Wren on the beach sweeper.
    state.phase = 'race';
    const z = 452 * SEG_LEN;
    place(player, z, 0.3, 1.32);
    player.boost = 1.4; player.drifting = true; player.driftTime = 0.9; player.item = 'bubble';
    place(rivals[2], z + 900, -0.45, 0.9);       // Wren being overtaken
    place(rivals[0], z + 3400, 0.2, 0.93);       // Pippa ahead
    place(rivals[1], z - 2200, 0.55, 0.88);
    place(rivals[3], z - 4200, -0.3, 0.85);
    place(rivals[4], z + 6500, -0.15, 0.9);
    place(rivals[5], z - 6800, 0.1, 0.83);
    place(rivals[6], z - 9000, -0.55, 0.8);
    for (const k of state.karts) { k.lap = 3; k.progress += state.trackLen * 2; }
    state.place = 2;
    state.lapStart = state.time - 24.7;
    state.bestLap = 49.8;
    toast('Comet Boost! Final lap — catch Pippa!', 99);
    return;
  }

  if (shot === 'finish') {
    // Crossed first: results board over the home straight, arch behind.
    state.phase = 'results';
    const z = 30 * SEG_LEN;
    place(player, z, 0, 0.7);
    player.boost = 0.8;
    const times = [97.4, 99.1, 101.8, 104.2, 107.6, 110.9, 114.3];
    rivals.forEach((k, i) => {
      place(k, z - (i + 1) * 1900, i % 2 ? 0.45 : -0.45, 0.85);
      k.finished = times[i];
      k.lap = TOTAL_LAPS;
      k.progress = TOTAL_LAPS * state.trackLen - (i + 1) * 1900;
    });
    player.lap = TOTAL_LAPS;
    player.progress = TOTAL_LAPS * state.trackLen + 400;
    player.finished = 95.8;
    state.raceTime = 95.8;
    state.place = 1;
    state.lapStart = state.time - 31.5;
    state.bestLap = 30.9;
  }
}

function place(kart, z, x, speedPct) {
  kart.z = z;
  kart.x = x;
  kart.speed = 200 * 62 * speedPct;
  kart.progress = z - 2800;
}
