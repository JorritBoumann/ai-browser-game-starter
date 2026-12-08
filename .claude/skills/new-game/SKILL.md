---
name: new-game
description: Turn this starter into a new game from a short brief. Use when asked to make, start or prototype a new game from this template.
---

# From Beacon Run to your game

Beacon Run is scaffolding. Keep `src/core/`, the tests, the scripts and the round loop. Replace the rules, the look and the name.

## 1. Get the brief down to one paragraph

Ask for whatever is missing, at most three questions:

- The verb: what does the player do every second? (steer, aim, stack, dodge, match)
- The run: how does a run start, how is it won, how is it lost, how long does it last? Aim for 30 to 120 seconds.
- The reference: three to five screenshots of the look or feel to aim for, or a named genre. Put them in `reference/`. Study how they work; copy nothing.

2D game? This starter is 3D. A top-down or side-on 2D game can stay on Three.js with an orthographic camera. For a sprite-heavy 2D game say so and propose Phaser instead of forcing it.

## 2. Round 1: the smallest playable loop

1. Rename: `package.json` name, `<title>` and description in `index.html`, the title card in `hud.ts`, `README.md`.
2. Rewrite `src/game/config.ts` and `src/game/sim.ts` for the new rules. Keep the shape: `createWorld(seed)`, `startRun`, `step(world, input)` returning events, a `botInput` that plays like a careful first-timer.
3. Rewrite `src/game/view.ts` with plain shapes. No assets yet.
4. Update `InputState` and `src/core/input.ts` if the game needs more than a stick (a button, aim).
5. Update `scripts/simulate.ts`, `tests/` and `window.__GAME__.diagnostics()` to the new state. The smoke, determinism, pause and session tests should need little change.
6. `npm run check`, then a critic pass.

Round 1 is done when a stranger can start, win and lose a run. It will be ugly. That is fine.

## 3. After round 1

Use the `game-round` skill. Typical order of gaps: clarity of the goal, fairness, feel (feedback, sound, camera), difficulty curve, looks, then assets. Art comes late on purpose: a game that is fun as boxes stays fun with art, and the reverse is not true.

Create the game's own repository before round 1 ends and push after every round. Private by default.
