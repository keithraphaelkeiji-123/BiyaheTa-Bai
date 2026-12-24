// DRIFT CITY browser tests: drives the real game in a hidden Chrome (software 3D, so it is slow but real).
// Run: NODE_PATH=$(npm root -g) node driftcity/tests/e2e.test.mjs   (needs Playwright)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

let passed = 0, failed = 0, index = 0;
const openContexts = new Set();
// SHARDS=3 SHARD=1 runs every third test, so GitHub can run the slow suite on 3 machines at once.
const SHARDS = Number(process.env.SHARDS) || 1, SHARD = Number(process.env.SHARD) || 0;
async function test(name, fn) {
  if (index++ % SHARDS !== SHARD) return;
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 14).join('\n       ')); }
  for (const c of openContexts) await c.close().catch(() => {});
  openContexts.clear();
}

/** Opens the game with empty streets and steady rain, so tests repeat exactly, unless asked otherwise (low graphics and half resolution unless asked: fast in software 3D) and waits for the title screen. */
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1024, height: 600 }, hasTouch: !!opts.touch, isMobile: !!opts.touch });
  openContexts.add(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(90000); page.setDefaultNavigationTimeout(180000);
  page.errors = []; page.requests = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('request', r => page.requests.push(r.url()));
  if (!opts.lesson) await page.addInitScript(() => { window.__DC_NO_LESSON = true; });
  await page.addInitScript(s => { if (!localStorage.getItem('driftcity.settings')) localStorage.setItem('driftcity.settings', JSON.stringify(s)); }, { quality: 0, scale: 0.5, traffic: false, weather: 'rain', ...(opts.settings || {}) });
  await page.goto(URL);
  await page.waitForFunction(() => window.__DC && (window.__DC.state === 'title' || window.__DC.errors.length), null, { timeout: 180000 });
  return { ctx, page };
}
const car = page => page.evaluate(() => { const c = window.__DC.car; return { x: c.x, z: c.z, yaw: c.yaw, speed: c.speed, forward: c.forward, slip: c.slip, gear: c.gear, handbrake: c.handbrake, reversing: c.reversing }; });
const drive = async page => { await page.click('#btnDrive'); await page.click('#playGo'); };   // PLAY > free roam
/** holds a key for ms (the game runs about 1 frame per second in software 3D, so holds are long) */
async function hold(page, key, ms) { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); }
const until = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout });

console.log('DRIFT CITY browser tests');

await test('loads to the title screen with the city and the car drawn, no errors, nothing from the internet', async () => {
  const { page } = await open();
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => ({ calls: window.__DC.renderer.info.render.calls, tris: window.__DC.renderer.info.render.triangles, q: window.__DC.quality, errors: window.__DC.errors }));
  assert.deepStrictEqual(info.errors, []);
  assert.strictEqual(info.q, 0);
  assert.ok(info.calls > 20 && info.tris > 20000, JSON.stringify(info));
  assert.ok(info.calls < 180, `too many draw calls for phones: ${info.calls}`);
  assert.ok(await page.isVisible('#btnDrive'));
  assert.ok(await page.isHidden('#hud'));
  const outside = page.requests.filter(u => !u.startsWith(URL) && !u.startsWith('blob:') && !u.startsWith('data:'));
  assert.deepStrictEqual(outside, []);
  assert.deepStrictEqual(page.errors, []);
});

await test('DRIVE: W drives forward, the HUD shows speed and gear, S brakes to a stop', async () => {
  const { page } = await open();
  await drive(page);
  assert.ok(await page.isVisible('#hud'));
  const a = await car(page);
  await page.keyboard.down('KeyW');
  await until(page, () => window.__DC.car.speed > 8);
  await page.keyboard.up('KeyW');
  const b = await car(page);
  assert.ok(b.z - a.z > 3 && Math.abs(b.x - a.x) < 1, `moved ${b.x - a.x}, ${b.z - a.z}`);
  await until(page, () => Number(document.getElementById('speed').textContent) > 20);
  await page.keyboard.down('KeyS');
  await until(page, () => window.__DC.car.speed < 0.5);
  await page.keyboard.up('KeyS');
  assert.deepStrictEqual(page.errors, []);
});

await test('A steers left and D steers right', async () => {
  const { page } = await open();
  await drive(page);
  await page.evaluate(() => { window.__DC.car.vz = 12; });
  await page.keyboard.down('KeyA');
  await until(page, () => window.__DC.car.yaw > 0.25);
  await page.keyboard.up('KeyA');
  await page.keyboard.down('KeyD');
  await until(page, () => window.__DC.car.yaw < -0.1);
  await page.keyboard.up('KeyD');
});

await test('SPACE pulls the handbrake: the tail lights glow and a turn becomes a slide', async () => {
  const { page } = await open();
  await drive(page);
  await page.evaluate(() => { const c = window.__DC.car; c.vz = 17; c.gear = 3; });
  await page.keyboard.down('KeyA'); await page.keyboard.down('Space');
  await until(page, () => window.__DC.car.handbrake && Math.abs(window.__DC.car.slip) > 0.25);
  const glow = await page.evaluate(() => window.__DC.model.materials.tail.emissiveIntensity);
  await page.keyboard.up('Space'); await page.keyboard.up('KeyA');
  assert.ok(glow > 2, `tail lights ${glow}`);
  await until(page, () => !document.getElementById('drift').classList.contains('hidden') || window.__DC.car.speed < 6, null, 30000);
});

await test('C switches chase and cockpit views: the camera moves inside the car and the cockpit is drawn', async () => {
  const { page } = await open();
  await drive(page);
  await page.waitForTimeout(800);
  const where = () => page.evaluate(() => {
    const G = window.__DC, c = G.car, p = G.camera.position, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    return { view: G.cams.view, along: (p.x - c.x) * fx + (p.z - c.z) * fz, side: (p.x - c.x) * Math.cos(c.yaw) - (p.z - c.z) * Math.sin(c.yaw), up: p.y - c.y, interior: G.model.interior.visible, label: document.getElementById('viewName').textContent };
  });
  const chase = await where();
  assert.strictEqual(chase.view, 'chase'); assert.ok(chase.along < -4 && chase.up > 1.2, JSON.stringify(chase)); assert.strictEqual(chase.interior, false);
  await page.keyboard.press('KeyC'); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await until(page, () => window.__DC.cams.view === 'cockpit');
  await page.waitForTimeout(1500);
  const cock = await where();
  assert.ok(Math.abs(cock.along) < 0.8 && Math.abs(cock.side - 0.37) < 0.2 && cock.up > 0.9 && cock.up < 1.3, JSON.stringify(cock));
  assert.ok(cock.interior && cock.label === 'COCKPIT VIEW');
  await page.keyboard.press('KeyC'); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await until(page, () => window.__DC.cams.view === 'chase');
});

