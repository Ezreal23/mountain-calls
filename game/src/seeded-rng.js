// seeded-rng.js — the pass is a pure function of its seed.
// A small xorshift generator: same seed, same mountain, every time,
// so a run can be shared as one number and replayed exactly.
'use strict';

function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  }
  return {
    next,
    int(n) { return Math.floor(next() * n); },
    range(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    chance(p) { return next() < p; },
  };
}

function seedFromQuery() {
  const raw = new URLSearchParams(location.search).get('seed');
  const n = raw === null ? NaN : Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 20261216;
}
