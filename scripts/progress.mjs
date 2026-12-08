#!/usr/bin/env node
// Builds progress.html: every round's reports and screenshots on one page, newest first.
// `npm run progress`, then open progress.html. Run it at the end of each round.

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = 'progress';
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rounds = (await readdir(root, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory() && /^round-\d+$/.test(entry.name))
  .map((entry) => entry.name)
  .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));

const sections = [];
for (const round of rounds) {
  const dir = path.join(root, round);
  const reports = [];
  for (const file of (await readdir(dir)).filter((name) => name.endsWith('.md')).sort()) {
    const text = await readFile(path.join(dir, file), 'utf8');
    reports.push(`<details${file === 'critic.md' ? ' open' : ''}><summary>${escape(file)}</summary><pre>${escape(text)}</pre></details>`);
  }
  const shots = path.join(dir, 'shots');
  const images = existsSync(shots)
    ? (await readdir(shots)).filter((name) => /\.(png|webp|jpg)$/.test(name)).sort()
        .map((name) => `<figure><img loading="lazy" src="${shots}/${name}" alt="${escape(name)}"><figcaption>${escape(name)}</figcaption></figure>`)
    : [];
  sections.push(`<section><h2>${round}</h2>${reports.join('')}<div class="shots">${images.join('')}</div></section>`);
}

const html = `<!doctype html><meta charset="utf-8"><title>Progress</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;max-width:1100px;margin:2rem auto;padding:0 1rem;background:#101826;color:#dbe6f5}
h2{border-top:1px solid #2f4563;padding-top:1.2rem}pre{white-space:pre-wrap;background:#1c2a3d;padding:1rem;border-radius:8px}
summary{cursor:pointer;font-weight:700}.shots{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;margin-top:1rem}
img{width:100%;border-radius:6px}figure{margin:0}figcaption{font-size:12px;opacity:.7}
</style>
<h1>Progress</h1><p>${rounds.length} round${rounds.length === 1 ? '' : 's'}, newest first.</p>${sections.join('\n') || '<p>No rounds yet.</p>'}`;
await writeFile('progress.html', html);
console.log(`progress.html: ${rounds.length} rounds`);
