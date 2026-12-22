// main.js — Comet Cove Kart Cup game loop and state machine:
// title → countdown on the grid → 3-lap race vs 7 rivals → results.
// Keyboard (arrows/WASD, Shift drift, Space item) and mouse steering.
import { buildTrack, findSegment, trackLength, SEG_LEN, TOTAL_LAPS } from './track.js';
import { makeGrid, updatePlayer, updateRival, collideKarts, standings, playerPlace, MAX_SPEED } from './karts.js';
import { drawItem, useItem, checkHazards } from './items.js';
import { renderScene, drawKart, W, H, CAM_H, CAM_DEPTH } from './render.js';
import { drawHud, drawTitle, drawCountdown, drawResults } from './hud.js';
import { initAudio, engineSound, sfx } from './audio.js';
import { stageShot } from './shots.js';
import { Particles } from './effects.js';
import { LapGhost } from './ghost.js';
import { Commentator } from './commentary.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const PLAYER_Z = CAM_H * CAM_DEPTH;
const params = new URLSearchParams(location.search);

const segs = buildTrack();
const trackLen = trackLength(segs);
let seed = 1234567;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const state = {
  segs, trackLen, karts: [], hazards: [], player: null,
  phase: 'title', time: 0, raceTime: 0, countdown: 3.999, lastCount: 4,
  skyOffset: 0, hillOffset: 0, toast: '', toastUntil: 0,
  lapStart: 0, bestLap: 0, place: 4, finishOrder: [],
  rocketCharge: 0, slipstream: 0, slipToastAt: -9, paused: false,
  particles: new Particles(), ghost: null, commentator: new Commentator(),
  wasDrifting: false, wasSpinning: false,
};
state.ghost = new LapGhost(trackLen);

function resetRace() {
  state.karts = makeGrid();
  state.player = state.karts.find((k) => k.isPlayer);
  state.hazards = [];
  state.raceTime = 0; state.lapStart = 0; state.bestLap = 0;
  state.finishOrder = []; state.toast = ''; state.place = 4;
  state.rocketCharge = 0; state.slipstream = 0; state.paused = false;
  state.particles.clear(); state.ghost.reset(); state.commentator.reset();
  state.wasDrifting = false; state.wasSpinning = false;
  for (const seg of segs) for (const box of seg.itemBoxes) box.taken = 0;
}
resetRace();

// ---- input ----
const keys = {};
let mouseSteer = 0, mouseDown = false;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  initAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Space' && state.phase === 'race') fireItem();
  if ((e.code === 'KeyP' || e.code === 'Escape') && state.phase === 'race') state.paused = !state.paused;
  if ((e.code === 'Enter' || e.code === 'Space') && state.phase === 'title') startCountdown();
  else if (e.code === 'Enter' && state.phase === 'results') { resetRace(); startCountdown(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', (e) => {
  initAudio(); mouseDown = true;
  const r = canvas.getBoundingClientRect();
  mouseSteer = (e.clientX - r.left) / r.width < 0.5 ? -1 : 1;
  if (state.phase === 'title') startCountdown();
  else if (state.phase === 'results') { resetRace(); startCountdown(); }
});
canvas.addEventListener('pointermove', (e) => {
  if (!mouseDown) return;
  const r = canvas.getBoundingClientRect();
  mouseSteer = (e.clientX - r.left) / r.width < 0.5 ? -1 : 1;
});
addEventListener('pointerup', () => { mouseDown = false; mouseSteer = 0; });

function readInput() {
  const steer = (keys.ArrowLeft || keys.KeyA ? -1 : 0) + (keys.ArrowRight || keys.KeyD ? 1 : 0)
    + (mouseDown ? mouseSteer : 0);
  return {
    steer: Math.max(-1, Math.min(1, steer)),
    throttle: !!(keys.ArrowUp || keys.KeyW || mouseDown),
    brake: !!(keys.ArrowDown || keys.KeyS),
    drift: !!(keys.ShiftLeft || keys.ShiftRight),
  };
}

function toast(msg, dur = 2.6) { state.toast = msg; state.toastUntil = state.time + dur; }
function fireItem() {
  const msg = useItem(state.player, state.karts, state.hazards);
  if (msg) {
    toast(msg);
    if (msg.includes('Boost')) sfx.boost();
    if (msg.includes('spins')) sfx.spin();
  }
}
function startCountdown() {
  state.phase = 'countdown';
  state.countdown = 3.999; state.lastCount = 4;
  state.rocketCharge = 0;
}

