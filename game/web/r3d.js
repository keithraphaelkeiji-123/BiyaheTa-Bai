/* Biyahe' ta Bai: real 3D view (Three.js r149, bundled in lib/ so the game still works offline).
   The game logic stays in 2D road coordinates (x across, y down the screen). This file maps them into a
   3D world: X = (x - 180) * K, Z = (y - PY) * K, so the player's jeepney sits at the origin, facing -Z. */
var R3D = typeof THREE === 'undefined' ? null : (() => {
  const K = 0.05, JZK = 0.047;   // JZK: jump height (px) to metres
  let ok = false, on = false, renderer, scene, cam, hemi, sun, amb, head, canvas, built = false;
  const X = x => (x - 180) * K, Zof = y => (y - PY) * K;
  const LIN = c => new THREE.Color(c).convertSRGBToLinear();
  const MAT = {}, mat = (col, o) => { const k = col + (o ? JSON.stringify(o) : ''); if (MAT[k]) return MAT[k]; const oo = Object.assign({}, o || {}); if (typeof oo.emissive === 'string') oo.emissive = LIN(oo.emissive); return (MAT[k] = new THREE.MeshLambertMaterial(Object.assign(oo, { color: LIN(col) }))); };
  const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12), SPH = new THREE.IcosahedronGeometry(0.5, 1);
  const CONE = new THREE.ConeGeometry(0.5, 1, 10), DISC = new THREE.CircleGeometry(0.5, 20), PLANE = new THREE.PlaneGeometry(1, 1);
  function box(g, col, w, h, d, x, y, z, o) { const m = new THREE.Mesh(BOX, typeof col === 'string' ? mat(col, o) : col); m.scale.set(w, h, d); m.position.set(x, y, z); g.add(m); return m; }
  function cyl(g, col, r, h, x, y, z, rx, rz) { const m = new THREE.Mesh(CYL, mat(col)); m.scale.set(r * 2, h, r * 2); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; g.add(m); return m; }
  function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.encoding = THREE.sRGBEncoding; return t; }
  const TEX = {}, texC = (k, w, h, draw) => TEX[k] || (TEX[k] = tex(w, h, draw));
  function label(text, bg, fg, w, h) {
    return texC('lbl' + text + bg + fg, w || 256, h || 64, (c, W2, H2) => { c.fillStyle = bg; c.fillRect(0, 0, W2, H2); c.fillStyle = fg; c.font = '900 ' + Math.round(H2 * 0.55) + 'px system-ui,Roboto,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W2 / 2, H2 / 2 + 2, W2 - 10); });
  }
  function texMat(t, o) { return new THREE.MeshLambertMaterial(Object.assign({ map: t, transparent: false, alphaTest: 0.5 }, o || {})); }

  /* ---------- vehicles ---------- */
  function jeepMesh(p, player) {
    const g = new THREE.Group(), b = p.body, s = p.stripe, r = p.roof, a = p.accent, tr = p.trim;
    box(g, b, 2.1, 1.25, 3.6, 0, 1.05, 0.55);                 // passenger body
    box(g, s, 2.14, 0.22, 3.62, 0, 1.05, 0.55);               // side stripe
    box(g, '#1b1430', 2.12, 0.42, 3.0, 0, 1.55, 0.7);         // open side windows
    box(g, r, 2.3, 0.14, 4.1, 0, 1.92, 0.5);                  // roof
    box(g, a, 2.32, 0.08, 4.12, 0, 1.85, 0.5);                // roof trim
    for (const sx of [-0.95, 0.95]) box(g, '#9ca3af', 0.06, 0.12, 3.8, sx, 2.05, 0.6);   // roof rails
    for (let i = 0; i < 4; i++) box(g, '#9ca3af', 1.9, 0.05, 0.06, 0, 2.03, -0.9 + i * 1.0);
    box(g, s, 2.0, 0.04, 0.5, 0, 2.0, 2.3); box(g, s, 2.0, 0.04, 0.5, 0, 2.0, -1.2);
    for (const sx of [-1.15, 1.15]) { box(g, '#1b1430', 0.06, 0.25, 0.18, sx, 1.62, -1.15); }
    box(g, b, 1.8, 0.85, 1.6, 0, 0.85, -1.85);                // hood
    box(g, '#2b3a4a', 1.75, 0.6, 0.1, 0, 1.55, -1.05, { emissive: '#0a1422' }); // windshield
    box(g, tr, 1.9, 0.12, 0.2, 0, 1.3, -2.65);                // bumper chrome
    box(g, '#c9ced3', 1.2, 0.5, 0.06, 0, 0.95, -2.66);        // grille
    for (const sx of [-0.65, 0.65]) box(g, '#fff6c8', 0.3, 0.22, 0.08, sx, 1.05, -2.67, { emissive: '#665c22' });
    for (const sx of [-0.9, 0.9]) box(g, '#e63946', 0.22, 0.25, 0.06, sx, 1.1, 2.37, { emissive: '#330000' });
    // route sign on the roof front
    const sign = new THREE.Mesh(PLANE, texMat(label(p.route || 'COLON', '#ffffff', '#1d4ed8', 256, 64), { alphaTest: 0 })); sign.scale.set(1.5, 0.36, 1); sign.position.set(0, 2.18, -1.4); sign.rotation.y = Math.PI; g.add(sign);
    box(g, a, 1.6, 0.42, 0.1, 0, 2.18, -1.37);
    // chrome horses on the hood
    for (const sx of [-0.45, 0.45]) { box(g, '#e5e7eb', 0.08, 0.3, 0.35, sx, 1.42, -2.35); box(g, '#e5e7eb', 0.08, 0.15, 0.2, sx, 1.62, -2.5); }
    for (const [wx, wz] of [[-0.95, -1.75], [0.95, -1.75], [-0.95, 1.45], [0.95, 1.45]]) { cyl(g, '#1b1b1f', 0.42, 0.34, wx, 0.42, wz, 0, Math.PI / 2); cyl(g, '#9ca3af', 0.2, 0.36, wx, 0.42, wz, 0, Math.PI / 2); }
    box(g, '#2a2a30', 1.9, 0.12, 4.4, 0, 0.32, 0.1);           // chassis
    // the back of the jeepney (what the player looks at all game): open doorway, stripes, lights, plate
    const rt = texC('rear' + b + s + a + tr + (p.route || ''), 256, 160, (c, w, h) => {
      c.fillStyle = b; c.fillRect(0, 0, w, h);
      c.fillStyle = s; c.fillRect(0, h * 0.62, w, h * 0.12); c.fillStyle = a; c.fillRect(0, h * 0.77, w, h * 0.05);
      c.fillStyle = '#1b1430'; c.fillRect(w * 0.3, h * 0.06, w * 0.4, h * 0.9);
      c.fillStyle = '#3a2f5c'; c.fillRect(w * 0.32, h * 0.62, w * 0.36, h * 0.08);
      c.fillStyle = tr; c.fillRect(w * 0.28, h * 0.04, w * 0.44, h * 0.04); c.fillRect(w * 0.28, h * 0.04, w * 0.03, h * 0.92); c.fillRect(w * 0.69, h * 0.04, w * 0.03, h * 0.92);
      for (const x of [w * 0.1, w * 0.9]) { c.fillStyle = '#ff2d2d'; c.beginPath(); c.arc(x, h * 0.86, 11, 0, 7); c.fill(); c.fillStyle = '#ffb3b3'; c.beginPath(); c.arc(x - 3, h * 0.84, 4, 0, 7); c.fill(); }
      c.fillStyle = '#ffd23f'; c.fillRect(w * 0.06, h * 0.08, w * 0.2, h * 0.14); c.fillRect(w * 0.74, h * 0.08, w * 0.2, h * 0.14);
      c.fillStyle = '#1b1430'; c.font = '900 16px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BAI', w * 0.16, h * 0.15); c.fillText((p.route || 'COLON').slice(0, 6), w * 0.84, h * 0.15);
      c.fillStyle = '#fff'; c.fillRect(w * 0.38, h * 0.82, w * 0.24, h * 0.12); c.fillStyle = '#1b1430'; c.font = '800 13px monospace'; c.fillText('NYA 143', w * 0.5, h * 0.885);
      c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, h * 0.3, w, 3);
    });
    const rear = new THREE.Mesh(PLANE, texMat(rt, { alphaTest: 0 })); rear.scale.set(2.12, 1.66, 1); rear.position.set(0, 1.1, 2.37); g.add(rear);
    box(g, '#9ca3af', 0.9, 0.08, 0.35, 0, 0.42, 2.45);         // rear step
    const sp = cyl(g, '#1b1b1f', 0.36, 0.22, 0, 0.95, 2.5, Math.PI / 2); sp.visible = false;
    if (player) {
      const acc = p.acc || [];
      if (acc.includes('cargo')) { box(g, '#8b5a2b', 0.7, 0.45, 0.7, -0.4, 2.2, 1.4); box(g, '#2563eb', 0.6, 0.55, 0.6, 0.4, 2.25, 1.0); box(g, '#e63946', 0.5, 0.35, 0.5, 0.2, 2.15, 2.0); }
      if (acc.includes('trumpet')) for (const sx of [-0.7, 0.7]) { const m = cyl(g, '#e5e7eb', 0.07, 0.9, sx, 1.95, -2.05, Math.PI / 2); m.scale.x = 0.14; }
      if (acc.includes('flags')) { const cols = ['#e63946', '#ffd23f', '#2563eb', '#2b9348', '#ff7b00']; for (let i = 0; i < 9; i++) { const f = box(g, cols[i % 5], 0.02, 0.22, 0.22, i % 2 ? -1.17 : 1.17, 1.72, -1.2 + i * 0.42); f.rotation.x = 0.78; } }
      // seated passengers, shown as heads in the windows
      g.userData.heads = [];
      for (let i = 0; i < 10; i++) { const h = new THREE.Mesh(SPH, mat(['#8d5524', '#c68642', '#e0ac69', '#a8713a'][i % 4])); h.scale.setScalar(0.34); h.position.set(i % 2 ? 0.62 : -0.62, 1.6, -0.5 + Math.floor(i / 2) * 0.62); h.visible = false; g.add(h); g.userData.heads.push(h); }
    }
    return g;
  }
  function trikeMesh(o) {
    const g = new THREE.Group();
    if (typeof LM3D !== 'undefined' && LM3D && LM3D.ok()) {
      // motorcycle
      box(g, '#2a2a30', 0.28, 0.35, 1.7, -0.55, 0.55, 0.05); box(g, o.col, 0.4, 0.35, 0.7, -0.55, 0.85, -0.55); box(g, '#1b1b1f', 0.36, 0.12, 0.8, -0.55, 1.05, 0.25);
      box(g, '#c9ced3', 0.9, 0.05, 0.05, -0.55, 1.35, -0.95); box(g, '#c9ced3', 0.05, 0.5, 0.05, -0.55, 1.1, -0.95);
      box(g, '#fff6c8', 0.2, 0.16, 0.06, -0.55, 1.12, -1.0, { emissive: '#665c22' });
      for (const z of [-0.85, 0.75]) cyl(g, '#1b1b1f', 0.3, 0.16, -0.55, 0.3, z, 0, Math.PI / 2);
      LM3D.person(g, { x: -0.55, y: 0.55, z: 0.15, h: 1.15, shirt: pick(SHIRT), skin: pick(SKIN), hair: '#1a1a1a', pose: 'hand' }).rotation.x = 0.15;
      // sidecar cab
      box(g, o.col, 1.15, 0.85, 1.9, 0.35, 0.45, 0.1); box(g, '#ffffff', 1.17, 0.12, 1.92, 0.35, 0.75, 0.1);
      box(g, o.roof, 1.45, 0.1, 2.2, 0.2, 2.0, 0.15); for (const [x, z] of [[-0.75, -0.9], [0.9, -0.9], [-0.75, 1.15], [0.9, 1.15]]) box(g, '#555', 0.05, 1.15, 0.05, x, 1.42, z);
      box(g, '#2b3a4a', 1.1, 0.55, 0.05, 0.35, 1.35, -0.85, { emissive: '#0a1422' }); box(g, o.col, 1.15, 0.6, 0.05, 0.35, 1.25, 1.15);
      cyl(g, '#1b1b1f', 0.3, 0.16, 0.95, 0.3, 0.3, 0, Math.PI / 2);
      const pl = new THREE.Mesh(PLANE, texMat(label('TODA ' + (10 + Math.floor(Math.random() * 80)), '#ffd23f', '#1b1430', 128, 32), { alphaTest: 0 })); pl.scale.set(0.9, 0.22, 1); pl.position.set(0.35, 1.68, 1.17); g.add(pl);
      return g;
    }
    box(g, o.col, 1.1, 1.0, 1.9, 0.25, 0.9, 0.1);              // sidecar cab
    box(g, o.roof, 1.5, 0.12, 2.1, 0.1, 1.95, 0.1);           // roof
    box(g, '#1b1430', 1.12, 0.45, 1.2, 0.25, 1.4, 0.3);        // window
    box(g, '#2a2a30', 0.3, 0.7, 1.6, -0.5, 0.65, 0);           // motorcycle
    for (const [x, z] of [[-0.5, -0.8], [-0.5, 0.8], [0.6, 0.6]]) cyl(g, '#1b1b1f', 0.3, 0.2, x, 0.3, z, 0, Math.PI / 2);
    for (const x of [-0.5, 0.7]) box(g, '#555', 0.06, 1.1, 0.06, x, 1.4, -0.9);
    return g;
  }
  function horse(g, col, z) {
    box(g, col, 0.55, 0.6, 1.4, 0, 1.15, z); box(g, col, 0.35, 0.7, 0.35, 0, 1.6, z - 0.75).rotation.x = 0.5; box(g, col, 0.3, 0.3, 0.6, 0, 1.9, z - 1.05);
    box(g, '#2b1d14', 0.08, 0.4, 0.5, 0, 1.75, z - 0.7);
    for (const [x, dz] of [[-0.18, -0.5], [0.18, -0.5], [-0.18, 0.5], [0.18, 0.5]]) box(g, col, 0.14, 0.85, 0.14, x, 0.45, z + dz);
  }
  function kalesaMesh(o) {
    if (typeof LM3D !== 'undefined' && LM3D && LM3D.ok()) { const g = new THREE.Group(), k = LM3D.kalesa(); k.scale.setScalar(0.95); g.add(k); return g; }
    const g = new THREE.Group();
    horse(g, o.horse, -1.4);
    box(g, o.col, 1.3, 0.9, 1.6, 0, 1.1, 0.6); box(g, '#1b1430', 1.45, 0.12, 1.8, 0, 2.05, 0.6); box(g, '#ffd23f', 1.32, 0.08, 1.62, 0, 0.7, 0.6);
    for (const x of [-0.75, 0.75]) cyl(g, '#5b3a1e', 0.55, 0.08, x, 0.55, 0.8, 0, Math.PI / 2);
    box(g, '#5b3a1e', 0.06, 0.06, 1.2, -0.25, 1.0, -0.4); box(g, '#5b3a1e', 0.06, 0.06, 1.2, 0.25, 1.0, -0.4);
    return g;
  }
  function carabaoMesh() {
    if (typeof LM3D !== 'undefined' && LM3D && LM3D.ok()) {
      const g = new THREE.Group(), c = '#55565e', inner = new THREE.Group(); g.add(inner);
      const body = new THREE.Mesh(SPH, mat(c)); body.scale.set(1.2, 1.1, 2.4); body.position.y = 1.15; inner.add(body);
      const hump = new THREE.Mesh(SPH, mat(c)); hump.scale.set(1.0, 0.8, 1.0); hump.position.set(0, 1.55, -0.6); inner.add(hump);
      const head = new THREE.Mesh(SPH, mat('#4a4b52')); head.scale.set(0.62, 0.6, 0.9); head.position.set(0, 1.25, -1.55); inner.add(head);
      box(inner, '#2f3035', 0.4, 0.28, 0.25, 0, 1.05, -1.95);
      for (const s2 of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 6, 12, Math.PI * 0.8), mat('#d6d0c4')); h.position.set(s2 * 0.35, 1.55, -1.5); h.rotation.set(0.2, s2 * 0.3, s2 > 0 ? 0.2 : Math.PI - 0.2); inner.add(h);
        const e = box(inner, '#4a4b52', 0.3, 0.12, 0.18, s2 * 0.42, 1.38, -1.4); e.rotation.z = s2 * 0.4; const ey = new THREE.Mesh(SPH, mat('#111')); ey.scale.setScalar(0.08); ey.position.set(s2 * 0.22, 1.35, -1.85); inner.add(ey); }
      for (const [x, z] of [[-0.35, -0.8], [0.35, -0.8], [-0.35, 0.8], [0.35, 0.8]]) { box(inner, c, 0.22, 0.75, 0.22, x, 0.38, z); box(inner, '#2a2a2a', 0.24, 0.12, 0.26, x, 0.06, z); }
      const tl = box(inner, c, 0.06, 0.8, 0.06, 0, 1.05, 1.2); tl.rotation.x = 0.35; g.userData.legs = 1;
      return g;
    }
    const g = new THREE.Group(), c = '#4b4f57';
    box(g, c, 1.0, 0.95, 2.1, 0, 1.0, 0); box(g, c, 0.6, 0.6, 0.7, 0, 1.1, -1.3);
    for (const s of [-1, 1]) { const h = box(g, '#d6d0c4', 0.9, 0.12, 0.14, s * 0.5, 1.5, -1.3); h.rotation.z = s * -0.5; }
    for (const [x, z] of [[-0.35, -0.7], [0.35, -0.7], [-0.35, 0.7], [0.35, 0.7]]) box(g, c, 0.2, 0.6, 0.2, x, 0.3, z);
    return g;
  }
  function barrierMesh() {
    const g = new THREE.Group(), t = texC('stripe', 128, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : '#ff7b00'; c.beginPath(); c.moveTo(i * 20 - 10, h); c.lineTo(i * 20 + 10, 0); c.lineTo(i * 20 + 30, 0); c.lineTo(i * 20 + 10, h); c.fill(); } });
    t.wrapS = THREE.RepeatWrapping;
    box(g, texMat(t, { alphaTest: 0 }), 3.0, 0.45, 0.15, 0, 1.0, 0);
    box(g, texMat(t, { alphaTest: 0 }), 3.0, 0.3, 0.15, 0, 0.45, 0);
    for (const x of [-1.3, 1.3]) { box(g, '#e5e7eb', 0.12, 1.3, 0.12, x, 0.65, 0); box(g, '#3d444e', 0.5, 0.08, 0.6, x, 0.04, 0); }
    const l = box(g, '#ffd23f', 0.16, 0.16, 0.16, -1.3, 1.35, 0, { emissive: '#aa7700' }); l.userData.blink = 1;
    return g;
  }
  // a long bus: ride on its roof (ROOF_H px = about 3 m); a yellow ramp at the back on most of them
  function busMesh(o) {
    const g = new THREE.Group(), L = o.len * K, H = ROOF_H * JZK - 0.15;
    const side = texC('busside' + o.col, 256, 64, (c, w, h) => { c.fillStyle = o.col; c.fillRect(0, 0, w, h); c.fillStyle = '#1b2a3a'; for (let x = 8; x < w - 8; x += 26) c.fillRect(x, 10, 20, 22); c.fillStyle = '#fff'; c.fillRect(0, 38, w, 5); c.fillStyle = '#ffd23f'; c.font = '900 14px system-ui,sans-serif'; c.fillText('BIYAHE EXPRESS', 70, 56); });
    const m = [texMat(side, { alphaTest: 0 }), texMat(side, { alphaTest: 0 }), mat('#e5e7eb'), mat('#1f2937'), mat(o.col), mat(o.col)];
    const body = new THREE.Mesh(BOX, m); body.scale.set(2.5, H - 0.45, L); body.position.y = 0.45 + (H - 0.45) / 2; g.add(body);
    box(g, '#2b3a4a', 2.3, 0.8, 0.06, 0, H - 0.8, -L / 2 - 0.02, { emissive: '#0a1422' });
    for (const z of [-L / 2 + 1.4, L / 2 - 1.6]) for (const x of [-1.2, 1.2]) cyl(g, '#1b1b1f', 0.48, 0.4, x, 0.48, z, 0, Math.PI / 2);
    box(g, '#9ca3af', 2.2, 0.08, L - 1, 0, H + 0.04, 0);
    if (o.ramp) { const rp = box(g, '#ffd23f', 2.2, 0.12, 3.6, 0, H / 2 - 0.1, L / 2 + 1.55); rp.rotation.x = Math.atan2(H, 3.4); for (let i = 0; i < 4; i++) { const st = box(g, '#1b1430', 0.4, 0.13, 3.4, -0.75 + i * 0.5, H / 2 - 0.08, L / 2 + 1.55); st.rotation.x = rp.rotation.x; } }
    return g;
  }
  // a low hanging billboard over one lane: duck under it
  function beamMesh(o) {
    const g = new THREE.Group(), lt = label('⬇ MABABA ⬇', '#e63946', '#ffffff', 512, 128);
    for (const x of [-2.1, 2.1]) box(g, '#3d444e', 0.22, 7, 0.22, x, 3.5, 0);
    const bb = new THREE.Mesh(BOX, [mat('#9b1d27'), mat('#9b1d27'), mat('#9b1d27'), mat('#9b1d27'), texMat(lt, { alphaTest: 0 }), texMat(lt, { alphaTest: 0 })]); bb.scale.set(4.4, 1.3, 0.3); bb.position.y = 2.15; g.add(bb);
    box(g, '#1f2937', 4.4, 4.2, 0.25, 0, 4.9, -0.05); const ad = new THREE.Mesh(PLANE, texMat(label('BIYAHE TA!', '#2563eb', '#ffd23f', 512, 128), { alphaTest: 0 })); ad.scale.set(4.1, 1.2, 1); ad.position.set(0, 5.0, 0.09); g.add(ad);
    for (let i = 0; i < 6; i++) box(g, i % 2 ? '#ffffff' : '#ff7b00', 0.7, 0.18, 0.32, -1.85 + i * 0.74, 1.45, 0);
    return g;
  }
  // the traffic enforcer on a motorbike, chasing the player
  let ENF = null;
  function enforcerMesh() {
    const g = new THREE.Group();
    box(g, '#1f2937', 0.35, 0.5, 1.8, 0, 0.6, 0); box(g, '#e5e7eb', 0.5, 0.3, 0.7, 0, 0.9, 0.55); cyl(g, '#1b1b1f', 0.35, 0.18, 0, 0.35, -0.75, 0, Math.PI / 2); cyl(g, '#1b1b1f', 0.35, 0.18, 0, 0.35, 0.75, 0, Math.PI / 2);
    box(g, '#c9ced3', 0.9, 0.05, 0.05, 0, 1.25, -0.7);
    if (typeof LM3D !== 'undefined' && LM3D && LM3D.ok()) LM3D.person(g, { y: 0.55, z: 0.1, h: 1.35, shirt: '#1e3a8a', pants: '#1f2937', skin: '#c68642', hair: '#f8fafc', pose: 'hand' }).rotation.x = 0.2;
    const lt = box(g, '#ef4444', 0.25, 0.18, 0.25, 0, 1.45, 0.75, { emissive: '#ef4444' }); g.userData.light = lt;
    return g;
  }
  function coneMesh(g, x, z) { const m = new THREE.Mesh(CONE, mat('#ff7b00')); m.scale.set(0.5, 0.8, 0.5); m.position.set(x, 0.4, z); g.add(m); box(g, '#fff', 0.36, 0.1, 0.36, x, 0.45, z); }

  /* ---------- people and pick-ups: flat cartoon cards ---------- */
  const PCARD = new WeakMap();
  function personTex(o, wave) {
    let rec = PCARD.get(o); if (rec && rec[wave ? 1 : 0]) return rec[wave ? 1 : 0];
    if (!rec) { rec = []; PCARD.set(o, rec); }
    const t = tex(64, 96, (c) => { c.translate(32, 92); c.scale(2.2, 2.2); drawPerson(c, 0, 0, o, 0.4, wave); });
    return (rec[wave ? 1 : 0] = t);
  }
  function personMesh(o, wave) {
    const g = new THREE.Group();
    if (typeof LM3D !== 'undefined' && LM3D && LM3D.ok()) {   // a real 3D person
      const p = LM3D.person(g, { h: 1.75, skin: o.skin, shirt: o.shirt, pants: o.pants, hair: o.hair, bag: o.bag, pose: wave ? 'wave' : 'stand' });
      g.userData.p3 = p; return g;
    }
    const m = new THREE.Mesh(PLANE, texMat(personTex(o, wave))); m.scale.set(1.15, 1.75, 1); m.position.y = 0.86; g.add(m); g.userData.card = m; return g;
  }
  let COIN = null;
  function coinMesh() {
    if (!COIN) {
      const face = new THREE.CanvasTexture(coinFace(256)); face.anisotropy = 4; face.encoding = THREE.sRGBEncoding;
      const edge = tex(64, 16, (c, w, h) => { c.fillStyle = '#c98f0a'; c.fillRect(0, 0, w, h); c.fillStyle = '#8f6000'; for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 2, h); });
      edge.wrapS = THREE.RepeatWrapping; edge.repeat.set(8, 1);
      const ph = o => new THREE.MeshPhongMaterial(Object.assign({ color: '#ffffff', specular: '#fff3b0', shininess: 90, emissive: '#3a2600' }, o));
      COIN = { geo: new THREE.CylinderGeometry(0.68, 0.68, 0.12, 40), mats: [ph({ map: edge }), ph({ map: face }), ph({ map: face })],
        glint: new THREE.SpriteMaterial({ map: texC('glint', 64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,246,190,0.7)'); g.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); c.fillStyle = '#fff'; c.fillRect(30, 2, 4, 60); c.fillRect(2, 30, 60, 4); }), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
        shadow: new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false }) };
    }
    const g = new THREE.Group(), pivot = new THREE.Group(); pivot.position.y = 1.25;
    const c = new THREE.Mesh(COIN.geo, COIN.mats); c.rotation.x = Math.PI / 2; pivot.add(c); g.add(pivot);
    const gl = new THREE.Sprite(COIN.glint); gl.scale.set(0.9, 0.9, 1); gl.position.set(0.28, 1.55, 0.15); g.add(gl);
    const sh = new THREE.Mesh(DISC, COIN.shadow); sh.rotation.x = -Math.PI / 2; sh.scale.set(1.0, 0.4, 1); sh.position.y = 0.04; g.add(sh);
    g.userData.spin = pivot; g.userData.glint = gl; return g;
  }
  function gasMesh() { const g = new THREE.Group(); box(g, '#e63946', 0.6, 0.8, 0.35, 0, 0.6, 0, { emissive: '#330000' }); box(g, '#1b1430', 0.3, 0.12, 0.12, 0, 1.08, 0); box(g, '#ffd23f', 0.1, 0.3, 0.1, 0.2, 1.1, 0); const s = new THREE.Mesh(PLANE, texMat(label('GAS', '#e63946', '#fff', 128, 64), { alphaTest: 0 })); s.scale.set(0.5, 0.25, 1); s.position.set(0, 0.62, -0.18); s.rotation.y = Math.PI; g.add(s); return g; }
  function pwMesh(o) {
    const g = new THREE.Group(), col = PW[o.kind].col, ic = PW_IC[o.kind];
    const b = box(g, col, 0.8, 0.8, 0.8, 0, 1.0, 0, { emissive: col, emissiveIntensity: 0.35 }); g.userData.spin = b;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texC('pw' + o.kind, 96, 96, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(48, 48, 44, 0, 7); c.fill(); c.fillStyle = col; c.font = '900 54px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ic, 48, 52); }) }));
    s.scale.set(0.9, 0.9, 1); s.position.y = 2.0; g.add(s); return g;
  }
  function potholeMesh(o) {
    const g = new THREE.Group(), sh = new THREE.Shape();
    o.rads.forEach((r, i) => { const a = i / 10 * Math.PI * 2, px = Math.cos(a) * r * 1.3 * K, pz = Math.sin(a) * r * 0.75 * K * 1.6; i ? sh.lineTo(px, pz) : sh.moveTo(px, pz); });
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat('#1f1f24')); m.rotation.x = Math.PI / 2; m.position.y = 0.04; g.add(m);
    const w = new THREE.Mesh(DISC, mat('#6f93b8', { transparent: true, opacity: 0.45 })); w.scale.set(0.9, 0.4, 1); w.rotation.x = -Math.PI / 2; w.position.set(-0.1, 0.05, 0); g.add(w);
    return g;
  }
  function stopMesh(o) {
    const g = new THREE.Group(), side = o.side || 0, lx = X(LANES[side ? 2 : 0]) - X(o.x);
    const bay = new THREE.Mesh(PLANE, texMat(texC('bay', 128, 256, (c, w, h) => { c.fillStyle = 'rgba(255,210,63,0.25)'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffd23f'; c.lineWidth = 8; c.setLineDash([22, 12]); c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#fff'; c.font = 'italic 900 34px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(w / 2, h / 2); c.fillText('LUGAR', 0, -22); c.fillText('LANG', 0, 22); c.restore(); }), { transparent: true, alphaTest: 0, depthWrite: false }));
    bay.scale.set(3.8, 5.2, 1); bay.rotation.x = -Math.PI / 2; bay.position.set(lx, 0.05, 0); g.add(bay);
    // waiting shed on the sidewalk
    const sx = side ? X(ROAD_R + 8) - X(o.x) : X(ROAD_L - 8) - X(o.x), out = side ? 1 : -1;
    box(g, '#2563eb', 0.12, 2.4, 0.12, sx, 1.2, -1.2); box(g, '#2563eb', 0.12, 2.4, 0.12, sx, 1.2, 1.2);
    box(g, '#ffd23f', 1.3, 0.12, 3.0, sx + out * 0.4, 2.45, 0);
    const sg = new THREE.Mesh(PLANE, texMat(label('LUGAR LANG', '#ffd23f', '#1b1430', 256, 64), { alphaTest: 0 })); sg.scale.set(2.2, 0.55, 1); sg.position.set(sx, 2.85, 0); sg.rotation.y = side ? -0.5 : 0.5; g.add(sg);
    g.userData.sign = sg; return g;
  }
  function checkpointMesh(o) {
    const g = new THREE.Group(); coneMesh(g, -0.9, 0.4); coneMesh(g, 0.9, 0.4);
    const p = personMesh({ skin: '#c68642', shirt: '#1e3a8a', pants: '#1f2937', hair: '#1a1a1a', bag: null }, true); p.position.z = -0.4; g.add(p);
    return g;
  }
  /* landmarks: the postcard art as a thick 3D flashcard standing beside the road */
  function landmarkMesh(o) {
    const g = new THREE.Group(), st = standee(o.c), sw = (STAND_W[o.c] || 100) * K * 2.6, sh = sw * st.h / st.w;
    let card;
    if (typeof LM3D !== 'undefined' && LM3D && LM3D.ok()) {   // the real 3D model of the landmark
      const mdl = LM3D.clone(o.c), bb = mdl.userData.bb, sz = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3());
      const big = { volcano: 1, hills2: 1, bridge: 1 }[mdl.userData.kind], k = (big ? 26 : 15) / Math.max(sz.x, sz.z * 0.8, sz.y * 1.1);
      card = new THREE.Group(); mdl.position.set(-ctr.x * k, -bb.min.y * k, -ctr.z * k); mdl.scale.setScalar(k); card.add(mdl);
      const half = Math.max(sz.x, sz.z) * k / 2; g.userData.ox = o.side ? X(ROAD_R + 16) + half * 0.8 : X(ROAD_L - 16) - half * 0.8;
      card.rotation.y = o.side ? -0.55 : 0.55; g.add(card);
    } else {
      const tImg = new THREE.CanvasTexture(st.img), tDark = new THREE.CanvasTexture(st.dark);
      card = new THREE.Group();
      for (let i = 6; i >= 1; i--) { const d = new THREE.Mesh(PLANE, new THREE.MeshLambertMaterial({ map: tDark, alphaTest: 0.5, side: THREE.DoubleSide })); d.scale.set(sw, sh, 1); d.position.set(0, sh / 2, -i * 0.07); card.add(d); }
      const f = new THREE.Mesh(PLANE, new THREE.MeshLambertMaterial({ map: tImg, alphaTest: 0.5 })); f.scale.set(sw, sh, 1); f.position.y = sh / 2; card.add(f);
      card.rotation.y = o.side ? -0.45 : 0.45; g.add(card);
    }
    const plaza = new THREE.Mesh(DISC, mat('#ddd3c0')); plaza.scale.set(sw * 1.1, sw * 0.7, 1); plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03; g.add(plaza);
    if (g.userData.ox === undefined) g.userData.ox = o.side ? X(ROAD_R + 16) + sw * 0.42 : X(ROAD_L - 16) - sw * 0.42;
    if (o.type === 'finish') {   // finish arch over the road
      const a = new THREE.Group(), span = (ROAD_R - ROAD_L) * K + 2;
      for (const x of [-span / 2, span / 2]) box(a, '#3d444e', 0.4, 5.4, 0.4, x, 2.7, 0);
      const bt = label(LD.arch && LD.arch[o.c] || 'FINISH', '#e63946', '#ffd23f', 512, 96);
      const ban = new THREE.Mesh(BOX, [mat('#9b1d27'), mat('#9b1d27'), mat('#9b1d27'), mat('#9b1d27'), texMat(bt, { alphaTest: 0 }), texMat(bt, { alphaTest: 0 })]); ban.scale.set(span, 1.1, 0.3); ban.position.y = 5.2; a.add(ban);
      const chk = new THREE.Mesh(PLANE, texMat(texC('chk', 256, 32, (c, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#1b1430'; c.fillRect(i * 16, j * 16, 16, 16); } }), { alphaTest: 0 }));
      chk.scale.set(span - 1, 1.2, 1); chk.rotation.x = -Math.PI / 2; chk.position.set(0, 0.05, 0.4); a.add(chk);
      g.userData.arch = a;
    }
    if ((o.type === 'lm' && o.c === 'fernan') || (o.type === 'finish' && o.c === 'cclex')) {   // bridge towers
      const p = new THREE.Group(), col = o.c === 'cclex' ? '#e5e7eb' : '#c7d2fe', span = (ROAD_R - ROAD_L) * K + 1.6;
      for (const x of [-span / 2, span / 2]) { box(p, col, 0.6, 12, 0.6, x, 6, 0); for (let i = 1; i <= 5; i++) { const c1 = box(p, '#e5e7eb', 0.05, 0.05, 1, x, 0, 0); const L = Math.hypot(10, i * 3.2); c1.scale.z = L; c1.position.set(x, 6.5, -i * 1.6); c1.rotation.x = Math.atan2(10, i * 3.2) * -1 + Math.PI / 2 - Math.PI / 2; c1.lookAt(x, 12, 0); const c2 = c1.clone(); c2.position.z = i * 1.6; p.add(c2); c2.lookAt(x, 12, 0); } }
      g.userData.pyl = p;
    }
    return g;
  }

  /* ---------- scenery ---------- */
  const WALLC = ['#efe6d2', '#dfe7ee', '#f3d9c6', '#e2ecd8', '#f6efb8', '#d9e4f5'];
  function winTex(kind) {
    return texC('win' + kind, 64, 128, (c, w, h) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
      if (kind === 'modern') { c.fillStyle = '#8fb6cf'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(220,245,255,0.8)'; for (let y = 6; y < h; y += 14) for (let x = 4; x < w; x += 15) c.fillRect(x, y, 11, 9); }
      else { c.fillStyle = kind === 'old' ? 'rgba(90,50,25,0.85)' : 'rgba(60,90,120,0.8)'; for (let y = 18; y < h - 20; y += 44) for (let x = 10; x < w - 10; x += 26) c.fillRect(x, y, 16, 22); c.fillStyle = '#5b3a1e'; c.fillRect(w / 2 - 8, h - 34, 16, 34); }
    });
  }
  function buildingMesh(s) {
    const g = new THREE.Group(), tp = s.type, depth = Math.max(2.5, s.h * K * 0.95), out = s.side ? 1 : -1;
    const H = { house: 4.6, store: 4.0, oldhouse: 6.2, modern: 11 + s.seed * 10, nipa: 3.4 }[tp] || 4, w = tp === 'nipa' ? 3 : 4.2;
    const wall = tp === 'modern' ? '#ffffff' : tp === 'nipa' ? '#b88a4a' : tp === 'oldhouse' ? '#f2e6cc' : WALLC[Math.floor(s.seed * WALLC.length)];
    const t = winTex(tp === 'modern' ? 'modern' : tp === 'oldhouse' ? 'old' : 'house'); const tt = t.clone(); tt.needsUpdate = true;
    tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(Math.max(1, Math.round(depth / 2.2)), tp === 'modern' ? Math.round(H / 3) : 1);
    const wm = new THREE.MeshLambertMaterial({ color: LIN(wall), map: tp === 'nipa' ? null : tt });
    if (tp === 'oldhouse') { box(g, '#8b4a2b', w, H * 0.45, depth, 0, H * 0.225, 0); box(g, wm, w + 0.3, H * 0.55, depth, out * -0.15, H * 0.725, 0); }
    else box(g, wm, w, H, depth, 0, H / 2, 0);
    if (tp === 'modern') box(g, '#d7dde2', w + 0.2, 0.3, depth + 0.2, 0, H + 0.15, 0);
    else { // pitched roof
      const rf = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.5, 1, 4, 1), mat(tp === 'nipa' ? '#c8a25e' : s.roof)); rf.rotation.y = Math.PI / 4; rf.scale.set((w + 0.6) * 1.42, tp === 'nipa' ? 2.2 : 1.6, (depth + 0.6) * 1.42); rf.position.y = H + (tp === 'nipa' ? 1.1 : 0.8); g.add(rf);
    }
    if (tp === 'store') { box(g, s.awn[0], 1.0, 0.1, depth * 0.9, -out * (w / 2 + 0.5), 2.6, 0).rotation.z = out * 0.3; const sg = new THREE.Mesh(PLANE, texMat(label('SARI-SARI', '#2563eb', '#fff', 256, 64), { alphaTest: 0 })); sg.scale.set(depth * 0.7, 0.5, 1); sg.position.set(-out * (w / 2 + 0.02), 3.3, 0); sg.rotation.y = -out * Math.PI / 2; g.add(sg); }
    if (tp === 'nipa') for (const z of [-depth / 2 + 0.2, depth / 2 - 0.2]) for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) box(g, '#6b4a22', 0.15, 0.9, 0.15, x, 0.45, z);
    g.userData.x = s.side ? X(ROAD_R + 14) + w / 2 + 0.6 : X(ROAD_L - 14) - w / 2 - 0.6;
    return g;
  }
  function treeMesh(s) {
    const g = new THREE.Group(), tp = s.type, r = s.seed;
    if (tp === 'palm') {
      const tr = cyl(g, '#8b6b3e', 0.16, 6.5, 0, 3.25, 0); tr.rotation.z = (r - 0.5) * 0.25;
      const top = new THREE.Group(); top.position.set(-Math.sin(tr.rotation.z) * 6.5, 6.5, 0);
      for (let i = 0; i < 7; i++) { const l = box(top, i % 2 ? '#3f9a3c' : '#2f7d32', 0.5, 0.06, 2.6, 0, 0, 1.2); const p = new THREE.Group(); p.add(l); p.rotation.y = i / 7 * Math.PI * 2 + r; p.rotation.x = 0.35; top.add(p); }
      for (let i = 0; i < 3; i++) { const cn = new THREE.Mesh(SPH, mat('#7a5a2e')); cn.scale.setScalar(0.3); cn.position.set(Math.cos(i * 2) * 0.25, -0.2, Math.sin(i * 2) * 0.25); top.add(cn); }
      g.add(top);
    } else if (tp === 'mango' || tp === 'bush') {
      const sc = tp === 'bush' ? 0.5 : 1; if (tp === 'mango') cyl(g, '#6b4a2a', 0.22, 2.4, 0, 1.2, 0);
      for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(SPH, mat(i % 2 ? '#3f9a3c' : '#4caa45')); m.scale.setScalar((2.2 + r) * sc); m.position.set(Math.cos(i * 1.7) * 0.7 * sc, (tp === 'bush' ? 0.5 : 3.2) + (i % 2) * 0.5 * sc, Math.sin(i * 1.7) * 0.7 * sc); g.add(m); }
      if (tp === 'mango') for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(SPH, mat('#f2b632')); f.scale.setScalar(0.25); f.position.set(Math.cos(i * 1.3) * 1.2, 2.8 + (i % 3) * 0.4, Math.sin(i * 1.3) * 1.2); g.add(f); }
    } else if (tp === 'pine') {
      cyl(g, '#6b4a2a', 0.18, 1.6, 0, 0.8, 0);
      for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(CONE, mat(i % 2 ? '#2f6b3a' : '#357a40')); m.scale.set(2.6 - i * 0.6, 2.2, 2.6 - i * 0.6); m.position.y = 2.2 + i * 1.3; g.add(m); }
    }
    g.userData.x = X(s.x) + (s.side ? 1.2 : -1.2);
    return g;
  }
  function flatScenMesh(s) {
    const g = new THREE.Group(), tp = s.type, len = s.h * K;
    if (tp === 'rice') { const m = new THREE.Mesh(PLANE, texMat(texC('rice', 64, 128, (c, w, h) => { c.fillStyle = '#7dbb4a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(120,180,220,0.55)'; for (let r2 = 0; r2 < 3; r2++) c.fillRect(3, 6 + r2 * 40, w - 6, 30); c.strokeStyle = '#4d7c2f'; c.lineWidth = 2; for (let r2 = 0; r2 < 3; r2++) for (let k = 5; k < w - 4; k += 6) { c.beginPath(); c.moveTo(k, 10 + r2 * 40); c.lineTo(k, 30 + r2 * 40); c.stroke(); } }), { alphaTest: 0 })); m.scale.set(6, len, 1); m.rotation.x = -Math.PI / 2; m.position.y = 0.04; g.add(m); g.userData.x = s.side ? X(ROAD_R + 14) + 3.4 : X(ROAD_L - 14) - 3.4; return g; }
    if (tp === 'mound') { const m = new THREE.Mesh(SPH, mat(s.seed < 0.6 ? '#a0703e' : '#6fa344')); m.scale.set(3.2, 2.6, 3.2); m.position.y = 0.6; g.add(m); g.userData.x = X(s.x) + (s.side ? 2 : -2); return g; }
    if (tp === 'flowers') { const cols = ['#e11d48', '#f59e0b', '#facc15', '#db2777', '#f97316']; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(SPH, mat(cols[i % 5])); m.scale.setScalar(0.5); m.position.set((i % 3) * 0.9 - 0.9, 0.3, (Math.floor(i / 3) - 2.5) * len / 6.5); g.add(m); } g.userData.x = X(s.x) + (s.side ? 1.5 : -1.5); return g; }
    if (tp === 'dancers') { for (let i = 0; i < 3; i++) { const p = personMesh({ skin: pick(SKIN), shirt: ['#e63946', '#ffd23f', '#ff8fd8'][i], pants: '#2563eb', hair: '#1a1a1a', bag: null }, true); p.position.set((i - 1) * 0.6, 0, (i - 1) * 1.2); g.add(p); } g.userData.x = X(s.x) + (s.side ? 0.6 : -0.6); g.userData.dance = 1; return g; }
    if (tp === 'boat') { box(g, '#ffffff', 1.0, 0.5, 3.2, 0, 0.1, 0); box(g, '#2563eb', 1.02, 0.12, 3.22, 0, 0.3, 0); for (const sx of [-1.5, 1.5]) box(g, '#5b3a1e', 0.1, 0.1, 3.4, sx, 0.15, 0); box(g, '#5b3a1e', 3.2, 0.08, 0.08, 0, 0.2, -0.8); box(g, '#5b3a1e', 3.2, 0.08, 0.08, 0, 0.2, 0.8); g.userData.x = X(s.x) + (s.side ? 1.5 : -1.5); g.userData.boat = 1; return g; }
    return null;
  }
  function scenMesh(s) {
    if (s.type === 'none') return null;
    if (['house', 'store', 'oldhouse', 'modern', 'nipa'].includes(s.type)) return buildingMesh(s);
    if (['palm', 'mango', 'pine', 'bush'].includes(s.type)) return treeMesh(s);
    return flatScenMesh(s);
  }
  function bannerMesh(b) {
    const g = new THREE.Group(), cols = ['#e63946', '#ffd23f', '#2563eb', '#2b9348', '#ff7b00', '#ff8fd8'], span = (ROAD_R - ROAD_L) * K + 1;
    box(g, '#333', span, 0.03, 0.03, 0, 4.6, 0);
    for (let i = 0; i < 20; i++) { const x = -span / 2 + 0.3 + i * (span - 0.6) / 19, sag = Math.sin((i / 19) * Math.PI) * 0.5;
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 3), mat(cols[(i + Math.floor(b.seed * 6)) % 6], { side: THREE.DoubleSide })); m.rotation.x = Math.PI; m.scale.z = 0.15; m.position.set(x, 4.35 - sag, 0); g.add(m); }
    return g;
  }

  /* ---------- static world: road, sidewalks, ground tiles, lamps ---------- */
  let PSH = null, WATER, puddles = [], road, roadTex3, tiles = [], rails = [], lamps = [], player, playerPaint = '', headLight, glow, skyCol = new THREE.Color(), ground;
  const TILE = 2, NT = 64, Z0 = 12;
  function buildStatic() {
    roadTex3 = tex(256, 256, (c, w, h) => {
      c.drawImage(roadTex, 0, 0, 480, 512, 0, 0, w, h);
      const px = v => (v - ROAD_L) / (ROAD_R - ROAD_L) * w;
      c.fillStyle = '#f2c230'; c.fillRect(px(ROAD_L + 4), 0, 3, h); c.fillRect(px(ROAD_R - 7), 0, 3, h);
      c.fillStyle = 'rgba(255,255,255,0.9)'; for (const lx of [140, 220]) { c.fillRect(px(lx) - 1.5, 0, 3, h * 0.5); }
    });
    roadTex3.wrapS = roadTex3.wrapT = THREE.RepeatWrapping; const roadLen = 130;
    roadTex3.repeat.set(1, roadLen / 2.6 / 2);
    road = new THREE.Mesh(PLANE, new THREE.MeshLambertMaterial({ map: roadTex3 })); road.scale.set((ROAD_R - ROAD_L) * K, roadLen, 1); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, Z0 - roadLen / 2); scene.add(road);
    ground = new THREE.Mesh(PLANE, mat('#5f9e3f')); ground.scale.set(400, 400, 1); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.02, -100); scene.add(ground);
    for (const side of [0, 1]) for (let i = 0; i < NT; i++) {
      const z = Z0 - i * TILE - TILE / 2;
      const walk = box(scene, '#cfc6b2', 14 * K, 0.18, TILE + 0.01, side ? X(ROAD_R + 7) : X(ROAD_L - 7), 0.09, z);
      const t = new THREE.Mesh(PLANE, mat('#5f9e3f')); t.scale.set(60, TILE + 0.02, 1); t.rotation.x = -Math.PI / 2; t.position.set(side ? X(ROAD_R + 14) + 30 : X(ROAD_L - 14) - 30, 0, z); scene.add(t);
      const r = box(scene, '#e5e7eb', 0.12, 1.0, TILE + 0.02, side ? X(ROAD_R) + 0.1 : X(ROAD_L) - 0.1, 0.5, z); r.visible = false;
      tiles.push({ side, z, t, walk, r });
    }
    for (let i = 0; i < 8; i++) for (const side of [0, 1]) {
      const g = new THREE.Group(), out = side ? 1 : -1;
      box(g, '#5b6470', 0.14, 5.2, 0.14, 0, 2.6, 0); box(g, '#5b6470', 1.8, 0.1, 0.1, -out * 0.9, 5.2, 0);
      const bulb = box(g, '#fff3b0', 0.5, 0.18, 0.3, -out * 1.7, 5.1, 0, { emissive: '#000000' }); g.userData.bulb = bulb;
      g.position.x = side ? X(ROAD_R + 8) : X(ROAD_L - 8); scene.add(g); lamps.push({ g, side, i });
    }
    headLight = new THREE.PointLight('#fff2c0', 0, 26, 1.6); scene.add(headLight);
    sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: texC('sun', 128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.25, 'rgba(255,214,140,0.95)'); g.addColorStop(0.6, 'rgba(255,150,80,0.25)'); g.addColorStop(1, 'rgba(255,120,60,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }), transparent: true, fog: false, depthWrite: false }));
    sunSpr.scale.set(60, 60, 1); scene.add(sunSpr);
    // sea: shiny moving water
    WATER = new THREE.MeshPhongMaterial({ map: tex(128, 128, (c, w, h) => { c.fillStyle = '#2a8fc4'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; for (let i = 0; i < 30; i++) { const x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 6, y - 3, x + 12, y); c.stroke(); } }), color: '#ffffff', specular: '#bfe6ff', shininess: 70 });
    WATER.map.wrapS = WATER.map.wrapT = THREE.RepeatWrapping; WATER.map.repeat.set(12, 1);
    // rain puddles on the road
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(DISC, new THREE.MeshPhongMaterial({ color: LIN('#8fb4cf'), specular: '#ffffff', shininess: 120, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set(1.6 + Math.random() * 1.8, 0.9 + Math.random() * 1.2, 1); m.position.set(X(pick(LANES)) + (Math.random() - 0.5) * 2, 0.025, 0); m.userData.off = Math.random() * 120; scene.add(m); puddles.push(m); }
    glow = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: texC('glow', 64, 128, (c, w, h) => { const gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,240,180,0.6)'); gr.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(w * 0.35, h); c.lineTo(w * 0.65, h); c.lineTo(w, 0); c.lineTo(0, 0); c.fill(); }), transparent: true, depthWrite: false, opacity: 0 }));
    glow.scale.set(5, 12, 1); glow.rotation.x = -Math.PI / 2; scene.add(glow);
  }

  /* ---------- sky gradient with a glowing horizon ---------- */
  const SKY = { key: '', tex: null, hz: new THREE.Color() };
  let sunSpr;
  function skyTexUpdate(top, glow, night) {
    const hz = new THREE.Color(top).lerp(new THREE.Color('#ffd7a0'), Math.min(1, glow) * 0.8).lerp(new THREE.Color('#e6f4ff'), (1 - Math.min(1, glow)) * (1 - night) * 0.6);
    const key = top.getHexString() + hz.getHexString(); if (key === SKY.key) return; SKY.key = key; SKY.hz.copy(hz);
    const c = SKY.cv || (SKY.cv = document.createElement('canvas')); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#' + new THREE.Color(top).multiplyScalar(0.72).getHexString()); gr.addColorStop(0.55, '#' + top.getHexString()); gr.addColorStop(0.8, '#' + hz.getHexString()); gr.addColorStop(1, '#' + hz.getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256); if (!SKY.tex) { SKY.tex = new THREE.CanvasTexture(c); SKY.tex.encoding = THREE.sRGBEncoding; } SKY.tex.needsUpdate = true;
  }
  /* ---------- per-frame sync ---------- */
  const live = new Map();
  function sync(key, obj, make) {
    let e = live.get(key);
    if (!e) { const m = make(obj); if (!m) { live.set(key, { m: null, f: frameN }); return null; } scene.add(m); e = { m, f: frameN }; live.set(key, e); if (m.userData.arch) scene.add(m.userData.arch); if (m.userData.pyl) scene.add(m.userData.pyl); }
    e.f = frameN; return e.m;
  }
  let frameN = 0;
  function sweep() { for (const [k, e] of live) if (e.f !== frameN) { if (e.m) { scene.remove(e.m); if (e.m.userData.arch) scene.remove(e.m.userData.arch); if (e.m.userData.pyl) scene.remove(e.m.userData.pyl); } live.delete(k); } }

  function init() {
    if (built) return ok;
    built = true;
    try {
      if (typeof THREE === 'undefined') return (ok = false);
      canvas = document.createElement('canvas'); canvas.id = 'c3d';
      canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:0;display:none';
      document.body.prepend(canvas);
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOWGFX, powerPreference: 'high-performance' }); renderer.outputEncoding = THREE.sRGBEncoding;
      scene = new THREE.Scene(); scene.fog = new THREE.Fog('#9fd8ff', 45, 95);
      cam = new THREE.PerspectiveCamera(62, 1, 0.3, 160);
      hemi = new THREE.HemisphereLight('#dff3ff', '#5a7a3a', 0.85); scene.add(hemi);
      sun = new THREE.DirectionalLight('#fff4d6', 0.75); sun.position.set(-8, 14, 6); scene.add(sun);
      amb = new THREE.AmbientLight('#ffffff', 0.15); scene.add(amb);
      buildStatic(); resize(); ok = true;
    } catch (e) { console.error(e); ok = false; }
    return ok;
  }
  function resize() {
    if (!renderer) return;
    renderer.setPixelRatio(LOWGFX ? 1 : Math.min(1.75, window.devicePixelRatio || 1));
    renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  }
  function setOn(v) { on = !!v && init(); if (canvas) canvas.style.display = on ? 'block' : 'none'; document.body.classList.toggle('v3d', on); return on; }

  // a 2D game point (x, y on the road, h metres up) to 2D game screen units, for the overlay canvas
  const _v = new THREE.Vector3();
  function proj(x, y, h) { _v.set(X(x), h || 0, Zof(y)); _v.project(cam); const px = (_v.x + 1) / 2 * innerWidth, py = (1 - _v.y) / 2 * innerHeight; return [(px - OX) / SC, py / SC, _v.z < 1]; }

  function render(inGame, tod, night, sunset, dawn) {
    frameN++;
    // sky, fog and light by time of day
    const day = new THREE.Color('#8fd3ff'), dusk = new THREE.Color('#ffb27a'), nightC = new THREE.Color('#0b1236');
    skyCol.copy(day).lerp(dusk, Math.min(1, sunset + dawn * 0.7)).lerp(nightC, night);
    if (world.lv && world.lv.theme === 'hills') skyCol.lerp(new THREE.Color('#dfe7ee'), 0.45 * (1 - night));
    skyTexUpdate(skyCol, sunset + dawn, night); scene.background = SKY.tex; scene.fog.color.copy(skyCol).lerp(SKY.hz, 0.5).convertSRGBToLinear();
    sunSpr.material.opacity = Math.min(1, (sunset + dawn) * 1.5) * (1 - night); sunSpr.visible = sunSpr.material.opacity > 0.02; sunSpr.position.set(-18, 9 - (sunset + dawn) * 3, -150);
    hemi.intensity = 0.85 - 0.6 * night; sun.intensity = 0.75 * (1 - night) + 0.05; sun.color.set(sunset > 0.3 ? '#ffc48a' : '#fff4d6'); amb.intensity = 0.15 + 0.1 * night;
    for (const l of lamps) l.g.userData.bulb.material.emissive.setRGB(night, night * 0.9, night * 0.5);
    // road scroll, wet road and puddles in the rain, moving sea
    const rain = inGame ? G.rain : 0; road.material.color.setScalar(1 - rain * 0.35);
    for (const pd of puddles) { pd.position.z = Z0 - 120 + ((pd.userData.off + world.scroll * K) % 120); pd.material.opacity = rain * 0.75; pd.visible = rain > 0.05; }
    if (WATER) { WATER.map.offset.x = (performance.now() / 9000) % 1; WATER.map.offset.y = (performance.now() / 14000 + world.scroll * K / 40) % 1; }
    roadTex3.offset.y = (world.scroll * K / 5.2) % 1;
    // ground tiles: sea, bridge railings
    for (const tl of tiles) {
      const y = tl.z / K + PY, sea = world.lv ? seaAt(tl.side, y) : false, br = world.lv ? bridgeAt(y) : false;
      tl.t.material = sea ? WATER : mat(tl.side ? '#5f9e3f' : '#5a983b'); tl.t.position.y = sea ? -0.15 + Math.sin(performance.now() / 500 + tl.z) * 0.04 : 0;
      tl.walk.visible = !br; tl.r.visible = br;
    }
    // lamps: every 260 px of road on each side
    const gap = 260 * K;
    for (const l of lamps) { l.g.position.z = Z0 - (l.i + 1) * gap + ((world.scroll * K + (l.side ? gap / 2 : 0)) % gap); l.g.visible = !(world.lv && (seaAt(l.side, l.g.position.z / K + PY) || bridgeAt(l.g.position.z / K + PY))); }
    // scenery and banners
    for (const s of world.scen) { const m = sync(s, s, scenMesh); if (m) { m.position.set(m.userData.x, m.userData.boat ? -0.05 + Math.sin(performance.now() / 600 + s.seed * 6) * 0.06 : 0, Zof(s.y)); if (m.userData.dance) m.children.forEach((p, i) => { p.position.y = Math.abs(Math.sin(performance.now() / 220 + i)) * 0.3; }); } }
    for (const b of world.banners) { const m = sync(b, b, bannerMesh); m.position.set(0, 0, Zof(b.y)); }
    // game objects
    const t = performance.now() / 1000;
    if (inGame) for (const o of G.objs) {
      if (o.gone) continue;
      const m = sync(o, o, makeObj); if (!m) continue;
      let x = X(o.x), z = Zof(o.y); if (o.ph === undefined) o.ph = Math.random() * 6.283;   // fixed animation phase (o.y changes every frame)
      if (o.type === 'lm' || o.type === 'finish') { x = m.userData.ox; if (m.userData.arch) { m.userData.arch.position.set(0, 0, z); m.userData.arch.visible = z < 2.5; } if (m.userData.pyl) m.userData.pyl.position.set(0, 0, z); }
      if (o.type === 'stop') x = X(o.x);
      m.position.set(x, 0, z);
      if (o.type === 'stop' || o.type === 'lm' || o.type === 'finish') m.visible = z < 4;   // nothing big right beside the lens
      if (o.type === 'pax' || o.type === 'deco') { const c = m.userData.card; if (c) { c.material = texMat(personTex(o.o, o.type === 'pax' && !o.full && Math.sin(t * 9 + o.ph) > 0)); } const p3 = m.userData.p3; if (p3) { p3.rotation.y = Math.atan2(-x * 0.6, 10) + 0.0; if (o.type === 'pax' && !o.full && p3.userData.arms[1]) p3.userData.arms[1].rotation.z = 2.5 + Math.sin(t * 9 + o.ph) * 0.45; p3.position.y = o.type === 'pax' && !o.full ? Math.abs(Math.sin(t * 4 + o.ph)) * 0.06 : 0; } m.visible = !o.done; }
      if (m.userData.spin) m.userData.spin.rotation.y = t * 3 + o.ph;
      if (m.userData.glint) { const f = Math.cos(t * 3 + o.ph); m.userData.glint.material.opacity = 1; m.userData.glint.visible = f > 0.93; m.userData.glint.scale.setScalar(0.3 + (f - 0.93) * 12); }
      if (o.type === 'pw' || o.type === 'coin') m.position.y = Math.sin(t * 4 + o.ph) * 0.12 + (o.z || 0) * JZK;
      if (o.type === 'bus') { m.position.z = z; }
      if (o.hit) { m.rotation.z = (o.rot || 0); m.rotation.y = (o.rot || 0) * 0.6; m.position.y = 0.3; }
      else if (o.type === 'carabao') m.rotation.y = (o.dir || 1) > 0 ? -Math.PI / 2 : Math.PI / 2;
      else if (o.scared && (o.type === 'trike' || o.type === 'tartanilla')) m.rotation.y = -Math.sign(o.vx || 0) * 0.35;
      if (o.type === 'barrier') m.children.forEach(ch => { if (ch.userData.blink) ch.visible = Math.sin(t * 8) > 0; });
      if (o.type === 'coin' || o.type === 'gas' || o.type === 'pw') m.visible = !o.done;
    }
    // player jeepney
    const pp = Object.assign({}, paintById(save.paint), { acc: save.accOn }), pk = JSON.stringify([pp.id, pp.acc]);
    if (pk !== playerPaint) { if (player) scene.remove(player); player = jeepMesh(pp, true); scene.add(player); playerPaint = pk; }
    let jx, jz = 0, jt = 0;
    if (inGame) { jx = X(G.px); jt = G.tilt; player.visible = !(G.inv > 0 && Math.floor(G.inv * 12) % 2 === 0); (player.userData.heads || []).forEach((h, i) => h.visible = i < G.seats); }
    else { jx = Math.sin(t * 0.9) * 1.6; jt = Math.cos(t * 0.9) * 0.08; player.visible = true; (player.userData.heads || []).forEach((h, i) => h.visible = i < 3); }
    const hj = inGame ? G.jz * JZK : 0, squash = inGame && G.duckT > 0 ? 0.62 : 1;
    player.position.set(jx, Math.sin(t * 13) * 0.02 + hj, jz); player.rotation.y = -jt * 0.9; player.rotation.z = jt * 0.15;
    player.scale.y += (squash - player.scale.y) * 0.35; player.scale.x = 1 + (1 - player.scale.y) * 0.3; player.rotation.x = inGame && G.jv ? Math.max(-0.25, Math.min(0.25, -G.jv / 2400)) : 0;
    if (!PSH) { PSH = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false })); PSH.rotation.x = -Math.PI / 2; scene.add(PSH); }
    const groundY = inGame && G.onBus ? ROOF_H * JZK + 0.03 : 0.03; PSH.position.set(jx, groundY, 0.3); PSH.scale.set(2.6, 5, 1); PSH.visible = inGame && hj > 0.15; PSH.material.opacity = Math.max(0.08, 0.3 - (hj - groundY) * 0.04);
    if (inGame && G.chaseT > 0) { if (!ENF) { ENF = enforcerMesh(); scene.add(ENF); } ENF.visible = true; ENF.position.set(jx + (jx > 0.5 ? -2.6 : 2.6) + Math.sin(t * 2.5) * 0.5, 0, 2.4 + Math.max(0, 2 - G.chaseT) * 4); ENF.userData.light.material.emissive.set(Math.sin(t * 16) > 0 ? '#ef4444' : '#3b82f6'); }
    else if (ENF) ENF.visible = false;
    headLight.intensity = night * 1.6; headLight.position.set(jx, 1.6, -5);
    glow.material.opacity = night * 0.9; glow.position.set(jx, 0.06, -8.3);
    // chase camera
    let sx = 0, sy = 0; if (inGame && G.shake > 0 && state === 'play') { sx = (Math.random() - 0.5) * G.shake * 0.8; sy = (Math.random() - 0.5) * G.shake * 0.6; }
    const turbo = inGame && G.pw.turbo > 0 ? 1 : 0;
    cam.fov = 64 + turbo * 6; cam.updateProjectionMatrix();
    if (inGame) { const cy = G.jz * JZK * 0.55; cam.position.set(jx * 0.6 + sx, 10.5 + sy + cy, 12.5 + turbo * 1.2); cam.lookAt(jx * 0.4, cy * 0.6, -17); }
    else { cam.position.set(Math.sin(t * 0.15) * 3, 9, 12.5); cam.lookAt(0, 0.5, -10); }
    sweep();
    renderer.render(scene, cam);
  }
  function makeObj(o) {
    switch (o.type) {
      case 'jeep': return jeepMesh(o.p);
      case 'rival': return jeepMesh(Object.assign({}, o.p, { route: 'MANDAUE' }));
      case 'trike': return trikeMesh(o);
      case 'tartanilla': return kalesaMesh(o);
      case 'carabao': return carabaoMesh(o);
      case 'barrier': return barrierMesh(o);
      case 'pothole': return potholeMesh(o);
      case 'coin': return coinMesh(o);
      case 'gas': return gasMesh(o);
      case 'pw': return pwMesh(o);
      case 'pax': return personMesh(o.o, true);
      case 'deco': return personMesh(o.o, false);
      case 'stop': return stopMesh(o);
      case 'checkpoint': return checkpointMesh(o);
      case 'bus': return busMesh(o);
      case 'beam': return beamMesh(o);
      case 'lm': case 'finish': return landmarkMesh(o);
    }
    return null;
  }
  /* ---------- garage showroom: the player's jeepney on a turntable ---------- */
  let SR = null;
  function showroom(cv, p) {
    if (!SR || SR.cv !== cv) {
      const r2 = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r2.outputEncoding = THREE.sRGBEncoding;
      const sc = new THREE.Scene(), cm = new THREE.PerspectiveCamera(32, 2, 0.5, 100);
      sc.add(new THREE.HemisphereLight('#e6f4ff', '#7a6a50', 0.9)); const dl = new THREE.DirectionalLight('#fff4d6', 0.9); dl.position.set(-6, 10, 8); sc.add(dl);
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.3, 48), mat('#3a2f5c')); plat.position.y = -0.15; sc.add(plat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.06, 6, 60), mat('#ffd23f', { emissive: '#7a5a00' })); ring.rotation.x = Math.PI / 2; sc.add(ring);
      SR = { cv, r: r2, sc, cm, a: -0.7, drag: null, jeep: null, key: '' };
      cv.addEventListener('pointerdown', e => { SR.drag = { x: e.clientX, a: SR.a }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { if (SR.drag) SR.a = SR.drag.a + (e.clientX - SR.drag.x) * 0.012; });
      const up = () => { SR.drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    }
    const key = JSON.stringify([p.id, p.acc]);
    if (key !== SR.key) { if (SR.jeep) SR.sc.remove(SR.jeep); SR.jeep = jeepMesh(p, true); (SR.jeep.userData.heads || []).forEach((h, i) => h.visible = i < 4); SR.sc.add(SR.jeep); SR.key = key; }
    cancelAnimationFrame(SR.raf); let last = performance.now();
    const loop = tt => {
      if (!cv.isConnected || cv.offsetParent === null) return;
      const w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * Math.min(2, devicePixelRatio || 1))) { SR.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); SR.r.setSize(w, h, false); SR.cm.aspect = w / h; SR.cm.updateProjectionMatrix(); }
      const dt = Math.min(0.05, (tt - last) / 1000); last = tt; if (!SR.drag) SR.a += dt * 0.5;
      SR.jeep.rotation.y = SR.a; SR.jeep.position.y = Math.sin(tt / 300) * 0.02;
      SR.cm.position.set(0, 3.6, 9.4); SR.cm.lookAt(0, 0.95, 0); SR.r.render(SR.sc, SR.cm); SR.raf = requestAnimationFrame(loop);
    };
    SR.raf = requestAnimationFrame(loop);
  }
  function reset() { if (!scene) return; for (const [, e] of live) if (e.m) { scene.remove(e.m); if (e.m.userData.arch) scene.remove(e.m.userData.arch); if (e.m.userData.pyl) scene.remove(e.m.userData.pyl); } live.clear(); }
  return { init, setOn, on: () => on, render, proj, resize, reset, showroom, get ok() { return ok; }, _live: () => live };
})();