await test('ESC pauses (the car stops moving, menu shown) and RESUME carries on; R puts the car back on a lane', async () => {
  const { page } = await open();
  await drive(page);
  await page.evaluate(() => { window.__DC.car.vz = 15; });
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('pause').classList.contains('show'));
  const a = await car(page); await page.waitForTimeout(2500); const b = await car(page);
  assert.strictEqual(a.z, b.z, 'physics frozen while paused');
  await page.click('#btnResume');
  await until(page, () => !document.getElementById('pause').classList.contains('show'));
  // throw the car onto a sidewalk at an odd angle, then reset
  await page.evaluate(() => { const c = window.__DC.car; c.x = 10.5; c.z = 30; c.yaw = 2.6; c.vx = c.vz = 0; });
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  const r = await car(page);
  const onRoad = await page.evaluate(([x, z]) => window.__DC.city.heightAt(x, z) === 0, [r.x, r.z]);
  assert.ok(onRoad, JSON.stringify(r));
  assert.ok([0, Math.PI, Math.PI / 2, -Math.PI / 2].some(y => Math.abs(y - r.yaw) < 1e-6), `yaw ${r.yaw}`);
});

await test('driving into a building at speed: the car bounces off and never ends up inside', async () => {
  const { page } = await open();
  await drive(page);
  const target = await page.evaluate(() => {
    const G = window.__DC, b = G.city.buildings.find(k => k.x1 - k.x0 > 15 && Math.abs((k.x0 + k.x1) / 2) < 120);
    const c = G.car; c.x = (b.x0 + b.x1) / 2; c.z = b.z0 - 14; c.yaw = 0; c.vx = 0; c.vz = 30; c.gear = 4;
    window.__DC_INPUT = { throttle: 1 };
    return b;
  });
  await until(page, () => window.__DC.car.vz < 5);
  await page.waitForTimeout(2000);
  const c = await car(page);
  await page.evaluate(() => { window.__DC_INPUT = null; });
  assert.ok(c.z < target.z0 - 0.8, `car centre at ${c.z}, wall at ${target.z0}`);
  assert.ok([c.x, c.z, c.yaw].every(Number.isFinite));
  assert.deepStrictEqual(page.errors, []);
});

await test('phone in landscape: touch buttons drive the car and every menu fits the screen', async () => {
  const { page } = await open({ viewport: { width: 844, height: 390 }, touch: true, settings: { quality: 'auto' } });
  assert.strictEqual(await page.evaluate(() => window.__DC.quality), 0, 'phones pick low or medium graphics');
  const fits = async (sel, box = '.menu') => { const b = await page.locator(sel + ' ' + box).boundingBox(); return b && b.y >= 0 && b.y + b.height <= 390 && b.x >= 0 && b.x + b.width <= 844; };
  await page.tap('#btnDrive'); assert.ok(await fits('#play', '.page')); await page.tap('#playGo');
  assert.ok(await page.isVisible('#tGas') && await page.isVisible('#tPad') && await page.isHidden('#tLeft') && await page.isVisible('#tHand'));
  await page.dispatchEvent('#tGas', 'pointerdown', { pointerId: 3, pointerType: 'touch' });
  await page.dispatchEvent('#tPad', 'pointerdown', { pointerId: 4, pointerType: 'touch', clientX: 150, clientY: 330 }); await page.dispatchEvent('#tPad', 'pointermove', { pointerId: 4, pointerType: 'touch', clientX: 90, clientY: 330 });
  await until(page, () => window.__DC.car.speed > 5 && window.__DC.car.yaw > 0.05);
  await page.dispatchEvent('#tGas', 'pointerup', { pointerId: 3, pointerType: 'touch' });
  await page.dispatchEvent('#tPad', 'pointerup', { pointerId: 4, pointerType: 'touch' }); assert.strictEqual(await page.evaluate(() => window.__DC.input.read().steer), 0, 'letting go straightens the wheels');
  await page.tap('#tCam'); assert.strictEqual(await page.evaluate(() => window.__DC.cams.view), 'cockpit');
  await page.tap('#tPause'); assert.ok(await fits('#pause'));
  await page.tap('#btnSettingsPause'); assert.ok(await fits('#settings'));
  await page.tap('#btnSettingsBack'); await page.tap('#btnMap'); assert.ok(await fits('#mapScreen', '.page')); await page.tap('#btnMapBack'); await page.tap('#tPause'); await page.tap('#btnHowPause'); assert.ok(await fits('#how'));
  await page.tap('#btnHowBack'); await page.tap('#btnEventsPause'); assert.ok(await fits('#events'));
  await page.tap('#missionTabs [data-k=drift]'); await page.tap('#eventList [data-id=lot]'); await page.tap('#missionStart'); await until(page, () => window.__DC.events.run); assert.ok(await page.isVisible('#countdown'));
  await page.evaluate(() => { const run = window.__DC.events.run; run.phase = 'run'; run.left = 0.01; run.score = 9000; });
  await until(page, () => document.getElementById('result').classList.contains('show')); assert.ok(await fits('#result'));
  assert.deepStrictEqual(page.errors, []);
});

await test('settings are saved: drift assist off reaches the physics, start view is remembered', async () => {
  const { ctx, page } = await open();
  await page.click('#btnSettingsTitle');
  await page.click('.tabList [data-tab="gameplay"]');
  await page.uncheck('#setAssist');
  await page.click('.tabList [data-tab="camera"]'); await page.selectOption('#setView', 'cockpit'); await page.click('#setDistance [data-v=far]');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.settings')));
  assert.strictEqual(saved.assist, false); assert.strictEqual(saved.view, 'cockpit');
  assert.strictEqual(await page.evaluate(() => window.__DC.car.spec.assist), 0);
  // changing the graphics shows a reload button (no pop-up box: the Claude artifact page blocks those)
  await page.click('.tabList [data-tab="graphics"]');
  assert.ok(await page.isHidden('#btnReload'));
  await page.click('#setQuality [data-v="2"]');
  assert.ok(await page.isVisible('#btnReload'));
  assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.settings')).quality), 2);
  await page.click('#setQuality [data-v="0"]');
  const p2 = await ctx.newPage();
  await p2.goto(URL);
  await p2.waitForFunction(() => window.__DC && window.__DC.state === 'title', null, { timeout: 180000 });
  assert.strictEqual(await p2.evaluate(() => window.__DC.cams.view), 'cockpit');
  assert.strictEqual(await p2.evaluate(() => window.__DC.car.spec.assist), 0);
});

await test('medium and high graphics start without errors (shadows, reflections, camera effects)', async () => {
  for (const q of [1, 2]) {
    const { ctx, page } = await open({ settings: { quality: q, traffic: true, weather: 'storm' } });
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => ({ q: window.__DC.quality, errors: window.__DC.errors, shadows: window.__DC.renderer.shadowMap.enabled }));
    assert.strictEqual(st.q, q); assert.deepStrictEqual(st.errors, []); assert.ok(st.shadows);
    assert.deepStrictEqual(page.errors, []);
    await ctx.close(); openContexts.delete(ctx);
  }
});

