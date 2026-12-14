/* COLOR PANIC logic tests. Run: node colorpanic/tests/logic.test.js  (no packages needed) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = { console, Math, Date, JSON };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['config', 'rng', 'difficulty', 'challenge', 'scoring', 'storage', 'stats', 'daily', 'cosmetics'])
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

console.log('\n' + passed + ' tests passed' + (process.exitCode ? ', some FAILED' : ''));
