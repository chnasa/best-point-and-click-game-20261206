// TIDEKEEPER — Relight the Lighthouse: the hand-in program for the
// best-point-and-click-game bounty (Node 22, standard library only).
//
// The game itself is the static files in game/ beside this file
// (game/index.html and its modules, no library, nothing fetched over the
// network). This program hands it in: it copies game/ and screenshots/ into
// the output directory and writes output/dossier.json, the summary the judge
// reads, using the vendored make.fun library.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// then serve the game with `node serve.ts` and open http://localhost:8080.
// The grader runs this same program with MAKEFUN_OUTPUT_DIR set to /output.
// The dossier is deterministic: the same game/ and screenshots/ always
// produce the same dossier.json bytes.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

/** The directory this file lives in: game/ and screenshots/ sit beside it. */
const ENTRY_DIR = fileURLToPath(new URL('.', import.meta.url));
/** Where the entry goes: /output for the grader, or MAKEFUN_OUTPUT_DIR locally. */
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/**
 * The scorer's own caps (from the bounty's gate.json). Only text_max_bytes
 * shapes the dossier's bytes; the rest make this program refuse an entry the
 * scorer would refuse — more than 4 screenshots or one over 256 KiB, more
 * than 993 files in game/ or 48 MiB of game files in all, or a path under
 * game/ over 1000 bytes. (993, not 1000: game/ counts beside /output's own
 * 1000-entry cap, together with screenshots/ and dossier.json.)
 */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** A count or byte size the way the refusal report spells it: 1,234. */
const fmt = (n: number): string => n.toLocaleString('en-US');

/** Whether `path` exists and is a directory (false when it cannot be read). */
function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Stage the entry in the output directory: a fresh copy of game/ and of
 * screenshots/ (when this entry has any). The copies are what buildDossier
 * reads, so the dossier always describes exactly what is handed in.
 */
function stageOutput(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  cpSync(join(ENTRY_DIR, 'game'), join(OUTPUT_DIR, 'game'), { recursive: true });
  mkdirSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  const shots = join(ENTRY_DIR, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(OUTPUT_DIR, 'screenshots'), { recursive: true });
}

/** The first 8 bytes of a PNG file. */
const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Whether the first bytes of `bytes` open a PNG or a JPEG. */
function isPngOrJpeg(bytes: Uint8Array): boolean {
  if (bytes.length >= PNG_HEAD.length && PNG_HEAD.every((b, i) => bytes[i] === b)) return true;
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/**
 * The problems with the staged screenshots/, each a plain sentence, or none.
 * This is a fail-fast check before buildDossier: it repeats the screenshot
 * rules buildDossier itself enforces (a directory that exists and holds
 * 1–4 PNG or JPEG files, each at most 256 KiB) so a bad screenshots/ fails
 * here with a message that names the file, instead of deep inside the
 * dossier build.
 */
function screenshotProblems(outDir: string): string[] {
  const problems: string[] = [];
  const shotsDir = join(outDir, 'screenshots');
  const maxShots = Math.min(CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('screenshots/ is missing or not a directory — it should hold 3 or 4 PNG or JPEG renders of the game');
    return problems;
  }
  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    problems.push('screenshots/ cannot be read');
    return problems;
  }
  if (names.length === 0) problems.push('screenshots/ holds no image — the first file by name is the cover');
  if (names.length > maxShots) problems.push(`screenshots/ holds ${fmt(names.length)} files, over the ${fmt(maxShots)} allowed: ${names.join(', ')}`);
  for (const name of names) {
    const path = join(shotsDir, name);
    const size = lstatSync(path).size;
    if (size > maxShotBytes) problems.push(`screenshots/${name} is ${fmt(size)} bytes, over the ${fmt(maxShotBytes)} allowed`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!isPngOrJpeg(head)) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return problems;
}

/** What the walk of game/ found: its files and directories, and its notes. */
interface GameScan {
  files: { path: string; bytes: number }[];
  directories: string[];
  /** Files plus directories plus links: the platform's own entry count. */
  entries: number;
  /** Entries below the root, counted per top-level directory. */
  topCounts: Map<string, number>;
  /** Unreadable directories and links/special files, in walk order. */
  notes: string[];
  /** The over-long paths, each already spelled as a report line. */
  longPaths: string[];
}

/**
 * Walk game/ the way buildDossier walks it: every file, directory and link
 * is one entry, files carry their sizes, and a path over the cap is noted.
 * The walk is a stack, deepest directory first, in directory-listing order.
 */
function scanGameTree(gameDir: string, maxPathBytes: number): GameScan {
  const scan: GameScan = { files: [], directories: [], entries: 0, topCounts: new Map(), notes: [], longPaths: [] };
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const dirPath = rel === '' ? gameDir : join(gameDir, rel);
    const label = rel === '' ? 'game/' : `game/${rel}/`;
    let listed;
    try {
      listed = readdirSync(dirPath, { withFileTypes: true });
    } catch {
      scan.notes.push(`dossier: ${label} cannot be read`);
      continue;
    }
    for (const entry of listed) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPathBytes) scan.longPaths.push(`dossier cap: game/${path} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPathBytes)})`);
      scan.entries++;
      const top = path.split('/')[0]!;
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) {
        scan.directories.push(path);
        stack.push(path);
      } else if (st.isFile()) {
        scan.files.push({ path, bytes: st.size });
      } else {
        scan.notes.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
      if (rel !== '') scan.topCounts.set(top, (scan.topCounts.get(top) ?? 0) + 1);
    }
  }
  return scan;
}

