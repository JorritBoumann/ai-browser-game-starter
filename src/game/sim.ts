// The whole game as plain data and one step function. No Three.js, no DOM.
// That is deliberate: this file runs in the browser, in tests, and headless in
// Node (see scripts/simulate.ts), and the same seed and inputs always give the
// same run.

import { createRng, type Rng } from '../core/rng.ts';
import { ARENA, BEACON, DRONES, PLAYER, RUN, TICK_RATE } from './config.ts';

export type Phase = 'title' | 'playing' | 'paused' | 'won' | 'lost';

export type InputState = {
  /** Movement on the ground plane, each axis in [-1, 1]. +x is right, +z is toward the camera. */
  moveX: number;
  moveZ: number;
};

export type Vec = { x: number; z: number };

export type Drone = Vec & { fromX: number; fromZ: number; toX: number; toZ: number; t: number; length: number };

export type Beacon = Vec & { taken: boolean };

export type SimEvent =
  | { type: 'start' }
  | { type: 'beacon'; index: number; streak: number; x: number; z: number }
  | { type: 'hit'; x: number; z: number }
  | { type: 'won'; score: number; timeLeft: number }
  | { type: 'lost'; score: number; collected: number };

export type World = {
  seed: number;
  phase: Phase;
  tick: number;
  timeLeft: number;
  score: number;
  collected: number;
  streak: number;
  sinceBeacon: number;
  hits: number;
  grace: number;
  player: Vec & { vx: number; vz: number; heading: number };
  /** Previous tick's player position, for render interpolation. */
  previous: Vec;
  beacons: Beacon[];
  drones: Drone[];
  rng: Rng;
};

const HALF_W = ARENA.width / 2;
const HALF_D = ARENA.depth / 2;

function placeBeacons(rng: Rng): Beacon[] {
  const beacons: Beacon[] = [];
  let guard = 0;
  while (beacons.length < RUN.beacons && guard < 4000) {
    guard += 1;
    const x = rng.range(-HALF_W + 1.5, HALF_W - 1.5);
    const z = rng.range(-HALF_D + 1.5, HALF_D - 1.5);
    // Relax the spacing rule if the arena is crowded, so placement always ends.
    const spacing = guard < 2000 ? BEACON.minSpacing : BEACON.minSpacing / 2;
    if (Math.hypot(x, z) < BEACON.minFromPlayer) continue;
    if (beacons.some((b) => Math.hypot(b.x - x, b.z - z) < spacing)) continue;
    beacons.push({ x, z, taken: false });
  }
  return beacons;
}

function placeDrones(rng: Rng): Drone[] {
  const drones: Drone[] = [];
  for (let i = 0; i < DRONES.count; i += 1) {
    // Each drone patrols a straight line across the arena. Alternate the axis so the lanes cross.
    const vertical = i % 2 === 1;
    const lane = rng.range(0.25, 0.85) * (rng.next() < 0.5 ? -1 : 1);
    const fromX = vertical ? lane * (HALF_W - 2) : -HALF_W + 1.5;
    const toX = vertical ? fromX : HALF_W - 1.5;
    const fromZ = vertical ? -HALF_D + 1.5 : lane * (HALF_D - 2);
    const toZ = vertical ? HALF_D - 1.5 : fromZ;
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    drones.push({ x: fromX, z: fromZ, fromX, fromZ, toX, toZ, t: rng.next() * 2, length });
  }
  return drones;
}

export function createWorld(seed: number): World {
  const rng = createRng(seed);
  return {
    seed,
    phase: 'title',
    tick: 0,
    timeLeft: RUN.seconds,
    score: 0,
    collected: 0,
    streak: 0,
    sinceBeacon: 99,
    hits: 0,
    grace: 0,
    player: { x: 0, z: 0, vx: 0, vz: 0, heading: 0 },
    previous: { x: 0, z: 0 },
    beacons: placeBeacons(rng),
    drones: placeDrones(rng),
    rng,
  };
}

export function startRun(world: World): SimEvent[] {
  if (world.phase !== 'title') return [];
  world.phase = 'playing';
  return [{ type: 'start' }];
}

export function setPaused(world: World, paused: boolean): void {
  if (paused && world.phase === 'playing') world.phase = 'paused';
  else if (!paused && world.phase === 'paused') world.phase = 'playing';
}

function moveDrone(drone: Drone, speed: number, dt: number): void {
  // t runs 0..2: out along the lane for 0..1, back for 1..2.
  drone.t = (drone.t + (speed * dt) / drone.length) % 2;
  const k = drone.t <= 1 ? drone.t : 2 - drone.t;
  drone.x = drone.fromX + (drone.toX - drone.fromX) * k;
  drone.z = drone.fromZ + (drone.toZ - drone.fromZ) * k;
}

