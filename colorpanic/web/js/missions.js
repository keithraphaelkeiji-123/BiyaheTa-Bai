/* COLOR PANIC: daily missions. Three small goals per local day, picked from the date (seeded) and scaled to the
   player's own records so they are reachable but not free. Each finished mission gives 1 mission star.
   Pure logic: the game reports each finished run with update(). Practice runs do not count. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  const round5 = x => Math.max(5, Math.round(x / 5) * 5);

  // Each template: how the goal is chosen, and whether progress adds up over the day ('sum') or is the best single run ('max').
  const TEMPLATES = {
    games: { mode: 'sum', goal: () => 3, text: m => 'Play ' + m.goal + ' games' },
    correct: { mode: 'sum', goal: s => s.totalCorrect >= 200 ? 40 : s.totalCorrect >= 50 ? 30 : 20, text: m => 'Get ' + m.goal + ' correct answers' },
    streak: { mode: 'max', goal: s => Math.min(30, round5((s.bestStreak || 0) * 0.7)), text: m => 'Reach a streak of ' + m.goal + ' in one run' },
    score: { mode: 'max', goal: s => Math.min(1500, Math.max(100, Math.round((s.bestScore || 0) * 0.6 / 50) * 50)), text: m => 'Score ' + m.goal + ' points in one run' },
    rule: { mode: 'sum', goal: () => 3, text: m => 'Solve ' + m.goal + ' ' + CP.MECHANICS[m.mech].title + ' rounds' },
    daily: { mode: 'sum', goal: () => 1, text: () => "Earn today's daily star" }
  };

  CP.Missions = {
    TEMPLATES,
    // the 3 missions for a date, for a player with these stats
    make(key, stats) {
      const rng = CP.seeded(CP.hashString('colorpanic-missions-' + key));
      const types = CP.shuffle(rng, Object.keys(TEMPLATES)).slice(0, 3);
      return types.map(type => {
        const m = { type, goal: TEMPLATES[type].goal(stats), prog: 0, done: false };
        if (type === 'rule') {
          // only rules the player has already reached in a normal run (at least MATCH)
          const reach = Math.max(5, stats.bestStreak || 0);
          const ok = CP.MECH_ORDER.filter(id => id !== 'basic' && CP.MECHANICS[id].at <= reach);
          m.mech = CP.pick(rng, ok);
        }
        return m;
      });
    },
    // new missions when the date changed
    refresh(ms, key, stats) {
      if (ms.key !== key || !Array.isArray(ms.list) || ms.list.length !== 3) { ms.key = key; ms.list = this.make(key, stats); }
      return ms;
    },
    text(m) { return TEMPLATES[m.type].text(m); },
    // run = { score, bestStreak, correct, mechs: {reverse: 2, ...}, dailyStar: bool }. Returns the missions finished now.
    update(ms, run) {
      const done = [];
      for (const m of ms.list) {
        if (m.done) continue;
        const add = { games: 1, correct: run.correct, rule: (run.mechs && run.mechs[m.mech]) || 0, daily: run.dailyStar ? 1 : 0 }[m.type];
        if (TEMPLATES[m.type].mode === 'sum') m.prog += add || 0;
        else m.prog = Math.max(m.prog, m.type === 'streak' ? run.bestStreak : run.score);
        if (m.prog >= m.goal) { m.prog = m.goal; m.done = true; done.push(m); }
      }
      return done;
    },
    doneCount(ms) { return (ms.list || []).filter(m => m.done).length; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
