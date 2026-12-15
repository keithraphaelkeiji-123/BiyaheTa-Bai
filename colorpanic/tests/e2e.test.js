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
let browser, passed = 0, failed = 0;

// ---------- helpers ----------
async function openGame(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 } });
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
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ firstRun: false, settings: { tutorial: false } })), SAVE);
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
  if (await page.evaluate(() => CP.Game.ch.mech === 'moving')) await page.dispatchEvent(sel, 'pointerdown');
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
    assert.strictEqual(await page.locator('.mission').count(), 3, 'fresh valid missions');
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
    for (let k = 0; k < 3; k++) await solve(page);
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
    for (let k = 0; k < 3; k++) await solve(page);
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
    await click(page, '#btnPractice');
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
    await click(page, '#btnPractice'); await click(page, '.practice-opt[data-mech="reverse"]');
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
    assert.strictEqual(await page.locator('.mission').count(), 3);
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
    assert.strictEqual(await page.textContent('#missionState'), '2/3 done');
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
    assert.strictEqual(await page.textContent('#hudScore'), String(run.score));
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
    assert.strictEqual(await page.textContent('#overScore'), String(score));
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

  await test('styles: locked items cannot be chosen, unlocked ones apply', async () => {
    const { ctx, page } = await openGame();
    await click(page, '#btnStyle');
    await click(page, '.style-opt[data-kind="theme"][data-id="synthwave"]');
    assert.strictEqual(await page.evaluate(() => document.body.dataset.theme), 'midnight');
    await page.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)); d.stats = { bestScore: 400, games: 0 }; localStorage.setItem(k, JSON.stringify(d)); }, SAVE);
    await page.reload(); await page.waitForFunction(() => !document.getElementById('splash'));
    await click(page, '#btnStyle');
    await click(page, '.style-opt[data-kind="theme"][data-id="synthwave"]');
    assert.strictEqual(await page.evaluate(() => document.body.dataset.theme), 'synthwave');
    assert.strictEqual((await saved(page)).cosmetics.theme, 'synthwave');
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

  for (const vp of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 412, height: 915 }, { width: 768, height: 1024 }, { width: 1280, height: 720 }]) {
    await test(`layout fits ${vp.width}x${vp.height} (menu, 4/6/9/12 tiles, overlays)`, async () => {
      const { ctx, page } = await openGame({ viewport: vp });
      const fits = sel => page.evaluate(s => {
        const r = document.querySelector(s).getBoundingClientRect();
        return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.width > 0;
      }, sel);
      const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight);
      for (const s of ['#btnPlay', '#btnPractice', '#btnDaily', '#btnMissions', '#btnStyle', '#btnSettings', '#btnStats', '#menuBest']) assert(await fits(s), s + ' off screen');
      assert(await noScroll());
      await click(page, '#btnPlay'); await waitPlay(page);
      for (const n of [4, 6, 9, 12]) {
        await page.evaluate(n => { const g = CP.Game; g.ch = Object.assign({}, g.ch, { tiles: CP.COLORS.slice(0, 4).map(c => c.id).concat(Array(n - 4).fill('red')).slice(0, n) }); g.buildBoard(); }, n);
        await page.waitForTimeout(50);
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
