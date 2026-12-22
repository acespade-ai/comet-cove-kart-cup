// Comet Cove Kart Cup — entry point (Node 22, standard library only).
// The game itself is the static site in game/: a pseudo-3D kart racer with
// eight karts on a starting grid, item crates, drift boosts, a lap counter
// and a finish line to cross first, all hand-drawn on canvas with no
// libraries and no network requests. This program hands the entry in: it
// copies game/ and screenshots/ beside this file into /output and writes
// /output/dossier.json, the summary the judge reads, using the vendored
// make.fun library unchanged.
//
// Play it by opening game/index.html in desktop Chrome, or serve game/ with
// any static server. Outside the grader's container, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: refuse locally what the scorer would refuse, so a
// local run is where a problem shows up before submission.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Comet Cove Kart Cup: game, screenshots and dossier written to ' + out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('dossier refused: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
