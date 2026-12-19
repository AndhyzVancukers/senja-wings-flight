// Senja Wings hand-in: copy game/ and screenshots/ into the output
// directory and write dossier.json with the kit's buildDossier, under
// this bounty's caps. The grader runs this twice and both runs must
// write the same bytes, so nothing here reads the clock or network.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
// The grader hands us a writable /output; locally the same run works
// with MAKEFUN_OUTPUT_DIR=out node main.ts.
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// game/ is the playable static site; screenshots/ is the judge's window.
mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, "game"), join(outDir, "game"), { recursive: true });
cpSync(join(repoRoot, "screenshots"), join(outDir, "screenshots"), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log(`dossier.json written (${dossier.length} bytes)`);
