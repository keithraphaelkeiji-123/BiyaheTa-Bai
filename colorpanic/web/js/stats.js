/* COLOR PANIC: statistics. Updates the saved stats at the end of a run and lays them out for the stats screen. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const time = sec => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return (h ? h + 'h ' : '') + m + 'm'; };

  CP.Stats = {
    // record a finished run; mode: 'normal' | 'endless' | 'rush' | 'mystery' | 'code' | 'daily'
    // (true / false still mean daily / normal, as in version 1).  Returns { newBest } for this mode.
    recordRun(stats, run, seconds, mode) {
      if (mode === true) mode = 'daily';
      if (!mode) mode = 'normal';
      const bestKey = { normal: 'bestScore', endless: 'bestEndless', rush: 'bestRush', mystery: 'bestMystery', daily: 'bestDaily' }[mode];
      const newBest = !!bestKey && mode !== 'daily' && run.score > (stats[bestKey] || 0);
      stats.games += 1;
      stats.totalScore += run.score;
      stats.totalCorrect += run.correct;
      stats.playSeconds += Math.round(seconds);
      if (bestKey && run.score > (stats[bestKey] || 0)) stats[bestKey] = run.score;
      if (run.bestStreak > stats.bestStreak) stats.bestStreak = run.bestStreak;
      if (mode === 'endless') stats.endlessGames = (stats.endlessGames || 0) + 1;
      if (mode === 'rush') stats.rushGames = (stats.rushGames || 0) + 1;
      if (mode === 'mystery') { stats.mysteryGames = (stats.mysteryGames || 0) + 1; stats.bestMysteryCorrect = Math.max(stats.bestMysteryCorrect || 0, run.correct); }
      if (mode === 'code') stats.codeRuns = (stats.codeRuns || 0) + 1;
      stats.bossesBeaten = (stats.bossesBeaten || 0) + (run.bosses || 0);
      stats.perfects = (stats.perfects || 0) + (run.perfects || 0);
      stats.powerupsUsed = (stats.powerupsUsed || 0) + (run.powerUsed || 0);
      return { newBest };
    },
    average(stats) { return stats.games ? Math.round(stats.totalScore / stats.games) : 0; },
    // the statistics screen, in sections
    sections(stats, extra) {
      extra = extra || {};
      const lv = CP.Levels ? CP.Levels.level(stats.xp || 0) : 1;
      return [
        { title: 'Overview', rows: [['Level', lv], ['Total XP', stats.xp || 0], ['Games played', stats.games], ['Play sessions', stats.sessions || 0],
          ['Time played', time(stats.playSeconds)], ['Average session', time(stats.sessions ? stats.playSeconds / stats.sessions : 0)]] },
        { title: 'Classic', rows: [['Best score', stats.bestScore], ['Average score', this.average(stats)], ['Best streak', stats.bestStreak], ['Correct answers', stats.totalCorrect]] },
        { title: 'Other modes', rows: [['Best Endless', stats.bestEndless || 0], ['Best Rush', stats.bestRush || 0], ['Best Mystery', stats.bestMystery || 0],
          ['Code runs', stats.codeRuns || 0]] },
        { title: 'Challenges', rows: [['Daily stars', stats.dailyStars], ['Daily streak', CP.t('{n} days', { n: extra.dayStreak || 0 })], ['Best daily challenge', stats.bestDaily],
          ['Mission stars', stats.missionStars || 0], ['Weekly trophies', stats.weeklyTrophies || 0], ['Challenges completed', (stats.dailyStars || 0) + (stats.missionStars || 0) + (stats.weeklyTrophies || 0)]] },
        { title: 'Trophies', rows: [['Achievements', (stats.achievements || 0) + '/' + (CP.ACHIEVEMENTS ? CP.ACHIEVEMENTS.length : 0)], ['Bosses beaten', stats.bossesBeaten || 0],
          ['Perfect answers', stats.perfects || 0], ['Ghosts beaten', stats.ghostsBeaten || 0], ['Power-ups used', stats.powerupsUsed || 0]] }
      ];
    },
    // all rows in one list (version 1 layout, kept for compatibility)
    rows(stats, dayStreak) { return [].concat(...this.sections(stats, { dayStreak }).map(s => s.rows)); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