/** Every refusal buildDossier would make of the staged game/, one line each. */
function gameRefusals(outDir: string): string[] {
  const found: string[] = [];
  const gameDir = join(outDir, 'game');
  const maxEntries = CAPS.game_max_files ?? Infinity;
  const maxTreeBytes = CAPS.game_max_bytes ?? Infinity;
  const maxPathBytes = CAPS.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return found;
  }
  const scan = scanGameTree(gameDir, maxPathBytes);
  found.push(...scan.notes);
  found.push(...scan.longPaths.slice(0, 5));
  if (scan.longPaths.length > 5) found.push(`dossier cap: ... and ${fmt(scan.longPaths.length - 5)} more paths under game/ over ${fmt(maxPathBytes)} bytes`);
  if (scan.entries > maxEntries) {
    const most = [...scan.topCounts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `game/${top}/ (${fmt(count)})`);
    found.push(`dossier cap: game/ has ${fmt(scan.entries)} files and directories (max ${fmt(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
  }
  const total = scan.files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > maxTreeBytes) {
    const largest = [...scan.files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `game/${f.path} (${fmt(f.bytes)} bytes)`);
    found.push(`dossier cap: game/'s files come to ${fmt(total)} bytes (max ${fmt(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
  }
  const index = scan.files.find((f) => f.path === 'index.html');
  if (scan.directories.includes('index.html')) found.push('dossier: game/index.html is a directory, not the page');
  else if (index === undefined) found.push(`dossier: game/index.html is missing (the page a browser opens, at game/'s root)`);
  else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  return found;
}

/** Every refusal buildDossier would make of the staged screenshots/, one line each. */
function stagedScreenshotRefusals(outDir: string): string[] {
  const found: string[] = [];
  const shotsDir = join(outDir, 'screenshots');
  const maxShots = Math.min(CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return found;
  }
  let listed;
  try {
    listed = readdirSync(shotsDir, { withFileTypes: true });
  } catch {
    found.push('dossier: screenshots/ cannot be read');
    return found;
  }
  const shots = listed
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!isPngOrJpeg(head)) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
  }
  return found;
}

/**
 * What main.ts prints on stderr when buildDossier refuses: every refusal the
 * staged game/ and screenshots/ hold, then buildDossier's own words.
 * buildDossier itself stops at the first refusal it meets; this report lists
 * them all, so a local run shows everything to fix at once.
 */
function refusalReport(outDir: string, err: Error): string {
  let found: string[] = [];
  try {
    found = [...gameRefusals(outDir), ...stagedScreenshotRefusals(outDir)];
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

/**
 * Build the dossier from the staged output and write it. On a refusal,
 * print the full report and exit 1 — the grader keeps a run's output, so a
 * local run is where this is read before submitting. Anything else is a bug
 * in this program, so it throws.
 */
function writeDossier(): void {
  try {
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), buildDossier(OUTPUT_DIR, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(OUTPUT_DIR, err));
    process.exitCode = 1;
  }
}

/** Hand the entry in: stage it, check the screenshots, write the dossier. */
function main(): void {
  stageOutput();
  const problems = screenshotProblems(OUTPUT_DIR);
  if (problems.length > 0) {
    console.error(
      ['main.ts: screenshots/ are not ready, so no dossier.json was written:', ...problems.map((p) => `  ${p}`)].join('\n'),
    );
    process.exitCode = 1;
    return;
  }
  writeDossier();
}

main();
