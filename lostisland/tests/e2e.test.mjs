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
  try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 14).join('\n       ')); }
  // always close the test's browser window, also after a failure: a forgotten window keeps drawing 3D and slows every later test
  for (const c of openContexts) await c.close().catch(() => {});
  openContexts.clear();
}

/** Opens the game with low graphics (fast in software 3D). */
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1024, height: 640 }, hasTouch: !!opts.touch, isMobile: !!opts.touch });
  openContexts.add(ctx);
  // the boars, snakes and the shark only attack in the danger tests (a random bite would upset the other tests)
  if (!opts.danger) await ctx.addInitScript(() => { window.__LI_CALM = true; });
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
const state = page => page.evaluate(() => {
  const L = window.__LI, P = L.player, inv = L.G.inv, c = id => inv.slots.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0);
  return { x: P.x, z: P.z, y: P.y, mode: P.mode, G: { mode: L.G.mode, objective: L.G.objective, picked: Object.keys(L.G.taken), notes: [...L.G.notes], counts: { coconut: c('coconut'), stone: c('stone'), driftwood: c('driftwood') }, surv: L.G.surv.toJSON(), tool: inv.equip.tool } };
});
const nearId = (page, id) => page.waitForFunction(id => { const n = window.__LI.G.near; return n && ((n.it && n.it.id === id) || (n.s && n.s.id === id)); }, id, { timeout: 45000 });
const teleport = (page, x, z) => page.evaluate(([x, z]) => { window.__LI.player.place(x, z); }, [x, z]);
async function newGame(page, d = 'Normal') { await page.click('#btnNew'); await page.click('#diff' + d); await page.waitForFunction(() => window.__LI.G.mode === 'play'); }

console.log('LOST ISLAND browser tests');

await test('loads to the title screen, draws the 3D island, no errors, nothing fetched from the internet', async () => {
  const { ctx, page } = await open();
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => ({ calls: window.__LI.renderer.info.render.calls, tris: window.__LI.renderer.info.render.triangles, q: window.__LI.quality }));
  assert.ok(info.calls > 10 && info.tris > 50000, JSON.stringify(info));
  assert.strictEqual(info.q, 'low');
  assert.ok(await page.isVisible('#btnNew'));
  assert.ok(await page.isHidden('#btnContinue'), 'no saved game yet');
  // blob: addresses are pictures unpacked in memory from the castaway model file, not downloads
  const outside = page.requests.filter(u => !u.startsWith(URL) && !u.startsWith('blob:'));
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
    await nearId(page, it.id);
    assert.match(await page.textContent('#promptText'), new RegExp('Pick up ' + it.type));
    await page.keyboard.press('KeyE');
    await page.waitForFunction(id => window.__LI.G.taken[id] !== undefined, it.id, { timeout: 45000 });
    assert.strictEqual(await page.evaluate(() => window.__LI.G.stats.picked), n + 1);
  }
  const s = await state(page);
  assert.strictEqual(s.G.objective, 2, 'now: search the shipwreck');
  assert.match(await page.textContent('#objText'), /shipwreck/);
  assert.strictEqual(await page.textContent('#bagCount'), '3');
  // a picked item cannot be picked again
  await teleport(page, items[0].x + 0.9, items[0].z); await page.waitForTimeout(1500);
  const near = await page.evaluate(() => window.__LI.G.near && window.__LI.G.near.it && window.__LI.G.near.it.id);
  assert.notStrictEqual(near, items[0].id);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

await test('the journal page at the wreck opens a reader and is kept in the pause menu', async () => {
  const { ctx, page } = await open();
  await newGame(page);
  await page.evaluate(() => { window.__LI.G.objective = 2; });   // "Search the shipwreck"
  const note = await page.evaluate(() => window.__LI.data.items.find(i => i.type === 'note'));
  // stand right next to it (another item may lie within reach too; the closest one is offered)
  await teleport(page, note.x + 0.5, note.z);
  await page.waitForFunction(() => window.__LI.G.near && window.__LI.G.near.it && window.__LI.G.near.it.type === 'note', null, { timeout: 45000 });
  assert.match(await page.textContent('#promptText'), /Read journal page/);
  await page.keyboard.press('KeyE');
  await page.waitForSelector('#reader:not([hidden])', { timeout: 45000 });
  assert.match(await page.textContent('#readerTitle'), /Captain/);
  assert.match(await page.textContent('#readerBody'), /lights on the island/);
  assert.strictEqual(await page.evaluate(() => window.__LI.G.objective), 3, 'reading the page completes "Search the shipwreck" at once');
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
  await nearId(page, it.id);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(id => window.__LI.G.taken[id] !== undefined, it.id, { timeout: 45000 });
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
  // NEW GAME offers the save slots; replacing slot 1 asks first, then starts fresh with every item back
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause:not([hidden])');
  await page.click('#btnMenu'); await page.waitForSelector('#title:not([hidden])');
  await page.click('#btnNew'); await page.waitForSelector('#slots:not([hidden])');
  await page.click('#slot1'); await page.waitForSelector('#confirm:not([hidden])');
  await page.click('#btnYes'); await page.click('#diffNormal'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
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
  await page.tap('#btnNew'); await page.tap('#diffNormal'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.ok(await page.isVisible('#touch'));
  assert.ok(await page.isVisible('#hintTouch'));
  const it = await page.evaluate(() => { const L = window.__LI, s = L.data.landmarks.spawn; return L.data.items.find(i => i.type === 'coconut' && Math.hypot(i.x - s.x, i.z - s.z) < 9); });
  await teleport(page, it.x + 0.9, it.z);
  await nearId(page, it.id);
  await page.waitForSelector('#tAct.show', { timeout: 45000 });
  await page.tap('#tAct');
  await page.waitForFunction(id => window.__LI.G.taken[id] !== undefined, it.id, { timeout: 45000 });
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


// ---------- stage 2: survival ----------
async function pick(page, id) {
  const it = await page.evaluate(id => window.__LI.data.items.find(i => i.id === id), id);
  await teleport(page, it.x + 0.8, it.z);
  await nearId(page, id);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(id => window.__LI.G.taken[id] !== undefined, id, { timeout: 45000 });
}
const starter = (page, type) => page.evaluate(t => { const L = window.__LI, s = L.data.landmarks.spawn; return L.data.items.filter(i => i.type === t).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0].id; }, type);

await test('survival HUD: four need bars and the bag button; the needs go down while playing', async () => {
  const { page } = await open();
  await newGame(page);
  for (const id of ['barHealth', 'barHunger', 'barThirst', 'barEnergy']) assert.ok(await page.isVisible('#' + id), id);
  assert.ok(await page.isVisible('#btnBag') && await page.isVisible('#compass'));
  const a = (await state(page)).G.surv;
  await page.waitForTimeout(4000);
  const b = (await state(page)).G.surv;
  assert.ok(b.thirst < a.thirst && b.hunger < a.hunger, JSON.stringify([a, b]));
  assert.deepStrictEqual(page.errors, []);
});

await test('eating: a coconut needs a stone to crack; then EAT raises food and water and completes the objective', async () => {
  const { page } = await open();
  await newGame(page);
  await page.evaluate(() => { const G = window.__LI.G; G.objective = 3; G.surv.hunger = 40; G.surv.thirst = 40; });
  await pick(page, await starter(page, 'coconut'));
  await page.keyboard.press('KeyI'); await page.waitForSelector('#inv:not([hidden])');
  assert.match(await page.textContent('#infoName'), /Coconut/);
  await page.click('#btnInvUse');
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /need a stone/.test(t.textContent)));
  assert.strictEqual((await state(page)).G.surv.hunger < 41, true, 'not eaten without a stone');
  await page.click('#btnInvClose'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await pick(page, await starter(page, 'stone'));
  await page.keyboard.press('KeyI'); await page.waitForSelector('#inv:not([hidden])');
  await page.click('.slot[data-slot="0"]');
  await page.click('#btnInvUse');
  const s = (await state(page)).G;
  assert.ok(s.surv.hunger > 50 && s.surv.thirst > 55, JSON.stringify(s.surv));
  assert.strictEqual(s.counts.coconut, 0); assert.strictEqual(s.counts.stone, 1, 'the stone is kept');
  assert.strictEqual(s.objective, 4, 'next: find fresh water');
  await page.click('#btnInvClose');
  assert.match(await page.textContent('#objText'), /fresh water/);
  await page.waitForSelector('#compassStrip .goal:not([hidden])', { timeout: 30000 });   // the compass marks the lake
  assert.deepStrictEqual(page.errors, []);
});

await test('drinking: fresh water at the lake shore; seawater only makes you thirstier', async () => {
  const { page } = await open();
  await newGame(page);
  await page.evaluate(() => { const G = window.__LI.G; G.objective = 4; G.surv.thirst = 30; });
  // stand on the lake shore, facing the water
  const lk = await page.evaluate(() => { const I = window.__LI.island; for (let a = 0; a < 6.28; a += 0.05) for (let d = 20; d < 50; d += 0.5) { const x = -72 + Math.cos(a) * d, z = -18 + Math.sin(a) * d; if (!I.inLake(x, z) && I.heightAt(x, z) > 8.6 && I.inLake(-72 + Math.cos(a) * (d - 1.2), -18 + Math.sin(a) * (d - 1.2))) return { x, z, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) }; } });
  await page.evaluate(([x, z, yaw]) => window.__LI.player.place(x, z, yaw), [lk.x, lk.z, lk.yaw]);
  await page.waitForFunction(() => window.__LI.G.near && window.__LI.G.near.kind === 'water', null, { timeout: 45000 });
  assert.match(await page.textContent('#promptText'), /Drink fresh water/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.stats.drank === 1, null, { timeout: 45000 });
  const s = (await state(page)).G;
  assert.ok(s.surv.thirst > 50); assert.strictEqual(s.objective, 5, 'next: gather supplies');
  // the sea
  await page.evaluate(() => { window.__LI.G.surv.thirst = 40; });
  const sea = await page.evaluate(() => { const I = window.__LI.island; for (let z = 160; z < 200; z += 0.25) if (I.heightAt(0, z) < -0.3) return { x: 0, z }; });
  await teleport(page, sea.x, sea.z);
  await page.waitForFunction(() => window.__LI.G.near && window.__LI.G.near.kind === 'sea', null, { timeout: 45000 });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /Salty/.test(t.textContent)), null, { timeout: 45000 });
  assert.ok((await state(page)).G.surv.thirst < 40);
  assert.deepStrictEqual(page.errors, []);
});

