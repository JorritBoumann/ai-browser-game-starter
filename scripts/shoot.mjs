#!/usr/bin/env node
// Screenshots of every game state on desktop and phone, for the critic and for the round report.
//
//   npm run build && npm run shoot -- progress/round-1/shots
//
// Serves the production build itself (never the dev server: players get the
// build, so the build is what gets judged), drives it through the debug hooks,
// and writes one PNG per state plus a report.json with diagnostics and errors.

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium, devices } from '@playwright/test';
import { preview } from 'vite';

const out = process.argv[2] ?? 'artifacts/shots';
const seed = Number(process.argv[3] ?? 7);
const STATES = ['title', 'playing', 'paused', 'won', 'lost'];
const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 720 } },
  // Phone in landscape, with touch and a real device pixel ratio.
  phone: { ...devices['iPhone 13 landscape'], defaultBrowserType: undefined },
};

const server = await preview({ preview: { port: 4174, strictPort: false, host: '127.0.0.1' } });
const base = server.resolvedUrls.local[0];
// PW_CHANNEL=chrome uses an installed Chrome instead of Playwright's Chromium.
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chromium' });
const report = { seed, base, captures: [] };
await mkdir(out, { recursive: true });

try {
  for (const [name, options] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto(`${base}?debug=1&seed=${seed}`);
    await page.waitForFunction(() => (window.__GAME__?.diagnostics().frame ?? 0) > 5, null, { timeout: 20_000 });

    for (const state of STATES) {
      await page.evaluate((s) => window.__GAME__.setState(s), state);
      // Let the state settle: 'playing' gets a moment of real movement, end cards fade in.
      if (state === 'playing') {
        await page.keyboard.down('KeyD');
        await page.waitForTimeout(900);
        await page.keyboard.up('KeyD');
      } else {
        await page.waitForTimeout(600);
      }
      const file = path.join(out, `${name}-${state}.png`);
      await page.screenshot({ path: file });
      const diagnostics = await page.evaluate(() => window.__GAME__.diagnostics());
      report.captures.push({ viewport: name, state, file, phase: diagnostics.phase, backend: diagnostics.backend,
        drawCalls: diagnostics.drawCalls, triangles: diagnostics.triangles });
      console.log(`${name} ${state}: phase=${diagnostics.phase} backend=${diagnostics.backend} calls=${diagnostics.drawCalls} tris=${diagnostics.triangles}`);
    }
    report.captures.push({ viewport: name, errors });
    if (errors.length) console.log(`${name} errors:`, errors);
    await context.close();
  }
} finally {
  await writeFile(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
  await browser.close();
  await server.close();
}
