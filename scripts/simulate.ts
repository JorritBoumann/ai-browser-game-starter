// Headless balance run: `npm run sim -- [runs] [skill]`.
// Plays the bot over many seeds with no browser and reports how often it wins.
// Run it after every change to config.ts. If the careful bot cannot win, a new
// player cannot either; if it always wins with time to spare, there is no tension.

import { TICK_RATE } from '../src/game/config.ts';
import { botInput, createWorld, startRun, step } from '../src/game/sim.ts';

const runs = Number(process.argv[2] ?? 200);
const skills = process.argv[3] ? [Number(process.argv[3])] : [0.2, 0.7, 1];

for (const skill of skills) {
  let wins = 0;
  let timeLeft = 0;
  let hits = 0;
  let collected = 0;
  for (let seed = 1; seed <= runs; seed += 1) {
    const world = createWorld(seed);
    startRun(world);
    for (let tick = 0; tick < TICK_RATE * 120 && world.phase === 'playing'; tick += 1) {
      step(world, botInput(world, skill));
    }
    if (world.phase === 'won') { wins += 1; timeLeft += world.timeLeft; }
    hits += world.hits;
    collected += world.collected;
  }
  const row = {
    skill,
    runs,
    winRate: `${Math.round((wins / runs) * 100)}%`,
    avgTimeLeftOnWin: wins ? Number((timeLeft / wins).toFixed(1)) : null,
    avgHits: Number((hits / runs).toFixed(2)),
    avgBeacons: Number((collected / runs).toFixed(2)),
  };
  console.log(JSON.stringify(row));
}