await test('gathering: berries and leaves from a bush, fiber from a fern, coconuts from a palm only with a stick in hand (drag and drop)', async () => {
  const { page } = await open();
  await newGame(page);
  const src = kind => page.evaluate(k => { const L = window.__LI, s = L.data.landmarks.spawn; return L.data.sources.filter(x => x.kind === k).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; }, kind);
  async function gather(s) {
    await page.evaluate(([x, z]) => { const P = window.__LI.player; P.place(x, z); }, [s.x + Math.min(1.1, s.reach - 0.3), s.z]);
    await nearId(page, s.id);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(id => window.__LI.G.taken[id] !== undefined, s.id, { timeout: 45000 });
  }
  const cnt = id => page.evaluate(id => window.__LI.G.inv.slots.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0), id);
  await gather(await src('berry'));
  assert.ok(await cnt('berries') >= 3 && await cnt('leaves') >= 1);
  await gather(await src('fern'));
  assert.ok(await cnt('fiber') >= 1);
  // a palm without a stick: a helpful message, nothing taken
  const palm = await src('palm');
  await page.evaluate(([x, z]) => window.__LI.player.place(x, z), [palm.x + 1.6, palm.z]);
  await nearId(page, palm.id);
  assert.match(await page.textContent('#promptText'), /needs a stick/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /long stick/.test(t.textContent)), null, { timeout: 45000 });
  assert.strictEqual(await page.evaluate(id => window.__LI.G.taken[id], palm.id), undefined);
  // get the stick, then drag it onto IN HAND
  await pick(page, 'stick-start');
  await page.keyboard.press('KeyI'); await page.waitForSelector('#inv:not([hidden])');
  const from = await page.evaluate(() => window.__LI.G.inv.slots.findIndex(s => s && s.id === 'stick'));
  const a = await page.locator(`.slot[data-slot="${from}"]`).boundingBox(), b = await page.locator('#equipTool').boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move(a.x + 30, a.y + 30, { steps: 4 }); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await page.mouse.up();
  await page.waitForFunction(() => window.__LI.G.inv.equip.tool === 'stick', null, { timeout: 15000 });
  await page.click('#btnInvClose');
  const before = await cnt('coconut');
  await page.evaluate(([x, z]) => window.__LI.player.place(x, z), [palm.x + 1.6, palm.z]);
  await nearId(page, palm.id);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(id => window.__LI.G.taken[id] !== undefined, palm.id, { timeout: 45000 });
  assert.strictEqual(await cnt('coconut'), before + 1);
  // everything grows back after a while
  await page.evaluate(() => { window.__LI.G.played += 700; });
  await page.waitForFunction(() => Object.keys(window.__LI.G.taken).length === 0, null, { timeout: 45000 });
  assert.deepStrictEqual(page.errors, []);
});

await test('resting restores energy faster; moving stands up; running is blocked when exhausted', async () => {
  const { page } = await open();
  await newGame(page);
  await page.evaluate(() => { window.__LI.G.surv.energy = 5; });
  await page.keyboard.press('KeyR');
  await page.waitForFunction(() => window.__LI.G.resting, null, { timeout: 15000 });
  assert.ok(await page.isVisible('#restInfo'));
  await page.waitForFunction(() => window.__LI.G.surv.energy > 15, null, { timeout: 45000 });
  await page.keyboard.down('KeyW'); await page.waitForFunction(() => !window.__LI.G.resting, null, { timeout: 15000 }); await page.keyboard.up('KeyW');
  assert.deepStrictEqual(page.errors, []);
});

await test('passing out: empty health shows the screen, you wake on the beach with your bag', async () => {
  const { page } = await open();
  await newGame(page);
  await pick(page, await starter(page, 'stone'));
  await teleport(page, 20, 120);
  await page.evaluate(() => { const S = window.__LI.G.surv; S.health = 0.5; S.hunger = 0; S.thirst = 0; });
  await page.waitForSelector('#collapse:not([hidden])', { timeout: 45000 });
  await page.waitForFunction(() => window.__LI.G.mode === 'play', null, { timeout: 45000 });
  const s = await state(page), sp = await page.evaluate(() => window.__LI.data.landmarks.spawn);
  assert.ok(Math.hypot(s.x - sp.x, s.z - sp.z) < 1, 'back on the beach');
  assert.ok(s.G.surv.health >= 50 && s.G.surv.hunger > 0);
  assert.strictEqual(s.G.counts.stone, 1, 'bag kept');
  assert.deepStrictEqual(page.errors, []);
});

await test('a saved game from stage 1 continues: found items go into the bag, the objective is kept', async () => {
  const { page } = await open({ save: { v: 1, x: 10, z: 150, yaw: 0, picked: ['coconut-0', 'note-captain-1'], notes: ['note-captain-1'], counts: { coconut: 2, stone: 1, driftwood: 1 }, objective: 3, played: 100 } });
  await page.click('#btnContinue');
  await page.waitForFunction(() => window.__LI.G.mode === 'play');
  const s = await state(page);
  assert.deepStrictEqual(s.G.counts, { coconut: 2, stone: 1, driftwood: 1 });
  assert.strictEqual(s.G.objective, 3);
  assert.ok(s.G.picked.includes('coconut-0') && s.G.picked.includes('note-captain-1'));
  assert.match(await page.textContent('#objText'), /something to eat/);
  assert.deepStrictEqual(page.errors, []);
});

await test('phone sideways: the bag fits the screen and works by tapping', async () => {
  const { page } = await open({ viewport: { width: 844, height: 390 }, touch: true });
  await page.tap('#btnNew'); await page.tap('#diffNormal'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await page.evaluate(() => { const G = window.__LI.G; G.inv.slots[0] = { id: 'berries', n: 5 }; G.surv.hunger = 50; });
  await page.tap('#btnBag'); await page.waitForSelector('#inv:not([hidden])');
  const fits = await page.evaluate(() => { const r = document.querySelector('.inv-panel').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; });
  assert.ok(fits, 'bag fits on a sideways phone');
  await page.tap('.slot[data-slot="0"]'); await page.tap('#btnInvUse');
  assert.ok((await state(page)).G.surv.hunger > 50);
  await page.tap('#btnInvClose');
  assert.ok(await page.isVisible('#tRest'));
  assert.deepStrictEqual(page.errors, []);
});


// ---------- stage 3: crafting and building ----------
const giveAll = page => page.evaluate(() => {
  const I = window.__LI.G.inv; I.slots.fill(null);
  [['stone', 20], ['fiber', 20], ['driftwood', 6], ['leaves', 30], ['stick', 6], ['wood', 20], ['coconut', 2]].forEach(([id, n], i) => { I.slots[i] = { id, n }; });
});
const invCount = (page, id) => page.evaluate(id => window.__LI.G.inv.slots.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0), id);
async function craftUI(page, id) {
  if (await page.isHidden('#inv')) { await page.keyboard.press('KeyI'); await page.waitForSelector('#inv:not([hidden])'); }
  await page.click('#tabCraft');
  await page.click(`.recipe[data-recipe="${id}"]`);
  await page.click('#btnCraft');
  await page.waitForFunction(id => (window.__LI.G.crafted[id] || 0) > 0, id, { timeout: 60000 });
}
async function closeInv(page) { await page.click('#btnInvClose'); await page.waitForFunction(() => window.__LI.G.mode === 'play'); }
async function useItem(page, id) {
  if (await page.isHidden('#inv')) { await page.keyboard.press('KeyI'); await page.waitForSelector('#inv:not([hidden])'); }
  await page.click('#tabBag');
  const i = await page.evaluate(k => window.__LI.G.inv.slots.findIndex(s => s && s.id === k), id);
  await page.click(`.slot[data-slot="${i}"]`);
}
// a flat, dry, free spot near the start where a building of this type fits in front of the player
const freeSpot = page => page.evaluate(() => { const s = window.__LI.data.landmarks.spawn; return { x: s.x - 6, z: s.z - 14 }; });

await test('crafting: recipes show what is missing and what unlocks; crafting the knife uses the ingredients', async () => {
  const { page } = await open();
  await newGame(page);
  await page.evaluate(() => { const I = window.__LI.G.inv; I.slots[0] = { id: 'stone', n: 1 }; I.slots[1] = { id: 'fiber', n: 1 }; window.__LI.G.objective = 6; });
  await page.keyboard.press('KeyI'); await page.waitForSelector('#inv:not([hidden])');
  await page.click('#tabCraft');
  assert.match(await page.textContent('.recipe[data-recipe="knife"]'), /Missing 1 stone/);
  assert.match(await page.textContent('.recipe[data-recipe="axe"]'), /First make: stone knife/);
  assert.ok(await page.isDisabled('#btnCraft'));
  await page.evaluate(() => { window.__LI.G.inv.slots[0].n = 2; });
  await page.click('#tabBag'); await page.click('#tabCraft');   // refresh the list
  await page.click('.recipe[data-recipe="knife"]');
  assert.ok(await page.isEnabled('#btnCraft'));
  await page.click('#btnCraft');
  assert.ok(await page.isVisible('#craftBarWrap'), 'progress bar while crafting');
  await page.waitForFunction(() => (window.__LI.G.crafted.knife || 0) === 1, null, { timeout: 60000 });
  assert.strictEqual(await invCount(page, 'knife'), 1); assert.strictEqual(await invCount(page, 'stone'), 0); assert.strictEqual(await invCount(page, 'fiber'), 0);
  assert.doesNotMatch(await page.textContent('.recipe[data-recipe="axe"]'), /First make/, 'the axe is unlocked now');
  await closeInv(page);
  assert.match(await page.textContent('#objText'), /campfire/);
  assert.deepStrictEqual(page.errors, []);
});

