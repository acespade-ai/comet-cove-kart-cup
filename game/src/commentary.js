// commentary.js — the Comet Cove race caller.
//
// A tiny event-driven commentator: the game reports race events (overtakes,
// item hits, lap changes, finishes) and the caller picks a line, shows it
// in a ticker under the toast area, and fades it out. Lines are written for
// this circuit and this field of racers — harbour hairpin, Comet Ridge,
// the beach sweeper — so the call feels like it is watching the same race
// you are driving.
//
// Rules the caller follows, learned from every sports game that got this
// wrong:
//   * Never repeat the same line twice in a row.
//   * Big moments (final lap, finish) pre-empt small ones; small ones are
//     dropped rather than queued if the ticker is busy.
//   * A short cooldown after each line, so a busy corner does not turn
//     into a wall of text.
//   * The player's moments get the excited lines; rival-on-rival action
//     gets a cooler read.

const LINES = {
  overtakePlayer: [
    'You slip past {name} — the crowd on the harbour wall loves it!',
    'Clean move! {name} has no answer for that line.',
    'Past {name} and pulling away through the spray!',
    'You mug {name} on the brakes — textbook Comet Cove.',
  ],
  overtaken: [
    '{name} sneaks by — get them back at the hairpin!',
    '{name} takes the place. The slipstream is your friend.',
    'Ouch — {name} dives inside and makes it stick.',
  ],
  tookLead: [
    'YOU LEAD THE COMET COVE CUP!',
    'Into P1! Clear air and two mirrors full of rivals.',
    'The lead is yours — now defend the ridge!',
  ],
  lostLead: [
    'The lead changes hands — {name} goes through!',
    '{name} steals P1. This cup is not done yet.',
  ],
  itemHit: [
    'Glitter everywhere — {name} is seeing stars!',
    'Direct hit! {name} spins in a cloud of sparkle.',
    'That peel was perfectly placed. {name} pays for it.',
  ],
  playerSpun: [
    'You spin! Shake it off, the pack is coming.',
    'Round you go — the harbour gulls scatter!',
  ],
  boost: [
    'Comet Boost lit — you are a streak of gold!',
    'Boost pad! The downhill does the rest.',
  ],
  driftBoost: [
    'Drift boost off the hairpin — beautifully held!',
    'Sideways, then gone. That is how you leave a corner.',
  ],
  rocketStart: [
    'ROCKET START! You launch off the grid!',
    'Perfect revs — the whole grid eats your spray!',
  ],
  flooded: [
    'Engine flooded on the grid — a painful lesson.',
    'Too eager! The kart coughs while the field escapes.',
  ],
  slipstream: [
    'Slipstream slingshot — drafting pays off!',
    'You tuck in, charge up, and blow past!',
  ],
  finalLap: [
    'FINAL LAP — everything on the line now!',
    'One lap to settle the Comet Cove Cup!',
  ],
  lap: [
    'Lap {lap} — the order is taking shape.',
    'Over the line into lap {lap}.',
  ],
  rivalFinish: [
    '{name} crosses the line — the board updates.',
    '{name} is home. Places still to fight for!',
  ],
  playerWin: [
    'YOU WIN THE COMET COVE CUP! 🏆',
    'First across the line — champion of the cove!',
  ],
  playerFinish: [
    'You bring it home in P{place} — the cup eludes you this time.',
    'P{place} at the flag. One more race?',
  ],
  closeRace: [
    'Nothing between the front karts — anyone\'s cup!',
    'Bumpers touching all the way down the beach sweeper!',
  ],
};

// Priority: higher pre-empts lower when the ticker is busy.
const PRIORITY = {
  playerWin: 100, playerFinish: 90, finalLap: 80, tookLead: 70,
  lostLead: 65, rocketStart: 60, flooded: 60, playerSpun: 55,
  overtakePlayer: 50, overtaken: 48, itemHit: 45, slipstream: 40,
  driftBoost: 30, boost: 25, rivalFinish: 35, lap: 20, closeRace: 10,
};

export class Commentator {
  constructor() {
    this.line = '';
    this.until = 0;
    this.priority = 0;
    this.cooldownUntil = 0;
    this.lastLine = '';
    this.lastPlace = null;
    this.closeRaceAt = 0;
  }

  reset() {
    this.line = '';
    this.until = 0;
    this.priority = 0;
    this.cooldownUntil = 0;
    this.lastPlace = null;
  }

  // Report an event. `vars` fills {name} / {lap} / {place} placeholders.
  say(event, time, vars = {}) {
    const bank = LINES[event];
    if (!bank) return false;
    const priority = PRIORITY[event] || 0;
    const busy = time < this.until;
    if (busy && priority <= this.priority) return false;
    if (!busy && time < this.cooldownUntil && priority < 60) return false;

    let line = bank[Math.floor(Math.random() * bank.length)];
    if (line === this.lastLine && bank.length > 1) {
      line = bank[(bank.indexOf(line) + 1) % bank.length];
    }
    for (const [key, value] of Object.entries(vars)) {
      line = line.replaceAll(`{${key}}`, String(value));
    }
    this.line = line;
    this.lastLine = line;
    this.priority = priority;
    this.until = time + 3.4;
    this.cooldownUntil = this.until + 1.6;
    return true;
  }

  // Watch the player's place each frame and call the changes. `aheadName`
  // and `behindName` name the karts swapped with, when known.
  watchPlace(place, time, aheadName, behindName) {
    if (this.lastPlace === null) {
      this.lastPlace = place;
      return;
    }
    if (place < this.lastPlace) {
      if (place === 1) this.say('tookLead', time);
      else this.say('overtakePlayer', time, { name: aheadName || 'a rival' });
    } else if (place > this.lastPlace) {
      if (this.lastPlace === 1) this.say('lostLead', time, { name: behindName || 'a rival' });
      else this.say('overtaken', time, { name: behindName || 'a rival' });
    }
    this.lastPlace = place;
  }

  // Occasional colour when the front of the field is nose-to-tail.
  watchCloseRace(gapToAhead, time) {
    if (gapToAhead !== null && gapToAhead < 900 && time - this.closeRaceAt > 24) {
      this.closeRaceAt = time;
      this.say('closeRace', time);
    }
  }

  current(time) {
    return time < this.until ? this.line : '';
  }

  // 0..1 fade for the ticker: quick in, gentle out.
  alpha(time) {
    if (time >= this.until) return 0;
    const remaining = this.until - time;
    return Math.min(1, remaining / 0.7);
  }
}
