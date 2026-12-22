// hud.js — race HUD (lap counter, place, speed, item slot, minimap, toasts)
// and the title / countdown / results screens.
import { W, H } from './render.js';
import { ITEMS } from './items.js';
import { TOTAL_LAPS } from './track.js';
import { formatDelta } from './ghost.js';

const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
export { ordinal };

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(16,22,48,${alpha})`;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
}

export function drawHud(ctx, state) {
  const { player, place, time, toast, toastUntil, bestLap, lapStart } = state;
  // Lap counter + place, top left
  panel(ctx, 22, 20, 306, 104);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166';
  ctx.font = '900 44px Trebuchet MS';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 40, 68);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 25px Trebuchet MS';
  const lapTime = Math.max(0, time - lapStart);
  ctx.fillText(`${ordinal(place)} of 8   ${lapTime.toFixed(1)}s`, 40, 104);
  if (bestLap) {
    ctx.fillStyle = '#9be7c4'; ctx.font = 'bold 19px Trebuchet MS';
    ctx.fillText(`best ${bestLap.toFixed(1)}s`, 214, 104);
  }
  // Live delta against your best-lap ghost, green when ahead of it.
  const delta = state.ghost ? state.ghost.delta : null;
  if (delta !== null && delta !== undefined) {
    ctx.fillStyle = delta >= 0 ? '#06d6a0' : '#ef476f';
    ctx.font = '900 24px Trebuchet MS'; ctx.textAlign = 'left';
    ctx.fillText(`👻 ${formatDelta(delta)}`, 40, 148);
  }
  // Item slot, top right
  panel(ctx, W - 306, 20, 284, 104);
  ctx.textAlign = 'center';
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.color; ctx.font = '900 52px Trebuchet MS';
    ctx.fillText(item.icon, W - 254, 84);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 27px Trebuchet MS'; ctx.textAlign = 'left';
    ctx.fillText(item.label, W - 214, 66);
    ctx.fillStyle = '#cfe3ff'; ctx.font = 'bold 17px Trebuchet MS';
    ctx.fillText('SPACE to use', W - 214, 94);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '900 30px Trebuchet MS';
    ctx.fillText('ITEM —', W - 164, 66);
    ctx.font = 'bold 17px Trebuchet MS'; ctx.fillStyle = '#cfe3ff';
    ctx.fillText('drive through a ☄ crate', W - 164, 96);
  }
  // Speedometer, bottom right
  const kmh = Math.round((player.speed / 200) * 3.1);
  panel(ctx, W - 238, H - 128, 216, 104);
  ctx.textAlign = 'center'; ctx.fillStyle = player.boost > 0 ? '#ffd166' : '#ffffff';
  ctx.font = '900 58px Trebuchet MS';
  ctx.fillText(String(kmh), W - 150, H - 62);
  ctx.font = 'bold 19px Trebuchet MS'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText('km/h', W - 72, H - 62);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(W - 216, H - 44, 180, 10);
  ctx.fillStyle = player.boost > 0 ? '#ff9f1c' : '#06d6a0';
  ctx.fillRect(W - 216, H - 44, 180 * Math.min(1, player.speed / (200 * 62 * 1.45)), 10);
  // Slipstream charge meter, under the toast line
  if (state.slipstream > 0.08) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(W / 2 - 110, 204, 220, 12);
    ctx.fillStyle = '#7bf1ff';
    ctx.fillRect(W / 2 - 110, 204, 220 * Math.min(1, state.slipstream / 0.9), 12);
    ctx.font = '900 19px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('SLIPSTREAM…', W / 2, 198);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(10,16,44,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 72px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('⏸ PAUSED', W / 2, H / 2);
    ctx.font = 'bold 26px Trebuchet MS';
    ctx.fillText('Press P or ESC to keep racing', W / 2, H / 2 + 52);
  }
  // Drift meter
  if (player.driftTime > 0.1) {
    ctx.fillStyle = player.driftTime > 0.7 ? '#ffd166' : '#7bf1ff';
    ctx.font = '900 24px Trebuchet MS';
    ctx.fillText(player.driftTime > 0.7 ? 'DRIFT BOOST READY!' : 'DRIFTING…', W / 2, H - 168);
  }
  // Toast line
  if (toast && time < toastUntil) {
    ctx.font = '900 30px Trebuchet MS';
    const tw = ctx.measureText(toast).width + 44;
    panel(ctx, W / 2 - tw / 2, 138, tw, 52, 0.72);
    ctx.fillStyle = '#fff3d6'; ctx.textAlign = 'center';
    ctx.fillText(toast, W / 2, 174);
  }
  drawMinimap(ctx, state);
  drawCommentary(ctx, state);
}

// Race-caller ticker along the bottom edge, above the speedometer.
function drawCommentary(ctx, state) {
  const caller = state.commentator;
  if (!caller) return;
  const line = caller.current(state.time);
  if (!line) return;
  ctx.save();
  ctx.globalAlpha = caller.alpha(state.time);
  ctx.font = 'italic bold 25px Trebuchet MS';
  const tw = ctx.measureText(line).width + 56;
  panel(ctx, W / 2 - tw / 2, H - 66, tw, 48, 0.66);
  ctx.fillStyle = '#ffe45e'; ctx.textAlign = 'left';
  ctx.fillText('🎙', W / 2 - tw / 2 + 16, H - 34);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(line, W / 2 - tw / 2 + 52, H - 34);
  ctx.restore();
}

// Oval minimap with a dot per kart, bottom left.
function drawMinimap(ctx, state) {
  const cx = 128, cy = H - 108, rx = 96, ry = 66;
  panel(ctx, 18, H - 196, 220, 172, 0.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#5b5f6e'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 3, cy - ry - 8, 6, 16);   // start line tick
  for (const kart of state.karts) {
    const t = (kart.progress % state.trackLen) / state.trackLen;
    const a = -Math.PI / 2 + t * Math.PI * 2;
    const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
    ctx.fillStyle = kart.racer.body;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.45)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(x, y, kart.isPlayer ? 9 : 7, 0, 7); ctx.fill(); ctx.stroke();
  }
  // Best-lap ghost marker: a hollow ring chasing (or leading) your dot.
  const ghostDist = state.ghost ? state.ghost.ghostDist : null;
  if (ghostDist !== null && ghostDist !== undefined) {
    const t = (ghostDist % state.trackLen) / state.trackLen;
    const a = -Math.PI / 2 + t * Math.PI * 2;
    const gx = cx + Math.cos(a) * rx;
    const gy = cy + Math.sin(a) * ry;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(gx, gy, 10, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(gx, gy, 10, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px Trebuchet MS'; ctx.textAlign = 'center';
  ctx.fillText('COMET COVE', cx, cy + 6);
}

export function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(10,16,44,0.38)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 96px Trebuchet MS';
  ctx.lineWidth = 14; ctx.strokeStyle = '#22223b';
  ctx.strokeText('COMET COVE', W / 2, 196);
  const g = ctx.createLinearGradient(0, 110, 0, 210);
  g.addColorStop(0, '#ffe45e'); g.addColorStop(1, '#ff9f1c');
  ctx.fillStyle = g; ctx.fillText('COMET COVE', W / 2, 196);
  ctx.font = '900 62px Trebuchet MS'; ctx.lineWidth = 10;
  ctx.strokeText('KART CUP', W / 2, 268);
  ctx.fillStyle = '#7bf1ff'; ctx.fillText('KART CUP', W / 2, 268);
  ctx.font = 'bold 27px Trebuchet MS'; ctx.fillStyle = '#ffffff';
  ctx.fillText('3 laps · 8 karts · item crates · drift boosts — cross the line first!', W / 2, 330);
  panel(ctx, W / 2 - 420, 372, 840, 196, 0.66);
  ctx.font = 'bold 24px Trebuchet MS'; ctx.fillStyle = '#e8f1ff';
  ctx.fillText('↑ / W  accelerate      ↓ / S  brake      ← → / A D  steer', W / 2, 424);
  ctx.fillText('SHIFT  drift (hold, then release for boost)     SPACE  use item', W / 2, 466);
  ctx.fillText('Mouse: hold left / right side to steer, click to start', W / 2, 508);
  ctx.font = 'bold 21px Trebuchet MS'; ctx.fillStyle = '#ffd166';
  ctx.fillText('Rev in the last countdown second for a ROCKET START · draft rivals for a slipstream', W / 2, 548);
  const pulse = 1 + Math.sin(time * 4) * 0.04;
  ctx.save(); ctx.translate(W / 2, 618); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.roundRect(-190, -40, 380, 80, 40); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 40px Trebuchet MS';
  ctx.fillText('▶  START RACE', 0, 14);
  ctx.restore();
}

export function drawCountdown(ctx, n) {
  ctx.textAlign = 'center';
  const label = n > 0 ? String(n) : 'GO!';
  ctx.font = '900 170px Trebuchet MS'; ctx.lineJoin = 'round';
  ctx.lineWidth = 22; ctx.strokeStyle = '#22223b';
  ctx.strokeText(label, W / 2, H / 2 - 40);
  ctx.fillStyle = n > 0 ? '#ffd166' : '#06d6a0';
  ctx.fillText(label, W / 2, H / 2 - 40);
  ctx.font = 'bold 27px Trebuchet MS'; ctx.fillStyle = '#ffffff';
  ctx.fillText('8 karts on the grid — 3 laps of Comet Cove', W / 2, H / 2 + 26);
}

export function drawResults(ctx, rows, playerPlace, totalTime) {
  ctx.fillStyle = 'rgba(10,16,44,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 84px Trebuchet MS'; ctx.lineWidth = 13; ctx.strokeStyle = '#22223b';
  const headline = playerPlace === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(playerPlace).toUpperCase()}`;
  ctx.strokeText(headline, W / 2, 138);
  ctx.fillStyle = playerPlace === 1 ? '#ffe45e' : '#7bf1ff';
  ctx.fillText(headline, W / 2, 138);
  ctx.font = 'bold 26px Trebuchet MS'; ctx.fillStyle = '#ffffff';
  ctx.fillText(playerPlace === 1
    ? `You crossed the line first in ${totalTime.toFixed(1)}s — Comet Cove champion!`
    : `Race time ${totalTime.toFixed(1)}s — the cup is still there to win.`, W / 2, 188);
  panel(ctx, W / 2 - 300, 224, 600, 8 * 46 + 36, 0.78);
  rows.forEach((kart, i) => {
    const y = 282 + i * 46;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.28)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 282, y - 33, 564, 42, 10); ctx.fill();
    }
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.arc(W / 2 - 238, y - 11, 14, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = '900 27px Trebuchet MS';
    ctx.fillText(`${i + 1}.  ${kart.racer.name}`, W / 2 - 206, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#cfe3ff'; ctx.font = 'bold 23px Trebuchet MS';
    ctx.fillText(kart.finished ? `${kart.finished.toFixed(1)}s` : 'racing…', W / 2 + 252, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Trebuchet MS';
  ctx.fillText('Press ENTER or click to race again', W / 2, 224 + 8 * 46 + 84);
}
