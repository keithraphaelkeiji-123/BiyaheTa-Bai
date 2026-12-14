/* COLOR PANIC: browser tests (Playwright + Chromium). Plays the real game in a headless browser.
   Run:  node colorpanic/tests/e2e.test.js
   Needs: npm package "playwright" with Chromium (see README, "Testing"). */
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const URL = 'file://' + path.resolve(__dirname, '../web/index.html');
const SAVE = 'colorpanic.save';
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
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ firstRun: false })), SAVE);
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
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join('\n       ')); }
}

(async () => {
  browser = await chromium.launch();
  console.log('COLOR PANIC browser tests');

  await test('menu loads without errors; first run shows How to play', async () => {
    const { ctx, page } = await openGame({ firstRun: true });
    assert(await page.isVisible('#btnPlay'));
    assert(await page.isVisible('#ov-howto.on'), 'how to play should open on the first run');
    assert.strictEqual(await page.textContent('#menuBest'), '0');
    assert.deepStrictEqual(page.errors, []);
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
    for (let k = 0; k < 50; k++) await solve(page);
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
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ firstRun: false, stats: { bestScore: 999, games: 9 }, settings: { sfx: 0.2 } })), SAVE);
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
      for (const s of ['#btnPlay', '#btnDaily', '#btnStyle', '#btnSettings', '#btnStats', '#menuBest']) assert(await fits(s), s + ' off screen');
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
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
