// A sea that is really there: one mesh whose points go up and down with the waves (six wave trains with sharp crests), so ships, posts and swimmers
// stand IN it. Crests are lighter than troughs, foam sits on the crests, along the beach and round everything that floats, the sun glitters on it.
import * as THREE from "three";
import { twoTone, TONE } from "./shade";
import { LOOK, LName } from "./lights";

/** length, height (calm sea = 1), direction, phase */
const W: [number, number, number, number][] = [[24, 0.3, 0.3, 0], [15, 0.2, -0.35, 1.7], [9.5, 0.13, 0.9, 4.1], [6.1, 0.085, -0.8, 2.6], [3.7, 0.05, 0.2, 5.2], [2.2, 0.026, 1.5, 0.9]];
const TR = W.map(([l, a, d, p]) => { const k = (2 * Math.PI) / l; return { l, a, kx: k * Math.sin(d), kz: k * Math.cos(d), w: Math.sqrt(9.8 * k), p }; });
/** one big wave that rolls through: where its ridge is (along its direction), how high, how long */
export type Roller = { x: number; z: number; d: number; h: number; l: number };
export type SeaDef = { y: number; amp: number; /** the water streams past a ship at this speed (m/s, along x) */ vx?: number; roll?: Roller; /** height of the ground, for a shore */ bed?: (x: number, z: number) => number };
const H = [0, 0, 0];
/** height of the water (and its slopes) at x, z of the set; keep = the smallest wave length that counts here */
const calc = (D: SeaDef, x: number, z: number, t: number, keep = 0) => {
  let h = 0, dx = 0, dz = 0, sh = 1; const X = x + (D.vx ?? 0) * t, big = D.amp, small = Math.sqrt(D.amp) * 1.15;
  if (D.bed) { const q = Math.max(0, Math.min(1, (D.y - D.bed(x, z)) / 3)); sh = 0.14 + 0.86 * q; }
  for (const s of TR) { const g = keep ? Math.min(1, Math.max(0, s.l / keep - 1)) : 1; if (!g) continue; const q = s.kx * X + s.kz * z + s.w * t + s.p, a = s.a * (s.l > 8 ? big : small) * g * sh, e = (Math.sin(q) + 1) / 2, e2 = Math.pow(e, 0.9); h += a * (2 * e * e2 - 0.78); const d = a * 1.9 * e2 * Math.cos(q); dx += d * s.kx; dz += d * s.kz; }
  const R = D.roll; if (R) { const u = (x - R.x) * Math.sin(R.d) + (z - R.z) * Math.cos(R.d), v = (x - R.x) * Math.cos(R.d) - (z - R.z) * Math.sin(R.d), k = u / (R.l * (u > 0 ? 0.55 : 1)), b = Math.exp(-k * k - (v / (R.l * 5)) ** 2) * R.h, bu = (-2 * k * b) / (R.l * (u > 0 ? 0.55 : 1)); h += b; dx += bu * Math.sin(R.d); dz += bu * Math.cos(R.d); }
  H[0] = h; H[1] = dx; H[2] = dz; return H;
};
export const seaH = (D: SeaDef, x: number, z: number, f: number) => D.y + calc(D, x, z, f / 30)[0];
/** how the water leans there: [slope along x, slope along z] */
export const seaS = (D: SeaDef, x: number, z: number, f: number): [number, number] => { const q = calc(D, x, z, f / 30); return [q[1], q[2]]; };