/** Advances the world by one fixed tick. Returns what happened, for audio, effects and logs. */
export function step(world: World, input: InputState): SimEvent[] {
  if (world.phase !== 'playing') return [];
  const dt = 1 / TICK_RATE;
  const events: SimEvent[] = [];
  const p = world.player;
  world.tick += 1;
  world.previous.x = p.x;
  world.previous.z = p.z;

  // Input: clamp the stick to a unit circle so diagonals are not faster.
  let ix = input.moveX;
  let iz = input.moveZ;
  const magnitude = Math.hypot(ix, iz);
  if (magnitude > 1) {
    ix /= magnitude;
    iz /= magnitude;
  }

  p.vx += ix * PLAYER.acceleration * dt;
  p.vz += iz * PLAYER.acceleration * dt;
  if (magnitude < 0.05) {
    const keep = Math.pow(PLAYER.drag, dt);
    p.vx *= keep;
    p.vz *= keep;
  }
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > PLAYER.maxSpeed) {
    p.vx = (p.vx / speed) * PLAYER.maxSpeed;
    p.vz = (p.vz / speed) * PLAYER.maxSpeed;
  }
  if (speed > 0.4) p.heading = Math.atan2(p.vx, p.vz);

  p.x += p.vx * dt;
  p.z += p.vz * dt;

  // Walls: stop at the wall and drop the speed into it.
  const limitX = HALF_W - PLAYER.radius;
  const limitZ = HALF_D - PLAYER.radius;
  if (p.x > limitX) { p.x = limitX; p.vx = 0; }
  if (p.x < -limitX) { p.x = -limitX; p.vx = 0; }
  if (p.z > limitZ) { p.z = limitZ; p.vz = 0; }
  if (p.z < -limitZ) { p.z = -limitZ; p.vz = 0; }

  // Beacons.
  world.sinceBeacon += dt;
  world.beacons.forEach((beacon, index) => {
    if (beacon.taken) return;
    if (Math.hypot(beacon.x - p.x, beacon.z - p.z) > BEACON.radius + PLAYER.radius) return;
    beacon.taken = true;
    world.collected += 1;
    world.streak = world.sinceBeacon <= RUN.streakWindow ? world.streak + 1 : 1;
    world.sinceBeacon = 0;
    world.score += RUN.pointsPerBeacon + (world.streak - 1) * RUN.streakBonus;
    events.push({ type: 'beacon', index, streak: world.streak, x: beacon.x, z: beacon.z });
  });

  // Drones get a little faster with every beacon, so the end of a run is the tense part.
  const droneSpeed = DRONES.speed + world.collected * DRONES.speedGainPerBeacon;
  world.grace = Math.max(0, world.grace - dt);
  for (const drone of world.drones) {
    moveDrone(drone, droneSpeed, dt);
    if (world.grace > 0) continue;
    if (Math.hypot(drone.x - p.x, drone.z - p.z) > DRONES.radius + PLAYER.radius) continue;
    world.grace = RUN.hitGrace;
    world.hits += 1;
    world.streak = 0;
    world.timeLeft = Math.max(0, world.timeLeft - RUN.hitPenalty);
    // Knock the player away from the drone.
    const away = Math.atan2(p.x - drone.x, p.z - drone.z);
    p.vx = Math.sin(away) * PLAYER.maxSpeed;
    p.vz = Math.cos(away) * PLAYER.maxSpeed;
    events.push({ type: 'hit', x: p.x, z: p.z });
  }

  world.timeLeft = Math.max(0, world.timeLeft - dt);

  if (world.collected >= RUN.beacons) {
    world.phase = 'won';
    world.score += Math.floor(world.timeLeft) * RUN.pointsPerSecondLeft;
    events.push({ type: 'won', score: world.score, timeLeft: world.timeLeft });
  } else if (world.timeLeft <= 0) {
    world.phase = 'lost';
    events.push({ type: 'lost', score: world.score, collected: world.collected });
  }
  return events;
}

/**
 * A simple bot: steer at the nearest beacon, sidestep drones that are close.
 * `skill` in [0, 1] sets how early it reacts. Used by the headless balance run
 * and as a reference for browser playtests. It plays like a careful first-timer, not an expert.
 */
export function botInput(world: World, skill = 0.7): InputState {
  const p = world.player;
  let target: Beacon | null = null;
  let best = Infinity;
  for (const beacon of world.beacons) {
    if (beacon.taken) continue;
    const d = Math.hypot(beacon.x - p.x, beacon.z - p.z);
    if (d < best) { best = d; target = beacon; }
  }
  if (!target) return { moveX: 0, moveZ: 0 };
  let x = (target.x - p.x) / Math.max(best, 0.001);
  let z = (target.z - p.z) / Math.max(best, 0.001);
  const fear = 1.6 + skill * 2.2;
  for (const drone of world.drones) {
    const dx = p.x - drone.x;
    const dz = p.z - drone.z;
    const d = Math.hypot(dx, dz);
    if (d > fear || d < 0.001) continue;
    const push = ((fear - d) / fear) * 2.4;
    x += (dx / d) * push;
    z += (dz / d) * push;
  }
  const m = Math.hypot(x, z);
  // A less skilled bot also pushes the stick less far, like a hesitant player.
  const push = 0.55 + 0.45 * skill;
  return m > 0.001 ? { moveX: (x / m) * push, moveZ: (z / m) * push } : { moveX: 0, moveZ: 0 };
}
