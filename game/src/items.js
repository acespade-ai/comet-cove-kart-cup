// items.js — Comet Cove pickups: item crates on the road grant one of four
// original items. Comeback weighting: racers at the back draw stronger items.
export const ITEMS = {
  comet:  { label: 'Comet Boost',  icon: '☄', color: '#ffd166', blurb: 'A burst of starlight speed' },
  bubble: { label: 'Bubble Guard', icon: '◎', color: '#7bf1ff', blurb: 'One hit bounces off' },
  glitter:{ label: 'Glitter Bomb', icon: '✦', color: '#f15bb5', blurb: 'Spins the kart ahead of you' },
  peel:   { label: 'Slick Peel',   icon: '◐', color: '#ffe45e', blurb: 'Dropped behind; spin hazard' },
};

// Weighted draw by race place (1 = leading): leaders get defence,
// the back of the pack gets the comeback tools.
export function drawItem(place, rand) {
  const r = rand();
  if (place <= 2) return r < 0.55 ? 'bubble' : r < 0.85 ? 'peel' : 'comet';
  if (place <= 5) return r < 0.4 ? 'comet' : r < 0.65 ? 'glitter' : r < 0.85 ? 'bubble' : 'peel';
  return r < 0.5 ? 'comet' : r < 0.85 ? 'glitter' : 'bubble';
}

// A dropped peel or a thrown glitter bomb, living on the track.
export function makeHazard(kind, x, z) {
  return { kind, x, z, age: 0 };
}

// Use the held item. Returns a short event string for the HUD toast.
export function useItem(kart, karts, hazards) {
  if (!kart.item || kart.spin > 0) return null;
  const item = kart.item;
  kart.item = null;
  if (item === 'comet') { kart.boost = Math.max(kart.boost, 1.8); return `${kart.racer.name}: Comet Boost!`; }
  if (item === 'bubble') { kart.shield = 9; return `${kart.racer.name}: Bubble Guard up`; }
  if (item === 'peel') {
    hazards.push(makeHazard('peel', kart.x, kart.z - 260));
    return `${kart.racer.name} drops a Slick Peel`;
  }
  if (item === 'glitter') {
    const ahead = karts.filter((k) => k !== kart && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    if (ahead && ahead.progress - kart.progress < 26000) {
      if (ahead.shield > 0) { ahead.shield = 0; return `${ahead.racer.name}'s bubble pops!`; }
      ahead.spin = 1.5;
      return `Glitter Bomb spins ${ahead.racer.name}!`;
    }
    kart.boost = Math.max(kart.boost, 0.8);
    return 'Glitter Bomb fizzles into a boost';
  }
  return null;
}

// Hazard contact: spin once (bubble saves you), then the hazard is spent.
export function checkHazards(karts, hazards, dt) {
  const events = [];
  for (const h of hazards) h.age += dt;
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    if (h.age > 25) { hazards.splice(i, 1); continue; }
    if (h.age < 0.6) continue;                       // grace for the dropper
    for (const k of karts) {
      if (Math.abs(k.z - h.z) < 150 && Math.abs(k.x - h.x) < 0.3 && k.spin <= 0) {
        if (k.shield > 0) { k.shield = 0; events.push(`${k.racer.name}'s bubble pops!`); }
        else { k.spin = 1.4; events.push(`${k.racer.name} spins on a Slick Peel!`); }
        hazards.splice(i, 1);
        break;
      }
    }
  }
  return events;
}
