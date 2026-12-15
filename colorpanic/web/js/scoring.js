/* COLOR PANIC: scoring and streaks. Pure logic. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const T = CP.TUNE;

  CP.Scoring = {
    // multiplier for a streak (streak = correct answers in a row, counting this one)
    multiplier(streak) { return Math.min(T.multMax, 1 + Math.floor(Math.max(0, streak) / T.multStep) * 0.5); },
    // 10 points for a correct tap, up to +10 for speed (fraction of time left), times the streak multiplier.
    // Harder mechanics give a small bonus so they feel worth it.
    // opts: { mods: number of combined rules (+3 each), boss: true doubles the points }
    points(timeLeftFrac, streak, mech, opts) {
      opts = opts || {};
      const speed = Math.round(10 * Math.max(0, Math.min(1, timeLeftFrac)));
      const bonus = ({ double: 5, switch: 5, memory: 5, moving: 3, fake: 3, reverse: 2 }[mech] || 0) + (opts.mods || 0) * 3;
      return Math.round((10 + speed + bonus) * this.multiplier(streak) * (opts.boss ? 2 : 1));
    },
    // a fresh run
    newRun() { return { score: 0, streak: 0, bestStreak: 0, correct: 0 }; },
    // apply a correct answer; returns the points added
    correct(run, timeLeftFrac, mech, opts) {
      run.streak += 1; run.correct += 1;
      if (run.streak > run.bestStreak) run.bestStreak = run.streak;
      const pts = this.points(timeLeftFrac, run.streak, mech, opts);
      run.score += pts;
      return pts;
    },
    // a wrong tap or a timeout resets the streak (the run also ends)
    miss(run) { run.streak = 0; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
