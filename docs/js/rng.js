/* COLOR PANIC: random numbers. Normal runs use Math.random; the daily challenge uses a seeded generator
   so everybody gets the same challenges on the same day. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  // mulberry32: small, fast, good enough for games
  CP.seeded = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  CP.hashString = function (s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  CP.randInt = (rng, n) => Math.floor(rng() * n);
  CP.pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  CP.shuffle = function (rng, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
})(typeof window !== 'undefined' ? window : globalThis);
