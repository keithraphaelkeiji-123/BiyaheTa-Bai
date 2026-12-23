// DRIFT CITY: photo mode. The game stands still; drag to walk round the car, pinch or scroll to zoom, choose a look
// and take the picture. The finished picture is shown big, so you can save it with the button or a long press.
const $ = id => document.getElementById(id);
export const LOOKS = { normal: [1, 1], vivid: [1.5, 1.08], noir: [0, 1.22], soft: [0.8, 0.92] };   // colour strength, contrast
const css = ([s, c]) => `saturate(${s}) contrast(${c})`;

/** the same look worked out pixel by pixel (Safari cannot filter a saved picture) */
export function applyLook(d, [s, c]) {
  if (s === 1 && c === 1) return;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], l = 0.213 * r + 0.715 * g + 0.072 * b;
    for (const [k, v] of [[0, r], [1, g], [2, b]]) d[i + k] = Math.max(0, Math.min(255, ((l + (v - l) * s) - 127.5) * c + 127.5));
  }
}

/** opts: canvas (the game picture), camera, city, car(): your car, grab(fn): calls fn right after the next frame is drawn, close(), say(text): a short message */
export function createPhoto({ canvas, camera, city, car, grab, close, say = () => {} }) {
  let on = false, a = 2.6, e = 0.16, dist = 6, fov = 50, look = 'normal', touches = new Map(), pinch = 0;
  const box = $('photo');
  const show = () => { canvas.style.filter = on && look !== 'normal' ? css(LOOKS[look]) : ''; for (const b of $('phLooks').children) b.classList.toggle('on', b.dataset.v === look); };
  $('phArea').addEventListener('pointerdown', ev => { touches.set(ev.pointerId, [ev.clientX, ev.clientY]); $('phArea').setPointerCapture(ev.pointerId); pinch = 0; });
  $('phArea').addEventListener('pointermove', ev => {
    const t = touches.get(ev.pointerId); if (!t) return;
    if (touches.size === 1) { a -= (ev.clientX - t[0]) * 0.006; e = Math.max(0.02, Math.min(1.3, e + (ev.clientY - t[1]) * 0.004)); }
    touches.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (touches.size === 2) { const [p, q] = [...touches.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) zoom(pinch / d); pinch = d; }
  });
  for (const n of ['pointerup', 'pointercancel']) $('phArea').addEventListener(n, ev => { touches.delete(ev.pointerId); pinch = 0; });
  const zoom = k => { dist = Math.max(2.6, Math.min(16, dist * k)); };
  $('phArea').addEventListener('wheel', ev => { ev.preventDefault(); zoom(ev.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
  for (const b of $('phLooks').children) b.onclick = () => { look = b.dataset.v; show(); };
  $('phLens').oninput = ev => { fov = Number(ev.target.value); };
  $('phBack').onclick = () => api.close();
  $('phAgain').onclick = () => { $('phDone').classList.add('hidden'); };
  $('phTake').onclick = () => grab(() => {
    const w = canvas.width, h = canvas.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.drawImage(canvas, 0, 0);
    if (look !== 'normal') { const d = g.getImageData(0, 0, w, h); applyLook(d.data, LOOKS[look]); g.putImageData(d, 0, 0); }
    const s = Math.round(h * 0.045); g.font = `italic 800 ${s}px Barlow, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.shadowColor = '#000'; g.shadowBlur = s * 0.3;
    g.fillStyle = '#ff3fa4'; g.fillText('CITY', w - s, h - s * 0.6); const cw = g.measureText('CITY ').width; g.fillStyle = '#fff'; g.fillText('DRIFT', w - s - cw, h - s * 0.6);
    const url = c.toDataURL('image/jpeg', 0.93); $('phShot').src = url; $('phSave').href = url; $('phDone').classList.remove('hidden');
  });
  // inside a Claude artifact a plain download link does nothing: there the page has to ask Claude to save the file
  let saver = null; try { window.claude?.use?.('downloads').then(d => { saver = d; }, () => {}); } catch (e) { /* an ordinary web page */ }
  $('phSave').onclick = ev => {
    if (!saver) return;                       // the link does the work
    ev.preventDefault();
    const raw = atob($('phShot').src.split(',')[1]), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    saver.save({ filename: 'drift-city.jpg', data: new Blob([bytes], { type: 'image/jpeg' }) }).then(() => say('Photo saved'), er => { if (er && er.code !== 'declined') say('Saving is not possible here: hold the picture instead'); });
  };
  const api = {
    get on() { return on; },
    open() { on = true; fov = 50; $('phLens').value = 50; dist = 6; e = 0.16; a = car().yaw + 2.6; look = 'normal'; box.classList.add('show'); $('phDone').classList.add('hidden'); show(); },
    close() { if (!on) return; on = false; touches.clear(); box.classList.remove('show'); show(); close(); },
    /** places the camera round the car, in front of any wall */
    update() {
      const c = car(), y = c.y + 0.6, r = Math.cos(e) * dist, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, h = y + Math.sin(e) * dist;
      const k = Math.max(0.3, city.blocked(c.x, c.z, x, z, h));
      camera.position.set(c.x + (x - c.x) * k, y + (h - y) * k, c.z + (z - c.z) * k); camera.lookAt(c.x, y, c.z);
      if (camera.fov !== fov || camera.near !== 0.1) { camera.fov = fov; camera.near = 0.1; camera.updateProjectionMatrix(); }
    }
  };
  return api;
}
