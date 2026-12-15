/* COLOR PANIC logic tests. Run: node colorpanic/tests/logic.test.js  (no packages needed) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = { console, Math, Date, JSON };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['config', 'rng', 'difficulty', 'challenge', 'scoring', 'storage', 'stats', 'daily', 'cosmetics', 'progress', 'missions'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/js', f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
const CP = ctx.CP;
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; } };

console.log('COLOR PANIC logic tests');

test('every colour has a unique symbol and a known shape', () => {
  const syms = CP.COLORS.map(c => c.sym);
  assert.strictEqual(new Set(syms).size, syms.length);
  syms.forEach(s => assert.ok(CP.SYMBOLS[s], 'missing shape ' + s));
});

test('mechanics unlock in order and basic is first', () => {
  assert.strictEqual(JSON.stringify(CP.Difficulty.unlocked(0)), '["basic"]');
  assert.ok(CP.Difficulty.unlocked(10).includes('reverse'));
  assert.ok(!CP.Difficulty.unlocked(9).includes('reverse'));
  assert.strictEqual(CP.Difficulty.unlocked(100).length, CP.MECH_ORDER.length);
});

test('difficulty grows but stays fair (timer never under the minimum, tiles never shrink)', () => {
  let lastTiles = 0, lastTime = 99;
  for (let r = 0; r < 200; r++) {
    const t = CP.Difficulty.tiles(r), s = CP.Difficulty.baseTime(r);
    assert.ok(t >= lastTiles); assert.ok(s <= lastTime + 1e-9); assert.ok(s >= CP.TUNE.minTime);
    assert.ok(CP.Difficulty.paletteSize(r) <= CP.COLORS.length);
    lastTiles = t; lastTime = s;
  }
  assert.strictEqual(CP.Difficulty.tiles(0), 4);
});

test('5,000 generated challenges are all fair, for every mechanic and stage', () => {
  const rng = CP.seeded(42);
  for (let i = 0; i < 5000; i++) {
    const round = i % 90, mech = CP.Difficulty.unlocked(round)[i % CP.Difficulty.unlocked(round).length];
    const p = CP.Difficulty.params(round, rng, [], mech), ch = CP.Challenge.build(p, rng);
    assert.ok(CP.Challenge.isFair(ch), 'unfair ' + mech + ' at round ' + round + ': ' + JSON.stringify(ch));
    assert.strictEqual(ch.tiles.length, p.tiles);
    ch.tiles.forEach(c => assert.ok(p.palette.includes(c)));
  }
});

test('basic: only the named colour is correct', () => {
  const ch = { mech: 'basic', target: 'red', tiles: ['red', 'blue', 'green', 'yellow'] };
  assert.ok(CP.Challenge.isCorrect(ch, 'red', 0));
  assert.ok(!CP.Challenge.isCorrect(ch, 'blue', 0));
});

test('reverse: every colour except the named one is correct', () => {
  const ch = { mech: 'reverse', target: 'blue', tiles: ['blue', 'blue', 'green', 'red'] };
  assert.ok(!CP.Challenge.isCorrect(ch, 'blue', 0));
  assert.ok(CP.Challenge.isCorrect(ch, 'green', 0) && CP.Challenge.isCorrect(ch, 'red', 0));
});

test('switch: the old target counts before the switch, the new one after', () => {
  const ch = { mech: 'switch', target: 'red', target2: 'green', switchAt: 1.0, tiles: ['red', 'green', 'blue', 'yellow'] };
  assert.ok(CP.Challenge.isCorrect(ch, 'red', 0.5) && !CP.Challenge.isCorrect(ch, 'green', 0.5));
  assert.ok(CP.Challenge.isCorrect(ch, 'green', 1.2) && !CP.Challenge.isCorrect(ch, 'red', 1.2));
});

test('fake ink: the word decides, never the ink; the ink colour is on the board as a trap', () => {
  const rng = CP.seeded(7);
  for (let i = 0; i < 300; i++) {
    const ch = CP.Challenge.build(CP.Difficulty.params(20, rng, [], 'fake'), rng);
    assert.notStrictEqual(ch.ink, ch.target);
    assert.ok(!CP.Challenge.isCorrect(ch, ch.ink, 0));
    const d = CP.Challenge.describe(ch, 0);
    assert.strictEqual(d.main, CP.COLOR[ch.target].name);
  }
});

test('double: exactly two target tiles', () => {
  const rng = CP.seeded(9);
  for (let i = 0; i < 300; i++) { const ch = CP.Challenge.build(CP.Difficulty.params(25, rng, [], 'double'), rng); assert.strictEqual(ch.need, 2); assert.strictEqual(ch.tiles.filter(c => c === ch.target).length, 2); }
});

test('scoring: base + speed, streak multiplier steps every 5 and caps at 4x', () => {
  assert.strictEqual(CP.Scoring.multiplier(1), 1);
  assert.strictEqual(CP.Scoring.multiplier(4), 1);
  assert.strictEqual(CP.Scoring.multiplier(5), 1.5);
  assert.strictEqual(CP.Scoring.multiplier(10), 2);
  assert.strictEqual(CP.Scoring.multiplier(1000), 4);
  assert.strictEqual(CP.Scoring.points(1, 1, 'basic'), 20);
  assert.strictEqual(CP.Scoring.points(0, 1, 'basic'), 10);
  assert.strictEqual(CP.Scoring.points(0.5, 5, 'basic'), 23);   // (10 + 5) * 1.5 = 22.5 -> 23
  assert.strictEqual(CP.Scoring.points(0, 1, 'double'), 15);
});

test('streaks: count up, best streak kept, a miss resets', () => {
  const run = CP.Scoring.newRun();
  for (let i = 0; i < 7; i++) CP.Scoring.correct(run, 0.5, 'basic');
  assert.strictEqual(run.streak, 7); assert.strictEqual(run.bestStreak, 7); assert.strictEqual(run.correct, 7);
  CP.Scoring.miss(run);
  assert.strictEqual(run.streak, 0); assert.strictEqual(run.bestStreak, 7);
  assert.ok(run.score > 0);
});

test('statistics: games, totals, best score, average, best streak, best daily', () => {
  const s = CP.Storage.defaults().stats;
  assert.ok(CP.Stats.recordRun(s, { score: 120, correct: 8, bestStreak: 6 }, 30, false).newBest);
  assert.ok(!CP.Stats.recordRun(s, { score: 80, correct: 5, bestStreak: 9 }, 20, false).newBest);
  CP.Stats.recordRun(s, { score: 200, correct: 13, bestStreak: 4 }, 40, true);
  assert.strictEqual(s.games, 3); assert.strictEqual(s.bestScore, 120); assert.strictEqual(s.bestStreak, 9);
  assert.strictEqual(s.totalCorrect, 26); assert.strictEqual(CP.Stats.average(s), 133); assert.strictEqual(s.bestDaily, 200);
});

test('daily: local date key, same challenges for the same day, different on another day', () => {
  assert.strictEqual(CP.Daily.key(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.strictEqual(CP.Daily.key(new Date(2026, 0, 6, 0, 1)), '2026-01-06');
  const a = JSON.stringify(CP.Daily.challenges('2026-12-14')), b = JSON.stringify(CP.Daily.challenges('2026-12-14')), c = JSON.stringify(CP.Daily.challenges('2026-12-15'));
  assert.strictEqual(a, b); assert.notStrictEqual(a, c);
  CP.Daily.challenges('2026-12-14').forEach(ch => assert.ok(CP.Challenge.isFair(ch)));
  assert.strictEqual(CP.Daily.challenges('2026-12-14').length, CP.TUNE.dailyLength);
});

test('daily: the date change resets today, reward given once per day', () => {
  const d = CP.Storage.defaults().daily, s = CP.Storage.defaults().stats;
  CP.Daily.refresh(d, '2026-12-14');
  assert.ok(CP.Daily.finish(d, s, { score: 300, correct: 14 }).rewarded);
  assert.ok(!CP.Daily.finish(d, s, { score: 400, correct: 15 }).rewarded);
  assert.strictEqual(s.dailyStars, 1); assert.strictEqual(d.best, 400); assert.ok(d.played);
  CP.Daily.refresh(d, '2026-12-15');
  assert.ok(!d.played && !d.rewarded && d.best === 0);
  assert.ok(!CP.Daily.finish(d, s, { score: 50, correct: 3 }).rewarded);
});

test('storage: old or broken saves merge safely over defaults', () => {
  const store = {}; ctx.localStorage = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } };
  store['colorpanic.save'] = JSON.stringify({ stats: { bestScore: 999, games: 'oops' }, settings: { music: false } });
  const data = CP.Storage.load();
  assert.strictEqual(data.stats.bestScore, 999); assert.strictEqual(data.stats.games, 0); assert.strictEqual(data.settings.music, false); assert.strictEqual(data.settings.sfx, 0.8);
  store['colorpanic.save'] = '{broken';
  assert.strictEqual(CP.Storage.load().stats.bestScore, 0);
});

test('cosmetics: unlock from stats, announced once, selection falls back when locked', () => {
  const s = CP.Storage.defaults().stats, cos = CP.Storage.defaults().cosmetics;
  assert.strictEqual(CP.Cosmetics.newlyUnlocked(s, cos).length, 0);
  s.bestScore = 650; s.games = 6;
  const got = CP.Cosmetics.newlyUnlocked(s, cos).map(x => x.name);
  assert.ok(got.includes('Synthwave') && got.includes('Bubble') && got.includes('Soft Chimes'));
  assert.strictEqual(CP.Cosmetics.newlyUnlocked(s, cos).length, 0);
  cos.theme = 'void'; CP.Cosmetics.sanitize(s, cos); assert.strictEqual(cos.theme, 'midnight');
});

test('progress: next unlock is the closest locked style, with a readable hint', () => {
  const s = CP.Storage.defaults().stats;
  s.games = 4; // Soft Chimes needs 5 games: 80% of the way
  let n = CP.Progress.nextUnlock(s);
  assert.strictEqual(n.name, 'Soft Chimes'); assert.strictEqual(n.text, '1 more game'); assert.ok(Math.abs(n.frac - 0.8) < 1e-9);
  s.games = 5; s.bestScore = 290;
  n = CP.Progress.nextUnlock(s);
  assert.strictEqual(n.name, 'Synthwave'); assert.strictEqual(n.text, 'Score 300 in one run (10 to go)');
  // everything unlocked -> null
  Object.assign(s, { bestScore: 5000, games: 100, bestStreak: 50, totalCorrect: 1000, dailyStars: 10, missionStars: 50 });
  assert.strictEqual(CP.Progress.nextUnlock(s), null);
});

test('progress: near-best message only when close and below the best', () => {
  assert.strictEqual(CP.Progress.nearBest(380, 400), 'So close! Only 20 points from your best.');
  assert.strictEqual(CP.Progress.nearBest(100, 400), null);
  assert.strictEqual(CP.Progress.nearBest(400, 400), null);
  assert.strictEqual(CP.Progress.nearBest(10, 12), null);
  assert.strictEqual(CP.Progress.nearBest(50, 0), null);
});

test('missions: 3 different missions per day, same for the same day, scaled to the player', () => {
  const s = CP.Storage.defaults().stats;
  const a = CP.Missions.make('2026-12-15', s), b = CP.Missions.make('2026-12-15', s);
  assert.strictEqual(JSON.stringify(a), JSON.stringify(b));
  assert.strictEqual(new Set(a.map(m => m.type)).size, 3);
  let differs = false;
  for (let d = 1; d <= 9; d++) if (JSON.stringify(CP.Missions.make('2026-12-0' + d, s)) !== JSON.stringify(a)) differs = true;
  assert.ok(differs, 'missions change between days');
  // a beginner never gets a rule they have not reached, and goals start small
  for (let d = 1; d <= 28; d++) for (const m of CP.Missions.make('2026-02-' + String(d).padStart(2, '0'), s)) {
    if (m.type === 'rule') assert.strictEqual(m.mech, 'match');
    if (m.type === 'streak') assert.strictEqual(m.goal, 5);
    if (m.type === 'score') assert.strictEqual(m.goal, 100);
    assert.ok(CP.Missions.text(m).length > 5);
  }
  const pro = Object.assign(CP.Storage.defaults().stats, { bestStreak: 40, bestScore: 2000, totalCorrect: 900 });
  for (let d = 1; d <= 28; d++) for (const m of CP.Missions.make('2026-03-' + String(d).padStart(2, '0'), pro)) {
    if (m.type === 'streak') assert.strictEqual(m.goal, 30);
    if (m.type === 'score') assert.strictEqual(m.goal, 1200);
    if (m.type === 'correct') assert.strictEqual(m.goal, 40);
  }
});

test('missions: progress adds up or keeps the best run, finishes once, resets the next day', () => {
  const s = CP.Storage.defaults().stats;
  const ms = { key: '', list: [] };
  CP.Missions.refresh(ms, '2026-12-15', s);
  ms.list = [{ type: 'games', goal: 3, prog: 0, done: false }, { type: 'streak', goal: 5, prog: 0, done: false }, { type: 'rule', mech: 'reverse', goal: 3, prog: 0, done: false }];
  let done = CP.Missions.update(ms, { score: 50, bestStreak: 4, correct: 4, mechs: { reverse: 2 } });
  assert.strictEqual(done.length, 0); assert.strictEqual(ms.list[1].prog, 4); assert.strictEqual(ms.list[2].prog, 2);
  done = CP.Missions.update(ms, { score: 20, bestStreak: 2, correct: 2, mechs: {} });
  assert.strictEqual(ms.list[1].prog, 4, 'a worse run does not lower the best');
  done = CP.Missions.update(ms, { score: 90, bestStreak: 7, correct: 7, mechs: { reverse: 1 } });
  assert.strictEqual(done.length, 3); assert.strictEqual(CP.Missions.doneCount(ms), 3);
  assert.strictEqual(CP.Missions.update(ms, { score: 900, bestStreak: 70, correct: 70, mechs: { reverse: 9 } }).length, 0, 'no double reward');
  CP.Missions.refresh(ms, '2026-12-15', s); assert.strictEqual(CP.Missions.doneCount(ms), 3, 'same day keeps progress');
  CP.Missions.refresh(ms, '2026-12-16', s); assert.strictEqual(CP.Missions.doneCount(ms), 0, 'next day is fresh');
});

test('daily streak: week, month ends, streak survives until you miss a whole day', () => {
  assert.strictEqual(CP.Daily.addDays('2026-03-01', -1), '2026-02-28');
  assert.strictEqual(CP.Daily.addDays('2026-12-31', 1), '2027-01-01');
  assert.strictEqual(CP.Daily.addDays('2026-03-29', 1), '2026-03-30'); // daylight-saving week in Europe
  assert.strictEqual(JSON.stringify(CP.Daily.week('2026-12-02')), JSON.stringify(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']));
  const days = [];
  ['2026-12-10', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-13'].forEach(k => CP.Daily.markPlayed(days, k));
  assert.strictEqual(days.length, 4);
  assert.strictEqual(CP.Daily.streak(days, '2026-12-14'), 3);
  assert.strictEqual(CP.Daily.streak(days, '2026-12-15'), 3, 'not played yet today: streak still alive');
  assert.strictEqual(CP.Daily.streak(days, '2026-12-16'), 0, 'missed a whole day');
  for (let i = 0; i < 80; i++) CP.Daily.markPlayed(days, CP.Daily.addDays('2027-01-01', i));
  assert.strictEqual(days.length, 60);
});

console.log('\n' + passed + ' tests passed' + (process.exitCode ? ', some FAILED' : ''));
