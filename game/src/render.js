// render.js — pseudo-3D projection and all canvas painting: sunset sky over
// Comet Cove, segmented road, roadside scenery, item crates and the karts.
import { SEG_LEN, ROAD_W, LANES } from './track.js';

export const W = 1280, H = 720;
export const CAM_H = 1150;
export const CAM_DEPTH = 0.84;               // 1 / tan(fov/2)
export const DRAW_DIST = 110;                // segments drawn ahead
export const FOG_DENSITY = 4.2;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pct = (v, total) => v / total;
const overlapX = (x1, w1, x2, w2, p = 1) => {
  const h1 = w1 * p / 2, h2 = w2 * p / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};

export function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + (p.screen.scale * p.camera.x * width) / 2);
  p.screen.y = Math.round(height / 2 - (p.screen.scale * p.camera.y * height) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_W * width) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

const COLORS = {
  light: { road: '#5b5f6e', grass: '#3fae6a', rumble: '#f4f1de', lane: '#f8f7ff' },
  dark:  { road: '#535763', grass: '#37995e', rumble: '#e4572e', lane: '#535763' },
  start: { road: '#5b5f6e', grass: '#3fae6a', rumble: '#22223b', lane: '#f8f7ff' },
  fog: '#f7c59f',
};

export function renderSegment(ctx, width, lanes, x1, y1, w1, x2, y2, w2, color, boostPad) {
  const r1 = w1 / 6, r2 = w2 / 6, l1 = w1 / 32, l2 = w2 / 32;
  ctx.fillStyle = color.grass;
  ctx.fillRect(0, y2, width, y1 - y2);
  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, color.rumble);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, color.rumble);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, color.road);
  if (boostPad) {
    polygon(ctx, x1 - w1 * 0.7, y1, x1 + w1 * 0.7, y1, x2 + w2 * 0.7, y2, x2 - w2 * 0.7, y2, '#ffd166');
    polygon(ctx, x1 - w1 * 0.45, y1, x1 + w1 * 0.45, y1, x2 + w2 * 0.45, y2, x2 - w2 * 0.45, y2, '#ff9f1c');
  }
  const laneW1 = (w1 * 2) / lanes, laneW2 = (w2 * 2) / lanes;
  let lx1 = x1 - w1 + laneW1, lx2 = x2 - w2 + laneW2;
  for (let lane = 1; lane < lanes; lane++) {
    polygon(ctx, lx1 - l1 / 2, y1, lx1 + l1 / 2, y1, lx2 + l2 / 2, y2, lx2 - l2 / 2, y2, color.lane);
    lx1 += laneW1; lx2 += laneW2;
  }
}

function fogAlpha(dist) {
  const t = dist / (DRAW_DIST * SEG_LEN); return (1 - Math.exp(-t * t * 2.4)) * 0.6;
}

