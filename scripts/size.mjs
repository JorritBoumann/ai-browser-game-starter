#!/usr/bin/env node
// Prints what a player downloads before the game starts, and fails over budget.
// Portals measure this: Poki targets an initial download under 8 MB, CrazyGames
// allows 50 MB (20 MB for its mobile homepage). The default budget here is far
// below both, because a small game that loads in a second gets played.

import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_MB = Number(process.env.SIZE_BUDGET_MB ?? 5);
const root = 'dist';
let raw = 0;
let gzip = 0;
const rows = [];

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { await walk(file); continue; }
    if (file.endsWith('.map')) continue; // source maps are not downloaded by players
    const bytes = (await stat(file)).size;
    const zipped = gzipSync(await readFile(file)).length;
    raw += bytes;
    gzip += zipped;
    rows.push({ file: path.relative(root, file), kB: Math.round(bytes / 1024), gzipKB: Math.round(zipped / 1024) });
  }
}

await walk(root);
rows.sort((a, b) => b.kB - a.kB);
console.table(rows.slice(0, 12));
const mb = (n) => (n / 1024 / 1024).toFixed(2);
console.log(`total ${mb(raw)} MB, ${mb(gzip)} MB gzipped, budget ${BUDGET_MB} MB (uncompressed)`);
if (raw > BUDGET_MB * 1024 * 1024) {
  console.error('Over the size budget. Compress or lazy-load assets before adding more.');
  process.exit(1);
}