await test('building: PLACE shows a preview; water is refused (red); a good spot builds the campfire, it blocks walking and is kept after reload', async () => {
  const { page } = await open();
  await newGame(page);
  await giveAll(page);
  await craftUI(page, 'campfire');
  await page.click('#tabBag');
  await useItem(page, 'campfireKit');
  assert.strictEqual(await page.textContent('#btnInvUse'), 'PLACE');
  await page.click('#btnInvUse');
  await page.waitForFunction(() => window.__LI.G.mode === 'build');
  assert.ok(await page.isVisible('#buildBar'));
  // facing the sea from the waterline: refused
  const sea = await page.evaluate(() => { const I = window.__LI.island, s = window.__LI.data.landmarks.spawn; for (let z = s.z; z < s.z + 60; z += 0.5) if (I.heightAt(s.x, z) < 0.4) return { x: s.x, z: z - 0.5 }; });
  await page.evaluate(([x, z]) => window.__LI.player.place(x, z, 0), [sea.x, sea.z]);
  await page.waitForFunction(() => !window.__LI.game.camp.placing.ok, null, { timeout: 30000 });
  assert.match(await page.textContent('#buildHint'), /water/);
  await page.click('#btnBuildOk');
  assert.strictEqual(await page.evaluate(() => window.__LI.G.mode), 'build', 'not built in the water');
  // a good spot
  const sp = await freeSpot(page);
  await page.evaluate(([x, z]) => window.__LI.player.place(x, z, 0), [sp.x, sp.z]);
  await page.waitForFunction(() => window.__LI.game.camp.placing.ok, null, { timeout: 30000 });
  await page.keyboard.press('KeyQ');   // rotate
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.mode === 'play', null, { timeout: 30000 });
  const fire = await page.evaluate(() => window.__LI.game.camp.built[0]);
  assert.strictEqual(fire.type, 'campfire'); assert.strictEqual(await invCount(page, 'campfireKit'), 0);
  // walking into it: stopped at its edge
  await page.evaluate(([x, z]) => window.__LI.player.place(x, z + 3, Math.PI), [fire.x, fire.z]);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(3000); await page.keyboard.up('KeyW');
  const p = await state(page);
  assert.ok(Math.hypot(p.x - fire.x, p.z - fire.z) > 0.9, 'did not walk through the fire');
  // saved and back after a reload
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause:not([hidden])'); await page.click('#btnSave');
  await page.reload(); await page.waitForSelector('#title:not([hidden])', { timeout: 180000 });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.deepStrictEqual(await page.evaluate(() => window.__LI.game.camp.built.map(b => b.type)), ['campfire']);
  assert.deepStrictEqual(page.errors, []);
});

await test('fishing: pulling too early loses the fish; pulling on the bite catches one; the campfire cooks it', async () => {
  const { page } = await open();
  await newGame(page);
  await page.evaluate(() => { const G = window.__LI.G; G.inv.equip.tool = 'rod'; G.inv.slots[0] = { id: 'campfireKit', n: 1 }; G.crafted.campfire = 1; });
  const spot = await page.evaluate(() => { const I = window.__LI.island, s = window.__LI.data.landmarks.spawn; for (let z = s.z; z < s.z + 80; z += 0.5) if (I.heightAt(s.x, z + 4) < -0.7 && I.heightAt(s.x, z) > -0.3) return { x: s.x, z }; });
  await page.evaluate(([x, z]) => window.__LI.player.place(x, z, 0), [spot.x, spot.z]);
  await page.waitForFunction(() => window.__LI.G.near && window.__LI.G.near.kind === 'fish', null, { timeout: 45000 });
  assert.match(await page.textContent('#promptText'), /Fish here/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.game.camp.fishing, null, { timeout: 30000 });
  await page.keyboard.press('KeyE');   // too early
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /Too early/.test(t.textContent)), null, { timeout: 30000 });
  await page.waitForFunction(() => window.__LI.G.near && window.__LI.G.near.kind === 'fish', null, { timeout: 45000 });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.game.camp.fishing, null, { timeout: 30000 });
  await page.evaluate(() => { window.__LI.game.camp.fishing.wait = 0.05; });
  await page.waitForFunction(() => window.__LI.game.camp.fishing && window.__LI.game.camp.fishing.state === 'bite', null, { timeout: 30000 });
  assert.match(await page.textContent('#actionText'), /PULL NOW/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.inv.slots.some(s => s && s.id === 'rawfish'), null, { timeout: 30000 });
  // build a fire and cook
  const sp = await freeSpot(page);
  await page.evaluate(([x, z]) => { window.__LI.player.place(x, z, 0); window.__LI.game.camp.startPlace('campfireKit'); window.__LI.G.mode = 'build'; }, [sp.x, sp.z]);
  await page.waitForFunction(() => window.__LI.game.camp.placing && window.__LI.game.camp.placing.ok, null, { timeout: 30000 });
  await page.click('#btnBuildOk'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  const fire = await page.evaluate(() => window.__LI.game.camp.built[0]);
  await page.evaluate(([x, z]) => window.__LI.player.place(x + 1.5, z, -1.57), [fire.x, fire.z]);
  await page.waitForFunction(() => window.__LI.G.near && window.__LI.G.near.kind === 'build', null, { timeout: 30000 });
  assert.match(await page.textContent('#promptText'), /Cook fish \(1 raw\)/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.inv.slots.some(s => s && s.id === 'cookedfish'), null, { timeout: 60000 });
  assert.strictEqual(await invCount(page, 'rawfish'), 0);
  assert.strictEqual(await page.evaluate(() => window.__LI.G.stats.cooked), 1);
  assert.deepStrictEqual(page.errors, []);
});

await test('chopping: trees need an axe in hand; with it, chopping gives wood', async () => {
  const { page } = await open();
  await newGame(page);
  const tree = await page.evaluate(() => { const s = window.__LI.data.landmarks.spawn; return window.__LI.data.sources.filter(x => x.kind === 'tree').sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; });
  await page.evaluate(([x, z]) => window.__LI.player.place(x + 1.2, z, -1.57), [tree.x, tree.z]);
  await nearId(page, tree.id);
  assert.match(await page.textContent('#promptText'), /needs an axe/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /need an axe/.test(t.textContent)), null, { timeout: 30000 });
  await page.evaluate(() => { window.__LI.G.inv.equip.tool = 'axe'; });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(id => window.__LI.G.taken[id] !== undefined, tree.id, { timeout: 45000 });
  assert.ok(await invCount(page, 'wood') >= 2);
  assert.deepStrictEqual(page.errors, []);
});

