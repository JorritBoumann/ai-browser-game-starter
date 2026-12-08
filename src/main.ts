import './styles.css';
import { createAudio } from './core/audio.ts';
import { createControls } from './core/input.ts';
import { createLoop } from './core/loop.ts';
import { embedded, gameplayStart, gameplayStop, sessionComplete } from './core/platform.ts';
import { createRenderer } from './core/renderer.ts';
import { parseSeed } from './core/rng.ts';
import { RUN, TICK_RATE } from './game/config.ts';
import { createWorld, setPaused, startRun, step, type Phase, type SimEvent, type World } from './game/sim.ts';
import { createView, type View } from './game/view.ts';
import { createHud } from './ui/hud.ts';

const params = new URLSearchParams(location.search);
async function boot(): Promise<void> {
  // The renderer hands back the canvas in use: a fresh element if a failed WebGPU start was replaced by WebGL.
  const { renderer, info, canvas } = await createRenderer(document.querySelector<HTMLCanvasElement>('#game')!, params.get('renderer') === 'webgl');
  const controls = createControls(canvas);
  const audio = createAudio();
  const hud = createHud();

  let seed = parseSeed(params.get('seed'));
  let world: World = createWorld(seed);
  let view: View = createView(world);
  let frame = 0;
  let endedAt = 0;
  let best = 0;
  try { best = Number(localStorage.getItem('best') ?? 0) || 0; } catch { /* storage can be blocked in an iframe */ }

  const resize = (): void => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setSize(width, height, false);
    view.resize(width / height);
    hud.resize(width, height, info.pixelRatio);
  };
  window.addEventListener('resize', resize);

  const newRun = (nextSeed: number): void => {
    seed = nextSeed >>> 0;
    world = createWorld(seed);
    view.dispose();
    view = createView(world);
    endedAt = 0;
    resize();
  };

  const handle = (events: SimEvent[]): void => {
    for (const event of events) {
      view.onEvent(event);
      if (event.type === 'start') { audio.start(); gameplayStart(); }
      else if (event.type === 'beacon') audio.beacon(event.streak);
      else if (event.type === 'hit') audio.hit();
      else if (event.type === 'won' || event.type === 'lost') {
        endedAt = performance.now();
        if (event.type === 'won') audio.won(); else audio.lost();
        if (world.score > best) {
          best = world.score;
          try { localStorage.setItem('best', String(best)); } catch { /* ignore */ }
        }
        gameplayStop();
        sessionComplete({
          won: event.type === 'won',
          score: world.score,
          seconds: Number((world.tick / TICK_RATE).toFixed(2)),
          seed: world.seed,
        });
      }
    }
  };

  const pause = (paused: boolean): void => {
    const before = world.phase;
    setPaused(world, paused);
    if (world.phase === before) return;
    if (paused) { audio.suspend(); gameplayStop(); } else { audio.resume(); gameplayStart(); loop.reset(); }
  };

  controls.onAction((action) => {
    audio.unlock();
    if (action === 'mute') audio.toggleMute();
    else if (action === 'pause') pause(world.phase === 'playing');
    else if (action === 'restart' && world.phase !== 'title') { newRun(seed + 1); handle(startRun(world)); }
    else if (action === 'confirm') {
      if (world.phase === 'title') handle(startRun(world));
      else if (world.phase === 'paused') pause(false);
      // A short lockout, so the key the player was holding when the run ended does not skip the results.
      else if ((world.phase === 'won' || world.phase === 'lost') && performance.now() - endedAt > 700) {
        newRun(seed + 1);
        handle(startRun(world));
      }
    }
  });

  // Never run the clock while the player cannot see or control the game.
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  window.addEventListener('blur', () => pause(true));

  const loop = createLoop(
    () => {
      controls.update();
      handle(step(world, controls.state));
    },
    (alpha, dt) => {
      frame += 1;
      // Paused means everything holds still, the idle animation included: nothing moves that the player cannot act on.
      view.update(world.phase === 'playing' ? alpha : 1, world.phase === 'paused' ? 0 : dt);
      hud.draw(world, controls.stick, {
        best,
        muted: audio.muted,
        touch: controls.touch,
        backend: info.backend,
        sinceEnd: endedAt ? (performance.now() - endedAt) / 1000 : 0,
      });
      renderer.clear();
      renderer.render(view.scene, view.camera);
      renderer.render(hud.scene, hud.camera);
    },
  );

  resize();
  canvas.focus();
  renderer.setAnimationLoop(loop.frame);

  // Test and tuning hooks. Present in dev and with ?debug=1, absent from a normal production page.
  if (import.meta.env.DEV || params.get('debug') === '1') {
    const api = {
      diagnostics: () => ({
        frame,
        phase: world.phase,
        seed: world.seed,
        score: world.score,
        collected: world.collected,
        total: RUN.beacons,
        timeLeft: world.timeLeft,
        hits: world.hits,
        player: { x: world.player.x, z: world.player.z, vx: world.player.vx, vz: world.player.vz },
        beacons: world.beacons.map((b) => ({ x: b.x, z: b.z, taken: b.taken })),
        drones: world.drones.map((d) => ({ x: d.x, z: d.z })),
        backend: info.backend,
        fallbackReason: info.fallbackReason,
        embedded,
        drawCalls: renderer.info.render.drawCalls,
        triangles: renderer.info.render.triangles,
      }),
      /** Restart on a fixed arena. Resolves with the seed in use. */
      seed: (value: number) => { newRun(value); return { seed }; },
      /** Jump to a named state for screenshots. Resolves with the state reached; throws on an unknown name. */
      setState: (name: Phase) => {
        if (!['title', 'playing', 'paused', 'won', 'lost'].includes(name)) throw new Error(`Unknown state: ${String(name)}`);
        newRun(seed);
        if (name !== 'title') handle(startRun(world));
        if (name === 'paused') pause(true);
        // The end states are reached through the real rules on the next tick, so the real end-of-run code runs.
        if (name === 'won') { world.beacons.forEach((b) => { b.taken = true; }); world.collected = RUN.beacons; }
        if (name === 'lost') world.timeLeft = 0.01;
        return { state: name };
      },
    };
    (window as unknown as { __GAME__: typeof api }).__GAME__ = api;
  }
}

boot().catch((error: unknown) => {
  console.error(error);
  const message = document.createElement('p');
  message.className = 'fatal';
  message.textContent = 'This game needs WebGL 2 or WebGPU. Try a current version of Chrome, Edge, Firefox or Safari.';
  document.body.append(message);
});
