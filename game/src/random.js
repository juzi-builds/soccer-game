// A tiny seeded random source (mulberry32). The match simulation draws
// every random choice from here, so a seed always replays the same match —
// that is what makes the screenshot scenes reproducible.

export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length) % list.length];
    },
    chance(p) {
      return next() < p;
    },
    // A roughly bell-shaped offset in [-spread, spread], for shot aim error.
    spread(spread) {
      return (next() + next() - 1) * spread;
    },
  };
}
