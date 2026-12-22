// ghost.js — best-lap ghost for Comet Cove Kart Cup.
//
// While you race, the recorder samples your position (distance along the
// circuit + lateral offset) ten times a second. When a lap finishes faster
// than any before it, that lap's samples become the ghost: on later laps a
// translucent marker on the minimap — and a live delta readout in the HUD —
// shows exactly where your best lap gained or lost time.
//
// The ghost is deliberately a minimap/delta aid rather than a translucent
// kart in the 3D view: the pseudo-3D renderer draws karts by segment, and a
// ghost sharing your segment would z-fight your own sprite. The delta is
// the part racers actually use, so that is what we surface.
//
// Samples are keyed by lap-relative distance, not time, so the comparison
// stays honest even when the current lap runs at a different pace: at any
// point we look up when the best lap reached this exact spot, and compare
// with how long the current lap has taken to get here.

const SAMPLE_INTERVAL = 0.1; // seconds between recorded samples

export class LapGhost {
  constructor(trackLen) {
    this.trackLen = trackLen;
    this.best = null;        // { time, samples: [{dist, x, at}] }
    this.current = [];       // samples for the lap in progress
    this.sinceSample = 0;
    this.delta = null;       // seconds vs best lap at this spot (null = no ghost)
    this.ghostDist = null;   // where the ghost kart is right now, lap-relative
  }

  reset() {
    this.best = null;
    this.current = [];
    this.sinceSample = 0;
    this.delta = null;
    this.ghostDist = null;
  }

  // Call once per frame during the race with the player's lap-relative
  // distance (0..trackLen), lateral offset, and elapsed lap time.
  update(dt, lapDist, x, lapTime) {
    this.sinceSample += dt;
    if (this.sinceSample >= SAMPLE_INTERVAL) {
      this.sinceSample = 0;
      this.current.push({ dist: lapDist, x, at: lapTime });
    }
    this.delta = this.best ? this.deltaAt(lapDist, lapTime) : null;
    this.ghostDist = this.best ? this.distAtTime(lapTime) : null;
  }

  // A lap just ended. Keep it if it is the fastest so far; either way the
  // next lap starts with a fresh recording.
  finishLap(lapTime) {
    const improved = lapTime > 0 && (!this.best || lapTime < this.best.time);
    if (improved && this.current.length > 20) {
      this.best = { time: lapTime, samples: this.current };
    }
    this.current = [];
    this.sinceSample = 0;
    return improved;
  }

  // Seconds ahead (+) or behind (-) the best lap at this distance.
  // Binary search over the recorded samples, then linear interpolation
  // between the two bracketing points so the readout moves smoothly
  // instead of stepping ten times a second.
  deltaAt(dist, lapTime) {
    const samples = this.best.samples;
    if (!samples.length || dist < samples[0].dist) return null;
    let lo = 0;
    let hi = samples.length - 1;
    if (dist >= samples[hi].dist) return samples[hi].at - lapTime;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].dist <= dist) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const span = b.dist - a.dist;
    const frac = span > 0 ? (dist - a.dist) / span : 0;
    const ghostTimeHere = a.at + (b.at - a.at) * frac;
    return ghostTimeHere - lapTime;
  }

  // Where the ghost is after `lapTime` seconds of its lap — the inverse
  // lookup, used to place the minimap marker.
  distAtTime(lapTime) {
    const samples = this.best.samples;
    if (!samples.length) return null;
    if (lapTime <= samples[0].at) return samples[0].dist;
    let lo = 0;
    let hi = samples.length - 1;
    if (lapTime >= samples[hi].at) return samples[hi].dist;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].at <= lapTime) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const span = b.at - a.at;
    const frac = span > 0 ? (lapTime - a.at) / span : 0;
    return a.dist + (b.dist - a.dist) * frac;
  }

  // Lateral offset of the ghost at a given lap time, for anyone who wants
  // to draw it in the world later. Interpolated the same way as distAtTime.
  xAtTime(lapTime) {
    const samples = this.best ? this.best.samples : [];
    if (!samples.length) return 0;
    if (lapTime <= samples[0].at) return samples[0].x;
    let lo = 0;
    let hi = samples.length - 1;
    if (lapTime >= samples[hi].at) return samples[hi].x;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].at <= lapTime) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const span = b.at - a.at;
    const frac = span > 0 ? (lapTime - a.at) / span : 0;
    return a.x + (b.x - a.x) * frac;
  }
}

// Format a delta for the HUD: "+1.24" when ahead of the ghost (you reached
// this spot sooner), "-0.87" when behind. Sign convention matches deltaAt.
export function formatDelta(delta) {
  if (delta === null || delta === undefined) return '';
  const sign = delta >= 0 ? '+' : '-';
  return `${sign}${Math.abs(delta).toFixed(2)}`;
}
