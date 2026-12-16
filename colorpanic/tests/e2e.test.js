/* COLOR PANIC: browser tests (Playwright + Chromium). Plays the real game in a headless browser.
   Run:  node colorpanic/tests/e2e.test.js
   Needs: npm package "playwright" with Chromium (see README, "Testing"). */
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const http = require('http');
const fs = require('fs');

// The game is served over http from a tiny local server, like the Android app serves it from
// https://appassets.androidplatform.net (a real web origin, so the Content-Security-Policy applies normally).
const WEB = path.resolve(__dirname, '../web');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const file = path.join(WEB, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!file.startsWith(WEB)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(data);
  });
});
let URL = '';
const SAVE = 'colorpanic.save';
const CP_ALL = 8; // number of rules in the game
// one-time explanation cards (modes, boss, power-ups); most tests start with them already seen
const ALL_TIPS = ['power', 'boss', 'endless', 'rush', 'mystery', 'code'];
let browser, passed = 0, failed = 0;

// ---------- helpers ----------
async function openGame(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, locale: opts.locale || 'en-US' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') page.errors.push(m.text()); });
  if (opts.date) {
    // pretend the phone's clock says `opts.date` (local time)
    await page.addInitScript(d => {
      const Real = Date, fixed = new Real(d).getTime(), start = Real.now();
      class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(fixed + (Real.now() - start)); } static now() { return fixed + (Real.now() - start); } }
      window.Date = Fake;
    }, opts.date);
  }
  await page.goto(URL);
  if (!opts.firstRun) {
    // skip the first-run "How to play" panel: seed a save once, then load the page again
    // most tests are about features, not about the pacing for new players: start with everything open
    await page.evaluate(([k, tips, all]) => localStorage.setItem(k, JSON.stringify({ firstRun: false, settings: { tutorial: false }, seenTips: tips, allUnlocked: all })), [SAVE, opts.tips || ALL_TIPS, opts.locked ? false : true]);
    await page.reload();
  }
  await page.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 5000 });
  return { ctx, page };
}
const click = (page, sel) => page.click(sel, { force: true });
async function waitPlay(page) {
  await page.waitForFunction(() => (CP.Game.phase === 'play' && CP.Game.cd <= 0) || CP.Game.over, null, { timeout: 10000 });
}
// index of a tile that is correct / wrong right now
const tileIdx = (page, want) => page.evaluate(w => {
  const g = CP.Game;
  return g.ch.tiles.map((c, i) => i).filter(i => !g.tapped.includes(i) && CP.Challenge.isCorrect(g.ch, g.ch.tiles[i], g.elapsed) === w)[0];
}, want);
// The test "player" taps like a careful human: in SWITCH it waits for the switch before choosing, and in MOVING
// it sends the tap straight to the tile (a click aimed at a sliding tile could land on its neighbour mid-animation).
async function tapTile(page, want) {
  await waitPlay(page);
  await page.waitForFunction(() => CP.Game.over || CP.Game.ch.mech !== 'switch' || CP.Game.switched, null, { timeout: 5000 });
  const i = await tileIdx(page, want), sel = `.tile[data-i="${i}"]`;
  if (await page.evaluate(() => !!CP.Game.ch.moveEvery)) await page.dispatchEvent(sel, 'pointerdown');
  else await click(page, sel);
}
const tapCorrect = page => tapTile(page, true);
const tapWrong = page => tapTile(page, false);
async function solve(page) { // solve one whole challenge (two taps for DOUBLE)
  await waitPlay(page);
  const need = await page.evaluate(() => CP.Game.ch.need - CP.Game.tapped.length);
  for (let k = 0; k < need; k++) await tapCorrect(page);
}
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE);

