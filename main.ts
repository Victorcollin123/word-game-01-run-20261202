// WORDLOOM's hand-in (Node 22, standard library only): the game is this
// directory's game/ folder — plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library, no network
// request) — and this program hands it in. It copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the game in, then the screenshots, then write the dossier over them.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse
// an entry the scorer would refuse (more than 4 screenshots or one over
// 256 KiB; more than 993 files in game/ or 48 MiB of game files in all, or a
// path under game/ over 1000 bytes: game/ counts beside /output's own
// 1000-entry cap, its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with
  // the cap it is over, and exit 1. The grader keeps a run's output from you,
  // so a local run (above) is where you read this before you submit.
  for (const line of listRefusals(out, caps)) console.error(`  ${line}`);
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the copied tree, one line each:
 * game/'s shape (plain files only, within its caps, index.html present and
 * small enough) and screenshots/'s (3 to 4 PNG or JPEG files, each within
 * 256 KiB, named with letters, digits and . _ -). It reads only directory
 * listings, file sizes and each screenshot's first 8 bytes.
 */
function listRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const fmt = (value: number): string => value.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotDir = join(dir, 'screenshots');

  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const walk = (path: string): void => {
    let items;
    try {
      items = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${path} cannot be read`);
      return;
    }
    for (const item of items) {
      entries += 1;
      const child = join(path, item.name);
      if (item.isDirectory()) walk(child);
      else if (item.isFile()) {
        const size = statSync(child).size;
        bytes += size;
        if (child === join(gameDir, 'index.html')) indexBytes = size;
        if (Buffer.byteLength(child.slice(gameDir.length + 1)) > (caps.game_path_max_bytes ?? 1000)) {
          found.push(`dossier cap: game/${child.slice(gameDir.length + 1)} is over ${fmt(caps.game_path_max_bytes ?? 1000)} bytes of path`);
        }
      } else {
        found.push(`dossier: game/${child.slice(gameDir.length + 1)} is a symbolic link or special file`);
      }
    }
  };
  if (!existsSync(gameDir)) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    walk(gameDir);
    if (entries > (caps.game_max_files ?? 993)) found.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files ?? 993)})`);
    if (bytes > (caps.game_max_bytes ?? 50331648)) found.push(`dossier cap: game/'s files come to ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes ?? 50331648)})`);
    if (indexBytes === -1) found.push('dossier: game/index.html is missing');
    else if (indexBytes > 1048576) found.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max 1,048,576)`);
  }

  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)})`);
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const path = join(shotDir, name);
      if (statSync(path).size > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${fmt(statSync(path).size)} bytes (max ${fmt(maxShotBytes)})`);
      const head = readFileSync(path).subarray(0, 8);
      if (!head.equals(pngHead) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return found;
}
