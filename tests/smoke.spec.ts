import { expect, test, type Page } from '@playwright/test';
import { PNG } from 'pngjs';

// The checks every game needs before anything else is worth testing: it loads
// without errors, it draws something, the loop runs, and it fits the budgets.

const BUDGET = {
  desktop: { drawCalls: 200, triangles: 500_000 },
  phone: { drawCalls: 120, triangles: 200_000 },
} as const;

async function open(page: Page, query = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(`/?debug=1&seed=7${query}`);
  await page.waitForFunction(() => (window.__GAME__?.diagnostics().frame ?? 0) > 5);
  return errors;
}

/** Share of sampled pixels that differ from the first one. A blank or frozen canvas scores near zero. */
async function variety(page: Page): Promise<number> {
  const png = PNG.sync.read(await page.screenshot());
  const at = (i: number) => `${png.data[i] >> 3},${png.data[i + 1] >> 3},${png.data[i + 2] >> 3}`;
  const first = at(0);
  let different = 0;
  let samples = 0;
  for (let i = 0; i < png.data.length; i += 4 * 97) {
    samples += 1;
    if (at(i) !== first) different += 1;
  }
  return different / samples;
}

test('loads, renders and runs without errors', async ({ page }) => {
  const errors = await open(page);
  const before = await page.evaluate(() => window.__GAME__.diagnostics());
  expect(before.phase).toBe('title');

  await page.evaluate(() => window.__GAME__.setState('playing'));
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => window.__GAME__.diagnostics());
  expect(after.phase).toBe('playing');
  expect(after.frame, 'the render loop must keep running').toBeGreaterThan(before.frame + 5);
  expect(after.timeLeft, 'the clock must run during play').toBeLessThan(before.timeLeft);
  // A flat screen is the classic silent failure of a WebGL game: no error, nothing to see.
  expect(await variety(page), 'the canvas must not be blank').toBeGreaterThan(0.2);
  expect(errors).toEqual([]);
});

test('stays inside the render budget', async ({ page }, testInfo) => {
  await open(page);
  await page.evaluate(() => window.__GAME__.setState('playing'));
  await page.waitForTimeout(400);
  const d = await page.evaluate(() => window.__GAME__.diagnostics());
  const budget = BUDGET[testInfo.project.name as keyof typeof BUDGET];
  expect(d.drawCalls).toBeLessThanOrEqual(budget.drawCalls);
  expect(d.triangles).toBeLessThanOrEqual(budget.triangles);
});

test('the same seed builds the same arena', async ({ page }) => {
  await open(page);
  const first = await page.evaluate(() => window.__GAME__.diagnostics().beacons);
  await page.evaluate(() => window.__GAME__.seed(7));
  const again = await page.evaluate(() => window.__GAME__.diagnostics().beacons);
  await page.evaluate(() => window.__GAME__.seed(8));
  const other = await page.evaluate(() => window.__GAME__.diagnostics().beacons);
  expect(again).toEqual(first);
  expect(other).not.toEqual(first);
});

test('pauses when the tab loses focus', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__GAME__.setState('playing'));
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const paused = await page.evaluate(() => window.__GAME__.diagnostics());
  expect(paused.phase).toBe('paused');
  await page.waitForTimeout(500);
  const later = await page.evaluate(() => window.__GAME__.diagnostics());
  expect(later.timeLeft, 'the clock must not run while paused').toBe(paused.timeLeft);
});

test('reports the end of a run to the host page', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.addEventListener('game:session-complete', (event) => {
      (window as unknown as { __result: unknown }).__result = (event as CustomEvent).detail;
    });
    window.__GAME__.setState('won');
  });
  await page.waitForFunction(() => window.__GAME__.diagnostics().phase === 'won');
  const result = await page.evaluate(() => (window as unknown as { __result: { won: boolean; score: number } }).__result);
  expect(result.won).toBe(true);
  expect(result.score).toBeGreaterThan(0);
});

test('runs on the WebGL 2 fallback', async ({ page }) => {
  const errors = await open(page, '&renderer=webgl');
  const d = await page.evaluate(() => window.__GAME__.diagnostics());
  expect(d.backend).toBe('webgl2');
  expect(await variety(page)).toBeGreaterThan(0.2);
  expect(errors).toEqual([]);
});