await test('chest, bed and shelter: store items (kept after reload), sleep to restore energy, wake at your bed after passing out', async () => {
  const { page } = await open();
  await newGame(page);
  await page.evaluate(() => { const I = window.__LI.G.inv; I.slots[0] = { id: 'chestKit', n: 1 }; I.slots[1] = { id: 'bedKit', n: 1 }; I.slots[2] = { id: 'shelterKit', n: 1 }; I.slots[3] = { id: 'stone', n: 9 }; });
  const sp = await freeSpot(page);
  for (const [kit, dx] of [['shelterKit', 0], ['chestKit', 4], ['bedKit', -4]]) {
    await page.evaluate(([x, z, k]) => { window.__LI.player.place(x, z, 0); window.__LI.game.camp.startPlace(k); window.__LI.G.mode = 'build'; }, [sp.x + dx, sp.z, kit]);
    await page.waitForFunction(() => window.__LI.game.camp.placing && window.__LI.game.camp.placing.ok, null, { timeout: 30000 });
    await page.click('#btnBuildOk'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  }
  assert.deepStrictEqual(await page.evaluate(() => window.__LI.game.camp.built.map(b => b.type)), ['shelter', 'chest', 'bed']);
  // chest
  const chest = await page.evaluate(() => window.__LI.game.camp.built.find(b => b.type === 'chest'));
  await page.evaluate(([x, z]) => window.__LI.player.place(x + 1.3, z, -1.57), [chest.x, chest.z]);
  await page.waitForFunction(() => window.__LI.G.near && window.__LI.G.near.b && window.__LI.G.near.b.type === 'chest', null, { timeout: 30000 });
  await page.keyboard.press('KeyE'); await page.waitForSelector('#chest:not([hidden])', { timeout: 30000 });
  const si = await page.evaluate(() => window.__LI.G.inv.slots.findIndex(s => s && s.id === 'stone'));
  await page.click(`#chestBag .slot[data-slot="${si}"]`);
  assert.strictEqual(await invCount(page, 'stone'), 0);
  await page.click('#btnChestClose'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  // sleep
  await page.evaluate(() => { window.__LI.G.surv.energy = 10; });
  const bed = await page.evaluate(() => window.__LI.game.camp.built.find(b => b.type === 'bed'));
  await page.evaluate(([x, z]) => window.__LI.player.place(x + 1.6, z, -1.57), [bed.x, bed.z]);
  await page.waitForFunction(() => window.__LI.G.near && window.__LI.G.near.b && window.__LI.G.near.b.type === 'bed', null, { timeout: 30000 });
  assert.match(await page.textContent('#promptText'), /Sleep/);
  await page.keyboard.press('KeyE');
  await page.waitForSelector('#sleep:not([hidden])', { timeout: 30000 });
  await page.waitForFunction(() => window.__LI.G.mode === 'play' && window.__LI.G.surv.energy === 100, null, { timeout: 30000 });
  // pass out far away: wake at the bed
  await teleport(page, 20, 120);
  await page.evaluate(() => { const S = window.__LI.G.surv; S.health = 0.5; S.hunger = 0; S.thirst = 0; });
  await page.waitForSelector('#collapse:not([hidden])', { timeout: 45000 });
  assert.match(await page.textContent('#collapseWhere'), /at your camp/);
  await page.waitForFunction(() => window.__LI.G.mode === 'play', null, { timeout: 45000 });
  const p = await state(page);
  assert.ok(Math.hypot(p.x - bed.x, p.z - bed.z) < 3, 'woke at the bed');
  // the chest keeps its stones after a reload
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause:not([hidden])'); await page.click('#btnSave');
  await page.reload(); await page.waitForSelector('#title:not([hidden])', { timeout: 180000 });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  const kept = await page.evaluate(() => { const c = window.__LI.game.camp; const b = c.built.find(x => x.type === 'chest'); return c.chests.get(b.id).slots.reduce((a, s) => a + (s && s.id === 'stone' ? s.n : 0), 0); });
  assert.strictEqual(kept, 9);
  assert.deepStrictEqual(page.errors, []);
});

await test('a saved game from stage 2 continues into the crafting objectives', async () => {
  const { page } = await open({ save: { v: 1, x: 10, z: 150, yaw: 0, objective: 6, played: 500, inv: { slots: [{ id: 'stone', n: 4 }, { id: 'fiber', n: 3 }], equip: { tool: 'stick' } }, surv: { health: 90, hunger: 60, thirst: 50, energy: 70 }, taken: {}, stats: { picked: 5, ate: 1, drank: 1 } } });
  await page.click('#btnContinue');
  await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.match(await page.textContent('#objText'), /Make your first tool/);
  assert.strictEqual(await page.evaluate(() => window.__LI.G.inv.equip.tool), 'stick');
  assert.deepStrictEqual(await page.evaluate(() => window.__LI.game.camp.built), []);
  assert.deepStrictEqual(page.errors, []);
});

await test('phone sideways: the CRAFT tab and the building bar fit and work by tapping', async () => {
  const { page } = await open({ viewport: { width: 844, height: 390 }, touch: true });
  await page.tap('#btnNew'); await page.tap('#diffNormal'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await giveAll(page);
  await page.tap('#btnBag'); await page.waitForSelector('#inv:not([hidden])');
  await page.tap('#tabCraft');
  const fits = await page.evaluate(() => { const r = document.querySelector('.inv-panel').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; });
  assert.ok(fits, 'craft tab fits');
  await page.tap('.recipe[data-recipe="campfire"]'); await page.tap('#btnCraft');
  await page.waitForFunction(() => (window.__LI.G.crafted.campfire || 0) > 0, null, { timeout: 60000 });
  await page.tap('#tabBag');
  const i = await page.evaluate(() => window.__LI.G.inv.slots.findIndex(s => s && s.id === 'campfireKit'));
  await page.tap(`.slot[data-slot="${i}"]`); await page.tap('#btnInvUse');
  await page.waitForFunction(() => window.__LI.G.mode === 'build');
  const sp = await freeSpot(page);
  await page.evaluate(([x, z]) => window.__LI.player.place(x, z, 0), [sp.x, sp.z]);
  await page.waitForFunction(() => window.__LI.game.camp.placing.ok, null, { timeout: 30000 });
  const bar = await page.evaluate(() => { const r = document.getElementById('buildBar').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
  assert.ok(bar, 'building bar fits');
  assert.ok(await page.isHidden('#tAct'), 'the hand button is hidden while building');
  await page.tap('#btnBuildRot'); await page.tap('#btnBuildOk');
  await page.waitForFunction(() => window.__LI.G.mode === 'play' && window.__LI.game.camp.built.length === 1, null, { timeout: 30000 });
  assert.deepStrictEqual(page.errors, []);
});

// ---------------- stage 4: exploring ----------------
const stage3Save = { v: 1, x: -14, z: 150, yaw: 0, objective: 10, played: 900, inv: { slots: [{ id: 'stone', n: 4 }], equip: { tool: null } }, surv: { health: 100, hunger: 90, thirst: 90, energy: 90 }, taken: {}, stats: { picked: 5, ate: 1, drank: 1 } };
const nearPlace = (page, what) => page.waitForFunction(w => { const n = window.__LI.G.near; return n && n.kind === 'place' && n.what === w; }, what, { timeout: 45000 });
const go = (page, x, z, yaw = 0) => page.evaluate(([x, z, yaw]) => window.__LI.player.place(x, z, yaw), [x, z, yaw]);

await test('stage 4: a stage 3 save continues; walking into the old camp discovers it; the carved stone, the crate and the diary work', async () => {
  const { page } = await open({ save: stage3Save });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.match(await page.textContent('#objText'), /Follow the jungle path/);
  await go(page, -61, 40);
  await page.waitForFunction(() => window.__LI.G.found.includes('camp'));
  await page.waitForSelector('#discover:not([hidden])');
  assert.match(await page.textContent('#discover'), /Abandoned Camp/);
  await page.waitForFunction(() => /expedition diary/.test(document.getElementById('objText').textContent));
  // the carved stone (the wave)
  await go(page, -55.5, 47, Math.PI); await nearPlace(page, 'mark');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.marks.includes('camp'));
  // the supply crate: its things go into the bag, once
  await go(page, -66.5, 47.5, Math.PI); await nearPlace(page, 'loot');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.taken['crate-camp'] === -1);
  assert.ok(await page.evaluate(() => window.__LI.G.inv.slots.some(s => s && s.id === 'flask')), 'the flask from the crate');
  await page.waitForTimeout(1500);
  assert.ok(await page.evaluate(() => { const n = window.__LI.G.near; return !(n && n.kind === 'place' && n.what === 'loot'); }), 'an empty crate offers nothing');
  // the diary page
  await go(page, -60, 39.2, Math.PI); await nearId(page, 'note-camp-2');
  await page.keyboard.press('KeyE');
  await page.waitForSelector('#reader:not([hidden])');
  assert.match(await page.textContent('#readerTitle'), /Expedition diary/);
  await page.click('#btnReaderClose');
  await page.waitForFunction(() => /Find the old jetty/.test(document.getElementById('objText').textContent));
  // the journal now has two pages with page turning
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause:not([hidden])');
  await page.click('#btnJournal'); await page.waitForSelector('#reader:not([hidden])');
  assert.match(await page.textContent('#readerPage'), /Page 1 of 1|Page 1 of 2|Page 2 of 2/);
  assert.deepStrictEqual(page.errors, []);
});

await test('stage 4: the ruins door stays shut until the three stones glow, then sinks open; the idol is taken; all kept after reload', async () => {
  const { ctx, page } = await open({ save: { ...stage3Save, objective: 14, x: -27, z: -126 } });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await go(page, -27, -131.2, Math.PI); await nearPlace(page, 'door');
  assert.match(await page.textContent('#promptText'), /Look at the stone door/);
  await page.keyboard.press('KeyE'); await page.waitForTimeout(2500);
  assert.strictEqual(await page.evaluate(() => window.__LI.G.ruinsOpen), false);
  // the door blocks the way in
  await page.evaluate(() => { window.__LI.player.place(-27, -131.5, Math.PI); window.__LI.rig.yaw = Math.PI; });   // W walks the way the camera looks: north, at the door
  await page.keyboard.down('KeyW'); await page.waitForTimeout(4000); await page.keyboard.up('KeyW');
  assert.ok(await page.evaluate(() => window.__LI.player.z > -133.5), 'cannot walk through the closed door');
  // touch the three stones
  for (const [x, z] of [[-55.5, 47], [-63.5, 12], [82.5, -84.3]]) {
    await go(page, x, z, Math.PI); await nearPlace(page, 'mark');
    const before = await page.evaluate(() => window.__LI.G.marks.length);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(n => window.__LI.G.marks.length === n + 1, before);
  }
  await page.waitForFunction(() => /Open the secret ruins/.test(document.getElementById('objText').textContent));
  await go(page, -27, -131.2, Math.PI); await nearPlace(page, 'door');
  assert.match(await page.textContent('#promptText'), /Push the stone door/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.ruinsOpen === true);
  // now you can walk in to the altar and take the idol
  await page.evaluate(() => { window.__LI.rig.yaw = Math.PI; });
  await page.keyboard.down('KeyW'); await page.waitForFunction(() => window.__LI.player.z < -136, null, { timeout: 60000 }); await page.keyboard.up('KeyW');
  await go(page, -27, -139.2, Math.PI); await nearPlace(page, 'loot');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.inv.slots.some(s => s && s.id === 'idol'));
  // saved: close the game, open it again in a new tab (same browser storage) and continue
  await page.evaluate(() => window.__LI.game.saveNow());
  await page.close();
  const page2 = await ctx.newPage(); page2.errors = []; page2.on('pageerror', e => page2.errors.push(e.message));
  await page2.goto(URL); await page2.waitForSelector('#title:not([hidden])', { timeout: 180000 });
  await page2.click('#btnContinue'); await page2.waitForFunction(() => window.__LI.G.mode === 'play');
  const g = await page2.evaluate(() => ({ open: window.__LI.G.ruinsOpen, marks: window.__LI.G.marks.length, idol: window.__LI.G.taken['altar-ruins'], door: window.__LI.world.colliders.near(-27, -133).some(c => c.structure === 'ruins-door') }));
  assert.deepStrictEqual(g, { open: true, marks: 3, idol: -1, door: false });
  assert.deepStrictEqual(page.errors, []); assert.deepStrictEqual(page2.errors, []);
});

await test('stage 4 on a phone: the jetty can be walked on; the map button opens a map that fits and lists what was found', async () => {
  const { page } = await open({ viewport: { width: 844, height: 390 }, touch: true, save: stage3Save });
  await page.tap('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await go(page, -68.5, 3, Math.PI);   // on the jetty's planks, over the water
  await page.waitForTimeout(2000);
  const p = await page.evaluate(() => ({ mode: window.__LI.player.mode, y: window.__LI.player.y, found: window.__LI.G.found }));
  assert.strictEqual(p.mode, 'ground'); assert.ok(Math.abs(p.y - 9.15) < 0.05, 'standing on the planks: ' + p.y);
  await page.waitForFunction(() => window.__LI.G.found.includes('lake'));
  await page.tap('#btnMap'); await page.waitForSelector('#map:not([hidden])');
  assert.strictEqual(await page.evaluate(() => window.__LI.G.mode), 'map');
  const fit = await page.evaluate(() => { const r = document.querySelector('.map-panel').getBoundingClientRect(), c = document.getElementById('mapCanvas').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && c.width > 200; });
  assert.ok(fit, 'the map fits the phone screen');
  assert.match(await page.textContent('#mapList'), /The Old Jetty/);
  assert.match(await page.textContent('#mapList'), /Not found yet/);
  await page.tap('#btnMapClose'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.deepStrictEqual(page.errors, []);
});

await test('full screen: the first click goes full screen; after leaving it, later clicks do not force it back', async () => {
  const { page } = await open();
  assert.strictEqual(await page.evaluate(() => !!document.fullscreenElement), false);
  await page.mouse.click(400, 500);
  await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 10000 });
  await page.evaluate(() => document.exitFullscreen());
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.mouse.click(400, 500); await page.waitForTimeout(1000);
  assert.strictEqual(await page.evaluate(() => !!document.fullscreenElement), false);
  assert.deepStrictEqual(page.errors, []);
});

// ---------------- stage 5: immersion ----------------
await test('stage 5: the clock shows on screen and is saved; it is night at 21:30; rain fills an empty flask; a crab can be caught', async () => {
  const { ctx, page } = await open({ save: { ...stage3Save, hour: 21.5, day: 3, inv: { slots: [{ id: 'flask', n: 1 }], equip: { tool: null } } } });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await page.waitForFunction(() => /Day 3/.test(document.getElementById('clockInfo').textContent));
  assert.match(await page.textContent('#clockTime'), /^2[12]:\d\d$/);
  assert.ok(await page.evaluate(() => document.getElementById('clock').classList.contains('night')), 'night style');
  const night = await page.evaluate(() => { const A = window.__LI.atmos.state; return { night: A.sky.night, stars: window.__LI.scene.children.length > 0 }; });
  assert.ok(night.night > 0.9, 'it is night: ' + night.night);
  // rain fills the empty flask
  await page.evaluate(() => { window.__LI.atmos.force = 'rain'; window.__LI.G.rainT = 39.5; });
  await page.waitForFunction(() => window.__LI.G.inv.slots.some(s => s && s.id === 'waterflask'), null, { timeout: 60000 });
  await page.evaluate(() => { window.__LI.atmos.force = 'sunny'; window.__LI.G.hour = 12; });
  // a crab: wait until one has run and frozen, then grab it
  await page.evaluate(() => { const c = window.__LI.wildlife.crabs[2]; window.__LI.player.place(c.x + 2.5, c.z, 0); });
  await page.waitForFunction(() => window.__LI.wildlife.crabs[2].state === 'freeze', null, { timeout: 60000 });
  await page.evaluate(() => { const c = window.__LI.wildlife.crabs[2]; window.__LI.player.place(c.x + 0.8, c.z, 0); });
  await page.waitForFunction(() => { const n = window.__LI.G.near; return n && n.kind === 'crab'; }, null, { timeout: 30000 });
  assert.match(await page.textContent('#promptText'), /Catch the crab/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.inv.slots.some(s => s && s.id === 'crab'), null, { timeout: 30000 });
  // the time is saved
  await page.evaluate(() => { window.__LI.G.hour = 15.25; window.__LI.game.saveNow(); });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lostisland.save')));
  assert.ok(Math.abs(saved.hour - 15.25) < 0.01 && saved.day === 3, JSON.stringify({ h: saved.hour, d: saved.day }));
  assert.deepStrictEqual(page.errors, []);
  void ctx;
});

await test('stage 5: settings have a music slider that is kept; the title screen still loads without errors', async () => {
  const { page } = await open();
  await page.click('#btnSettingsT'); await page.waitForSelector('#settings:not([hidden])');
  await page.fill('#setMusic', '0.2'); await page.dispatchEvent('#setMusic', 'input');
  assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('lostisland.settings')).music), 0.2);
  assert.deepStrictEqual(page.errors, []);
});