// ---------------- stage 2 ----------------
await test('night: the clock says night, windows and street lamps are lit, the headlights are on', async () => {
  const { page } = await open({ settings: { quality: 0, time: 'night', weather: 'clear' } });
  await drive(page);
  await until(page, () => document.getElementById('clock').textContent.startsWith('22:30'));
  const st = await page.evaluate(() => {
    const G = window.__DC, wins = [];
    G.scene.traverse(o => { if (o.isMesh && o.material && o.material.emissiveMap && o.name.startsWith('buildings-')) wins.push(o.material.emissiveIntensity); });
    return { wins, beam: G.model.beam.visible && G.model.beam.intensity, stars: G.sky.uniforms.uStars.value, night: G.sky.look.night };
  });
  assert.ok(st.wins.length >= 4 && st.wins.every(v => v > 1), JSON.stringify(st.wins));
  assert.ok(st.beam > 100, 'headlights'); assert.strictEqual(st.stars, 1); assert.strictEqual(st.night, 1);
  // "always night" holds the clock at night; with the day cycle at noon, the lights are off
  await page.waitForTimeout(1500);
  assert.strictEqual(await page.evaluate(() => document.getElementById('clock').textContent.slice(0, 5)), '22:30', 'the fixed time holds');
  await page.evaluate(() => { window.__DC.settings.time = 'cycle'; window.__DC.hour = 12; });
  const day = await page.evaluate(() => ({ beam: window.__DC.model.beam.visible, stars: window.__DC.sky.uniforms.uStars.value }));
  assert.deepStrictEqual(day, { beam: false, stars: 0 });
  assert.deepStrictEqual(page.errors, []);
});

await test('day and night cycle: the clock moves while driving (one game hour per real minute)', async () => {
  const { page } = await open({ settings: { quality: 0, time: 'cycle' } });
  await drive(page);
  const h0 = await page.evaluate(() => window.__DC.hour);
  await page.waitForTimeout(8000);
  const h1 = await page.evaluate(() => window.__DC.hour);
  assert.ok(h1 > h0 && h1 - h0 < 0.3, `${h0} -> ${h1}`);
});

await test('minimap is drawn while driving; M opens the full map (game paused) and closes it again', async () => {
  const { page } = await open();
  await drive(page);
  await page.evaluate(() => { window.__DC.car.vz = 12; });
  await until(page, () => { const c = document.getElementById('minimap'); const d = c.getContext('2d').getImageData(c.width / 2, c.height / 2 - 10, 1, 1).data; return c.width > 50 && d[3] > 0; });
  await page.keyboard.press('KeyM');
  await until(page, () => document.getElementById('mapScreen').classList.contains('show'));
  const a = await car(page); await page.waitForTimeout(2000); const b = await car(page);
  assert.strictEqual(a.z, b.z, 'paused while the map is open');
  await page.keyboard.press('KeyM');
  await until(page, () => !document.getElementById('mapScreen').classList.contains('show'));
  await page.keyboard.press('Escape'); await page.click('#btnMap');
  await until(page, () => document.getElementById('mapScreen').classList.contains('show'));
  await page.click('#btnMapBack');
  await until(page, () => !document.getElementById('mapScreen').classList.contains('show') && !document.getElementById('pause').classList.contains('show'));
});

await test('a handbrake slide leaves skid marks; R clears them', async () => {
  const { page } = await open();
  await drive(page);
  await page.evaluate(() => { const c = window.__DC.car; c.vz = 16; c.gear = 2; window.__DC_INPUT = { throttle: 1, steer: 1, handbrake: true }; });
  await until(page, () => window.__DC.tyres.markCount > 10);
  await page.evaluate(() => { window.__DC_INPUT = null; });
  await page.keyboard.press('KeyR');
  await until(page, () => window.__DC.tyres.markCount === 0);
});

await test('out on the ring road: R puts the car in a ring lane facing along it, and it drives away', async () => {
  const { page } = await open();
  await drive(page);
  await page.evaluate(() => { const c = window.__DC.car; c.x = 299; c.z = 60; c.yaw = 0.2; });
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  const r = await car(page);
  assert.ok(Math.abs(r.x - 306) < 9 && Math.abs(r.yaw) < 0.3, JSON.stringify(r));
  await page.keyboard.down('KeyW');
  await until(page, () => window.__DC.car.speed > 6);
  await page.keyboard.up('KeyW');
  assert.strictEqual(await page.evaluate(() => window.__DC.car.surface), 1);
});

// ---------------- the neon update ----------------
await test('title screen: logo, menu (play, garage, customize, settings, credits); credits open and close', async () => {
  const { page } = await open();
  for (const id of ['btnDrive', 'btnEvents', 'btnShop', 'btnGarage', 'btnCustom', 'btnSettingsTitle', 'btnCredits']) assert.ok(await page.isVisible('#' + id), id);
  assert.ok(await page.isVisible('#title .logo.big'));
  await page.click('#btnCredits'); assert.ok(await page.isVisible('#credits .menu'));
  await page.click('#btnCreditsBack'); assert.ok(await page.isVisible('#btnDrive'));
  assert.deepStrictEqual(page.errors, []);
});

await test('drift score: a real drift shows DRIFT! with points, then banks them as money that is saved', async () => {
  const { page } = await open();
  await drive(page);
  await page.evaluate(() => { const c = window.__DC.car; c.x = 70; c.z = -150; c.yaw = 0; c.vz = 17; c.gear = 2; window.__DC_INPUT = { throttle: 0.7, steer: 1, handbrake: true }; });
  await until(page, () => Math.abs(window.__DC.car.slip) > 0.3);
  // a simple driver: countersteer and feather the gas to hold the slide
  await page.evaluate(() => { const c = () => window.__DC.car; Object.defineProperty(window, '__DC_INPUT', { configurable: true, get: () => ({ steer: Math.max(-1, Math.min(1, -0.4 + c().slip + 0.5)), throttle: Math.max(0, Math.min(1, 1 - 2 * (c().slip + 0.5))) }) }); });
  await until(page, () => window.__DC.drift.active && window.__DC.drift.points > 300, null, 120000);
  assert.ok(await page.isVisible('#drift'));
  assert.ok((await page.textContent('#driftPts')).startsWith('+'));
  // straighten up: the chain ends and is banked
  await page.evaluate(() => { delete window.__DC_INPUT; window.__DC_INPUT = { throttle: 0, brake: 0.6 }; });
  await until(page, () => window.__DC.save.money > 0, null, 120000);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.save')));
  assert.ok(saved.money > 0 && saved.best > 300 && saved.total >= saved.best, JSON.stringify(saved));
  assert.strictEqual(await page.textContent('#money'), saved.money.toLocaleString('en-US'));
});

