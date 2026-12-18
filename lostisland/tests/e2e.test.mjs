// LOST ISLAND browser tests: plays the real game in a hidden Chrome (software 3D, so it is slow but real).
// Run: NODE_PATH=$(npm root -g) node lostisland/tests/e2e.test.mjs   (needs Playwright)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

let passed = 0, failed = 0;
const openContexts = new Set();
async function test(name, fn) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 4).join('\n       ')); }
  // always close the test's browser window, also after a failure: a forgotten window keeps drawing 3D and slows every later test
  for (const c of openContexts) await c.close().catch(() => {});
  openContexts.clear();
}

/** Opens the game with low graphics (fast in software 3D). */
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1024, height: 640 }, hasTouch: !!opts.touch, isMobile: !!opts.touch });
  openContexts.add(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(90000); page.setDefaultNavigationTimeout(180000);
  page.errors = []; page.requests = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('request', r => page.requests.push(r.url()));
  await page.addInitScript(([s, save]) => {
    if (!localStorage.getItem('lostisland.settings')) localStorage.setItem('lostisland.settings', JSON.stringify(s));
    if (save) localStorage.setItem('lostisland.save', JSON.stringify(save));
  }, [{ quality: 'low', hints: true, ...(opts.settings || {}) }, opts.save || null]);
  await page.goto(URL);
  await page.waitForSelector('#title:not([hidden])', { timeout: 180000 });
  return { ctx, page };
}
const state = page => page.evaluate(() => { const L = window.__LI, P = L.player; return { x: P.x, z: P.z, y: P.y, mode: P.mode, G: { mode: L.G.mode, counts: L.G.counts, objective: L.G.objective, picked: [...L.G.picked], notes: [...L.G.notes] } }; });
const teleport = (page, x, z) => page.evaluate(([x, z]) => { window.__LI.player.place(x, z); }, [x, z]);
async function newGame(page) { await page.click('#btnNew'); await page.waitForFunction(() => window.__LI.G.mode === 'play'); }

console.log('LOST ISLAND browser tests');

