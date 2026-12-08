// Every number a designer might want to change lives here.
// Agents: tune values in this file before touching the logic in sim.ts.

export const ARENA = { width: 26, depth: 16, wall: 0.6 } as const;

export const PLAYER = {
  radius: 0.55,
  maxSpeed: 8.5,
  /** Units per second squared while a direction is held. */
  acceleration: 46,
  /** Fraction of speed kept per second with no input. Lower stops faster. */
  drag: 0.0008,
} as const;

export const RUN = {
  beacons: 10,
  seconds: 26,
  /** Seconds lost when a drone hits the player. */
  hitPenalty: 4,
  /** Seconds the player cannot be hit again after a hit. */
  hitGrace: 1.2,
  pointsPerBeacon: 100,
  pointsPerSecondLeft: 25,
  /** A beacon picked up this soon after the last one counts as a streak. */
  streakWindow: 3.5,
  streakBonus: 50,
} as const;

export const DRONES = { count: 4, radius: 0.7, speed: 4.2, speedGainPerBeacon: 0.22 } as const;

export const BEACON = { radius: 0.5, minSpacing: 4, minFromPlayer: 5 } as const;

/** Simulation rate. The renderer interpolates between ticks. */
export const TICK_RATE = 60;