// ---- scenery sprites (all hand-drawn vector shapes, no images) ----
function drawPalm(ctx, x, y, s) {
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.55, x + s * 0.3, y - s * 0.95); ctx.stroke();
  ctx.strokeStyle = '#1f9d63';
  for (let i = 0; i < 6; i++) {
    const a = -0.3 - i * 0.5;
    ctx.beginPath(); ctx.moveTo(x + s * 0.3, y - s * 0.95);
    ctx.quadraticCurveTo(x + s * 0.3 + Math.cos(a) * s * 0.5, y - s * 0.95 + Math.sin(a) * s * 0.35 - s * 0.12,
      x + s * 0.3 + Math.cos(a) * s * 0.78, y - s * 0.95 + Math.sin(a) * s * 0.5 + s * 0.22);
    ctx.stroke();
  }
  ctx.fillStyle = '#6f4e2e';
  ctx.beginPath(); ctx.arc(x + s * 0.26, y - s * 0.9, s * 0.06, 0, 7); ctx.arc(x + s * 0.38, y - s * 0.88, s * 0.06, 0, 7); ctx.fill();
}
function drawPine(ctx, x, y, s) {
  ctx.fillStyle = '#7a4a2b'; ctx.fillRect(x - s * 0.04, y - s * 0.25, s * 0.08, s * 0.25);
  for (let i = 0; i < 3; i++) {
    const wdt = s * (0.62 - i * 0.16), top = y - s * (0.95 - i * 0.24);
    ctx.fillStyle = ['#146c43', '#1a8754', '#22a06b'][i];
    ctx.beginPath(); ctx.moveTo(x - wdt / 2, top + s * 0.42); ctx.lineTo(x, top); ctx.lineTo(x + wdt / 2, top + s * 0.42); ctx.closePath(); ctx.fill();
  }
}
function drawSign(ctx, x, y, s) {
  ctx.fillStyle = '#5b4636'; ctx.fillRect(x - s * 0.03, y - s * 0.62, s * 0.06, s * 0.62);
  ctx.fillStyle = '#ffcf3f'; ctx.strokeStyle = '#22223b'; ctx.lineWidth = Math.max(1.5, s * 0.02);
  const wdt = s * 0.72, hgt = s * 0.34;
  ctx.beginPath(); ctx.roundRect(x - wdt / 2, y - s * 0.98, wdt, hgt, s * 0.05); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#22223b'; ctx.font = `bold ${Math.max(8, s * 0.125)}px Trebuchet MS`; ctx.textAlign = 'center';
  ctx.fillText('COMET COVE', x, y - s * 0.74);
}
function drawRock(ctx, x, y, s) {
  ctx.fillStyle = '#8d99ae';
  ctx.beginPath(); ctx.moveTo(x - s * 0.4, y); ctx.lineTo(x - s * 0.18, y - s * 0.42); ctx.lineTo(x + s * 0.12, y - s * 0.55);
  ctx.lineTo(x + s * 0.42, y - s * 0.2); ctx.lineTo(x + s * 0.45, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#aeb8c6';
  ctx.beginPath(); ctx.moveTo(x - s * 0.18, y - s * 0.42); ctx.lineTo(x + s * 0.12, y - s * 0.55); ctx.lineTo(x + s * 0.1, y - s * 0.18); ctx.closePath(); ctx.fill();
}
function drawLamp(ctx, x, y, s) {
  ctx.strokeStyle = '#33334d'; ctx.lineWidth = Math.max(2, s * 0.035);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 0.95); ctx.stroke();
  const glow = ctx.createRadialGradient(x, y - s, 1, x, y - s, s * 0.3);
  glow.addColorStop(0, 'rgba(255,230,160,0.95)'); glow.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - s, s * 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(x, y - s, s * 0.07, 0, 7); ctx.fill();
}
function drawHut(ctx, x, y, s) {
  ctx.fillStyle = '#fdf0d5'; ctx.fillRect(x - s * 0.42, y - s * 0.52, s * 0.84, s * 0.52);
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.moveTo(x - s * 0.55, y - s * 0.5); ctx.lineTo(x, y - s * 0.92); ctx.lineTo(x + s * 0.55, y - s * 0.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7f5539'; ctx.fillRect(x - s * 0.1, y - s * 0.38, s * 0.2, s * 0.38);
  ctx.fillStyle = '#90e0ef'; ctx.fillRect(x - s * 0.34, y - s * 0.4, s * 0.16, s * 0.16); ctx.fillRect(x + s * 0.18, y - s * 0.4, s * 0.16, s * 0.16);
}
function drawArch(ctx, x, y, s, roadHalfPx) {
  const postW = Math.max(6, s * 0.1), top = y - s * 2.5;
  ctx.fillStyle = '#22223b';
  ctx.fillRect(x - roadHalfPx - postW, top, postW, y - top);
  ctx.fillRect(x + roadHalfPx, top, postW, y - top);
  const bh = s * 0.62;
  ctx.fillStyle = '#ffcf3f'; ctx.fillRect(x - roadHalfPx - postW, top, roadHalfPx * 2 + postW * 2, bh);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? '#22223b' : '#ffffff';
    const cw = (roadHalfPx * 2 + postW * 2) / 16;
    ctx.fillRect(x - roadHalfPx - postW + i * cw, top + bh, cw, bh * 0.32);
    ctx.fillStyle = i % 2 ? '#ffffff' : '#22223b';
    ctx.fillRect(x - roadHalfPx - postW + i * cw, top + bh * 1.32, cw, bh * 0.32);
  }
  ctx.fillStyle = '#22223b'; ctx.font = `900 ${Math.max(10, s * 0.4)}px Trebuchet MS`; ctx.textAlign = 'center';
  ctx.fillText('★ COMET COVE KART CUP ★', x, top + bh * 0.72);
}
const SPRITES = { palm: drawPalm, pine: drawPine, sign: drawSign, rock: drawRock, lamp: drawLamp, hut: drawHut };