await test('loads to the title screen, draws the 3D island, no errors, nothing fetched from the internet', async () => {
  const { ctx, page } = await open();
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => ({ calls: window.__LI.renderer.info.render.calls, tris: window.__LI.renderer.info.render.triangles, q: window.__LI.quality }));
  assert.ok(info.calls > 10 && info.tris > 50000, JSON.stringify(info));
  assert.strictEqual(info.q, 'low');
  assert.ok(await page.isVisible('#btnNew'));
  assert.ok(await page.isHidden('#btnContinue'), 'no saved game yet');
  const outside = page.requests.filter(u => !u.startsWith(URL));
  assert.deepStrictEqual(outside, [], 'only the game\'s own files are loaded');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await test('new game: HUD with the first objective and the controls; keyboard walking moves the castaway', async () => {
  const { ctx, page } = await open();
  await newGame(page);
  assert.ok(await page.isVisible('#hud'));
  assert.match(await page.textContent('#objText'), /Look around/);
  assert.ok(await page.isVisible('#hint'));
  const a = await state(page);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(3000); await page.keyboard.up('KeyW');
  const b = await state(page);
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 0.15, 'moved ' + Math.hypot(b.x - a.x, b.z - a.z));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await test('picking things up: prompt appears, E collects, the counter and objective update, the item is gone', async () => {
  const { ctx, page } = await open();
  await newGame(page);
  const items = await page.evaluate(() => { const L = window.__LI, s = L.data.landmarks.spawn; return L.data.items.filter(i => i.type !== 'note' && Math.hypot(i.x - s.x, i.z - s.z) < 9).slice(0, 3); });
  assert.strictEqual(items.length, 3);
  await page.evaluate(() => { window.__LI.G.walked = 20; });   // skip the walking objective
  for (const [n, it] of items.entries()) {
    await teleport(page, it.x + 0.9, it.z);
    // wait until the game itself offers this item (the label may still show the previous one for a frame)
    await page.waitForFunction(id => window.__LI.G.near && window.__LI.G.near.id === id, it.id, { timeout: 45000 });
    assert.match(await page.textContent('#promptText'), new RegExp('Pick up ' + it.type));
    await page.keyboard.press('KeyE');
    await page.waitForFunction(id => window.__LI.G.picked.has(id), it.id, { timeout: 45000 });
    const s = await state(page);
    assert.strictEqual(Object.values(s.G.counts).reduce((a, b) => a + b, 0), n + 1);
  }
  const s = await state(page);
  assert.strictEqual(s.G.objective, 2, 'now: search the shipwreck');
  assert.match(await page.textContent('#objText'), /shipwreck/);
  assert.ok((await page.textContent('#found')).length > 0);
  // a picked item cannot be picked again
  await teleport(page, items[0].x + 0.9, items[0].z); await page.waitForTimeout(1500);
  const near = await page.evaluate(() => window.__LI.G.near && window.__LI.G.near.id);
  assert.notStrictEqual(near, items[0].id);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await test('the journal page at the wreck opens a reader and is kept in the pause menu', async () => {
  const { ctx, page } = await open();
  await newGame(page);
  const note = await page.evaluate(() => window.__LI.data.items.find(i => i.type === 'note'));
  // stand right next to it (another item may lie within reach too; the closest one is offered)
  await teleport(page, note.x + 0.5, note.z);
  await page.waitForFunction(() => window.__LI.G.near && window.__LI.G.near.type === 'note', null, { timeout: 30000 });
  assert.match(await page.textContent('#promptText'), /Read journal page/);
  await page.keyboard.press('KeyE');
  await page.waitForSelector('#reader:not([hidden])', { timeout: 45000 });
  assert.match(await page.textContent('#readerTitle'), /Captain/);
  assert.match(await page.textContent('#readerBody'), /lights on the island/);
  await page.click('#btnReaderClose');
  await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause:not([hidden])');
  assert.ok(await page.isVisible('#btnJournal'));
  await page.click('#btnJournal');
  await page.waitForSelector('#reader:not([hidden])');
  await page.click('#btnReaderClose');
  await page.waitForSelector('#pause:not([hidden])');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await test('pause, save, main menu and CONTINUE bring back the position and the picked items', async () => {
  const { ctx, page } = await open();
  await newGame(page);
  const it = await page.evaluate(() => { const L = window.__LI, s = L.data.landmarks.spawn; return L.data.items.find(i => i.type === 'coconut' && Math.hypot(i.x - s.x, i.z - s.z) < 9); });
  await teleport(page, it.x + 0.9, it.z);
  await page.waitForFunction(id => window.__LI.G.near && window.__LI.G.near.id === id, it.id, { timeout: 45000 });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(id => window.__LI.G.picked.has(id), it.id, { timeout: 45000 });
  await teleport(page, it.x + 6, it.z - 3);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause:not([hidden])');
  await page.click('#btnSave');
  assert.match(await page.textContent('#saveInfo'), /Saved/);
  await page.click('#btnMenu');
  await page.waitForSelector('#title:not([hidden])');
  assert.ok(await page.isVisible('#btnContinue'));
  // reload the whole page, like coming back tomorrow
  await page.reload(); await page.waitForSelector('#title:not([hidden])', { timeout: 120000 });
  await page.click('#btnContinue');
  await page.waitForFunction(() => window.__LI.G.mode === 'play');
  const s = await state(page);
  assert.ok(Math.abs(s.x - (it.x + 6)) < 0.5 && Math.abs(s.z - (it.z - 3)) < 0.5, 'position restored');
  assert.ok(s.G.picked.includes(it.id) && s.G.counts.coconut === 1);
  // NEW GAME asks before replacing the save, then starts fresh with every item back
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause:not([hidden])');
  await page.click('#btnMenu'); await page.waitForSelector('#title:not([hidden])');
  await page.click('#btnNew'); await page.waitForSelector('#confirm:not([hidden])');
  await page.click('#btnYes'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  const f = await state(page);
  assert.strictEqual(f.G.picked.length, 0); assert.strictEqual(f.G.counts.coconut, 0);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await test('a damaged saved game is cleaned: CONTINUE still works and nothing breaks', async () => {
  const { ctx, page } = await open({ save: { v: 1, x: 'oops', picked: '<img src=x onerror=alert(1)>' } });
  // v:1 with bad fields is cleaned, not rejected: continuing puts the player at a safe default
  await page.click('#btnContinue');
  await page.waitForFunction(() => window.__LI.G.mode === 'play');
  const s = await state(page);
  assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y));
  assert.deepStrictEqual(s.G.picked, []);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await test('swimming: deep water switches to swimming at the surface', async () => {
  const { ctx, page } = await open();
  await newGame(page);
  await teleport(page, 0, 205);
  await page.waitForFunction(() => window.__LI.player.mode === 'swim', null, { timeout: 45000 });
  // the swimmer rises smoothly to the surface (slow test machines draw only a few frames per second)
  await page.waitForFunction(() => window.__LI.player.y > -0.6, null, { timeout: 60000 });
  const s = await state(page);
  assert.ok(s.y > -0.6 && s.y < 0, 'floating ' + s.y);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await test('settings: values are kept after a reload; changing graphics quality asks to restart', async () => {
  const { ctx, page } = await open();
  await page.click('#btnSettingsT');
  await page.waitForSelector('#settings:not([hidden])');
  await page.fill('#setSens', '1.8'); await page.dispatchEvent('#setSens', 'input');
  await page.check('#setInvert');
  await page.click('#setQuality button[data-v="high"]');
  await page.waitForSelector('#confirm:not([hidden])');
  assert.match(await page.textContent('#confirmText'), /reload/);
  await page.click('#btnNo');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lostisland.settings')));
  assert.strictEqual(saved.sensitivity, 1.8); assert.strictEqual(saved.invertY, true); assert.strictEqual(saved.quality, 'high');
  await page.click('#btnSettingsBack');
  assert.ok(await page.isHidden('#settings'));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await test('phone held upright: a "turn your phone sideways" screen covers the game', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 780 }, touch: true });
  assert.ok(await page.isVisible('#rotate'));
  assert.match(await page.textContent('#rotate'), /TURN YOUR PHONE SIDEWAYS/);
  // a computer never sees it
  const pc = await open({ viewport: { width: 780, height: 900 } });
  assert.ok(await pc.page.isHidden('#rotate'), 'not on computers, even with a tall window');
  assert.deepStrictEqual(page.errors, []);
});

await test('phone sideways: touch controls appear, the joystick walks, the hand button picks things up, everything fits', async () => {
  const { ctx, page } = await open({ viewport: { width: 844, height: 390 }, touch: true });
  assert.ok(await page.isHidden('#rotate'));
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#title button:not([hidden])')].every(b => { const r = b.getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight && r.top >= 0; }));
  assert.ok(fits, 'title fits');
  await page.tap('#btnNew'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.ok(await page.isVisible('#touch'));
  assert.ok(await page.isVisible('#hintTouch'));
  const it = await page.evaluate(() => { const L = window.__LI, s = L.data.landmarks.spawn; return L.data.items.find(i => i.type !== 'note' && Math.hypot(i.x - s.x, i.z - s.z) < 9); });
  await teleport(page, it.x + 0.9, it.z);
  await page.waitForFunction(id => window.__LI.G.near && window.__LI.G.near.id === id, it.id, { timeout: 45000 });
  await page.waitForSelector('#tAct.show', { timeout: 45000 });
  await page.tap('#tAct');
  await page.waitForFunction(id => window.__LI.G.picked.has(id), it.id, { timeout: 45000 });
  // joystick: drag on the left half of the screen
  const a = await state(page);
  await page.evaluate(() => {
    const c = document.getElementById('game');
    const t = (x, y) => new Touch({ identifier: 7, target: c, clientX: x, clientY: y });
    c.dispatchEvent(new TouchEvent('touchstart', { changedTouches: [t(120, 300)], touches: [t(120, 300)], bubbles: true, cancelable: true }));
    c.dispatchEvent(new TouchEvent('touchmove', { changedTouches: [t(120, 240)], touches: [t(120, 240)], bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(3000);
  const b = await state(page);
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 0.15, 'joystick moved the player');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