async function test(name, fn) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  try { await fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 12).join('\n       ')); }
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  URL = 'http://127.0.0.1:' + server.address().port + '/index.html';
  browser = await chromium.launch();
  console.log('COLOR PANIC browser tests');

  await test('security: injected HTML cannot run scripts, and the page cannot reach the network', async () => {
    const { ctx, page } = await openGame();
    await page.evaluate(() => { document.getElementById('toast').innerHTML = '<img src="x" onerror="window.__pwned = 1">'; });
    await page.waitForTimeout(300);
    assert.strictEqual(await page.evaluate(() => window.__pwned), undefined, 'inline event handler must be blocked');
    const blocked = await page.evaluate(() => fetch('https://example.com/').then(() => false, () => true));
    assert(blocked, 'network request must be blocked');
    await ctx.close();
  });

  await test('security: a tampered save is cleaned and cannot inject code', async () => {
    const { ctx, page } = await openGame();
    const evil = '<img src=x onerror="window.__pwned=1">';
    await page.evaluate(([k, evil]) => localStorage.setItem(k, JSON.stringify({
      firstRun: false,
      stats: { bestScore: -50, games: 1e99, totalCorrect: 12 },
      settings: { sfx: 99, tutorial: false },
      days: ['2026-01-01', evil, 5],
      seenMech: ['basic', evil],
      cosmetics: { theme: evil, seen: [evil] },
      missions: { key: '2026-12-15', list: [{ type: 'games', goal: evil, prog: 0, done: false }, { type: evil }, { type: 'rule', mech: evil, goal: 3, prog: 0, done: false }] }
    })), [SAVE, evil]);
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    await click(page, '#btnMissions');
    assert.strictEqual(await page.locator('#missionList .mission').count(), 3, 'fresh valid missions');
    await click(page, '#ov-missions [data-close]');
    await click(page, '#btnStats');
    const d = await page.evaluate(() => CP.Storage.data);
    assert.strictEqual(d.stats.bestScore, 0); assert.strictEqual(d.stats.games, 1e9); assert.strictEqual(d.settings.sfx, 1);
    assert.deepStrictEqual(d.days, ['2026-01-01']); assert.deepStrictEqual(d.seenMech, ['basic']);
    assert.strictEqual(d.cosmetics.theme, 'midnight'); assert(d.cosmetics.seen.every(x => /^[a-z]+:[a-z]+$/.test(x)), 'no injected ids');
    assert.strictEqual(await page.evaluate(() => window.__pwned), undefined);
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('first launch: tutorial with no timer, mistakes teach, then "You\'re ready"', async () => {
    const { ctx, page } = await openGame({ firstRun: true });
    await page.waitForSelector('#scr-game.on', { timeout: 3000 });
    assert.strictEqual(await page.evaluate(() => CP.Game.mode), 'tutorial');
    assert(await page.isVisible('.tile.hint'), 'first step shows the glowing answer');
    assert((await page.textContent('#coach')).length > 10);
    await page.waitForTimeout(1200);
    assert.strictEqual(await page.evaluate(() => CP.Game.elapsed), 0, 'no timer in the tutorial');
    await solve(page);
    await tapWrong(page); // step 2: a mistake does not end anything
    await page.waitForTimeout(200);
    assert(!(await page.evaluate(() => CP.Game.over)));
    assert(await page.isVisible('.tile.hint'), 'a mistake shows the hint');
    await solve(page); await solve(page);
    // step 4 has a relaxed timer: running out restarts it instead of ending anything
    await waitPlay(page);
    await page.waitForFunction(() => CP.Game.ch.timed);
    await page.waitForFunction(() => CP.Game.elapsed > 0.3);
    await page.evaluate(() => { CP.Game.elapsed = CP.Game.ch.time - 0.05; });
    await page.waitForFunction(() => CP.Game.elapsed < 1 && /Too slow/.test(document.getElementById('coach').textContent));
    assert(!(await page.evaluate(() => CP.Game.over)));
    await solve(page);
    await page.waitForSelector('#ov-ready.on', { timeout: 3000 });
    const s = await saved(page);
    assert.strictEqual(s.firstRun, false); assert.strictEqual(s.stats.games, 0, 'tutorial is not a game');
    await click(page, '#btnReadyPlay');
    assert.strictEqual(await page.evaluate(() => CP.Game.mode), 'normal');
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('tutorial: shows every launch until finished once, skip does not count, never again after finishing', async () => {
    const { ctx, page } = await openGame({ firstRun: true });
    await page.waitForSelector('#scr-game.on'); await click(page, '#btnSkip');
    assert(await page.isVisible('#scr-menu.on'), 'skip goes to the menu');
    assert.strictEqual((await saved(page)).stats.games, 0);
    // second launch: the tutorial is back, with its skip button
    await page.reload(); await page.waitForFunction(() => CP.Game.mode === 'tutorial' && CP.Game.active);
    assert(await page.isVisible('#btnSkip'));
    // skipped twice in a row: still comes back
    await click(page, '#btnSkip');
    await page.reload(); await page.waitForFunction(() => CP.Game.mode === 'tutorial' && CP.Game.active);
    // finish all 3 rounds: it switches itself off
    for (let k = 0; k < 4; k++) await solve(page);
    await page.waitForSelector('#ov-ready.on');
    assert((await page.textContent('#readyNote')).includes("won't show again"));
    assert.strictEqual((await saved(page)).settings.tutorial, false);
    await click(page, '#btnReadyPlay');
    assert(!(await page.isVisible('#btnSkip')), 'no skip button in a normal run');
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    await page.waitForTimeout(700);
    assert(await page.isVisible('#scr-menu.on') && !(await page.evaluate(() => CP.Game.active)), 'no tutorial after finishing it');
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    await page.waitForTimeout(700);
    assert(!(await page.evaluate(() => CP.Game.active)), 'still no tutorial on later launches');
    // replay from Settings -> TUTORIAL works, and finishing it again keeps it off
    await click(page, '#btnSettings'); await click(page, '#btnTutorial');
    for (let k = 0; k < 4; k++) await solve(page);
    await page.waitForSelector('#ov-ready.on');
    assert.strictEqual((await saved(page)).settings.tutorial, false);
    await click(page, '#btnReadyPlay'); await click(page, '#btnPause'); await click(page, '#btnQuit');
    // a player can still turn the start tutorial back on in Settings
    await click(page, '#btnSettings'); await click(page, '#setTutorial');
    assert.strictEqual((await saved(page)).settings.tutorial, true);
    await page.reload(); await page.waitForFunction(() => CP.Game.mode === 'tutorial' && CP.Game.active);
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('practice: one rule only, wrong taps and timeouts never end it, nothing is recorded', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnModes'); await click(page, '#btnPractice');
    await click(page, '.practice-opt[data-mech="fake"]');
    for (let k = 0; k < 3; k++) await solve(page);
    await tapWrong(page);
    await page.waitForTimeout(150);
    assert(!(await page.evaluate(() => CP.Game.over)) && !(await page.isVisible('#ov-over.on')));
    assert(await page.locator('.tile.answer').count() >= 1, 'answer shown');
    await waitPlay(page);
    const t = await page.evaluate(() => CP.Game.ch.time);
    await page.waitForFunction(() => CP.Game.phase === 'gap', null, { timeout: (t + 2) * 1000 }); // timeout -> keeps going
    await waitPlay(page);
    assert(!(await page.isVisible('#ov-over.on')));
    const mechs = await page.evaluate(() => [...new Set(CP.Game.history)]);
    assert.deepStrictEqual(mechs, ['fake']);
    await click(page, '#btnPause'); await click(page, '#btnQuit');
    const s = await saved(page);
    assert.strictEqual(s.stats.games, 0); assert.strictEqual(s.stats.totalCorrect, 0);
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('a wrong tile shakes in place (does not jump to the corner)', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnModes'); await click(page, '#btnPractice'); await click(page, '.practice-opt[data-mech="reverse"]');
    await waitPlay(page);
    // the forbidden tile that sits lowest on the board
    const j = await page.evaluate(() => { const g = CP.Game; let best = -1; g.ch.tiles.forEach((c, i) => { if (c === g.ch.target && (best < 0 || g.slots[i] > g.slots[best])) best = i; }); return best; });
    const rect = () => page.evaluate(j => { const r = document.querySelector(`.tile[data-i="${j}"]`).getBoundingClientRect(); return [r.left, r.top]; }, j);
    const [x0, y0] = await rect();
    await page.dispatchEvent(`.tile[data-i="${j}"]`, 'pointerdown');
    await page.waitForTimeout(90);
    const [x1, y1] = await rect();
    assert(Math.abs(y1 - y0) < 1 && Math.abs(x1 - x0) <= 9, `moved from ${x0},${y0} to ${x1},${y1}`);
    await ctx.close();
  });

  await test('missions: progress after a run, mission star and message on game over', async () => {
    const { ctx, page } = await openGame();
    // make today's missions known: play 1 game, get 2 correct, earn the daily star
    await page.evaluate(() => { const m = CP.Storage.data.missions; m.list = [{ type: 'games', goal: 1, prog: 0, done: false }, { type: 'correct', goal: 2, prog: 0, done: false }, { type: 'daily', goal: 1, prog: 0, done: false }]; CP.Storage.save(); CP.UI.refreshMenu(); });
    assert(await page.isVisible('#missionDot.on'));
    await click(page, '#btnMissions');
    assert.strictEqual(await page.locator('#missionList .mission').count(), 3);
    assert(!(await page.isVisible('#missionDot.on')), 'dot clears once seen');
    await click(page, '#btnMissionPlay');
    await solve(page); await solve(page); await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 4000 });
    const txt = await page.textContent('#overMissions');
    assert(txt.includes('Play 1 games') && txt.includes('Get 2 correct'), txt);
    const s = await saved(page);
    assert.strictEqual(s.stats.missionStars, 2);
    assert.strictEqual(s.missions.list.filter(m => m.done).length, 2);
    await click(page, '#btnOverMenu');
    assert.strictEqual(await page.textContent('#missionState'), '2/3 · 🏆 0/3');
    await ctx.close();
  });

  await test('game over: next-unlock progress bar and "so close" message', async () => {
    const { ctx, page } = await openGame();
    await page.evaluate(() => { Object.assign(CP.Storage.data.stats, { bestScore: 70, games: 3 }); CP.Storage.save(); });
    await click(page, '#btnPlay');
    for (let k = 0; k < 3; k++) await solve(page);
    const score = await page.evaluate(() => CP.Game.run.score);
    await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 4000 });
    assert(await page.isVisible('#overNext'));
    assert((await page.textContent('#overNextText')).startsWith('Next unlock: '));
    const w = await page.evaluate(() => parseFloat(document.getElementById('overNextBar').style.width));
    assert(w > 0 && w <= 100, 'bar ' + w);
    if (score < 70 && score >= 53) assert((await page.textContent('#overNear')).includes('So close'));
    if (score > 70) assert(await page.isVisible('#overBest'));
    await ctx.close();
  });

  await test('share: a score picture is made and offered', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    await solve(page); await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 4000 });
    await click(page, '#btnShare');
    await page.waitForSelector('#ov-share.on', { timeout: 4000 });
    const src = await page.getAttribute('#shareImg', 'src');
    assert(src.startsWith('data:image/png') && src.length > 20000, 'picture made');
    const size = await page.evaluate(() => { const i = document.getElementById('shareImg'); return [i.naturalWidth, i.naturalHeight]; });
    assert.deepStrictEqual(size, [1080, 1350]);
    assert((await page.textContent('#shareText')).includes('Can you beat me?'));
    assert.strictEqual(await page.evaluate(() => cpBack()), true);
    assert(!(await page.isVisible('#ov-share.on')));
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('daily week: today lights up after playing, streak counts days in a row', async () => {
    const { ctx, page } = await openGame({ date: '2026-03-04T09:00:00' });
    await page.evaluate(() => { CP.Storage.data.days = ['2026-03-02', '2026-03-03']; CP.Storage.save(); });
    await click(page, '#btnDaily');
    assert.strictEqual(await page.textContent('#dailyStreak'), '2 day streak');
    assert.strictEqual(await page.locator('#dailyWeek .day').count(), 7);
    await click(page, '#btnDailyPlay'); await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 4000 });
    await click(page, '#btnOverMenu'); await click(page, '#btnDaily');
    assert.strictEqual(await page.textContent('#dailyStreak'), '3 day streak 🔥');
    assert(await page.isVisible('#dailyWeek .day.today.on'));
    await ctx.close();
  });

  await test('correct taps add score and streak', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    for (let k = 0; k < 6; k++) await solve(page);
    const run = await page.evaluate(() => CP.Game.run);
    assert.strictEqual(run.correct, 6); assert.strictEqual(run.streak, 6);
    assert(run.score >= 60, 'score ' + run.score);
    // the score counts up with a short animation: wait for it to land on the real value
    await page.waitForFunction(v => document.getElementById('hudScore').textContent === v, String(run.score), { timeout: 2000 });
    assert.strictEqual(await page.textContent('#hudMult'), 'x1.5');
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('wrong tap ends the run, best score is saved and survives a reload', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    for (let k = 0; k < 3; k++) await solve(page);
    const score = await page.evaluate(() => CP.Game.run.score);
    await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 4000 });
    assert.strictEqual(await page.textContent('#overReason'), 'WRONG COLOR');
    await page.waitForFunction(v => document.getElementById('overScore').textContent === v, String(score), { timeout: 2000 });
    assert(await page.isVisible('#overBest'), 'NEW BEST badge');
    assert.strictEqual(await page.locator('.tile.answer').count() >= 1, true, 'correct tile is highlighted');
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    assert.strictEqual(await page.textContent('#menuBest'), String(score));
    const s = await saved(page);
    assert.strictEqual(s.stats.games, 1); assert.strictEqual(s.stats.totalCorrect, 3); assert.strictEqual(s.stats.bestStreak, 3);
    await ctx.close();
  });

  await test('timeout ends the run', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    await waitPlay(page);
    await page.waitForSelector('#ov-over.on', { timeout: 8000 });
    assert.strictEqual(await page.textContent('#overReason'), "TIME'S UP");
    await ctx.close();
  });

  await test('pause freezes the timer; resume counts down first', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    await waitPlay(page);
    await click(page, '#btnPause');
    assert(await page.isVisible('#ov-pause.on'));
    assert(await page.evaluate(() => getComputedStyle(document.getElementById('board')).filter.includes('blur')), 'board hidden while paused');
    const e1 = await page.evaluate(() => CP.Game.elapsed);
    await page.waitForTimeout(1500);
    const e2 = await page.evaluate(() => CP.Game.elapsed);
    assert.strictEqual(e1, e2, 'timer moved while paused');
    await click(page, '#btnResume');
    assert(await page.evaluate(() => CP.Game.cd > 0), 'countdown after resume');
    // the pause button works during the countdown too (it used to be covered)
    await click(page, '#btnPause');
    assert(await page.isVisible('#ov-pause.on'), 'pause during the countdown');
    await click(page, '#btnResume');
    assert(!(await page.isVisible('#ov-pause.on')));
    await waitPlay(page);
    await page.waitForTimeout(300);
    assert(await page.evaluate(e => CP.Game.elapsed > e, e2), 'timer runs again');
    assert(!(await page.evaluate(() => document.getElementById('scr-game').classList.contains('counting'))), 'board visible again');
    await ctx.close();
  });

  await test('Android hooks: background pauses, back button pauses / resumes / leaves', async () => {
    const { ctx, page } = await openGame();
    assert.strictEqual(await page.evaluate(() => cpBack()), false, 'back on the menu lets Android close the app');
    await click(page, '#btnPlay');
    await waitPlay(page);
    await page.evaluate(() => cpPause());
    assert(await page.evaluate(() => CP.Game.paused));
    assert.strictEqual(await page.evaluate(() => cpBack()), true);
    assert(!(await page.evaluate(() => CP.Game.paused)), 'back on pause resumes');
    assert.strictEqual(await page.evaluate(() => cpBack()), true);
    assert(await page.evaluate(() => CP.Game.paused), 'back in game pauses');
    await ctx.close();
  });

  await test('restart starts a fresh run; quitting a run counts it in statistics', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    for (let k = 0; k < 2; k++) await solve(page);
    await click(page, '#btnPause'); await click(page, '#btnRestart');
    assert.strictEqual(await page.evaluate(() => CP.Game.run.score), 0);
    assert.strictEqual(await page.textContent('#hudScore'), '0');
    await solve(page);
    await click(page, '#btnPause'); await click(page, '#btnQuit');
    assert(await page.isVisible('#scr-menu.on'));
    await click(page, '#btnStats');
    const grid = await page.textContent('#statGrid');
    assert(grid.includes('Games played2'), grid);
    assert(grid.includes('Correct answers3'), grid);
    await ctx.close();
  });

  await test('every mechanic appears and is solvable in one long run', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    // the rules appear at random after they unlock, so play until all 8 have shown up (MEMORY unlocks at 37)
    for (let k = 0; k < 120; k++) {
      await solve(page);
      if (k >= 40 && (await page.evaluate(() => CP.Storage.data.seenMech.length)) === CP_ALL) break;
    }
    const seen = await page.evaluate(() => CP.Storage.data.seenMech);
    for (const m of ['basic', 'match', 'reverse', 'fake', 'double', 'switch', 'moving', 'memory']) assert(seen.includes(m), 'missing ' + m);
    assert.strictEqual(await page.evaluate(() => CP.Game.over), false);
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('daily challenge: same board for everyone on a day, resets at local midnight, star once', async () => {
    const a = await openGame({ date: '2026-03-01T10:00:00' });
    const b = await openGame({ date: '2026-03-01T22:30:00' });
    const boardsA = await a.page.evaluate(() => JSON.stringify(CP.Daily.challenges(CP.Daily.key()).map(c => c.tiles)));
    const boardsB = await b.page.evaluate(() => JSON.stringify(CP.Daily.challenges(CP.Daily.key()).map(c => c.tiles)));
    assert.strictEqual(boardsA, boardsB);
    await b.ctx.close();
    const page = a.page;
    assert(await page.isVisible('#dailyDot.on'), 'new daily dot');
    await click(page, '#btnDaily'); await click(page, '#btnDailyPlay');
    for (let k = 0; k < 20; k++) await solve(page);
    await page.waitForSelector('#ov-over.on', { timeout: 5000 });
    assert.strictEqual(await page.textContent('#overReason'), 'DAILY COMPLETE!');
    assert((await page.textContent('#overDaily')).includes('Daily star earned'));
    let s = await saved(page);
    assert.strictEqual(s.daily.key, '2026-03-01'); assert.strictEqual(s.daily.rewarded, true); assert.strictEqual(s.stats.dailyStars, 1);
    // play again the same day: no second star
    await click(page, '#btnRetry'); await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 4000 });
    s = await saved(page); assert.strictEqual(s.stats.dailyStars, 1);
    // next day: daily is new again
    const state = await page.evaluate(k => localStorage.getItem(k), SAVE);
    await a.ctx.close();
    const c = await openGame({ date: '2026-03-02T00:05:00' });
    await c.page.evaluate(([k, v]) => localStorage.setItem(k, v), [SAVE, state]);
    await c.page.reload(); await c.page.waitForFunction(() => !document.getElementById('splash'));
    assert(await c.page.isVisible('#dailyDot.on'), 'daily resets the next day');
    s = await saved(c.page); assert.strictEqual(s.daily.key, '2026-03-02'); assert.strictEqual(s.daily.rewarded, false); assert.strictEqual(s.stats.dailyStars, 1);
    await c.ctx.close();
  });

  await test('settings persist: sound volume, music, symbols, reduced motion', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnSettings');
    await page.fill('#setSfx', '30');
    await click(page, '#setMusic'); await click(page, '#setSymbols'); await click(page, '#setMotion');
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    const s = (await saved(page)).settings;
    assert.strictEqual(s.sfx, 0.3); assert.strictEqual(s.music, false); assert.strictEqual(s.symbols, true); assert.strictEqual(s.reducedMotion, true);
    assert(await page.evaluate(() => document.body.classList.contains('symbols') && document.body.classList.contains('calm')));
    await click(page, '#btnSettings');
    assert.strictEqual(await page.inputValue('#setSfx'), '30');
    assert(await page.isVisible('#setSymbols.on'));
    await click(page, '#ov-settings [data-close]');
    await click(page, '#btnPlay'); await waitPlay(page);
    const op = await page.evaluate(() => getComputedStyle(document.querySelector('.tile .sym')).opacity);
    assert.strictEqual(op, '1', 'symbols visible on tiles');
    await ctx.close();
  });

  await test('styles and worlds: locked items cannot be chosen, unlocked ones apply and persist', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnWorlds');
    await click(page, '.world-card[data-id="synthwave"]');
    await page.waitForTimeout(450);
    assert.strictEqual(await page.evaluate(() => document.body.dataset.theme), 'midnight');
    assert((await page.textContent('#toast')).includes('Locked'));
    await page.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)); d.stats = { bestScore: 400, games: 0, totalCorrect: 120 }; localStorage.setItem(k, JSON.stringify(d)); }, SAVE);
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    await click(page, '#btnWorlds');
    await click(page, '.world-card[data-id="synthwave"]');
    await page.waitForFunction(() => document.body.dataset.theme === 'synthwave');
    assert.strictEqual((await saved(page)).cosmetics.theme, 'synthwave');
    await click(page, '#ov-worlds [data-close]');
    await click(page, '#btnStyle');
    await click(page, '.style-opt[data-kind="tiles"][data-id="glass"]');
    assert.strictEqual(await page.evaluate(() => document.body.dataset.tiles), 'glass');
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    assert.strictEqual(await page.evaluate(() => document.body.dataset.theme + '/' + document.body.dataset.tiles), 'synthwave/glass');
    await ctx.close();
  });

  await test('reset progress clears scores but keeps settings', async () => {
    const { ctx, page } = await openGame();
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ firstRun: false, stats: { bestScore: 999, games: 9 }, settings: { sfx: 0.2, tutorial: false } })), SAVE);
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    assert.strictEqual(await page.textContent('#menuBest'), '999');
    await click(page, '#btnSettings'); await click(page, '#btnReset'); await click(page, '#btnConfirmYes');
    const s = await saved(page);
    assert.strictEqual(s.stats.bestScore, 0); assert.strictEqual(s.settings.sfx, 0.2);
    await click(page, '#ov-settings [data-close]');
    assert.strictEqual(await page.textContent('#menuBest'), '0');
    await ctx.close();
  });

  // ====================== 2.0 features ======================
  const startMode = (page, mode, arg) => page.evaluate(([m, a]) => CP.Game.start(m, a), [mode, arg || null]);
  const game = page => page.evaluate(() => ({ mode: CP.Game.mode, over: CP.Game.over, correct: CP.Game.run.correct, score: CP.Game.run.score, lives: CP.Game.lives, rush: CP.Game.rushLeft, phase: CP.Game.phase, misses: CP.Game.run.misses }));

  await test('endless: 3 lives, a mistake costs one and the run goes on, "out of lives" ends it, best saved', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnModes'); await click(page, '.mode-card[data-mode="endless"]');
    for (let k = 0; k < 3; k++) await solve(page);
    assert.strictEqual(await page.textContent('#hudLives'), '♥♥♥');
    await tapWrong(page);
    await page.waitForFunction(() => CP.Game.phase === 'gap' || CP.Game.phase === 'play');
    let g = await game(page);
    assert.strictEqual(g.lives, 2); assert(!g.over, 'a mistake does not end Endless');
    await page.waitForFunction(() => document.getElementById('hudLives').textContent === '♥♥♡');
    await solve(page);
    await tapWrong(page); await waitPlay(page); await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 5000 });
    assert.strictEqual(await page.textContent('#overReason'), 'OUT OF LIVES');
    const s = await saved(page);
    assert(s.stats.bestEndless > 0 && s.stats.endlessGames === 1);
    assert.strictEqual(s.stats.bestScore, 0, 'Endless does not change the Classic best');
    assert(s.scores.endless.length === 1, 'local record saved');
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('endless: +1 life every 30 correct (never above 3)', async () => {
    const { ctx, page } = await openGame();
    await startMode(page, 'endless');
    await solve(page);
    await page.evaluate(() => { CP.Game.lives = 2; CP.Game.run.correct = 29; CP.Game.run.streak = 0; });
    await solve(page);
    assert.strictEqual((await game(page)).lives, 3);
    await page.evaluate(() => { CP.Game.run.correct = 59; });
    await solve(page);
    assert.strictEqual((await game(page)).lives, 3, 'max 3');
    await ctx.close();
  });

  await test('60-second rush: one shared clock, no single-round timeout, a mistake costs 3 s, ends with TIME', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnModes'); await click(page, '.mode-card[data-mode="rush"]');
    await solve(page);
    const before = (await game(page)).rush;
    assert(before > 50 && before <= 60, 'clock ' + before);
    await waitPlay(page);
    await page.evaluate(() => { CP.Game.elapsed = CP.Game.ch.time + 5; });   // way past a normal round's time
    await page.waitForTimeout(200);
    assert(!(await game(page)).over, 'no single-round timeout in rush');
    const r1 = (await game(page)).rush;
    await tapWrong(page);
    const r2 = (await game(page)).rush;
    assert(r1 - r2 >= 2.9 && r1 - r2 < 3.6, 'penalty ' + (r1 - r2));
    assert(!(await game(page)).over);
    await page.evaluate(() => { CP.Game.rushLeft = 0.3; });
    await page.waitForSelector('#ov-over.on', { timeout: 4000 });
    assert.strictEqual(await page.textContent('#overReason'), 'TIME! RUSH OVER');
    const s = await saved(page);
    assert(s.stats.bestRush > 0 && s.stats.rushGames === 1);
    await ctx.close();
  });

  await test('mystery: every round reveals a hidden rule first, mixes of rules appear, fair, best saved', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnModes'); await click(page, '.mode-card[data-mode="mystery"]');
    const titles = new Set();
    for (let k = 0; k < 18; k++) {
      await page.waitForFunction(() => CP.Game.phase === 'reveal' || CP.Game.over, null, { timeout: 8000 });
      assert(await page.isVisible('#reveal.on'), 'the rule is revealed before the timer starts');
      assert.strictEqual(await page.evaluate(() => CP.Game.elapsed), 0, 'timer stopped during the reveal');
      titles.add(await page.textContent('#revealTitle'));
      assert(await page.evaluate(() => CP.Challenge.isFair(CP.Game.ch)));
      await solve(page);
    }
    assert(titles.size >= 6, 'variety: ' + [...titles].join(' | '));
    assert([...titles].some(t => t.includes(' + ')), 'some rounds combine rules: ' + [...titles].join(' | '));
    await page.waitForFunction(() => /ROUND 19$/.test(document.getElementById('instrTag').textContent));
    await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 5000 });
    const s = await saved(page);
    assert(s.stats.bestMystery > 0 && s.stats.bestMysteryCorrect === 18);
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('boss rounds: after 10 correct, revealed, bigger board, double points, a power-up, then a calm round', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    for (let k = 0; k < 10; k++) await solve(page);
    await page.waitForFunction(() => CP.Game.ch.boss && (CP.Game.phase === 'reveal' || CP.Game.phase === 'play'));
    assert.strictEqual(await page.evaluate(() => CP.Game.ch.tiles.length), 6, 'boss uses the next board size');
    assert(await page.evaluate(() => document.getElementById('scr-game').classList.contains('boss')));
    assert.strictEqual(await page.textContent('#revealTag'), 'BOSS ROUND');
    const inv = (await saved(page)).power;
    const before = await page.evaluate(() => CP.Game.run.score);
    await solve(page);
    const after = await page.evaluate(() => ({ s: CP.Game.run.score, b: CP.Game.run.bosses }));
    assert.strictEqual(after.b, 1);
    assert(after.s - before >= 2 * 10 * 2, 'double points: +' + (after.s - before));
    const inv2 = (await saved(page)).power;
    assert.strictEqual(inv2.freeze + inv2.chance + inv2.hint, inv.freeze + inv.chance + inv.hint + 1, 'a power-up for beating the boss');
    await waitPlay(page);
    assert.strictEqual(await page.evaluate(() => CP.Game.ch.mech), 'basic', 'breather round after a boss');
    await ctx.close();
  });

  await test('power-ups: freeze stops the timer, hint dims only wrong tiles, second chance forgives one mistake, once each per run', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    await solve(page);
    await waitPlay(page);
    assert(await page.isVisible('#powerBar'));
    // FREEZE
    await click(page, '#powerBar [data-p="freeze"]');
    const e1 = await page.evaluate(() => CP.Game.elapsed);
    await page.waitForTimeout(1200);
    assert(Math.abs((await page.evaluate(() => CP.Game.elapsed)) - e1) < 0.05, 'timer frozen');
    assert(await page.evaluate(() => document.getElementById('timerFill').classList.contains('frozen')));
    assert(await page.isDisabled('#powerBar [data-p="freeze"]'), 'once per run');
    // HINT
    await click(page, '#powerBar [data-p="hint"]');
    const dims = await page.evaluate(() => [...document.querySelectorAll('.tile.dim')].map(t => CP.Challenge.isCorrect(CP.Game.ch, t.dataset.color, CP.Game.elapsed)));
    assert(dims.length >= 1 && dims.every(ok => !ok), 'only wrong tiles dimmed');
    assert(await page.evaluate(() => [...document.querySelectorAll('.tile:not(.dim)')].some(t => !CP.Challenge.isCorrect(CP.Game.ch, t.dataset.color, CP.Game.elapsed))), 'at least one wrong tile is left');
    // SECOND CHANCE
    await click(page, '#powerBar [data-p="chance"]');
    assert(await page.evaluate(() => CP.Game.used.armed));
    await tapWrong(page);
    await page.waitForTimeout(150);
    const g = await game(page);
    assert(!g.over, 'forgiven'); assert.strictEqual(g.misses, 1);
    const s = await saved(page);
    assert.deepStrictEqual(s.power, { freeze: 0, chance: 0, hint: 0 }, 'each one spent once');
    // the next mistake ends the run as usual
    await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 4000 });
    assert.strictEqual((await saved(page)).stats.powerupsUsed, 3);
    await ctx.close();
  });

  await test('power-ups are off in daily and challenge-code runs (fair comparison)', async () => {
    const { ctx, page } = await openGame();
    await startMode(page, 'daily');
    await waitPlay(page);
    assert(!(await page.isVisible('#powerBar')));
    await page.evaluate(() => CP.Game.usePower('freeze'));
    assert.strictEqual((await saved(page)).power.freeze, 1, 'not spent');
    await page.evaluate(() => CP.Game.toMenu());
    await startMode(page, 'code', { code: await page.evaluate(() => CP.Codes.create([9, 9, 9, 9, 9])), friend: null });
    await waitPlay(page);
    assert(!(await page.isVisible('#powerBar')));
    await ctx.close();
  });

  await test('challenge codes: two players with the same code get exactly the same challenges; score comparison', async () => {
    const A = await openGame(), B = await openGame();
    await click(A.page, '#btnModes'); await click(A.page, '.mode-card[data-mode="code"]');
    const code = (await A.page.textContent('#codeShow')).trim();
    assert(await A.page.evaluate(c => CP.Codes.valid(c), code), 'valid code ' + code);
    await click(A.page, '#btnCodePlay');
    // player B types the code with A's score, the way a friend would paste it
    await click(B.page, '#btnModes'); await click(B.page, '.mode-card[data-mode="code"]');
    await B.page.fill('#codeInput', 'beat me! ' + code.toLowerCase() + '-777');
    await click(B.page, '#btnCodeEnter');
    const seqA = [], seqB = [];
    for (let k = 0; k < 6; k++) {
      await waitPlay(A.page); await waitPlay(B.page);
      seqA.push(await A.page.evaluate(() => JSON.stringify([CP.Game.ch.mech, CP.Game.ch.tiles, CP.Game.ch.target, CP.Game.ch.ink, CP.Game.ch.mods])));
      seqB.push(await B.page.evaluate(() => JSON.stringify([CP.Game.ch.mech, CP.Game.ch.tiles, CP.Game.ch.target, CP.Game.ch.ink, CP.Game.ch.mods])));
      await solve(A.page); await solve(B.page);
    }
    assert.deepStrictEqual(seqA, seqB, 'identical sequences');
    await tapWrong(B.page);
    await B.page.waitForSelector('#ov-over.on', { timeout: 4000 });
    const score = await B.page.evaluate(() => CP.Game.run.score);
    const cmp = await B.page.textContent('#overCompare');
    assert(score < 777 ? cmp.includes('Your friend wins by ' + (777 - score)) : cmp.includes('You win'), cmp);
    assert(await B.page.isVisible('#btnShareCode'));
    const s = await saved(B.page);
    assert.strictEqual(s.codes[code].friend, 777); assert.strictEqual(s.codes[code].best, score);
    assert.strictEqual(s.stats.codeRuns, 1);
    // history row
    await click(B.page, '#btnOverMenu'); await click(B.page, '#btnModes'); await click(B.page, '.mode-card[data-mode="code"]');
    assert.strictEqual(await B.page.locator('.code-row').count(), 1);
    await A.ctx.close(); await B.ctx.close();
  });

  await test('challenge codes: a typo is refused with a clear message', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnModes'); await click(page, '.mode-card[data-mode="code"]');
    const code = (await page.textContent('#codeShow')).trim();
    const typo = (code[0] === 'A' ? 'B' : 'A') + code.slice(1);
    await page.fill('#codeInput', typo);
    await click(page, '#btnCodeEnter');
    assert((await page.textContent('#codeError')).includes('not valid'));
    assert(await page.isVisible('#ov-code.on'), 'stays on the code screen');
    await ctx.close();
  });

  await test('XP, levels, achievements and the trophy room', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    for (let k = 0; k < 10; k++) await solve(page);   // includes... the boss is round 11
    await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 5000 });
    assert((await page.textContent('#overXPText')).startsWith('+'));
    const s = await saved(page);
    assert(s.stats.xp >= 20 && s.achievements.includes('first_steps') && s.achievements.includes('in_zone'), JSON.stringify(s.achievements));
    assert.strictEqual(s.stats.achievements, s.achievements.length);
    await page.waitForSelector('#achToast.on', { timeout: 4000 });
    await click(page, '#btnOverMenu');
    assert(await page.isVisible('#trophyDot.on'));
    assert((await page.textContent('#menuLevel')).startsWith('LV '));
    await click(page, '#btnTrophies');
    assert(await page.locator('.ach.got').count() >= 2);
    await click(page, '#ov-trophies [data-close]');
    assert(!(await page.isVisible('#trophyDot.on')), 'dot clears once seen');
    await click(page, '#btnTrophies');
    await click(page, '#trophyTabs [data-tab="rec"]');
    assert.strictEqual(await page.locator('.records li').count(), 1);
    assert((await page.textContent('#trophyBody')).includes('Online rankings are not available yet'));
    await click(page, '#trophyTabs [data-tab="col"]');
    assert((await page.textContent('#trophyBody')).includes('LEVEL'));
    await ctx.close();
  });

  await test('level-ups unlock worlds (World 2 Galaxy at level 3), with a smooth switch that persists', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnWorlds');
    assert(await page.isVisible('.world-card.lock[data-id="galaxy"]'));
    await page.evaluate(() => { CP.Storage.data.stats.xp = 290; CP.Storage.save(); });
    await click(page, '#ov-worlds [data-close]');
    await click(page, '#btnPlay'); await solve(page); await tapWrong(page);   // a run pushes the XP over 300 -> level 3
    await page.waitForSelector('#ov-over.on', { timeout: 5000 });
    assert((await page.textContent('#overXPText')).includes('LEVEL UP'));
    assert((await page.textContent('#overUnlocks')).includes('Galaxy'));
    await click(page, '#btnOverMenu');
    assert(await page.isVisible('#worldDot.on'));
    await click(page, '#btnWorlds');
    await click(page, '.world-card[data-id="galaxy"]');
    await page.waitForFunction(() => document.body.dataset.theme === 'galaxy');
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    assert.strictEqual(await page.evaluate(() => document.body.dataset.theme), 'galaxy');
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('weekly challenges: shown with today\'s missions, completing one gives a trophy, XP and a power-up', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnMissions');
    assert.strictEqual(await page.locator('#weeklyList .mission').count(), 3);
    await click(page, '#ov-missions [data-close]');
    await page.evaluate(() => { const w = CP.Storage.data.weekly; w.list = [{ type: 'games', goal: 1, prog: 0, done: false }, { type: 'bosses', goal: 5, prog: 0, done: false }, { type: 'mystery', goal: 40, prog: 0, done: false }]; CP.Storage.save(); });
    const before = (await saved(page)).power;
    await click(page, '#btnPlay'); await solve(page); await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 5000 });
    assert((await page.textContent('#overMissions')).includes('Weekly done'));
    const s = await saved(page);
    assert.strictEqual(s.stats.weeklyTrophies, 1);
    // +1 for the weekly goal (its 150 XP may also level you up, which gives another one)
    assert(s.power.freeze + s.power.chance + s.power.hint >= before.freeze + before.chance + before.hint + 1);
    assert((await page.textContent('#overGifts')).startsWith('Power-ups earned'));
    await ctx.close();
  });

  await test('ghost: the next run shows +/- against your best, beating it is counted', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay'); await solve(page); await solve(page); await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 5000 });
    assert((await saved(page)).ghosts.normal.score > 0);
    await click(page, '#btnRetry');
    await waitPlay(page);
    assert(await page.isVisible('#hudGhost'));
    assert((await page.textContent('#hudGhost')).startsWith('👻'));
    for (let k = 0; k < 4; k++) await solve(page);
    await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 5000 });
    assert((await page.textContent('#overCompare')).includes('ghost'));
    assert.strictEqual((await saved(page)).stats.ghostsBeaten, 1);
    await ctx.close();
  });

  await test('run recap: accuracy, answer speed, rules, XP after every game', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    for (let k = 0; k < 6; k++) await solve(page);
    await tapWrong(page);
    await page.waitForSelector('#ov-over.on', { timeout: 5000 });
    await click(page, '#btnRecap');
    const t = await page.textContent('#recapBody');
    assert(t.includes('Accuracy') && t.includes('86%'), t);       // 6 right, 1 wrong
    assert(t.includes('Avg answer') && t.includes('Fastest') && t.includes('XP'));
    assert(/Avg answer\d+\.\d\d s/.test(t) && /Fastest\d+\.\d\d s/.test(t), 'answer times shown: ' + t);
    const rules = await page.evaluate(() => CP.Game.recap.rules);
    for (const k of Object.keys(rules)) assert(t.includes(' ×' + rules[k]), 'rule ' + k + ' listed');
    assert.strictEqual(await page.evaluate(() => cpBack()), true);
    assert(await page.isVisible('#ov-over.on'), 'back returns to game over');
    await ctx.close();
  });

  await test('statistics: expanded sections (sessions, modes, challenges, trophies)', async () => {
    const { ctx, page } = await openGame();
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    await click(page, '#btnStats');
    const t = await page.textContent('#statGrid');
    for (const k of ['Overview', 'Play sessions', 'Best Endless', 'Best Rush', 'Best Mystery', 'Weekly trophies', 'Challenges completed', 'Achievements', 'Bosses beaten', 'Ghosts beaten']) assert(t.includes(k), k);
    assert((await saved(page)).stats.sessions >= 2, 'sessions counted per start');
    await ctx.close();
  });

  await test('tutorial does not interrupt experienced players (3+ games), but is still in Settings', async () => {
    const { ctx, page } = await openGame();
    await page.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)); d.settings.tutorial = true; d.stats = { games: 5 }; localStorage.setItem(k, JSON.stringify(d)); }, SAVE);
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    await page.waitForTimeout(700);
    assert(!(await page.evaluate(() => CP.Game.active)), 'no tutorial for a player with 5 games');
    await click(page, '#btnSettings'); await click(page, '#btnTutorial');
    assert.strictEqual(await page.evaluate(() => CP.Game.mode), 'tutorial');
    await ctx.close();
  });

  await test('first-time explanations: mode and power-up cards show once, with the timer stopped', async () => {
    const { ctx, page } = await openGame({ tips: [] });
    await startMode(page, 'rush');
    await page.waitForFunction(() => CP.Game.phase === 'intro' && CP.Game.cd <= 0, null, { timeout: 6000 });
    assert.strictEqual(await page.textContent('#introTitle'), '60-SECOND RUSH');
    const r = await page.evaluate(() => CP.Game.rushLeft);
    await page.waitForTimeout(500);
    assert.strictEqual(await page.evaluate(() => CP.Game.rushLeft), r, 'clock stopped during the card');
    await click(page, '.intro-card');   // tap to continue
    await page.waitForFunction(() => document.getElementById('introTitle').textContent === 'POWER-UPS');
    await click(page, '.intro-card');
    await waitPlay(page);
    const s = await saved(page);
    assert(s.seenTips.includes('rush') && s.seenTips.includes('power'));
    await page.evaluate(() => CP.Game.toMenu());
    await startMode(page, 'rush');
    await page.waitForTimeout(3600);
    assert.notStrictEqual(await page.evaluate(() => CP.Game.phase), 'intro', 'not shown twice');
    await ctx.close();
  });

  await test('Minimal White world: light background, dark readable text, board still fits', async () => {
    const { ctx, page } = await openGame();
    await page.evaluate(() => { CP.Storage.data.stats.weeklyTrophies = 1; CP.Storage.data.cosmetics.theme = 'minimal'; CP.Storage.save(); CP.App.applyCosmetics(); });
    await click(page, '#btnPlay'); await waitPlay(page);
    const c = await page.evaluate(() => ({ ink: getComputedStyle(document.getElementById('hudScore')).color, bg: getComputedStyle(document.body).getPropertyValue('--bg2').trim() }));
    assert.strictEqual(c.bg, '#ffffff');
    assert.strictEqual(c.ink, 'rgb(21, 19, 31)', 'dark text on the light world');
    await ctx.close();
  });

  await test('performance: background quality drops automatically when frames are slow; battery saver draws it once', async () => {
    const { ctx, page } = await openGame();
    const q = await page.evaluate(() => { const F = CP.FX; F.quality = 2; F.perf = { sum: 0, n: 0, lastDrop: -1e9 }; for (let i = 0; i < 90; i++) F.watchPerformance(0.05, 1e6); return F.quality; });
    assert.strictEqual(q, 1);
    await click(page, '#btnSettings'); await click(page, '#setLowGfx');
    assert(await page.evaluate(() => CP.FX.isStatic()));
    // the game loop still runs smoothly: count frames for one second of play
    await click(page, '#ov-settings [data-close]'); await click(page, '#btnPlay'); await waitPlay(page);
    const fps = await page.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); }));
    assert(fps >= 30, 'fps ' + fps);
    await ctx.close();
  });

  // ====================== 2.1 ======================
  await test('new players: features open step by step, locked buttons explain why, NEW message', async () => {
    const { ctx, page } = await openGame({ locked: true });
    for (const b of ['#btnModes', '#btnPower', '#btnDaily', '#btnMissions', '#btnStyle', '#btnTrophies', '#btnWorlds']) assert(await page.evaluate(s => document.querySelector(s).classList.contains('locked'), b), b + ' locked');
    await click(page, '#btnModes');
    assert((await page.textContent('#toast')).includes('Play 3 more games to unlock'));
    assert(!(await page.isVisible('#ov-modes.on')), 'does not open');
    // game 1
    await click(page, '#btnPlay'); await waitPlay(page);
    assert(!(await page.isVisible('#powerBar')), 'no power-ups before 3 games');
    await tapWrong(page); await page.waitForSelector('#ov-over.on', { timeout: 5000 }); await click(page, '#btnOverMenu');
    assert(!(await page.evaluate(() => document.getElementById('btnDaily').classList.contains('locked'))), 'daily open after 1 game');
    assert(await page.evaluate(() => document.getElementById('btnDaily').classList.contains('fresh')), 'glows as new');
    await page.waitForSelector('#banner.on.new', { timeout: 3000 });
    assert((await page.textContent('#banner')).startsWith('NEW'));
    assert(await page.evaluate(() => document.getElementById('btnModes').classList.contains('locked')));
    // games 2 and 3
    for (let k = 0; k < 2; k++) { await click(page, '#btnPlay'); await waitPlay(page); await tapWrong(page); await page.waitForSelector('#ov-over.on', { timeout: 5000 }); await click(page, '#btnOverMenu'); }
    assert(!(await page.evaluate(() => document.getElementById('btnModes').classList.contains('locked'))), 'modes open after 3 games');
    await click(page, '#btnModes');
    assert(await page.evaluate(() => document.querySelector('.mode-card[data-mode="mystery"]').classList.contains('locked')), 'mystery waits for level 3');
    await click(page, '.mode-card[data-mode="mystery"]');
    assert((await page.textContent('#toast')).includes('Reach level 3'));
    assert(!(await page.evaluate(() => document.querySelector('.mode-card[data-mode="endless"]').classList.contains('locked'))));
    await click(page, '#ov-modes [data-close]');
    await click(page, '#btnPlay'); await waitPlay(page);
    assert(await page.isVisible('#powerBar'), 'power-ups after 3 games');
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('an experienced save keeps every feature (no locks after updating)', async () => {
    const { ctx, page } = await openGame({ locked: true });
    await page.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)); d.stats = { games: 40, xp: 2000 }; localStorage.setItem(k, JSON.stringify(d)); }, SAVE);
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    assert.strictEqual(await page.locator('#scr-menu .locked').count(), 0);
    assert(!(await page.isVisible('#banner.on.new')), 'no flood of NEW messages');
    await ctx.close();
  });

  await test('language: Filipino and Cebuano everywhere, saved, and English comes back', async () => {
    const { ctx, page } = await openGame();
    assert.strictEqual(await page.textContent('#btnPlay span'), 'PLAY');
    await click(page, '#btnSettings');
    await click(page, '#setLang');          // Auto -> English
    await click(page, '#setLang');          // -> Filipino
    assert.strictEqual(await page.textContent('#setLang'), 'Filipino');
    assert.strictEqual(await page.textContent('#ov-settings h2'), 'SETTINGS');
    await click(page, '#ov-settings [data-close]');
    assert.strictEqual(await page.textContent('#btnPlay span'), 'LARO');
    await click(page, '#btnPlay'); await waitPlay(page);
    await page.evaluate(() => { const g = CP.Game; g.ch = Object.assign({}, g.ch, { mech: 'basic', target: 'yellow', mods: [] }); g.setInstr(CP.Challenge.describe(g.ch, 0, 'play')); });
    assert.strictEqual(await page.textContent('#instrMain'), 'PINDUTIN ANG DILAW');
    const fits = await page.evaluate(() => { const m = document.getElementById('instrMain'); return m.scrollWidth <= m.clientWidth + 1; });
    assert(fits, 'long instruction fits');
    await page.evaluate(() => CP.Game.toMenu());
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    assert.strictEqual(await page.textContent('#btnPlay span'), 'LARO', 'saved');
    await click(page, '#btnSettings'); await click(page, '#setLang');   // -> Cebuano
    await click(page, '#ov-settings [data-close]');
    assert.strictEqual(await page.textContent('#btnPlay span'), 'DULA');
    await click(page, '#btnModes');
    assert((await page.textContent('#modeList')).includes('WAY KATAPUSAN'));
    await click(page, '#ov-modes [data-close]');
    await click(page, '#btnSettings'); await click(page, '#setLang');   // -> Auto (English phone)
    await click(page, '#ov-settings [data-close]');
    assert.strictEqual(await page.textContent('#btnPlay span'), 'PLAY');
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('language Auto follows a Filipino phone', async () => {
    const { ctx, page } = await openGame({ locale: 'fil-PH' });
    assert.strictEqual(await page.textContent('#btnPlay span'), 'LARO');
    await ctx.close();
  });

  await test('comfort: larger text, left-handed layout, score pop-ups off', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnSettings');
    const before = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.set-row small')).fontSize));
    await click(page, '#setLargeText'); await click(page, '#setLeftHand'); await click(page, '#setPopups');
    const after = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.set-row small')).fontSize));
    assert(after > before, 'larger text ' + before + ' -> ' + after);
    await click(page, '#ov-settings [data-close]');
    await click(page, '#btnPlay'); await waitPlay(page);
    const sides = await page.evaluate(() => ({ pause: document.getElementById('btnPause').getBoundingClientRect().left, streak: document.getElementById('hudStreak').getBoundingClientRect().left }));
    assert(sides.pause > sides.streak, 'pause button on the right for left-handed players');
    await solve(page);
    await page.waitForTimeout(100);
    assert.strictEqual(await page.locator('.float').count(), 0, 'no +points pop-up');
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    assert(await page.evaluate(() => document.body.classList.contains('big-text') && document.body.classList.contains('left-hand')), 'saved');
    await ctx.close();
  });

  await test('backup: copy a code on one phone, restore it on another (Settings → Backup)', async () => {
    const a = await openGame();
    await a.page.evaluate(() => { const d = CP.Storage.data; d.stats.games = 7; d.stats.bestScore = 777; d.stats.xp = 500; d.settings.symbols = true; CP.Storage.save(); });
    await click(a.page, '#btnSettings'); await click(a.page, '#btnBackup');
    await a.page.waitForSelector('#ov-backup.on');
    const code = await a.page.inputValue('#backupCode');
    assert.ok(/^CPSAVE1\./.test(code), code.slice(0, 20));
    await click(a.page, '#btnBackupCopy');
    await a.page.waitForFunction(() => /copied|selected/i.test(document.getElementById('toast') ? document.getElementById('toast').textContent : document.body.innerText));
    await a.ctx.close();

    const b = await openGame();
    assert.strictEqual(await b.page.textContent('#menuBest'), '0');
    await click(b.page, '#btnSettings'); await click(b.page, '#btnBackup');
    // a wrong code first: clear message, nothing changes
    await b.page.fill('#restoreInput', 'not a code');
    await click(b.page, '#btnRestore');
    assert.match(await b.page.textContent('#restoreError'), /not a COLOR PANIC backup/);
    await b.page.fill('#restoreInput', 'Keep this email.\n\n' + code.match(/.{1,40}/g).join('\n') + '\n');
    await click(b.page, '#btnRestore');
    await b.page.waitForSelector('#ov-confirm.on');
    assert.match(await b.page.textContent('#confirmText'), /best score 777 · 7 games/);
    await Promise.all([b.page.waitForNavigation(), click(b.page, '#btnConfirmYes')]);
    await b.page.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 5000 });
    assert.strictEqual(await b.page.textContent('#menuBest'), '777');
    const s = await saved(b.page);
    assert.strictEqual(s.stats.games, 7);
    assert.strictEqual(s.settings.symbols, true);
    assert.ok(await b.page.evaluate(() => document.body.classList.contains('symbols')));
    assert.deepStrictEqual(b.page.errors, []);
    await b.ctx.close();
  });

  await test('backup email: opens the mail app with the code, checks the address, never keeps it', async () => {
    const { ctx, page } = await openGame();
    await page.evaluate(() => { window.__links = []; CP.UI.openLink = u => window.__links.push(u); });
    await click(page, '#btnSettings'); await click(page, '#btnBackup');
    await page.fill('#backupEmail', 'not-an-email');
    await click(page, '#btnBackupEmail');
    assert.match(await page.textContent('#backupEmailError'), /does not look right/);
    assert.strictEqual((await page.evaluate(() => window.__links)).length, 0);
    await page.fill('#backupEmail', 'player@gmail.com');
    await click(page, '#btnBackupEmail');
    const links = await page.evaluate(() => window.__links);
    assert.strictEqual(links.length, 1);
    assert.ok(links[0].startsWith('mailto:player@gmail.com?subject='), links[0].slice(0, 60));
    const code = await page.inputValue('#backupCode');
    assert.ok(decodeURIComponent(links[0]).includes(code));
    assert.strictEqual(await page.inputValue('#backupEmail'), '', 'the address is cleared from the screen');
    const all = await page.evaluate(() => JSON.stringify(localStorage) + document.cookie);
    assert.ok(!all.includes('player@gmail.com'), 'the address is not stored anywhere');
    // empty address is allowed: the mail app asks for it
    await click(page, '#btnBackupEmail');
    assert.ok((await page.evaluate(() => window.__links))[1].startsWith('mailto:?subject='));
    assert.deepStrictEqual(page.errors, []);
    await ctx.close();
  });

  await test('play time: time on the pause screen is not counted', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnPlay');
    await solve(page);
    await page.evaluate(() => CP.Game.pause());
    // pretend the game stayed paused for an hour, then RESUME, then quit from the pause menu
    await page.evaluate(() => { CP.Game.pausedAt -= 3600 * 1000; });
    await click(page, '#btnResume');
    await solve(page);
    await page.evaluate(() => CP.Game.pause());
    await page.evaluate(() => { CP.Game.pausedAt -= 3600 * 1000; });
    await click(page, '#btnQuit');
    const s = await saved(page);
    assert.strictEqual(s.stats.games, 1);
    assert.ok(s.stats.playSeconds < 120, 'play seconds ' + s.stats.playSeconds);
    await ctx.close();
  });

  await test('web version: installable manifest, works offline after the first visit', async () => {
    const DOCS = path.resolve(__dirname, '../../docs');
    const srv = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const file = path.join(DOCS, rel);
      if (!file.startsWith(DOCS)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        const types = Object.assign({ '.webmanifest': 'application/manifest+json', '.png': 'image/png' }, TYPES);
        res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(data);
      });
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const base = 'http://127.0.0.1:' + srv.address().port + '/';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(base);
    // (the game's own scripts may not fetch anything, so the test reads the manifest from outside the page)
    const href = await page.evaluate(() => document.querySelector('link[rel=manifest]').href);
    const man = await (await page.request.get(href)).json();
    assert.strictEqual(man.name, 'Color Panic');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    // no connection at all
    await ctx.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => window.CP && CP.Game && !document.getElementById('splash'), null, { timeout: 10000 });
    await page.evaluate(() => { CP.Game.toMenu(); CP.Game.start('normal'); });
    await page.waitForFunction(() => CP.Game.phase === 'play' && CP.Game.cd <= 0, null, { timeout: 10000 });
    assert(await page.locator('.tile').count() >= 4, 'the game runs offline');
    assert.deepStrictEqual(errors, []);
    await ctx.close(); srv.close();
  });

  for (const vp of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 412, height: 915 }, { width: 768, height: 1024 }, { width: 1280, height: 720 }]) {
    await test(`layout fits ${vp.width}x${vp.height} (menu, 4/6/9/12 tiles, overlays)`, async () => {
      const { ctx, page } = await openGame({ viewport: vp });
      const fits = sel => page.evaluate(s => {
        const r = document.querySelector(s).getBoundingClientRect();
        return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.width > 0;
      }, sel);
      const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight);
      for (const s of ['#btnPlay', '#btnModes', '#btnPower', '#btnLevel', '#btnDaily', '#btnMissions', '#btnStyle', '#btnSettings', '#btnStats', '#btnTrophies', '#btnWorlds', '#menuBest']) assert(await fits(s), s + ' off screen');
      assert(await noScroll());
      const noOverlap = await page.evaluate(() => { const a = document.querySelector('.menu-top').getBoundingClientRect(), b = document.querySelector('#scr-menu .logo').getBoundingClientRect(); return a.bottom <= b.top + 4; });
      assert(noOverlap, 'top buttons overlap the logo');
      for (const [btn, ov] of [['#btnModes', '#ov-modes'], ['#btnPower', '#ov-power'], ['#btnTrophies', '#ov-trophies'], ['#btnWorlds', '#ov-worlds'], ['#btnMissions', '#ov-missions'], ['#btnStats', '#ov-stats']]) {
        await click(page, btn);
        assert(await fits(ov + ' .panel'), ov + ' panel');
        assert(await noScroll(), ov + ' scrolls sideways');
        await click(page, ov + ' [data-close]');
      }
      await click(page, '#btnModes'); await click(page, '.mode-card[data-mode="code"]');
      assert(await fits('#ov-code .panel')); assert(await noScroll());
      await click(page, '#ov-code [data-close]'); await click(page, '#ov-modes [data-close]');
      await click(page, '#btnPlay'); await waitPlay(page);
      for (const s of ['#powerBar']) assert(await fits(s), s);
      for (const n of [4, 6, 9, 12]) {
        await page.evaluate(n => { const g = CP.Game; g.ch = Object.assign({}, g.ch, { tiles: CP.COLORS.slice(0, 4).map(c => c.id).concat(Array(n - 4).fill('red')).slice(0, n) }); g.buildBoard(); }, n);
        await page.waitForTimeout(650); // let the pop-in animation of the tiles finish before measuring
        const ok = await page.evaluate(() => [...document.querySelectorAll('.tile')].every(t => {
          const r = t.getBoundingClientRect(), i = document.getElementById('instr').getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top >= i.bottom - 1 && r.width >= 40;
        }));
        assert(ok, n + ' tiles do not fit');
      }
      for (const s of ['#btnPause', '#hudScore', '#instrMain']) assert(await fits(s), s);
      await click(page, '#btnPause');
      for (const s of ['#btnResume', '#btnRestart', '#btnQuit']) assert(await fits(s), s);
      await click(page, '#btnPauseSettings');
      assert(await fits('#ov-settings .panel'));
      assert(await noScroll());
      assert.deepStrictEqual(page.errors, []);
      await ctx.close();
    });
  }

  await browser.close();
  server.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
