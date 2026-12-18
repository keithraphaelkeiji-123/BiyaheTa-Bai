// LOST ISLAND: 3D models for things the player builds (campfire, shelter, chest, leaf bed), the see-through
// placement preview, the tools held in the hand, and the fishing float. All made in code.
import * as THREE from '../../vendor/three.module.js';
import { rng } from '../core/noise.js';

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

  /** Flicker animation for every campfire's flames. */
  function animateFire(group, time) {
    const f = group.getObjectByName('flames'); if (!f) return;
    f.children.forEach((c, i) => {
      const p = c.userData.phase, k = 0.8 + Math.sin(time * 9 + p) * 0.15 + Math.sin(time * 23 + p * 2) * 0.08;
      c.scale.set(1 + Math.sin(time * 7 + p) * 0.1, k, 1 + Math.cos(time * 8 + p) * 0.1);
      c.rotation.y = time * (i % 2 ? 1.2 : -0.9);
    });
  }

  return { build, ghost, tool, bobber, animateFire };
}
