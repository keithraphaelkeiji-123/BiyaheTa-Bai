/* COLOR PANIC: achievements. 20 badges in three tiers. Each one gives XP when unlocked (bronze 50, silver 100,
   gold 200), and the number of achievements unlocks the Retro Arcade world. Checked after every counted run and
   at start-up. Pure logic: check(data, ctx) only reads the save. Tested in tests/logic.test.js. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const a = (id, name, desc, icon, tier, ok) => ({ id, name, desc, icon, tier, ok });

  // ok(stats, data, ctx): ctx = { dayStreak }
  CP.ACHIEVEMENTS = [
    a('first_steps', 'First Steps', 'Play your first game', '🎮', 'bronze', s => s.games >= 1),
    a('warm_up', 'Warming Up', 'Score 100 in Classic', '🔥', 'bronze', s => s.bestScore >= 100),
    a('in_zone', 'In the Zone', 'Reach a streak of 10', '⚡', 'bronze', s => s.bestStreak >= 10),
    a('boss_slayer', 'Boss Slayer', 'Beat a BOSS round', '🐉', 'bronze', s => s.bossesBeaten >= 1),
    a('regular', 'Regular', 'Play 25 games', '📅', 'bronze', s => s.games >= 25),
    a('challenger', 'Challenger', 'Finish a challenge-code run', '🤝', 'bronze', s => s.codeRuns >= 1),
    a('ghostbuster', 'Ghostbuster', 'Beat your own ghost', '👻', 'bronze', s => s.ghostsBeaten >= 1),
    a('high_roller', 'High Roller', 'Score 500 in Classic', '💎', 'silver', s => s.bestScore >= 500),
    a('unstoppable', 'Unstoppable', 'Reach a streak of 25', '🚀', 'silver', s => s.bestStreak >= 25),
    a('rule_book', 'Rule Book', 'Meet all 8 rules', '📖', 'silver', (s, d) => (d.seenMech || []).length >= 8),
    a('sharp_eyes', 'Sharp Eyes', 'Get 1,000 correct answers', '👁️', 'silver', s => s.totalCorrect >= 1000),
    a('survivor', 'Survivor', 'Score 1,000 in Endless', '❤️', 'silver', s => s.bestEndless >= 1000),
    a('rush_hour', 'Rush Hour', 'Score 400 in 60-Second Rush', '⏱️', 'silver', s => s.bestRush >= 400),
    a('mystery_solver', 'Mystery Solver', 'Solve 20 rounds in one Mystery run', '❓', 'silver', s => s.bestMysteryCorrect >= 20),
    a('weekly_winner', 'Weekly Winner', 'Complete a weekly challenge', '🏆', 'silver', s => s.weeklyTrophies >= 1),
    a('dedicated', 'Dedicated', 'Play 100 games', '🏅', 'gold', s => s.games >= 100),
    a('color_master', 'Color Master', 'Score 1,500 in Classic', '👑', 'gold', s => s.bestScore >= 1500),
    a('untouchable', 'Untouchable', 'Reach a streak of 50', '🌟', 'gold', s => s.bestStreak >= 50),
    a('boss_hunter', 'Boss Hunter', 'Beat 25 BOSS rounds', '⚔️', 'gold', s => s.bossesBeaten >= 25),
    a('week_warrior', 'Week Warrior', 'Play the daily challenge 7 days in a row', '📆', 'gold', (s, d, ctx) => (ctx && ctx.dayStreak) >= 7)
  ];

  CP.Achievements = {
    get(id) { return CP.ACHIEVEMENTS.find(x => x.id === id); },
    xp(item) { return CP.XP.tier[item.tier]; },
    // newly reached achievements (adds them to data.achievements); returns the list of new ones
    check(data, ctx) {
      const got = data.achievements, out = [];
      for (const it of CP.ACHIEVEMENTS) {
        if (got.includes(it.id)) continue;
        let ok = false;
        try { ok = !!it.ok(data.stats, data, ctx || {}); } catch (e) { ok = false; }
        if (ok) { got.push(it.id); out.push(it); }
      }
      data.stats.achievements = got.length;
      return out;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
