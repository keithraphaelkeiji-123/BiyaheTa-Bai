// LOST ISLAND: the dangerous animals in 3D (wild boars, snakes, the shark) and the bag you leave behind on Hard.
// How they behave is in core/danger.js; this file draws them and moves them every frame.
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { SEA } from '../core/island.js';
import { BOAR, SNAKE, boarSpots, snakeSpots, updateBoar, hitBoar, respawnAnimals, updateSnake, snakeOut, createShark, updateShark } from '../core/danger.js';

function part(geo, color, m) {
  const g = (geo.index ? geo.toNonIndexed() : geo).clone();
  if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const tr = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** A wild boar: a heavy dark body with a bristly ridge, a long snout, tusks, and four legs that trot. */
function boarModel(mat) {
  const fur = '#3d2c22', dark = '#21170f', snout = '#6e4b3c', parts = [];
  parts.push(part(new THREE.SphereGeometry(0.5, 16, 12), fur, tr(0, 0.62, 0, 0, 0, 0, 0.62, 0.62, 1)));          // body
  parts.push(part(new THREE.SphereGeometry(0.42, 14, 10), fur, tr(0, 0.7, 0.28, 0, 0, 0, 0.7, 0.78, 0.8)));       // shoulders
  parts.push(part(new THREE.BoxGeometry(0.08, 0.14, 0.9), dark, tr(0, 1.0, 0.05, 0.08, 0, 0)));                       // bristles
  parts.push(part(new THREE.SphereGeometry(0.24, 12, 10), fur, tr(0, 0.66, 0.66, 0.3, 0, 0, 0.85, 0.9, 1.25)));    // head
  parts.push(part(new THREE.CylinderGeometry(0.08, 0.12, 0.28, 10), snout, tr(0, 0.56, 0.92, Math.PI / 2 + 0.25, 0, 0)));
  parts.push(part(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 10), '#3a2620', tr(0, 0.525, 1.06, Math.PI / 2 + 0.25, 0, 0)));
  for (const s of [-1, 1]) {
    parts.push(part(new THREE.ConeGeometry(0.022, 0.13, 6), '#efe6cf', tr(s * 0.08, 0.6, 0.96, -0.6, 0, s * 0.5)));   // tusks
    parts.push(part(new THREE.ConeGeometry(0.06, 0.14, 5), dark, tr(s * 0.14, 0.86, 0.6, -0.4, 0, s * 0.4)));         // ears
    parts.push(part(new THREE.SphereGeometry(0.025, 6, 5), '#0a0705', tr(s * 0.12, 0.74, 0.8)));                        // eyes
  }
  parts.push(part(new THREE.CylinderGeometry(0.015, 0.01, 0.25, 4), dark, tr(0, 0.72, -0.62, -0.5, 0, 0)));         // tail
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeGeometries(parts), mat));
  const legGeo = mergeGeometries([part(new THREE.CylinderGeometry(0.06, 0.045, 0.42, 7), fur, tr(0, -0.21, 0)), part(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 7), '#1a120c', tr(0, -0.42, 0))]);
  const legs = [];
  for (const [x, z] of [[-0.17, 0.32], [0.17, 0.32], [-0.17, -0.34], [0.17, -0.34]]) { const l = new THREE.Mesh(legGeo, mat); l.position.set(x, 0.44, z); g.add(l); legs.push(l); }
  g.userData.legs = legs;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
