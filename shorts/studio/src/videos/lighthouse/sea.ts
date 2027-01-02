// The sea: an analytic, world-anchored wave field (Gerstner sum) sampled by a camera-centred grid whose spacing grows
// with distance. Each wave component fades out where the grid is too coarse for it (no aliasing, so the grid can follow
// the camera every frame without the far sea swimming). The cove inside the reef is calm. Vertex colours paint the
// crests with foam. The sea lives on the NOINK layer (no ink lines on the water).
import * as THREE from "three";
import { lam } from "./build";
import { NOINK } from "./ink";
import { NEEDLE_Z } from "./story";

type Wave = { k: number; dx: number; dz: number; a: number; q: number; ph: number };
const mk = (len: number, dx: number, dz: number, a: number, q: number, ph: number): Wave => { const n = Math.hypot(dx, dz); return { k: (2 * Math.PI) / len, dx: dx / n, dz: dz / n, a, q, ph }; };
/** storm swell rolling in from the north (+z) onto the rock (-z), plus chop */
const STORM: Wave[] = [mk(46, 0.12, -1, 1.0, 0.7, 0), mk(27, -0.45, -1, 0.55, 0.7, 1.3), mk(15, 0.6, -1, 0.3, 0.6, 2.1), mk(8.5, 1, -0.35, 0.14, 0.5, 0.7), mk(4.6, -0.8, -0.6, 0.06, 0.4, 3.3)];
const CALM: Wave[] = [mk(19, 0.3, -1, 0.12, 0.3, 0), mk(7.5, -0.6, -1, 0.05, 0.3, 1.1), mk(3.2, 1, -0.2, 0.025, 0.2, 2.6)];
const G = 9.81;
/** how sheltered a point is: 1 inside the cove (behind the reef, |x| small), 0 on the open sea */
export const shelter = (x: number, z: number) => {
  const inz = 1 - smoothstep(NEEDLE_Z - 8, NEEDLE_Z + 3, z), inx = 1 - smoothstep(40, 62, Math.abs(x));
  const lee = 1 - smoothstep(-30, 8, z); // south of the rock, in its lee
  return Math.max(inz * inx * (z > -14 ? 1 : 0.6), lee * 0.5);
};
const smoothstep = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** storm amplitude scale (metres for a = 1) at a point */
const ampAt = (storm: number, x: number, z: number) => storm * 1.7 * (1 - 0.88 * shelter(x, z));

/** height of the water surface at world (x, z), time t; spacing = grid spacing there (0 = exact) */
export const seaH = (x: number, z: number, t: number, storm: number, spacing = 0) => {
  let h = 0;
  const A = ampAt(storm, x, z);
  if (A > 0.001) for (const w of STORM) { const L = (2 * Math.PI) / w.k, f = spacing ? 1 - smoothstep(L / 6, L / 3, spacing) : 1; if (f <= 0) continue; const c = Math.sqrt(G / w.k);
    h += f * A * w.a * Math.sin(w.k * (w.dx * x + w.dz * z) - w.k * c * t + w.ph); }
  const cA = 1 - storm * 0.6;
  for (const w of CALM) { const L = (2 * Math.PI) / w.k, f = spacing ? 1 - smoothstep(L / 6, L / 3, spacing) : 1; if (f <= 0) continue; const c = Math.sqrt(G / w.k);
    h += f * cA * w.a * Math.sin(w.k * (w.dx * x + w.dz * z) - w.k * c * t + w.ph); }
  return h;
};

const N = 220, R = 1500, A0 = 0.034;
const warp = (u: number) => R * (A0 * u + (1 - A0) * u * u * u);
const dwarp = (u: number) => R * (A0 + 3 * (1 - A0) * u * u) * (2 / N);

