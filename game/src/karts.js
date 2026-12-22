// karts.js — the eight Comet Cove racers: player physics (drift, boost,
// off-road drag), rival AI that follows a racing line, and race standings.
import { SEG_LEN, ROAD_W, findSegment } from './track.js';

export const MAX_SPEED = SEG_LEN * 62;        // world units per second
export const RACERS = [
  { name: 'You',        body: '#ffcf3f', trim: '#e4572e', helmet: '#fff3d6', skill: 1.0 },
  { name: 'Pippa',      body: '#ef476f', trim: '#ffd166', helmet: '#ffe5ec', skill: 0.892 },
  { name: 'Bruno',      body: '#118ab2', trim: '#073b4c', helmet: '#caf0f8', skill: 0.918 },
  { name: 'Wren',       body: '#06d6a0', trim: '#065f46', helmet: '#d8f3dc', skill: 0.8685},
  { name: 'Casper',     body: '#9b5de5', trim: '#f15bb5', helmet: '#f1fa8c', skill: 0.892 },
  { name: 'Moss',       body: '#7fb069', trim: '#386641', helmet: '#fefae0', skill: 0.88 },
  { name: 'Tilda',      body: '#f4845f', trim: '#7f5539', helmet: '#fff1e6', skill: 0.868 },
  { name: 'Odo',        body: '#4cc9f0', trim: '#4361ee', helmet: '#e0fbfc', skill: 0.855 },
];

// Grid slots: two columns, player starts 4th so the grid shot shows rivals
// ahead and the finish is there to be won, not given.
export function makeGrid() {
  const order = [1, 2, 3, 0, 4, 5, 6, 7];
  return order.map((racerIdx, slot) => ({
    racer: RACERS[racerIdx],
    isPlayer: racerIdx === 0,
    x: slot % 2 === 0 ? -0.42 : 0.42,                 // lateral, in road half-widths
    z: (12 - Math.floor(slot / 2) * 2) * SEG_LEN,     // staggered rows behind the line (z=2800)
    speed: 0,
    lap: 1,
    progress: (12 - Math.floor(slot / 2) * 2) * SEG_LEN - 2800, // distance from start line
    finished: 0,
    spin: 0,                                          // seconds of spin-out left
    boost: 0,                                         // seconds of boost left
    shield: 0,
    item: null,
    wobble: slot * 1.7,
    laneBias: (slot % 2 === 0 ? -1 : 1) * 0.35,
  }));
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const overlap = (x1, w1, x2, w2) => Math.abs(x1 - x2) < (w1 + w2) / 2;

// Player update: throttle/brake, steering with drift, centrifugal push on
// curves, off-road slowdown, kart-to-kart bumps.
export function updatePlayer(kart, input, segs, dt, racing) {
  const seg = findSegment(segs, kart.z);
  const speedPct = kart.speed / MAX_SPEED;
  const dx = dt * 2.1 * speedPct;
  const startZ = kart.z;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed = Math.max(0, kart.speed - MAX_SPEED * 1.6 * dt);
  } else if (racing) {
    const drifting = input.drift && Math.abs(input.steer) > 0 && speedPct > 0.45;
    kart.drifting = drifting;
    if (drifting) {
      kart.driftTime = (kart.driftTime || 0) + dt;
      kart.x += input.steer * dx * 1.45;
    } else {
      if (kart.driftTime > 0.7) kart.boost = Math.max(kart.boost, 0.9);  // drift-release boost
      kart.driftTime = 0;
      kart.x += input.steer * dx;
    }
    kart.x -= dx * speedPct * seg.curve * 0.2;       // centrifugal force
    const top = MAX_SPEED * (kart.boost > 0 ? 1.45 : 1);
    if (input.throttle) kart.speed += MAX_SPEED * 0.55 * dt;
    else kart.speed -= MAX_SPEED * 0.35 * dt;
    if (input.brake) kart.speed -= MAX_SPEED * 1.5 * dt;
    kart.speed = clamp(kart.speed, 0, top);
    if (Math.abs(kart.x) > 1 && kart.boost <= 0) {    // sand and grass drag
      kart.speed = Math.min(kart.speed, MAX_SPEED * 0.45);
      kart.offRoad = true;
    } else kart.offRoad = false;
  }
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.x = clamp(kart.x, -2.4, 2.4);
  kart.z += kart.speed * dt;
  kart.progress += kart.z - startZ;
  return seg;
}

// Rival AI: chase a target speed by skill, steer to a racing line that
// straightens curves, dodge karts ahead, rubber-band gently to stay in shot.
export function updateRival(kart, segs, dt, racing, playerProgress, time) {
  if (!racing) return;
  const seg = findSegment(segs, kart.z);
  const startZ = kart.z;
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed = Math.max(0, kart.speed - MAX_SPEED * 1.6 * dt);
  } else {
    const rubber = clamp((playerProgress - kart.progress) / 90000, -0.035, 0.045);
    const curveSlow = 1 - Math.min(0.34, Math.abs(seg.curve) * 0.055);
    const top = MAX_SPEED * (kart.racer.skill + rubber) * curveSlow * (kart.boost > 0 ? 1.4 : 1);
    kart.speed += clamp(top - kart.speed, -MAX_SPEED * dt, MAX_SPEED * 0.5 * dt);
    const line = clamp(-seg.curve * 0.16 + kart.laneBias + Math.sin(time * 0.5 + kart.wobble) * 0.22, -0.85, 0.85);
    kart.x += clamp(line - kart.x, -dt * 0.9, dt * 0.9);
  }
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.z += kart.speed * dt;
  kart.progress += kart.z - startZ;
}

// Kart-to-kart contact: the faster kart is checked, the slower nudged aside.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      if (Math.abs(a.z - b.z) < SEG_LEN * 0.55 && overlap(a.x, 0.34, b.x, 0.34)) {
        const push = a.x < b.x ? -1 : 1;
        a.x += push * 0.012; b.x -= push * 0.012;
        if (a.speed > b.speed) a.speed = b.speed * 0.94; else b.speed = a.speed * 0.94;
      }
    }
  }
}

export function standings(karts) {
  return [...karts].sort((a, b) =>
    (b.finished ? 1e12 - b.finished : b.progress) - (a.finished ? 1e12 - a.finished : a.progress));
}
export const playerPlace = (karts) => standings(karts).findIndex((k) => k.isPlayer) + 1;
export { ROAD_W };
