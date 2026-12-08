// Seeded randomness. Everything random in the game goes through one of these,
// so a seed reproduces a run exactly: in a bug report, a test, or a recording.

export type Rng = {
  /** Float in [0, 1). */
  next(): number;
  /** Float in [min, max). */
  range(min: number, max: number): number;
  /** Integer in [min, max]. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
};

export function createRng(seed: number): Rng {
  // mulberry32: small, fast, good enough for gameplay.
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (min, max) => Math.floor(min + next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)],
  };
}

/** Turns `?seed=` into a 32-bit seed. Numbers are used as they are, other text is hashed, empty is random. */
export function parseSeed(raw: string | null | undefined): number {
  const text = (raw ?? '').trim();
  if (text === '') return (Math.random() * 4294967296) >>> 0;
  if (/^\d+$/.test(text)) return Number(BigInt(text) % 4294967296n);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
