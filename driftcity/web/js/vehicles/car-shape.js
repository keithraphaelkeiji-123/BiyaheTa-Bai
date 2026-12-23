// DRIFT CITY: the shape of each car body (no materials here). A body is "lofted": cross-sections along its length
// are joined into one smooth skin. What makes a car a low coupe, a boxy GT or a long-nosed muscle car is its
// `body` in core/cars.js: how high the nose, bonnet, roof and tail are and where they begin and end.
// Car frame: forward +z, left +x, up +y, origin on the ground under the centre of gravity.
import * as THREE from '../../vendor/three.module.js';
import { toCreasedNormals } from '../../vendor/addons/BufferGeometryUtils.js';

export const smooth = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
export const lerp = (a, b, t) => a + (b - a) * t;
/** a quarter circle: 0 at the very end of the car, 1 once r metres in */
const round = (e, r) => { const k = 1 - Math.max(0, Math.min(1, e / r)); return Math.sqrt(Math.max(0, 1 - k * k)); };

/** a smooth curve through points [z, y] (sorted by z) that never overshoots them */
function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return z => {
    if (z <= pts[0][0]) return pts[0][1]; if (z >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (z > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (z - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

export const BODY = {   // the usual values; a car's own `body` replaces some of them
  front: 0.84, rear: 0.86,             // overhangs: axle to bumper
  nose: 0.66, bonnet: 0.86, belt: 0.9, // heights: front edge of the bonnet, bonnet at the windscreen, waistline
  tail: 0.9, roof: 1.27,               // boot edge, roof
  cowl: 0.68, top: 0.02, back: -0.72, glassEnd: -1.38,   // windscreen foot and top, rear edge of the roof, foot of the rear window
  hips: 0.075, fenders: 0.055, waist: 0.93, square: 0.8, // swell over the wheels, pinch at the doors, how square the plan of nose and tail is
  tumble: 0.7,                         // roof width as a part of the body width
  sill: 0.18, lip: 0                   // ground clearance, kick-up at the end of the boot
};

export function profiles(spec) {
  const s = { ...BODY, ...(spec.body || {}) }, a = spec.frontToCg, b = spec.wheelbase - a, zF = a + s.front, zR = -b - s.rear, halfW = spec.width / 2;
  const deckC = curve([[zR, s.tail - 0.02 + s.lip], [zR + 0.16, s.tail + s.lip], [Math.min(s.glassEnd, -b + 0.1) - 0.02, lerp(s.tail, s.belt, 0.75)], [-0.5, s.belt], [s.cowl, s.bonnet], [a, lerp(s.nose, s.bonnet, 0.72)], [zF - 0.22, s.nose + 0.02], [zF, s.nose - 0.05]]);
  const roofC = curve([[s.glassEnd, 0], [lerp(s.glassEnd, s.back, 0.5), 0.62], [s.back, 0.955], [lerp(s.back, s.top, 0.55), 1], [s.top, 0.95], [lerp(s.top, s.cowl, 0.5), 0.53], [s.cowl, 0]]);
  const P = {
    s, zF, zR, a, b, halfW,
    ends: z => Math.min(round(zF - z, 0.55), round(z - zR, 0.5)),
    width(z) {
      const flare = s.fenders * Math.exp(-(((z - a) / 0.5) ** 2)) + s.hips * Math.exp(-(((z + b) / 0.55) ** 2));
      return halfW * lerp(s.square, 1, P.ends(z)) * Math.min(1.012, s.waist + flare);
    },
    bottom: z => s.sill + 0.05 * (1 - round(zF - z, 0.12)) + 0.1 * smooth(zR + 0.4, zR, z),
    deck: z => deckC(z) - 0.1 * (1 - round(zF - z, 0.1)) - 0.06 * (1 - round(z - zR, 0.07)),
    roof(z) { const d = P.deck(z), k = z > s.cowl || z < s.glassEnd ? 0 : roofC(z); return d + (s.roof - d) * Math.max(0, k); },
    cabin: z => z <= s.cowl && z >= s.glassEnd,
    arch(z) { for (const az of [a, -b]) { const dz = z - az, R = 0.385; if (Math.abs(dz) < R) return spec.wheelRadius + Math.sqrt(R * R - dz * dz) - 0.01; } return 0; }
  };
  return P;
}

/**
 * The skin, with material groups 0 paint, 1 glass, 2 black trim, 3 the face, 4 the tail. The face and the tail
 * have flat picture coordinates (as seen from straight ahead or behind), so lamps, grille and plate can be painted on.
 */
export function loftBody(spec, stations = 128) {
  const P = profiles(spec), s = P.s, zs = [], ROWS = 14, pos = [], sections = [];
  for (let i = 0; i <= stations; i++) zs.push(lerp(P.zR, P.zF, 0.5 - 0.5 * Math.cos(i / stations * Math.PI)));
  for (const az of [P.a, -P.b]) for (let d = -0.385; d <= 0.386; d += 0.045) zs.push(az + d * 0.999);   // (a clean cut round the wheels)
  for (const z of [s.cowl, s.top, s.back, s.glassEnd]) zs.push(z - 0.002, z + 0.002);
  zs.sort((p, q) => p - q);
  for (const z of zs) {
    const w = P.width(z), yb = P.bottom(z), ys = P.deck(z), yr = P.roof(z), cab = P.cabin(z) && yr > ys + 0.02, arch = P.arch(z), H = ys - yb;
    const wg = w * 0.86, wr = w * lerp(0.86, s.tumble, smooth(0.02, 0.32, yr - ys)), ym = lerp(ys, yr, 0.55);
    const front = z > s.cowl, dome = front ? 0.028 * Math.sin(Math.PI * Math.min(1, Math.max(0, (z - s.cowl) / (P.zF - s.cowl)))) : 0, dip = front ? 0.022 * round(P.zF - z, 0.4) : 0;
    const pts = [
      [0, yb], [w * 0.88, yb], [w * 0.95, yb + 0.025],
      [w * 0.972, yb + 0.09], [w * 0.985, yb + Math.min(0.2, H * 0.34)],
      [w * 1.0, ys - Math.min(0.2, H * 0.4)], [w * 0.992, ys - Math.min(0.105, H * 0.2)],   // the widest part, then the line along the side
      [w * 0.962, ys - Math.min(0.035, H * 0.08)], [w * 0.92, ys],
      cab ? [wg, ys + 0.012] : [w * 0.8, ys + 0.004],
      cab ? [lerp(wg, wr, 0.5), ym] : [w * 0.62, ys + 0.006 - dip],
      cab ? [wr, yr - Math.min(0.045, (yr - ys) * 0.3)] : [w * 0.42, ys + 0.008 - dip + dome * 0.6],
      cab ? [wr * 0.62, yr - 0.006] : [w * 0.2, ys + 0.01 - dip + dome],
      cab ? [0, yr + 0.008] : [0, ys + 0.012 - dip + dome]
    ];
    if (arch) {
      for (let k = 0; k <= 4; k++) pts[k][1] = Math.max(pts[k][1], k === 4 ? arch + 0.012 : arch);
      pts[5][1] = Math.max(pts[5][1], pts[4][1] + 0.03); pts[6][1] = Math.max(pts[6][1], pts[5][1] + 0.02); pts[7][1] = Math.max(pts[7][1], pts[6][1] + 0.01);
      pts[4][0] = w * 1.008; pts[5][0] = w * 1.01;
    }
    sections.push({ z, pts, cab });
  }
  const S = sections.length, cols = ROWS * 2 - 1, row = c => c < ROWS ? ROWS - 1 - c : c - ROWS + 1;
  for (const q of sections) for (let c = 0; c < cols; c++) { const [x, y] = q.pts[row(c)]; pos.push((c < ROWS - 1 ? -1 : 1) * x, y, q.z); }
  const lists = [[], [], [], [], []], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const at = (v, i) => v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  /** a painted triangle that faces the front or the back belongs to the face or the tail */
  const sort = (a, b, c) => {
    at(A, a); at(B, b); at(C, c); const z = (A.z + B.z + C.z) / 3; if (z < P.zF - 0.42 && z > P.zR + 0.36) return 0;
    B.sub(A); C.sub(A); B.cross(C).normalize(); return z > 0 ? (B.z > 0.42 ? 3 : 0) : (B.z < -0.42 ? 4 : 0);
  };
  const tri = (m, a, b, c) => lists[m === 0 || (m === 2 && at(A, a).y > 0.2) ? (sort(a, b, c) || m) : m].push(a, b, c);
  for (let i = 0; i < S - 1; i++) {
    const z = (sections[i].z + sections[i + 1].z) / 2, cab = sections[i].cab && sections[i + 1].cab;
    for (let c = 0; c < cols - 1; c++) {
      const k = Math.min(row(c), row(c + 1)); let m = 0;
      if (k <= 2) m = 2;
      else if (cab && k === 8) m = 2;                                                        // window frame along the waist
      else if (cab && k >= 11 && (z > s.top || z < s.back)) m = 1;                           // windscreen and rear window
      else if (cab && k === 10 && z > s.top - 0.02) m = 2;                                   // the screen pillar
      else if (cab && k >= 9 && k <= 10 && z > s.back + 0.02) m = Math.abs(z - lerp(s.back, s.top, 0.3)) < 0.035 ? 2 : 1;   // side windows, with a pillar
      else if (cab && k === 9 && z > lerp(s.glassEnd, s.back, 0.62)) m = 1;                  // the small rear quarter window
      const a = i * cols + c, b = a + 1, d = a + cols, e = d + 1;
      tri(m, a, b, d); tri(m, b, e, d);
    }
  }
  const cap = (i, m) => {
    const q = sections[i], mid = pos.length / 3; pos.push(0, (q.pts[0][1] + q.pts[ROWS - 1][1]) / 2, q.z);
    for (let c = 0; c < cols - 1; c++) { const p = i * cols + c; if (m === 3) lists[3].push(mid, p, p + 1); else lists[4].push(mid, p + 1, p); }
  };
  cap(S - 1, 3); cap(0, 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(lists.flat()); let from = 0; lists.forEach((l, m) => { g.addGroup(from, l.length, m); from += l.length; });
  g.computeVertexNormals();
  const n = g.attributes.normal, mid = Math.floor(S / 2) * cols;   // (column 0 is the middle of the roof: it must face up)
  if (n.getY(mid) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
  const creased = toCreasedNormals(g, 0.5);
  // picture coordinates: side view for the paint's sparkle, straight-on view for the face and the tail
  const p = creased.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getZ(i) / 4; uv[i * 2 + 1] = p.getY(i) / 4; }
  for (const gr of creased.groups) if (gr.materialIndex >= 3) for (let i = gr.start; i < gr.start + gr.count; i++) { const x = p.getX(i) / P.halfW / 2; uv[i * 2] = gr.materialIndex === 3 ? 0.5 + x : 0.5 - x; uv[i * 2 + 1] = (p.getY(i) - 0.1) / FACE_H; }
  creased.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { geometry: creased, P, sections, ROWS };
}
export const FACE_H = 0.95;   // the painted face and tail cover heights 0.1 to 1.05 m
