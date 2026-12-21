// LOST ISLAND: stage 6 in 3D. The stone slab in the temple floor that slides aside to show a stairway; the chamber
// deep below (stone walls with glowing veins, a stairway up, Tomás's backpack) and the heart of the island: a
// floating crystal in a stone ring that pulses blue until the idol puts it to sleep. Also the radio parts (an
// antenna in the summit cairn, a battery in the cave), five coin pouches hidden around the coast, and the ship that
// comes to rescue you.
import * as THREE from '../../vendor/three.module.js';
import { rng } from '../core/noise.js';
import { LOOT, STAIRS, CHAMBER, HEART } from '../core/places.js';

export function createBeneath(scene, island, T, quality, landmarks) {
  const shadows = quality.shadows > 0, r = rng(6060);
  const root = new THREE.Group(); root.name = 'beneath'; scene.add(root);
  const stone = new THREE.MeshStandardMaterial({ map: T.rock, color: 0xb8bcae, roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 1 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.4, metalness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffcf4a, metalness: 0.9, roughness: 0.3, emissive: 0x3a2400 });
  const H = (x, z) => island.heightAt(x, z);
  const shade = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = shadows; m.receiveShadow = true; } }); return o; };

  // ---------- the stairway in the temple floor ----------
  const top = STAIRS.top, ty = H(top.x, top.z);
  const pit = new THREE.Group(); pit.position.set(top.x, ty, top.z); root.add(pit);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), dark); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.05; pit.add(hole);
  for (let k = 0; k < 4; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.42), stone); st.position.set(0, -0.15 - k * 0.32, 0.8 - k * 0.42); pit.add(st); }
  const slab = shade(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 2.35), stone)); slab.position.set(top.x, ty + 0.1, top.z); root.add(slab);
  pit.visible = false;

  // ---------- the chamber ----------
  const C = CHAMBER, fy = C.floor;
  const veinTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#4fd8ff'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 70; y += (r() - 0.3) * 50; g.lineTo(x, y); } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return t;
  })();
  const wallMat = new THREE.MeshStandardMaterial({ map: T.rock, color: 0x8c8f88, roughness: 1, side: THREE.BackSide, emissive: 0x39c8ff, emissiveMap: veinTex, emissiveIntensity: 1.2 });
  const room = new THREE.Mesh(new THREE.BoxGeometry(C.w + 0.6, C.height, C.d + 0.6), wallMat);
  room.position.set(C.x, fy + C.height / 2 - 0.02, C.z); root.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(C.w, C.d, 6, 8), new THREE.MeshStandardMaterial({ map: T.rock, color: 0x9a9c92, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(C.x, fy + 0.01, C.z); floor.receiveShadow = true; root.add(floor);
  // pillars along the walls
  for (const sx of [-1, 1]) for (let k = -1; k <= 1; k++) { const p = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, C.height, 10), stone)); p.position.set(C.x + sx * (C.w / 2 - 0.8), fy + C.height / 2, C.z + k * 5); root.add(p); }
  // the stairway up at the south end, rising into the dark
  const wallZ = C.z + C.d / 2;
  for (let k = 0; k < 8; k++) { const step = shade(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32 * (k + 1), 0.2), stone)); step.position.set(STAIRS.bottom.x, fy + 0.16 * (k + 1), wallZ - 1.5 + k * 0.19); root.add(step); }
  const doorway = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.4), dark); doorway.position.set(STAIRS.bottom.x, fy + 2.6 + 1.2, wallZ - 0.02); doorway.rotation.y = Math.PI; root.add(doorway);
  // the heart: a crystal floating in a ring of stone, pulsing blue
  const heartMat = new THREE.MeshStandardMaterial({ color: 0x163a52, emissive: 0x39d4ff, emissiveIntensity: 2.4, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.92 });
  const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 1), heartMat); crystal.position.set(HEART.x, fy + 2.6, HEART.z); root.add(crystal);
  const ringM = shade(new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.22, 10, 40), stone)); ringM.position.copy(crystal.position); root.add(ringM);
  const base = shade(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.6, 16), stone)); base.position.set(HEART.x, fy + 0.3, HEART.z); root.add(base);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshBasicMaterial({ color: 0x39c8ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.copy(crystal.position); root.add(halo);
  // the socket in front of it, and the idol when it is placed
  const sk = HEART.socket;
  const pedestal = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 1.0, 8), stone)); pedestal.position.set(sk.x, fy + 0.5, sk.z); root.add(pedestal);
  const idolMat = new THREE.MeshStandardMaterial({ color: 0x2a323c, roughness: 0.35, emissive: 0x2fb8ff, emissiveIntensity: 0.6 });
  const idol = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 4, 10), idolMat); idol.position.set(sk.x, fy + 1.2, sk.z); idol.visible = false; root.add(idol);
  // Tomás's backpack (the radio valve) by the east wall
  const L = LOOT;
  const pack = new THREE.Group();
  { const b = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.28), new THREE.MeshStandardMaterial({ color: 0x55603a, roughness: 1 })); b.position.y = 0.27; pack.add(b);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.06, 0.3), leather); flap.position.y = 0.56; flap.name = 'lid'; pack.add(flap);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x8c3b2a })); roll.rotation.z = Math.PI / 2; roll.position.set(0, 0.62, 0); pack.add(roll);
    const v = L['valve-heart']; pack.position.set(v.x, fy, v.z); pack.rotation.y = -0.6; root.add(shade(pack)); }

  // ---------- radio parts and coin pouches on the surface ----------
  const loot = {};
  { const a = L['antenna-summit'], y = H(a.x, a.z), g = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 1.5, 6), metal); rod.position.y = 0.75; rod.rotation.z = 0.25; g.add(rod);
    const bx = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.08), metal); bx.position.y = 0.05; g.add(bx);
    g.position.set(a.x, y, a.z); root.add(shade(g)); loot['antenna-summit'] = g; }
  { const a = L['battery-cave'], y = H(a.x, a.z), g = new THREE.Group();
    const bx = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.2), new THREE.MeshStandardMaterial({ color: 0x2c3a2c, roughness: 0.8 })); bx.position.y = 0.12; g.add(bx);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.26), new THREE.MeshStandardMaterial({ color: 0x8a7a50, roughness: 1 })); cloth.position.y = 0.26; g.add(cloth);
    g.position.set(a.x, y, a.z); g.rotation.y = 0.4; root.add(shade(g)); loot['battery-cave'] = g; }
  for (const [id, p] of Object.entries(L)) if (p.pouch) {
    const y = H(p.x, p.z), g = new THREE.Group();
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), leather); sack.scale.set(1, 0.8, 1); sack.position.y = 0.12; g.add(sack);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.08, 8), leather); neck.position.y = 0.27; g.add(neck);
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 12), gold); c.position.set(0.18 + k * 0.05, 0.01 + k * 0.009, 0.05); g.add(c); }
    g.position.set(p.x, y, p.z); g.rotation.y = r() * 6; root.add(shade(g)); loot[id] = g;
  }
  loot['valve-heart'] = pack;

  // ---------- the rescue ship ----------
  const ship = new THREE.Group();
  { const hullShape = new THREE.Shape(); hullShape.moveTo(-7, 0); hullShape.lineTo(6, 0); hullShape.lineTo(9, 2.2); hullShape.lineTo(-7.5, 2.2); hullShape.closePath();
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 4.2, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x1d3a5a, roughness: 0.6 }));
    hull.position.set(0, -1.2, -2.1); ship.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.3, 4.3), new THREE.MeshStandardMaterial({ color: 0xc0392b })); stripe.position.set(0.5, 0.75, 0); ship.add(stripe);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(15, 0.2, 4.1), new THREE.MeshStandardMaterial({ color: 0x9a8a70 })); deck.position.set(0.5, 1.05, 0); ship.add(deck);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.6, 3.4), new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 })); cabin.position.set(-3, 2.4, 0); ship.add(cabin);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 3.6), new THREE.MeshStandardMaterial({ color: 0xf2f2ee })); bridge.position.set(-3.2, 4.3, 0); ship.add(bridge);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 3.2), new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.1, metalness: 0.5 })); glass.position.set(-1.65, 4.35, 0); ship.add(glass);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 6), metal); mast.position.set(-3.5, 7.3, 0); ship.add(mast);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffeeaa })); lamp.position.set(-3.5, 9.8, 0); ship.add(lamp); }
  shade(ship); ship.visible = false; root.add(ship);
  const S0 = new THREE.Vector3(landmarks.spawn.x + 60, 0, 760), S1 = new THREE.Vector3(landmarks.spawn.x + 22, 0, 262);

  // ---------- changes ----------
  const st = { stairs: 0, stairsT: 0, sleep: 0, sleepT: 0, ship: 0 };
  return {
    setStairs(open, instant) { st.stairsT = open ? 1 : 0; if (instant) st.stairs = st.stairsT; pit.visible = open; },
    setHeart(asleep, instant) { st.sleepT = asleep ? 1 : 0; if (instant) st.sleep = st.sleepT; idol.visible = asleep; },
    setShip(p) { st.ship = p; ship.visible = p > 0; },
    setLooted(id, done) { if (loot[id]) { if (id === 'valve-heart') pack.getObjectByName('lid').rotation.x = done ? -1.2 : 0; else loot[id].visible = !done; } },
    update(dt, time) {
      const ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
      st.stairs = ease(st.stairs, st.stairsT, 1.2);
      slab.position.x = top.x + st.stairs * 1.6; slab.position.y = ty + 0.1 - st.stairs * 0.05;
      st.sleep = ease(st.sleep, st.sleepT, 0.6);
      const pulse = 0.75 + Math.sin(time * 2.4) * 0.25;
      heartMat.emissiveIntensity = (2.4 * pulse) * (1 - st.sleep) + 0.25 * st.sleep;
      heartMat.emissive.setRGB(0.22 - st.sleep * 0.1, 0.83 - st.sleep * 0.6, 1 - st.sleep * 0.7);
      halo.material.opacity = 0.12 * (1 - st.sleep) * pulse;
      wallMat.emissiveIntensity = 1.2 * (1 - st.sleep * 0.85) * (0.8 + pulse * 0.2);
      crystal.rotation.y += dt * 0.4 * (1 - st.sleep); crystal.rotation.x += dt * 0.15 * (1 - st.sleep);
      crystal.position.y = fy + 2.6 + Math.sin(time * 1.1) * 0.12 * (1 - st.sleep) - st.sleep * 0.9;
      idolMat.emissiveIntensity = 0.5 + st.sleep * 0.4;
      if (ship.visible) {
        const k = st.ship * st.ship * (3 - 2 * st.ship);
        ship.position.lerpVectors(S0, S1, k); ship.position.y = Math.sin(time * 0.9) * 0.15 - 0.2;
        ship.rotation.y = Math.atan2(S1.x - S0.x, S1.z - S0.z) - Math.PI / 2 + (k > 0.98 ? 0.6 : 0);
        ship.rotation.z = Math.sin(time * 0.7) * 0.02;
      }
    }
  };
}