await test('garage: cars with stats, buy only with enough money, select it and drive it; customize the paint', async () => {
  const { ctx, page } = await open();
  await page.evaluate(() => localStorage.setItem('driftcity.save', JSON.stringify({ money: 50000 })));
  await page.reload(); await page.waitForFunction(() => window.__DC && window.__DC.state === 'title', null, { timeout: 180000 });
  await page.click('#btnGarage');
  assert.strictEqual(await page.locator('#gStrip button').count(), 5);
  assert.strictEqual(await page.locator('#gStats .stat').count(), 5);
  await page.click('#gNext');   // Kaze 86, 35 000
  assert.strictEqual(await page.textContent('#gName'), 'Kaze 86');
  assert.ok((await page.textContent('#gAction')).includes('BUY'));
  await page.click('#gNext'); await page.click('#gNext');   // Tsurugi R4, too dear
  assert.ok((await page.textContent('#gAction')).includes('NEED'));
  await page.click('#gPrev'); await page.click('#gPrev');
  await page.click('#gAction');
  await until(page, () => window.__DC.save.car === 'kaze' && window.__DC.car.spec.id === 'kaze');
  assert.strictEqual(await page.evaluate(() => window.__DC.save.money), 15000);
  assert.strictEqual(await page.textContent('#gAction'), 'DRIVING THIS');
  await page.click('#btnGarageBack');
  await page.click('#btnCustom');
  await page.click('#cPaint button[aria-label="#e0186e"]');
  const paint = await page.evaluate(() => '#' + window.__DC.model.materials.paint.color.getHexString());
  assert.strictEqual(paint, '#e0186e');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.save')));
  assert.strictEqual(saved.custom.kaze.paint, '#e0186e'); assert.deepStrictEqual(saved.owned, ['rondo', 'kaze']);
  await page.click('#btnGarageBack');
  await drive(page);
  assert.strictEqual(await page.evaluate(() => window.__DC.car.spec.id), 'kaze');
  void ctx;
});

await test('pause > MAIN MENU goes back to the title; PLAY carries on driving', async () => {
  const { page } = await open();
  await drive(page);
  await page.keyboard.press('Escape'); await page.click('#btnQuitToMenu');
  await until(page, () => window.__DC.state === 'title');
  assert.ok(await page.isVisible('#btnDrive') && await page.isHidden('#hud'));
  await drive(page);
  await until(page, () => window.__DC.state === 'driving');
});

await test('medium graphics: wet roads reflect the city (a mirror picture is drawn each frame)', async () => {
  const { page } = await open({ settings: { quality: 1 } });
  await drive(page);
  await page.waitForTimeout(2000);
  const st = await page.evaluate(() => ({ wet: !!window.__DC.wet, k: window.__DC.wet && window.__DC.wet.wet, errors: window.__DC.errors }));
  assert.ok(st.wet && st.k > 0.8, JSON.stringify(st));
  assert.deepStrictEqual(page.errors, []);
});

await test('rain falls around the camera; clear weather turns it off; hitting a wall throws sparks', async () => {
  const { page } = await open();
  await drive(page);
  assert.strictEqual(await page.evaluate(() => window.__DC.rain.on), true);
  await page.keyboard.press('Escape'); await page.click('#btnSettingsPause');
  await page.click('.tabList [data-tab="gameplay"]'); await page.selectOption('#setWeather', 'clear');
  assert.strictEqual(await page.evaluate(() => window.__DC.rain.on), false);
  assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.settings')).weather), 'clear');
  await page.click('#btnSettingsBack'); await page.click('#btnResume');
  await page.evaluate(() => { const G = window.__DC, b = G.city.buildings.find(k => k.x1 - k.x0 > 15 && Math.abs((k.x0 + k.x1) / 2) < 120); const c = G.car; c.x = (b.x0 + b.x1) / 2; c.z = b.z0 - 10; c.yaw = 0; c.vx = 0; c.vz = 25; c.gear = 4; window.__DC_INPUT = { throttle: 1 }; });
  await until(page, () => window.__DC.sparks.count > 5);
  await page.evaluate(() => { window.__DC_INPUT = null; });
  assert.deepStrictEqual(page.errors, []);
});

await test('rain: fast tyres on a wet road throw spray; High graphics: the car paint mirrors the live street', async () => {
  const { page } = await open({ settings: { quality: 2 } });
  await drive(page);
  await page.evaluate(() => { const c = window.__DC.car; c.vz = 22; c.gear = 4; });
  await page.keyboard.down('KeyW');
  await until(page, () => window.__DC.spray.count > 5);
  await page.keyboard.up('KeyW');
  await until(page, () => window.__DC.model.materials.paint.envMap === window.__DC.reflect.texture);
  const lens = await page.evaluate(() => window.__DC.post && window.__DC.post.rainLens);
  assert.ok(lens > 0, `no drops on the lens: ${lens}`);
  assert.deepStrictEqual(await page.evaluate(() => window.__DC.errors), []);
  assert.deepStrictEqual(page.errors, []);
});

await test('event: start from the list, countdown holds the car, checkpoints, finish with a medal and money, retry', async () => {
  const { page } = await open();
  await page.click('#btnEvents'); assert.strictEqual(await page.locator('.mRow').count(), 4);
  await page.click('#missionTabs [data-k=time]'); await page.click('#eventList [data-id=downtown]'); await page.click('#missionStart');
  await until(page, () => window.__DC.state === 'driving' && window.__DC.events.run);
  await page.evaluate(() => { window.__DC_INPUT = { throttle: 1 }; });
  assert.ok(await page.evaluate(() => window.__DC.events.run.phase !== 'countdown' || window.__DC.car.speed < 0.5), 'the car moved before GO');
  await until(page, () => window.__DC.events.run.phase === 'run');
  assert.ok(await page.isVisible('#eventHud') && await page.isHidden('#challenge'));
  // put the car on each checkpoint in turn: the real rules count them
  for (let k = 0; k < 8; k++) {
    await page.evaluate(k => { const G = window.__DC, g = G.events.run.ev.gates[k]; Object.assign(G.car, { x: g.x, z: g.z, vx: 0, vz: 0 }); }, k);
    if (k < 7) { await until(page, k => window.__DC.events.run.next === k + 1, k); assert.ok(await page.evaluate(() => window.__DC.events3d.gates[0].g.visible)); }
  }
  await until(page, () => document.getElementById('result').classList.contains('show'));
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.save')));
  assert.strictEqual(save.events.downtown.medal, 0); assert.strictEqual(save.money, 3000);
  assert.ok((await page.textContent('#resTitle')).includes('GOLD') && (await page.textContent('#resTable')).includes('3,000'));
  await page.click('#btnRetry'); assert.strictEqual(await page.evaluate(() => window.__DC.events.run.next), 0);
  await page.keyboard.press('Escape'); await page.click('#btnQuitEvent');
  assert.ok(await page.evaluate(() => !window.__DC.events.run && window.__DC.state === 'driving'));
  assert.deepStrictEqual(page.errors, []);
});

await test('event: stopping on a start marker shows the prompt and E starts it', async () => {
  const { page } = await open();
  await drive(page);
  await page.evaluate(async () => { const { EVENTS } = await import('./js/core/events.js'); const s = EVENTS.find(e => e.id === 'midnight').start; Object.assign(window.__DC.car, { x: s.x, z: s.z, vx: 0, vz: 0 }); });
  await until(page, () => !document.getElementById('eventPrompt').classList.contains('hidden'));
  await page.keyboard.press('KeyE');
  await until(page, () => window.__DC.events.run && window.__DC.events.run.ev.id === 'midnight');
  assert.ok(await page.isHidden('#eventPrompt'));
});