/** A snake: a curvy tube with dark bands, the head raised a little. */
function snakeGeometry() {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector3(Math.sin(t * Math.PI * 2.4) * 0.18 * (1 - t * 0.4), 0.035 + (t > 0.85 ? (t - 0.85) * 1.4 : 0), (t - 0.6) * 1.5)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, 60, 0.05, 7, false);
  // taper the tail
  const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3);
  const green = new THREE.Color('#141414'), band = new THREE.Color('#e8c22a'), belly = new THREE.Color('#d8c46a');   // a mangrove snake: black with yellow bands
  for (let i = 0; i < n; i++) {
    const seg = Math.floor(i / 8) / 60, c = (Math.floor(seg * 22) % 3 === 0) ? band : green;
    const y = pos.getY(i); const cc = y < 0.025 ? belly : c;
    col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  const head = part(new THREE.SphereGeometry(0.07, 8, 6), '#161616', tr(pts[24].x, pts[24].y, pts[24].z + 0.03, 0, 0, 0, 0.9, 0.6, 1.4));
  return mergeGeometries([g.toNonIndexed(), head]);
}
function finGeometry() {
  const fin = new THREE.BufferGeometry();
  fin.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.35, 0, 0.55, -0.2, 0, 0, -0.35], 3));
  fin.computeVertexNormals();
  return mergeGeometries([part(fin, '#3c4650'), part(new THREE.SphereGeometry(0.4, 10, 6), '#46525c', tr(0, -0.55, 0, 0, 0, 0, 0.55, 0.4, 3.2))]);
}
function sackModel(mat) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeGeometries([
    part(new THREE.SphereGeometry(0.32, 14, 10), '#8a6a40', tr(0, 0.26, 0, 0, 0, 0, 1, 0.85, 0.9)),
    part(new THREE.CylinderGeometry(0.09, 0.14, 0.18, 10), '#7a5c36', tr(0, 0.56, 0)),
    part(new THREE.TorusGeometry(0.1, 0.02, 6, 12), '#c9b27a', tr(0, 0.52, 0, Math.PI / 2, 0, 0))
  ]), mat));
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function createDanger(scene, island, data) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const group = new THREE.Group(); group.name = 'danger'; scene.add(group);
  const L = data.landmarks;
  // no animals at the start beach or the shipwreck: the first minutes are safe
  const avoid = [{ x: L.spawn.x, z: L.spawn.z, r: 45 }, { x: L.wreck.x, z: L.wreck.z, r: 30 }];
  const boars = boarSpots(island, avoid), snakes = snakeSpots(island, avoid);
  const boarViews = boars.map(() => { const m = boarModel(mat); group.add(m); return m; });
  const snakeMesh = new THREE.InstancedMesh(snakeGeometry(), mat, snakes.length); snakeMesh.frustumCulled = false; group.add(snakeMesh);
  const fin = new THREE.Mesh(finGeometry(), mat); fin.scale.setScalar(1.7); fin.visible = false; group.add(fin);
  const sack = sackModel(mat); sack.visible = false; group.add(sack);
  const shark = createShark();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  const api = {
    boars, snakes, shark, group,
    calm: !!globalThis.__LI_CALM,   // tests: no animal attacks (they still draw)
    /** live boar / visible snake within reach of the spear, or null */
    nearestBoar(x, z, reach = BOAR.reach) { let best = null, bd = reach; for (const b of boars) { if (b.dead) continue; const d = Math.hypot(b.x - x, b.z - z); if (d < bd) { bd = d; best = b; } } return best ? { b: best, d: bd } : null; },
    nearestSnake(x, z, night, reach = SNAKE.reach) { let best = null, bd = reach; for (const s of snakes) { if (!snakeOut(s, night)) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } } return best ? { s: best, d: bd } : null; },
    hitBoar(b, player, played) { const r = hitBoar(b, player); if (r === 'dead') { b.back = played + BOAR.regrow; b.deadT = 0; } return r; },
    killSnake(s, played) { s.dead = true; s.back = played + SNAKE.regrow; },
    setDropped(d) { sack.visible = !!d; if (d) sack.position.set(d.x, island.heightAt(d.x, d.z), d.z); },
    /** puts every animal back at home (new game or load) */
    reset() {
      for (const b of boars) Object.assign(b, { dead: false, x: b.home.x, z: b.home.z, state: 'idle', t: 2, speed: 0, hp: BOAR.hp, cool: 0 });
      for (const s of snakes) Object.assign(s, { dead: false, gone: 0, warned: false });
      Object.assign(shark, createShark()); fin.visible = false;
    },
    /**
     * ctx = { player, torch, night, safe: [{x, z}], played, d (difficulty), under, active (playing, not paused) }.
     * Returns a list of events: { who: 'boar'|'snake'|'shark', what, b|s }.
     */
    update(dt, time, ctx) {
      const out = [], { player } = ctx;
      const active = ctx.active && !ctx.under && !api.calm;
      respawnAnimals(boars, ctx.played, BOAR.hp); respawnAnimals(snakes, ctx.played);
      boars.forEach((b, i) => {
        const v = boarViews[i], far = Math.hypot(b.x - player.x, b.z - player.z) > 110;
        // a dead boar lies on its side for a little while
        if (b.dead) { b.deadT = (b.deadT || 0) + dt; v.visible = b.deadT < 25 && !far && !ctx.under; v.rotation.z = Math.PI / 2 * Math.min(1, b.deadT * 3); v.position.y = island.heightAt(b.x, b.z) + 0.35 * Math.min(1, b.deadT * 3); return; }
        v.visible = !far && !ctx.under; v.rotation.z = 0;
        if (far) return;
        if (active) { const e = updateBoar(b, { player, dt, island, torch: ctx.torch, safe: ctx.safe, d: ctx.d }); if (e) out.push({ who: 'boar', what: e, b }); }
        v.position.set(b.x, island.heightAt(b.x, b.z), b.z); v.rotation.y = b.yaw;
        b.phase = (b.phase || 0) + b.speed * dt * 3.2;
        const swing = Math.min(0.7, b.speed * 0.18) * Math.sin(b.phase);
        v.userData.legs.forEach((l, k) => { l.rotation.x = (k === 0 || k === 3 ? swing : -swing); });
        // scraping the ground before a charge, head down while charging
        v.children[0].rotation.x = b.state === 'alert' ? Math.sin(time * 18) * 0.05 : b.state === 'charge' ? 0.08 : 0;
        v.position.y += b.speed > 3 ? Math.abs(Math.sin(b.phase)) * 0.06 : 0;
      });
      // snakes: only out at night
      snakes.forEach((s, i) => {
        const out_ = snakeOut(s, ctx.night) && !ctx.under && Math.hypot(s.x - player.x, s.z - player.z) < 60;
        if (active) { const e = updateSnake(s, { player, dt, torch: ctx.torch, night: ctx.night, safe: ctx.safe }); if (e) out.push({ who: 'snake', what: e, s }); }
        if (!out_) { snakeMesh.setMatrixAt(i, ZERO); return; }
        const wig = Math.sin(time * 3 + i) * 0.08;
        snakeMesh.setMatrixAt(i, M.compose(P.set(s.x, island.heightAt(s.x, s.z), s.z), Q.setFromEuler(E.set(0, s.yaw + wig, 0)), S.setScalar(1.3)));
      });
      snakeMesh.instanceMatrix.needsUpdate = true;
      // the shark: only in deep sea water
      const depth = island.inLake(player.x, player.z) ? 0 : Math.max(0, SEA - island.heightAt(player.x, player.z));
      if (active) { const e = updateShark(shark, { player, depth, dt }); if (e) out.push({ who: 'shark', what: e }); }
      fin.visible = shark.state === 'circling' && !ctx.under;
      if (fin.visible) {
        const x = player.x + Math.cos(shark.a) * shark.r, z = player.z + Math.sin(shark.a) * shark.r;
        fin.position.set(x, SEA + Math.sin(time * 2) * 0.04, z); fin.rotation.y = Math.atan2(-Math.sin(shark.a), Math.cos(shark.a));
      }
      return out;
    }
  };
  return api;
}
