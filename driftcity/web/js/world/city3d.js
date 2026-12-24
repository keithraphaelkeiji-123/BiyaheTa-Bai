// DRIFT CITY: the city in 3D, built from the plan in core/city.js. For speed on phones, everything of one kind
// is merged into one mesh (all roads, all sidewalks, all buildings of a style...) and repeated objects (lamp
// posts, trees, traffic lights) are drawn as instances. Building fronts use textures sized in metres, so windows
// and floors have the same size on every building.
import * as THREE from '../../vendor/three.module.js';
import { BLOCK, ROAD, WALK, N, HALF, CURB, LANE, PITCH, roadAt } from '../core/city.js';
import { surface, nightRoad } from './materials.js';
import { signalPhase, signalFor } from '../core/signals.js';
import { rng } from '../core/rng.js';
import { shopInteriors, roomInteriors, SHOP_W, SHOP_H, SHOP_COUNT } from './shops.js';

/** collects quads into one geometry (position, normal, uv, colour) */
function builder() {
  const pos = [], nor = [], uv = [], col = [];
  const api = {
    /** quad a-b-c-d (counter-clockwise seen from the front), uvs as [u,v] x4, colour [r,g,b] */
    quad(a, b, c, d, uvs, color = [1, 1, 1]) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (const [p, t] of [[a, uvs[0]], [b, uvs[1]], [c, uvs[2]], [a, uvs[0]], [c, uvs[2]], [d, uvs[3]]]) {
        pos.push(p[0], p[1], p[2]); nor.push(nx, ny, nz); uv.push(t[0], t[1]); col.push(color[0], color[1], color[2]);
      }
    },
    /** a vertical wall from (x0,z0) to (x1,z1), outside on the right-hand... normal = (-dz, dx); u in metres / su */
    wall(x0, z0, x1, z1, y0, y1, su, sv, color, u0 = 0, v0 = 0) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      api.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0],
        [[u0, v0], [u0 + len / su, v0], [u0 + len / su, v0 + (y1 - y0) / sv], [u0, v0 + (y1 - y0) / sv]], color);
    },
    /** a flat top (facing up) over a rectangle, uv = world position / s */
    top(x0, z0, x1, z1, y, s, color) {
      api.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [[x0 / s, z1 / s], [x1 / s, z1 / s], [x1 / s, z0 / s], [x0 / s, z0 / s]], color);
    },
    /** a box with all four walls and a top */
    box(x0, z0, x1, z1, y0, y1, s, color, bottom = false) {
      api.wall(x1, z0, x0, z0, y0, y1, s, s, color); api.wall(x0, z0, x0, z1, y0, y1, s, s, color);
      api.wall(x0, z1, x1, z1, y0, y1, s, s, color); api.wall(x1, z1, x1, z0, y0, y1, s, s, color);
      api.top(x0, z0, x1, z1, y1, s, color);
      if (bottom) api.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [[0, 0], [1, 0], [1, 1], [0, 1]], color);
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeBoundingSphere();
      return g;
    },
    get empty() { return pos.length === 0; }
  };
  return api;
}