await test('traffic: cars drive, a crash knocks one away and costs you speed; people walk; the Traffic switch works', async () => {
  const { page } = await open({ settings: { traffic: true } });
  await drive(page);
  // (waits for the movement itself: how many frames fit in a second depends on the machine)
  await page.evaluate(() => { const G = window.__DC; window.__from = { cars: G.traffic.cars.map(c => [c.x, c.z]), people: G.peds.list.map(p => [p.x, p.z]) }; });
  const moved = (page, list, far, n) => until(page, ([list, far, n]) => (list === 'cars' ? window.__DC.traffic.cars : window.__DC.peds.list).filter((o, i) => { const f = window.__from[list][i], d = Math.hypot(o.x - f[0], o.z - f[1]); return d > far && d < 60; }).length >= n, [list, far, n], 45000);
  await moved(page, 'cars', 3, 5); await moved(page, 'people', 0.5, 5);
  // drive into the back of one
  await page.evaluate(() => { const G = window.__DC, t = G.traffic.cars.find(c => c.mode === 'lane' && c.axis === 'z'); const f = t.dir; Object.assign(G.car, { x: t.x, z: t.z - f * 9, yaw: f > 0 ? 0 : Math.PI, vx: 0, vz: f * 28 }); window.__hit = t.id; });
  await until(page, () => window.__DC.traffic.cars[window.__hit].mode === 'hit' || window.__DC.traffic.cars.some(c => c.mode === 'hit'));
  assert.ok(await page.evaluate(() => window.__DC.car.speed < 26));
  await page.keyboard.press('Escape'); await page.click('#btnSettingsPause'); await page.click('.tabList [data-tab="gameplay"]'); await page.uncheck('#setTraffic');
  assert.ok(await page.evaluate(() => window.__DC.traffic.cars.every(c => c.mode === 'none')));
  assert.deepStrictEqual(page.errors, []);
});

await test('tuning shop: buying parts changes the car you drive; neon fits under the car; selling pays out', async () => {
  const { page } = await open();
  await page.evaluate(() => localStorage.setItem('driftcity.save', JSON.stringify({ money: 20000, owned: ['rondo', 'kaze'], car: 'kaze' })));
  await page.reload(); await page.waitForFunction(() => window.__DC && window.__DC.state === 'title', null, { timeout: 180000 });
  const torque = () => page.evaluate(() => window.__DC.car.spec.engine.maxTorque), before = await torque();
  await page.click('#btnShop'); await page.click('[data-g=upgrades]'); await page.click('#cParts [data-part=engine]');
  assert.ok(await torque() > before * 1.05);
  await page.click('#btnGarageBack'); await page.click('#btnCustom'); await page.click('[data-g=neon]'); await page.click('#cGlowBuy'); assert.ok(await page.isVisible('#cGlow')); await page.click('[data-g=paint]'); await page.click('#cFinish [data-v=matte]');
  let save = await page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.save')));
  assert.strictEqual(save.upgrades.kaze.engine, 1); assert.deepStrictEqual(save.glow, ['kaze']); assert.strictEqual(save.custom.kaze.finish, 'matte'); assert.ok(save.money < 13000);
  await page.click('#btnGarageBack'); await page.click('#btnGarage');
  await page.click('#gSell'); assert.ok((await page.textContent('#gSell')).includes('again')); const m = save.money; await page.click('#gSell');
  save = await page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.save')));
  assert.deepStrictEqual(save.owned, ['rondo']); assert.ok(save.money > m + 17000); assert.strictEqual(await page.evaluate(() => window.__DC.car.spec.id), 'rondo');
  assert.deepStrictEqual(page.errors, []);
});

await test('weather: a storm soaks the road, cuts the grip and flashes; fog closes in; clear weather grips fully', async () => {
  const { page } = await open({ settings: { weather: 'storm' } });
  await drive(page);
  assert.ok(await page.evaluate(() => window.__DC.weather.wet === 1 && window.__DC.rain.on));
  await page.evaluate(() => { window.__DC.weather.bolt = 0; }); await until(page, () => window.__DC.weather.flash > 0);
  const far = await page.evaluate(() => window.__DC.scene.fog.far);
  await page.keyboard.press('Escape'); await page.click('#btnSettingsPause'); await page.click('.tabList [data-tab="gameplay"]'); await page.selectOption('#setWeather', 'fog');
  assert.ok(await page.evaluate(() => window.__DC.scene.fog.far) < Math.min(180, far));
  await page.click('#btnSettingsBack'); await page.click('#btnResume');
  await until(page, () => document.getElementById('clock').textContent.includes('Fog'));
  assert.deepStrictEqual(page.errors, []);
});

await test('the living street: lamps light the car, lanterns hang over the road, every car has a shadow, shops have insides', async () => {
  const { page } = await open({ settings: { quality: 1, weather: 'clear' } });
  await drive(page);
  await until(page, () => window.__DC.lampLights.lights.some(l => l.intensity > 20));
  const st = await page.evaluate(() => {
    const G = window.__DC, seen = {}; G.scene.traverse(o => { if (o.name) seen[o.name] = o; });
    const prog = m => { const p = G.renderer.properties.get(m).currentProgram; return p ? p.cacheKey : null; };
    const rooms = ['glass', 'office', 'brick'].map(k => seen['buildings-' + k] && prog(seen['buildings-' + k].material));
    return { lanterns: G.streetlife.lanterns, shadows: seen['ground-shadows'].count, cars: G.traffic.cars.length, shop: !!seen.shops, rooms, errors: G.errors };
  });
  assert.ok(st.lanterns > 100 && st.shop); assert.strictEqual(st.shadows, st.cars + 1);
  assert.strictEqual(new Set(st.rooms).size, 3, 'each building style needs its own rooms');
  assert.deepStrictEqual(st.errors, []); assert.deepStrictEqual(page.errors, []);
});

await test('auto graphics: a slow device draws fewer pixels to stay smooth; a chosen quality is left alone', async () => {
  const { ctx, page } = await open({ settings: { quality: 'auto' } });
  await drive(page); await until(page, () => window.__DC.autoScale() < 1);   // (software 3D is always slow)
  await ctx.close(); openContexts.delete(ctx);
  const two = await open({ settings: { quality: 0 } }); await drive(two.page); await two.page.waitForTimeout(5000);
  assert.strictEqual(await two.page.evaluate(() => window.__DC.autoScale()), 1);
});

