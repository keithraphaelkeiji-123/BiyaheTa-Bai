/* COLOR PANIC: "almost there" hints for the game-over screen. Pure logic.
   Finds the locked style you are closest to, and notices when a run nearly beat your best. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  // how a missing amount is described, per statistic
  const MORE = {
    bestScore: (left, n) => 'Score ' + n + ' in one run (' + left + ' to go)',
    games: left => left + ' more game' + (left > 1 ? 's' : ''),
    bestStreak: (left, n, cur) => 'Get a streak of ' + n + ' (best ' + cur + ')',
    totalCorrect: left => left + ' more correct answer' + (left > 1 ? 's' : ''),
    dailyStars: left => left + ' more daily star' + (left > 1 ? 's' : ''),
    missionStars: left => left + ' more mission star' + (left > 1 ? 's' : ''),
    level: (left, n) => 'Reach level ' + n,
    achievements: left => left + ' more achievement' + (left > 1 ? 's' : ''),
    weeklyTrophies: left => left + ' more weekly troph' + (left > 1 ? 'ies' : 'y')
  };

  CP.Progress = {
    // the locked cosmetic with the highest progress, or null when everything is unlocked
    nextUnlock(stats) {
      let best = null;
      for (const kind in CP.COSMETICS) for (const it of CP.COSMETICS[kind]) {
        if (!it.stat || it.ok(stats)) continue;
        const cur = stats[it.stat] || 0, frac = Math.max(0, Math.min(1, cur / it.n));
        if (!best || frac > best.frac) best = { kind, id: it.id, name: it.name, stat: it.stat, cur, n: it.n, frac, text: MORE[it.stat](it.n - cur, it.n, cur) };
      }
      return best;
    },
    // a message when a normal run ended close to (but below) the best score: within 25% and at least 20 points scored
    nearBest(score, best) {
      if (!best || score < 20 || score >= best) return null;
      const gap = best - score;
      return gap <= best * 0.25 ? 'So close! Only ' + gap + ' points from your best.' : null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