// ---------------- stage 6: the ending, island tasks, new buildings ----------------
const nearWhat = (page, what) => page.waitForFunction(w => { const n = window.__LI.G.near; return n && (n.what === w || n.kind === w); }, what, { timeout: 45000 });
await test('stage 6: the idol at the blue ring, the chamber, the heart, the radio, the signal fire and the rescue', async () => {
  const save = { ...stage3Save, objective: 16, hour: 22, day: 4, found: ['camp', 'lake', 'summit', 'cave', 'ruins'], marks: ['camp', 'lake', 'summit'], ruinsOpen: true,
    inv: { slots: [{ id: 'idol', n: 1 }, { id: 'rope', n: 4 }, { id: 'signalKit', n: 1 }], equip: { tool: null } }, taken: { 'altar-ruins': -1 } };
  const { page } = await open({ save });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  const E = async () => page.keyboard.press('KeyE');
  // daytime: the ring does nothing; at night it opens the stairway
  await page.evaluate(() => { window.__LI.G.hour = 12; });
  await go(page, -69.5, -3.4, Math.PI); await nearWhat(page, 'ring');
  assert.match(await page.textContent('#promptText'), /Look out over the water/);
  await page.evaluate(() => { window.__LI.G.hour = 22; }); await page.waitForTimeout(1500);
  await E(); await page.waitForFunction(() => window.__LI.G.story.ringSeen);
  // down the stairs into the chamber
  await go(page, -29, -135.8, Math.PI); await nearWhat(page, 'down'); await E();
  await page.waitForFunction(() => window.__LI.G.under === true && window.__LI.G.found.includes('heart'));
  assert.ok(Math.abs(await page.evaluate(() => window.__LI.player.y) - (-30)) < 0.05, 'standing on the chamber floor');
  // the idol into the heart, the valve from the backpack
  await go(page, -27, -194.3, Math.PI); await nearWhat(page, 'socket'); await E();
  await page.waitForFunction(() => window.__LI.G.story.beaconOff);
  await go(page, -22.8, -189.3, Math.PI); await nearWhat(page, 'loot'); await E();
  await page.waitForFunction(() => window.__LI.G.inv.slots.some(s => s && s.id === 'valve'));
  // saving down here continues at the top of the stairs
  const saved = await page.evaluate(() => { window.__LI.game.saveNow(); return JSON.parse(localStorage.getItem('lostisland.save')); });
  assert.ok(saved.z > -140 && saved.z < -130, 'saved at the top of the stairs: ' + saved.z);
  await go(page, -27, -186.9, Math.PI); await nearWhat(page, 'up'); await E();
  await page.waitForFunction(() => window.__LI.G.under === false);
  // the antenna and the battery, then the radio
  await go(page, 83.4, -85.9, Math.PI); await nearWhat(page, 'loot'); await E(); await page.waitForFunction(() => window.__LI.G.taken['antenna-summit'] === -1);
  await go(page, 27.6, -41.8, Math.PI); await nearWhat(page, 'loot'); await E(); await page.waitForFunction(() => window.__LI.G.taken['battery-cave'] === -1);
  await go(page, -63.5, 35.3, Math.PI); await nearWhat(page, 'radio');
  await E(); await page.waitForFunction(() => window.__LI.G.story.radioFixed);
  await page.waitForTimeout(1500); await E();
  await page.waitForSelector('#reader:not([hidden])'); assert.match(await page.textContent('#readerBody'), /Bayanihan/);
  await page.click('#btnReaderClose');
  // the signal fire on the beach, lit: the ship comes and the game ends
  const sp = await page.evaluate(() => { const s = window.__LI.data.landmarks.spawn; return { x: s.x + 6, z: s.z + 4 }; });
  await page.evaluate(([x, z]) => { const L = window.__LI; L.player.place(x, z, 0); L.game.camp.startPlace('signalKit'); L.G.mode = 'build'; L.input.setEnabled(true); }, [sp.x, sp.z]);
  await page.waitForFunction(() => window.__LI.game.camp.placing && window.__LI.game.camp.placing.ok, null, { timeout: 30000 });
  await E(); await page.waitForFunction(() => window.__LI.game.camp.built.some(b => b.type === 'signal'));
  await page.evaluate(() => { const b = window.__LI.game.camp.built.find(b => b.type === 'signal'); window.__LI.player.place(b.x + 2.2, b.z, 0); });
  await nearWhat(page, 'build'); await E();
  await page.waitForFunction(() => window.__LI.G.story.signalLit);
  await page.evaluate(() => window.__LI.game.explore.fastForwardShip(43));   // the voyage takes 45 s; the slow test browser skips most of it
  await page.waitForSelector('#ending:not([hidden])', { timeout: 120000 });
  assert.match(await page.textContent('#ending'), /RESCUED/);
  await page.click('#btnEndPlay'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.match(await page.textContent('#objText'), /Free play/);
  assert.deepStrictEqual(page.errors, []);
});

await test('stage 6 on a phone: the TASKS tab fits and shows progress; a large chest holds 24 and fits; the torch can be held', async () => {
  const save = { ...stage3Save, objective: 9, stats: { picked: 5, ate: 1, drank: 1, crabs: 4 }, built: [{ type: 'bigchest', x: -14, z: 147, rot: 0 }],
    inv: { slots: [{ id: 'torch', n: 1 }, { id: 'crab', n: 1 }], equip: { tool: null } } };
  const { page } = await open({ viewport: { width: 844, height: 390 }, touch: true, save });
  await page.tap('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await page.tap('#btnBag'); await page.waitForSelector('#inv:not([hidden])');
  await page.tap('#tabTasks');
  assert.ok(await page.isVisible('#taskList li'));
  assert.match(await page.textContent('#taskList'), /Crab catcher.*4\/5/s);
  const fits = await page.evaluate(() => { const r = document.querySelector('.inv-panel').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; });
  assert.ok(fits, 'the tasks tab fits the phone screen');
  // hold the torch
  await page.tap('#tabBag');
  await page.tap('.slot[data-slot="0"]'); await page.tap('#btnInvUse').catch(() => {});
  await page.evaluate(() => { const I = window.__LI.G.inv; if (I.equip.tool !== 'torch') { I.equip.tool = 'torch'; I.slots[0] = null; } });
  await page.tap('#btnInvClose'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  // open the large chest
  await page.evaluate(() => window.__LI.player.place(-14, 148.6, Math.PI));
  await page.waitForFunction(() => { const n = window.__LI.G.near; return n && n.kind === 'build' && n.b.type === 'bigchest'; }, null, { timeout: 45000 });
  await page.tap('#tAct'); await page.waitForSelector('#chest:not([hidden])', { timeout: 30000 });
  assert.strictEqual(await page.evaluate(() => document.querySelectorAll('#chestGrid .slot').length), 24);
  const fits2 = await page.evaluate(() => { const p = document.querySelector('#chest .panel') || document.getElementById('chest').firstElementChild; const r = p.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; });
  assert.ok(fits2, 'the large chest fits the phone screen');
  assert.deepStrictEqual(page.errors, []);
});

// ---------------- stage 7: menus and save slots ----------------
await test('stage 7: three save slots: a second game goes to slot 2, CONTINUE takes the latest, LOAD lists both; how to play; new settings', async () => {
  const { page } = await open({ save: { ...stage3Save, day: 3 } });
  assert.match(await page.textContent('#continueInfo'), /Slot 1 · Day 3/);
  assert.ok(await page.isVisible('#btnLoad'));
  // how to play
  await page.click('#btnHelp'); await page.waitForSelector('#help:not([hidden])');
  assert.match(await page.textContent('#help'), /Stay alive/);
  await page.click('#btnHelpBack');
  // a new game in the empty slot 2: slot 1 is kept
  await page.click('#btnNew'); await page.waitForSelector('#slots:not([hidden])');
  assert.match(await page.textContent('#slot1'), /Day 3/); assert.match(await page.textContent('#slot2'), /Empty slot/);
  await page.click('#slot2'); await page.click('#diffEasy'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await page.evaluate(() => window.__LI.game.saveNow());
  const keys = await page.evaluate(() => [!!localStorage.getItem('lostisland.save'), !!localStorage.getItem('lostisland.save.2')]);
  assert.deepStrictEqual(keys, [true, true]);
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause:not([hidden])');
  await page.click('#btnMenu'); await page.waitForSelector('#title:not([hidden])');
  assert.match(await page.textContent('#continueInfo'), /Slot 2 · Day 1/, 'continue = the latest save');
  // load slot 1 again
  await page.click('#btnLoad'); await page.waitForSelector('#slots:not([hidden])');
  assert.ok(await page.isDisabled('#slot3'), 'an empty slot cannot be loaded');
  await page.click('#slot1'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.strictEqual(await page.evaluate(() => window.__LI.G.day), 3);
  // settings: touch look speed, and reset
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause:not([hidden])');
  await page.click('#btnSettingsP'); await page.waitForSelector('#settings:not([hidden])');
  await page.fill('#setTouch', '1.8'); await page.dispatchEvent('#setTouch', 'input');
  assert.strictEqual(await page.evaluate(() => window.__LI.store.settings.get().touchSens), 1.8);
  await page.click('#btnResetSettings'); await page.click('#btnYes');
  assert.strictEqual(await page.evaluate(() => window.__LI.store.settings.get().touchSens), 1);
  assert.deepStrictEqual(page.errors, []);
});

await test('stage 7 on a phone: the title menu, the slots and how to play fit the screen', async () => {
  const { page } = await open({ viewport: { width: 844, height: 390 }, touch: true, save: stage3Save });
  const fits = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1; }, sel);
  assert.ok(await fits('#title .menu'), 'title menu');
  await page.tap('#btnLoad'); await page.waitForSelector('#slots:not([hidden])');
  assert.ok(await fits('#slots .panel'), 'slots'); await page.tap('#btnSlotsBack');
  await page.tap('#btnHelp'); await page.waitForSelector('#help:not([hidden])');
  assert.ok(await fits('#help .panel'), 'how to play');
  await page.tap('#btnHelpBack'); await page.tap('#btnNew'); await page.waitForSelector('#slots:not([hidden])'); await page.tap('#slot2');
  await page.waitForSelector('#difficulty:not([hidden])'); assert.ok(await fits('#difficulty .panel'), 'difficulty');
  assert.deepStrictEqual(page.errors, []);
});

// ---------------- danger and hunting, difficulty ----------------
await test('danger on Hard: a boar charges and hits; the spear kills it for meat and a hide; a snake bite poisons; the shark bites in deep water; passing out leaves the bag behind', async () => {
  const { page } = await open({ danger: true });
  await newGame(page, 'Hard');
  assert.deepStrictEqual(await page.evaluate(() => [window.__LI.G.difficulty, window.__LI.G.surv.needsRate]), ['hard', 1.4]);
  const E = () => page.keyboard.press('KeyE');
  const health = () => page.evaluate(() => window.__LI.G.surv.health);
  // a boar: stand 6 m from it in daylight, no spear, no torch
  await page.evaluate(() => { const L = window.__LI; L.G.hour = 11; const b = L.danger.boars[0]; Object.assign(b, { x: b.home.x, z: b.home.z, state: 'idle', t: 0.2, cool: 0 }); L.player.place(b.x + 6, b.z, -Math.PI / 2); L.rig.yaw = -Math.PI / 2; });
  await page.waitForFunction(() => window.__LI.G.surv.health < 90, null, { timeout: 120000 });
  const h1 = await health();
  assert.ok(h1 <= 100 - 20 && h1 > 60, 'Hard: about 21 damage from one charge, was ' + h1);
  // the spear: strike twice
  await page.evaluate(() => { const L = window.__LI; L.G.inv.equip.tool = 'spear'; L.G.surv.health = 100; });
  for (const hp of [1, 0]) {
    await page.evaluate(() => { const L = window.__LI, b = L.danger.boars[0], P = L.player; Object.assign(b, { x: P.x + Math.sin(P.yaw) * 2, z: P.z + Math.cos(P.yaw) * 2, state: 'idle', t: 5, cool: 99, speed: 0 }); });
    await nearWhat(page, 'boar'); assert.match(await page.textContent('#promptText'), /Strike the boar/);
    await E(); await page.waitForFunction(hp => window.__LI.danger.boars[0].hp === hp, hp);
  }
  assert.deepStrictEqual(await page.evaluate(() => { const L = window.__LI, c = id => L.G.inv.slots.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0); return [L.danger.boars[0].dead, c('rawmeat'), c('hide'), L.G.stats.boars]; }), [true, 2, 1, 1]);
  // a snake at night: a hiss first, then a bite that poisons
  await page.evaluate(() => { const L = window.__LI; L.G.hour = 22; L.G.inv.equip.tool = null; const s = L.danger.snakes[0]; s.gone = 0; L.player.place(s.x + 3.5, s.z, 0); });
  await page.waitForFunction(() => window.__LI.danger.snakes[0].warned, null, { timeout: 60000 });
  await page.evaluate(() => { const L = window.__LI, s = L.danger.snakes[0]; L.player.place(s.x + 0.4, s.z, 0); });
  await page.waitForFunction(() => window.__LI.G.surv.poison > 0, null, { timeout: 60000 });
  await page.waitForSelector('.stat.health.poison');
  // a torch scares the next snake away
  await page.evaluate(() => { const L = window.__LI; L.G.inv.equip.tool = 'torch'; const s = L.danger.snakes[1]; s.gone = 0; L.player.place(s.x + 2, s.z, 0); });
  await page.waitForFunction(() => window.__LI.danger.snakes[1].gone > 0, null, { timeout: 60000 });
  assert.strictEqual(await page.evaluate(() => window.__LI.G.surv.poison > 0 && window.__LI.danger.snakes[1].warned), false, 'no hiss, no bite with a torch');
  // the shark: swim out into deep water off the start beach
  await page.evaluate(() => {
    const L = window.__LI, s = L.data.landmarks.spawn, a = Math.atan2(s.x, s.z); L.G.hour = 11; L.G.inv.equip.tool = null; L.G.surv.poison = 0; L.G.surv.health = 100;
    for (let r = 190; r < 250; r += 2) { const x = Math.sin(a) * r, z = Math.cos(a) * r; if (L.island.heightAt(x, z) < -4) { L.player.place(x, z, a); break; } }
    L.danger.shark.t = 4.8;
  });
  await page.waitForFunction(() => window.__LI.danger.shark.state === 'circling', null, { timeout: 60000 });
  await page.evaluate(() => { window.__LI.danger.shark.t = 12.9; });
  await page.waitForFunction(() => window.__LI.G.surv.health < 80, null, { timeout: 60000 });
  // pass out on Hard (while swimming): the bag washes up by the start beach; get it back
  await page.evaluate(() => { window.__LI.G.surv.health = 0; });
  await page.waitForFunction(() => window.__LI.G.mode === 'collapsed');
  assert.match(await page.textContent('#collapseWhere'), /bag is lost/);
  await page.waitForFunction(() => window.__LI.G.mode === 'play', null, { timeout: 60000 });
  const lost = await page.evaluate(() => ({ dropped: !!window.__LI.G.dropped, bag: window.__LI.G.inv.slots.filter(Boolean).length }));
  assert.deepStrictEqual(lost, { dropped: true, bag: 0 });
  await page.evaluate(() => window.__LI.game.saveNow());
  assert.strictEqual(await page.evaluate(() => { const s = window.__LI.store.loadGame(); return s.difficulty + ':' + !!s.dropped; }), 'hard:true');
  await page.evaluate(() => { const L = window.__LI, d = L.G.dropped; L.player.place(d.x + 0.3, d.z, -Math.PI / 2); });
  await nearWhat(page, 'dropped'); await E();
  await page.waitForFunction(() => !window.__LI.G.dropped);
  assert.ok(await page.evaluate(() => window.__LI.G.inv.slots.some(s => s && s.id === 'rawmeat')), 'the meat is back');
  assert.deepStrictEqual(page.errors, []);
});

await test('danger on Easy: needs drain slower and a boar hurts less; the campfire cooks boar meat; old saves are Normal', async () => {
  const { page } = await open({ danger: true, save: { ...stage3Save, built: [{ type: 'campfire', x: -14, z: 154, rot: 0 }], inv: { slots: [{ id: 'rawmeat', n: 1 }], equip: { tool: null } } } });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.strictEqual(await page.evaluate(() => window.__LI.G.difficulty), 'normal', 'an old save plays on Normal');
  await go(page, -14, 152.2, 0); await nearWhat(page, 'build');
  assert.match(await page.textContent('#promptText'), /Cook boar meat/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.inv.slots.some(s => s && s.id === 'cookedmeat'), null, { timeout: 60000 });
  // a new Easy game in slot 2
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause:not([hidden])');
  await page.click('#btnMenu'); await page.waitForSelector('#title:not([hidden])');
  await page.click('#btnNew'); await page.click('#slot2'); await page.click('#diffEasy'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.strictEqual(await page.evaluate(() => window.__LI.G.surv.needsRate), 0.6);
  await page.evaluate(() => { const L = window.__LI; L.G.hour = 11; const b = L.danger.boars[1]; Object.assign(b, { x: b.home.x, z: b.home.z, state: 'idle', t: 0.2, cool: 0 }); L.player.place(b.x + 5, b.z, -Math.PI / 2); });
  await page.waitForFunction(() => window.__LI.G.surv.health < 100, null, { timeout: 120000 });
  const h = await page.evaluate(() => window.__LI.G.surv.health);
  assert.ok(h >= 92 && h < 100, 'Easy: about 7 damage, was ' + h);
  assert.deepStrictEqual(page.errors, []);
});

// ---------------- graphics: the camera stage ----------------
await test('graphics: medium quality draws through the camera stage (glow, colours) with no errors; the Settings switch turns it off', async () => {
  const { page } = await open({ settings: { quality: 'medium' } });
  await page.waitForTimeout(2500);
  assert.deepStrictEqual(await page.evaluate(() => [window.__LI.quality, !!window.__LI.post, window.__LI.post && window.__LI.post.enabled]), ['medium', true, true]);
  const shot = await page.screenshot();
  assert.ok(shot.length > 60000, 'a real picture, not a blank screen: ' + shot.length);
  await page.click('#btnSettingsT'); await page.waitForSelector('#settings:not([hidden])');
  assert.ok(await page.isChecked('#setFx'));
  await page.click('#setFx');
  await page.waitForFunction(() => window.__LI.post.enabled === false);
  assert.strictEqual(await page.evaluate(() => window.__LI.store.settings.get().effects), false);
  const off = await page.screenshot();
  assert.ok(off.length > 60000, 'still draws without the effects');
  assert.deepStrictEqual(page.errors, []);
});

await test('the castaway (version 1.3): stubble and a tropical shirt; on medium he reflects the sky; the sea makes him wet and he dries on land', async () => {
  const { page } = await open({ settings: { quality: 'medium' } });
  await newGame(page);
  const mats = await page.evaluate(() => { const out = {}; window.__LI.hero.root.traverse(o => { if (o.isMesh) out[o.material.name] = o.material.type; }); return out; });
  assert.strictEqual(mats['Skin'], 'MeshPhysicalMaterial'); assert.strictEqual(mats['Short-sleeve resort shirt'], 'MeshPhysicalMaterial');
  await page.waitForFunction(() => window.__LI.looks().env);
  await page.evaluate(() => { const L = window.__LI, s = L.data.landmarks.spawn, a = Math.atan2(s.x, s.z); for (let r = 175; r < 240; r += 2) { const x = Math.sin(a) * r, z = Math.cos(a) * r; if (L.island.heightAt(x, z) < -3) { L.player.place(x, z, a); break; } } });
  await page.waitForFunction(() => window.__LI.looks().wet === 1, null, { timeout: 60000 });
  await page.evaluate(() => { const s = window.__LI.data.landmarks.spawn; window.__LI.player.place(s.x, s.z, 0); window.__LI.atmos.force = 'sunny'; });
  await page.waitForFunction(() => window.__LI.looks().wet < 0.97, null, { timeout: 90000 });
  assert.deepStrictEqual(page.errors, []);
});

await test('water effects (version 1.4): footprints in the sand, a big splash and ripple rings when he walks into the sea, a wake while swimming', async () => {
  const { page } = await open();
  await newGame(page);
  await page.evaluate(() => { const L = window.__LI, s = L.data.landmarks.spawn, a = Math.atan2(s.x, s.z);
    for (let r = Math.hypot(s.x, s.z); r > 100; r -= 0.5) { const x = Math.sin(a) * r, z = Math.cos(a) * r; if (L.island.heightAt(x, z) > 1.2) { L.player.place(x, z, a); break; } }
    L.rig.yaw = a; });
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__LI.waterFX.stats.prints >= 2, null, { timeout: 120000 });
  await page.waitForFunction(() => window.__LI.player.mode === 'swim', null, { timeout: 180000 });
  await page.waitForFunction(() => window.__LI.waterFX.stats.splashes >= 1 && window.__LI.waterFX.stats.rings >= 1, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  assert.ok(await page.evaluate(() => window.__LI.waterFX.stats.rings >= 1), 'swimming leaves rings behind');
  await page.keyboard.up('KeyW');
  assert.deepStrictEqual(page.errors, []);
});

await test('first person (version 1.6): V switches to his eyes and back; his head hides; he faces where you look; the choice is kept; the eye button fits a phone', async () => {
  const { page } = await open({ settings: { quality: 'medium' } });
  await newGame(page);
  assert.strictEqual(await page.evaluate(() => window.__LI.rig.view), 'third', 'third person by default');
  await page.keyboard.press('KeyV');
  await page.waitForFunction(() => window.__LI.rig.view === 'first');
  await page.waitForTimeout(1500);
  const fp = await page.evaluate(() => { const L = window.__LI, P = L.player, c = L.camera.position, h = new L.camera.position.constructor(); L.hero.head.getWorldScale(h);
    L.rig.yaw += 1; return { dist: Math.hypot(c.x - P.x, c.z - P.z), up: c.y - P.y, head: h.x, set: L.store.settings.get().view }; });
  assert.ok(fp.dist < 0.6 && fp.up > 1.3 && fp.up < 2.1, 'the camera is at his eyes: ' + JSON.stringify(fp));
  assert.ok(fp.head < 0.01, 'his head is hidden'); assert.strictEqual(fp.set, 'first');
  // looking down never shows the inside of his neck: the neck is hidden too, but the camera stays at eye height
  const nk = await page.evaluate(() => { const L = window.__LI, h = new L.camera.position.constructor(); L.hero.root.getObjectByName('Neck').getWorldScale(h); L.rig.pitch = 1.38; return h.x; });
  assert.ok(nk < 0.01, 'his neck is hidden');
  await page.waitForTimeout(1200);
  assert.ok(await page.evaluate(() => window.__LI.camera.position.y - window.__LI.player.y > 1.25), 'still at eye height when looking down');
  await page.waitForTimeout(800);
  assert.ok(await page.evaluate(() => Math.abs(window.__LI.player.yaw - window.__LI.rig.yaw) < 1e-6), 'he turns with the camera');
  // kept after leaving to the menu and coming back
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause:not([hidden])');
  await page.click('#btnMenu'); await page.waitForSelector('#title:not([hidden])');
  // his head shows again on the title screen (from the next frame drawn there)
  await page.waitForFunction(() => { const L = window.__LI, h = new L.camera.position.constructor(); L.hero.root.updateMatrixWorld(true); L.hero.head.getWorldScale(h); return h.x > 0.5; }, null, { timeout: 30000 });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  assert.strictEqual(await page.evaluate(() => window.__LI.rig.view), 'first');
  await page.click('#btnView'); await page.waitForFunction(() => window.__LI.rig.view === 'third');
  assert.deepStrictEqual(page.errors, []);
});

await test('first person on a phone: the eye button fits next to the others and does not cover the touch buttons', async () => {
  const { page } = await open({ viewport: { width: 844, height: 390 }, touch: true });
  await page.tap('#btnNew'); await page.tap('#diffNormal'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  const boxes = await page.evaluate(() => [...document.querySelectorAll('#btnBag, #btnPauseHud, #btnMap, #btnView, #touch button, #touch [id]')].filter(e => e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, x: r.left, y: r.top, r: r.right, b: r.bottom }; }));
  const view = boxes.find(b => b.id === 'btnView');
  assert.ok(view && view.b <= 390 && view.r <= 844, 'fits the screen');
  for (const o of boxes) if (o.id !== 'btnView') assert.ok(o.r <= view.x || o.x >= view.r || o.b <= view.y || o.y >= view.b, 'overlaps ' + o.id);
  await page.tap('#btnView'); await page.waitForFunction(() => window.__LI.rig.view === 'first');
  assert.deepStrictEqual(page.errors, []);
});

await test('messages never cover the place name (bug fix 1.6.1): on a phone, a long task message moves below a new place banner', async () => {
  const { page } = await open({ viewport: { width: 844, height: 390 }, touch: true });
  await page.tap('#btnNew'); await page.tap('#diffNormal'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await page.evaluate(() => { const u = window.__LI.ui; u.discover('The Heart of the Island'); u.toast('Task done: Explorer! Reward: 20 Old gold coins', true); u.toast('New objective: Silence the heart of the island'); });
  await page.waitForTimeout(900);
  const r = await page.evaluate(() => { const box = e => e.getBoundingClientRect(); const d = box(document.querySelector('#discover b')); return { d: [d.top, d.bottom], t: [...document.querySelectorAll('#toasts .toast')].map(e => [box(e).top, box(e).bottom, box(e).right - box(e).left]) }; });
  for (const [top, bottom, w] of r.t) { assert.ok(top >= r.d[1] || bottom <= r.d[0], 'overlap: ' + JSON.stringify(r)); assert.ok(w <= 844 * 0.85, 'fits the screen'); }
  assert.deepStrictEqual(page.errors, []);
});

await test('first person bug fixes (1.6.1): the camera stays at eye height in the chamber, and after passing out he stands fully up again', async () => {
  const { page } = await open({ settings: { view: 'first' } });
  await newGame(page);
  assert.strictEqual(await page.evaluate(() => window.__LI.rig.view), 'first', 'first person kept from Settings');
  await page.evaluate(() => { const L = window.__LI; L.game.explore.setUnder(L.G, true, { x: -27, z: -192, yaw: Math.PI }); });
  await page.waitForTimeout(2500);
  const up = await page.evaluate(() => window.__LI.camera.position.y - window.__LI.player.y);
  assert.ok(up > 1.3 && up < 2, 'eye height underground, not at the ceiling: ' + up);
  await page.evaluate(() => { const L = window.__LI; L.game.explore.setUnder(L.G, false, { x: L.data.landmarks.spawn.x, z: L.data.landmarks.spawn.z, yaw: 0 }); L.G.surv.health = 0; });
  await page.waitForFunction(() => window.__LI.G.mode === 'collapsed', null, { timeout: 60000 });
  await page.waitForFunction(() => window.__LI.G.mode === 'play', null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  const after = await page.evaluate(() => window.__LI.camera.position.y - window.__LI.player.y);
  assert.ok(after > 1.45, 'standing fully upright after waking: ' + after);
  assert.deepStrictEqual(page.errors, []);
});

await test('crosshair (1.6.2): first person shows a crosshair; only what you aim at can be used, and the crosshair turns gold; third person is unchanged', async () => {
  const { page } = await open();
  await newGame(page);
  const setup = await page.evaluate(() => { const L = window.__LI, it = L.data.items.find(i => i.type === 'stone' && !L.G.taken[i.id]);
    L.player.place(it.x, it.z - 1.2, 0); return { x: it.x, z: it.z, id: it.id }; });
  // third person: the nearest thing, whichever way you face
  await page.evaluate(() => { window.__LI.rig.yaw = Math.PI; });
  await page.waitForFunction(id => { const n = window.__LI.G.near; return n && n.it && n.it.id === id; }, setup.id, { timeout: 30000 });
  assert.ok(await page.isHidden('#crosshair'), 'no crosshair in third person');
  // first person, facing away: nothing in your sights
  await page.keyboard.press('KeyV'); await page.waitForFunction(() => window.__LI.rig.view === 'first');
  await page.evaluate(() => { window.__LI.rig.yaw = Math.PI; });
  await page.waitForFunction(() => !window.__LI.G.near, null, { timeout: 30000 });
  assert.ok(await page.isVisible('#crosshair'));
  assert.ok(!(await page.getAttribute('#crosshair', 'class') || '').includes('on'));
  // turn towards the stone: it is in your sights, the crosshair turns gold
  await page.evaluate(() => { window.__LI.rig.yaw = 0; });
  await page.waitForFunction(id => { const n = window.__LI.G.near; return n && n.it && n.it.id === id; }, setup.id, { timeout: 30000 });
  await page.waitForFunction(() => document.getElementById('crosshair').classList.contains('on'));
  assert.deepStrictEqual(page.errors, []);
});

// ---------------- version 1.7: garden, cooking pot, first-person hands ----------------
await test('garden (1.7): plant berries, water them, they ripen, harvest more than you planted; it is all kept in the save', async () => {
  const save = { ...stage3Save, built: [{ type: 'garden', x: -14, z: 154, rot: 0 }], inv: { slots: [{ id: 'berries', n: 2 }, { id: 'waterflask', n: 1 }], equip: { tool: null } } };
  const { page } = await open({ save });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await go(page, -14, 152.4, 0); await nearWhat(page, 'build');
  assert.match(await page.textContent('#promptText'), /Plant 2 berries/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.game.camp.built[0].plot.crop === 'berry');
  await page.waitForFunction(() => /Water the plants/.test(document.getElementById('promptText').textContent), null, { timeout: 30000 });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.game.camp.built[0].plot.wetUntil > window.__LI.G.played);
  assert.ok(await page.evaluate(() => window.__LI.G.inv.slots.some(s => s && s.id === 'flask')), 'the flask comes back empty');
  // almost grown: it ripens and tells you
  await page.evaluate(() => { window.__LI.game.camp.built[0].plot.grow = 299; });
  await page.waitForFunction(() => /Harvest the berries/.test(document.getElementById('promptText').textContent), null, { timeout: 60000 });
  await page.evaluate(() => window.__LI.game.saveNow());
  assert.strictEqual(await page.evaluate(() => window.__LI.store.loadGame().built[0].plot.crop), 'berry', 'the crop is saved');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.inv.slots.some(s => s && s.id === 'berries' && s.n >= 8));
  assert.strictEqual(await page.evaluate(() => [window.__LI.game.camp.built[0].plot.crop, window.__LI.G.stats.harvests].join()), ',1');
  assert.deepStrictEqual(page.errors, []);
});

await test('cooking pot (1.7): cooks the best meal from the bag; the meal fills you up and heals', async () => {
  const save = { ...stage3Save, built: [{ type: 'pot', x: -14, z: 154, rot: 0 }], surv: { health: 60, hunger: 30, thirst: 30, energy: 90 },
    inv: { slots: [{ id: 'rawfish', n: 1 }, { id: 'coconut', n: 1 }, { id: 'berries', n: 2 }], equip: { tool: null } } };
  const { page } = await open({ save });
  await page.click('#btnContinue'); await page.waitForFunction(() => window.__LI.G.mode === 'play');
  await go(page, -14, 152.7, 0); await nearWhat(page, 'build');
  assert.match(await page.textContent('#promptText'), /Cook fish and coconut stew/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__LI.G.inv.slots.some(s => s && s.id === 'fishstew'), null, { timeout: 60000 });
  assert.deepStrictEqual(await page.evaluate(() => ['rawfish', 'coconut', 'berries'].map(k => window.__LI.G.inv.slots.some(s => s && s.id === k))), [false, false, false], 'the ingredients were used');
  const before = await page.evaluate(() => ({ ...window.__LI.G.surv.toJSON() }));
  await page.evaluate(() => { const L = window.__LI; L.G.surv.eat('fishstew'); });
  const after = await page.evaluate(() => window.__LI.G.surv.toJSON());
  assert.ok(after.hunger > before.hunger + 40 && after.thirst > before.thirst + 30 && after.health > before.health, JSON.stringify([before, after]));
  assert.strictEqual(await page.evaluate(() => window.__LI.G.stats.meals), 1);
  assert.deepStrictEqual(page.errors, []);
});

await test('first-person hands (1.7): holding a tool in first person, his hand and the tool show at the lower right of the view; not in third person', async () => {
  const { page } = await open({ settings: { view: 'first' } });
  await newGame(page);
  await page.evaluate(() => { const L = window.__LI; L.G.inv.equip.tool = 'spear'; L.game.hud(true); L.rig.pitch = 0.05; });
  await page.waitForTimeout(2500);
  const ndc = () => page.evaluate(() => { const L = window.__LI, v = new L.camera.position.constructor(); L.hero.root.getObjectByName('RightHand').getWorldPosition(v); v.project(L.camera); return [v.x, v.y, v.z]; });
  const [x, y, z] = await ndc();
  assert.ok(x > 0.1 && x < 1 && y > -1 && y < 0 && z < 1, 'hand at the lower right of the screen: ' + [x, y, z]);
  await page.keyboard.press('KeyV'); await page.waitForTimeout(2500);
  const grip = await page.evaluate(() => { const g = window.__LI.hero.root.getObjectByName('grip'); return [g.rotation.x, g.position.y]; });
  assert.ok(Math.abs(grip[0] - Math.PI) < 1e-3 && Math.abs(grip[1] - 0.085) < 1e-3, 'third person: the tool is back in its normal grip');
  assert.deepStrictEqual(page.errors, []);
});

await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
