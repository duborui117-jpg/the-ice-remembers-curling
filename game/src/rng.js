// Deterministic seeded PRNG for THE ICE REMEMBERS.
// Provides reproducible sequences for pebble textures, AI evaluation tie-breaking,
// campaign rink details, particles, and deterministic screenshot scenes (?seed=N).

function hashSeed(input) {
  if (typeof input === 'number' && Number.isFinite(input)) {
    return (input >>> 0) || 0x9e3779b9;
  }
  const str = String(input ?? 'ice-remembers');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 0x9e3779b9;
}

export function createRng(seedValue = 7) {
  let state = hashSeed(seedValue);

  // Mulberry32 core step returning [0, 1).
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + next() * (max - min);
  }

  function int(min, maxInclusive) {
    return Math.floor(range(min, maxInclusive + 1));
  }

  function signed() {
    return next() * 2 - 1;
  }

  function chance(probability) {
    return next() < probability;
  }

  function pick(list) {
    if (!list || list.length === 0) return undefined;
    return list[Math.floor(next() * list.length)];
  }

  // Box-Muller approximate Gaussian with mean 0 and std 1.
  function gaussian(std = 1) {
    const u1 = Math.max(1e-7, next());
    const u2 = next();
    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return z * std;
  }

  function shuffle(array) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  // Create an independent deterministic child RNG stream keyed by label.
  function fork(label) {
    const mixed = (hashSeed(label) ^ Math.imul(state || 1, 2654435761)) >>> 0;
    return createRng(mixed);
  }

  function getState() {
    return state;
  }

  function setState(nextState) {
    state = (nextState >>> 0) || 1;
  }

  return {
    next,
    range,
    int,
    signed,
    chance,
    pick,
    gaussian,
    shuffle,
    fork,
    getState,
    setState,
  };
}