await test('photo surfaces: all of them load from the game itself; if they cannot be loaded the game still starts', async () => {
  const { ctx, page } = await open();
  assert.strictEqual(await page.evaluate(() => window.__DC.photos), 9);
  assert.ok(page.requests.filter(u => u.endsWith('.webp')).every(u => u.startsWith(URL)));
  await ctx.close(); openContexts.delete(ctx);
  const c2 = await browser.newContext({ viewport: { width: 640, height: 360 } }); openContexts.add(c2);
  const p2 = await c2.newPage(); await p2.route('**/*.webp', r => r.abort());
  await p2.addInitScript(() => localStorage.setItem('driftcity.settings', JSON.stringify({ quality: 0, scale: 0.5 })));
  await p2.goto(URL); await p2.waitForFunction(() => window.__DC && window.__DC.state === 'title', null, { timeout: 90000 });
  assert.deepStrictEqual(await p2.evaluate(() => [window.__DC.photos, window.__DC.errors.length]), [0, 0]);
});

await test('radio and exhaust: music starts with the game, N changes the song, the switch stops it; flames only on a hard gear change', async () => {
  const { page } = await open({ settings: { quality: 1 } });
  await drive(page);
  await until(page, () => window.__DC.audio.music && window.__DC.audio.music.playing);
  const first = await page.evaluate(() => window.__DC.audio.music.song); await page.keyboard.press('KeyN');
  assert.notStrictEqual(await page.evaluate(() => window.__DC.audio.music.song), first);
  await page.waitForTimeout(1500);
  const lit = () => page.evaluate(() => { let n = 0; window.__DC.model.body.traverse(o => { if (o.name === 'flames' && o.visible) n++; }); return n; });
  assert.strictEqual(await lit(), 0, 'flames while standing still');
  await page.evaluate(() => { window.__lit = 0; const m = window.__DC.model, f = m.flame; m.flame = () => { window.__lit++; f(); }; window.__DC_INPUT = { throttle: 1 }; });
  await until(page, () => window.__lit > 0);
  await page.evaluate(() => { window.__DC_INPUT = null; });
  await page.keyboard.press('Escape'); await page.click('#btnSettingsPause'); await page.click('.tabList [data-tab="audio"]'); await page.uncheck('#setMusic');
  assert.strictEqual(await page.evaluate(() => window.__DC.audio.music.playing), false);
  assert.deepStrictEqual(page.errors, []);
});

await test('race: from PLAY to the grid with three rivals, laps and places on screen, rivals drive off, results; nitro boosts', async () => {
  const { page } = await open();
  await page.evaluate(() => localStorage.setItem('driftcity.save', JSON.stringify({ money: 20000 })));
  await page.reload(); await page.waitForFunction(() => window.__DC && window.__DC.state === 'title', null, { timeout: 180000 });
  await page.click('#btnShop'); await page.click('[data-g=parts]'); await page.click('#cParts [data-part=nitro]'); await page.click('#btnGarageBack');
  await page.click('#btnDrive'); await page.click('#modeCards [data-mode=race]'); await page.click('#skyCards [data-sky=sunset]'); await page.click('#playGo');
  // read in the same instant as the start, before any frame is drawn: slow devices show that moment for longest
  const first = await page.evaluate(() => { document.getElementById('missionStart').click(); const on = id => !document.getElementById(id).classList.contains('hidden'); return [on('raceHud'), on('nos'), on('countdown'), document.getElementById('rhPos').textContent, document.getElementById('rhLap').textContent, document.getElementById('money').textContent]; });
  assert.deepStrictEqual(first, [true, true, true, '4', '1/2', '15,000']);
  assert.strictEqual(await page.textContent('#rhPos'), '4'); assert.ok(await page.isVisible('#raceHud') && await page.isVisible('#nos'));
  assert.strictEqual(await page.evaluate(() => window.__DC.rivals().length), 3);
  await until(page, () => window.__DC.events.race && window.__DC.events.race.cars.every(c => c.speed > 3));
  await page.evaluate(() => { window.__DC.car.vz = 8; }); await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft');
  await until(page, () => window.__DC.car.nos < 0.9); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  await page.evaluate(() => { const r = window.__DC.events.run, g = r.ev.gates[14]; r.next = 14; Object.assign(window.__DC.car, { x: g.x, z: g.z, vx: 0, vz: 0 }); });
  await until(page, () => document.getElementById('result').classList.contains('show'));
  assert.strictEqual(await page.textContent('#resTitle'), 'YOU WIN!'); assert.strictEqual(await page.evaluate(() => window.__DC.rivals().length), 0);
  assert.deepStrictEqual(page.errors, []);
});

await test('map: fast travel moves the car; customize: body kit, rims and tint are saved and RESET undoes them', async () => {
  const { page } = await open();
  await page.click('#btnCustom'); await page.click('[data-g=kit]'); await page.click('#cKit [data-v=race]'); await page.click('[data-g=wheels]'); await page.click('#cRim [data-v=mesh]'); await page.click('[data-g=tint]'); await page.click('#cTint [data-v=blue]');
  const look = () => page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.save')).custom.rondo);
  const l = await look(); assert.deepStrictEqual([l.kit, l.rim, l.tint], ['race', 'mesh', 'blue']);
  await page.click('#cReset'); assert.strictEqual(await look(), undefined); await page.click('#btnGarageBack');
  await drive(page); await page.keyboard.press('KeyM');
  const at = await page.evaluate(() => { const m = document.getElementById('mapBig'), w = m.clientWidth, h = m.clientHeight, k = Math.min(w / 1355, h / 845); return [(w - 1355 * k) / 2 + 1010 * k, (h - 845 * k) / 2 + 745 * k]; });
  await page.click('#mapBig', { position: { x: at[0], y: at[1] } }); assert.strictEqual(await page.textContent('#mapName'), 'Harbour');
  await page.click('#btnTravel'); const c = await car(page); assert.ok(c.z < -320 && await page.isHidden('#mapScreen'));
  assert.deepStrictEqual(page.errors, []);
});

await test('menus: Escape closes settings even from a slider; M cannot cover a result; the top rank shows the congratulations', async () => {
  const { page } = await open();
  await page.click('#btnSettingsTitle'); await page.focus('#setScale'); await page.keyboard.press('Escape'); assert.ok(await page.isHidden('#settings') && await page.isVisible('#btnDrive'));
  await drive(page);
  await page.evaluate(async () => { const { EVENTS } = await import('./js/core/events.js'); const G = window.__DC; for (const e of EVENTS) if (e.id !== 'midnight') G.save.events[e.id] = { best: 1, medal: 0 }; G.events.begin('midnight'); const r = G.events.run; r.phase = 'run'; r.left = 0.01; r.score = 50000; });
  await until(page, () => document.getElementById('result').classList.contains('show'));
  await page.keyboard.press('KeyM'); assert.ok(await page.isHidden('#mapScreen'));
  await page.click('#btnContinue'); assert.ok(await page.isVisible('#congrats')); assert.ok((await page.textContent('#conMoney')).includes('$'));
  await page.click('#btnCongrats'); assert.ok(await page.isHidden('#congrats'));
  assert.deepStrictEqual(page.errors, []);
});

