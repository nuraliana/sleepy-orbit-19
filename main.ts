// Orbit Sling — the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from beside
// itself to MAKEFUN_OUTPUT_DIR (or /output) and writes dossier.json there
// with the vendored make.fun library, which is the summary the judge reads.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps from the competition's gate: dossier text at most 160 KiB, at most 4
// screenshots of at most 256 KiB each, game/ at most 993 files and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Copy the entry in. cpSync follows the starter's behaviour: game/ whole,
// screenshots/ whole, nothing else.
mkdirSync(out, { recursive: true });
if (!existsSync(join(here, 'game'))) fail('game/ is missing beside main.ts');
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// A quick pre-flight of our own, so a bad screenshot or a missing index.html
// is reported with its own line instead of only through buildDossier.
preflight(out);

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    for (const line of listRefusals(out)) console.error(`  ${line}`);
    process.exit(1);
  }
  throw err;
}

console.log(`main.ts: wrote ${join(out, 'dossier.json')}`);

/** Our own checks before buildDossier runs: index.html present, screenshots well formed. */
function preflight(dir: string): void {
  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) fail('screenshots/ is missing');
  const shots = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) fail(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!lstatSync(path).isFile()) fail(`screenshots/${name} is not a file`);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) fail(`screenshots/${name}: bad name`);
    const head = readFileSync(path).subarray(0, 8);
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) fail(`screenshots/${name} is neither a PNG nor a JPEG`);
    if (lstatSync(path).size > 262144) fail(`screenshots/${name} is over 256 KiB`);
  }
}

/**
 * Every refusal buildDossier would make, one line each, gathered by walking
 * game/ and screenshots/ ourselves: buildDossier stops at the first, so this
 * is what makes a failed local run readable.
 */
function listRefusals(dir: string): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(childRel) > 1000) found.push(`dossier cap: game/${childRel} is a path over 1,000 bytes`);
      if (entry.isDirectory()) walk(join(path, entry.name), childRel);
      else if (entry.isFile()) bytes += lstatSync(join(path, entry.name)).size;
      else found.push(`dossier: game/${childRel} is a symbolic link or special file`);
    }
  };
  walk(join(dir, 'game'), '');
  if (entries > 993) found.push(`dossier cap: game/ has ${n(entries)} files and directories (max 993)`);
  if (bytes > 50331648) found.push(`dossier cap: game/'s files come to ${n(bytes)} bytes (max 48 MiB)`);
  const index = join(dir, 'game', 'index.html');
  if (!existsSync(index)) found.push('dossier: game/index.html is missing');
  else if (lstatSync(index).size > 1048576) found.push(`dossier cap: game/index.html is ${n(lstatSync(index).size)} bytes (max 1 MiB)`);
  return found;
}