export function buildCity(scene, city, T, quality) {
  const rand = rng(31);
  const group = new THREE.Group(); group.name = 'city'; scene.add(group);
  const shadows = quality >= 1;
  const add = (geo, mat, cast = false, receive = true) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast && shadows; m.receiveShadow = receive && shadows; m.matrixAutoUpdate = false; group.add(m); return m;
  };
  const std = o => surface(quality, o);

  // ---- the ground: asphalt for the whole city, plain ground beyond the walls ----
  const asphalt = std({ map: T.asphalt, roughnessMap: T.asphaltRough, roughness: 1, color: '#ffffff' });
  if (T.asphaltNormal && quality >= 1) { asphalt.normalMap = T.asphaltNormal; asphalt.normalScale.set(0.7, 0.7); T.asphaltNormal.repeat.set((2 * HALF + 12) / 8, (2 * HALF + 12) / 8); }
  asphalt.userData.wet = 1;   // the wet-road reflections are added to this (world/wet.js)
  T.asphalt.repeat.set((2 * HALF + 12) / 8, (2 * HALF + 12) / 8); T.asphaltRough.repeat.copy(T.asphalt.repeat);
  const ground = add(new THREE.PlaneGeometry(2 * HALF + 12, 2 * HALF + 12, 16, 16).rotateX(-Math.PI / 2), asphalt);
  ground.name = 'road';
  if (!city.out) {   // (with the outskirts, their grass covers the ground beyond the city)
    const outer = add(new THREE.RingGeometry(HALF + 5, 3000, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), std({ color: '#6f6a60', roughness: 1 }), false, false);
    outer.position.y = -0.02; outer.updateMatrix();
  }

  // ---- road markings: double yellow centre lines, dashed white lane lines, stop lines, zebra crossings ----
  const white = builder(), yellow = builder();
  const Y = 0.012, w = [1, 1, 1];
  const stripe = (b, x0, z0, x1, z1) => b.top(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), Y, 4, w);
  for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) {
    const c = roadAt(i), s0 = roadAt(j) + ROAD / 2, s1 = roadAt(j + 1) - ROAD / 2;
    for (const vertical of [true, false]) {
      // a stripe along the road, given across-offset a0..a1 and along s0..s1
      const S = (b, a0, a1, t0, t1) => vertical ? stripe(b, c + a0, t0, c + a1, t1) : stripe(b, t0, c + a0, t1, c + a1);
      const cw0 = s0 + 1, cw1 = s1 - 1;   // where the crossings begin
      S(yellow, -0.22, -0.1, cw0 + 4, cw1 - 4); S(yellow, 0.1, 0.22, cw0 + 4, cw1 - 4);
      for (const off of [-LANE, LANE]) for (let t = cw0 + 6; t < cw1 - 7; t += 9) S(white, off - 0.06, off + 0.06, t, t + 3);
      // edge lines
      for (const off of [-(ROAD / 2 - 0.5), ROAD / 2 - 0.5]) S(white, off - 0.06, off + 0.06, cw0 + 4, cw1 - 4);
      // stop lines (right-hand traffic: the lanes arriving at each end) and zebra crossings
      S(white, -ROAD / 2 + 0.6, -0.3, cw1 - 4.3, cw1 - 3.8);
      S(white, 0.3, ROAD / 2 - 0.6, cw0 + 3.8, cw0 + 4.3);
      for (const [t0, t1] of [[cw0, cw0 + 3], [cw1 - 3, cw1]]) for (let a = -ROAD / 2 + 0.9; a < ROAD / 2 - 0.9; a += 1.1) S(white, a, a + 0.55, t0, t1);
    }
  }
  // the drift lot: parking bays and two big practice circles
  const lot = city.blocks.find(b => b.kind === 'lot');
  if (lot) {
    for (let k = 0; k <= 8; k++) { const x = lot.x0 + 8 - 1.35 + k * 2.7 * 1.9; stripe(white, x - 0.06, lot.z1 - 8, x + 0.06, lot.z1 - 2.4); }
    stripe(white, lot.x0 + 6.6, lot.z1 - 8.06, lot.x0 + 6.6 + 8 * 2.7 * 1.9, lot.z1 - 7.94);
    for (let k = 0; k <= 3; k++) { const z = lot.z0 + 9 + k * 6; stripe(white, lot.x1 - 8, z - 0.06, lot.x1 - 2.4, z + 0.06); }
    const ring = (cx, cz, r, wdt) => {
      const g = new THREE.RingGeometry(r - wdt, r, 64).rotateX(-Math.PI / 2); g.translate(cx, Y, cz); return g;
    };
    const lotMarks = new THREE.Mesh(mergeSimple([ring(lot.x0 + 22, lot.z0 + 24, 9, 0.25), ring(lot.x0 + 22, lot.z0 + 24, 3, 0.2)]),
      std({ color: '#f4f1e8', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    lotMarks.receiveShadow = shadows; group.add(lotMarks);
  }
  const markMat = c => std({ color: c, roughness: 0.75, vertexColors: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  add(white.geometry(), markMat('#ecebe6'));
  add(yellow.geometry(), markMat('#e2b33a'));

  // ---- sidewalks, kerbs, park grass, plaza paving ----
  const walk = builder(), kerb = builder(), grass = builder(), paving = builder();
  for (const b of city.blocks) {
    if (b.kind === 'lot') continue;
    const top = b.kind === 'plaza' ? paving : walk;
    if (b.kind === 'park') {
      walk.top(b.x0, b.z0, b.x1, b.z0 + WALK, CURB, 6, w); walk.top(b.x0, b.z1 - WALK, b.x1, b.z1, CURB, 6, w);
      walk.top(b.x0, b.z0 + WALK, b.x0 + WALK, b.z1 - WALK, CURB, 6, w); walk.top(b.x1 - WALK, b.z0 + WALK, b.x1, b.z1 - WALK, CURB, 6, w);
      paving.top(b.x0 + WALK, b.z0 + WALK, b.x1 - WALK, b.z1 - WALK, CURB - 0.002, 6, w);
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, p = 3;
      for (const [x0, z0, x1, z1] of [[b.x0 + WALK, b.z0 + WALK, cx - p, cz - p], [cx + p, b.z0 + WALK, b.x1 - WALK, cz - p], [b.x0 + WALK, cz + p, cx - p, b.z1 - WALK], [cx + p, cz + p, b.x1 - WALK, b.z1 - WALK]]) {
        grass.top(x0, z0, x1, z1, CURB + 0.004, 5, w);
        // a low grass edge so the lawn looks raised a little
        grass.wall(x1, z0, x0, z0, CURB - 0.01, CURB + 0.004, 5, 5, w); grass.wall(x0, z1, x1, z1, CURB - 0.01, CURB + 0.004, 5, 5, w);
      }
    } else top.top(b.x0, b.z0, b.x1, b.z1, CURB, b.kind === 'plaza' ? 8 : 6, w);
    kerb.wall(b.x1, b.z0, b.x0, b.z0, 0, CURB, 2, 2, w); kerb.wall(b.x0, b.z0, b.x0, b.z1, 0, CURB, 2, 2, w);
    kerb.wall(b.x0, b.z1, b.x1, b.z1, 0, CURB, 2, 2, w); kerb.wall(b.x1, b.z1, b.x1, b.z0, 0, CURB, 2, 2, w);
  }
  add(walk.geometry(), std({ map: T.sidewalk, roughness: 0.95 }));
  add(paving.geometry(), std({ map: T.paving, roughness: 0.85 }));
  add(grass.geometry(), std({ map: T.grass, roughness: 1 }));
  add(kerb.geometry(), std({ map: T.concrete, roughness: 0.9, color: '#d6d3cc' }));

  // ---- buildings ----
  const FLOORS_PER_TEX = 4, BAY = { glass: 3.6, office: 3.3, brick: 3.0, modern: 4.2, concrete: 3.4 };
  const windowMats = [], uGlow = { value: 0 };   // uGlow: how much of the light comes from inside (night = 1)
  const fac = {}, shop = builder(), roof = builder(), trim = builder(), roofTop = builder();
  for (const k of Object.keys(BAY)) fac[k] = builder();
  const tintOf = (bd) => {
    const v = 0.86 + bd.hue * 0.22;
    if (bd.style === 'office' || bd.style === 'concrete') return [v, v * (0.96 + bd.roof * 0.05), v * (0.9 + bd.hue * 0.1)];
    if (bd.style === 'glass') return [0.9 + bd.roof * 0.1, 0.95 + bd.hue * 0.05, 1];
    return [v, v, v];
  };
  const walls = (b, x0, z0, x1, z1, y0, y1, su, sv, color, v0, uStart = 0) => {
    // walls in order: south, west, north, east; u carries on round the corners so windows line up
    let u = uStart;
    for (const [ax, az, bx, bz] of [[x1, z0, x0, z0], [x0, z0, x0, z1], [x0, z1, x1, z1], [x1, z1, x1, z0]]) {
      b.wall(ax, az, bx, bz, y0, y1, su, sv, color, u, v0); u += Math.hypot(bx - ax, bz - az) / su;
    }
  };
  for (const bd of city.buildings) {
    const { x0, x1, z0, z1, h, style } = bd, tint = tintOf(bd);
    const base = CURB, su = BAY[style] * 4, sv = bd.floor * FLOORS_PER_TEX;
    let y = base;
    if (bd.shop) {
      walls(shop, x0, z0, x1, z1, base, base + SHOP_H, SHOP_W * SHOP_COUNT, SHOP_H, [1, 1, 1], 0, Math.floor(bd.hue * SHOP_COUNT) / SHOP_COUNT);
      y = base + SHOP_H;
      // a ledge over the shops
      const o = 0.35; trim.box(x0 - o, z0 - o, x1 + o, z1 + o, y - 0.05, y + 0.35, 2, tint.map(t => t * 0.9));
    }
    walls(fac[style], x0, z0, x1, z1, y, base + h, su, sv, tint, ((y - base) / sv) % 1);
    // balconies on many apartment blocks: a slab and a dark railing every floor, a few per street face
    if ((style === 'brick' || style === 'concrete') && rand() < 0.55) {
      const fl = bd.floor, bay = BAY[style];
      for (let yy = y + fl * 1.0; yy < base + h - fl * 0.8; yy += fl) {
        for (const [ax, az, bx, bz, nx, nz] of [[x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0]]) {
          const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / (bay * 2));
          for (let k = 0; k < n; k += 2) {
            const t = (k + 0.5) * bay * 2 + bay * 0.5, cx = ax + (bx - ax) * t / len, cz = az + (bz - az) * t / len;
            const hw2 = bay * 0.42, d = 0.9;
            const bx0 = nx ? cx + (nx < 0 ? -d : 0) : cx - hw2, bx1 = nx ? cx + (nx > 0 ? d : 0) : cx + hw2;
            const bz0 = nz ? cz + (nz < 0 ? -d : 0) : cz - hw2, bz1 = nz ? cz + (nz > 0 ? d : 0) : cz + hw2;
            trim.box(bx0, bz0, bx1, bz1, yy - 0.12, yy, 2, tint.map(t2 => t2 * 0.85));
            // railing along the outer edge
            const rx0 = nx ? (nx > 0 ? bx1 - 0.05 : bx0) : bx0, rx1 = nx ? (nx > 0 ? bx1 : bx0 + 0.05) : bx1;
            const rz0 = nz ? (nz > 0 ? bz1 - 0.05 : bz0) : bz0, rz1 = nz ? (nz > 0 ? bz1 : bz0 + 0.05) : bz1;
            trim.box(rx0, rz0, rx1, rz1, yy, yy + 1.0, 2, [0.18, 0.18, 0.2]);
          }
        }
      }
    }
    // a cornice round the top and the roof
    const o = style === 'glass' ? 0.1 : 0.3;
    trim.box(x0 - o, z0 - o, x1 + o, z1 + o, base + h - 0.6, base + h, 2, style === 'glass' ? [0.45, 0.5, 0.55] : tint.map(t => t * 0.82));
    roof.top(x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05, base + h + 0.01, 8, [1, 1, 1]);
    // things on the roof: a plant room on tall buildings, air conditioners and water tanks on others
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, gw = (x1 - x0), gd = (z1 - z0), top = base + h;
    if (h > 40) {
      const pw = gw * 0.4, pd = gd * 0.4;
      roofTop.box(cx - pw / 2, cz - pd / 2, cx + pw / 2, cz + pd / 2, top, top + 4.5, 3, [0.72, 0.72, 0.7]);
      if (rand() < 0.5) roofTop.box(cx - 0.15, cz - 0.15, cx + 0.15, cz + 0.15, top + 4.5, top + 14 + rand() * 8, 3, [0.5, 0.5, 0.52]);
    }
    const units = 1 + Math.floor(rand() * 4);
    for (let k = 0; k < units; k++) {
      const ux = x0 + 2 + rand() * (gw - 5), uz = z0 + 2 + rand() * (gd - 5), s = 1 + rand() * 1.4;
      roofTop.box(ux, uz, ux + s * 1.4, uz + s, top, top + 0.9 + rand() * 0.6, 3, [0.78, 0.78, 0.76]);
    }
  }
  // distant skyline beyond the ring (not reachable; gives the world depth), none out at sea in the south
  for (let k = 0; k < 90; k++) {
    const a = (k / 90) * Math.PI * 2 + rand() * 0.05, r = 440 + rand() * 380;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, s = 16 + rand() * 26, hh = 20 + rand() * (r < 600 ? 80 : 140);
    if (cz < -380 || (cx > 300 && Math.abs(cz) < 380) || (Math.abs(cx) < 345 && Math.abs(cz) < 345)) continue;
    const style = ['glass', 'office', 'concrete', 'modern'][(rand() * 4) | 0];
    walls(fac[style], cx - s / 2, cz - s / 2, cx + s / 2, cz + s / 2, 0, hh, BAY[style] * 4, 3.6 * 4, [0.92, 0.92, 0.95], 0);
    roof.top(cx - s / 2, cz - s / 2, cx + s / 2, cz + s / 2, hh, 8, [1, 1, 1]);
  }
  for (const [style, b] of Object.entries(fac)) {
    if (b.empty) continue;
    const glass = style === 'glass';
    const m = std({ map: T.facade[style], roughnessMap: T.facadeRough[style], metalnessMap: T.facadeRough[style], roughness: 1, metalness: 1, vertexColors: true, envMapIntensity: glass ? 1.2 : 0.9,
      emissiveMap: T.facadeLit[style], emissive: '#ffffff', emissiveIntensity: 0, bumpMap: quality >= 1 ? T.facadeBump[style] : null, bumpScale: 4 });
    if (quality >= 1) roomInteriors(m, uGlow, BAY[style], glass ? 3.8 : 3.4, style === 'glass' || style === 'office' || style === 'modern');
    windowMats.push(m);
    add(b.geometry(), m, true, true).name = 'buildings-' + style;
  }
  const shopMat = std({ map: T.shop, roughnessMap: T.shopRough, metalnessMap: T.shopRough, roughness: 1, metalness: 1, emissiveMap: T.shopLit, emissive: '#ffffff', emissiveIntensity: 0 });
  if (quality >= 1) shopInteriors(shopMat, T, uGlow);
  add(shop.geometry(), shopMat, true, true).name = 'shops';
  add(roof.geometry(), std({ map: T.roof, roughness: 1 }), false, true);
  add(trim.geometry(), std({ map: T.concrete, roughness: 0.85, vertexColors: true }), true, true);
  add(roofTop.geometry(), std({ map: T.concrete, roughness: 0.7, metalness: 0.2, vertexColors: true }), true, true);

  // ---- the edge of the city (only when there are no outskirts): concrete barriers ----
  if (!city.out) {
    const edge = builder(), W = HALF + 0.6;
    const t = 0.6;
    edge.box(-W - t, -W - t, W + t, -W, 0, 1.1, 2, [0.95, 0.95, 0.92]); edge.box(-W - t, W, W + t, W + t, 0, 1.1, 2, [0.95, 0.95, 0.92]);
    edge.box(-W - t, -W, -W, W, 0, 1.1, 2, [0.95, 0.95, 0.92]); edge.box(W, -W, W + t, W, 0, 1.1, 2, [0.95, 0.95, 0.92]);
    add(edge.geometry(), std({ map: T.concrete, roughness: 0.9 }), true, true);
  }

  // ---- street furniture ----
  const props = buildProps(group, city, quality, std, T);
  /** night (0..1): lit windows and shop fronts, street lamps and the pools of light under them */
  function setNight(n) {
    uGlow.value = n; nightRoad(quality, asphalt, n);
    for (const m of windowMats) m.emissiveIntensity = n * (quality ? 1.6 : 1.25);
    shopMat.emissiveIntensity = n * 1.1;
    props.setLamps(n);
  }
  return { group, updateSignals: props.updateSignals, setNight };
}

/** lamp posts, trees, traffic lights (with working colours), benches, fountain, sculpture, planters, bollards */
function buildProps(group, city, quality, std, T) {
  const shadows = quality >= 1;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const place = (x, y, z, ry, s = 1) => m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, ry), one.clone().setScalar(s));
  const inst = (geo, mat, list, f, cast = true) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => im.setMatrixAt(i, f(p)));
    im.castShadow = cast && shadows; im.receiveShadow = shadows; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    group.add(im); return im;
  };
  const metal = std({ color: '#3a3f44', roughness: 0.45, metalness: 0.7 });

  // lamp post: pole, curved arm over the road, a head with a glowing lens (light is on at night in a later stage)
  const lampGeo = mergeSimple([
    new THREE.CylinderGeometry(0.09, 0.14, 8, 10).translate(0, 4 + 0.15, 0),
    new THREE.CylinderGeometry(0.22, 0.26, 0.5, 10).translate(0, 0.4, 0),
    new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6).rotateX(Math.PI / 2).translate(0, 8.0, -1.1),
    new THREE.BoxGeometry(0.42, 0.16, 0.9).translate(0, 7.95, -2.3)
  ]);
  inst(lampGeo, metal, city.lamps, p => place(p.x, 0, p.z, p.ry));
  const lens = std({ color: '#fff6e0', emissive: '#ffe9b5', emissiveIntensity: 0.15, roughness: 0.2 });
  inst(new THREE.BoxGeometry(0.34, 0.03, 0.7).translate(0, 7.86, -2.3), lens, city.lamps, p => place(p.x, 0, p.z, p.ry), false);
  // night: a pool of warm light on the ground under each lamp head. These are painted light (a soft glow
  // drawn on the road), not real lights: hundreds of real lights would be far too slow on a phone.
  const poolMat = new THREE.MeshBasicMaterial({ map: T.glow, color: '#ffc98a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const pools = inst(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2).translate(0, 0.03, -2.6), poolMat, city.lamps, p => place(p.x, 0, p.z, p.ry), false);
  pools.receiveShadow = false; pools.renderOrder = 2;
  // and a soft halo round each lamp head: all of them in one point cloud (one draw call)
  const hv = new THREE.Vector3(), hp = [];
  for (const p of city.lamps) { hv.set(0, 7.8, -2.3).applyAxisAngle(up, p.ry); hp.push(p.x + hv.x, hv.y, p.z + hv.z); }
  const haloGeo = new THREE.BufferGeometry(); haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
  const haloMat = new THREE.PointsMaterial({ map: T.glow, color: '#ffdcaa', size: 2.6, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const halos = new THREE.Points(haloGeo, haloMat); halos.visible = false; group.add(halos);
  function setLamps(n) {
    lens.emissiveIntensity = 0.15 + n * 6;
    poolMat.opacity = n * 0.55; pools.visible = n > 0.01;
    haloMat.opacity = n * 0.8; halos.visible = n > 0.01;
  }

  // trees: a trunk and a canopy of a few lumpy leaf balls (colours vary per tree)
  const trunk = mergeSimple([new THREE.CylinderGeometry(0.13, 0.2, 3.2, 7).translate(0, 1.6, 0), new THREE.CylinderGeometry(0.05, 0.08, 1.4, 5).rotateZ(0.7).translate(0.45, 2.9, 0)]);
  // the crown: a few dozen small cards covered in painted leaves, facing all ways round four soft clumps. Their
  // normals point out from the middle of the crown, so light falls on them as on one leafy ball
  const rl = rng(5), cp = [], cn = [], cu = [], lc = [], v3 = new THREE.Vector3(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), nn = new THREE.Vector3();
  for (const [bx, by, bz, r, n] of [[0, 4.6, 0, 1.75, 18], [1.0, 4.0, 0.5, 1.2, 10], [-0.9, 4.1, -0.5, 1.25, 10], [0.2, 5.4, -0.2, 1.15, 9], [-0.3, 3.8, 1.0, 1.05, 8]].map(q => quality ? q : [q[0], q[1], q[2], q[3], Math.ceil(q[4] * 0.6)])) for (let k = 0; k < n; k++) {
    const u = 1 - 2 * (k + 0.5) / n, a = k * 2.39996 + rl(), w = Math.sqrt(1 - u * u); nn.set(Math.cos(a) * w, u, Math.sin(a) * w);
    const px = bx + nn.x * r * 0.72, py = by + nn.y * r * 0.62, pz = bz + nn.z * r * 0.72, size = 0.75 + rl() * 0.4;
    ax.set(rl() - 0.5, rl() - 0.5, rl() - 0.5).cross(nn).normalize(); ay.crossVectors(nn, ax).normalize(); ax.applyAxisAngle(ay, (rl() - 0.5) * 1.2);
    const cx = (rl() * 2) | 0, cy = (rl() * 2) | 0;
    for (const [s0, t0] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      v3.set(px, py, pz).addScaledVector(ax, s0 * size).addScaledVector(ay, t0 * size); cp.push(v3.x, v3.y, v3.z);
      v3.sub(nn.clone().set(0, 4.3, 0)).normalize(); cn.push(v3.x, v3.y * 0.8 + 0.2, v3.z); cu.push((cx + (s0 + 1) / 2) / 2, (cy + (t0 + 1) / 2) / 2);
      const t = Math.min(1, Math.max(0, (py - 3.2) / 2.8)); lc.push(0.45 + t * 0.55, 0.5 + t * 0.5, 0.42 + t * 0.5);   // darker inside and below
    }
  }
  const canopy = new THREE.BufferGeometry();
  canopy.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); canopy.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3)); canopy.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); canopy.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
  const treeAt = t => place(t.x, t.kind === 'planter' ? 0.9 : t.kind === 'belt' ? 0 : 0.15, t.z, (t.x * 7.3 + t.z) % 6.28, t.s);
  inst(trunk, std({ color: '#5a4636', roughness: 0.95 }), city.trees, treeAt);
  const leafMat = std({ color: '#ffffff', map: T.leaves, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, vertexColors: true });
  const crowns = inst(canopy, leafMat, city.trees, treeAt);
  const tc = new THREE.Color(), rc = rng(9);
  // about a third are cherry trees in pink blossom (the neon city in spring)
  city.trees.forEach((t, i) => crowns.setColorAt(i, rc() < 0.34 ? tc.setHSL(0.93 + rc() * 0.04, 0.6 + rc() * 0.25, 0.8 + rc() * 0.08) : tc.setHSL(0.22 + rc() * 0.09, 0.5 + rc() * 0.2, 0.42 + rc() * 0.14)));

  // traffic lights: a post with an arm over the lanes and two signal heads facing the oncoming traffic
  const sigGeo = mergeSimple([
    new THREE.CylinderGeometry(0.11, 0.15, 6, 10).translate(0, 3 + 0.15, 0),
    new THREE.CylinderGeometry(0.07, 0.07, 7, 8).rotateZ(Math.PI / 2).translate(-3.5, 5.9, 0),
    new THREE.BoxGeometry(0.38, 1.05, 0.3).translate(-3.2, 5.2, 0), new THREE.BoxGeometry(0.38, 1.05, 0.3).translate(-6.0, 5.2, 0),
    new THREE.BoxGeometry(0.3, 0.75, 0.2).translate(0.05, 2.9, 0.12)
  ]);
  inst(sigGeo, std({ color: '#2b2f33', roughness: 0.5, metalness: 0.5 }), city.signals, p => place(p.x, 0, p.z, p.ry));
  // the three lamps of each head; each set is one instanced mesh whose colour is switched by the light cycle
  const lampsOf = [];
  const bulb = new THREE.CircleGeometry(0.11, 12);
  for (const [k, dy] of [[0, 0.32], [1, 0], [2, -0.32]]) {
    const geo = mergeSimple([bulb.clone().translate(-3.2, 5.2 + dy, 0.16), bulb.clone().translate(-6.0, 5.2 + dy, 0.16)]);
    const im = inst(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), city.signals, p => place(p.x, 0, p.z, p.ry), false); im.userData.live = true;
    lampsOf.push(im);
  }
  const OFF = new THREE.Color('#1d1d1d'), RED = new THREE.Color(3.2, 0.25, 0.15), AMBER = new THREE.Color(3.0, 1.6, 0.1), GREEN = new THREE.Color(0.2, 2.8, 1.2);
  let lastPhase = -1;
  /** cycle: north-south green 9 s, amber 2.5 s, all red 1 s, east-west green 9 s, amber 2.5 s, all red 1 s */
  function updateSignals(time) {
    const phase = signalPhase(time);
    if (phase === lastPhase) return; lastPhase = phase;
    city.signals.forEach((s, i) => {
      const state = signalFor(s.axis, time);
      lampsOf[0].setColorAt(i, state === 'r' ? RED : OFF);
      lampsOf[1].setColorAt(i, state === 'a' ? AMBER : OFF);
      lampsOf[2].setColorAt(i, state === 'g' ? GREEN : OFF);
    });
    for (const im of lampsOf) im.instanceColor.needsUpdate = true;
  }
  updateSignals(0);

  // benches
  const wood = std({ color: '#8a5a36', roughness: 0.8 });
  const benchGeo = mergeSimple([new THREE.BoxGeometry(1.8, 0.06, 0.45).translate(0, 0.62, 0), new THREE.BoxGeometry(1.8, 0.4, 0.06).translate(0, 0.95, -0.22)]);
  if (city.benches.length) {
    inst(benchGeo, wood, city.benches, p => place(p.x, 0.15, p.z, p.ry));
    inst(mergeSimple([new THREE.BoxGeometry(0.08, 0.6, 0.45).translate(-0.8, 0.3, 0), new THREE.BoxGeometry(0.08, 0.6, 0.45).translate(0.8, 0.3, 0)]), metal, city.benches, p => place(p.x, 0.15, p.z, p.ry));
  }
  // fountain, sculpture, planters, bollards
  const stone = std({ color: '#c9c3b8', roughness: 0.7 });
  for (const e of city.extras) {
    if (e.type === 'fountain') {
      const g = new THREE.Group(); g.position.set(e.x, 0.15, e.z);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(e.r, e.r + 0.2, 0.7, 40, 1, true), stone);
      rim.position.y = 0.35;
      const lip = new THREE.Mesh(new THREE.TorusGeometry(e.r, 0.22, 8, 48).rotateX(Math.PI / 2), stone); lip.position.y = 0.7;
      const water = new THREE.Mesh(new THREE.CircleGeometry(e.r, 40).rotateX(-Math.PI / 2), std({ color: '#3d6f86', roughness: 0.05, metalness: 0.3, envMapIntensity: 1.4 }));
      water.position.y = 0.55;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 2.2, 16), stone); col.position.y = 1.1;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.4, 0.4, 24), stone); bowl.position.y = 2.3;
      const grassRing = new THREE.Mesh(new THREE.RingGeometry(e.r + 0.2, 8.5, 40).rotateX(-Math.PI / 2), std({ map: null, color: '#b8ae9e', roughness: 0.9 }));
      grassRing.position.y = 0.006;
      for (const m of [rim, lip, water, col, bowl, grassRing]) { m.castShadow = shadows; m.receiveShadow = shadows; g.add(m); }
      group.add(g);
    } else if (e.type === 'sculpture') {
      const g = new THREE.Group(); g.position.set(e.x, 0.15, e.z);
      const steel = std({ color: '#d9dde2', roughness: 0.12, metalness: 1 });
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.8, 3.6), stone); plinth.position.y = 0.4; g.add(plinth);
      for (let k = 0; k < 7; k++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3 - k * 0.05, 0.12, 10, 40), steel);
        ring.position.y = 1.6 + k * 0.75; ring.rotation.set(Math.PI / 2 + Math.sin(k) * 0.4, k * 0.5, Math.cos(k) * 0.4); g.add(ring);
      }
      g.traverse(m => { if (m.isMesh) { m.castShadow = shadows; m.receiveShadow = shadows; } });
      group.add(g);
    } else if (e.type === 'planter') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 3.2), stone); m.position.set(e.x, 0.15 + 0.45, e.z); m.castShadow = m.receiveShadow = shadows; group.add(m);
    }
  }
  const bollards = city.extras.filter(e => e.type === 'bollard');
  if (bollards.length) inst(new THREE.CylinderGeometry(0.3, 0.35, 0.8, 12).translate(0, 0.4, 0), std({ color: '#d8d2c4', roughness: 0.7 }), bollards, p => place(p.x, 0, p.z, 0));

  return { updateSignals, setLamps };
}

/** merges simple geometries (position + normal + uv only) */
export function mergeSimple(list) {
  const pos = [], nor = [], uv = [], idx = [];
  let base = 0;
  for (let g of list) {
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0); idx.push(base + i); }
    base += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}
