export type Rng = () => number;

/** Seeded mulberry32 generator; same routine the project's visuals use, so a seed
 *  reproduces a scene exactly. */
export function create_rng(seed_value: number): Rng {
  let state = seed_value >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function random_between(rng: Rng, minimum: number, maximum: number): number {
  return minimum + (maximum - minimum) * rng();
}

export function random_int(rng: Rng, minimum: number, maximum: number): number {
  return minimum + Math.floor(rng() * (maximum - minimum + 1));
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

/** One draw from a standard normal distribution via the Box–Muller transform, so a tuft's
 *  blades can be scattered densest at its centre. Consumes two of the seeded RNG's uniforms,
 *  keeping a seed reproducible. */
export function standard_normal(rng: Rng): number {
  const uniform_radius = Math.max(rng(), Number.EPSILON);
  const uniform_angle = rng();
  return Math.sqrt(-2 * Math.log(uniform_radius)) * Math.cos(2 * Math.PI * uniform_angle);
}
