// audio.js — tiny WebAudio synth: engine hum, item chime, boost whoosh,
// spin whistle and the finish fanfare. No audio files, starts on first input.
let ctx = null, engineOsc = null, engineGain = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 640;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function engineSound(speedPct, racing) {
  if (!ctx || !engineOsc) return;
  engineOsc.frequency.value = 62 + speedPct * 210;
  engineGain.gain.value = racing ? 0.028 + speedPct * 0.03 : 0;
}

function tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  count: (go) => tone(go ? 880 : 440, go ? 0.5 : 0.22, 'square', 0.14),
  pickup: () => { tone(1046, 0.12, 'sine', 0.18); tone(1568, 0.18, 'sine', 0.18, 0.09); },
  boost: () => tone(300, 0.55, 'sawtooth', 0.1, 0, 1250),
  spin: () => tone(900, 0.6, 'triangle', 0.16, 0, 180),
  bump: () => tone(120, 0.14, 'square', 0.12),
  lap: () => { tone(784, 0.14, 'sine', 0.16); tone(1046, 0.22, 'sine', 0.16, 0.12); },
  fanfare: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.2, i * 0.16)),
};
