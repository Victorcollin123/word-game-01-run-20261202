// A small seeded random generator (mulberry32) so a round built from one seed
// always builds the same board. Screenshots and replays stay reproducible.

export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, count) from `rng`. */
export function pickInt(rng, count) {
  return Math.floor(rng() * count);
}

/** A copy of `items` shuffled with `rng` (Fisher-Yates). */
export function shuffled(rng, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = pickInt(rng, i + 1);
    const held = copy[i];
    copy[i] = copy[j];
    copy[j] = held;
  }
  return copy;
}
