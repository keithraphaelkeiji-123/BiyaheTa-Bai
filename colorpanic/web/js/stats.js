/* COLOR PANIC: statistics. Updates the saved stats at the end of a run. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  CP.Stats = {
    // record a finished run; returns { newBest } so the game-over screen can celebrate
    recordRun(stats, run, seconds, isDaily) {
      const newBest = !isDaily && run.score > stats.bestScore;
      stats.games += 1;
      stats.totalScore += run.score;
      stats.totalCorrect += run.correct;
      stats.playSeconds += Math.round(seconds);
      if (newBest) stats.bestScore = run.score;
      if (run.bestStreak > stats.bestStreak) stats.bestStreak = run.bestStreak;
      if (isDaily && run.score > stats.bestDaily) stats.bestDaily = run.score;
      return { newBest };
    },
    average(stats) { return stats.games ? Math.round(stats.totalScore / stats.games) : 0; },
    // the rows shown on the statistics screen
    rows(stats, dayStreak) {
      const h = Math.floor(stats.playSeconds / 3600), m = Math.floor((stats.playSeconds % 3600) / 60);
      return [
        ['Games played', stats.games],
        ['Best score', stats.bestScore],
        ['Average score', this.average(stats)],
        ['Correct answers', stats.totalCorrect],
        ['Best streak', stats.bestStreak],
        ['Best daily challenge', stats.bestDaily],
        ['Daily stars', stats.dailyStars],
        ['Mission stars', stats.missionStars || 0],
        ['Daily streak', (dayStreak || 0) + ' days'],
        ['Time played', (h ? h + 'h ' : '') + m + 'm']
      ];
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
