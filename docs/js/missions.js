/* COLOR PANIC: goals. One small engine (CP.Goals) drives both kinds of goals:
   - daily MISSIONS: three small goals per local day, scaled to the player's records (+1 mission star, +25 XP each)
   - WEEKLY challenges: three bigger goals per week (Monday to Sunday), each gives a weekly trophy 🏆, 150 XP and
     a power-up; trophies unlock exclusive styles.
   Goals are picked from the date (seeded) so they are the same for everyone, and progress either adds up over the
   period ('sum') or keeps the best single run ('max'). Practice and tutorial runs never count.
   Pure logic, tested in tests/logic.test.js. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  const round5 = x => Math.max(5, Math.round(x / 5) * 5);
  const round50 = x => Math.round(x / 50) * 50;

  CP.Goals = {
    // pick `count` different goal types for `seedText` and build them for a player with these stats
    make(seedText, templates, stats, count) {
      const rng = CP.seeded(CP.hashString(seedText));
      const types = CP.shuffle(rng, Object.keys(templates)).slice(0, count || 3);
      return types.map(type => {
        const m = { type, goal: templates[type].goal(stats), prog: 0, done: false };
        if (templates[type].pickMech) m.mech = templates[type].pickMech(stats, rng);
        return m;
      });
    },
    // apply one finished run; returns the goals finished now
    apply(list, templates, run) {
      const done = [];
      for (const m of list) {
        if (m.done || !templates[m.type]) continue;
        const t = templates[m.type];
        if (t.mode === 'sum') m.prog += t.add(run, m) || 0;
        else m.prog = Math.max(m.prog, t.val(run, m) || 0);
        if (m.prog >= m.goal) { m.prog = m.goal; m.done = true; done.push(m); }
      }
      return done;
    }
  };

  // rules the player has already met in a normal run (at least MATCH)
  const reachedRule = (s, rng) => {
    const reach = Math.max(5, s.bestStreak || 0);
    return CP.pick(rng, CP.MECH_ORDER.filter(id => id !== 'basic' && CP.MECHANICS[id].at <= reach));
  };

  // ----- daily missions -----
  const TEMPLATES = {
    games: { mode: 'sum', goal: () => 3, add: () => 1, text: m => CP.t('Play {n} games', { n: m.goal }) },
    correct: { mode: 'sum', goal: s => s.totalCorrect >= 200 ? 40 : s.totalCorrect >= 50 ? 30 : 20, add: r => r.correct, text: m => CP.t('Get {n} correct answers', { n: m.goal }) },
    streak: { mode: 'max', goal: s => Math.min(30, round5((s.bestStreak || 0) * 0.7)), val: r => r.bestStreak, text: m => CP.t('Reach a streak of {n} in one run', { n: m.goal }) },
    score: { mode: 'max', goal: s => Math.min(1500, Math.max(100, round50((s.bestScore || 0) * 0.6))), val: r => r.score, text: m => CP.t('Score {n} points in one run', { n: m.goal }) },
    rule: { mode: 'sum', goal: () => 3, pickMech: reachedRule, add: (r, m) => (r.mechs && r.mechs[m.mech]) || 0, text: m => CP.t('Solve {n} {rule} rounds', { n: m.goal, rule: CP.t(CP.MECHANICS[m.mech].title) }) },
    daily: { mode: 'sum', goal: () => 1, add: r => (r.dailyStar ? 1 : 0), text: () => CP.t("Earn today's daily star") }
  };

  CP.Missions = {
    TEMPLATES,
    make(key, stats) { return CP.Goals.make('colorpanic-missions-' + key, TEMPLATES, stats, 3); },
    // new missions when the date changed
    refresh(ms, key, stats) {
      if (ms.key !== key || !Array.isArray(ms.list) || ms.list.length !== 3) { ms.key = key; ms.list = this.make(key, stats); }
      return ms;
    },
    text(m) { return TEMPLATES[m.type].text(m); },
    // run = { score, bestStreak, correct, mechs: {reverse: 2, ...}, dailyStar: bool }. Returns the missions finished now.
    update(ms, run) { return CP.Goals.apply(ms.list, TEMPLATES, run); },
    doneCount(ms) { return (ms.list || []).filter(m => m.done).length; }
  };

  // ----- weekly challenges -----
  const WEEKLY = {
    games: { mode: 'sum', goal: () => 15, add: () => 1, text: m => CP.t('Play {n} games this week', { n: m.goal }) },
    correct: { mode: 'sum', goal: s => (s.totalCorrect || 0) >= 500 ? 250 : 150, add: r => r.correct, text: m => CP.t('Get {n} correct answers', { n: m.goal }) },
    bosses: { mode: 'sum', goal: () => 5, add: r => r.bosses || 0, text: m => CP.t('Beat {n} BOSS rounds', { n: m.goal }) },
    rush: { mode: 'max', goal: s => Math.min(2000, Math.max(250, round50((s.bestRush || 0) * 0.9))), val: r => (r.mode === 'rush' ? r.score : 0), text: m => CP.t('Score {n} in 60-SECOND RUSH', { n: m.goal }) },
    endless: { mode: 'max', goal: s => Math.min(4000, Math.max(300, round50((s.bestEndless || 0) * 0.9))), val: r => (r.mode === 'endless' ? r.score : 0), text: m => CP.t('Score {n} in one ENDLESS run', { n: m.goal }) },
    mystery: { mode: 'sum', goal: () => 40, add: r => (r.mode === 'mystery' ? r.correct : 0), text: m => CP.t('Solve {n} MYSTERY rounds', { n: m.goal }) },
    dailies: { mode: 'sum', goal: () => 3, add: r => (r.newDailyStar ? 1 : 0), text: m => CP.t('Earn {n} daily stars this week', { n: m.goal }) },
    streak: { mode: 'max', goal: s => Math.min(40, round5((s.bestStreak || 0) * 0.9 + 5)), val: r => r.bestStreak, text: m => CP.t('Reach a streak of {n}', { n: m.goal }) }
  };

  CP.Weekly = {
    TEMPLATES: WEEKLY,
    // the Monday of the local week, as YYYY-MM-DD
    key(d) {
      d = d || new Date();
      const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7), 12);
      return CP.Daily.key(monday);
    },
    make(key, stats) { return CP.Goals.make('colorpanic-weekly-' + key, WEEKLY, stats, 3); },
    refresh(ws, key, stats) {
      if (ws.key !== key || !Array.isArray(ws.list) || ws.list.length !== 3) { ws.key = key; ws.list = this.make(key, stats); }
      return ws;
    },
    text(m) { return WEEKLY[m.type].text(m); },
    // run = { mode, score, correct, bestStreak, bosses, newDailyStar }
    update(ws, run) { return CP.Goals.apply(ws.list, WEEKLY, run); },
    doneCount(ws) { return (ws.list || []).filter(m => m.done).length; },
    // days left this week including today
    daysLeft(d) { d = d || new Date(); return 7 - ((d.getDay() + 6) % 7); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
