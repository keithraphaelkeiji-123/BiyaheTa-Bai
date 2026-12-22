// LOST ISLAND: 3D models for things the player builds (campfire, shelter, chest, leaf bed), the see-through
// placement preview, the tools held in the hand, and the fishing float. All made in code.
import * as THREE from '../../vendor/three.module.js';
import { rng } from '../core/noise.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';

function shadowed(o) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
function log(len, r, mat) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, len, 8), mat); return m; }

export function createBuildModels(T) {
  const wood = new THREE.MeshStandardMaterial({ map: T.treeBark, roughness: 0.95, color: 0xb5916a });
  const planks = new THREE.MeshStandardMaterial({ map: T.planks, roughness: 0.9 });
  const leaf = new THREE.MeshStandardMaterial({ map: T.frond, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, color: 0xd8e6b8 });
  const stone = new THREE.MeshStandardMaterial({ map: T.rock, roughness: 0.9, color: 0x9a948c });
  const fiber = new THREE.MeshStandardMaterial({ color: 0x9da25a, roughness: 1 });
  const ash = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 1 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const flameCore = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });

  const build = {
    campfire() {
      const g = new THREE.Group(), r = rng(31);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 + r() * 0.06, 0), stone);
        s.position.set(Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62); s.rotation.set(r() * 3, r() * 3, r() * 3); s.scale.y = 0.7; g.add(s);
      }
      const bed = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), ash); bed.rotation.x = -Math.PI / 2; bed.position.y = 0.02; g.add(bed);
      for (let i = 0; i < 4; i++) {   // logs leaning together like a teepee
        const l = log(0.95, 0.06, wood), a = (i / 4) * Math.PI * 2 + 0.4;
        l.position.set(Math.cos(a) * 0.22, 0.28, Math.sin(a) * 0.22); l.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75); g.add(l);
      }
      const flames = new THREE.Group(); flames.name = 'flames';
      for (let i = 0; i < 5; i++) {
        const big = i < 3, f = new THREE.Mesh(new THREE.ConeGeometry(big ? 0.18 : 0.1, big ? 0.7 : 0.45, 7, 1, true), big ? flameMat : flameCore);
        f.position.set((r() - 0.5) * 0.18, big ? 0.38 : 0.3, (r() - 0.5) * 0.18); f.userData.phase = r() * 6; f.userData.base = f.scale.clone();
        flames.add(f);
      }
      g.add(flames);
      return shadowed(g);
    },
    shelter() {
      // a lean-to: two posts at the front, a sloping leaf roof down to the ground at the back
      const g = new THREE.Group();
      const W = 3.2, H = 2.1, D = 2.6;
      for (const k of [-1, 1]) {
        const post = log(H, 0.08, wood); post.position.set(k * W / 2, H / 2, D / 2 - 0.2); g.add(post);
        const back = log(Math.hypot(D, H), 0.07, wood); back.position.set(k * W / 2, H / 2, 0); back.rotation.x = Math.atan2(D, H); g.add(back);
      }
      const ridge = log(W + 0.4, 0.08, wood); ridge.rotation.z = Math.PI / 2; ridge.position.set(0, H, D / 2 - 0.2); g.add(ridge);
      // roof: overlapping frond strips from the ground at the back up to the ridge at the front
      for (let i = 0; i < 9; i++) {
        const x0 = -W / 2 - 0.15 + i * (W + 0.3) / 9, x1 = x0 + (W + 0.3) / 9 + 0.18;
        const zb = -D / 2 - 0.1, zf = D / 2 - 0.05, yb = 0.05, yf = H + 0.12;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, yb, zb, x1, yb, zb, x1, yf, zf, x0, yf, zf], 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
        geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
        g.add(new THREE.Mesh(geo, leaf));
      }
      // a leaf floor mat inside
      const mat = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, D - 0.6), leaf); mat.rotation.x = -Math.PI / 2; mat.position.set(0, 0.04, 0.1); g.add(mat);
      return shadowed(g);
    },
    // ---- stage 6: the hut, the large chest, the signal fire ----
    hut() {
      // walls of upright logs (merged into one mesh), a doorway in the front (+z), a steep thatched roof
      const g = new THREE.Group(), H = 1.8, WALL = 2.1, r = rng(61), logs = [];
      const put = (x, z) => { const c = new THREE.CylinderGeometry(0.085, 0.1, WALL + r() * 0.15, 7); c.translate(x, (WALL) / 2, z); logs.push(c); };
      for (let t = -H; t <= H + 1e-6; t += 0.19) { put(t, -H); put(-H, t); put(H, t); if (Math.abs(t) > 0.55) put(t, H); }
      // over the door: a lintel
      const lintel = new THREE.CylinderGeometry(0.09, 0.09, 1.3, 7); lintel.rotateZ(Math.PI / 2); lintel.translate(0, 1.85, H); logs.push(lintel);
      g.add(new THREE.Mesh(mergeGeometries(logs), wood));
      // the roof: four leaf slopes up to a point, overhanging the walls
      const O = H + 0.45, top = WALL + 1.6;
      const corners = [[-O, -O], [O, -O], [O, O], [-O, O]];
      for (let i = 0; i < 4; i++) for (let layer = 0; layer < 2; layer++) {
        const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % 4], y0 = WALL - 0.15 + layer * 0.07;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute([ax, y0, az, bx, y0, bz, 0, top + layer * 0.05, 0], 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); geo.computeVertexNormals();
        g.add(new THREE.Mesh(geo, leaf));
      }
      // a floor of planks, a little table and a lamp hook
      const floor = new THREE.Mesh(new THREE.BoxGeometry(2 * H - 0.2, 0.06, 2 * H - 0.2), planks); floor.position.y = 0.03; g.add(floor);
      const table = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.5), planks); table.position.set(-1.1, 0.7, -1.2); g.add(table);
      for (const [x, z] of [[-1.45, -1.4], [-0.75, -1.4], [-1.45, -1.0], [-0.75, -1.0]]) { const l = log(0.7, 0.03, wood); l.position.set(x, 0.35, z); g.add(l); }
      return shadowed(g);
    },
    bigchest() {
      const g = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.8), planks); box.position.y = 0.36; g.add(box);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.42, 14, 1, false, 0, Math.PI), planks);
      lid.rotation.z = Math.PI / 2; lid.position.y = 0.71; lid.scale.set(1, 1, 1); lid.name = 'lid'; g.add(lid);
      const iron = new THREE.MeshStandardMaterial({ color: 0x3c3a38, roughness: 0.5, metalness: 0.7 });
      for (const x of [-0.55, 0, 0.55]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.74, 0.84), iron); band.position.set(x, 0.36, 0); g.add(band); }
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.06), iron); lock.position.set(0, 0.6, 0.42); g.add(lock);
      return shadowed(g);
    },
    signal() {
      // a tall cone of logs packed with green leaves; when lit, big flames and a column of smoke (named parts)
      const g = new THREE.Group(), r = rng(73);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2, l = log(2.6, 0.07, wood);
        l.position.set(Math.cos(a) * 0.45, 1.15, Math.sin(a) * 0.45); l.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38); g.add(l);
      }
      for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35 + r() * 0.15, 0), leaf); b.position.set((r() - 0.5) * 0.9, 0.3 + r() * 1.3, (r() - 0.5) * 0.9); g.add(b); }
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), stone); s.position.set(Math.cos(a) * 1.0, 0.1, Math.sin(a) * 1.0); g.add(s); }
      const flames = new THREE.Group(); flames.name = 'flames'; flames.visible = false;
      for (let i = 0; i < 7; i++) {
        const big = i < 4, f = new THREE.Mesh(new THREE.ConeGeometry(big ? 0.5 : 0.3, big ? 2.2 : 1.4, 7, 1, true), big ? flameMat : flameCore);
        f.position.set((r() - 0.5) * 0.5, big ? 1.2 : 0.9, (r() - 0.5) * 0.5); f.userData.phase = r() * 6; flames.add(f);
      }
      g.add(flames);
      const smoke = new THREE.Group(); smoke.name = 'smoke'; smoke.visible = false;
      const smokeMat = new THREE.MeshStandardMaterial({ color: 0x8a8a86, transparent: true, opacity: 0.45, depthWrite: false, roughness: 1 });
      for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + i * 0.22, 1), smokeMat); p.position.set(Math.sin(i * 1.7) * 0.4 * i * 0.3, 3 + i * 1.6, Math.cos(i * 1.3) * 0.3 * i * 0.3); p.userData.phase = i; smoke.add(p); }
      g.add(smoke);
      return shadowed(g);
    },
    chest() {
      const g = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.6), planks); box.position.y = 0.3; g.add(box);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.97, 12, 1, false, 0, Math.PI), planks);
      lid.rotation.z = Math.PI / 2; lid.position.y = 0.57; lid.name = 'lid'; g.add(lid);
      for (const x of [-0.36, 0.36]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.63), fiber); band.position.set(x, 0.3, 0); g.add(band); }
      return shadowed(g);
    },
    bed() {
      const g = new THREE.Group();
      for (const x of [-0.45, 0.45]) { const l = log(2.1, 0.09, wood); l.rotation.x = Math.PI / 2; l.position.set(x, 0.1, 0); g.add(l); }
      for (const z of [-0.95, 0.95]) { const l = log(1.1, 0.08, wood); l.rotation.z = Math.PI / 2; l.position.set(0, 0.12, z); g.add(l); }
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 1.9), new THREE.MeshStandardMaterial({ map: T.grass, color: 0xc8d890, roughness: 1 }));
      mattress.position.y = 0.2; g.add(mattress);
      for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), leaf); f.rotation.x = -Math.PI / 2 + 0.1; f.rotation.z = (i - 2) * 0.2; f.position.set(0, 0.29, -0.8 + i * 0.4); g.add(f); }
      const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 6), new THREE.MeshStandardMaterial({ color: 0xb9c27a, roughness: 1 }));
      pillow.scale.set(1.5, 0.45, 0.8); pillow.position.set(0, 0.34, -0.75); g.add(pillow);
      return shadowed(g);
    }
  };

  // ---------- version 1.7: the garden plot and the cooking pot ----------
  const soil = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 1 });
  const green = new THREE.MeshStandardMaterial({ color: 0x4f8a2e, roughness: 0.85 });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xc8142a, roughness: 0.35 });
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 });
  const clay = new THREE.MeshStandardMaterial({ color: 0x9a5a3a, roughness: 0.75 });
  const broth = new THREE.MeshStandardMaterial({ color: 0xd9b46a, roughness: 0.3 });
  function cropModel(crop, stage) {
    const g = new THREE.Group(), r = rng(stage * 7 + (crop === 'berry' ? 1 : 2));
    if (!crop || stage === 0) return g;
    if (crop === 'berry') {
      const size = [0, 0.12, 0.28, 0.4][stage];
      for (let i = 0; i < (stage === 1 ? 4 : 7); i++) {
        const a = i * 2.4, b = new THREE.Mesh(new THREE.SphereGeometry(size * (0.6 + r() * 0.4), 8, 6), green);
        b.position.set(Math.cos(a) * size * 0.6, size * (0.6 + r() * 0.5), Math.sin(a) * size * 0.6); g.add(b);
      }
      if (stage === 3) for (let i = 0; i < 14; i++) {
        const a = r() * 6.28, h = 0.25 + r() * 0.35, b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), berryMat);
        b.position.set(Math.cos(a) * (0.3 + r() * 0.1), h, Math.sin(a) * (0.3 + r() * 0.1)); g.add(b);
      }
    } else {
      const H = [0, 0.15, 0.7, 1.4][stage];
      if (stage === 1) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), nutMat); n.position.y = 0.05; n.scale.y = 0.8; g.add(n); }
      const t = log(H, 0.04 + stage * 0.015, wood); t.position.y = H / 2 + 0.05; g.add(t);
      for (let i = 0; i < 6; i++) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.22 * stage, 0.7 * stage * 0.6), leaf), a = (i / 6) * Math.PI * 2;
        f.position.set(Math.cos(a) * 0.2 * stage, H + 0.05, Math.sin(a) * 0.2 * stage); f.rotation.set(-1.1, -a + Math.PI / 2, 0, 'YXZ'); g.add(f);
      }
      if (stage === 3) for (let i = 0; i < 3; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), nutMat); n.position.set(Math.cos(i * 2.1) * 0.1, H - 0.08, Math.sin(i * 2.1) * 0.1); g.add(n); }
    }
    return shadowed(g);
  }
  build.garden = function () {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 1.6), soil); box.position.y = 0.11; g.add(box);
    for (const [x, z, w, d] of [[0, 0.8, 1.75, 0.1], [0, -0.8, 1.75, 0.1], [0.8, 0, 0.1, 1.6], [-0.8, 0, 0.1, 1.6]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), planks); b.position.set(x, 0.15, z); g.add(b); }
    for (let i = -2; i <= 2; i++) { const row = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.12), soil); row.position.set(0, 0.24, i * 0.28); g.add(row); }
    const crop = new THREE.Group(); crop.name = 'crop'; crop.position.y = 0.24; g.add(crop);
    let shown = '';
    g.userData.setStage = (cropId, stage) => {
      const key = cropId + ':' + stage; if (key === shown) return; shown = key;
      crop.clear(); crop.add(cropModel(cropId, stage));
    };
    return shadowed(g);
  };
  build.pot = function () {
    const g = new THREE.Group(), r = rng(57);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, st = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), stone); st.position.set(Math.cos(a) * 0.4, 0.06, Math.sin(a) * 0.4); st.rotation.set(r() * 3, r() * 3, 0); g.add(st); }
    for (let i = 0; i < 3; i++) {   // the tripod
      const a = (i / 3) * Math.PI * 2, l = log(1.35, 0.03, wood);
      l.position.set(Math.cos(a) * 0.32, 0.62, Math.sin(a) * 0.32); l.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); g.add(l);
    }
    const prof = [[0.05, 0], [0.24, 0.04], [0.3, 0.18], [0.27, 0.34], [0.22, 0.38], [0.24, 0.41]].map(([x, y]) => new THREE.Vector2(x, y));
    const pot = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), clay); pot.position.y = 0.42; g.add(pot);
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), broth); top.rotation.x = -Math.PI / 2; top.position.y = 0.42 + 0.36; g.add(top);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), fiber); rope.position.y = 1.1; g.add(rope);
    const flames = new THREE.Group(); flames.name = 'flames';
    for (let i = 0; i < 4; i++) {
      const big = i < 2, f = new THREE.Mesh(new THREE.ConeGeometry(big ? 0.11 : 0.07, big ? 0.38 : 0.25, 7, 1, true), big ? flameMat : flameCore);
      f.position.set((r() - 0.5) * 0.12, big ? 0.2 : 0.16, (r() - 0.5) * 0.12); f.userData.phase = r() * 6; f.userData.base = f.scale.clone(); flames.add(f);
    }
    g.add(flames);
    return shadowed(g);
  };

  // ---------- see-through placement preview ----------
  const okMat = new THREE.MeshBasicMaterial({ color: 0x6cff8a, transparent: true, opacity: 0.38, depthWrite: false });
  const badMat = new THREE.MeshBasicMaterial({ color: 0xff5a5a, transparent: true, opacity: 0.38, depthWrite: false });
  function ghost(type) {
    const g = build[type]();
    g.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; m.material = okMat; } });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.05, 40), okMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.name = 'ring';
    g.add(ring);
    g.userData.setOk = ok => g.traverse(m => { if (m.isMesh) m.material = ok ? okMat : badMat; });
    return g;
  }

  // ---------- tools in the hand (attached below the castaway's right hand) ----------
  const tools = {
    stick() { const m = log(1.5, 0.03, wood); m.position.y = -0.2; return m; },
    knife() {
      const g = new THREE.Group();
      const grip = log(0.16, 0.022, fiber); g.add(grip);
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 4), stone); blade.position.y = -0.17; blade.rotation.x = Math.PI; blade.scale.z = 0.35; g.add(blade);
      return g;
    },
    axe() {
      const g = new THREE.Group();
      const handle = log(0.8, 0.03, wood); handle.position.y = -0.2; g.add(handle);
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ map: T.rock, roughness: 0.7, color: 0xc8c2b8 })); head.scale.set(1.7, 0.85, 0.45); head.position.set(0.1, -0.54, 0); g.add(head);
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), fiber); wrap.position.y = -0.5; g.add(wrap);
      return g;
    },
    torch() {
      const g = new THREE.Group();
      const handle = log(0.6, 0.025, wood); handle.position.y = -0.15; g.add(handle);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.16, 8), fiber); head.position.y = -0.5; g.add(head);
      // held upright: the flame burns above the hand (the tool points down the arm, so it is flipped)
      g.rotation.x = Math.PI;
      const flame = new THREE.Group(); flame.name = 'flames'; flame.position.y = -0.62;
      for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(i ? 0.05 : 0.08, i ? 0.22 : 0.32, 7, 1, true), i ? flameCore : flameMat); f.rotation.x = Math.PI; f.position.y = -0.1; f.userData.phase = i * 2; flame.add(f); }
      g.add(flame);
      const tip = new THREE.Object3D(); tip.name = 'tip'; tip.position.y = -0.75; g.add(tip);
      return g;
    },
    spear() {
      const g = new THREE.Group();
      const shaft = log(1.9, 0.025, wood); shaft.position.y = -0.55; g.add(shaft);
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 4), stone); point.position.y = -1.6; point.rotation.x = Math.PI; point.scale.z = 0.4; g.add(point);
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), fiber); wrap.position.y = -1.45; g.add(wrap);
      return g;
    },
    rod() {
      // held forward and up at about 35 degrees, with a named tip for the fishing line
      const g = new THREE.Group(), inner = new THREE.Group(); inner.rotation.x = -1.22; g.add(inner);
      const pole = log(2.2, 0.02, wood); pole.position.y = -1.0; inner.add(pole);
      const tip = new THREE.Object3D(); tip.name = 'tip'; tip.position.y = -2.1; inner.add(tip);
      return g;
    }
  };
  function tool(id) { const m = tools[id] ? tools[id]() : null; if (m) shadowed(m); return m; }

  // ---------- fishing float ----------
  function bobber() {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff3b2f, roughness: 0.5 }));
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
    top.scale.y = 0.8; g.add(top, bottom);
    return g;
  }

  /** Flicker animation for every campfire's flames (and the signal fire's smoke). */
  function animateFire(group, time) {
    const sm = group.getObjectByName('smoke');
    if (sm && sm.visible) sm.children.forEach(p => { const k = p.userData.phase; p.position.y = 3 + ((k * 1.6 + time * 0.8) % 14); p.scale.setScalar(0.8 + p.position.y * 0.05); p.material.opacity = 0.45 * (1 - p.position.y / 18); });
    const f = group.getObjectByName('flames'); if (!f) return;
    f.children.forEach((c, i) => {
      const p = c.userData.phase, k = 0.8 + Math.sin(time * 9 + p) * 0.15 + Math.sin(time * 23 + p * 2) * 0.08;
      c.scale.set(1 + Math.sin(time * 7 + p) * 0.1, k, 1 + Math.cos(time * 8 + p) * 0.1);
      c.rotation.y = time * (i % 2 ? 1.2 : -0.9);
    });
  }

  return { build, ghost, tool, bobber, animateFire };
}
