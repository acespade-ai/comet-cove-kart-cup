// effects.js — lightweight canvas particle system for Comet Cove Kart Cup.
//
// Everything here is screen-space and cosmetic: drift smoke, boost flames,
// off-road dust, item-pickup sparkles, slipstream wind streaks and the
// finish-line confetti cannon. Particles never touch race state, so the
// simulation stays deterministic and the screenshot scenes (which render a
// single staged frame with an empty pool) are unaffected.
//
// Design notes:
//   * One fixed pool, recycled in place — no per-frame allocation, so the
//     game holds 60fps even when every emitter fires at once.
//   * Each particle carries its own drag and gravity so smoke can billow
//     upward while confetti flutters down with the same integrator.
//   * Emitters are rate-based (particles per second) rather than per-frame,
//     which keeps the look identical on 60Hz and 144Hz displays.

const POOL_SIZE = 900;

const KIND = {
  smoke:    { drag: 2.2, gravity: -46,  grow: 34,  alpha: 0.34 },
  flame:    { drag: 3.4, gravity: 30,   grow: -26, alpha: 0.85 },
  dust:     { drag: 1.8, gravity: 62,   grow: 22,  alpha: 0.4 },
  sparkle:  { drag: 1.1, gravity: -18,  grow: -6,  alpha: 0.95 },
  streak:   { drag: 0.4, gravity: 0,    grow: 0,   alpha: 0.5 },
  confetti: { drag: 0.9, gravity: 210,  grow: 0,   alpha: 1 },
};

export class Particles {
  constructor() {
    this.pool = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      this.pool.push({
        alive: false, kind: 'smoke',
        x: 0, y: 0, vx: 0, vy: 0,
        size: 4, life: 0, maxLife: 1,
        color: '#ffffff', spin: 0, angle: 0,
      });
    }
    this.cursor = 0;
    this.accumulators = { smoke: 0, flame: 0, dust: 0, streak: 0 };
  }

  clear() {
    for (const p of this.pool) p.alive = false;
  }

  spawn(kind, x, y, vx, vy, size, life, color) {
    // Round-robin reuse: the oldest slot is always the next victim, which
    // is fine because every emitter's particles share a similar lifetime.
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    p.alive = true;
    p.kind = kind;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.size = size;
    p.life = life; p.maxLife = life;
    p.color = color;
    p.angle = Math.random() * Math.PI * 2;
    p.spin = (Math.random() - 0.5) * 9;
    return p;
  }

  // Rate-limited emitter helper: call every frame with a per-second rate
  // and it spawns the right fractional count over time.
  emit(kind, rate, dt, make) {
    this.accumulators[kind] += rate * dt;
    while (this.accumulators[kind] >= 1) {
      this.accumulators[kind] -= 1;
      make();
    }
  }

  driftSmoke(x, y, dt, ready) {
    this.emit('smoke', 70, dt, () => {
      for (const side of [-1, 1]) {
        this.spawn(
          'smoke',
          x + side * 108 + (Math.random() - 0.5) * 22,
          y - 6 + (Math.random() - 0.5) * 8,
          side * (36 + Math.random() * 44),
          -18 - Math.random() * 30,
          13 + Math.random() * 15,
          0.55 + Math.random() * 0.4,
          ready ? '#ffd166' : '#e8f4ff',
        );
      }
    });
  }

  boostFlames(x, y, dt) {
    this.emit('flame', 130, dt, () => {
      for (const side of [-1, 1]) {
        this.spawn(
          'flame',
          x + side * 52 + (Math.random() - 0.5) * 14,
          y - 16,
          (Math.random() - 0.5) * 30,
          190 + Math.random() * 130,
          15 + Math.random() * 13,
          0.3 + Math.random() * 0.22,
          ['#ff9f1c', '#ffd166', '#ff6b35'][Math.floor(Math.random() * 3)],
        );
      }
    });
  }

  offRoadDust(x, y, dt) {
    this.emit('dust', 55, dt, () => {
      for (const side of [-1, 1]) {
        this.spawn(
          'dust',
          x + side * 96 + (Math.random() - 0.5) * 30,
          y - 2,
          side * (20 + Math.random() * 50),
          -34 - Math.random() * 46,
          10 + Math.random() * 16,
          0.6 + Math.random() * 0.5,
          '#d9c39a',
        );
      }
    });
  }

  // Wind streaks rushing past the camera while the slipstream charges —
  // the visual cue that drafting is working before the boost fires.
  slipstreamStreaks(width, height, dt, charge) {
    this.emit('streak', 26 + charge * 70, dt, () => {
      const left = Math.random() < 0.5;
      this.spawn(
        'streak',
        left ? Math.random() * width * 0.2 : width * (0.8 + Math.random() * 0.2),
        Math.random() * height,
        (left ? -1 : 1) * (60 + Math.random() * 90),
        260 + Math.random() * 240,
        2.4 + Math.random() * 2.2,
        0.42 + Math.random() * 0.25,
        '#bdefff',
      );
    });
  }

  pickupBurst(x, y) {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 70 + Math.random() * 150;
      this.spawn(
        'sparkle', x, y,
        Math.cos(a) * speed, Math.sin(a) * speed - 60,
        3.4 + Math.random() * 3.6,
        0.5 + Math.random() * 0.45,
        ['#ffe45e', '#7bf1ff', '#ffffff'][i % 3],
      );
    }
  }

  spinStars(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.spawn(
        'sparkle',
        x + Math.cos(a) * 66, y - 96 + Math.sin(a) * 16,
        Math.cos(a) * 26, -12,
        4.2, 0.8,
        '#ffe45e',
      );
    }
  }

  confettiCannon(width) {
    const colors = ['#ffcf3f', '#ef476f', '#06d6a0', '#4cc9f0', '#9b5de5', '#f4845f'];
    for (let i = 0; i < 170; i++) {
      const fromLeft = i % 2 === 0;
      this.spawn(
        'confetti',
        fromLeft ? -12 : width + 12,
        120 + Math.random() * 260,
        (fromLeft ? 1 : -1) * (190 + Math.random() * 330),
        -260 - Math.random() * 260,
        5 + Math.random() * 6,
        2.4 + Math.random() * 1.6,
        colors[i % colors.length],
      );
    }
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      const spec = KIND[p.kind];
      const dragFactor = Math.max(0, 1 - spec.drag * dt);
      p.vx *= dragFactor;
      p.vy = p.vy * dragFactor + spec.gravity * dt;
      if (p.kind === 'confetti') {
        // Flutter: sideways sway grows as the piece slows and falls.
        p.vx += Math.sin(p.angle * 3 + p.life * 7) * 130 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size = Math.max(0.6, p.size + spec.grow * dt);
      p.angle += p.spin * dt;
    }
  }

  draw(ctx) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      const fade = Math.min(1, (p.life / p.maxLife) * 2.4);
      ctx.globalAlpha = KIND[p.kind].alpha * fade;
      ctx.fillStyle = p.color;
      if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        // Squash by cos(angle) so pieces appear to tumble edge-on.
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, Math.max(1.4, p.size * Math.abs(Math.cos(p.angle * 2)) / 2));
        ctx.restore();
      } else if (p.kind === 'streak') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09);
        ctx.stroke();
      } else if (p.kind === 'sparkle') {
        drawSparkle(ctx, p.x, p.y, p.size, p.angle);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

// Four-point star, the classic item-glitter shape.
function drawSparkle(ctx, x, y, size, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? size * 2 : size * 0.55;
    const a = (i / 8) * Math.PI * 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
