/* COLOR PANIC: daily challenge. Uses the phone's local date (no internet). Everyone gets the same 20 challenges
   on the same day: they are built from a random generator seeded with the date. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const T = CP.TUNE;

  CP.Daily = {
    // local calendar date as YYYY-MM-DD (not UTC, so it changes at the player's midnight)
    key(d) { d = d || new Date(); const p = n => (n < 10 ? '0' : '') + n; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); },
    rng(key) { return CP.seeded(CP.hashString('colorpanic-daily-' + key)); },
    // reset the saved daily state when the date changed since it was last played
    refresh(daily, key) { key = key || this.key(); if (daily.key !== key) { daily.key = key; daily.best = 0; daily.played = false; daily.rewarded = false; } return daily; },
    // all challenges for the day, fixed difficulty
    challenges(key) {
      const rng = this.rng(key), list = [], hist = [];
      for (let i = 0; i < T.dailyLength; i++) {
        const p = CP.Difficulty.params(T.dailyRound, rng, hist);
        let ch, tries = 0;
        do { ch = CP.Challenge.build(p, rng); tries++; } while (!CP.Challenge.isFair(ch) && tries < 20);
        hist.push(p.mech); list.push(ch);
      }
      return list;
    },
    // record a daily run: returns { rewarded: true } the first time the target is reached today
    finish(daily, stats, run) {
      daily.played = true;
      if (run.score > daily.best) daily.best = run.score;
      if (!daily.rewarded && run.correct >= T.dailyTarget) { daily.rewarded = true; stats.dailyStars += 1; return { rewarded: true }; }
      return { rewarded: false };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