await test('damage: a wall dents the body and can break a headlight; a repair spot makes the car new; the switch turns it off', async () => {
  const { page } = await open(); await drive(page);
  const shell = () => page.evaluate(() => { const a = window.__DC.model.body.getObjectByName('shell').geometry.attributes.position.array; let n = 0; for (const v of a) n += v; return n; }), fresh = await shell();
  // a real crash: straight into a building
  await page.evaluate(() => { const D = window.__DC, b = D.city.buildings[0]; Object.assign(D.car, { x: (b.x0 + b.x1) / 2, z: b.z0 - 5, yaw: 0, vx: 0, vz: 24 }); });
  await until(page, () => window.__DC.damage.total > 0.1); assert.notStrictEqual(await shell(), fresh);
  await page.evaluate(() => { for (let k = 0; k < 9; k++) window.__DC.crash({ x: 0.7, z: 2, nx: 0, nz: -1, v: 25 }); });
  assert.ok(await page.evaluate(() => window.__DC.damage.total === 1 && window.__DC.car.power < 0.75));
  await page.evaluate(async () => { const { REPAIRS } = await import('./js/core/damage.js'); Object.assign(window.__DC.car, { x: REPAIRS[0].x, z: REPAIRS[0].z, vx: 0, vz: 0, yaw: 0 }); });
  await until(page, () => window.__DC.damage.total === 0); assert.strictEqual(await shell(), fresh); assert.strictEqual(await page.evaluate(() => window.__DC.car.power), 1);
  await page.keyboard.press('Escape'); await page.click('#btnSettingsPause'); await page.click('.tabList [data-tab=gameplay]'); await page.selectOption('#setDamage', 'off');
  await page.evaluate(() => window.__DC.crash({ x: 0.7, z: 2, nx: 0, nz: -1, v: 25 })); assert.strictEqual(await shell(), fresh);
  assert.deepStrictEqual(page.errors, []);
});

await test('photo mode: opens from the pause menu, drag turns the camera, the picture is taken with its look, Escape goes back', async () => {
  const { page } = await open({ viewport: { width: 844, height: 390 } }); await drive(page);
  await page.keyboard.press('Escape'); await page.click('#btnPhoto'); assert.ok(await page.isVisible('#photo') && await page.isHidden('#hud'));
  await page.waitForTimeout(500); const cam = () => page.evaluate(() => window.__DC.camera.position.toArray()), a = await cam();
  await page.mouse.move(300, 150); await page.mouse.down(); await page.mouse.move(500, 160, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(500); const b = await cam();
  assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) > 1);
  const bar = await page.locator('#photo > .phBar').boundingBox(); assert.ok(bar.x >= 0 && bar.x + bar.width <= 844 && bar.y + bar.height <= 390);
  await page.click('#phLooks [data-v=noir]'); await page.click('#phTake'); await page.waitForSelector('#phDone:not(.hidden)');
  const px = await page.evaluate(async () => { const i = document.getElementById('phShot'); await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, Math.floor(c.height * 0.7)).data; let col = 0, lum = 0; for (let k = 0; k < d.length; k += 4) { col = Math.max(col, Math.abs(d[k] - d[k + 2])); lum += d[k]; } return [col, lum / d.length * 4]; });
  assert.ok(px[0] < 40 && px[1] > 3, 'noir picture: ' + px);
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#phSave')]); assert.strictEqual(file.suggestedFilename(), 'drift-city.jpg');
  await page.keyboard.press('Escape'); assert.ok(await page.isVisible('#pause') && await page.isHidden('#photo'));
  assert.deepStrictEqual(page.errors, []);
});

await test('speed: what is behind or far away is not drawn, nothing near goes missing, and turning round brings it back', async () => {
  const { page } = await open({ settings: { traffic: true } }); await drive(page);
  const look = () => page.evaluate(() => { const D = window.__DC; let all = 0, now = 0; for (const s of D.near.sets) { all += s.n; now += s.im.count; } return { all, now, tris: D.renderer.info.render.triangles }; });
  await page.waitForTimeout(800); const a = await look(); assert.ok(a.now < a.all * 0.5, JSON.stringify(a)); assert.ok(a.tris < 420000, 'too many triangles for phones: ' + a.tris);
  // every lamp, tree or car within 50 m is still there, in every direction
  assert.ok(await page.evaluate(() => { const D = window.__DC, p = D.camera.position; return D.near.sets.every(s => { let want = 0, got = 0; for (let i = 0; i < s.n; i++) if (Math.hypot(s.x[i] - p.x, s.z[i] - p.z) < 50) want++; const m = s.im.instanceMatrix.array; for (let i = 0; i < s.im.count; i++) if (Math.hypot(m[i * 16 + 12] - p.x, m[i * 16 + 14] - p.z) < 50) got++; return got >= want; }); }));
  await page.evaluate(() => { window.__DC.car.yaw += Math.PI; window.__DC.cams.snap(); }); await page.waitForTimeout(1200); assert.ok((await look()).now > 50);
  assert.deepStrictEqual(page.errors, []);
});

await test('cockpit mirrors show the road behind (medium graphics)', async () => {
  const { page } = await open({ settings: { quality: 1, view: 'cockpit' } }); await drive(page); await page.waitForTimeout(2500);
  assert.strictEqual(await page.evaluate(() => { let n = 0; window.__DC.model.interior.traverse(o => { if (o.name === 'mirror' && o.material.map === window.__DC.mirrors.texture) n++; }); return n; }), 3);
  assert.deepStrictEqual(page.errors, []);
});

await test('photo mode inside a Claude artifact: SAVE hands the picture to Claude instead of a link', async () => {
  const { page } = await open();
  await page.addInitScript(() => { window.claude = { use: async n => n === 'downloads' ? { save: async r => { window.__saved = [r.filename, r.data.type, r.data.size]; return { status: 'saved' }; } } : null }; });
  await page.reload(); await page.waitForFunction(() => window.__DC && window.__DC.state === 'title', null, { timeout: 180000 });
  await drive(page); await page.keyboard.press('Escape'); await page.click('#btnPhoto'); await page.click('#phTake'); await page.waitForSelector('#phDone:not(.hidden)'); await page.click('#phSave');
  await until(page, () => window.__saved); const [name, type, size] = await page.evaluate(() => window.__saved);
  assert.ok(name === 'drift-city.jpg' && type === 'image/jpeg' && size > 5000); assert.deepStrictEqual(page.errors, []);
});

