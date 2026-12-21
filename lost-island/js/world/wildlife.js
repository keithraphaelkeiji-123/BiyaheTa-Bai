// LOST ISLAND: the animals (stage 5), drawn with a handful of instanced meshes so they cost little:
// - crabs on the beach (catchable: see core/wildlife.js for how they behave)
// - seagulls gliding and flapping over the coast in the daytime
// - small fish in schools in the lake and the shallows
// - butterflies over the bushes on fine days
// - fireflies in the jungle at night
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { rng } from '../core/noise.js';
import { LAKE } from '../core/island.js';
import { crabSpots, updateCrab, CRAB } from '../core/wildlife.js';
import { glowTexture } from './textures.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), E = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const W = new THREE.Matrix4();

function part(geo, color, transform) {
  const g = (geo.index ? geo.toNonIndexed() : geo).clone();
  if (transform) g.applyMatrix4(transform);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const tr = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

function crabGeometry() {
  const shell = '#c8542a', dark = '#7a2a12', parts = [];
  parts.push(part(new THREE.SphereGeometry(0.11, 12, 8), shell, tr(0, 0.07, 0, 0, 0, 0, 1, 0.45, 0.8)));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) parts.push(part(new THREE.CylinderGeometry(0.008, 0.006, 0.12, 4), dark, tr(s * 0.12, 0.04, -0.04 + i * 0.045, 0, 0, s * 1.1)));
    parts.push(part(new THREE.CylinderGeometry(0.01, 0.012, 0.09, 5), dark, tr(s * 0.08, 0.06, 0.1, 0.9, 0, -s * 0.5)));
    parts.push(part(new THREE.SphereGeometry(0.035, 8, 6), shell, tr(s * 0.11, 0.07, 0.15, 0, 0, 0, 0.8, 0.6, 1.2)));
    parts.push(part(new THREE.SphereGeometry(0.012, 6, 4), '#111111', tr(s * 0.03, 0.12, 0.07)));
  }
  return mergeGeometries(parts);
}
function gullGeometry() {
  const body = [part(new THREE.SphereGeometry(0.12, 10, 7), '#f2f2ee', tr(0, 0, 0, 0, 0, 0, 0.8, 0.8, 2.2)),
    part(new THREE.SphereGeometry(0.08, 8, 6), '#f6f6f2', tr(0, 0.05, 0.26)),
    part(new THREE.ConeGeometry(0.025, 0.09, 6), '#e6b020', tr(0, 0.04, 0.36, Math.PI / 2, 0, 0)),
    part(new THREE.ConeGeometry(0.07, 0.16, 4), '#d8d8d4', tr(0, 0, -0.3, -Math.PI / 2, 0, 0, 1, 1, 0.3))];
  const wing = new THREE.BufferGeometry();
  // a swept wing from the shoulder (x = 0) to the tip (x = 0.6), grey on top with a dark tip
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.1, 0.62, 0, -0.08, 0, 0, -0.12, 0.62, 0, -0.08, 0.62, 0, -0.08], 3));
  const wingGeo = part(wing, '#cfd2d4');
  const cols = wingGeo.attributes.color; cols.setXYZ(1, 0.15, 0.15, 0.16); cols.setXYZ(3, 0.15, 0.15, 0.16);
  wingGeo.setIndex([0, 1, 2]); wingGeo.computeVertexNormals();
  return { body: mergeGeometries(body), wing: wingGeo.toNonIndexed() };
}
function fishGeometry() {
  return mergeGeometries([part(new THREE.SphereGeometry(0.06, 8, 6), '#9fb8c0', tr(0, 0, 0, 0, 0, 0, 0.45, 0.7, 2)),
    part(new THREE.ConeGeometry(0.05, 0.08, 4), '#7d97a0', tr(0, 0, -0.15, -Math.PI / 2, 0, Math.PI / 4, 0.3, 1, 1))]);
}

