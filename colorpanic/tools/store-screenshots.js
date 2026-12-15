/* COLOR PANIC: makes the Google Play phone screenshots (1080x1920 PNG, 9:16) from the real game.
   Run from the repository root:   node colorpanic/tools/store-screenshots.js
   Output: colorpanic/store/graphics/screenshot-1-menu.png ... screenshot-6-style.png */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const URL = 'file://' + path.resolve(__dirname, '../web/index.html');
const OUT = path.resolve(__dirname, '../store/graphics');
// a believable save so the menus show progress (this is only used for the pictures)
const SAVE = { firstRun: false, stats: { games: 42, totalScore: 21000, bestScore: 1240, totalCorrect: 760, bestStreak: 31, bestDaily: 690, dailyStars: 4, playSeconds: 5400, xp: 3200, bestEndless: 1800, bestRush: 520 },
  cosmetics: { theme: 'synthwave', tiles: 'neon', particles: 'stars', sounds: 'arcade', seen: [] }, allUnlocked: true, settings: { music: false, tutorial: false }, seenTips: ['power', 'boss', 'endless', 'rush', 'mystery', 'code'] };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
  await page.goto(URL);
  await page.evaluate(s => localStorage.setItem('colorpanic.save', JSON.stringify(s)), SAVE);
  await page.reload();
  await page.waitForFunction(() => !document.getElementById('splash'));
  const shot = async name => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(OUT, name) }); console.log('wrote store/graphics/' + name); };
  const force = (round, mech) => page.evaluate(([r, m]) => {
    const g = CP.Game, p = CP.Difficulty.params(r, Math.random, [], m);
    g.ch = CP.Challenge.build(p, Math.random); g.elapsed = g.ch.time * 0.35; g.run.score = 380 + r * 9; g.run.streak = r % 23; g.updateHud();
    g.buildBoard(); g.enter('play'); g.paused = true; // freeze the picture
    document.getElementById('timerFill').style.transform = 'scaleX(.65)';
  }, [round, mech]);

  await shot('screenshot-1-menu.png');
  await page.click('#btnPlay', { force: true });
  await page.waitForFunction(() => CP.Game.phase === 'play' && CP.Game.cd <= 0);
  await force(12, 'reverse'); await shot('screenshot-2-reverse.png');
  await force(24, 'fake'); await shot('screenshot-3-fake-ink.png');
  await force(50, 'basic'); await shot('screenshot-4-nine-tiles.png');
  await page.evaluate(() => { CP.Game.paused = false; CP.Game.toMenu(); });
  await page.click('#btnDaily', { force: true }); await shot('screenshot-5-daily.png');
  await page.click('#ov-daily [data-close]', { force: true });
  await page.click('#btnStyle', { force: true }); await shot('screenshot-6-style.png');
  await browser.close();
})();
