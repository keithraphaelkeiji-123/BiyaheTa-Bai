/* COLOR PANIC: daily challenge. Uses the phone's local date (no internet). Everyone gets the same 20 challenges
   on the same day: they are built from a random generator seeded with the date. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const T = CP.TUNE;

  // A fixed list of fair challenges from a seed text. The same seed always gives exactly the same list, on every
  // phone. Used by the daily challenge and by challenge codes. roundOf(i) = difficulty of challenge i.
  CP.Sequence = {
    build(seedText, length, roundOf) {
      const rng = CP.seeded(CP.hashString(seedText)), list = [], hist = [];
      for (let i = 0; i < length; i++) {
        const p = CP.Difficulty.params(roundOf(i), rng, hist);
        let ch, tries = 0;
        do { ch = CP.Challenge.build(p, rng); tries++; } while (!CP.Challenge.isFair(ch) && tries < 20);
        hist.push(p.mech); list.push(ch);
      }
      return list;
    }
  };

  CP.Daily = {
    // local calendar date as YYYY-MM-DD (not UTC, so it changes at the player's midnight)
    key(d) { d = d || new Date(); const p = n => (n < 10 ? '0' : '') + n; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); },
    rng(key) { return CP.seeded(CP.hashString('colorpanic-daily-' + key)); },
    // reset the saved daily state when the date changed since it was last played
    refresh(daily, key) { key = key || this.key(); if (daily.key !== key) { daily.key = key; daily.best = 0; daily.played = false; daily.rewarded = false; } return daily; },
    // all challenges for the day, fixed difficulty
    challenges(key) { return CP.Sequence.build('colorpanic-daily-' + key, T.dailyLength, () => T.dailyRound); },
    // a date key moved by n days (local calendar, safe across month ends and daylight-saving changes)
    addDays(key, n) { const [y, m, d] = key.split('-').map(Number); return this.key(new Date(y, m - 1, d + n, 12)); },
    // the last 7 date keys, oldest first, ending with `key`
    week(key) { const out = []; for (let i = 6; i >= 0; i--) out.push(this.addDays(key, -i)); return out; },
    // remember that the daily challenge was played on `key` (keeps the last 60 days)
    markPlayed(days, key) { if (!days.includes(key)) days.push(key); days.sort(); while (days.length > 60) days.shift(); return days; },
    // days in a row with a daily played, ending today (or yesterday, so the streak is not lost before you play today)
    streak(days, key) {
      let k = days.includes(key) ? key : this.addDays(key, -1), n = 0;
      while (days.includes(k)) { n++; k = this.addDays(k, -1); }
      return n;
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