// ---- karts ----
export function drawKart(ctx, x, y, s, racer, opts = {}) {
  const wdt = s, hgt = s * 0.62;
  ctx.save();
  ctx.translate(x, y);
  if (opts.spinAngle) ctx.rotate(Math.sin(opts.spinAngle) * 0.5);
  if (opts.steer) ctx.rotate(opts.steer * 0.06);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 0, wdt * 0.52, hgt * 0.13, 0, 0, 7); ctx.fill();
  // wheels
  ctx.fillStyle = '#1c1c28';
  for (const [wx, wy, ww, wh] of [[-0.48, -0.3, 0.17, 0.3], [0.31, -0.3, 0.17, 0.3], [-0.44, -0.52, 0.13, 0.22], [0.31, -0.52, 0.13, 0.22]]) {
    ctx.beginPath(); ctx.roundRect(wx * wdt, wy * hgt - wh * hgt * 0.4, ww * wdt, wh * hgt, wdt * 0.05); ctx.fill();
  }
  ctx.fillStyle = '#cfd8dc';
  for (const hx of [-0.4, 0.4]) { ctx.beginPath(); ctx.arc(hx * wdt, -hgt * 0.18, wdt * 0.045, 0, 7); ctx.fill(); }
  // body shell
  const grad = ctx.createLinearGradient(0, -hgt, 0, 0);
  grad.addColorStop(0, racer.body); grad.addColorStop(1, racer.trim);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-wdt * 0.46, -hgt * 0.12);
  ctx.quadraticCurveTo(-wdt * 0.5, -hgt * 0.55, -wdt * 0.3, -hgt * 0.62);
  ctx.lineTo(wdt * 0.3, -hgt * 0.62);
  ctx.quadraticCurveTo(wdt * 0.5, -hgt * 0.55, wdt * 0.46, -hgt * 0.12);
  ctx.quadraticCurveTo(0, hgt * 0.06, -wdt * 0.46, -hgt * 0.12);
  ctx.fill();
  // nose stripe + number roundel
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(0, -hgt * 0.3, wdt * 0.13, hgt * 0.16, 0, 0, 7); ctx.fill();
  ctx.fillStyle = racer.trim; ctx.font = `900 ${hgt * 0.24}px Trebuchet MS`; ctx.textAlign = 'center';
  ctx.fillText(opts.number || '★', 0, -hgt * 0.21);
  // seat + driver torso
  ctx.fillStyle = '#2b2d42';
  ctx.beginPath(); ctx.roundRect(-wdt * 0.2, -hgt * 0.78, wdt * 0.4, hgt * 0.3, wdt * 0.08); ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.beginPath(); ctx.roundRect(-wdt * 0.15, -hgt * 0.92, wdt * 0.3, hgt * 0.34, wdt * 0.1); ctx.fill();
  // arms to wheel
  ctx.strokeStyle = racer.trim; ctx.lineWidth = Math.max(2, wdt * 0.055); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-wdt * 0.14, -hgt * 0.82); ctx.lineTo(-wdt * 0.2, -hgt * 0.62);
  ctx.moveTo(wdt * 0.14, -hgt * 0.82); ctx.lineTo(wdt * 0.2, -hgt * 0.62); ctx.stroke();
  ctx.strokeStyle = '#1c1c28'; ctx.lineWidth = Math.max(2, wdt * 0.04);
  ctx.beginPath(); ctx.ellipse(0, -hgt * 0.64, wdt * 0.17, hgt * 0.09, 0, 0, 7); ctx.stroke();
  // helmet with visor stripe
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(0, -hgt * 1.02, wdt * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.arc(0, -hgt * 1.02, wdt * 0.17, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#14213d';
  ctx.beginPath(); ctx.roundRect(-wdt * 0.13, -hgt * 1.06, wdt * 0.26, hgt * 0.1, wdt * 0.05); ctx.fill();
  // exhaust flames while boosting
  if (opts.boost) {
    for (const ex of [-0.18, 0.18]) {
      const fl = hgt * (0.35 + Math.random() * 0.3);
      const fg = ctx.createLinearGradient(0, 0, 0, fl);
      fg.addColorStop(0, '#fff3b0'); fg.addColorStop(0.5, '#ff9f1c'); fg.addColorStop(1, 'rgba(228,87,46,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(ex * wdt - wdt * 0.06, -hgt * 0.05); ctx.lineTo(ex * wdt, fl); ctx.lineTo(ex * wdt + wdt * 0.06, -hgt * 0.05); ctx.fill();
    }
  }
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(123,241,255,0.9)'; ctx.lineWidth = Math.max(2, wdt * 0.03);
    ctx.fillStyle = 'rgba(123,241,255,0.16)';
    ctx.beginPath(); ctx.arc(0, -hgt * 0.55, wdt * 0.58, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// Glowing item crate with a comet glyph, bobbing above the tarmac.
export function drawItemBox(ctx, x, y, s, time, seed) {
  const bob = Math.sin(time * 3 + seed) * s * 0.08;
  const yy = y - s * 0.55 + bob;
  ctx.save(); ctx.translate(x, yy); ctx.rotate(Math.sin(time * 2 + seed) * 0.12);
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.85);
  glow.addColorStop(0, 'rgba(255,209,102,0.75)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, s * 0.85, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  g.addColorStop(0, '#ffe45e'); g.addColorStop(0.5, '#ff9f1c'); g.addColorStop(1, '#f15bb5');
  ctx.fillStyle = g; ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = Math.max(1.5, s * 0.05);
  ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = `900 ${s * 0.62}px Trebuchet MS`; ctx.textAlign = 'center';
  ctx.fillText('☄', 0, s * 0.24);
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y, s * 0.4, s * 0.09, 0, 0, 7); ctx.fill();
}

export function drawPeel(ctx, x, y, s) {
  ctx.fillStyle = '#ffe45e'; ctx.strokeStyle = '#d9a400'; ctx.lineWidth = Math.max(1, s * 0.04);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + i * s * 0.4, y - s * 0.55, x + i * s * 0.62, y - s * 0.15);
    ctx.quadraticCurveTo(x + i * s * 0.3, y - s * 0.2, x, y);
    ctx.fill(); ctx.stroke();
  }
}

// ---- sky, sea, hills, lighthouse ----
export function renderBackdrop(ctx, skyOffset, hillOffset, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, '#2b50aa'); sky.addColorStop(0.45, '#7b7fd4');
  sky.addColorStop(0.78, '#f7a072'); sky.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // sun with halo
  const sunX = W * 0.72 - (skyOffset % (W * 2)) * 0.12, sunY = H * 0.3;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,240,200,0.95)'); halo.addColorStop(0.25, 'rgba(255,200,130,0.55)'); halo.addColorStop(1, 'rgba(255,200,130,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, 7); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,235,225,0.85)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 331 - skyOffset * 0.25) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = 56 + (i % 3) * 52 + Math.sin(time * 0.2 + i) * 3;
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 26]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, 7); ctx.fill();
    }
  }
  // sea band
  const sea = ctx.createLinearGradient(0, H * 0.52, 0, H * 0.66);
  sea.addColorStop(0, '#2a9d8f'); sea.addColorStop(1, '#177e89');
  ctx.fillStyle = sea; ctx.fillRect(0, H * 0.52, W, H * 0.14);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const wx = ((i * 173 - hillOffset * 0.6) % (W + 80) + W + 80) % (W + 80) - 40;
    const wy = H * 0.545 + (i % 4) * 16;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 34, wy); ctx.stroke();
  }
  // headland hills + lighthouse
  ctx.fillStyle = '#2d6a4f';
  ctx.beginPath(); ctx.moveTo(0, H * 0.56);
  for (let x = 0; x <= W; x += 64) {
    const y = H * 0.56 - 44 - Math.abs(Math.sin((x + hillOffset) * 0.004)) * 78;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H * 0.56); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#40916c';
  ctx.beginPath(); ctx.moveTo(0, H * 0.6);
  for (let x = 0; x <= W; x += 64) {
    const y = H * 0.6 - 18 - Math.abs(Math.sin((x + hillOffset * 1.6) * 0.006 + 2)) * 46;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H * 0.6); ctx.closePath(); ctx.fill();
  const lhX = ((W * 0.16 - hillOffset * 0.35) % (W + 200) + W + 200) % (W + 200) - 100;
  const lhY = H * 0.52;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(lhX - 13, lhY - 118, 26, 118);
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(lhX - 13, lhY - 96, 26, 20); ctx.fillRect(lhX - 13, lhY - 52, 26, 20);
  ctx.fillStyle = '#22223b'; ctx.fillRect(lhX - 16, lhY - 136, 32, 18);
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(lhX, lhY - 127, 7, 0, 7); ctx.fill();
}

