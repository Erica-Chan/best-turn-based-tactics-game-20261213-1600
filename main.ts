// Tidebanner Tactics — hand-in program (Node 22, standard library only).
// The game itself is the static site under game/ (open game/index.html, or
// `node serve.ts` for http://localhost:8080). This program copies game/ and
// screenshots/ beside itself into the output directory (/output in the
// grader, $MAKEFUN_OUTPUT_DIR elsewhere) and writes dossier.json there with
// the kit's buildDossier, under the same caps the gate enforces: at most 4
// screenshots of 256 KiB, a dossier text of 160 KiB, and a game/ tree of at
// most 993 entries / 48 MiB with paths of at most 1000 bytes.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Tidebanner Tactics dossier written to', join(out, 'dossier.json'));
} catch (err) {
  console.error('main.ts: no dossier.json written:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
