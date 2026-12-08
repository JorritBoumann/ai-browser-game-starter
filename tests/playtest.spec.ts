import { expect, test } from '@playwright/test';

// A bot that plays the real build with real input. It reads the game state a
// few times a second and steers at the nearest beacon, on the keyboard on
// desktop and with a finger on the phone. If this bot cannot score, a new
// player will not either: the test is a playability check, not a unit test.

type Report = { collected: number; score: number; hits: number; phase: string; distance: number; stuck: number };

test('a bot can pick up beacons with real input', async ({ page }, testInfo) => {
  // Generous: on a machine with no GPU the browser renders on the CPU and everything is slow.
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?debug=1&seed=11');
  await page.waitForFunction(() => (window.__GAME__?.diagnostics().frame ?? 0) > 5);

  const phone = testInfo.project.name === 'phone';
  const size = page.viewportSize()!;
  const cdp = phone ? await page.context().newCDPSession(page) : null;
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp!.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });

  // Start the run the way a player does.
  if (phone) { await touch('touchStart', size.width / 2, size.height / 2); await touch('touchEnd'); }
  else await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__GAME__.diagnostics().phase === 'playing');

  const held = new Set<string>();
  const hold = async (wanted: string[]) => {
    for (const key of [...held]) if (!wanted.includes(key)) { await page.keyboard.up(key); held.delete(key); }
    for (const key of wanted) if (!held.has(key)) { await page.keyboard.down(key); held.add(key); }
  };
  const origin = { x: size.width * 0.25, y: size.height * 0.6 };
  if (phone) await touch('touchStart', origin.x, origin.y);

  let last = await page.evaluate(() => window.__GAME__.diagnostics());
  const report: Report = { collected: 0, score: 0, hits: 0, phase: '', distance: 0, stuck: 0 };

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline && last.phase === 'playing') {
    const target = last.beacons
      .filter((b) => !b.taken)
      .sort((a, b) => Math.hypot(a.x - last.player.x, a.z - last.player.z) - Math.hypot(b.x - last.player.x, b.z - last.player.z))[0];
    if (!target) break;
    // Aim from where the rover will be in a moment, not where it is. The rover has
    // momentum, and a bot that ignores it circles the beacon instead of hitting it.
    const dx = target.x - (last.player.x + last.player.vx * 0.3);
    const dz = target.z - (last.player.z + last.player.vz * 0.3);
    if (phone) {
      const length = Math.hypot(dx, dz) || 1;
      await touch('touchMove', origin.x + (dx / length) * 56, origin.y + (dz / length) * 56);
    } else {
      const keys: string[] = [];
      if (dx > 0.3) keys.push('KeyD'); else if (dx < -0.3) keys.push('KeyA');
      if (dz > 0.3) keys.push('KeyS'); else if (dz < -0.3) keys.push('KeyW');
      await hold(keys);
    }
    await page.waitForTimeout(100);
    const now = await page.evaluate(() => window.__GAME__.diagnostics());
    const moved = Math.hypot(now.player.x - last.player.x, now.player.z - last.player.z);
    report.distance += moved;
    // Input is held, frames advance, nothing moves and nothing is scored: that is a softlock.
    if (now.phase === 'playing' && now.frame > last.frame && moved < 0.05 && now.collected === last.collected) report.stuck += 1;
    last = now;
  }
  if (phone) await touch('touchEnd'); else await hold([]);

  Object.assign(report, { collected: last.collected, score: last.score, hits: last.hits, phase: last.phase });
  await testInfo.attach('playtest-report', { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
  console.log(`playtest ${testInfo.project.name}: ${JSON.stringify(report)}`);

  expect(errors).toEqual([]);
  expect(report.distance, 'the player must respond to input').toBeGreaterThan(8);
  // One is enough to prove the loop from input to score. On a real GPU the bot clears most of the arena.
  expect(report.collected, 'the bot must be able to score').toBeGreaterThanOrEqual(1);
  expect(report.stuck, 'held input kept producing no movement').toBeLessThanOrEqual(3);
});