// ---- whole scene ----
export function renderScene(ctx, state) {
  const { segs, karts, hazards, player, position, time } = state;
  const baseSeg = segs[Math.floor(position / SEG_LEN) % segs.length];
  const basePct = pct(position % SEG_LEN, SEG_LEN);
  const playerSeg = segs[Math.floor(player.z / SEG_LEN) % segs.length];
  const playerPct = pct(player.z % SEG_LEN, SEG_LEN);
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  const maxY = H;

  renderBackdrop(ctx, state.skyOffset, state.hillOffset, time);

  let x = 0, dx = -(baseSeg.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segs[(baseSeg.index + n) % segs.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = fogAlpha(n * SEG_LEN);
    seg.clip = maxY;
    const camZ = position - (seg.looped ? segs.length * SEG_LEN : 0);
    project(seg.p1, player.x * ROAD_W - x, playerY + CAM_H, camZ, W, H);
    project(seg.p2, player.x * ROAD_W - x - dx, playerY + CAM_H, camZ, W, H);
    x += dx; dx += seg.curve;
    seg.p1.camera.z = Math.max(1, seg.p1.camera.z);
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    renderSegment(ctx, W, LANES, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w,
      COLORS[seg.color], seg.boostPad);
    drawn.push(seg);
  }

  // paint far-to-near: scenery, crates, hazards, rival karts
  const trackLen = segs.length * SEG_LEN;
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const scale = seg.p1.screen.scale;
    const destX = seg.p1.screen.x, destY = seg.p1.screen.y;
    for (const spr of seg.sprites) {
      const sx = destX + (scale * spr.offset * ROAD_W * W) / 2;
      const size = scale * W * 980;
      if (spr.kind === 'arch') drawArch(ctx, destX, destY, clamp(scale * W * 620, 30, 700), seg.p1.screen.w);
      else if (SPRITES[spr.kind]) SPRITES[spr.kind](ctx, sx, destY, clamp(size, 4, 900));
    }
    for (const box of seg.itemBoxes) {
      if (box.taken > time) continue;
      const bx = destX + (scale * box.x * ROAD_W * W) / 2;
      drawItemBox(ctx, bx, destY, clamp(scale * W * 240, 3, 190), time, seg.index + box.x * 7);
    }
    for (const hz of hazards) {
      const hzSeg = Math.floor(hz.z / SEG_LEN) % segs.length;
      if (hzSeg !== seg.index) continue;
      const hx = destX + (scale * hz.x * ROAD_W * W) / 2;
      drawPeel(ctx, hx, destY, clamp(scale * W * 210, 3, 150));
    }
    for (const kart of karts) {
      if (kart.isPlayer) continue;
      const kSeg = Math.floor(kart.z / SEG_LEN) % segs.length;
      if (kSeg !== seg.index) continue;
      const kPct = pct(kart.z % SEG_LEN, SEG_LEN);
      const kx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * kPct
        + (scale * kart.x * ROAD_W * W) / 2;
      const ky = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * kPct;
      const size = clamp(scale * W * 380, 4, 420);
      drawKart(ctx, kx, ky, size, kart.racer, {
        boost: kart.boost > 0, shield: kart.shield > 0,
        spinAngle: kart.spin > 0 ? time * 14 : 0,
        number: String(karts.indexOf(kart) + 1),
      });
      if (size > 46) {
        ctx.fillStyle = 'rgba(20,20,40,0.72)';
        const label = kart.racer.name;
        ctx.font = `bold ${clamp(size * 0.17, 11, 21)}px Trebuchet MS`;
        const tw = ctx.measureText(label).width + 16;
        ctx.beginPath(); ctx.roundRect(kx - tw / 2, ky - size * 0.98, tw, clamp(size * 0.26, 17, 30), 8); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
        ctx.fillText(label, kx, ky - size * 0.98 + clamp(size * 0.19, 13, 22));
      }
    }
    if (seg.fog > 0.02) {
      ctx.fillStyle = `rgba(247,197,159,${clamp(seg.fog, 0, 0.85)})`;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    }
  }
  return { playerY, trackLen, overlapX };
}