export function createWildlife(scene, island, data, quality) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  const group = new THREE.Group(); group.name = 'wildlife'; scene.add(group);
  const r = rng(808);
  const mk = (geo, n, shadow = false) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = shadow; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; };

  // ---- crabs ----
  const crabs = crabSpots(island);
  const crabMesh = mk(crabGeometry(), crabs.length, quality.shadows > 0);

  // ---- seagulls: circling over the coast in a few flocks ----
  const coast = [];
  for (let k = 0; coast.length < 4 && k < 400; k++) { const a = r() * Math.PI * 2, x = Math.cos(a) * 185, z = Math.sin(a) * 185; if (Math.abs(island.heightAt(x, z)) < 4) coast.push({ x, z }); }
  coast.push({ x: data.landmarks.wreck.x, z: data.landmarks.wreck.z });   // gulls always over the shipwreck
  const gulls = [];
  for (let i = 0; i < 14; i++) { const c = coast[i % coast.length]; gulls.push({ c, r: 8 + r() * 18, h: 10 + r() * 14, a: r() * 6.28, v: (0.25 + r() * 0.2) * (r() < 0.5 ? 1 : -1), ph: r() * 6.28 }); }
  const g = gullGeometry();
  const gullBody = mk(g.body, gulls.length), wingL = mk(g.wing, gulls.length), wingR = mk(g.wing, gulls.length);

  // ---- fish: schools in the lake and in the shallows near the start ----
  const schools = [{ x: LAKE.x + 6, z: LAKE.z + 8, y: LAKE.level - 0.7, r: 5 }, { x: LAKE.x - 8, z: LAKE.z - 6, y: LAKE.level - 0.9, r: 6 }];
  { const s = data.landmarks.spawn; for (let d = 6; d < 60; d += 1) { const x = s.x + 8, z = s.z + d, h = island.heightAt(x, z); if (h < -1.4) { schools.push({ x, z, y: -0.8, r: 4 }); break; } } }
  const fish = [];
  schools.forEach((sc, k) => { for (let i = 0; i < 9; i++) fish.push({ sc, a: r() * 6.28, off: (r() - 0.5) * 1.6, dy: (r() - 0.5) * 0.4, v: 0.35 + r() * 0.15, k }); });
  const fishMesh = mk(fishGeometry(), fish.length);

  // ---- butterflies: around bushes near where you are ----
  const flyGeo = (() => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.07, 0, 0.05, 0.09, 0, -0.03, 0, 0, 0, 0.09, 0, -0.03, 0.04, 0, -0.08], 3)); q.computeVertexNormals(); return q; })();
  const butterflies = [];
  const flyColors = ['#ffb347', '#6ec8ff', '#ffe066', '#ff7eb6', '#ffffff'];
  for (let i = 0; i < 16; i++) butterflies.push({ a: r() * 6.28, ph: r() * 6.28, col: new THREE.Color(flyColors[i % flyColors.length]), anchor: null });
  const flyMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  const flyL = new THREE.InstancedMesh(flyGeo, flyMat, butterflies.length), flyR = new THREE.InstancedMesh(flyGeo, flyMat, butterflies.length);
  for (const m of [flyL, flyR]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); butterflies.forEach((b, i) => m.setColorAt(i, b.col)); group.add(m); }

  // ---- fireflies: glowing points near the plants around you at night ----
  const FF = 70, ffPos = new Float32Array(FF * 3), ffBase = [];
  for (let i = 0; i < FF; i++) ffBase.push({ x: 0, z: 0, y: 0, ph: r() * 6.28, sp: 0.5 + r() });
  const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ size: 0.7, map: glowTexture(), color: 0xd8ff7a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const fireflies = new THREE.Points(ffGeo, ffMat); fireflies.frustumCulled = false; group.add(fireflies);
  let ffCentre = null;
  const plants = [...data.bushes, ...data.ferns].filter(p => p.scale > 0 && p.y > 2.5);
  function placeAround(x, z, list, n, radius, setter) {
    const near = plants.filter(p => Math.abs(p.x - x) < radius && Math.abs(p.z - z) < radius);
    for (let i = 0; i < n; i++) { const p = near.length ? near[Math.floor(r() * near.length)] : { x: x + (r() - 0.5) * radius, z: z + (r() - 0.5) * radius, y: island.heightAt(x, z) }; setter(list[i], p); }
  }

  let flyCentre = null;
  return {
    crabs, group,
    /** the nearest crab you can reach to catch, or null */
    nearestCrab(x, z, reach = CRAB.catch + 0.25) { let best = null, bd = reach; for (const c of crabs) { if (c.caught) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = c; } } return best ? { c: best, d: bd } : null; },
    catchCrab(c, played) { c.caught = true; c.back = played + CRAB.regrow; },
    /** env: { player, day (0..1), night (0..1), rain (0..1), played (seconds) } */
    update(dt, time, env) {
      const { player } = env;
      // crabs
      crabs.forEach((c, i) => {
        if (c.caught && env.played >= c.back) { c.caught = false; c.x = c.home.x; c.z = c.home.z; c.state = 'idle'; }
        if (c.caught || Math.hypot(c.x - player.x, c.z - player.z) > 90) { crabMesh.setMatrixAt(i, c.caught ? ZERO : M.compose(P.set(c.x, island.heightAt(c.x, c.z), c.z), Q.setFromEuler(E.set(0, c.yaw, 0)), Sc.setScalar(1))); return; }
        updateCrab(c, player, dt, island);
        const bob = c.speed > 0.1 ? Math.abs(Math.sin(time * 30)) * 0.01 : 0;
        crabMesh.setMatrixAt(i, M.compose(P.set(c.x, island.heightAt(c.x, c.z) + bob, c.z), Q.setFromEuler(E.set(0, c.yaw, Math.sin(time * 25) * c.speed * 0.05)), Sc.setScalar(1.3)));
      });
      crabMesh.instanceMatrix.needsUpdate = true;

      // seagulls (daytime, not in storms)
      const gullsOn = env.day > 0.3 && env.rain < 0.6;
      gulls.forEach((b, i) => {
        if (!gullsOn) { for (const m of [gullBody, wingL, wingR]) m.setMatrixAt(i, ZERO); return; }
        b.a += b.v * dt * 0.5;
        const x = b.c.x + Math.cos(b.a) * b.r, z = b.c.z + Math.sin(b.a) * b.r, y = b.h + Math.sin(time * 0.3 + b.ph) * 1.5;
        const yaw = Math.atan2(-Math.sin(b.a) * Math.sign(b.v), Math.cos(b.a) * Math.sign(b.v));
        const flap = Math.sin(time * 7 + b.ph) * (Math.sin(time * 0.5 + b.ph) > 0.2 ? 0.6 : 0.08);   // flap, then glide
        M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw, -b.v * 0.6)), Sc.setScalar(1.4));
        gullBody.setMatrixAt(i, M);
        wingL.setMatrixAt(i, W.copy(M).multiply(tr(0.06, 0.02, 0, 0, 0, flap)));
        wingR.setMatrixAt(i, W.copy(M).multiply(tr(-0.06, 0.02, 0, 0, Math.PI, -flap).multiply(new THREE.Matrix4().makeScale(1, 1, -1))));
      });
      for (const m of [gullBody, wingL, wingR]) m.instanceMatrix.needsUpdate = true;

      // fish swim in loose circles
      fish.forEach((f, i) => {
        f.a += f.v * dt * (1 + 0.3 * Math.sin(time + f.k));
        const rr = f.sc.r + f.off, x = f.sc.x + Math.cos(f.a) * rr, z = f.sc.z + Math.sin(f.a) * rr;
        const yaw = Math.atan2(-Math.sin(f.a), Math.cos(f.a)) + Math.sin(time * 6 + f.a * 5) * 0.15;
        fishMesh.setMatrixAt(i, M.compose(P.set(x, f.sc.y + f.dy, z), Q.setFromEuler(E.set(0, yaw, 0)), Sc.setScalar(1.6)));
      });
      fishMesh.instanceMatrix.needsUpdate = true;

      // butterflies: fine days only, around the bushes near you
      const flyOn = env.day > 0.6 && env.rain < 0.15;
      if (flyOn && (!flyCentre || Math.hypot(flyCentre.x - player.x, flyCentre.z - player.z) > 25)) {
        flyCentre = { x: player.x, z: player.z };
        placeAround(player.x, player.z, butterflies, butterflies.length, 30, (b, p) => { b.anchor = { x: p.x, z: p.z, y: p.y + 0.8 }; });
      }
      butterflies.forEach((b, i) => {
        if (!flyOn || !b.anchor) { flyL.setMatrixAt(i, ZERO); flyR.setMatrixAt(i, ZERO); return; }
        b.a += dt * 0.8;
        const x = b.anchor.x + Math.cos(b.a) * 1.2 + Math.sin(time * 1.3 + b.ph) * 0.5, z = b.anchor.z + Math.sin(b.a * 1.3) * 1.2, y = b.anchor.y + Math.sin(time * 2 + b.ph) * 0.35;
        const flap = Math.sin(time * 18 + b.ph) * 1.1;
        M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, b.a * 2, 0)), Sc.setScalar(1.5));
        flyL.setMatrixAt(i, W.copy(M).multiply(tr(0, 0, 0, 0, 0, flap)));
        flyR.setMatrixAt(i, W.copy(M).multiply(tr(0, 0, 0, 0, Math.PI, flap)));
      });
      flyL.instanceMatrix.needsUpdate = flyR.instanceMatrix.needsUpdate = true;

      // fireflies: at night, not in heavy rain
      const ffOn = env.night * (1 - env.rain);
      ffMat.opacity = Math.min(1, ffOn * 1.4);
      fireflies.visible = ffOn > 0.02;
      if (fireflies.visible) {
        if (!ffCentre || Math.hypot(ffCentre.x - player.x, ffCentre.z - player.z) > 20) {
          ffCentre = { x: player.x, z: player.z };
          placeAround(player.x, player.z, ffBase, FF, 28, (f, p) => { f.x = p.x + (r() - 0.5) * 2; f.z = p.z + (r() - 0.5) * 2; f.y = p.y + 0.4 + r() * 1.5; });
        }
        ffBase.forEach((f, i) => {
          const t = time * f.sp + f.ph;
          ffPos[i * 3] = f.x + Math.sin(t * 0.7) * 0.8; ffPos[i * 3 + 1] = f.y + Math.sin(t * 1.1) * 0.4; ffPos[i * 3 + 2] = f.z + Math.cos(t * 0.6) * 0.8;
        });
        ffGeo.attributes.position.needsUpdate = true;
      }
    }
  };
}