await test('mountain: fast travel to the summit, the car and camera stand on the hill, and it drives down the pass', async () => {
  const { page } = await open(); await drive(page); await page.keyboard.press('KeyM');
  const at = await page.evaluate(() => { const m = document.getElementById('mapBig'), w = m.clientWidth, h = m.clientHeight, k = Math.min(w / 1355, h / 845); return [(w - 1355 * k) / 2 + 160 * k, (h - 845 * k) / 2 + 299 * k]; });
  await page.click('#mapBig', { position: { x: at[0], y: at[1] } }); assert.strictEqual(await page.textContent('#mapName'), 'Mountain'); await page.click('#btnTravel'); await page.waitForTimeout(800);
  const top = await page.evaluate(() => { const D = window.__DC; return [D.car.y, D.camera.position.y, D.model.root.position.y]; }); assert.ok(top.every(y => y > 117), top.join());
  await page.evaluate(() => { const D = window.__DC, p = D.city.pass.at(900); Object.assign(D.car, { x: p.x, z: p.z, y: p.y, yaw: p.yaw + Math.PI, vx: -Math.sin(p.yaw) * 6, vz: -Math.cos(p.yaw) * 6 }); });
  await until(page, () => window.__DC.car.climb < -0.03 && window.__DC.model.root.rotation.x > 0.03);
  const y = await page.evaluate(() => window.__DC.car.y); await until(page, y => window.__DC.car.y < y - 1, y); assert.ok(await page.evaluate(() => { const D = window.__DC, p = D.camera.position; return p.y > D.city.heightAt(p.x, p.z) + 0.5; }));
  assert.ok(await page.evaluate(() => window.__DC.renderer.info.render.triangles) < 420000);
  assert.deepStrictEqual(page.errors, []);
});

await test('phone: the first-drive lesson shows once and can be skipped; arrows, auto gas and tilt switch over', async () => {
  const { ctx, page } = await open({ viewport: { width: 844, height: 390 }, touch: true, lesson: true });
  await page.tap('#btnDrive'); await page.tap('#playGo'); assert.ok(await page.isVisible('#lesson')); assert.ok((await page.textContent('#lesText')).includes('tall pedal'));
  const box = await page.locator('#lesson').boundingBox(); assert.ok(box.x > 0 && box.x + box.width < 844);
  await page.evaluate(() => { window.__DC.car.vz = 13; }); await until(page, () => window.__DC.lesson.step === 1); assert.ok((await page.textContent('#lesText')).includes('thumb'));
  await page.tap('#lesSkip'); assert.ok(await page.isHidden('#lesson')); assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.save')).lesson), true);
  await page.tap('#tPause'); await page.tap('#btnSettingsPause'); await page.tap('.tabList [data-tab=controls]'); await page.tap('#setSteering [data-v=buttons]'); await page.tap('#setAutoGas'); await page.tap('#btnSetDone'); await page.tap('#btnResume');
  assert.ok(await page.isVisible('#tLeft') && await page.isHidden('#tPad')); assert.strictEqual(await page.evaluate(() => window.__DC.input.read().throttle), 1);
  // tilting: not allowed here first, so it goes back to the slider; then allowed, and the phone reports how it is held
  await page.tap('#tPause'); await page.tap('#btnSettingsPause'); await page.tap('.tabList [data-tab=controls]'); await page.tap('#setSteering [data-v=tilt]'); await until(page, () => window.__DC.settings.steering === 'slider');
  await ctx.grantPermissions(['accelerometer', 'gyroscope', 'magnetometer']);
  await page.evaluate(() => { window.__t = setInterval(() => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 20, gamma: 0, alpha: 0 })), 50); });
  await page.tap('#setSteering [data-v=tilt]');
  await until(page, () => window.__DC.input.read().steer < -0.5); assert.ok(await page.evaluate(() => document.getElementById('tLeft').classList.contains('hidden')));
  assert.deepStrictEqual(page.errors, []);
});

await test('street spots: a drift zone scores and pays, a speed camera flashes, a lucky cat is kept, all saved', async () => {
  const { page } = await open(); await drive(page);
  const put = (x, z, yaw, v) => page.evaluate(([x, z, yaw, v]) => { Object.assign(window.__DC.car, { x, z, yaw, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, r: 0 }); window.__DC.cams.snap(); }, [x, z, yaw, v]);
  const D = await page.evaluate(async () => { const s = await import('./js/core/streets.js'); return { z: s.ZONES[0].pts[1], cam: s.CAMS[2], cat: s.CATS[0] }; }), saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('driftcity.save')) || {});
  await page.evaluate(() => { window.__DC_INPUT = { throttle: 0.4, brake: 0, steer: 0, handbrake: false }; });
  await put(D.z.x, D.z.z, 0, 8); await until(page, () => window.__DC.streets.zone); await until(page, () => !document.getElementById('spotCard').classList.contains('hidden')); assert.strictEqual(await page.textContent('#spName'), 'Lantern Corner');
  assert.ok(await page.evaluate(() => window.__DC.streets3d.group.children.some(g => g.visible)));
  await page.evaluate(() => { window.__DC.streets.points = 700; }); await put(0, 60, 0, 8); await until(page, () => window.__DC.save.spots.lantern >= 700); assert.strictEqual((await saved()).money >= 1500, true);
  await put(D.cam.x, D.cam.z - 6, 0, 33); await until(page, () => window.__DC.save.spots['cam-main'] > 90); assert.ok(await page.evaluate(() => document.getElementById('snap').classList.contains('on')));
  await put(D.cat.x, D.cat.z - 9, 0, 6); await until(page, () => window.__DC.save.cats.includes(0)); assert.ok((await page.textContent('#news')).length > 5); assert.deepStrictEqual((await saved()).cats, [0]);
  assert.deepStrictEqual(page.errors, []);
});
await test('goals: the screen opens from the title, the pause menu and the drive on a phone; a goal pays and shows as done', async () => {
  const { page } = await open({ viewport: { width: 844, height: 390 }, touch: true });
  await page.tap('#btnGoals'); assert.strictEqual(await page.locator('#goalList .goal').count(), 3); assert.strictEqual(await page.locator('#spotList .spot').count(), 15); await page.tap('#btnGoalsBack'); assert.ok(await page.isVisible('#btnDrive'));
  await page.tap('#btnDrive'); await page.tap('#playGo');
  const m = await page.evaluate(async () => { const D = window.__DC, d = await import('./js/core/daily.js'), q = d.goalsFor(D.save.daily.day)[0], was = D.save.money; D.goal(q.id, q.target); return D.save.money - was; }); assert.strictEqual(m, 1500); assert.strictEqual(await page.textContent('#goalCount2'), '1/3'); assert.ok((await page.textContent('#news')).startsWith('GOAL DONE'));
  await page.tap('#challenge'); assert.ok(await page.isVisible('#goals')); assert.strictEqual(await page.locator('.goal.done').count(), 1); await page.tap('#btnGoalsBack'); assert.ok(await page.isVisible('#pause'));
  const cut = await page.evaluate(() => [...document.querySelectorAll('.pauseBox .row button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)); assert.deepStrictEqual(cut, []);
  await page.tap('#btnGoalsPause'); assert.ok(await page.isVisible('#goals')); await page.tap('#btnGoalsX'); await page.tap('#btnResume');
  const [a, b] = await page.evaluate(() => ['challenge', 'gauge'].map(i => document.getElementById(i).getBoundingClientRect()).map(r => [r.top, r.bottom])); assert.ok(a[1] <= b[0] + 6, `the box ends at ${a[1]}, the gauge starts at ${b[0]}`);
  assert.deepStrictEqual(page.errors, []);
});

console.log(`\n${passed} passed, ${failed} failed`);
await browser.close(); server.close();
if (failed) process.exitCode = 1;