const N = 250, R = 700, A = 7, SA = Math.sinh(A);
const NOISE = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
export class Sea {
  mesh: THREE.Mesh; private g = new THREE.BufferGeometry(); private key = "";
  U = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uF: { value: new THREE.Color() }, uSh: { value: new THREE.Color() }, uT: { value: 0 }, uVx: { value: 0 }, uAmpS: { value: 1 }, uGl: { value: 1 }, uO: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) } };
  constructor(parent: THREE.Object3D) {
    const n = (N + 1) ** 2, I = new Uint32Array(N * N * 6); let o = 0;
    for (const [k, s] of [["position", 3], ["normal", 3], ["aW", 2]] as const) this.g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.set([a, b, b + 1, a, b + 1, a + 1], o); o += 6; }
    this.g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = twoTone(new THREE.MeshLambertMaterial({ color: "#ffffff" })), base = m.onBeforeCompile.bind(m);
    m.onBeforeCompile = (sh, r) => { base(sh, r); Object.assign(sh.uniforms, this.U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aW; varying vec2 vW; varying vec3 vL;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = aW; vL = position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vW; varying vec3 vL; uniform vec3 uA, uB, uC, uF, uSh; uniform float uT, uVx, uAmpS, uGl; uniform vec4 uO[8]; float gFoam; ${NOISE}`)
        .replace("#include <color_fragment>", `{
          vec2 P = vL.xz + vec2(uVx * uT, 0.0); float h = vW.x, far = clamp(length(vViewPosition) / 90.0, 0.0, 1.0);
          float n1 = vn(P * 0.9 + vec2(uT * 0.25, 0.0)), n2 = vn(P * vec2(2.3, 3.1) - vec2(0.0, uT * 0.5)), n3 = vn(P * 7.0 + uT * 0.3);
          float k = h + 0.22 * (n1 - 0.5) + 0.1 * (n2 - 0.5);
          vec3 c = mix(uA, uB, smoothstep(-0.62, -0.5, k) * 0.55 + smoothstep(-0.14, -0.04, k) * 0.45);
          c = mix(c, uC, 0.5 * smoothstep(0.3, 0.38, k) + 0.5 * smoothstep(0.6, 0.68, k));
          float line = smoothstep(0.045, 0.02, abs(n1 * 0.62 + n2 * 0.38 - 0.5)) * (1.0 - smoothstep(0.12, 0.6, far)); c = mix(c, uC, 0.5 * line);
          float foam = smoothstep(0.0, 0.05, k - 0.98 + 0.5 * (n2 - 0.5) + 0.3 * (n3 - 0.5)) * uAmpS;
          foam = max(foam, smoothstep(0.52, 0.58, h) * smoothstep(0.036, 0.02, abs(n2 * 0.6 + n3 * 0.4 - 0.5)) * uAmpS * (1.0 - far));
          for (int i = 0; i < 8; i++) if (uO[i].z > 0.0) { vec2 q = (vL.xz - uO[i].xy) / uO[i].zw; float d = length(q) + 0.34 * (n2 - 0.5) + 0.16 * (n3 - 0.5), lace = step(0.47, n3 * 0.55 + n2 * 0.45); foam = max(foam, smoothstep(0.24, 0.17, abs(d - 0.92)) * max(lace, smoothstep(0.1, 0.06, abs(d - 0.84)))); for (int q2 = 0; q2 < 2; q2++) { float u = fract(uT * 0.55 + 0.5 * float(q2)); foam = max(foam, (1.0 - u) * smoothstep(0.055, 0.03, abs(d - 1.15 - 1.5 * u)) * step(0.36 + 0.3 * u, n2)); } }
          float dep = vW.y; if (dep < 8.0) { c = mix(uSh, c, smoothstep(0.1, 3.4, dep)); float s = dep + 0.34 * (n1 - 0.5) + 0.12 * (n3 - 0.5); foam = max(foam, smoothstep(0.24, 0.16, s)); foam = max(foam, 0.9 * smoothstep(0.1, 0.05, abs(s - 0.62 - 0.2 * sin(uT * 1.1))) * step(0.3, n2)); }
          gFoam = clamp(foam, 0.0, 1.0); diffuseColor.rgb = mix(c, uF, gFoam); }`)
        .replace("#include <opaque_fragment>", `{ vec2 P = vL.xz + vec2(uVx * uT, 0.0); vec3 gn = normalize(normal + 0.42 * (vec3(vn(P * 3.4 + uT * 0.8), vn(P * 3.9 - uT * 0.7 + 9.0), vn(P * 4.3 + 31.0)) - 0.5)); float sp = max(dot(gn, normalize(directionalLights[0].direction + geometryViewDir)), 0.0);
          outgoingLight += uGl * (1.0 - gFoam) * sunVis * smoothstep(0.965, 0.972, sp) * vec3(1.0, 0.96, 0.84); }\n#include <opaque_fragment>`); };
    m.userData.water = true; m.customProgramCacheKey = () => "sea1"; this.mesh = new THREE.Mesh(this.g, m); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh); void TONE;
  }
  /** c = the middle of the fine part of the mesh: one per shot, so that the net of points never crawls */
  update(D: SeaDef, f: number, c: [number, number], light: LName, rings: [number, number, number, number][], storm: boolean) {
    const t = f / 30, P = this.g.attributes.position.array as Float32Array, Q = this.g.attributes.normal.array as Float32Array, E = this.g.attributes.aW.array as Float32Array, top = 0.72 * D.amp + 0.1 + (D.roll?.h ?? 0) * 0.5; let o = 0;
    const S = Array.from({ length: N + 1 }, (_, i) => { const u = (i / N) * 2 - 1; return [(R * Math.sinh(A * u)) / SA, ((2 / N) * A * R * Math.cosh(A * u)) / SA]; });
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++, o++) { const x = c[0] + S[i][0], z = c[1] + S[j][0], [h, dx, dz] = calc(D, x, z, t, 2.2 * Math.max(S[i][1], S[j][1])), l = Math.hypot(dx, 1, dz); P[3 * o] = x; P[3 * o + 1] = D.y + h; P[3 * o + 2] = z; Q[3 * o] = -dx / l; Q[3 * o + 1] = 1 / l; Q[3 * o + 2] = -dz / l; E[2 * o] = h / top; E[2 * o + 1] = D.bed ? D.y + h - D.bed(x, z) : 99; }
    for (const k of ["position", "normal", "aW"]) this.g.attributes[k].needsUpdate = true;
    const w = LOOK[light].water, U = this.U, key = light + storm; if (key !== this.key) { this.key = key; U.uA.value.set(w.trough); U.uB.value.set(w.mid); U.uC.value.set(w.crest).lerp(new THREE.Color(w.mid), 0.35); U.uF.value.set(light === "night" ? "#dfe8ff" : light === "golden" ? "#fff0dc" : "#ffffff"); U.uSh.value.set(light === "golden" ? "#7fb0a8" : "#58c4bc"); }
    U.uT.value = t; U.uVx.value = D.vx ?? 0; U.uAmpS.value = 1; U.uGl.value = storm ? 0 : light === "night" ? 0.7 : 1.5; U.uO.value.forEach((v, i) => v.set(...((rings[i] ?? [0, 0, 0, 0]) as [number, number, number, number])));
  }
}