export class Sea {
  mesh: THREE.Mesh; toon: THREE.Material; plain: THREE.MeshBasicMaterial;
  /** dawn: plain sky-lit lambert, no shadows (the low sun put the whole toon sea in shade) */
  dawn(on: boolean) { this.mesh.material = on ? this.plain : this.toon; this.mesh.receiveShadow = !on; }
  private geo: THREE.BufferGeometry;
  private offs: Float32Array; private sp: Float32Array;
  private base = new THREE.Color(); private foam = new THREE.Color(); private deep = new THREE.Color();
  constructor(parent: THREE.Object3D) {
    const n = (N + 1) * (N + 1);
    const pos = new Float32Array(n * 3), colA = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    this.offs = new Float32Array(n * 2); this.sp = new Float32Array(n);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const k = j * (N + 1) + i, u = (i / N) * 2 - 1, v = (j / N) * 2 - 1;
      this.offs[k * 2] = warp(u); this.offs[k * 2 + 1] = warp(v); this.sp[k] = Math.max(dwarp(u), dwarp(v));
    }
    const idx: number[] = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); this.geo.setAttribute("color", new THREE.BufferAttribute(colA, 3)); this.geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(idx);
    const mat = lam("seaM", () => ({ color: "#ffffff", vertexColors: true }));
    this.toon = mat; this.plain = new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  /** pose the grid around (cx, cz) for time t; colours: base water, foam, deep trough */
  update(cx: number, cz: number, t: number, storm: number, base: string, foam: string, deep: string) {
    const pos = this.geo.attributes.position as THREE.BufferAttribute, colA = this.geo.attributes.color as THREE.BufferAttribute;
    this.base.set(base); this.foam.set(foam); this.deep.set(deep);
    const ox = Math.round(cx / 2) * 2, oz = Math.round(cz / 2) * 2, n = (N + 1) * (N + 1);
    for (let k = 0; k < n; k++) {
      let x = ox + this.offs[k * 2], z = oz + this.offs[k * 2 + 1];
      const s = this.sp[k];
      // Gerstner: crests pinch toward each other (sharp tops, wide troughs)
      const A = ampAt(storm, x, z);
      let gx = 0, gz = 0;
      if (A > 0.001) for (const w of STORM) { const L = (2 * Math.PI) / w.k, f = 1 - smoothstep(L / 6, L / 3, s); if (f <= 0) continue; const c = Math.sqrt(G / w.k), ph = w.k * (w.dx * x + w.dz * z) - w.k * c * t + w.ph;
        const cq = f * w.q * A * w.a * Math.cos(ph); gx -= w.dx * cq; gz -= w.dz * cq; }
      const h = seaH(x, z, t, storm, s);
      x += gx; z += gz;
      pos.setXYZ(k, x, h, z);
      const amp = Math.max(0.15, A);
      const crest = smoothstep(0.55 * amp, 1.05 * amp, h), trough = smoothstep(-0.2 * amp, -1.0 * amp, h);
      const fo = crest * (0.06 + 0.94 * storm) * (s < 30 ? 1 : 1 - smoothstep(30, 80, s));
      const r = this.base.r + (this.foam.r - this.base.r) * fo + (this.deep.r - this.base.r) * trough * 0.6;
      const g = this.base.g + (this.foam.g - this.base.g) * fo + (this.deep.g - this.base.g) * trough * 0.6;
      const b = this.base.b + (this.foam.b - this.base.b) * fo + (this.deep.b - this.base.b) * trough * 0.6;
      colA.setXYZ(k, r, g, b);
    }
    pos.needsUpdate = true; colA.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
  }
}

/** a floating body's pose on the waves: heave, pitch (about x, bow up +), roll (about z) from four samples */
export const floatPose = (x: number, z: number, yaw: number, L: number, B: number, t: number, storm: number) => {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (lx: number, lz: number) => seaH(x + lx * c + lz * s, z - lx * s + lz * c, t, storm);
  const bow = at(0, L * 0.4), stern = at(0, -L * 0.4), port = at(-B * 0.5, 0), stbd = at(B * 0.5, 0), mid = at(0, 0);
  const heave = (bow + stern + port + stbd + 2 * mid) / 6;
  return { heave, pitch: Math.atan2(bow - stern, L * 0.8) * 0.85, roll: Math.atan2(port - stbd, B) * 0.6 };
};
