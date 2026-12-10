// When the Mountain Calls — the hand-in program (Node 22, standard library
// only). It gathers this repository's game/ and screenshots/ into the
// output directory and writes /output/dossier.json with buildDossier from
// the vendored make.fun game library, which it leaves exactly as the kit
// shipped it. The grader runs this program twice and both runs must write
// the same bytes; nothing here is random, dated or machine-specific.
//
// Play the game locally first: `node serve.ts`, then open
// http://localhost:8080 in desktop Chrome. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, from the kit's reference/gate.json. Only text_max_bytes
// shapes the dossier bytes; the others refuse an entry the gate would
// refuse: more than 4 screenshots, one over 256 KiB, more than 993 entries
// in game/ or 48 MiB of game files, a path under game/ over 1000 bytes.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

main();

function main() {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  let dossier;
  try {
    dossier = buildDossier(outDir, CAPS);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(allRefusals(outDir, err));
    process.exitCode = 1;
    return;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const shots = readdirSync(join(outDir, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  console.log(`hand-in written: game/ + ${shots.length} screenshot(s) + dossier.json (${dossier.length} bytes)`);
}

// ---- refusal report ----
//
// buildDossier stops at the first thing it refuses. This walks the same
// trees and lists every refusal, so a local run shows them all at once.
// It reads only directory listings and each screenshot's first 8 bytes.

function count(n: number): string {
  return n.toLocaleString('en-US');
}

function readable(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function entriesOf(path: string, shown: string, problems: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function checkGameTree(dir: string, problems: string[]) {
  const tree = join(dir, 'game');
  if (!readable(tree)) {
    problems.push('dossier: game/ is missing or not a directory (it holds the static game files, index.html at its root)');
    return;
  }
  let entries = 0;
  let bytes = 0;
  let hasIndex = false;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const shown = rel === '' ? 'game/' : `game/${rel}/`;
    for (const entry of entriesOf(rel === '' ? tree : join(tree, rel), shown, problems)) {
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(relPath);
      if (pathBytes > GAME_PATH_MAX_BYTES) {
        problems.push(`dossier cap: game/${relPath} is a path of ${count(pathBytes)} bytes (max ${count(GAME_PATH_MAX_BYTES)})`);
      }
      entries += 1;
      const stat = lstatSync(join(tree, relPath));
      if (stat.isDirectory()) stack.push(relPath);
      else if (stat.isFile()) {
        bytes += stat.size;
        if (relPath === 'index.html') {
          hasIndex = true;
          if (stat.size > INDEX_HTML_MAX_BYTES) {
            problems.push(`dossier cap: game/index.html is ${count(stat.size)} bytes (max ${count(INDEX_HTML_MAX_BYTES)})`);
          }
        }
      } else {
        problems.push(`dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  }
  if (entries > CAPS.game_max_files!) {
    problems.push(`dossier cap: game/ has ${count(entries)} files and directories (max ${count(CAPS.game_max_files!)})`);
  }
  if (bytes > CAPS.game_max_bytes!) {
    problems.push(`dossier cap: game/'s files come to ${count(bytes)} bytes (max ${count(CAPS.game_max_bytes!)})`);
  }
  if (!hasIndex) problems.push("dossier: game/index.html is missing (the page a browser opens, at game/'s root)");
}

function checkShots(dir: string, problems: string[]) {
  const shotsDir = join(dir, 'screenshots');
  if (!readable(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }
  const shots = entriesOf(shotsDir, 'screenshots/', problems)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  const maxShots = Math.min(CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxBytes = Math.min(CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    problems.push(`dossier cap: screenshots/ has ${count(shots.length)} files (max ${count(maxShots)}): ${shots.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const path = join(shotsDir, name);
    const size = lstatSync(path).size;
    if (size > maxBytes) {
      problems.push(`dossier cap: screenshots/${name} is ${count(size)} bytes (max ${count(maxBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
}

function allRefusals(dir: string, err: Error): string {
  const problems: string[] = [];
  try {
    checkGameTree(dir, problems);
    checkShots(dir, problems);
  } catch {
    // A file that went away mid-walk: buildDossier's own words still follow.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
