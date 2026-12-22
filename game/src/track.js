// track.js — Comet Cove circuit: segment road with curves, hills, scenery,
// item-box rows, boost pads and a shortcut-free but learnable racing line.
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per rumble-strip colour band
export const ROAD_W = 2100;          // half-width of the tarmac
export const LANES = 3;
export const TOTAL_LAPS = 3;

const lastY = (segs) => (segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y);

function addSegment(segs, curve, y) {
  const n = segs.length;
  segs.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segs), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],
    itemBoxes: [],
    boostPad: false,
    fog: 0,
    clip: 0,
    looped: false,
    color: Math.floor(n / RUMBLE) % 2 ? 'dark' : 'light',
  });
}

function addRoad(segs, enter, hold, leave, curve, dy) {
  const startY = lastY(segs);
  const endY = startY + dy * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segs, curve * (n / enter), startY + (endY - startY) * easeInOut(n / total));
  for (let n = 0; n < hold; n++) addSegment(segs, curve, startY + (endY - startY) * easeInOut((enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segs, curve * (1 - n / leave), startY + (endY - startY) * easeInOut((enter + hold + n) / total));
}
const easeInOut = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const straight = (s, n, dy = 0) => addRoad(s, n, n, n, 0, dy);
const curveRoad = (s, n, c, dy = 0) => addRoad(s, n, n, n, c, dy);

// Scenery kinds drawn by render.js: palm, pine, sign, rock, lamp, arch, hut, buoy.
function sprinkle(segs, from, to, kind, side, every, offset) {
  for (let i = from; i < to && i < segs.length; i += every) {
    segs[i].sprites.push({ kind, offset: side * (2.05 + ((i * 37) % 10) / 12) + (offset || 0) });
  }
}

export function buildTrack() {
  const segs = [];
  straight(segs, 25);                       // start/finish straight (grid lives here)
  curveRoad(segs, 30, 2, 6);                // climb toward the lighthouse bend
  curveRoad(segs, 30, -3, 10);
  straight(segs, 18, -8);                   // downhill plunge
  curveRoad(segs, 26, 4, 0);                 // harbour hairpin right
  curveRoad(segs, 22, -2, 14);               // up over Comet Ridge
  straight(segs, 16, -16);                  // the drop — boost pads at the foot
  curveRoad(segs, 34, -4, 0);                // long left sweeper by the beach
  curveRoad(segs, 24, 3, 8);
  straight(segs, 20, -4);
  curveRoad(segs, 28, 5, 0);                 // tight right past the huts
  curveRoad(segs, 28, -5, 4);                // S-bend back
  straight(segs, 22, -8);                   // final straight home

  // Close the loop vertically so the circuit is seamless.
  const dy = -lastY(segs) / SEG_LEN;
  addRoad(segs, 12, 12, 12, 0, dy);

  const n = segs.length;
  // Item-box rows: four glowing crates across the road, five rows per lap.
  for (const at of [90, 210, 330, 450, 570]) {
    const seg = segs[at % n];
    for (const x of [-0.66, -0.22, 0.22, 0.66]) seg.itemBoxes.push({ x, taken: 0 });
  }
  // Boost pads on the downhill and the final straight.
  for (const at of [196, 197, 198, 640, 641, 642]) if (segs[at % n]) segs[at % n].boostPad = true;

  // Roadside dressing, denser near the start so the grid shot reads rich.
  sprinkle(segs, 0, n, 'palm', -1, 7);
  sprinkle(segs, 3, n, 'palm', 1, 9);
  sprinkle(segs, 40, 200, 'pine', 1, 6);
  sprinkle(segs, 200, 360, 'hut', -1, 17);
  sprinkle(segs, 360, 520, 'rock', 1, 8);
  sprinkle(segs, 520, n, 'lamp', -1, 11);
  sprinkle(segs, 520, n, 'lamp', 1, 11);
  for (const at of [30, 150, 300, 470, 620]) if (segs[at % n]) segs[at % n].sprites.push({ kind: 'sign', offset: 1.9 });
  segs[14].sprites.push({ kind: 'arch', offset: 0 });      // start gantry
  segs[14].color = 'start';
  segs[15].color = 'start';
  return segs;
}

export const trackLength = (segs) => segs.length * SEG_LEN;
export function findSegment(segs, z) {
  return segs[Math.floor(z / SEG_LEN) % segs.length];
}
