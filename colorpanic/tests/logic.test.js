/* COLOR PANIC logic tests. Run: node colorpanic/tests/logic.test.js  (no packages needed) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = { console, Math, Date, JSON, TextEncoder, TextDecoder, btoa, atob, Uint8Array };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['config', 'i18n', 'rng', 'difficulty', 'challenge', 'scoring', 'storage', 'stats', 'daily', 'cosmetics', 'progress', 'missions', 'codes', 'powerups', 'levels', 'records', 'achievements', 'features', 'backup'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/js', f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
const CP = ctx.CP;
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; } };

console.log('COLOR PANIC logic tests');
// compare values made inside the game's sandbox (arrays from another realm) by their JSON
const same = (a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);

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
  Object.assign(s, { bestScore: 5000, games: 100, bestStreak: 50, totalCorrect: 1000, dailyStars: 10, missionStars: 50, level: 20, achievements: 20, weeklyTrophies: 10 });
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

// ======================= 2.0 =======================
test('balance: the timer shrinks smoothly, bigger boards get more time, new rules get extra time, never unfair', () => {
  const D = CP.Difficulty, T = CP.TUNE;
  assert.ok(D.baseTime(0) === T.startTime);
  assert.ok(D.baseTime(30) > D.baseTime(60) && D.baseTime(60) > T.minTime && D.baseTime(500) >= T.minTime);
  assert.ok(D.baseTime(200, true) < D.baseTime(200) && D.baseTime(10000, true) >= T.endlessMinTime, 'endless goes lower, never below its floor');
  const rng = CP.seeded(7);
  for (let r = 0; r < 120; r++) for (const m of CP.Difficulty.unlocked(r)) {
    const p = D.params(r, rng, [], m);
    // at least ~0.11 s per tile plus the base reading time: big boards are never impossible
    assert.ok(p.time >= T.minTime + D.searchTime(p.tiles) - 1e-9, 'round ' + r + ' ' + m);
  }
  assert.ok(D.params(10, rng, [], 'reverse').time > D.params(14, rng, [], 'reverse').time - 0.01, 'learning bonus right after unlock');
  assert.ok(D.isBoss(10) && D.isBoss(20) && !D.isBoss(0) && !D.isBoss(15));
  assert.ok(D.isBreather(11) && !D.isBreather(1) && !D.isBreather(12));
});

test('combined rules: 20,000 Mystery and boss challenges are all fair and solvable', () => {
  const rng = CP.seeded(2024), seenCombos = new Set();
  for (let i = 0; i < 20000; i++) {
    const round = i % 80;
    const p = i % 4 === 0 ? CP.Difficulty.bossParams(Math.max(10, round), rng) : CP.Difficulty.mysteryParams(round, rng, []);
    const ch = CP.Challenge.build(p, rng);
    assert.ok(CP.Challenge.isFair(ch), 'unfair: ' + JSON.stringify(ch));
    assert.ok(CP.Challenge.correctCount(ch, 0) >= 1);
    if (ch.ink !== undefined) { assert.ok(ch.tiles.includes(ch.ink)); assert.notStrictEqual(ch.ink, ch.target); assert.notStrictEqual(ch.ink, ch.target2); }
    if ((ch.mods || []).includes('moving')) assert.ok(ch.moveEvery > 0);
    const d = CP.Challenge.describe(ch, 0, 'play');
    if ((ch.mods || []).includes('fake') && d.main !== '?') { assert.strictEqual(d.ink, ch.ink); assert.ok(d.sub.startsWith('READ THE WORD')); }
    seenCombos.add(CP.Challenge.title(ch));
    assert.ok(p.time >= CP.TUNE.minTime);
  }
  assert.ok(seenCombos.size >= 20, 'variety: ' + seenCombos.size + ' different rule mixes');
  assert.ok([...seenCombos].some(t => t.split(' + ').length === 3), 'some rounds mix three rules');
});

test('mystery: starts mild, grows harder', () => {
  const rng = CP.seeded(5);
  const early = Array.from({ length: 300 }, () => CP.Difficulty.mysteryParams(2, rng, []));
  const late = Array.from({ length: 300 }, () => CP.Difficulty.mysteryParams(30, rng, []));
  const avg = (a, f) => a.reduce((x, p) => x + f(p), 0) / a.length;
  assert.ok(avg(early, p => p.mods.length) < avg(late, p => p.mods.length));
  assert.ok(early.every(p => p.mods.length <= 1 && p.tiles === 4));
  assert.ok(avg(late, p => p.tiles) > 4);
});

test('boss rounds: bigger board, only rules already met, double points', () => {
  const rng = CP.seeded(9);
  for (let i = 0; i < 300; i++) {
    const p = CP.Difficulty.bossParams(10, rng);
    assert.ok(p.boss && p.tiles >= CP.Difficulty.tiles(10));
    assert.ok(CP.MECHANICS[p.mech].at <= 10);
    p.mods.forEach(m => assert.ok(CP.MECHANICS[m].at <= 10, 'mod ' + m + ' not unlocked yet at 10'));
  }
  assert.strictEqual(CP.Scoring.points(1, 1, 'basic', { boss: true }), 40);
  assert.strictEqual(CP.Scoring.points(0, 1, 'basic', { mods: 2 }), 16);
});

test('challenge codes: valid format, typo check, parse from a pasted message, deterministic sequence', () => {
  const C = CP.Codes;
  const codes = new Set(), rnd = CP.seeded(77), r32 = () => Math.floor(rnd() * 4294967296);
  for (let i = 0; i < 300; i++) {
    const c = C.create([r32(), r32(), r32(), r32(), r32()]);
    assert.ok(C.valid(c), c); codes.add(c);
    same(JSON.stringify(C.parse(C.shareText(c, 640))), JSON.stringify({ code: c, score: 640 }));
    assert.strictEqual(C.parse(c.toLowerCase()).code, c);
    // a one-letter typo is caught most of the time
  }
  assert.ok(codes.size > 280);
  let caught = 0;
  for (const c of [...codes].slice(0, 100)) { const bad = (c[0] === 'A' ? 'B' : 'A') + c.slice(1); if (!C.valid(bad)) caught++; }
  assert.strictEqual(caught, 100, 'every single-character typo is caught: ' + caught);
  // every position counts: changing any one character breaks the check
  const base = C.create([11, 22, 33, 44, 55]);
  for (let pos = 0; pos < 6; pos++) for (const ch of C.ABC) { if (ch === base[pos]) continue; assert.ok(!C.valid(base.slice(0, pos) + ch + base.slice(pos + 1)), 'pos ' + pos); }
  assert.strictEqual(C.parse('hello'), null);
  const code = C.create([1, 2, 3, 4, 5]);
  const a = JSON.stringify(C.challenges(code)), b = JSON.stringify(C.challenges(code));
  assert.strictEqual(a, b, 'same code, same challenges');
  assert.notStrictEqual(a, JSON.stringify(C.challenges(C.create([5, 4, 3, 2, 1]))));
  const list = C.challenges(code);
  assert.strictEqual(list.length, CP.TUNE.codeLength);
  list.forEach(ch => assert.ok(CP.Challenge.isFair(ch)));
  assert.ok(list[list.length - 1].tiles.length > list[0].tiles.length, 'gets harder');
});

test('challenge codes: score comparison and history', () => {
  const C = CP.Codes;
  assert.strictEqual(C.compare(500, 400).result, 'win'); assert.ok(C.compare(500, 400).text.includes('by 100'));
  assert.strictEqual(C.compare(300, 400).result, 'lose'); assert.strictEqual(C.compare(400, 400).result, 'tie');
  assert.strictEqual(C.compare(400, null).result, 'none');
  const store = {};
  C.remember(store, 'AAAAAA', 300, 500); C.remember(store, 'AAAAAA', 200, null);
  assert.strictEqual(store.AAAAAA.best, 300); assert.strictEqual(store.AAAAAA.friend, 500);
  for (let i = 0; i < 30; i++) C.remember(store, 'C' + i, 1, null);
  assert.ok(Object.keys(store).length <= 20);
});

test('daily challenge still uses the shared sequence and stays deterministic', () => {
  const a = JSON.stringify(CP.Daily.challenges('2027-01-01'));
  assert.strictEqual(a, JSON.stringify(CP.Sequence.build('colorpanic-daily-2027-01-01', CP.TUNE.dailyLength, () => CP.TUNE.dailyRound)));
});

test('power-ups: once per run, cap of 5, not in daily or code runs, hint never gives the answer away', () => {
  const P = CP.Power, inv = { freeze: 1, chance: 0, hint: 2 }, used = P.newRun();
  assert.ok(P.use(inv, used, 'freeze', 'normal')); assert.strictEqual(inv.freeze, 0);
  assert.ok(!P.use(inv, used, 'freeze', 'normal'), 'once per run');
  assert.ok(!P.use(inv, used, 'chance', 'normal'), 'none held');
  assert.ok(!P.use(inv, P.newRun(), 'hint', 'daily') && !P.use(inv, P.newRun(), 'hint', 'code') && !P.use(inv, P.newRun(), 'hint', 'practice'));
  inv.chance = 1; assert.ok(P.use(inv, used, 'chance', 'endless') && used.armed);
  for (let i = 0; i < 10; i++) P.grant(inv, 'hint');
  assert.strictEqual(inv.hint, CP.TUNE.powerCap);
  assert.strictEqual(P.leastHeld({ freeze: 3, chance: 1, hint: 2 }), 'chance');
  const rng = CP.seeded(3);
  for (let i = 0; i < 3000; i++) {
    const ch = CP.Challenge.build(CP.Difficulty.mysteryParams(i % 60, rng, []), rng);
    const dim = P.hintTiles(ch, 0, rng);
    const left = ch.tiles.map((c, k) => k).filter(k => !dim.includes(k));
    assert.ok(left.some(k => !CP.Challenge.isCorrect(ch, ch.tiles[k], 0)), 'a wrong tile stays');
    assert.ok(left.filter(k => CP.Challenge.isCorrect(ch, ch.tiles[k], 0)).length === CP.Challenge.correctCount(ch, 0), 'no right tile dimmed');
  }
});

test('levels and XP', () => {
  const L = CP.Levels;
  assert.strictEqual(L.level(0), 1); assert.strictEqual(L.level(99), 1); assert.strictEqual(L.level(100), 2); assert.strictEqual(L.level(300), 3);
  assert.strictEqual(L.xpFor(12), 6600);
  const p = L.progress(200); assert.strictEqual(p.level, 2); assert.strictEqual(p.cur, 100); assert.strictEqual(p.need, 200);
  assert.strictEqual(L.runXP({ correct: 10, score: 300, bosses: 1, perfects: 4 }), 20 + 12 + 10 + 4);
  assert.ok(CP.POWER_ORDER.includes(L.reward(2)));
});

test('records (local leaderboard): top 10 per mode, ranks, ties; leaderboard has no online provider', () => {
  const scores = { normal: [], endless: [], rush: [], mystery: [], daily: [] };
  for (let i = 1; i <= 12; i++) CP.Records.add(scores, 'normal', { s: i * 10, c: i, t: i, k: '' });
  assert.strictEqual(scores.normal.length, 10); assert.strictEqual(scores.normal[0].s, 120);
  assert.strictEqual(CP.Records.add(scores, 'normal', { s: 5, c: 1, t: 99, k: '' }), 0);
  assert.strictEqual(CP.Records.add(scores, 'normal', { s: 115, c: 1, t: 99, k: '' }), 2);
  assert.strictEqual(CP.Records.add(scores, 'code', { s: 10 }), 0, 'code runs are compared per code, not ranked');
  assert.strictEqual(CP.Leaderboard.online(), false);
  assert.strictEqual(CP.Leaderboard.submit(scores, 'rush', { s: 300, c: 20, t: 1, k: '' }), 1);
});

test('ghost: score at a moment, only a better run replaces it, long runs are shortened', () => {
  const ghosts = {};
  assert.ok(CP.Ghost.save(ghosts, 'normal', 100, [[1, 20], [2.5, 50], [4, 100]]));
  assert.strictEqual(CP.Ghost.scoreAt(ghosts.normal, 0.5), 0); assert.strictEqual(CP.Ghost.scoreAt(ghosts.normal, 3), 50); assert.strictEqual(CP.Ghost.scoreAt(ghosts.normal, 9), 100);
  assert.ok(!CP.Ghost.save(ghosts, 'normal', 90, [[1, 90]]));
  const long = Array.from({ length: 1500 }, (_, i) => [i, i * 3]);
  assert.ok(CP.Ghost.save(ghosts, 'normal', 4497, long));
  assert.ok(ghosts.normal.pts.length <= 600); assert.strictEqual(ghosts.normal.pts[ghosts.normal.pts.length - 1][1], 4497);
});

test('achievements: 20, unlocked once, give XP, counted for the Retro Arcade world', () => {
  assert.ok(CP.ACHIEVEMENTS.length >= 20);
  assert.strictEqual(new Set(CP.ACHIEVEMENTS.map(a => a.id)).size, CP.ACHIEVEMENTS.length);
  const d = CP.Storage.defaults();
  assert.strictEqual(CP.Achievements.check(d, {}).length, 0);
  Object.assign(d.stats, { games: 1, bestScore: 120, bestStreak: 12, bossesBeaten: 1 });
  const got = CP.Achievements.check(d, {}).map(a => a.id);
  same(got.sort(), ['boss_slayer', 'first_steps', 'in_zone', 'warm_up']);
  assert.strictEqual(CP.Achievements.check(d, {}).length, 0, 'only once');
  assert.strictEqual(d.stats.achievements, 4);
  assert.ok(CP.Achievements.check(d, { dayStreak: 7 }).some(a => a.id === 'week_warrior'));
  assert.strictEqual(CP.Achievements.xp(CP.Achievements.get('color_master')), 200);
});

test('weekly challenges: week key (Monday), 3 goals, progress, reset next week', () => {
  assert.strictEqual(CP.Weekly.key(new Date(2026, 11, 14, 9)), '2026-12-14'); // a Monday
  assert.strictEqual(CP.Weekly.key(new Date(2026, 11, 20, 23)), '2026-12-14'); // Sunday, same week
  assert.strictEqual(CP.Weekly.key(new Date(2026, 11, 21, 0, 5)), '2026-12-21');
  assert.strictEqual(CP.Weekly.daysLeft(new Date(2026, 11, 14)), 7); assert.strictEqual(CP.Weekly.daysLeft(new Date(2026, 11, 20)), 1);
  const s = CP.Storage.defaults().stats, ws = { key: '', list: [] };
  CP.Weekly.refresh(ws, '2026-12-14', s);
  assert.strictEqual(ws.list.length, 3); assert.strictEqual(new Set(ws.list.map(m => m.type)).size, 3);
  ws.list = [{ type: 'bosses', goal: 2, prog: 0, done: false }, { type: 'rush', goal: 250, prog: 0, done: false }, { type: 'mystery', goal: 5, prog: 0, done: false }];
  CP.Weekly.update(ws, { mode: 'normal', score: 900, correct: 30, bestStreak: 30, bosses: 1 });
  assert.strictEqual(ws.list[1].prog, 0, 'a Classic score does not count for Rush');
  const done = CP.Weekly.update(ws, { mode: 'rush', score: 260, correct: 6, bestStreak: 6, bosses: 1 });
  same(done.map(m => m.type).sort(), ['bosses', 'rush']);
  CP.Weekly.update(ws, { mode: 'mystery', score: 100, correct: 5, bestStreak: 5, bosses: 0 });
  assert.strictEqual(CP.Weekly.doneCount(ws), 3);
  CP.Weekly.refresh(ws, '2026-12-21', s); assert.strictEqual(CP.Weekly.doneCount(ws), 0);
});

test('worlds: 5 main worlds unlock by level, bonus worlds and weekly-exclusive styles', () => {
  const worlds = CP.COSMETICS.theme.filter(t => t.world).sort((a, b) => a.world - b.world);
  same(worlds.map(w => w.name), ['Neon City', 'Galaxy', 'Lava', 'Ocean', 'Digital Dimension']);
  const s = CP.Storage.defaults().stats;
  same(worlds.filter(w => w.ok(s)).map(w => w.id), ['midnight']);
  s.level = 6; same(worlds.filter(w => w.ok(s)).map(w => w.id), ['midnight', 'galaxy', 'lava']);
  assert.ok(CP.COSMETICS.tiles.find(t => t.id === 'gem').exclusive);
  s.weeklyTrophies = 6; assert.ok(CP.Cosmetics.isUnlocked('particles', 'fireworks', s) && CP.Cosmetics.isUnlocked('theme', 'minimal', s));
});

test('statistics: expanded sections and per-mode bests', () => {
  const s = CP.Storage.defaults().stats;
  CP.Stats.recordRun(s, { score: 300, correct: 20, bestStreak: 20, bosses: 2, perfects: 5 }, 60, 'endless');
  CP.Stats.recordRun(s, { score: 200, correct: 12, bestStreak: 8 }, 60, 'rush');
  CP.Stats.recordRun(s, { score: 150, correct: 22, bestStreak: 9 }, 60, 'mystery');
  assert.ok(CP.Stats.recordRun(s, { score: 90, correct: 9, bestStreak: 9 }, 30, 'normal').newBest);
  CP.Stats.recordRun(s, { score: 40, correct: 3, bestStreak: 3 }, 30, 'code');
  assert.strictEqual(s.bestScore, 90); assert.strictEqual(s.bestEndless, 300); assert.strictEqual(s.bestRush, 200); assert.strictEqual(s.bestMystery, 150);
  assert.strictEqual(s.bestMysteryCorrect, 22); assert.strictEqual(s.bossesBeaten, 2); assert.strictEqual(s.codeRuns, 1); assert.strictEqual(s.games, 5);
  const secs = CP.Stats.sections(s, { dayStreak: 2 });
  same(secs.map(x => x.title), ['Overview', 'Classic', 'Other modes', 'Challenges', 'Trophies']);
  assert.ok(CP.Stats.rows(s, 2).length >= 20);
});

test('storage: 2.0 data survives a reload and bad values are cleaned', () => {
  const store = {}; ctx.localStorage = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } };
  store['colorpanic.save'] = JSON.stringify({
    power: { freeze: 99, chance: -2, hint: 'x', evil: 3 }, achievements: ['first_steps', 'nope', 'first_steps'],
    ghosts: { normal: { score: 50, pts: [[1, 50], 'bad'] }, hacked: { score: 1, pts: [[1, 1]] } },
    codes: { [CP.Codes.create([1, 2, 3, 4, 5])]: { best: 10, friend: 20, at: 1 }, NOTACODE: { best: 1 } },
    scores: { normal: [{ s: 50, c: 5, t: 1, k: '2026-12-15' }, { s: '<b>' }] }, stats: { xp: 350 }
  });
  const d = CP.Storage.load();
  same(d.power, { freeze: 5, chance: 0, hint: 1 }, 'too many capped, negative -> 0, not a number -> the starting 1');
  same(JSON.stringify(d.achievements), '["first_steps"]');
  same(Object.keys(d.ghosts), ['normal']); assert.strictEqual(d.ghosts.normal.pts.length, 1);
  assert.strictEqual(Object.keys(d.codes).length, 1);
  assert.strictEqual(d.scores.normal.length, 1); assert.strictEqual(d.stats.level, 3);
});

// ======================= 2.1 =======================
test('features open step by step: 1 game, 3 games, level 3; experienced saves keep everything', () => {
  const d = CP.Storage.defaults();
  const open = () => Object.keys(CP.FEATURES).filter(id => CP.Features.has(id, d));
  same(open(), []);
  assert.strictEqual(CP.Features.need('modes', d), 'Play 3 more games to unlock');
  d.stats.games = 1; same(open(), ['daily', 'challenges', 'style', 'trophies']);
  same(CP.Features.newlyOpen(d), ['daily', 'challenges', 'style', 'trophies']);
  same(CP.Features.newlyOpen(d), [], 'announced once');
  d.stats.games = 3; assert.ok(CP.Features.has('modes', d) && CP.Features.has('power', d) && !CP.Features.has('mystery', d));
  assert.strictEqual(CP.Features.need('mystery', d), 'Reach level 3 to unlock');
  d.stats.level = 3; assert.ok(CP.Features.has('mystery', d) && CP.Features.has('code', d) && CP.Features.has('worlds', d));
  const old = CP.Storage.defaults(); Object.assign(old.stats, { games: 40, level: 5 });
  CP.Features.grandfather(old);
  assert.ok(old.allUnlocked); same(CP.Features.newlyOpen(old), [], 'no flood of NEW messages for experienced players');
});

test('translation: English stays as written, Filipino and Cebuano switch, missing text falls back to English', () => {
  CP.lang = 'en'; assert.strictEqual(CP.t('TAP {c}', { c: 'RED' }), 'TAP RED');
  CP.lang = 'fil'; assert.strictEqual(CP.t('TAP {c}', { c: CP.t('RED') }), 'PINDUTIN ANG PULA'); assert.strictEqual(CP.t('PLAY'), 'LARO');
  assert.strictEqual(CP.t('Some text nobody translated'), 'Some text nobody translated');
  CP.lang = 'ceb'; assert.strictEqual(CP.t('NOT {c}', { c: CP.t('YELLOW') }), 'DILI DALAG');
  const ch = { mech: 'fake', target: 'green', ink: 'red', tiles: ['red', 'green'], mods: [] };
  assert.strictEqual(CP.Challenge.describe(ch, 0, 'play').main, 'BERDE');
  CP.lang = 'en';
  assert.strictEqual(CP.I18N.resolve('fil'), 'fil'); assert.strictEqual(CP.I18N.resolve('en'), 'en');
});

test('translation coverage: every rule, mode, colour, instruction, goal, achievement and screen text has Filipino and Cebuano', () => {
  const missing = [];
  const need = t => { for (const l of ['fil', 'ceb']) if (!Object.prototype.hasOwnProperty.call(CP.DICT[l], t)) missing.push(l + ': ' + t); };
  CP.COLORS.forEach(c => need(c.name));
  Object.values(CP.MECHANICS).forEach(m => { need(m.title); need(m.help); });
  Object.values(CP.MODS).forEach(m => need(m.title));
  ['normal', 'endless', 'rush', 'mystery', 'code'].forEach(m => { need(CP.MODES[m].name); need(CP.MODES[m].desc); });
  Object.values(CP.POWERUPS).forEach(p => { need(p.name); need(p.help); });
  CP.ACHIEVEMENTS.forEach(a => { need(a.name); need(a.desc); });
  Object.values(CP.FEATURES).forEach(f => need(f.name));
  ['TAP {c}', 'NOT {c}', 'BOTH {c}', 'TAP THIS COLOR', 'TAP ANY OTHER COLOR', 'TAP THE WORD, NOT THE INK', 'TAP 2 TILES', 'WAIT FOR IT...', 'SWITCHED!', 'FOLLOW IT!',
   'REMEMBER THIS COLOR', 'TAP THE COLOR YOU SAW', 'READ THE WORD'].forEach(need);
  // every goal text template
  // the goal texts: read the template each one passes to CP.t
  for (const T of [CP.Missions.TEMPLATES, CP.Weekly.TEMPLATES]) for (const k in T) {
    const src = T[k].text.toString().match(/CP\.t\((['"])(.*?)\1/);
    if (src) need(src[2]);
  }
  // every text in the page itself
  const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8').replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, '');
  const texts = [...html.matchAll(/>([^<>]+)</g)].map(m => m[1].trim()).filter(t => t && /[A-Za-z]{2}/.test(t) && !/^COLOR PANIC$/.test(t) && !/^(BEST 0|STREAK 0|0\/100 XP|LV 1|x1|0\/3 done|0 unlocked|New challenge|0 day streak)$/.test(t));
  texts.forEach(need);
  assert.strictEqual(missing.length, 0, 'missing translations:\n' + missing.join('\n'));
});

// ---------- backup codes (2.3) ----------
function sampleSave() {
  const d = CP.Storage.defaults();
  d.firstRun = false; d.stats.games = 42; d.stats.bestScore = 1234; d.stats.xp = 900; d.stats.level = CP.Levels.level(900);
  d.settings.lang = 'fil'; d.settings.symbols = true; d.achievements = [CP.ACHIEVEMENTS[0].id];
  d.scores.normal = [{ s: 1234, c: 40, t: 1700000000000, k: '2026-12-01' }];
  d.ghosts = { normal: { score: 1234, pts: [[1, 10], [2, 30]] } };
  return CP.Storage.clean(d);
}
// re-sign a hand-made payload, like an attacker could
function forge(obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let h = 0x811c9dc5; for (let i = 0; i < body.length; i++) { h ^= body.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return 'CPSAVE1.' + body + '.' + ('0000000' + h.toString(16)).slice(-8);
}

test('backup: a code restores the same progress and settings (ghost runs left out)', () => {
  const d = sampleSave(), code = CP.Backup.make(d);
  assert.ok(/^CPSAVE1\.[A-Za-z0-9_-]+\.[0-9a-f]{8}$/.test(code), code.slice(0, 40));
  const r = CP.Backup.read(code);
  assert.ok(r.ok, r.reason);
  same(r.data.stats, d.stats); same(r.data.scores, d.scores); same(r.data.achievements, d.achievements);
  assert.strictEqual(r.data.settings.lang, 'fil'); assert.strictEqual(r.data.settings.symbols, true);
  same(r.data.ghosts, {}); assert.strictEqual(r.data.firstRun, false);
  assert.ok(code.length < 6000, 'code length ' + code.length);
});

test('backup: works when pasted from an email (line breaks, spaces, text around it, invisible characters)', () => {
  const code = CP.Backup.make(sampleSave());
  const wrapped = 'Keep this email.\n\n' + code.match(/.{1,38}/g).join('\r\n ') + '­​\n-- \nSent from my phone';
  const r = CP.Backup.read(wrapped);
  assert.ok(r.ok, r.reason); assert.strictEqual(r.data.stats.bestScore, 1234);
});

test('backup: empty, foreign, changed and cut-off codes are refused with a clear reason', () => {
  const code = CP.Backup.make(sampleSave());
  assert.strictEqual(CP.Backup.read('').reason, 'empty');
  assert.strictEqual(CP.Backup.read('   ').reason, 'empty');
  assert.strictEqual(CP.Backup.read(null).reason, 'empty');
  assert.strictEqual(CP.Backup.read('hello world').reason, 'bad');
  assert.strictEqual(CP.Backup.read('K7QM2X-1240').reason, 'bad');
  assert.strictEqual(CP.Backup.read('x'.repeat(300000)).reason, 'bad');
  const i = 20, changed = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1);
  assert.strictEqual(CP.Backup.read(changed).reason, 'damaged');
  const parts = code.split('.'), cut = parts[0] + '.' + parts[1].slice(0, -10) + '.' + parts[2];
  assert.strictEqual(CP.Backup.read(cut).reason, 'damaged');
  // valid checksum but not a save
  assert.strictEqual(CP.Backup.read(forge([1, 2, 3])).reason, 'bad');
  assert.strictEqual(CP.Backup.read(forge({ hello: 1 })).reason, 'bad');
});

test('backup: a booby-trapped code (forged checksum) is cleaned like any save', () => {
  const evil = {
    stats: { games: -5, bestScore: '<img src=x onerror=alert(1)>', xp: 1e300, level: 999, totalScore: NaN },
    settings: { lang: '"><script>', sfx: 99, tutorial: 'yes' },
    achievements: ['<b>', 'nope', CP.ACHIEVEMENTS[1].id, CP.ACHIEVEMENTS[1].id],
    cosmetics: { theme: 'javascript:alert(1)', tiles: '../../etc' },
    power: { freeze: 1e9, chance: -3, steal: 5 },
    scores: { normal: [{ s: 1e99, c: 'x', t: -1, k: '<i>' }], hack: [{ s: 1 }] },
    codes: { '__proto__': { best: 1 }, 'ZZZZZZ': { best: 5 } },
    myCode: '<svg onload=alert(1)>', days: ['2026-01-01', 'DROP TABLE'], email: 'someone@example.com', extra: { a: 1 }
  };
  const r = CP.Backup.read(forge(evil));
  assert.ok(r.ok, r.reason);
  const d = r.data;
  assert.strictEqual(d.stats.games, 0); assert.strictEqual(typeof d.stats.bestScore, 'number');
  assert.ok(d.stats.xp <= 1e9); assert.strictEqual(d.stats.level, CP.Levels.level(d.stats.xp));
  assert.strictEqual(d.settings.lang, 'auto'); assert.ok(d.settings.sfx <= 1); assert.strictEqual(d.settings.tutorial, true);
  same(d.achievements, [CP.ACHIEVEMENTS[1].id]);
  assert.strictEqual(d.cosmetics.theme, 'midnight'); assert.strictEqual(d.cosmetics.tiles, 'neon');
  assert.ok(d.power.freeze <= 5 && d.power.chance === 0 && !('steal' in d.power));
  assert.ok(d.scores.normal[0].s <= 1e9 && d.scores.normal[0].k === '' && !('hack' in d.scores));
  same(Object.keys(d.codes), []); assert.strictEqual(d.myCode, '');
  same(d.days, ['2026-01-01']);
  assert.ok(!('email' in d) && !('extra' in d), 'unknown fields are dropped');
  assert.strictEqual(Object.getPrototypeOf(d.codes), vm.runInContext('Object.prototype', ctx), 'no prototype pollution');
});

test('backup email: only a valid address is used, and it is never stored in the save', () => {
  ['me@gmail.com', 'juan.dela-cruz+cp@yahoo.com.ph'].forEach(e => assert.ok(CP.Backup.validEmail(e), e));
  ['', 'me', 'me@', '@gmail.com', 'a b@c.com', 'me@gmail', '<x>@a.com', 'me@gmail.com\nBcc: x@y.com', 'a@b.com,c@d.com'].forEach(e => assert.ok(!CP.Backup.validEmail(e), JSON.stringify(e)));
  const code = CP.Backup.make(sampleSave());
  const link = CP.Backup.mailto('me@gmail.com', code);
  assert.ok(link.startsWith('mailto:me@gmail.com?subject='), link.slice(0, 50));
  assert.ok(link.includes(encodeURIComponent(code)));
  // a bad address (or a header injection attempt) leaves "To" empty
  assert.ok(CP.Backup.mailto('x@y.com\r\nBcc: evil@z.com', code).startsWith('mailto:?subject='));
  assert.ok(CP.Backup.mailto('', code).startsWith('mailto:?subject='));
  // the save has no place for an email address at all
  assert.ok(!JSON.stringify(CP.Storage.defaults()).includes('@'));
  assert.ok(!Buffer.from(code.split('.')[1], 'base64').toString().includes('gmail'));
});

test('web version (/docs) is up to date with the game (run: node colorpanic/tools/build-web.js)', () => {
  const { buildFiles } = require('../tools/build-web.js');
  const files = buildFiles(), docs = path.resolve(__dirname, '../../docs');
  const stale = [];
  for (const rel in files) {
    const f = path.join(docs, rel);
    if (!fs.existsSync(f) || !Buffer.from(files[rel]).equals(fs.readFileSync(f))) stale.push(rel);
  }
  assert.strictEqual(stale.length, 0, 'out of date in /docs: ' + stale.join(', '));
  const m = JSON.parse(files['manifest.webmanifest']);
  assert.strictEqual(m.display, 'standalone'); assert.strictEqual(m.orientation, 'portrait');
  m.icons.forEach(i => assert.ok(files[i.src], 'icon file ' + i.src));
  assert.ok(files['sw.js'].includes("'./'") || files['sw.js'].includes('"./"'));
  assert.ok(/worker-src 'self'; manifest-src 'self'/.test(files['index.html']));
});

console.log('\n' + passed + ' tests passed' + (process.exitCode ? ', some FAILED' : ''));
