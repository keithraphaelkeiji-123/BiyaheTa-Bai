/* Biyahe' ta Bai: 3D models of every landmark, used for the postcards (lit like a photo, turning, drag to spin),
   the album, the quiz, the level cards and the landmarks standing beside the road in the 3D view.
   Units are roughly metres. Every model sits on y = 0 and faces +z. */
var LM3D = typeof THREE === 'undefined' ? null : (() => {
  const T = THREE;
  /* ---------- procedural textures ---------- */
  const TX = {};
  function ctex(key, w, h, draw, rep) {
    if (TX[key]) return TX[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4; if (rep) t.repeat.set(rep[0], rep[1]);
    return (TX[key] = t);
  }
  const noise = (c, w, h, n, a) => { for (let i = 0; i < n; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')'; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; r = Math.max(0, Math.min(255, r * k)); g = Math.max(0, Math.min(255, g * k)); b = Math.max(0, Math.min(255, b * k)); return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; };
  function stoneTex(col) { return ctex('stone' + col, 256, 256, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) { c.fillStyle = shade(col, 0.88 + Math.random() * 0.22); c.fillRect(x + 2, y + 2, 60, 28); } noise(c, w, h, 3000, 0.07); c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 2; for (let y = 0; y <= h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }); }
  function plasterTex(col) { return ctex('pl' + col, 128, 128, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); noise(c, w, h, 1800, 0.05); for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(80,70,50,0.05)'; c.fillRect(Math.random() * w, Math.random() * h, 30, 60); } }); }
  function tileTex(col) { return ctex('tile' + col, 128, 128, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 12) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, y, w, 3); for (let x = (y / 12) % 2 ? 8 : 0; x < w; x += 16) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x, y, 2, 12); } } noise(c, w, h, 800, 0.06); }); }
  const grassTex = () => ctex('grass', 256, 256, (c, w, h) => { c.fillStyle = '#4a7f2c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { c.fillStyle = ['#568f36', '#3f7425', '#5f9a3e', '#466f2a'][i % 4]; c.fillRect(Math.random() * w, Math.random() * h, 2, 3); } }, [10, 10]);
  const waterTex = () => ctex('water', 256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2e8bc0'); g.addColorStop(1, '#1f6f9e'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,0.25)'; for (let i = 0; i < 70; i++) { const x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8, y - 3, x + 16, y); c.stroke(); } }, [8, 8]);
  const cobbleTex = () => ctex('cobble', 256, 256, (c, w, h) => { c.fillStyle = '#7a6f62'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 18) { c.fillStyle = shade('#a39584', 0.8 + Math.random() * 0.35); c.beginPath(); c.ellipse(x + 8, y + 8, 8, 6.5, 0, 0, 7); c.fill(); } }, [4, 4]);
  const skyTex = () => ctex('sky', 16, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3f8fd6'); g.addColorStop(0.55, '#9fd0f5'); g.addColorStop(1, '#e8f4ff'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  /* ---------- materials and primitives ---------- */
  const MC = {};
  const LIN = c => new T.Color(c).convertSRGBToLinear();
  const M = (col, o) => { const k = col + JSON.stringify(o || {}); if (MC[k]) return MC[k]; const oo = Object.assign({ roughness: 0.85, metalness: 0 }, o || {}); if (oo.emissive) oo.emissive = LIN(oo.emissive); return (MC[k] = new T.MeshStandardMaterial(Object.assign(oo, { color: LIN(col) }))); };
  const MT = (map, col, o) => new T.MeshStandardMaterial(Object.assign({ map, color: LIN(col || '#ffffff'), roughness: 0.9 }, o || {}));
  const STONE = c => { const k = 'S' + c; return MC[k] || (MC[k] = MT(stoneTex(c))); };
  const PLAS = c => { const k = 'P' + c; return MC[k] || (MC[k] = MT(plasterTex(c))); };
  const TILE = c => { const k = 'T' + c; return MC[k] || (MC[k] = MT(tileTex(c))); };
  const BRONZE = () => MC.br || (MC.br = new T.MeshStandardMaterial({ color: LIN('#7b5730'), roughness: 0.38, metalness: 0.75 }));
  const DARK = () => M('#1c1712');
  const GEO = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 20), sph: new T.SphereGeometry(0.5, 20, 14), cone: new T.ConeGeometry(0.5, 1, 20) };
  function add(g, geo, m, x, y, z, sx, sy, sz) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
  const B = (g, m, w, h, d, x, y, z) => add(g, GEO.box, m, x, y + h / 2, z, w, h, d);
  const C = (g, m, r, h, x, y, z, seg) => { const o = add(g, seg ? new T.CylinderGeometry(0.5, 0.5, 1, seg) : GEO.cyl, m, x, y + h / 2, z, r * 2, h, r * 2); return o; };
  const S = (g, m, r, x, y, z) => add(g, GEO.sph, m, x, y, z, r * 2, r * 2, r * 2);
  const K = (g, m, r, h, x, y, z, seg) => add(g, seg ? new T.ConeGeometry(0.5, 1, seg) : GEO.cone, m, x, y + h / 2, z, r * 2, h, r * 2);
  function gable(g, m, w, h, d, x, y, z, ry) { // triangular prism roof, ridge along x
    const sh = new T.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, h); sh.lineTo(-d / 2, 0);
    const geo = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); geo.translate(0, 0, -w / 2); geo.rotateY(Math.PI / 2);
    const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o); return o;
  }
  function hip(g, m, w, h, d, x, y, z) { const o = new T.Mesh(new T.CylinderGeometry(0.01, 0.5, 1, 4, 1), m); o.rotation.y = Math.PI / 4; o.scale.set(w * 1.414, h, d * 1.414); o.position.set(x, y + h / 2, z); o.castShadow = true; g.add(o); return o; }
  function archHole(g, w, h, x, y, z, m) { B(g, m || DARK(), w, h - w / 2, 0.12, x, y, z); const t = add(g, new T.CylinderGeometry(w / 2, w / 2, 0.12, 16, 1, false, 0, Math.PI), m || DARK(), x, y + h - w / 2, z, 1, 1, 1); t.rotation.set(Math.PI / 2, Math.PI / 2, 0); return t; }
  function crenel(g, m, len, y, z, x0, alongX, t) { for (let i = 0; i * 1.2 < len; i++) { if (alongX) B(g, m, 0.7, 0.6, t || 0.8, x0 + i * 1.2, y, z); else B(g, m, t || 0.8, 0.6, 0.7, z, y, x0 + i * 1.2); } }
  function tree(g, x, z, s, kind) {
    s = s || 1;
    if (kind === 'palm') { const tr = C(g, M('#8b6b3e'), 0.18 * s, 6 * s, x, 0, z); tr.rotation.z = 0.08; for (let i = 0; i < 8; i++) { const p = new T.Group(); p.position.set(x + 0.4 * s, 6 * s, z); p.rotation.y = i / 8 * 6.28; const l = B(p, M(i % 2 ? '#3f8f3a' : '#2f7a32'), 0.5 * s, 0.05, 2.8 * s, 0, 0, 1.3 * s); l.rotation.x = 0.4; g.add(p); } return; }
    C(g, M('#6b4a2a'), 0.2 * s, 2 * s, x, 0, z);
    for (let i = 0; i < 4; i++) S(g, M(i % 2 ? '#3f8a3a' : '#4d9a42'), (1.3 + (i % 2) * 0.3) * s, x + Math.cos(i * 1.7) * 0.6 * s, 2.7 * s + (i % 2) * 0.5 * s, z + Math.sin(i * 1.7) * 0.6 * s);
  }
  /* ---------- people (bronze statues and festival dancers) ---------- */
  function person(g, o) {
    o = Object.assign({ x: 0, z: 0, y: 0, h: 1.8, mat: null, skin: '#c68642', shirt: '#e63946', pants: '#2b2b30', pose: 'stand', ry: 0, coat: false, hair: null, bag: null }, o);
    const p = new T.Group(), u = o.h / 1.8, m = k => o.mat || M(k === 'skin' ? o.skin : k === 'shirt' ? o.shirt : o.pants, o.mat ? null : { roughness: 0.8 });
    for (const sx of [-0.12, 0.12]) C(p, m('pants'), 0.09 * u, 0.85 * u, sx * u, 0, 0);
    B(p, m('shirt'), 0.46 * u, 0.62 * u, 0.26 * u, 0, 0.85 * u, 0);
    if (o.coat) { const c = C(p, m('shirt'), 0.3 * u, 0.6 * u, 0, 0.45 * u, 0); c.scale.z = 0.36 * u; }
    S(p, m('skin'), 0.14 * u, 0, 1.62 * u, 0); C(p, m('skin'), 0.06 * u, 0.12 * u, 0, 1.43 * u, 0);
    if (o.hair && !o.mat) { const hr = add(p, new T.SphereGeometry(0.5, 14, 8, 0, 6.3, 0, Math.PI * 0.55), M(o.hair), 0, 1.65 * u, -0.01 * u, 0.3 * u, 0.3 * u, 0.3 * u); }
    if (o.bag && !o.mat) B(p, M(o.bag), 0.12 * u, 0.3 * u, 0.26 * u, -0.32 * u, 0.75 * u, 0);
    p.userData.arms = [];
    const arm = (side, ang, fw) => { const a = new T.Group(); a.position.set(side * 0.29 * u, 1.42 * u, 0); a.rotation.z = side * ang; a.rotation.x = -(fw || 0); C(a, m('shirt'), 0.065 * u, 0.62 * u, 0, -0.62 * u, 0); S(a, m('skin'), 0.07 * u, 0, -0.64 * u, 0); p.add(a); p.userData.arms.push(a); return a; };
    if (o.pose === 'bolo') { arm(-1, 0.15); const a = arm(1, 2.6, 0.2); B(a, o.mat || M('#c9ced3', { metalness: 0.8, roughness: 0.3 }), 0.06 * u, 0.6 * u, 0.12 * u, 0, -1.25 * u, 0); }
    else if (o.pose === 'warrior') { const l = arm(-1, 0.5, 0.6); const sh = C(l, o.mat || M('#5a3d1a'), 0.32 * u, 0.06 * u, 0, -0.5 * u, 0.12 * u); sh.rotation.x = Math.PI / 2; sh.scale.z = 1.6; const a = arm(1, 2.7, 0.1); B(a, o.mat || M('#c9ced3', { metalness: 0.8 }), 0.06 * u, 0.9 * u, 0.1 * u, 0, -1.45 * u, 0); }
    else if (o.pose === 'dance') { arm(-1, 2.3, 0.3); arm(1, 2.3, -0.3); }
    else if (o.pose === 'wave') { arm(-1, 0.15); arm(1, 2.7, 0.2); }
    else if (o.pose === 'hand') { arm(-1, 0.12); arm(1, 1.2, 0.9); }
    else if (o.pose === 'book') { arm(-1, 0.4, 0.9); arm(1, 0.12); }
    else { arm(-1, 0.12); arm(1, 0.12); }
    p.position.set(o.x, o.y, o.z); p.rotation.y = o.ry; p.traverse(c => { if (c.isMesh) c.castShadow = c.receiveShadow = true; }); g.add(p); return p;
  }
  function pedestal(g, w, h, m) { B(g, m || STONE('#c9c2b2'), w + 0.6, 0.35, w + 0.6, 0, 0, 0); B(g, m || STONE('#d8d1c0'), w, h, w, 0, 0.35, 0); B(g, m || STONE('#c9c2b2'), w + 0.25, 0.2, w + 0.25, 0, 0.35 + h, 0); return 0.55 + h; }
  function flag(g, x, z, h) { C(g, M('#d1d5db', { metalness: 0.6, roughness: 0.4 }), 0.05, h, x, 0, z); const f = new T.Group(); f.position.set(x + 0.7, h - 0.5, z); B(f, M('#1d4ed8'), 1.4, 0.45, 0.02, 0, 0.45, 0); B(f, M('#dc2626'), 1.4, 0.45, 0.02, 0, 0, 0); const tri = new T.Mesh(new T.CircleGeometry(0.52, 3), M('#f8fafc', { side: T.DoubleSide })); tri.position.set(-0.45, 0.45, 0.02); g.add(f); f.add(tri); }
  /* ---------- the landmarks ---------- */
  const BUILD = {
    obelisk(g) { const top = pedestal(g, 2.2, 1.4); const sh = new T.Mesh(new T.CylinderGeometry(0.35, 0.75, 8, 4, 1), PLAS('#ece7dc')); sh.rotation.y = Math.PI / 4; sh.position.y = top + 4; sh.castShadow = true; g.add(sh); const pt = new T.Mesh(new T.ConeGeometry(0.5, 0.9, 4), PLAS('#ece7dc')); pt.rotation.y = Math.PI / 4; pt.position.y = top + 8.45; g.add(pt); tree(g, -5, -1, 1); tree(g, 5, -2, 1.1); },
    church(g, id) {
      const coral = id === 'baclayon' ? '#a79c8a' : '#cdb48c', st = STONE(coral);
      B(g, st, 9, 8, 14, 0, 0, -7); gable(g, TILE('#9c4a2e'), 14.4, 3.4, 9.6, 0, 8, -7);
      B(g, st, 10, 10, 1.2, 0, 0, 0.2); gable(g, st, 1.2, 3.2, 10, 0, 10, 0.2, Math.PI / 2);
      archHole(g, 2.2, 4.2, 0, 0, 0.82); archHole(g, 1.1, 2, -3, 4.5, 0.82); archHole(g, 1.1, 2, 3, 4.5, 0.82); S(g, M('#7cc7f2', { roughness: 0.2 }), 0.7, 0, 7.6, 0.8);
      const tx = id === 'baclayon' ? 7.5 : -7.2; B(g, st, 4, 14, 4, tx, 0, -1.5); for (const yy of [9.5, 12]) for (const s of [-1, 1]) archHole(g, 1, 1.8, tx, yy - 0.5, -1.5 + s * 2.06); archHole(g, 1, 1.8, tx, 9, 0.56);
      if (id === 'baclayon') hip(g, TILE('#7a3a22'), 4.4, 2.2, 4.4, tx, 14, -1.5); else { add(g, new T.SphereGeometry(2, 16, 10, 0, 6.3, 0, Math.PI / 2), TILE('#9c4a2e'), tx, 14, -1.5, 1, 1, 1); }
      C(g, M('#3d2b1f'), 0.08, 1.4, tx, id === 'baclayon' ? 16.2 : 16, -1.5); B(g, M('#3d2b1f'), 0.8, 0.12, 0.12, tx, id === 'baclayon' ? 17 : 16.8, -1.5);
      C(g, M('#3d2b1f'), 0.08, 1.2, 0, 13.2, 0.2); B(g, M('#3d2b1f'), 0.7, 0.12, 0.12, 0, 13.9, 0.2);
      tree(g, 8, 4, 0.9, 'palm'); tree(g, -10, 5, 0.9);
    },
    kiosk(g) {
      const oct = (r, h, m, y) => { const o = add(g, new T.CylinderGeometry(r, r, h, 8), m, 0, y + h / 2, 0, 1, 1, 1); o.rotation.y = Math.PI / 8; return o; };
      oct(4.4, 0.5, STONE('#d6cdb8'), 0); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; C(g, PLAS('#f4f1ea'), 0.25, 4.2, Math.cos(a) * 3.7, 0.5, Math.sin(a) * 3.7); }
      oct(4.2, 0.6, PLAS('#efe9dc'), 4.7); const r = add(g, new T.ConeGeometry(5, 3, 8), TILE('#b5422c'), 0, 6.8, 0, 1, 1, 1); r.rotation.y = Math.PI / 8;
      B(g, PLAS('#e2cfa6'), 1.2, 1.2, 1.2, 0, 8.3, 0); K(g, TILE('#b5422c'), 0.9, 0.9, 0, 9.5, 0, 4);
      B(g, M('#5b3a1e'), 0.35, 4.6, 0.35, 0, 0.5, 0); B(g, M('#5b3a1e'), 2.2, 0.35, 0.35, 0, 3.6, 0); C(g, PLAS('#d9cfbb'), 0.6, 0.6, 0, 0.5, 0);
    },
    fort(g, id) {
      const st = STONE(id === 'fortpilar' ? '#a99a7c' : '#b9a383'), tri = id !== 'fortpilar';
      const wall = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), w = B(g, st, L, 4, 2, (x1 + x2) / 2, 0, (z1 + z2) / 2); w.rotation.y = -Math.atan2(z2 - z1, x2 - x1); for (let i = 0.6; i < L; i += 1.4) { const c = B(g, st, 0.8, 0.7, 2, x1 + (x2 - x1) * i / L, 4, z1 + (z2 - z1) * i / L); c.rotation.y = w.rotation.y; } };
      if (tri) { wall(-10, 2, 10, 2); wall(10, 2, 0, -12); wall(0, -12, -10, 2); for (const [x, z] of [[-10, 2], [10, 2], [0, -12]]) { C(g, st, 1.8, 5, x, 0, z, 10); } }
      else { wall(-11, 2, 11, 2); wall(11, 2, 11, -10); wall(-11, 2, -11, -10); for (const x of [-11, 11]) { const bs = B(g, st, 4, 5, 4, x, 0, 2); bs.rotation.y = Math.PI / 4; } B(g, PLAS('#efe6d2'), 6, 3.5, 0.8, 0, 4, 2.3); gable(g, PLAS('#efe6d2'), 0.8, 1.4, 6, 0, 7.5, 2.3, Math.PI / 2); }
      archHole(g, 2.4, 3.2, 0, 0, 3.05); for (const x of [-6, 5]) { const cn = C(g, M('#2f2f35', { metalness: 0.6, roughness: 0.4 }), 0.25, 2.2, x, 4.4, 2.6); cn.rotation.x = Math.PI / 2; }
      flag(g, -7, -1, 9); tree(g, 13, 6, 1, 'palm');
    },
    statue(g, id) {
      const pose = (LD.cards[id] || {}).pose, top = pedestal(g, 2.2, 2.4);
      person(g, { y: top, h: 3.4, mat: BRONZE(), pose: pose === 'bolo' ? 'bolo' : pose === 'warrior' ? 'warrior' : pose === 'coat' ? 'book' : 'hand', coat: pose === 'coat' || pose === 'stand' });
      B(g, BRONZE(), 1.6, 0.4, 0.06, 0, 1.2, 1.44); tree(g, -4.5, -2, 1); tree(g, 4.6, -2.5, 0.9);
      if (pose === 'warrior') { B(g, STONE('#bdb4a3'), 8, 0.3, 8, 0, 0, 0); }
    },
    fountain(g) {
      add(g, new T.TorusGeometry(5, 0.4, 8, 40), STONE('#cfc6b2'), 0, 0.5, 0, 1, 1, 1).rotation.x = Math.PI / 2; C(g, M('#3b9fd6', { roughness: 0.15, metalness: 0.1 }), 5, 0.5, 0, 0, 0, 40);
      C(g, STONE('#e9e4da'), 0.6, 3.2, 0, 0.5, 0); C(g, STONE('#e9e4da'), 2, 0.3, 0, 2.2, 0); C(g, STONE('#e9e4da'), 1.1, 0.25, 0, 3.6, 0); C(g, STONE('#e9e4da'), 0.25, 1.2, 0, 3.8, 0);
      const wm = new T.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.55, roughness: 0.1 });
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; const j = add(g, new T.CylinderGeometry(0.04, 0.1, 3.2, 6), wm, Math.cos(a) * 1.8, 3.3, Math.sin(a) * 1.8, 1, 1, 1); j.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); }
      const top = add(g, new T.ConeGeometry(0.5, 2.6, 10), wm, 0, 6.2, 0, 1, 1, 1);
      for (const [x, z] of [[-8, -3], [8, -3], [-7, 5], [7, 5]]) tree(g, x, z, 1);
    },
    capitol(g) {
      const w = PLAS('#f2f0ea'); B(g, w, 26, 7, 8, 0, 0, -3); B(g, w, 10, 9, 9, 0, 0, -2.5); B(g, STONE('#d8d4ca'), 28, 0.6, 10, 0, 0, -3);
      for (let i = 0; i < 6; i++) C(g, PLAS('#f8f6f0'), 0.35, 7, -3.75 + i * 1.5, 0.6, 2.2); gable(g, w, 1.4, 2.4, 10.4, 0, 9, 2, Math.PI / 2);
      C(g, w, 3, 2.5, 0, 9, -3); add(g, new T.SphereGeometry(3, 24, 12, 0, 6.3, 0, Math.PI / 2), M('#b9c6cc', { metalness: 0.3, roughness: 0.5 }), 0, 11.5, -3, 1, 1.15, 1); C(g, w, 0.4, 1.2, 0, 14.8, -3);
      for (let x = -12; x <= 12; x += 2) if (Math.abs(x) > 5) for (const y of [1.5, 4.2]) B(g, M('#5b6b78', { roughness: 0.3 }), 0.9, 1.6, 0.1, x, y, 1.02);
      flag(g, 0, 7, 12); for (const x of [-14, 14]) tree(g, x, 6, 0.9, 'palm');
    },
    mall(g) {
      const glass = M('#8ec5e6', { roughness: 0.08, metalness: 0.5 });
      B(g, PLAS('#eef2f5'), 30, 9, 14, 0, 0, -5); B(g, glass, 28, 6, 0.3, 0, 1.5, 2.2); for (let x = -13; x <= 13; x += 2) B(g, M('#e5e7eb'), 0.2, 6, 0.4, x, 1.5, 2.3);
      add(g, new T.CylinderGeometry(15, 15, 1, 40, 1, false, -0.4, 0.8), PLAS('#ffffff'), 0, 9, -12, 1, 1, 1);
      B(g, M('#1d4ed8'), 10, 1.6, 0.4, 0, 9.6, 2.3); for (const x of [-16, -10, 10, 16]) tree(g, x, 6, 1, 'palm');
    },
    bridge(g, id) {
      const col = id === 'cclex' ? '#e5e7eb' : '#c7d2fe';
      B(g, PLAS('#d6dbe0'), 4, 0.8, 60, 0, 6, -10); B(g, M('#9ca3af'), 4.2, 0.2, 60, 0, 6.8, -10);
      for (const z of [-22, 2]) { for (const x of [-2.6, 2.6]) B(g, PLAS(col), 0.9, 26, 0.9, x, 0, z); B(g, PLAS(col), 6, 0.8, 0.9, 0, 22, z); B(g, PLAS(col), 6, 0.8, 0.9, 0, 5, z);
        for (const x of [-2.4, 2.4]) for (let i = 1; i <= 6; i++) for (const d of [-1, 1]) { const zz = z + d * i * 1.9, L = Math.hypot(18 - 6.8, zz - z); const cbl = add(g, GEO.cyl, M('#f1f5f9', { metalness: 0.5 }), x, (25 + 6.8) / 2, (z + zz) / 2, 0.06, Math.hypot(25 - 6.8, zz - z), 0.06); cbl.rotation.x = Math.atan2(zz - z, 25 - 6.8) * (1); } }
    },
    market(g) {
      B(g, M('#a89580'), 30, 4, 10, 0, 0, -6); gable(g, M('#8fa3b5', { metalness: 0.4, roughness: 0.5 }), 31, 2, 11, 0, 4, -6);
      const cols = ['#e63946', '#2563eb', '#ffd23f', '#2b9348', '#ff7b00'];
      for (let i = 0; i < 5; i++) { const x = -12 + i * 6; C(g, M('#6b4a22'), 0.08, 2.4, x, 0, 2); add(g, new T.ConeGeometry(2.3, 0.9, 12), M(cols[i]), x, 2.6, 2, 1, 1, 1); B(g, M('#8b5a2b'), 2.6, 0.9, 1.4, x, 0, 2);
        for (let k = 0; k < 9; k++) S(g, M(['#f97316', '#84cc16', '#facc15', '#dc2626'][(k + i) % 4]), 0.16, x - 1 + (k % 3) * 0.6, 1.05, 1.6 + Math.floor(k / 3) * 0.35); }
      person(g, { x: -6, z: 4.5, shirt: '#2563eb', ry: 0.5 }); person(g, { x: 3, z: 4.2, shirt: '#ff8fd8', skin: '#e0ac69', ry: -0.6 });
    },
    monument(g) {
      B(g, STONE('#6d655c'), 18, 1, 8, 0, 0, 0);
      const hull = add(g, new T.CylinderGeometry(1.6, 1.6, 7, 12, 1, false, 0, Math.PI), BRONZE(), -4, 2.8, 0, 1, 1, 1); hull.rotation.set(Math.PI, 0, Math.PI / 2);
      for (const x of [-5.5, -3.5]) { C(g, BRONZE(), 0.08, 5, x, 2.6, 0); B(g, BRONZE(), 1.8, 1.6, 0.05, x, 4.6, 0); }
      for (const [x, h, p] of [[1, 2.6, 'hand'], [2.6, 2.9, 'stand'], [4.2, 2.5, 'book'], [5.8, 2.8, 'hand']]) person(g, { x, y: 1, h, mat: BRONZE(), pose: p });
      B(g, BRONZE(), 2.4, 3.6, 2, 7.8, 1, -1.5); gable(g, BRONZE(), 2.2, 1.2, 2.4, 7.8, 4.6, -1.5); C(g, BRONZE(), 0.1, 2, 7.8, 5.8, -1.5);
    },
    festival(g, id) {
      const cols = id === 'dinagyang' ? ['#7a1f2b', '#ffd23f', '#1f2937', '#ff7b00', '#2b9348'] : ['#e63946', '#ffd23f', '#2563eb', '#ff7b00', '#ff8fd8'];
      B(g, MT(cobbleTex()), 15, 0.05, 7, 0, 0, 0);
      for (let i = 0; i < 7; i++) { const x = -6 + i * 2, z = (i % 2) * 1.6 - 0.8; const p = person(g, { x, z, h: 2, shirt: cols[i % 5], pants: cols[(i + 2) % 5], pose: 'dance', ry: (i - 3) * 0.08, skin: id === 'dinagyang' ? '#5a3a22' : '#c68642' });
        const hd = new T.Group(); hd.position.set(x, 2.15, z); for (let k = 0; k < 7; k++) { const f = B(hd, M(cols[(i + k) % 5]), 0.12, 0.9, 0.05, 0, 0, 0); f.rotation.z = (k - 3) * 0.28; f.position.set(Math.sin((k - 3) * 0.28) * 0.4, 0.1, 0); } g.add(hd); }
      for (let i = 0; i < 40; i++) { const c = B(g, M(cols[i % 5]), 0.12, 0.02, 0.08, (Math.random() - 0.5) * 14, 1 + Math.random() * 4, (Math.random() - 0.5) * 5); c.rotation.set(Math.random() * 3, Math.random() * 3, 0); }
    },
    pagoda(g) {
      add(g, new T.SphereGeometry(7, 24, 12, 0, 6.3, 0, Math.PI / 2), M('#4d7c2f'), -3, -3, -8, 1.3, 0.8, 1);
      for (let i = 0; i < 4; i++) { const w = 7 - i * 1.4, y = 0.4 + i * 2.6; B(g, PLAS('#f0e6d2'), w - 1, 2.2, w - 1, 0, y, 0); const r = add(g, new T.CylinderGeometry(0.3, w * 0.82, 0.8, 4, 1), TILE('#c0392b'), 0, y + 2.6, 0, 1, 1, 1); r.rotation.y = Math.PI / 4; B(g, M('#2b9348'), w - 0.6, 0.12, w - 0.6, 0, y + 2.15, 0); }
      C(g, M('#d4a017', { metalness: 0.7, roughness: 0.3 }), 0.12, 1.6, 0, 11.2, 0); B(g, STONE('#cfc6b2'), 9, 0.4, 9, 0, 0, 0);
      for (let k = 0; k < 7; k++) B(g, STONE('#d6cdb8'), 3, 0.25, 0.8, 0, k * 0.25 - 1.6, 5.5 + k * 0.8);
    },
    flowers(g) {
      const cols = ['#e11d48', '#f59e0b', '#facc15', '#db2777', '#f97316', '#a21caf'];
      for (let r = 0; r < 6; r++) { const y = r * 0.7, z = 5 - r * 2; B(g, M('#4d7c2f'), 18 - r, y + 0.4, 2, 0, 0, z);
        for (let k = 0; k < 16 - r; k++) { const f = K(g, M(cols[(r + (k % 2)) % 6], { roughness: 0.7 }), 0.28, 0.9, -8 + r / 2 + k * 1.05, y + 0.4, z + 0.2); } }
      B(g, PLAS('#b88a4a'), 2.6, 2.2, 2.2, 6.5, 4.6, -6.5); gable(g, M('#7a4a22'), 2.8, 1.3, 2.6, 6.5, 6.8, -6.5);
      const wm = new T.Group(); wm.position.set(-6.5, 4.6, -6.5); C(wm, PLAS('#f4f1ea'), 0.9, 4.2, 0, 0, 0); K(wm, M('#7a1f2b'), 1.1, 1.2, 0, 4.2, 0);
      for (let i = 0; i < 4; i++) { const bl = B(wm, M('#e5e7eb'), 0.4, 3.2, 0.06, 0, 3.6, 1); bl.rotation.z = i * Math.PI / 2 + 0.4; bl.position.set(Math.sin(i * Math.PI / 2 + 0.4) * -1.6, 3.6 + Math.cos(i * Math.PI / 2 + 0.4) * 1.6, 1); } g.add(wm);
    },
    temple(g) {
      B(g, STONE('#e9e4da'), 22, 0.6, 12, 0, 0, -2); for (let k = 0; k < 4; k++) B(g, STONE('#e2dccf'), 8, 0.25, 0.8, 0, 0.6 - k * 0.15, 4.2 + k * 0.8);
      for (let i = 0; i < 9; i++) C(g, PLAS('#f8f6f0'), 0.45, 7, -9 + i * 2.25, 0.6, 3); B(g, PLAS('#ece6da'), 21, 1.4, 12, 0, 7.6, -2); gable(g, PLAS('#f4f1ea'), 21, 2.4, 12, 0, 9, -2, 0);
      B(g, PLAS('#f2efe8'), 18, 7, 8, 0, 0.6, -4); add(g, new T.SphereGeometry(3, 20, 10, 0, 6.3, 0, Math.PI / 2), M('#d4a017', { metalness: 0.6, roughness: 0.35 }), 0, 11.2, -4, 1, 0.9, 1);
      person(g, { y: 11.4, h: 2.4, mat: BRONZE(), pose: 'hand', z: 3.6 });
      for (const x of [-9.5, 9.5]) { const e = S(g, M('#d4a017', { metalness: 0.7 }), 0.7, x, 10.2, 3.6); e.scale.set(1.8, 1, 1); }
    },
    pact(g) {
      B(g, STONE('#b7aa94'), 12, 0.5, 8, 0, 0, 0); B(g, BRONZE(), 2.6, 0.15, 1.2, 0, 1.4, 0); for (const x of [-1, 1]) B(g, BRONZE(), 0.15, 0.9, 0.15, x, 0.5, 0);
      person(g, { x: -1.9, y: 0.5, h: 2.2, mat: BRONZE(), pose: 'hand', ry: Math.PI / 2 }); person(g, { x: 1.9, y: 0.5, h: 2.2, mat: BRONZE(), pose: 'hand', ry: -Math.PI / 2 });
      person(g, { x: -0.6, z: -1.6, y: 0.5, h: 2.1, mat: BRONZE(), pose: 'stand' }); person(g, { x: 0.8, z: -1.7, y: 0.5, h: 2.1, mat: BRONZE(), pose: 'book' });
      B(g, M('#b8892b', { metalness: 0.7, roughness: 0.3 }), 0.3, 0.35, 0.3, 0, 1.55, 0); tree(g, -6, -3, 1, 'palm'); tree(g, 6, -3, 1.1, 'palm');
    },
    tarsier(g) {
      const br = C(g, M('#5b3a1e'), 0.35, 14, 0, 3, 0); br.rotation.z = Math.PI / 2 - 0.08; br.position.y = 3; const fur = M('#9c7a54', { roughness: 1 });
      const b = S(g, fur, 1.4, 0, 4.5, 0); b.scale.set(2.2, 2.8, 2); S(g, M('#b08a60', { roughness: 1 }), 1.25, 0, 6.9, 0.3);
      for (const s of [-1, 1]) { const e = S(g, fur, 0.4, s * 0.85, 7.9, 0); e.scale.set(1, 1.4, 0.4); const eye = S(g, M('#3b2410', { roughness: 0.15 }), 0.48, s * 0.5, 7.0, 1.3); S(g, M('#000', { roughness: 0.05 }), 0.26, s * 0.5, 7.0, 1.68); S(g, M('#fff'), 0.07, s * 0.5 - 0.1, 7.12, 1.9); }
      for (const s of [-1, 1]) { const a = C(g, fur, 0.14, 1.4, s * 0.7, 3.1, 0.7); a.rotation.x = -0.5; }
      const tl = C(g, fur, 0.07, 4, 0.4, -0.6, -0.4); tl.rotation.x = 0.1; C(g, M('#5b3a1e'), 0.18, 3, 6.6, 0, -0.3); for (let i = 0; i < 4; i++) { const l = S(g, M('#4d7c2f'), 0.6, 5 + i * 0.8, 3.6 + (i % 2) * 0.4, -0.5); l.scale.set(1.4, 0.4, 0.8); }
    },
    hills2(g) {
      const H = [[-12, -8, 4, 5], [-4, -12, 5, 6], [5, -9, 4.4, 5.5], [13, -13, 5, 6], [-16, 2, 3.6, 4.5], [0, 0, 4.5, 5.6], [10, 2, 3.8, 4.6], [-7, 8, 3, 3.6], [7, 9, 3.2, 3.8], [18, -2, 3.4, 4], [-20, -10, 4, 5]];
      for (const [x, z, r, h] of H) { const m = add(g, new T.SphereGeometry(1, 24, 16, 0, 6.3, 0, Math.PI / 2), M((x + z) % 3 === 0 ? '#9a7044' : '#a77b48', { roughness: 1 }), x, 0, z, r, h, r); }
      for (const [x, z] of [[-9, 4], [3, 5], [12, 6], [-14, -3]]) tree(g, x, z, 0.6, 'palm');
    },
    walls(g) {
      add(g, GEO.box, M('#4f7a3a', { roughness: 0.6 }), 0, -0.4, 6, 40, 0.3, 6);
      const st = STONE('#8a7a5e'); const w = B(g, st, 38, 6, 4, 0, 0, 0); for (let i = 0; i < 26; i++) B(g, st, 0.9, 0.9, 1, -18.5 + i * 1.48, 6, 1.5);
      const bs = B(g, st, 7, 7, 7, 14, 0, 1); bs.rotation.y = Math.PI / 4; archHole(g, 3, 4.6, -4, 0, 2.06); C(g, M('#2f2f35', { metalness: 0.6 }), 0.3, 2.4, 6, 5.9, 2.2).rotation.x = Math.PI / 2;
      for (let x = -18; x < 18; x += 4) { const v = B(g, M('#3f7a34'), 1.2, 2 + (x % 3), 0.2, x, 2, 2.05); }
      tree(g, -10, -6, 1.2); tree(g, 2, -7, 1);
    },
    fortgate(g) {
      const st = STONE('#9c8a6a'); B(g, st, 26, 5, 3, 0, 0, -1); for (let i = 0; i < 18; i++) B(g, st, 0.8, 0.8, 1, -12.5 + i * 1.47, 5, 0);
      B(g, STONE('#b8a37c'), 9, 11, 3.6, 0, 0, 0); gable(g, STONE('#c4b08a'), 3.6, 2.6, 9.6, 0, 11, 0, Math.PI / 2);
      archHole(g, 3.6, 6.2, 0, 0, 1.86); B(g, PLAS('#d9c9a5'), 4, 2, 0.3, 0, 7.6, 1.9); person(g, { y: 7.8, h: 1.6, mat: STONE('#c9b48a'), pose: 'warrior', z: 2.1 });
      for (const x of [-3.2, 3.2]) C(g, STONE('#c4b08a'), 0.35, 6, x, 0, 1.9);
    },
    baroque(g) {
      const st = STONE('#a59a86'); B(g, st, 12, 12, 18, 0, 0, -9); gable(g, TILE('#7a4030'), 18.6, 3.5, 12.6, 0, 12, -9);
      B(g, st, 13, 12, 1.4, 0, 0, 0.3); gable(g, st, 1.4, 4, 13, 0, 12, 0.3, Math.PI / 2); for (const x of [-4, 4]) for (const y of [0, 6]) C(g, STONE('#b5aa94'), 0.35, 5.6, x, y, 1.1);
      archHole(g, 2.6, 5, 0, 0, 1.05); archHole(g, 1.2, 2.4, -2.2, 6.8, 1.05); archHole(g, 1.2, 2.4, 2.2, 6.8, 1.05); S(g, M('#7cc7f2', { roughness: 0.2 }), 0.7, 0, 10.4, 1.05);
      B(g, st, 4.4, 17, 4.4, -8.8, 0, -1); for (const y of [12.5]) archHole(g, 1.3, 2.4, -8.8, y, 1.25); hip(g, TILE('#7a4030'), 4.8, 2, 4.8, -8.8, 17, -1);
      for (const x of [-1.6, 1.6]) { const lion = S(g, STONE('#cfc5b0'), 0.6, x * 3, 0.9, 3); lion.scale.set(1, 1.3, 1.6); }
    },
    rizalmon(g) {
      B(g, STONE('#9a948a'), 9, 1, 9, 0, 0, 0); B(g, STONE('#cfc8b8'), 5.4, 4.5, 5.4, 0, 1, 0);
      const ob = new T.Mesh(new T.CylinderGeometry(0.45, 1.4, 12, 4, 1), STONE('#d8d2c4')); ob.rotation.y = Math.PI / 4; ob.position.y = 11.5; ob.castShadow = true; g.add(ob);
      const pt = new T.Mesh(new T.ConeGeometry(0.62, 1.2, 4), STONE('#d8d2c4')); pt.rotation.y = Math.PI / 4; pt.position.y = 18.1; g.add(pt);
      person(g, { y: 5.5, z: 1.6, h: 2.8, mat: BRONZE(), pose: 'book', coat: true });
      for (const x of [-2.2, 2.2]) person(g, { y: 5.5, z: 1.2, x, h: 1.6, mat: BRONZE(), pose: 'stand' });
      for (const x of [-6.5, 6.5]) person(g, { x, z: 4, h: 1.8, shirt: '#f1f5f9', pants: '#1e3a8a', pose: 'stand' });
      flag(g, 9, -3, 14);
    },
    street(g) {
      add(g, GEO.box, MT(cobbleTex()), 0, -0.05, 0, 9, 0.1, 40);
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
        const z = -14 + i * 8.5, x = side * 8.2, h = new T.Group(); h.position.set(x, 0, z); h.rotation.y = -side * Math.PI / 2;
        B(h, STONE('#d9cbb0'), 8, 3.6, 6, 0, 0, 0); B(h, M(i % 2 ? '#7a4a2a' : '#8b5a2b'), 8.6, 3.4, 6.6, 0, 3.6, 0.2);
        for (let k = 0; k < 4; k++) { B(h, M('#f6efe0', { roughness: 0.4 }), 1.4, 1.8, 0.1, -3 + k * 2, 4.4, 3.55); B(h, M('#5b3a1e'), 0.1, 2, 0.1, -3.75 + k * 2, 4.3, 3.6); }
        for (let k = 0; k < 2; k++) archHole(h, 1.6, 2.8, -2 + k * 4, 0, 3.06);
        hip(h, TILE('#8a3b20'), 9.4, 2, 7.4, 0, 7, 0.2); g.add(h); h.traverse(c => { if (c.isMesh) c.castShadow = c.receiveShadow = true; });
      }
      for (const z of [-10, 4]) { C(g, M('#1f2937'), 0.08, 3.6, 4, 0, z); S(g, M('#fff3b0', { emissive: '#665c22' }), 0.3, 4, 3.8, z); }
      const k = BUILD._kalesa(new T.Group()); k.position.set(-1.5, 0, 3); k.scale.setScalar(0.85); g.add(k);
    },
    _kalesa(g) {
      const hc = M('#7b4a26', { roughness: 0.7 }); const body = S(g, hc, 0.5, 0, 1.4, -2.2); body.scale.set(1.1, 1.2, 2.8); const nk = C(g, hc, 0.25, 1.1, 0, 1.6, -3.3); nk.rotation.x = 0.6; const hd = B(g, hc, 0.35, 0.4, 0.9, 0, 2.3, -3.9); hd.rotation.x = 0.5;
      for (const [x, z] of [[-0.25, -1.6], [0.25, -1.6], [-0.25, -2.8], [0.25, -2.8]]) C(g, hc, 0.08, 1.1, x, 0, z); B(g, M('#2b1d14'), 0.08, 0.6, 0.9, 0, 2.1, -3.1);
      B(g, M('#7a1f2b', { roughness: 0.5 }), 1.8, 1.2, 2.2, 0, 1.0, 0.4); B(g, M('#1b1430'), 2.0, 0.12, 2.5, 0, 2.6, 0.4); for (const x of [-0.9, 0.9]) for (const z of [-0.6, 1.5]) C(g, M('#d4a017', { metalness: 0.6 }), 0.04, 1.4, x, 1.2, z);
      for (const x of [-1.05, 1.05]) { const w = add(g, new T.TorusGeometry(0.75, 0.07, 6, 18), M('#5b3a1e'), x, 0.8, 0.6, 1, 1, 1); w.rotation.y = Math.PI / 2; for (let k = 0; k < 6; k++) { const sp = B(g, M('#5b3a1e'), 0.04, 1.4, 0.04, x, 0.1, 0.6); sp.rotation.x = k / 6 * Math.PI; sp.position.y = 0.8; } }
      for (const x of [-0.35, 0.35]) { const sh = B(g, M('#5b3a1e'), 0.06, 0.06, 2.6, x, 1.0, -1.4); sh.rotation.x = 0.12; }
      person(g, { x: 0.3, y: 1.0, z: 0.2, h: 1.3, shirt: '#ffd23f', ry: 0 });
      return g;
    },
    kalesa(g) { BUILD._kalesa(g); B(g, MT(cobbleTex()), 4, 0.04, 8, 0, 0, -1); },
    belltower(g) {
      add(g, new T.SphereGeometry(9, 20, 10, 0, 6.3, 0, Math.PI / 2), M('#4d7c2f'), 0, -3, 0, 1.3, 0.5, 1.3);
      const br = STONE('#b0623a'); B(g, br, 5, 9, 5, 0, 1, 0); B(g, STONE('#c1744a'), 4.4, 4.5, 4.4, 0, 10.6, 0); B(g, STONE('#a85a34'), 5.6, 0.5, 5.6, 0, 10, 0); B(g, STONE('#a85a34'), 5, 0.4, 5, 0, 15.1, 0);
      for (const s of [-1, 1]) { archHole(g, 1.4, 2.6, 0, 11.4, s * 2.24); const a = archHole(g, 1.4, 2.6, s * 2.24, 11.4, 0); a.parent.children.slice(-2).forEach(m => m.rotation.y += Math.PI / 2); }
      for (const y of [3.5, 6.5]) archHole(g, 1.2, 2.2, 0, y, 2.54); S(g, M('#d4a017', { metalness: 0.7 }), 0.6, 0, 12.4, 0);
      hip(g, TILE('#9c4a2e'), 5, 2.6, 5, 0, 15.5, 0); C(g, M('#3d2b1f'), 0.07, 1.4, 0, 18.1, 0); B(g, M('#3d2b1f'), 0.7, 0.1, 0.1, 0, 18.9, 0);
      tree(g, -7, 2, 1); tree(g, 6, 3, 0.9);
    },
    treefacade(g) {
      const st = STONE('#d9b77a'); B(g, st, 12, 12, 16, 0, 0, -9); gable(g, TILE('#8a4a2a'), 16.6, 3, 12.6, 0, 12, -9);
      B(g, st, 16, 13, 2, 0, 0, 0.5); gable(g, st, 2, 4, 16, 0, 13, 0.5, Math.PI / 2);
      for (const [x, h] of [[-10, 17], [10, 15]]) { B(g, st, 5, h, 5, x, 0, 0); for (let y = 0; y < h - 2; y += 4.5) B(g, STONE('#c9a56a'), 5.4, 0.5, 5.4, x, y + 4, 0); hip(g, TILE('#8a4a2a'), 5.2, 1.8, 5.2, x, h, 0); archHole(g, 1.2, 2.2, x, h - 3.6, 2.56); }
      // the carved coconut tree (tree of life) on the facade
      const tr = C(g, STONE('#b5945a'), 0.3, 8, 0, 3, 1.6); tr.scale.z = 0.4; for (let i = 0; i < 7; i++) { const p = new T.Group(); p.position.set(0, 11, 1.6); p.rotation.z = -1.2 + i * 0.4; const l = B(p, STONE('#b5945a'), 0.4, 3, 0.3, 0, 0, 0); l.position.y = 1.4; g.add(p); }
      archHole(g, 2.4, 4.4, 0, 0, 1.56); person(g, { x: -1.8, y: 4.5, z: 1.7, h: 1.8, mat: STONE('#b5945a'), pose: 'hand' });
    },
    ruins(g) {
      B(g, STONE('#bfb8a8'), 26, 0.8, 16, 0, 0, -4); const cm = PLAS('#d2cbbd');
      for (const z of [3, -11]) { B(g, cm, 24, 1.2, 0.8, 0, 9.5, z); for (let i = 0; i < 9; i++) C(g, cm, 0.45, 8.7, -11 + i * 2.75, 0.8, z); }
      for (const x of [-12, 12]) { B(g, cm, 0.8, 1.2, 14, x, 9.5, -4); for (let i = 0; i < 5; i++) C(g, cm, 0.45, 8.7, x, 0.8, 2.5 - i * 3.3); }
      B(g, cm, 24, 0.6, 0.8, 0, 5, 3); for (let i = 0; i < 8; i++) archHole(g, 1.6, 3, -9.6 + i * 2.75, 5.6, 2.55, M('#8fc3e6'));
      B(g, cm, 7, 3, 0.8, 0, 10.7, 3); add(g, new T.CylinderGeometry(3.5, 3.5, 0.8, 20, 1, false, 0, Math.PI), cm, 0, 13.7, 3, 1, 1, 1).rotation.x = Math.PI / 2;
      for (const x of [-16, 16]) tree(g, x, 6, 1.1, 'palm'); for (let i = 0; i < 6; i++) S(g, M('#3f8a3a'), 0.9, -10 + i * 4, 0.9, 6);
    },
    masks(g) {
      const cols = ['#e63946', '#ffd23f', '#2563eb', '#ff7b00', '#2b9348'];
      add(g, GEO.box, MT(cobbleTex()), 0, -0.05, 0, 20, 0.1, 10);
      for (let i = 0; i < 4; i++) { const x = -6 + i * 4, col = cols[i]; C(g, M('#c68642'), 0.08, 4, x, 0, 0);
        const f = S(g, M(col, { roughness: 0.35, metalness: 0.2 }), 1.4, x, 5.2, 0); f.scale.z = 0.45;
        for (const s of [-1, 1]) { const e = S(g, M('#ffffff'), 0.3, x + s * 0.5, 5.5, 0.6); e.scale.z = 0.4; S(g, M('#111'), 0.12, x + s * 0.5, 5.5, 0.72); }
        const sm = add(g, new T.TorusGeometry(0.6, 0.09, 8, 20, Math.PI), M('#1b1430'), x, 5.0, 0.62, 1, 1, 1); sm.rotation.z = Math.PI;
        for (let k = 0; k < 9; k++) { const fe = B(g, M(cols[(i + k) % 5], { roughness: 0.6 }), 0.25, 2.4, 0.05, x, 6.3, -0.1); fe.geometry = GEO.box; fe.rotation.z = (k - 4) * 0.25; fe.position.set(x + Math.sin((k - 4) * 0.25) * 1.6, 6.4 + Math.cos((k - 4) * 0.25) * 1.0, -0.1); }
        for (let k = 0; k < 10; k++) S(g, M(['#fff', '#ffd23f', '#ff8fd8'][k % 3], { metalness: 0.6, roughness: 0.2 }), 0.09, x + Math.cos(k / 10 * 6.28) * 1.45, 5.2 + Math.sin(k / 10 * 6.28) * 1.45, 0.2); }
      for (let i = 0; i < 3; i++) person(g, { x: -5 + i * 5, z: 2.5, shirt: cols[i + 1], pants: cols[i], pose: 'dance' });
    },
    volcano(g) {
      const geo = new T.ConeGeometry(16, 13, 48, 12, true), pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), n = Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.8 + Math.sin(x * 2.1 + z) * 0.3; if (y < 6.4) { pos.setX(i, x * (1 + n * 0.08)); pos.setZ(i, z * (1 + n * 0.08)); pos.setY(i, y + n * 0.6); } else pos.setY(i, y - 1.2 + n * 0.3); }
      geo.computeVertexNormals(); const cols = []; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); const c = LIN(y > 4.5 ? '#7d8a74' : y > 1 ? '#3f6f34' : '#4d8a3a'); cols.push(c.r, c.g, c.b); } geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      add(g, geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), 0, 6.5, -6, 1, 1, 1);
      const p2 = add(g, new T.ConeGeometry(9, 8, 24, 4), M('#46783a', { flatShading: true, roughness: 1 }), 11, 4, 0, 1, 1, 1);
      for (let i = 0; i < 4; i++) { const cl = S(g, M('#ffffff', { roughness: 1, transparent: true, opacity: 0.9 }), 1.6, 3 + i * 1.6, 13.5 + (i % 2) * 0.6, -6); cl.scale.set(1.6, 0.7, 1); }
      for (let i = 0; i < 9; i++) tree(g, -14 + i * 3.3, 7 + (i % 2) * 2, 0.6);
    },
    eagle(g) {
      C(g, M('#5b3a1e'), 0.25, 2.4, -5, 0, 0); const br = C(g, M('#5b3a1e'), 0.35, 12, 0, 2.4, 0); br.rotation.z = Math.PI / 2; br.position.y = 2.4; const fe = M('#6b4a2a', { roughness: 1 }), cr = M('#d9c59a', { roughness: 1 });
      const body = S(g, fe, 1, 0, 4.4, 0); body.scale.set(1.6, 2.6, 1.4); const chest = S(g, M('#f2eee6', { roughness: 1 }), 0.9, 0, 4.2, 0.55); chest.scale.set(1.3, 2, 0.8);
      for (const s of [-1, 1]) { const w = S(g, fe, 1, s * 1.2, 4.6, -0.2); w.scale.set(0.7, 2.7, 1.4); w.rotation.z = s * 0.15; }
      const tail = B(g, fe, 1.2, 2.2, 0.3, 0, 1.6, -0.8); tail.rotation.x = 0.35;
      S(g, cr, 0.85, 0, 7.2, 0.2); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const f = add(g, GEO.cone, cr, Math.cos(a) * 0.5, 7.6 + Math.sin(a) * 0.3, Math.sin(a) * 0.4 - 0.3, 0.25, 1.1, 0.25); f.rotation.set(-0.9 + Math.sin(a) * 0.3, 0, Math.cos(a) * 0.9); }
      const bk = add(g, new T.ConeGeometry(0.32, 1.2, 10), M('#7b8794', { roughness: 0.4 }), 0, 7.0, 1.2, 1, 1, 1); bk.rotation.x = Math.PI / 2 + 0.5; for (const s of [-1, 1]) { S(g, M('#e9c46a'), 0.16, s * 0.38, 7.35, 0.75); S(g, M('#111'), 0.08, s * 0.4, 7.37, 0.88); }
      for (const s of [-1, 1]) { C(g, M('#e5c07b'), 0.1, 0.7, s * 0.4, 2.4, 0.2); }
      for (let i = 0; i < 6; i++) { const l = S(g, M('#3f7a34'), 0.8, -5 + i * 0.7, 2.8 + (i % 2) * 0.5, -0.4); l.scale.set(1.3, 0.4, 0.9); }
    },
    vinta(g) {
      const cols = ['#e63946', '#ffd23f', '#2b9348', '#2563eb', '#ff7b00', '#7b3fbf'];
      for (const [x, z, s] of [[0, 2, 1.5], [9, -8, 1], [-9, -10, 0.9]]) { const v = new T.Group(); v.position.set(x, 0, z); v.scale.setScalar(s); v.rotation.y = -0.5;
        const hull = S(v, M('#6b4a22', { roughness: 0.7 }), 1, 0, 0.3, 0); hull.scale.set(1.3, 0.8, 7);
        for (const sx of [-2.4, 2.4]) { C(v, M('#5b3a1e'), 0.1, 7, sx, 0.25, 0).rotation.x = Math.PI / 2; } for (const zz of [-1.6, 1.6]) { const a = C(v, M('#5b3a1e'), 0.07, 5, 0, 0.6, zz); a.rotation.z = Math.PI / 2; }
        C(v, M('#5b3a1e'), 0.09, 7.5, 0, 0.6, 0);
        for (let i = 0; i < 6; i++) { const sl = B(v, M(cols[i], { roughness: 0.7 }), 3.8 - i * 0.25, 1.05, 0.06, 0.4 + i * 0.05, 1.4 + i * 1.05, 0.2); sl.rotation.z = -0.08; }
        v.traverse(c => { if (c.isMesh) c.castShadow = true; }); g.add(v); }
    }
  };
  /* ---------- building, caching and rendering ---------- */
  const MODELS = {};
  function build(id) {
    if (MODELS[id]) return MODELS[id];
    const kind = (LD.cards[id] || {}).kind, g = new T.Group(); try { (BUILD[kind] || BUILD.obelisk)(g, id); } catch (e) { console.error('lm3d', id, e); }
    g.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(g); bb.min.y = Math.max(0, bb.min.y); g.userData.bb = bb; g.userData.kind = kind;
    return (MODELS[id] = g);
  }
  const WATERY = { bridge: 1, vinta: 1 };
  let R = null, SC = null, CAM = null, SUN = null, GROUND = null, WATER = null;
  function setup() {
    if (R) return true;
    try {
      const cv = document.createElement('canvas');
      R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
      R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.9; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
      SC = new T.Scene(); CAM = new T.PerspectiveCamera(34, 1.6, 0.5, 400);
      SC.add(new T.HemisphereLight('#e3f2ff', '#6b7a52', 0.75));
      SUN = new T.DirectionalLight('#fff1d6', 2.0); SUN.position.set(-30, 45, 30); SUN.castShadow = true; SUN.shadow.mapSize.set(1024, 1024); SUN.shadow.bias = -0.0008;
      Object.assign(SUN.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 140 }); SC.add(SUN); SC.add(SUN.target);
      GROUND = new T.Mesh(new T.CircleGeometry(140, 48), MT(grassTex())); GROUND.rotation.x = -Math.PI / 2; GROUND.receiveShadow = true; SC.add(GROUND);
      WATER = new T.Mesh(new T.CircleGeometry(140, 48), new T.MeshStandardMaterial({ map: waterTex(), roughness: 0.15, metalness: 0.2 })); WATER.rotation.x = -Math.PI / 2; WATER.position.y = -0.02; WATER.receiveShadow = true; SC.add(WATER);
      return true;
    } catch (e) { console.error(e); R = null; return false; }
  }
  // draw landmark `id` into a 2D context at w x h (css px), turned by `ang`; noBg = transparent, no ground
  function draw(c, id, w, h, noBg, ang) {
    if (!setup()) return false;
    const m = build(id), bb = m.userData.bb, size = bb.getSize(new T.Vector3()), ctr = bb.getCenter(new T.Vector3()), kind = m.userData.kind;
    SC.add(m); GROUND.visible = !noBg && !WATERY[kind]; WATER.visible = !noBg && !!WATERY[kind];
    SC.background = noBg ? null : skyTex(); SC.fog = noBg ? null : new T.Fog('#cfe6f7', 120, 320);
    const a = (ang === undefined ? 0.55 : ang), el = noBg ? 0.16 : 0.24, aspect = w / h;
    const rad = Math.max(size.y * 0.62, Math.hypot(size.x, size.z) * 0.5 / Math.min(1, aspect * 0.75));
    const dist = rad / Math.tan(CAM.fov * Math.PI / 360) * (noBg ? 0.95 : 0.9);
    CAM.aspect = aspect; CAM.updateProjectionMatrix();
    CAM.position.set(ctr.x + Math.sin(a) * dist * Math.cos(el), ctr.y + dist * Math.sin(el), ctr.z + Math.cos(a) * dist * Math.cos(el));
    CAM.lookAt(ctr.x, ctr.y * (noBg ? 1 : 0.92), ctr.z);
    SUN.target.position.copy(ctr);
    const dp = Math.min(2, window.devicePixelRatio || 1); R.setPixelRatio(1); R.setSize(Math.round(w * dp), Math.round(h * dp), false);
    R.setClearColor(0x000000, 0); R.render(SC, CAM); SC.remove(m);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const tr = c.getTransform ? null : null; c.restore();
    c.drawImage(R.domElement, 0, 0, R.domElement.width, R.domElement.height, 0, 0, w, h);
    return true;
  }
  // cached still images
  const SNAP = {};
  function snap(id, w, h, noBg) {
    const k = id + '|' + w + '|' + h + '|' + (noBg ? 1 : 0); if (SNAP[k]) return SNAP[k];
    const cv = document.createElement('canvas'); const dp = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * dp); cv.height = Math.round(h * dp);
    const g = cv.getContext('2d'); g.scale(dp, dp); if (!draw(g, id, w, h, noBg)) return null; return (SNAP[k] = cv);
  }
  // a turning model on a visible canvas (postcard / quiz): drag to spin
  let spinEl = null, spinId = null, spinA = 0.55, spinV = 0.35, drag = null, raf = 0, lastT = 0;
  function spin(el, id, w, h) {
    spinEl = el; spinId = id; spinA = 0.55; spinV = 0.35;
    if (!el.__lm) { el.__lm = 1; el.style.touchAction = 'none';
      el.addEventListener('pointerdown', e => { drag = { x: e.clientX, a: spinA }; el.setPointerCapture(e.pointerId); spinV = 0; });
      el.addEventListener('pointermove', e => { if (drag) spinA = drag.a + (e.clientX - drag.x) * 0.012; });
      const up = () => { drag = null; spinV = 0.35; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
    cancelAnimationFrame(raf); lastT = performance.now();
    const loop = t => { if (spinEl !== el || !el.isConnected || el.offsetParent === null) return; const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t; if (!drag) spinA += spinV * dt;
      const c = el.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height); const dp = el.width / w; c.scale(dp, dp); draw(c, spinId, w, h, false, spinA); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  }
  function stop() { spinEl = null; cancelAnimationFrame(raf); }
  // a copy of the model for the 3D road scene
  function clone(id) { const m = build(id); const c = m.clone(true); c.userData = Object.assign({}, m.userData); return c; }
  return { ok: () => setup(), draw, snap, spin, stop, clone, build, person: (g, o) => person(g, o), kalesa: () => BUILD._kalesa(new T.Group()) };
})();
