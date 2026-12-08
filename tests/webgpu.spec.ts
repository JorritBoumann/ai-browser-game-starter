import { expect, test } from '@playwright/test';

// A browser can offer WebGPU and still not be able to draw with it: on a machine
// with no GPU the adapter runs on the CPU and its device is lost mid-frame. This
// run forces WebGPU on in the browser. On a machine with a real GPU the game
// uses it; on one without, the game has to notice and draw with WebGL 2. Either
// way there must be a picture and no errors.
test.use({ launchOptions: { args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] } });

test('draws when the browser offers WebGPU, whatever is behind it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?debug=1&seed=7');
  await page.waitForFunction(() => (window.__GAME__?.diagnostics().frame ?? 0) > 5);
  await page.evaluate(() => window.__GAME__.setState('playing'));
  await page.waitForTimeout(800);
  const d = await page.evaluate(() => window.__GAME__.diagnostics());
  console.log(`webgpu offered: backend=${d.backend}${d.fallbackReason ? ` (${d.fallbackReason})` : ''}`);
  expect(d.phase).toBe('playing');
  if (d.backend === 'webgl2') expect(d.fallbackReason).toBeTruthy();
  expect(errors).toEqual([]);
});
