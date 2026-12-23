// DRIFT CITY: photographs the pictures used in the menus (play, missions, map) inside the real game.
// Run from driftcity/:  NODE_PATH=$(npm root -g) node tools/make-pics.cjs <game url> <png folder> [name ...]
// then turn the PNGs into web/assets/pics/*.webp (480 x 300). Needs Playwright.
const { chromium } = require('playwright');
const [, , url, out, ...only] = process.argv;
// time, weather, car, paint, where it stands, camera (metres behind, left, up from the car; then what it looks at)
const P = {
  roam: ['sunset', 'clear', 'rondo', '#3c2bd0', [2, 40, 0], [6, 1.2, 1.1]],
  race: ['night', 'rain', 'shiro', '#d8312a', [-74, -120, 0.1], [7, -1.8, 1.3], 'race'],
  drift: ['noon', 'clear', 'kaze', '#17a6d6', [42, -110, 2.2], [-6.2, 3.2, 1.0], 'smoke'],
  sunny: ['noon', 'clear', 'shiro', '#f2f2ee', [-2, 60, 0], [6, 0, 1.6]],
  rainy: ['morning', 'rain', 'rondo', '#8c9096', [-2, 60, 0], [6, 0, 1.6]],
  night: ['night', 'clear', 'tsurugi', '#5b2bd9', [-2, 20, 0], [6, 0, 1.6]],
  sunset: ['sunset', 'clear', 'raiden', '#1c1c1f', [74, 60, Math.PI / 2], [6, 0, 1.6]],
  downtown: ['night', 'clear', 'rondo', '#e0186e', [0, 46, 0], [9, 0, 2.6]],
  lot: ['sunset', 'clear', 'kaze', '#ff7a1a', [38, -114, 0.7], [9, 3, 3]],
  park: ['noon', 'clear', 'rondo', '#f2c230', [-78, 90, 0], [8, 3, 2.6]],
  ring: ['sunset', 'clear', 'tsurugi', '#17a6d6', [305, 0, 0], [8, 1, 2]],
  mountain: ['sunset', 'clear', 'rondo', '#5b2bd9', [551.4, 141.9, 3.13], [7, 1.2, 1.8]],
  harbour: ['sunset', 'clear', 'raiden', '#d8312a', [0, -345, Math.PI], [9, 0, 2.8]]
};
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const name of only.length ? only : Object.keys(P)) {
    const [time, weather, car, paint, [x, z, yaw], [back, left, up], extra] = P[name], page = await b.newPage({ viewport: { width: 720, height: 450 } });
    await page.addInitScript(([s, v]) => { localStorage.setItem('driftcity.settings', s); localStorage.setItem('driftcity.save', v); }, [JSON.stringify({ quality: 2, time, weather, music: false }), JSON.stringify({ owned: [car], car, custom: { [car]: { paint, kit: 'street' } } })]);
    await page.goto(url); await page.waitForFunction(() => window.__DC && window.__DC.state === 'title', null, { timeout: 180000 });
    await page.addStyleTag({ content: 'body > *:not(canvas) { display: none !important; }' });
    await page.evaluate(([x, z, yaw, extra]) => {
      const D = window.__DC; document.getElementById('playGo').onclick(); Object.assign(D.car, { x, z, yaw });
      if (extra === 'race') { D.events.begin('grandprix'); }
    }, [x, z, yaw, extra]);
    await page.waitForTimeout(1500);
    await page.evaluate(([x, z, yaw, back, left, up, extra]) => {
      const D = window.__DC, c = D.car; D.setPaused(true);
      if (extra === 'race') { [[7, 2.6], [12, -1.5], [17, 2]].forEach(([f, l], i) => { const r = D.events.race.cars[i]; Object.assign(r, { x: x + Math.sin(yaw) * f + Math.cos(yaw) * l, z: z + Math.cos(yaw) * f - Math.sin(yaw) * l, yaw, y: 0 }); D.rivals()[i].model.update(r, 0); }); }
      Object.assign(c, { x, z, yaw, y: D.city.heightAt(x, z), pitch: 0, roll: extra === 'smoke' ? 0.05 : 0, steer: extra === 'smoke' ? -0.4 : 0 }); D.model.update(c, 0);
      // a slide round a 16 m circle that ends where the car stands: the game's own smoke and skid marks
      if (extra === 'smoke') for (let k = 60; k >= 0; k--) { const t = k * 0.045, y = yaw - t * 0.8, q = yaw - 0.6, R = 15, h = q - t; D.tyres.update({ ...c, x: x - R * (Math.cos(h) - Math.cos(q)) * -1, z: z - R * (Math.sin(q) - Math.sin(h)), yaw: y, speed: 14, slip: 0.6, rearSlide: 1, throttle: 1, vx: Math.sin(h) * 6, vz: Math.cos(h) * 6 }, 0.05, D.city, 1, 450); }
      const X = c.x, Z = c.z, Y = c.yaw, C = D.camera;
      C.position.set(X - Math.sin(Y) * back + Math.cos(Y) * left, up + c.y, Z - Math.cos(Y) * back - Math.sin(Y) * left);
      C.fov = 58; C.updateProjectionMatrix(); C.lookAt(X + Math.sin(Y) * 1.5 * Math.sign(back), 0.95 + c.y, Z + Math.cos(Y) * 1.5 * Math.sign(back));
    }, [x, z, yaw, back, left, up, extra]);
    await page.waitForTimeout(7000); await page.screenshot({ path: `${out}/${name}.png` }); await page.close(); console.log(name);
  }
  await b.close();
})();
