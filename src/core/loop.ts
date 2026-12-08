import { TICK_RATE } from '../game/config.ts';

/**
 * Fixed-step loop. The simulation always advances in 1/60 s ticks, whatever the
 * display refresh rate, so the game plays the same at 30, 60 and 144 Hz and a
 * recorded input log replays exactly. `render` gets alpha in [0, 1): how far
 * the current frame is between the last two ticks.
 */
export function createLoop(tick: () => void, render: (alpha: number, frameSeconds: number) => void) {
  const stepMs = 1000 / TICK_RATE;
  let last = 0;
  let accumulator = 0;

  const frame = (now: number): void => {
    if (last === 0) last = now;
    // A background tab or a long hitch must not turn into a burst of catch-up ticks.
    const elapsed = Math.min(now - last, 100);
    last = now;
    accumulator += elapsed;
    while (accumulator >= stepMs) {
      tick();
      accumulator -= stepMs;
    }
    render(accumulator / stepMs, elapsed / 1000);
  };

  return {
    frame,
    /** Call after a pause so the time away is not simulated. */
    reset: () => { last = 0; accumulator = 0; },
  };
}
