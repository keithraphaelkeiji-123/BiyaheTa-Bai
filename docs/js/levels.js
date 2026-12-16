/* COLOR PANIC: player levels and XP. Pure logic, tested in tests/logic.test.js.
   XP comes from playing (correct answers, score, boss rounds, perfect answers) and from finishing things
   (achievements, missions, weekly goals, daily stars). Levels unlock worlds (see cosmetics.js) and each new
   level gives one power-up. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  CP.XP = { mission: 25, weekly: 150, dailyStar: 50, tier: { bronze: 50, silver: 100, gold: 200 } };

  CP.Levels = {
    // total XP needed to reach a level: L2 = 100, L3 = 300, L5 = 1000, L10 = 4500 ...
    xpFor(level) { return 50 * level * (level - 1); },
    level(xp) { let L = 1; while (this.xpFor(L + 1) <= xp) L++; return L; },
    progress(xp) {
      const level = this.level(xp), base = this.xpFor(level), next = this.xpFor(level + 1);
      return { level, cur: xp - base, need: next - base, frac: (xp - base) / (next - base) };
    },
    // XP for one run. run: { correct, score, bosses, perfects }
    runXP(run) { return run.correct * 2 + Math.floor(run.score / 25) + (run.bosses || 0) * 10 + (run.perfects || 0); },
    // the power-up given for reaching `level` (cycles through the three)
    reward(level) { return CP.POWER_ORDER[level % 3]; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
