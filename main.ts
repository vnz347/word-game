// FUSION — word-game entry runner (Node 22, standard library only).
//
// The game itself lives in game/ next to this file: plain static files a
// desktop browser opens offline, no libraries and no network requests. This
// program is only the hand-in: it copies game/ and screenshots/ into the
// output directory and asks the vendored make.fun library to write the
// dossier.json the judge reads.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and read the dossier it writes before you submit. The grader runs this
// same program again, so the dossier it grades is always the one built from
// the committed game/ and screenshots/ — a local dossier hash is only a
// preview, and it changes whenever a game file changes.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from "./vendor/makefun-game.ts";
import type { DossierCaps } from "./vendor/makefun-game.ts";

const baseDir = fileURLToPath(new URL(".", import.meta.url));
const destDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Hand the game and its screenshots over first, then ask for the dossier.
mkdirSync(destDir, { recursive: true });
cpSync(join(baseDir, "game"), join(destDir, "game"), { recursive: true });
mkdirSync(join(destDir, "screenshots"), { recursive: true });
if (existsSync(join(baseDir, "screenshots"))) {
  cpSync(join(baseDir, "screenshots"), join(destDir, "screenshots"), { recursive: true });
}

// The caps the scorer itself uses: the text cap shapes the dossier bytes,
// the rest refuse an entry the scorer would refuse.
const limits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(destDir, "dossier.json"), buildDossier(destDir, limits));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(reportRefusal(destDir, limits, error));
  process.exitCode = 1;
}

// ---- refusal report (only reached when buildDossier refuses) ----

/**
 * What this program prints on stderr when the dossier is refused: every
 * reason collectRefusals finds, then the library's own words. The library
 * stops at the first refusal it meets, so a local run is where you read the
 * full list before you submit — the grader keeps a run's output from you.
 */
function reportRefusal(dir: string, limits: DossierCaps, error: Error): string {
  let reasons: string[] = [];
  try {
    reasons = collectRefusals(dir, limits);
  } catch {
    // A file vanished mid-walk; the library's own message below still says why.
  }
  if (reasons.length === 0) return `main.ts: no dossier.json written: ${error.message}`;
  const count = reasons.length === 1 ? "1 reason" : `${reasons.length} reasons`;
  return [
    `main.ts: no dossier.json written: the dossier is refused (${count}):`,
    ...reasons.map((reason) => `  ${reason}`),
    `(the library stopped at the first refusal it met: ${error.message})`,
  ].join("\n");
}

/**
 * Every reason the dossier of `dir` would be refused under `limits`, one
 * line each: a cap (`dossier cap:`) naming the path over it and what was
 * measured, or another rule a file breaks (`dossier:`). It reads only
 * directory listings and each screenshot's first 8 bytes.
 */
function collectRefusals(dir: string, limits: DossierCaps): string[] {
  const reasons: string[] = [];
  const fmt = (value: number): string => value.toLocaleString("en-US");
  const isDir = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };

  // game/: the tree, walked the way the library walks it.
  const gameDir = join(dir, "game");
  const maxEntries = limits.game_max_files ?? Infinity;
  const maxTreeBytes = limits.game_max_bytes ?? Infinity;
  const maxPathBytes = limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDir(gameDir)) {
    reasons.push("dossier: game/ is missing or not a directory (it holds the static game files, index.html at its root)");
  } else {
    const relPaths = readdirSync(gameDir, { recursive: true }) as string[];
    const files: Array<{ rel: string; bytes: number }> = [];
    const dirs: string[] = [];
    const tooLong: string[] = [];
    const topCounts = new Map<string, number>();
    for (const rel of relPaths) {
      const pathBytes = Buffer.byteLength(rel);
      if (pathBytes > maxPathBytes) {
        tooLong.push(`dossier cap: game/${rel} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPathBytes)})`);
      }
      const top = rel.split("/")[0]!;
      topCounts.set(top, (topCounts.get(top) ?? 0) + 1);
      const st = lstatSync(join(gameDir, rel));
      if (st.isDirectory()) dirs.push(rel);
      else if (st.isFile()) files.push({ rel, bytes: st.size });
      else reasons.push(`dossier: game/${rel} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
    reasons.push(...tooLong.slice(0, 5));
    if (tooLong.length > 5) {
      reasons.push(`dossier cap: ... and ${fmt(tooLong.length - 5)} more paths under game/ over ${fmt(maxPathBytes)} bytes`);
    }
    if (relPaths.length > maxEntries) {
      const biggest = [...topCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `game/${top}/ (${fmt(count)})`);
      reasons.push(`dossier cap: game/ has ${fmt(relPaths.length)} files and directories (max ${fmt(maxEntries)})${biggest.length > 0 ? `; the most in ${biggest.join(", ")}` : ""}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((f) => `game/${f.rel} (${fmt(f.bytes)} bytes)`);
      reasons.push(`dossier cap: game/'s files come to ${fmt(total)} bytes (max ${fmt(maxTreeBytes)}); the largest: ${largest.join(", ")}`);
    }
    const index = files.find((f) => f.rel === "index.html");
    if (dirs.includes("index.html")) reasons.push("dossier: game/index.html is a directory, not the page");
    else if (index === undefined) reasons.push("dossier: game/index.html is missing (the page a browser opens, at game/'s root)");
    else if (index.bytes > INDEX_HTML_MAX_BYTES) reasons.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: plain files whose names do not start with ".", in name order.
  const shotsDir = join(dir, "screenshots");
  const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    reasons.push("dossier: screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, the first by name the cover)");
  } else {
    const names = readdirSync(shotsDir)
      .filter((name) => lstatSync(join(shotsDir, name)).isFile() && !name.startsWith("."))
      .sort();
    if (names.length === 0) reasons.push("dossier: screenshots/ holds no image (the first by name is the cover)");
    if (names.length > maxShots) {
      reasons.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(", ")}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        reasons.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        reasons.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, "r");
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        reasons.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return reasons;
}