function update(dt) {
  if (state.paused) return;
  state.time += dt;
  const player = state.player;
  const input = readInput();

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    // Rocket start: revving in the final second charges a launch boost;
    // holding the throttle through the whole countdown floods the engine.
    if (input.throttle) state.rocketCharge += dt;
    else state.rocketCharge = Math.max(0, state.rocketCharge - dt * 2);
    const n = Math.ceil(state.countdown);
    if (n !== state.lastCount && n >= 0) { state.lastCount = n; sfx.count(n === 0); }
    if (state.countdown <= 0) {
      state.phase = 'race'; state.raceTime = 0; state.lapStart = state.time;
      if (state.rocketCharge > 2.2) {
        player.spin = 0.9;
        toast('Engine flooded! Ease off before GO next time', 2.6);
        state.commentator.say('flooded', state.time);
        sfx.spin();
      } else if (state.rocketCharge > 0.45) {
        player.boost = Math.max(player.boost, 1.4);
        toast('ROCKET START! 🚀', 2.2);
        state.commentator.say('rocketStart', state.time);
        sfx.boost();
      } else toast('GO! 3 laps — grab a ☄ crate!', 2.2);
      state.rocketCharge = 0;
    }
  }

  const racing = state.phase === 'race' || state.phase === 'results';
  if (racing) {
    if (state.phase === 'race') state.raceTime += dt;
    const beforeLap = player.lap;
    updatePlayer(player, input, segs, dt, state.phase === 'race');
    for (const kart of state.karts) {
      if (!kart.isPlayer) updateRival(kart, segs, dt, true, player.progress, state.time);
    }
    collideKarts(state.karts);
    // Slipstream: tuck in behind a rival to charge a draft boost, then
    // slingshot past. Rewards following close instead of only item luck.
    const drafting = state.karts.some((k) => !k.isPlayer && !k.finished
      && k.progress - player.progress > SEG_LEN * 0.8
      && k.progress - player.progress < SEG_LEN * 9
      && Math.abs(k.x - player.x) < 0.42
      && player.speed > MAX_SPEED * 0.55);
    if (drafting && state.phase === 'race') {
      state.slipstream += dt;
      if (state.slipstream > 0.9) {
        player.boost = Math.max(player.boost, 0.85);
        state.slipstream = 0;
        if (state.time - state.slipToastAt > 6) {
          state.slipToastAt = state.time;
          toast('Slipstream boost! 💨', 1.8);
          state.commentator.say('slipstream', state.time);
          sfx.boost();
        }
      }
    } else state.slipstream = Math.max(0, state.slipstream - dt * 1.5);
    for (const msg of checkHazards(state.karts, state.hazards, dt)) toast(msg);

    // Item crates + boost pads under each kart
    for (const kart of state.karts) {
      const seg = findSegment(segs, kart.z);
      if (seg.boostPad && kart.speed > MAX_SPEED * 0.3) {
        if (kart.boost <= 0 && kart.isPlayer) { toast('Boost pad!'); sfx.boost(); }
        kart.boost = Math.max(kart.boost, 1.1);
      }
      for (const box of seg.itemBoxes) {
        if (box.taken <= state.time && !kart.item && Math.abs(kart.x - box.x) < 0.3) {
          box.taken = state.time + 6;
          kart.item = drawItem(standings(state.karts).indexOf(kart) + 1, rand);
          if (kart.isPlayer) { toast(`Picked up ${kart.item === 'comet' ? 'Comet Boost' : kart.item === 'bubble' ? 'Bubble Guard' : kart.item === 'glitter' ? 'Glitter Bomb' : 'Slick Peel'} — SPACE to use`); sfx.pickup(); state.particles.pickupBurst(W / 2, H - 150); }
        }
      }
      // Rivals use items on their own timers
      if (!kart.isPlayer && kart.item && rand() < dt * 0.25) {
        const msg = useItem(kart, state.karts, state.hazards);
        if (msg && (msg.includes('You') || msg.includes('spins'))) toast(msg);
      }
      // Laps and finishes, measured from the start line
      kart.lap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(kart.progress / trackLen) + 1));
      if (!kart.finished && kart.progress >= TOTAL_LAPS * trackLen) {
        kart.finished = state.raceTime;
        state.finishOrder.push(kart);
        if (kart.isPlayer) {
          state.phase = 'results';
          sfx.fanfare();
          const place = playerPlace(state.karts);
          if (place === 1) {
            state.particles.confettiCannon(W);
            state.commentator.say('playerWin', state.time);
          } else state.commentator.say('playerFinish', state.time, { place });
        } else {
          toast(`${kart.racer.name} finishes!`);
          state.commentator.say('rivalFinish', state.time, { name: kart.racer.name });
        }
      }
    }
    if (player.lap > beforeLap && state.phase === 'race') {
      const lapTime = state.time - state.lapStart;
      if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
      state.ghost.finishLap(lapTime);
      state.lapStart = state.time;
      sfx.lap();
      toast(player.lap === TOTAL_LAPS ? 'FINAL LAP!' : `Lap ${player.lap} of ${TOTAL_LAPS}`, 2.4);
      state.commentator.say(player.lap === TOTAL_LAPS ? 'finalLap' : 'lap', state.time, { lap: player.lap });
    }
    state.place = playerPlace(state.karts);
    if (state.phase === 'race') {
      // Ghost recording + live delta against the best lap so far.
      const lapDist = ((player.progress % trackLen) + trackLen) % trackLen;
      state.ghost.update(dt, lapDist, player.x, state.time - state.lapStart);
      // Commentary: call overtakes and nose-to-tail racing at the front.
      const order = standings(state.karts);
      const idx = order.findIndex((k) => k.isPlayer);
      state.commentator.watchPlace(
        state.place, state.time,
        idx > 0 ? order[idx - 1].racer.name : null,
        idx < order.length - 1 ? order[idx + 1].racer.name : null,
      );
      state.commentator.watchCloseRace(
        idx > 0 ? order[idx - 1].progress - player.progress : null,
        state.time,
      );
      // Drift-release and spin moments for the caller + particles.
      if (state.wasDrifting && !player.drifting && player.boost > 0.4) {
        state.commentator.say('driftBoost', state.time);
      }
      if (!state.wasSpinning && player.spin > 0) {
        state.commentator.say('playerSpun', state.time);
        state.particles.spinStars(W / 2, H - 60);
      }
      state.wasDrifting = !!player.drifting;
      state.wasSpinning = player.spin > 0;
    }
  }

  // Parallax follows the curve under the player
  const seg = findSegment(segs, player.z);
  const speedPct = player.speed / MAX_SPEED;
  state.skyOffset += seg.curve * speedPct * dt * 900;
  state.hillOffset += seg.curve * speedPct * dt * 2600;
  engineSound(speedPct, state.phase === 'race');
}

