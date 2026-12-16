/* COLOR PANIC: "almost there" hints for the game-over screen. Pure logic.
   Finds the locked style you are closest to, and notices when a run nearly beat your best. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  // how a missing amount is described, per statistic
  const MORE = {
    bestScore: (left, n) => CP.t('Score {n} in one run ({left} to go)', { n, left }),
    games: left => CP.t(left > 1 ? '{left} more games' : '{left} more game', { left }),
    bestStreak: (left, n, cur) => CP.t('Get a streak of {n} (best {cur})', { n, cur }),
    totalCorrect: left => CP.t(left > 1 ? '{left} more correct answers' : '{left} more correct answer', { left }),
    dailyStars: left => CP.t(left > 1 ? '{left} more daily stars' : '{left} more daily star', { left }),
    missionStars: left => CP.t(left > 1 ? '{left} more mission stars' : '{left} more mission star', { left }),
    level: (left, n) => CP.t('Reach level {n}', { n }),
    achievements: left => CP.t(left > 1 ? '{left} more achievements' : '{left} more achievement', { left }),
    weeklyTrophies: left => CP.t(left > 1 ? '{left} more weekly trophies' : '{left} more weekly trophy', { left })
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
      return gap <= best * 0.25 ? CP.t('So close! Only {n} points from your best.', { n: gap }) : null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