function render() {
  const player = state.player;
  const position = ((player.z - PLAYER_Z) % trackLen + trackLen) % trackLen;
  renderScene(ctx, { ...state, position });

  // The player's own kart, bottom centre, leaning with steering and drift
  const bounce = player.offRoad && player.speed > 0 ? Math.sin(state.time * 42) * 4 : Math.sin(state.time * 9) * 1.5;
  const kartW = 300;
  const kartX = W / 2 + readInput().steer * 26;
  const kartY = H - 26 + bounce;
  // Cosmetic particles around the player's kart. Render runs once per
  // animation frame, so a fixed 1/60 step keeps emitters rate-true.
  const pdt = 1 / 60;
  if (state.phase === 'race' || state.phase === 'results') {
    if (player.drifting) state.particles.driftSmoke(kartX, kartY, pdt, player.driftTime > 0.7);
    if (player.boost > 0) state.particles.boostFlames(kartX, kartY, pdt);
    if (player.offRoad && player.speed > 0) state.particles.offRoadDust(kartX, kartY, pdt);
    if (state.slipstream > 0.08) {
      state.particles.slipstreamStreaks(W, H, pdt, Math.min(1, state.slipstream / 0.9));
    }
  }
  state.particles.update(pdt);
  state.particles.draw(ctx);
  drawKart(ctx, kartX, kartY, kartW, player.racer, {
    boost: player.boost > 0, shield: player.shield > 0,
    spinAngle: player.spin > 0 ? state.time * 14 : 0,
    steer: readInput().steer, number: '★',
  });

  if (state.phase === 'title') drawTitle(ctx, state.time);
  else if (state.phase === 'countdown') {
    drawHud(ctx, state);
    drawCountdown(ctx, Math.max(0, Math.ceil(state.countdown)));
  } else if (state.phase === 'race') drawHud(ctx, state);
  else if (state.phase === 'results') {
    drawHud(ctx, state);
    const rows = standings(state.karts);
    drawResults(ctx, rows, rows.findIndex((k) => k.isPlayer) + 1, player.finished || state.raceTime);
  }
}

// Screenshot staging (?shot=grid|race|boost|finish): deterministic scenes
// rendered through the same code path as live play.
const shot = params.get('shot');
if (shot) {
  stageShot(state, shot, { resetRace, toast });
  render();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
export { state, SEG_LEN };
