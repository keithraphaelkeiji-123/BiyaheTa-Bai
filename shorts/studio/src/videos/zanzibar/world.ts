// "The 38-Minute War": the three.js world (harbour, throne hall, consulate office + cabin), its ships and props.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, Kit } from "./build";
import { ctex, cloudHD, stoneHD, facadeHD, water, planksHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, HARBOUR, THRONE, OFFICE, WY, camAt, ShotDef, CLOCK, CONSUL_X, POLE_H, GLASGOW } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

const col = (c: string) => lam("c" + c, () => ({ color: c }));
const dbl = (c: string) => lam("d" + c, () => ({ color: c, side: THREE.DoubleSide }));
/** interior batches: no bottom faces, because a ceiling with a bottom face casts the sun's shadow over the whole room
 *  (three.js draws shadows from back faces); the interiors were approved lit through the open ceiling */
const NO_BOTTOM = new WeakSet<Batch>();
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile, y0 > 0.05 && !NO_BOTTOM.has(b)), m); // raised outdoor boxes get a bottom face (no see-through slabs from below)
const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
const discTex = () => ctex("sunDisc2", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const starTex = () => ctex("starDot", 64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
const signTexC = (key: string, text: string, bg: string, fg: string, w = 1024, h = 256, font = "serif", sub = "") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; let px = Math.floor(h * (sub ? 0.46 : 0.55)); g.font = `bold ${px}px ${font}`;
  const tw = g.measureText(text).width; if (tw > w * 0.86) { px = Math.floor((px * w * 0.86) / tw); g.font = `bold ${px}px ${font}`; }
  g.fillText(text, w / 2, sub ? h * 0.4 : h / 2 + 4);
  if (sub) { g.font = `bold ${Math.floor(h * 0.2)}px ${font}`; g.fillText(sub, w / 2, h * 0.76); }
});
const plane = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m;
};
const glow = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.12, c: [number, number, number] = [7, 4.4, 1.8]) => {
  const l = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), glowM(...c)); l.position.set(x, y, z); l.layers.set(NOINK); parent.add(l); return l;
};
const line = (b: Batch, m: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, r = 0.03) => {
  const d = c.clone().sub(a), L = d.length(), geo = new THREE.CylinderGeometry(r, r, L, 5);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); b.add(geo, m);
};

// ---------------- painted textures (Zanzibar) ----------------
/** a carved Zanzibar door: dark teak, brass studs, a carved frame and a lintel arch, 512 x 1024 */
const doorTex = (key: string) => ctex(key, 512, 1024, (g, r) => {
  g.fillStyle = "#4a2e1c"; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = "#6a4428"; g.fillRect(40, 140, 432, 884); g.fillStyle = "#3a2214"; g.fillRect(252, 140, 8, 884);
  g.strokeStyle = "#8a6040"; g.lineWidth = 10; g.beginPath(); g.arc(256, 150, 210, Math.PI, 0); g.stroke();
  for (let i = 0; i < 9; i++) { g.strokeStyle = "rgba(200,150,90,.5)"; g.lineWidth = 4; g.beginPath(); g.arc(256, 150, 60 + i * 16, Math.PI, 0); g.stroke(); }
  for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) { const cx = 90 + x * 110, cy = 240 + y * 140; g.fillStyle = "#e0b040"; g.beginPath(); g.arc(cx, cy, 13, 0, 7); g.fill(); g.fillStyle = "#fff0a0"; g.beginPath(); g.arc(cx - 4, cy - 4, 4, 0, 7); g.fill(); }
  for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(30,15,5,${0.1 + r() * 0.15})`; g.fillRect(r() * 512, r() * 1024, 2, 18 + r() * 30); }
});
/** a Persian carpet: red field, a dark border, a central medallion */
const carpetTex = (key: string, field: string, border: string) => ctex(key, 512, 768, (g, r) => {
  g.fillStyle = border; g.fillRect(0, 0, 512, 768); g.fillStyle = field; g.fillRect(40, 40, 432, 688);
  g.strokeStyle = "#e8c070"; g.lineWidth = 8; g.strokeRect(30, 30, 452, 708); g.strokeRect(52, 52, 408, 664);
  g.fillStyle = "#1e2a4a"; g.beginPath(); g.ellipse(256, 384, 130, 200, 0, 0, 7); g.fill();
  g.fillStyle = "#e8c070"; g.beginPath(); g.ellipse(256, 384, 60, 100, 0, 0, 7); g.fill();
  g.fillStyle = field; g.beginPath(); g.ellipse(256, 384, 34, 60, 0, 0, 7); g.fill();
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; g.fillStyle = i % 2 ? "#e8c070" : "#f4ead0"; g.beginPath(); g.arc(256 + 160 * Math.cos(a), 384 + 250 * Math.sin(a), 10, 0, 7); g.fill(); }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.08})`; g.fillRect(r() * 512, r() * 768, 3, 3); }
});
/** plaster with a faint stain (Stone Town walls) */
const plasterTex = (key: string, base: string) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.06)" : "rgba(110,80,50,.06)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 60, 10 + r() * 30, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 14; i++) { g.fillStyle = "rgba(90,70,50,.08)"; g.fillRect(r() * 512, r() * 400, 6 + r() * 10, 60 + r() * 100); }
});
const sandTex = () => ctex("zsand", 512, 512, (g, r) => {
  g.fillStyle = "#e6cf9e"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? "rgba(170,130,80,.25)" : "rgba(255,245,220,.35)"; g.fillRect(r() * 512, r() * 512, 3, 2); }
  for (let i = 0; i < 30; i++) { g.fillStyle = "rgba(150,110,70,.1)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 30 + r() * 50, 12 + r() * 20, r() * 3, 0, 7); g.fill(); }
});
/** a wall map of the island (consulate) */
const islandMap = () => ctex("zMap", 1024, 768, (g, r) => {
  g.fillStyle = "#ead9b0"; g.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(150,110,60,${0.04 + r() * 0.05})`; g.beginPath(); g.arc(r() * 1024, r() * 768, 10 + r() * 40, 0, 7); g.fill(); }
  g.fillStyle = "#9cc4d6"; g.fillRect(30, 30, 964, 708);
  g.fillStyle = "#d8c08a"; g.strokeStyle = "#6a5030"; g.lineWidth = 5; g.beginPath();
  const pts = [[520, 80], [600, 160], [640, 300], [620, 420], [660, 560], [600, 690], [500, 700], [470, 560], [430, 430], [400, 300], [440, 160]];
  g.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) g.lineTo(x, y); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#c8282a"; g.beginPath(); g.arc(415, 360, 12, 0, 7); g.fill();
  g.strokeStyle = "#7a5a3a"; g.lineWidth = 16; g.strokeRect(10, 10, 1004, 748);
});
const paintingTex = (key: string, sky: string, body: string) => ctex(key, 320, 256, (g) => {
  g.fillStyle = sky; g.fillRect(0, 0, 320, 256); g.fillStyle = "#3a6a8a"; g.fillRect(0, 170, 320, 86);
  g.fillStyle = body; g.beginPath(); g.moveTo(60, 180); g.lineTo(260, 180); g.lineTo(230, 210); g.lineTo(90, 210); g.fill();
  g.fillStyle = "#f4f0e4"; g.beginPath(); g.moveTo(160, 60); g.lineTo(160, 175); g.lineTo(230, 175); g.fill(); g.fillStyle = "#2a2a2a"; g.fillRect(156, 50, 6, 130);
});

// ---------------- vehicles and big props ----------------
type HullOpts = { L: number; B: number; deck: number; keel: number; top: string; wale: string; wood: string; bottom: string; stern: THREE.Material };
const hullTex = (key: string, top: string, wale: string, wood: string, bottom: string) => ctex("hull" + key, 256, 512, (g, r) => {
  for (let y = 0; y < 512; y++) {
    const dt = Math.abs(y / 512 - 0.5) * 2;
    g.fillStyle = dt > 0.9 ? top : dt > 0.84 ? wale : dt > 0.78 ? top : dt > 0.72 ? wale : dt > 0.46 ? wood : bottom;
    g.fillRect(0, y, 256, 1);
  }
  g.globalAlpha = 0.25; g.fillStyle = "#1a1210";
  for (let y = 0; y < 512; y += 11) { const dt = Math.abs(y / 512 - 0.5) * 2; if (dt > 0.46 && dt < 0.72) g.fillRect(0, y, 256, 2); }
  for (let i = 0; i < 70; i++) { const y = r() * 512, dt = Math.abs(y / 512 - 0.5) * 2; if (dt > 0.46 && dt < 0.72) g.fillRect(r() * 256, y, 2, 10); }
  g.globalAlpha = 1;
});
const hull = (b: Batch, o: HullOpts) => {
  const { L, B, deck, keel } = o, NL = 28, NJ = 18, n = 2.6;
  const wOf = (s: number) => (s > 0.62 ? (B / 2) * Math.sqrt(Math.max(0, 1 - ((s - 0.62) / 0.38) ** 2)) : (B / 2) * (1 - 0.3 * ((0.62 - s) / 0.62) ** 2));
  const topOf = (s: number) => deck + 0.55 + 0.7 * (Math.abs(s - 0.5) * 2) ** 2.5;
  const botOf = (s: number) => keel * (s > 0.85 ? 1 - 0.75 * ((s - 0.85) / 0.15) ** 2 : s < 0.08 ? 1 - 0.35 * ((0.08 - s) / 0.08) ** 2 : 1);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const sec = (s: number, j: number): [number, number] => {
    const ph = (Math.PI * j) / NJ, c = Math.cos(ph), sn = Math.sin(ph), w = wOf(s), tp = topOf(s), bt = botOf(s);
    return [w * Math.sign(c) * Math.abs(c) ** (2 / n), tp - (tp - bt) * Math.abs(sn) ** (2 / n)];
  };
  for (let i = 0; i <= NL; i++) { const s = i / NL, z = -L / 2 + s * L; for (let j = 0; j <= NJ; j++) { const [x, y] = sec(s, j); pos.push(x, y, z); uv.push(z / 3, j / NJ); } }
  for (let i = 0; i < NL; i++) for (let j = 0; j < NJ; j++) { const a = i * (NJ + 1) + j, c = a + NJ + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  b.add(geo, lam(`hullM${o.top}${o.wood}`, () => ({ map: hullTex(o.top + o.wood, o.top, o.wale, o.wood, o.bottom), side: THREE.DoubleSide })));
  // the transom (stern face) as a fan
  const tp: number[] = [], tu: number[] = [], cy = (topOf(0) + botOf(0)) / 2;
  for (let j = 0; j < NJ; j++) { const [x0, y0] = sec(0, j), [x1, y1] = sec(0, j + 1); tp.push(0, cy, -L / 2, x0, y0, -L / 2, x1, y1, -L / 2); tu.push(0.5, 0.5, 0.5 + x0 / B, (y0 - botOf(0)) / (topOf(0) - botOf(0)), 0.5 + x1 / B, (y1 - botOf(0)) / (topOf(0) - botOf(0))); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute("uv", new THREE.Float32BufferAttribute(tu, 2)); tg.computeVertexNormals();
  b.add(tg, o.stern);
  // the deck
  const dp: number[] = [], du: number[] = [];
  for (let i = 0; i < NL; i++) { const s0 = i / NL, s1 = (i + 1) / NL, z0 = -L / 2 + s0 * L, z1 = -L / 2 + s1 * L, w0 = wOf(s0) * 0.98, w1 = wOf(s1) * 0.98;
    dp.push(-w0, deck, z0, w0, deck, z0, w1, deck, z1, -w0, deck, z0, w1, deck, z1, -w1, deck, z1); du.push(-w0 / 2, z0 / 2, w0 / 2, z0 / 2, w1 / 2, z1 / 2, -w0 / 2, z0 / 2, w1 / 2, z1 / 2, -w1 / 2, z1 / 2); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute("uv", new THREE.Float32BufferAttribute(du, 2)); dg.computeVertexNormals();
  b.add(dg, lam("deckPl", () => { const t = planksHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t, side: THREE.DoubleSide }; }));
  // the rail cap along the top edge
  for (const sd of [-1, 1]) for (let i = 0; i < NL; i++) { const s0 = i / NL, s1 = (i + 1) / NL;
    line(b, col("#5a3a22"), V(sd * wOf(s0), topOf(s0), -L / 2 + s0 * L), V(sd * wOf(s1), topOf(s1), -L / 2 + s1 * L), 0.06); }
  return { wOf, topOf };
};
/** a funnel: buff with a black cap; raked aft slightly */
const funnel = (b: Batch, z: number, deck: number, r: number, hgt: number, col0 = "#d8b46a") => {
  b.add(new THREE.CylinderGeometry(r, r * 1.04, hgt, 18).rotateX(-0.06).translate(0, deck + hgt / 2, z), col(col0));
  b.add(new THREE.CylinderGeometry(r * 1.08, r * 1.08, hgt * 0.15, 18).rotateX(-0.06).translate(0, deck + hgt * 0.935, z - Math.sin(0.06) * hgt * 0.435), col("#1c1a1e")); // sits on the leaning funnel's axis
  b.add(new THREE.CylinderGeometry(r * 1.2, r * 1.2, 0.18, 18).translate(0, deck + 0.09, z), col("#8a7a5a"));
};
/** a pole mast with a fighting top / crow's nest, a yard and stays */
const poleMast = (b: Batch, z: number, deck: number, hgt: number, rake: number, top: boolean, wOf: (s: number) => number, L: number, colM = "#c8a060") => {
  const geo = new THREE.CylinderGeometry(0.12, 0.22, hgt, 8).translate(0, hgt / 2, 0).rotateX(-rake).translate(0, deck, z);
  b.add(geo, col(colM));
  const tipZ = z - Math.sin(rake) * hgt, tipY = deck + Math.cos(rake) * hgt;
  if (top) b.add(new THREE.CylinderGeometry(0.9, 0.7, 0.8, 12).translate(0, deck + hgt * 0.55, z - Math.sin(rake) * hgt * 0.55), col("#e8e4da"));
  b.add(new THREE.CylinderGeometry(0.06, 0.06, 5.2, 6).rotateZ(Math.PI / 2).translate(0, deck + hgt * 0.72, z - Math.sin(rake) * hgt * 0.72), col("#3a3030"));
  const s = (z + L / 2) / L, w = wOf(Math.min(0.98, Math.max(0.02, s))) * 0.95, dark = col("#2a2420");
  for (const sd of [-1, 1]) for (const dz of [-1.2, 0.2]) line(b, dark, V(0, deck + hgt * 0.7, z - Math.sin(rake) * hgt * 0.7), V(sd * w, deck + 0.9, z + dz), 0.025);
  return V(0, tipY, tipZ);
};
/** a deck gun on a pivot with a shield; barrel along local +z (the hook gun is placed as its own vehicle) */
const deckGun = (b: Batch, s = 1, m?: THREE.Matrix4) => {
  const A = (geo: THREE.BufferGeometry, mat: THREE.Material) => b.add(geo, mat, m);
  A(new THREE.CylinderGeometry(0.42 * s, 0.55 * s, 0.7 * s, 14).translate(0, 0.35 * s, 0), col("#4a4e54"));
  A(boxGeo(V(-0.38 * s, 0.6 * s, -0.7 * s), V(0.38 * s, 1.15 * s, 0.6 * s)), col("#5a5e66"));
  A(new THREE.CylinderGeometry(0.95 * s, 0.95 * s, 1.2 * s, 18, 1, true, -Math.PI / 2.4, Math.PI / 1.2).translate(0, 1.1 * s, 0.1 * s), dbl("#6a6e76"));
  A(new THREE.CylinderGeometry(0.11 * s, 0.17 * s, 3.2 * s, 14).rotateX(Math.PI / 2).translate(0, 1.0 * s, 1.4 * s), col("#2e3034"));
  A(new THREE.CylinderGeometry(0.15 * s, 0.15 * s, 0.26 * s, 14).rotateX(Math.PI / 2).translate(0, 1.0 * s, 2.95 * s), col("#2e3034"));
  A(new THREE.CylinderGeometry(0.2 * s, 0.2 * s, 0.8 * s, 12).rotateX(Math.PI / 2).translate(0, 1.0 * s, -0.6 * s), col("#3a3c42"));
};
/** a Victorian steam warship (black hull, white upperworks, buff funnels and masts) or the Sultan's white yacht */
const steamer = (b: Batch, kind: "cruiser" | "gunboat" | "yacht", L: number, deck: number, noHook: boolean) => {
  const yacht = kind === "yacht", cru = kind === "cruiser", B = yacht ? L * 0.16 : cru ? L * 0.15 : L * 0.19;
  const { wOf } = hull(b, yacht
    ? { L, B, deck, keel: -2.0, top: "#f6f4ec", wale: "#d8a040", wood: "#f2f0e6", bottom: "#2a6a5a", stern: lam("sternY", () => ({ color: "#f2f0e6", side: THREE.DoubleSide })) }
    : { L, B, deck, keel: cru ? -3.4 : -2.4, top: "#1c1c22", wale: "#ece8dc", wood: "#22222a", bottom: "#8a2a22", stern: lam("sternW", () => ({ color: "#1c1c22", side: THREE.DoubleSide })) });
  const white = col(yacht ? "#f4f2ea" : "#ece8dc"), teak = col("#8a5a32");
  // deckhouses and the bridge
  const dh = yacht ? [-L * 0.22, L * 0.12] : cru ? [-L * 0.2, L * 0.18] : [-L * 0.16, L * 0.12];
  bx(b, yacht ? teak : white, -B * 0.3, deck, dh[0], B * 0.3, deck + 2.0, dh[1]);
  bx(b, col("#d8d0c0"), -B * 0.33, deck + 2.0, dh[0] - 0.2, B * 0.33, deck + 2.12, dh[1] + 0.2);
  for (let k = 0; k < Math.floor((dh[1] - dh[0]) / 1.6); k++) for (const sd of [-1, 1]) bx(b, col("#2a3a4a"), sd * B * 0.3 - 0.06, deck + 0.9, dh[0] + 0.6 + k * 1.6, sd * B * 0.3 + 0.06, deck + 1.5, dh[0] + 1.2 + k * 1.6);
  const bz = dh[1] - 1.2;
  bx(b, white, -B * 0.42, deck + 2.12, bz - 1.4, B * 0.42, deck + 3.4, bz + 0.6);
  bx(b, col("#2a3a4a"), -B * 0.38, deck + 2.7, bz + 0.52, B * 0.38, deck + 3.2, bz + 0.68); // stands 8 cm proud: no z-fight from 150 m
  bx(b, col("#d8d0c0"), -B * 0.5, deck + 3.4, bz - 1.6, B * 0.5, deck + 3.52, bz + 0.8);
  // funnels and ventilators
  const fz = cru ? [-L * 0.04, -L * 0.15] : yacht ? [-L * 0.04] : [-L * 0.06];
  for (const z of fz) funnel(b, z, deck + 2.0, yacht ? 0.8 : cru ? 1.25 : 1.0, yacht ? 4.6 : cru ? 7.5 : 6.2, yacht ? "#d8a850" : "#d8b46a");
  for (const [x, z] of [[B * 0.22, fz[0] + 2.2], [-B * 0.22, fz[0] + 2.2]] as const) {
    b.add(new THREE.CylinderGeometry(0.22, 0.22, 2.0, 10).translate(x, deck + 1.0, z), col("#d8b46a"));
    b.add(new THREE.TorusGeometry(0.3, 0.12, 8, 12, Math.PI).rotateY(Math.PI / 2).translate(x, deck + 2.1, z + 0.1), col("#d8b46a"));
  }
  // masts
  const rake = yacht ? 0.16 : 0.06;
  poleMast(b, L * (yacht ? 0.22 : 0.27), deck, yacht ? 15 : cru ? 20 : 16, rake, cru, wOf, L, yacht ? "#c89a5a" : "#c8a060");
  poleMast(b, -L * (yacht ? 0.26 : 0.3), deck, yacht ? 14 : cru ? 18 : 14, rake, cru, wOf, L, yacht ? "#c89a5a" : "#c8a060");
  // the bowsprit (yacht: a long clipper bowsprit with a gilded figurehead) / the ram bow plate
  if (yacht) {
    line(b, col("#c89a5a"), V(0, deck + 0.7, L / 2 - 0.5), V(0, deck + 2.0, L / 2 + 6.0), 0.13);
    b.add(new THREE.SphereGeometry(0.35, 10, 8).scale(0.6, 1, 1.2).translate(0, deck + 0.6, L / 2 + 0.3), col("#e0b040"));
    line(b, col("#2a2420"), V(0, deck + 1.95, L / 2 + 5.8), V(0, deck + 13, L * 0.22 - 2.2), 0.03);
    // a gilded stripe of scrollwork at the bow and stern
    for (const sd of [-1, 1]) bx(b, col("#e0b040"), sd * B * 0.48 - 0.03, deck + 0.2, L / 2 - 4.2, sd * B * 0.48 + 0.03, deck + 0.55, L / 2 - 1.2);
    // a pair of small guns on the yacht's starboard side (the palace side)
    for (const z of [L * 0.32, -L * 0.36]) { b.add(new THREE.CylinderGeometry(0.07, 0.1, 1.6, 10).rotateZ(Math.PI / 2).translate(-B * 0.5 - 0.5, deck + 0.75, z), col("#2e3034")); b.add(new THREE.CylinderGeometry(0.25, 0.3, 0.5, 12).translate(-B * 0.38, deck + 0.25, z), col("#4a4e54")); }
    // an awning aft
    bx(b, col("#f6f0dc"), -B * 0.38, deck + 2.5, -L * 0.48, B * 0.38, deck + 2.56, -L * 0.3);
    for (const sd of [-1, 1]) for (const z of [-L * 0.47, -L * 0.31]) line(b, col("#c89a5a"), V(sd * B * 0.36, deck, z), V(sd * B * 0.36, deck + 2.5, z), 0.04);
  } else {
    // broadside guns on both sides (with shields), the hook gun position left empty on the Thrush
    const gz = cru ? [L * 0.33, L * 0.08, -L * 0.24, -L * 0.38] : [L * 0.26, -L * 0.36];
    for (const z of gz) for (const sd of [-1, 1]) {
      if (noHook && sd < 0 && Math.abs(z - L * 0.26) < 0.5) continue;
      const w = wOf((z + L / 2) / L) * 0.62;
      deckGun(b, cru ? 1.1 : 0.9, new THREE.Matrix4().makeRotationY(sd > 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(sd * w, deck, z));
    }
    // ship's boats on davits, life rings, the stern ensign staff
    for (const sd of [-1, 1]) { bx(b, white, sd * B * 0.44 - 0.5, deck + 2.4, -L * 0.1 - 2.5, sd * B * 0.44 + 0.5, deck + 2.95, -L * 0.1 + 2.5); for (const dz of [-2.4, 2.4]) line(b, col("#2a2420"), V(sd * B * 0.47, deck + 0.6, -L * 0.1 + dz), V(sd * B * 0.47, deck + 3.6, -L * 0.1 + dz), 0.05); }
  }
  b.add(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6).rotateX(-0.25).translate(0, deck + 2.3, -L / 2 + 0.2), col("#c8a060"));
  // the deck: a few coils, ammunition boxes and a capstan forward
  b.add(new THREE.CylinderGeometry(0.4, 0.5, 0.6, 12).translate(0, deck + 0.3, L * 0.4), col("#5a5e66"));
  for (const [x, z] of [[B * 0.25, L * 0.36], [-B * 0.2, -L * 0.42]] as const) b.add(new THREE.TorusGeometry(0.3, 0.09, 6, 14).rotateX(Math.PI / 2).translate(x, deck + 0.17, z), col("#c8a870"));
};
/** a rowing cutter (6 m), bow +z, gunwale at y 0.5 */
const cutter = (b: Batch) => {
  hull(b, { L: 6.2, B: 1.9, deck: 0.25, keel: -0.45, top: "#f2f0e6", wale: "#2a3a5a", wood: "#f2f0e6", bottom: "#8a2a22", stern: lam("sternC", () => ({ color: "#f2f0e6", side: THREE.DoubleSide })) });
  for (const z of [-1.6, -0.4, 0.8, 2.0]) bx(b, col("#8a5a32"), -0.85, 0.32, z - 0.14, 0.85, 0.38, z + 0.14);
};
/** a dhow: a wooden hull with a raked mast and a lateen sail */
const dhow = (b: Batch, paint: string) => {
  hull(b, { L: 12, B: 3.4, deck: 1.0, keel: -1.0, top: paint, wale: "#2a2420", wood: "#8a6038", bottom: "#4a3a2a", stern: lam("sternD" + paint, () => ({ color: "#7a5232", side: THREE.DoubleSide })) });
  b.add(new THREE.CylinderGeometry(0.1, 0.16, 8, 8).translate(0, 4, 0).rotateX(0.18).translate(0, 1.0, 1.2), col("#6a4428"));
  const sail = new THREE.BufferGeometry().setFromPoints([V(0, 1.6, 6.2), V(0, 10.2, -1.6), V(0, 2.2, -3.4)]); sail.setIndex([0, 1, 2]); sail.computeVertexNormals();
  b.add(sail, dbl("#f0e6cc"));
  line(b, col("#5a3a22"), V(0, 1.6, 6.3), V(0, 10.3, -1.7), 0.07);
  bx(b, col("#6a4428"), -1.0, 1.0, -4.8, 1.0, 1.9, -3.2);
};
/** kind -> one vehicle group */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), dark = col("#1e1e22");
  const lights: THREE.Mesh[] = [];
  const wheel = (x: number, y: number, z: number, r: number) => {
    b.add(new THREE.TorusGeometry(r, 0.05, 6, 24).rotateY(Math.PI / 2).translate(x, y, z), col("#4a3020"));
    for (let k = 0; k < 6; k++) b.add(new THREE.CylinderGeometry(0.025, 0.025, 2 * r, 4).rotateX((k * Math.PI) / 6).translate(x, y, z), col("#6a4428"));
    b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10).rotateZ(Math.PI / 2).translate(x, y, z), dark);
  };
  if (kind === "cruiser" || kind === "gunboat" || kind === "yacht" || kind === "thrush") {
    const L = +paint, k2 = kind === "thrush" ? "gunboat" : kind;
    steamer(b, k2, L, kind === "cruiser" ? (L > 60 ? 3.2 : 3.0) : kind === "yacht" ? 2.0 : 2.4, kind === "thrush");
  } else if (kind === "deckgun") deckGun(b, 0.9);
  else if (kind === "cutter") cutter(b);
  else if (kind === "dhow") dhow(b, paint);
  else if (kind === "cannon") {
    // an old muzzle-loader on a wooden carriage (muzzle +z)
    wheel(-0.5, 0.55, -0.2, 0.55); wheel(0.5, 0.55, -0.2, 0.55);
    bx(b, col("#5a3a22"), -0.36, 0.4, -1.6, 0.36, 0.7, 0.4); bx(b, col("#5a3a22"), -0.12, 0.0, -2.6, 0.12, 0.25, -1.4);
    b.add(new THREE.CylinderGeometry(0.13, 0.19, 1.9, 14).rotateX(Math.PI / 2).translate(0, 0.86, 0.3), col(paint));
    b.add(new THREE.TorusGeometry(0.15, 0.04, 6, 14).translate(0, 0.86, 1.25), col(paint));
    b.add(new THREE.SphereGeometry(0.18, 10, 8).translate(0, 0.86, -0.7), col(paint));
  } else if (kind === "pole") {
    // the palace flagpole: a white mast with a gilded ball and a yard (origin at its foot, up +y)
    b.add(new THREE.CylinderGeometry(0.09, 0.2, POLE_H, 10).translate(0, POLE_H / 2, 0), col("#f2efe6"));
    b.add(new THREE.SphereGeometry(0.22, 10, 8).translate(0, POLE_H + 0.15, 0), col("#e0b040"));
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6).rotateZ(Math.PI / 2).translate(0, POLE_H * 0.72, 0), col("#f2efe6"));
    b.add(new THREE.CylinderGeometry(0.5, 0.6, 0.5, 12).translate(0, 0.25, 0), col("#d8ccb0"));
  } else if (kind === "crate") {
    bx(b, col("#9a7044"), -0.45, 0, -0.35, 0.45, 0.62, 0.35); for (const x of [-0.45, 0.45]) bx(b, col("#6a4a2c"), x - 0.03, -0.01, -0.37, x + 0.03, 0.66, 0.37);
    bx(b, col("#f4f0e4"), -0.4, 0.62, -0.3, 0.4, 0.64, 0.3);
  } else if (kind === "shells") {
    // a pile of spent brass shell cases on the desk
    for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.06 + 0.05 * (k % 3); b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 12).rotateZ(Math.PI / 2).rotateY(a).translate(r * Math.cos(a), 0.035 + 0.055 * Math.floor(k / 4), r * Math.sin(a)), col("#d8a838")); }
    for (let k = 0; k < 3; k++) b.add(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 12).translate(-0.24 + k * 0.09, 0.12, 0.22), col("#e0b040"));
  } else if (kind === "lantern") {
    // a hanging brass lantern with a warm glow (origin at the hook)
    line(b, col("#6a5020"), V(0, 0, 0), V(0, -0.6, 0), 0.015);
    b.add(new THREE.ConeGeometry(0.22, 0.25, 8).translate(0, -0.72, 0), col("#c8902a"));
    b.add(new THREE.CylinderGeometry(0.18, 0.14, 0.4, 8, 1, true).translate(0, -1.05, 0), dbl("#c8902a"));
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8).translate(0, -1.05, 0), glowM(8, 4.6, 1.6)); gl.layers.set(NOINK); g.add(gl); lights.push(gl);
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const l of lights) l.castShadow = false;
  return { g, lights };
};

/** a flat-roofed Stone Town house facing +z (or -x etc. by yaw) with a carved door and shutters */
const townHouse = (b: Batch, x: number, z: number, w: number, d: number, hgt: number, si: number) => {
  const walls = ["#efe8da", "#e6d3b0", "#f4f0e6", "#dcc39a", "#e8dcc8", "#d8b48a"], shut = ["#2a5a4a", "#5a3a22", "#2a4a6a", "#3a6a5a"];
  const wall = walls[si % 6];
  bx(b, lam("pl" + (si % 6), () => { const t = plasterTex("plT" + (si % 6), wall); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; }), x - w / 2, 0, z - d, x + w / 2, hgt, z, 2);
  b.add(quad(V(x - w / 2, 0, z + 0.15), V(x + w / 2, 0, z + 0.15), V(x + w / 2, hgt, z + 0.15), V(x - w / 2, hgt, z + 0.15)), lam(`zf${si % 6}_${w}_${hgt}`, () => ({ map: facadeHD(`zf${si % 6}_${w}_${hgt}`, w, hgt, { wall, shutter: shut[si % 4], door: true }) })));
  bx(b, col(wall), x - w / 2 - 0.1, hgt, z - d - 0.1, x + w / 2 + 0.1, hgt + 0.5, z + 0.1);
  if (si % 3 === 0) { bx(b, col("#7a5232"), x - w * 0.4, hgt * 0.55, z, x + w * 0.4, hgt * 0.55 + 0.15, z + 1.1); for (const dx of [-w * 0.38, w * 0.38]) bx(b, col("#7a5232"), x + dx - 0.05, hgt * 0.55, z + 0.95, x + dx + 0.05, hgt * 0.55 + 1.0, z + 1.05); bx(b, col("#7a5232"), x - w * 0.4, hgt * 0.55 + 0.9, z + 0.98, x + w * 0.4, hgt * 0.55 + 1.0, z + 1.08); }
};
/** a coconut palm: a leaning curved trunk and a crown of fronds */
const palm = (b: Batch, x: number, z: number, s: number, lean: number, yaw: number) => {
  const trunk = col("#8a6a48"), frond = dbl("#3f8a3a"), frond2 = dbl("#2f7a34");
  let px = x, py = 0, pz = z;
  const n = 6, hgt = 9 * s;
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n, dx = Math.cos(yaw) * lean * hgt, dz = Math.sin(yaw) * lean * hgt;
    const a = V(x + dx * u0 * u0, hgt * u0, z + dz * u0 * u0), c = V(x + dx * u1 * u1, hgt * u1, z + dz * u1 * u1);
    line(b, trunk, a, c, 0.24 * s * (1 - 0.35 * u0)); px = c.x; py = c.y; pz = c.z;
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + yaw, L = 3.6 * s, droop = 1.6 * s;
    const g = new THREE.PlaneGeometry(L, 0.9 * s, 4, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const xx = p.getX(i) + L / 2, yy = p.getY(i); p.setXYZ(i, xx, -droop * (xx / L) ** 2 + yy * 0.25, yy); }
    g.computeVertexNormals(); g.rotateY(-a).translate(px, py, pz);
    b.add(g, k % 2 ? frond : frond2);
  }
  for (let k = 0; k < 4; k++) b.add(new THREE.SphereGeometry(0.2 * s, 8, 6).translate(px + 0.25 * s * Math.cos(k * 1.6), py - 0.3 * s, pz + 0.25 * s * Math.sin(k * 1.6)), col("#6a8a2a"));
};
/** a veranda: a balcony slab at y, depth d, along x0..x1 in front of a facade at z0 (+z), posts, a railing and a roof lip */
const veranda = (b: Batch, x0: number, x1: number, z0: number, y: number, d: number, hgt: number, post: string, rail: string, slab: string) => {
  bx(b, col(slab), x0, y - 0.25, z0, x1, y, z0 + d);
  const n = Math.max(2, Math.round((x1 - x0) / 2.2));
  for (let k = 0; k <= n; k++) { const x = x0 + ((x1 - x0) * k) / n; b.add(new THREE.CylinderGeometry(0.12, 0.14, hgt, 8).translate(x, y + hgt / 2, z0 + d - 0.2), col(post)); }
  bx(b, col(rail), x0, y + 0.95, z0 + d - 0.26, x1, y + 1.05, z0 + d - 0.14);
  for (let x = x0 + 0.25; x < x1; x += 0.3) bx(b, col(rail), x - 0.025, y, z0 + d - 0.22, x + 0.025, y + 0.95, z0 + d - 0.18);
  bx(b, col(slab), x0 - 0.2, y + hgt, z0, x1 + 0.2, y + hgt + 0.2, z0 + d + 0.25);
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private disc: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<LName, THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private harbour = new THREE.Group(); private throne = new THREE.Group(); private office = new THREE.Group();
  private moon!: THREE.Mesh; private nightGlows: THREE.Mesh[] = []; private dayWin: THREE.MeshBasicMaterial[] = [];
  private waterTex!: THREE.Texture;
  private stars: THREE.Points;
  private cars = new Map<string, { g: THREE.Group; lights: THREE.Mesh[] }[]>();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit, shadowSize = 4096) {
    const R = this.root;
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.disc.frustumCulled = false; this.disc.layers.set(NOINK); R.add(this.disc);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    R.add(this.hemi, this.sun, this.sun.target);
    const pal = (k: LName) => LOOK[k].cloud;
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, pal("day"))), golden: [0, 1, 2, 3].map((k) => cloudHD(k, pal("golden"))), night: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))), lamp: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))) };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.position.set(Math.cos(a) * d, 90 + (i % 4) * 34, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- the harbour (HARBOUR): the sea (z > 0), the sea wall at z 0, the courtyard, the palace, the House of Wonders,
    //      the harem annex, Stone Town, palms, the waterfront east to the German consulate, dhows ----
    const Hg = this.harbour, hb = new Batch();
    { const E = 520;
      this.waterTex = water(); this.waterTex.wrapS = this.waterTex.wrapT = THREE.RepeatWrapping; this.waterTex.repeat.set(70, 70);
      hb.add(quad(V(-E, WY, E), V(E, WY, E), V(E, WY, 0.2), V(-E, WY, 0.2), 1, 1), lam("seaW", () => ({ map: this.waterTex })));
      hb.add(quad(V(-E, WY, 0.2), V(E, WY, 0.2), V(E, WY, -E), V(-E, WY, -E), 1, 1), lam("seaW", () => ({ map: this.waterTex })));
      const sand = lam("zsandM", () => { const t = sandTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      const stoneW = lam("zSeaWall", () => { const t = stoneHD("zSeaWallT", ["#d8ccb4", "#cbbfa6", "#e0d4bc", "#c4b69c"], "#9a8c74"); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      // the land and the sea wall (cap at y 0.35 along the water's edge)
      bx(hb, sand, -E, -0.6, -E, E, 0, -0.9, 30);
      bx(hb, stoneW, -E, WY - 1.2, -0.9, E, 0.0, 0.0, 3);
      bx(hb, col("#e8dcc4"), -E, 0.0, -0.5, E, 0.35, 0.0);
      // the beach slope below the wall between x -60 and -20 (the jetty there)
      bx(hb, col("#6a4a2a"), -23, 0.05, 0, -21, 0.3, 14); for (let k = 0; k < 6; k++) for (const x of [-23, -21.1]) bx(hb, col("#4a3020"), x, WY - 1, 1 + k * 2.4, x + 0.14, 0.3, 1.14 + k * 2.4);
      // the courtyard: a low front wall at z -1.6 with the gate (x -14..-9.5), side walls, sand
      const cw = col("#efe6d2");
      bx(hb, cw, -26, 0, -1.9, -14, 1.6, -1.5); bx(hb, cw, -9.5, 0, -1.9, 17, 1.6, -1.5);
      for (const x of [-14, -9.5]) { bx(hb, col("#e4d8c0"), x - 0.4, 0, -2.0, x + 0.4, 3.0, -1.4); hb.add(new THREE.SphereGeometry(0.35, 10, 8).translate(x, 3.2, -1.7), col("#e4d8c0")); }
      bx(hb, cw, -26, 0, -16, -25.6, 1.6, -1.5); bx(hb, cw, 17, 0, -14, 17.4, 1.6, -1.5);
      for (let x = -24; x < 16; x += 2.4) if (x < -15.2 || x > -9.4) bx(hb, col("#e4d8c0"), x, 1.6, -1.85, x + 1.2, 1.95, -1.55);
      // ---- the palace: main block x -15..15, front at z -14, two verandas, crenellated roof ----
      const palW = "#f4efe4", palM = lam("palFac", () => ({ map: facadeHD("zpal", 30, 13.5, { wall: palW, shutter: "#2a6a52", door: true }) }));
      bx(hb, lam("palPl", () => { const t = plasterTex("palPlT", palW); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; }), -15, 0, -27, 15, 13.5, -14, 3);
      hb.add(quad(V(-15, 0, -13.9), V(15, 0, -13.9), V(15, 13.5, -13.9), V(-15, 13.5, -13.9)), palM);
      veranda(hb, -15, 15, -14, 4.6, 2.4, 3.8, "#e8e0cc", "#7a5232", "#e0d6c0");
      veranda(hb, -15, 15, -14, 9.0, 2.4, 3.6, "#e8e0cc", "#7a5232", "#e0d6c0");
      for (let x = -14.6; x < 15; x += 1.6) bx(hb, col(palW), x, 13.5, -14.2, x + 0.9, 14.4, -13.8);
      bx(hb, col("#e4dac6"), -15.2, 13.3, -14.3, 15.2, 13.6, -13.7);
      // the palace door (a carved Zanzibar door) and the steps
      plane(Hg, 2.2, 3.4, lam("palDoor", () => ({ map: doorTex("palDoorT") })), -4, 1.7, -13.84);
      bx(hb, col("#e4d8c0"), -6, 0, -14, -2, 0.18, -12.8); bx(hb, col("#e4d8c0"), -5.6, 0.18, -14, -2.4, 0.34, -13.4);
      // the harem annex (west) and the House of Wonders (east) with its clock tower
      bx(hb, lam("haremPl", () => { const t = plasterTex("haremT", "#e6d3b0"); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; }), -42, 0, -32, -17, 10, -16, 3);
      hb.add(quad(V(-42, 0, -15.9), V(-17, 0, -15.9), V(-17, 10, -15.9), V(-42, 10, -15.9)), lam("haremFac", () => ({ map: facadeHD("zharem", 25, 10, { wall: "#e6d3b0", shutter: "#5a3a22", door: true }) })));
      veranda(hb, -42, -17, -16, 4.2, 2.0, 3.4, "#7a5232", "#7a5232", "#d8c8a8");
      const how = "#f2ede2";
      bx(hb, lam("howPl", () => { const t = plasterTex("howT", how); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; }), 20, 0, -28, 42, 15, -16, 3);
      hb.add(quad(V(20, 0, -15.9), V(42, 0, -15.9), V(42, 15, -15.9), V(20, 15, -15.9)), lam("howFac", () => ({ map: facadeHD("zhow", 22, 15, { wall: how, shutter: "#2a5a6a", door: true }) })));
      for (const y of [0.12, 5.0, 10.0]) veranda(hb, 20, 42, -16, y, 3.6, 4.8, "#d8d8d0", "#e8e8e0", "#e8e0cc");
      // the clock tower: x 29..33, z -16..-12, from the roof (15) to 25.5, a pyramid cap
      bx(hb, col(how), 29, 15, -16, 33, 25.5, -12);
      for (const y of [17.5, 24.5]) bx(hb, col("#e0d6c0"), 28.8, y, -16.2, 33.2, y + 0.3, -11.8);
      hb.add(new THREE.ConeGeometry(3.0, 3.2, 4).rotateY(Math.PI / 4).translate(31, 27.1, -14), col("#b8483a"));
      hb.add(new THREE.CylinderGeometry(0.06, 0.06, 2, 6).translate(31, 29.5, -14), col("#2a2a2a"));
      hb.add(new THREE.CircleGeometry(1.45, 40).translate(CLOCK[0], CLOCK[1], -11.93), col("#1e1e22"));
      // Stone Town behind: rows of flat-roofed houses, a minaret and a dome
      let si = 0;
      for (let row = 0; row < 4; row++) for (let x = -120; x < 130; si++) {
        const w = 6 + (si * 7) % 5, hgt = 7 + ((si * 3) % 4) * 1.6, z = -34 - row * 13 - (si % 3);
        if (!(row === 0 && x > -46 && x < 46)) townHouse(hb, x + w / 2, z, w, 10, hgt, si);
        x += w + 0.4;
      }
      // the waterfront houses beyond the palace east and west (front at z -6), leaving the consulate's plot
      for (let x = 46; x < 140; si++) { const w = 7 + (si % 3) * 2; if (x + w > CONSUL_X - 8 && x < CONSUL_X + 8) { x = CONSUL_X + 8; continue; } townHouse(hb, x + w / 2, -6.5, w, 9, 9 + (si % 3) * 2, si); x += w + 0.5; }
      for (let x = -130; x < -46; si++) { const w = 7 + (si % 3) * 2; townHouse(hb, x + w / 2, -6.5, w, 9, 9 + (si % 3) * 2, si); x += w + 0.5; }
      { const mx = -58, mz = -44; hb.add(new THREE.CylinderGeometry(1.2, 1.5, 22, 10).translate(mx, 11, mz), col("#f2ede2")); bx(hb, col("#e8e0cc"), mx - 1.8, 18, mz - 1.8, mx + 1.8, 18.6, mz + 1.8);
        hb.add(new THREE.CylinderGeometry(0.9, 1.0, 3, 10).translate(mx, 23.5, mz), col("#f2ede2")); hb.add(new THREE.ConeGeometry(1.1, 2.6, 10).translate(mx, 26.3, mz), col("#3a8a6a")); }
      hb.add(new THREE.SphereGeometry(5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(52, 12, -54), col("#e8e2d4"));
      // the German consulate at x 74: a two-storey house behind a walled front yard with a gate (x 73..75)
      { const cx = CONSUL_X; bx(hb, lam("gcPl", () => { const t = plasterTex("gcT", "#e8dcc8"); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; }), cx - 7, 0, -18, cx + 7, 8.5, -8, 2);
        hb.add(quad(V(cx - 7, 0, -7.9), V(cx + 7, 0, -7.9), V(cx + 7, 8.5, -7.9), V(cx - 7, 8.5, -7.9)), lam("gcFac", () => ({ map: facadeHD("zgc", 14, 8.5, { wall: "#e8dcc8", shutter: "#3a3a3a", door: true }) })));
        bx(hb, col("#b8483a"), cx - 7.3, 8.5, -18.3, cx + 7.3, 8.9, -7.7);
        bx(hb, col("#e4d8c0"), cx - 7, 0, -4.4, cx - 1.1, 2.2, -4.0); bx(hb, col("#e4d8c0"), cx + 1.1, 0, -4.4, cx + 7, 2.2, -4.0);
        for (const sd of [-1, 1]) { bx(hb, col("#d8ccb0"), cx + sd * 1.3 - 0.3, 0, -4.5, cx + sd * 1.3 + 0.3, 3.0, -3.9); hb.add(new THREE.SphereGeometry(0.28, 10, 8).translate(cx + sd * 1.3, 3.2, -4.2), col("#d8ccb0")); }
        bx(hb, col("#e4d8c0"), cx - 7, 0, -8, cx - 6.6, 2.2, -4.0); bx(hb, col("#e4d8c0"), cx + 6.6, 0, -8, cx + 7, 2.2, -4.0);
        hb.add(new THREE.CylinderGeometry(0.06, 0.1, 9, 8).translate(cx + 4.5, 4.5, -5.5), col("#f2efe6")); hb.add(new THREE.SphereGeometry(0.14, 8, 6).translate(cx + 4.5, 9.1, -5.5), col("#e0b040"));
        plane(Hg, 0.9, 0.62, lam("gcPlate", () => ({ map: signTexC("gcPlateT", "KAISERLICHES", "#f2ead0", "#2a2a2a", 768, 512, "serif", "DEUTSCHES KONSULAT") })), cx + 2.2, 1.7, -3.9); }
      // palms along the waterfront and in the courtyard; the old cannons' emplacement stones
      for (const [x, z, s, l, y] of [[-30, -3, 1.0, 0.12, 0.3], [-19, -3.5, 0.9, 0.18, 2.6], [16.5, -3, 1.05, 0.14, 0.8], [44, -3.5, 1.0, 0.16, 2.2], [56, -2.8, 0.95, 0.1, 0.4], [86, -3, 1.0, 0.15, 2.8], [-50, -3, 1.0, 0.14, 1.2], [-70, -3.5, 0.9, 0.12, 2.0], [64, -3, 0.8, 0.18, 1.0], [96, -3, 0.95, 0.12, 0.6]] as const) palm(hb, x, z, s, l, y);
      for (let i = 0; i < 18; i++) palm(hb, -110 + i * 13 + (i % 3) * 2, -30 - (i % 2) * 3, 1.15, 0.08, i * 1.3);
      // a mooring buoy and chain for the Glasgow, harbour posts
    }
    hb.build(Hg);
    // the clock dial face (painted numerals): the hands are effect cards in cast.ts
    plane(Hg, 2.7, 2.7, lam("clockDial", () => ({ map: ctex("clockDialT", 512, 512, (g) => {
      g.fillStyle = "#f4f0e4"; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill(); g.strokeStyle = "#1e1e22"; g.lineWidth = 16; g.stroke();
      g.fillStyle = "#1e1e22"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 54px serif";
      const R2 = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; g.fillText(R2[i], 256 + 196 * Math.cos(a), 256 + 196 * Math.sin(a)); }
      for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; g.fillRect(256 + 236 * Math.cos(a) - 3, 256 + 236 * Math.sin(a) - 3, 6, 6); }
    }), transparent: true, alphaTest: 0.5 })), CLOCK[0], CLOCK[1], -11.88);
    Hg.position.set(...HARBOUR); R.add(Hg);

    // ---- the throne hall (THRONE): white plaster, carved arches, carpets, the dais and throne at z 4..6, lanterns ----
    const Tg = this.throne, tb = new Batch(); NO_BOTTOM.add(tb);
    { const H = 6.8, wall = lam("thWall", () => { const t = plasterTex("thWallT", "#f2ead8"); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return { map: t }; });
      bx(tb, lam("thFloor", () => ({ map: stoneHD("thFloorT", ["#e8dcc4", "#d8c8a8", "#e8dcc4", "#cdbd9e"], "#9a8a6a") })), -7, -0.2, -9, 7, 0, 7, 2);
      bx(tb, wall, -7.2, 0, -9, -7, H, 7); bx(tb, wall, 7, 0, -9, 7.2, H, 7); bx(tb, wall, -7, 0, 7, 7, H, 7.2); bx(tb, wall, -7, 0, -9.2, 7, H, -9);
      bx(tb, col("#5a3a22"), -7, H, -9, 7, H + 0.3, 7);
      for (let z = -8; z < 7; z += 1.6) bx(tb, col("#4a2e1c"), -7, H - 0.3, z, 7, H, z + 0.3);
      // arcade of pointed arches along both side walls (piers + arches), niches with lamps
      for (const sd of [-1, 1]) for (let z = -7.5; z < 6; z += 3) {
        bx(tb, col("#e8dcc4"), sd * 6.2 - 0.4, 0, z - 0.4, sd * 6.2 + 0.4, 4.2, z + 0.4);
        const arch = new THREE.TorusGeometry(1.1, 0.22, 6, 16, Math.PI).rotateY(Math.PI / 2).translate(sd * 6.2, 4.2, z + 1.5); tb.add(arch, col("#e8dcc4"));
        bx(tb, col("#c8b490"), sd * 6.99 - 0.02, 1.0, z + 0.7, sd * 6.99 + 0.02, 3.6, z + 2.3);
      }
      // the dais and the throne: a carved teak chair with a red cushion, a carved arch behind with a red hanging
      bx(tb, col("#8a5a32"), -2.4, 0, 3.6, 2.4, 0.4, 6.4); bx(tb, col("#c8a050"), -2.42, 0.38, 3.58, 2.42, 0.44, 6.42);
      bx(tb, carpetM("thCarpet", "#a81e2a", "#2a2a4a"), -1.8, 0.0, -7.5, 1.8, 0.03, 3.6);
      bx(tb, col("#5a3420"), -0.75, 0.4, 4.2, 0.75, 0.95, 5.3); bx(tb, col("#b8202a"), -0.7, 0.95, 4.25, 0.7, 1.1, 5.25);
      bx(tb, col("#5a3420"), -0.75, 0.95, 5.2, 0.75, 2.9, 5.4); bx(tb, col("#c8a050"), -0.8, 2.85, 5.18, 0.8, 3.05, 5.44);
      for (const sd of [-1, 1]) { bx(tb, col("#5a3420"), sd * 0.75 - 0.1, 0.95, 4.2, sd * 0.75 + 0.1, 1.5, 5.3); tb.add(new THREE.SphereGeometry(0.12, 8, 6).translate(sd * 0.75, 1.55, 4.25), col("#e0b040")); }
      bx(tb, col("#a81e2a"), -1.6, 0.4, 6.8, 1.6, 4.6, 6.95);
      tb.add(new THREE.TorusGeometry(1.9, 0.25, 6, 18, Math.PI).translate(0, 4.4, 6.9), col("#c8a050"));
      for (const sd of [-1, 1]) bx(tb, col("#c8a050"), sd * 1.9 - 0.25, 0, 6.65, sd * 1.9 + 0.25, 4.4, 7.0);
      // low cushions (divans) along the side walls, a brass tray table, incense burners
      for (const sd of [-1, 1]) { bx(tb, col("#2a5a4a"), sd * 5.6 - 0.5, 0, -6, sd * 5.6 + 0.5, 0.42, 3.4); for (let z = -5.6; z < 3.4; z += 1.2) tb.add(new THREE.SphereGeometry(0.32, 10, 8).scale(1, 0.75, 1.2).translate(sd * 6.0, 0.72, z), col(z % 2 ? "#c8a050" : "#b8202a")); }
      tb.add(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 20).translate(2.6, 0.55, 1.6), col("#d8a838")); tb.add(new THREE.CylinderGeometry(0.1, 0.25, 0.52, 10).translate(2.6, 0.26, 1.6), col("#5a3420"));
      for (const [x, z] of [[2.6, 1.5], [2.8, 1.75]] as const) tb.add(new THREE.CylinderGeometry(0.07, 0.05, 0.16, 10).translate(x, 0.66, z), col("#e8e0d0"));
      // the arched windows on the back corners and the carved door on the front wall
      for (const x of [-4.4, 4.4]) { bx(tb, col("#5a3a22"), x - 1.1, 1.2, 6.88, x + 1.1, 4.4, 7.0); }
    }
    tb.build(Tg);
    { const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.1, 2.5) }); this.dayWin.push(wm);
      for (const x of [-4.4, 4.4]) { const w = plane(Tg, 1.9, 2.9, wm, x, 2.75, 6.86, Math.PI); w.layers.set(NOINK); for (const dx of [-0.32, 0.32]) bx2(Tg, x + dx, 2.75, 6.84, 2.9); }
      plane(Tg, 2.2, 3.4, lam("thDoor", () => ({ map: doorTex("thDoorT") })), 4.6, 1.7, -8.97);
      for (const [x, y, z] of [[-3.2, 6.8, 0], [3.2, 6.8, 0], [-3.2, 6.8, -4.5], [3.2, 6.8, -4.5], [0, 6.8, 2.5]] as const) { const v = vehicle("lantern", ""); v.g.position.set(x, y, z); Tg.add(v.g); this.nightGlows.push(...v.lights); }
      for (const sd of [-1, 1]) for (let z = -6; z < 6; z += 3) this.nightGlows.push(glow(Tg, sd * 6.9, 2.3, z + 1.5, 0.07, [7, 4.4, 1.8])); }
    Tg.position.set(...THRONE); R.add(Tg);

    // ---- the consulate office (OFFICE, x -5..5) and the admiral's cabin (CABIN, x 9..15 = Cb -3..3) ----
    const Og = this.office, ob = new Batch(); NO_BOTTOM.add(ob);
    { const H = 4.6, wall = lam("ofWall", () => { const t = plasterTex("ofWallT", "#e8e0c8"); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); return { map: t }; });
      bx(ob, lam("ofFloor", () => ({ map: planksHD() })), -5, -0.2, -5, 5, 0, 5, 2);
      bx(ob, wall, -5.2, 0, -5, -5, H, 5); bx(ob, wall, 5, 0, -5, 5.2, H, 5); bx(ob, wall, -5, 0, 5, 5, H, 5.2); bx(ob, wall, -5, 0, -5.2, 5, H, -5);
      bx(ob, col("#f2ead8"), -5, H, -5, 5, H + 0.2, 5);
      for (const [x0, z0, x1, z1] of [[-5, 4.9, 5, 5], [-5, -5, -4.9, 5], [4.9, -5, 5, 5]] as const) bx(ob, col("#6a4428"), x0, 0, z0, x1, 1.0, z1);
      bx(ob, carpetM("ofCarpet", "#7a2a2a", "#2a3a2a"), -2.4, 0, -2.6, 2.4, 0.02, 2.6);
      // the desk with a green leather top, the chair behind it, a lamp, an inkstand
      bx(ob, col("#5a3420"), -1.0, 0.72, -0.55, 1.0, 0.8, 0.55); bx(ob, col("#2e5a3a"), -0.9, 0.8, -0.45, 0.9, 0.81, 0.45);
      for (const sd of [-1, 1]) bx(ob, col("#4a2a18"), sd * 0.95 - 0.35, 0, -0.5, sd * 0.95 + 0.05 * sd, 0.72, 0.5);
      bx(ob, col("#4a2a18"), -0.35, 0.45, 0.75, 0.35, 0.5, 1.25); bx(ob, col("#4a2a18"), -0.35, 0.5, 1.2, 0.35, 1.35, 1.28);
      ob.add(new THREE.CylinderGeometry(0.08, 0.12, 0.35, 10).translate(0.7, 0.98, 0.25), col("#c8a040"));
      ob.add(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 12, 1, true).translate(0.7, 1.2, 0.25), dbl("#2e6a3a"));
      bx(ob, col("#2a2a2a"), -0.75, 0.81, 0.2, -0.45, 0.88, 0.38);
      // a bookcase, a filing cabinet, a hat stand, a ceiling fan
      bx(ob, col("#5a3420"), 3.2, 0, 4.3, 4.8, 3.0, 4.9); for (let k = 0; k < 4; k++) for (let j = 0; j < 7; j++) bx(ob, col(["#8a2a2a", "#2a4a6a", "#3a5a3a", "#6a5a3a"][(k + j) % 4]), 3.3 + j * 0.2, 0.15 + k * 0.72, 4.35, 3.46 + j * 0.2, 0.7 + k * 0.72, 4.5);
      bx(ob, col("#6a4428"), -4.8, 0, 1.0, -4.2, 1.4, 2.2);
      ob.add(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6).translate(0, H - 0.3, 0), col("#3a3030"));
      for (let k = 0; k < 4; k++) ob.add(new THREE.BoxGeometry(1.4, 0.03, 0.26).translate(0.75, 0, 0).rotateY((k * Math.PI) / 2).translate(0, H - 0.62, 0), col("#5a3a22"));
      // the window wall (z 5): a tall shuttered window with the harbour light, a Union flag on a staff in the corner
      bx(ob, col("#f4f0e4"), -1.8, 0.9, 4.86, 1.8, 3.9, 4.98);
      for (const sd of [-1, 1]) bx(ob, col("#2a6a52"), sd * 1.8 - 0.65 * sd - 0.6, 0.9, 4.7, sd * 1.8 - 0.65 * sd + 0.6, 3.9, 4.78);
      ob.add(new THREE.CylinderGeometry(0.035, 0.035, 2.8, 8).translate(-3.6, 1.4, 4.2), col("#c8a040"));
      // ---- the admiral's cabin: low teak panels, a curved deckhead, two portholes, a chart desk, a wall clock ----
      const CX = 12, teak = lam("cbTeak", () => ({ map: planksHD() }));
      bx(ob, teak, CX - 3, -0.2, -4, CX + 3, 0, 1.6, 2);
      bx(ob, col("#8a5a32"), CX - 3.2, 0, -4, CX - 3, 2.7, 1.6); bx(ob, col("#8a5a32"), CX + 3, 0, -4, CX + 3.2, 2.7, 1.6); bx(ob, col("#8a5a32"), CX - 3, 0, 1.6, CX + 3, 2.7, 1.8);
      bx(ob, col("#f2ead8"), CX - 3, 2.7, -4, CX + 3, 2.85, 1.6); for (let z = -3.6; z < 1.6; z += 0.9) bx(ob, col("#6a4428"), CX - 3, 2.55, z, CX + 3, 2.7, z + 0.16);
      for (const x of [CX - 3, CX + 3, CX - 1, CX + 1]) bx(ob, col("#6a4428"), x - 0.06, 0, 1.52, x + 0.06, 2.7, 1.62);
      bx(ob, col("#5a3420"), CX - 0.9, 0.72, -0.25, CX + 0.9, 0.8, 0.6); bx(ob, col("#4a2a18"), CX - 0.85, 0, -0.2, CX - 0.55, 0.72, 0.55); bx(ob, col("#4a2a18"), CX + 0.55, 0, -0.2, CX + 0.85, 0.72, 0.55);
      bx(ob, col("#4a2a18"), CX - 0.3, 0.45, 0.85, CX + 0.3, 0.5, 1.3); bx(ob, col("#4a2a18"), CX - 0.3, 0.5, 1.25, CX + 0.3, 1.3, 1.32);
      ob.add(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 24).rotateX(Math.PI / 2).translate(CX + 0.35, 2.05, 1.5), col("#c8a040"));
      for (const x of [CX - 1.9, CX + 1.9]) ob.add(new THREE.TorusGeometry(0.32, 0.07, 8, 20).translate(x, 1.65, 1.55), col("#c8a040"));
      ob.add(new THREE.CylinderGeometry(0.1, 0.13, 0.3, 10).translate(CX - 0.55, 0.95, 0.35), col("#c8a040"));
    }
    ob.build(Og);
    { const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.1, 2.5) }); this.dayWin.push(wm);
      const w = plane(Og, 2.2, 2.8, wm, 0, 2.4, 4.85, Math.PI); w.layers.set(NOINK); for (const dx of [-0.37, 0.37]) bx2(Og, dx, 2.4, 4.82, 2.8);
      plane(Og, 1.6, 1.2, lam("ofMap", () => ({ map: islandMap() })), -4.98, 2.4, -1.2, Math.PI / 2);
      plane(Og, 1.1, 0.88, lam("ofPaint", () => ({ map: paintingTex("ofPaintT", "#bcd4e4", "#6a4428") })), 4.98, 2.5, -1.0, -Math.PI / 2);
      for (const x of [12 - 1.9, 12 + 1.9]) { const p2 = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), wm); p2.position.set(x, 1.65, 1.57); p2.rotation.y = Math.PI; p2.layers.set(NOINK); Og.add(p2); }
      plane(Og, 0.52, 0.52, lam("cbClock", () => ({ map: ctex("cbClockT", 256, 256, (g) => { g.fillStyle = "#f4f0e4"; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.fillStyle = "#1e1e22"; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillRect(128 + 100 * Math.cos(a) - 5, 128 + 100 * Math.sin(a) - 5, 10, 10); } g.lineCap = "round"; g.strokeStyle = "#1e1e22"; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 60, 128); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 128 - 92); g.stroke(); }), transparent: true, alphaTest: 0.5 })), 12.35, 2.05, 1.46, Math.PI);
      this.nightGlows.push(glow(Og, 0.7, 1.16, 0.25, 0.09, [7, 4.6, 2]));
      this.nightGlows.push(glow(Og, 12 - 0.55, 1.15, 0.35, 0.08, [7, 4.6, 2]));
      { const v = vehicle("lantern", ""); v.g.position.set(12, 2.6, -0.8); Og.add(v.g); this.nightGlows.push(...v.lights); } }
    Og.position.set(...OFFICE); R.add(Og);

    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 1.9), fog: false })); this.moon.layers.set(NOINK); R.add(this.moon);
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.cos(el) * Math.sin(az) * 900); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(2.2, 2.2, 2.4), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
    void FPS;
  }


  private shadowRCache = new Map<number, number>();
  private shotShadowR(id: number, s: ShotDef) {
    let r = this.shadowRCache.get(id);
    if (r === undefined) {
      let d = 0;
      for (let f = s.a; f < s.b; f += 2) { const c = camAt(id, f); d = Math.max(d, Math.hypot(c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2])); }
      r = Math.ceil(THREE.MathUtils.clamp(d * 1.15 + 9, 8, 90)); this.shadowRCache.set(id, r);
    }
    return r;
  }
  private shotSun(id: number, s: ShotDef) {
    let v = this.sunCache.get(id);
    if (v) return v;
    const L = LIGHTS[s.light];
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }
  private placeCars(list: CarPlace[]) {
    const used = new Map<string, number>();
    for (const c of list) {
      const key = `${c.kind}|${c.color}`, n = used.get(key) ?? 0;
      let arr = this.cars.get(key);
      if (!arr) { arr = []; this.cars.set(key, arr); }
      while (arr.length <= n) { const v = vehicle(c.kind, c.color); this.root.add(v.g); arr.push(v); }
      const v = arr[n]; used.set(key, n + 1);
      v.g.visible = true; v.g.position.set(c.x, c.y ?? 0, c.z); v.g.scale.set(c.s ?? 1, (c.s ?? 1) * (c.sy ?? 1), c.s ?? 1); v.g.rotation.set(c.pitch ?? 0, c.yaw, c.roll ?? 0, "YXZ");
    }
    for (const [key, arr] of this.cars) { const n = used.get(key) ?? 0; for (let i = n; i < arr.length; i++) arr[i].g.visible = false; }
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const inside = s.set === "throne" || s.set === "office";
    const warm = inside && (s.light === "lamp" || s.light === "golden");
    const nightOut = !inside && s.light === "night";
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    // stable shadows: one shadow-box size per shot (the widest it needs over the shot) and the box centre snapped to
    // whole shadow texels in light space, so shadow edges never swim or crawl on the facades while the camera moves
    let Rr = this.shotShadowR(id, s);
    if (inside) Rr = 12;
    { const right = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), up = sunDir.clone().cross(right).normalize();
      const tx = (2 * Rr) / this.sun.shadow.mapSize.x, a = focus.dot(right), b = focus.dot(up);
      const sf = focus.clone().addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up, Math.round(b / tx) * tx - b);
      this.sun.position.copy(sf).addScaledVector(sunDir, 300); this.sun.target.position.copy(sf); }
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 600; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    CARD_K.uGain.value = s.light === "night" ? 0.9 : s.light === "lamp" ? 0.97 : 1.03;
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.4, 0.34); TONE.uShadeLift.value.set(0.08, 0.06, 0.06); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (!inside && s.light === "day") { this.fog.near = 60; this.fog.far = 520; }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    if (warm && s.light === "lamp") { CHAR.uCharTint.value.set(1.0, 0.84, 0.68); TONE.uLitCol.value.set(0.95, 0.74, 0.56); TONE.uShadeCol.value.set(0.34, 0.26, 0.32); this.fog.near = 7; this.fog.far = 30; this.fog.color.setRGB(0.07, 0.04, 0.05); }
    if (nightOut) { TONE.uLitCol.value.set(0.46, 0.52, 0.8); TONE.uShadeCol.value.set(0.13, 0.15, 0.3); TONE.uShadeLift.value.set(0.02, 0.03, 0.06); CHAR.uCharTint.value.set(0.86, 0.8, 0.92); }
    if (warm && s.light === "golden") { CHAR.uCharTint.value.set(1.0, 0.88, 0.72); TONE.uLitCol.value.set(1.35, 1.0, 0.7); }
    if (nightOut) { this.fog.near = 20; this.fog.far = 160; }
    scene.fog = this.fog; scene.background = null;
    const storm = 0;
    // toon light: flat tones from one side, people always bright
    TONE.uFlat.value = 1; TONE.uBounce.value.set(0, 0, 0); CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uCharShade.value = 1; CHAR.uSideTint.value.set(1, 1, 1); CHAR.uCharTint.value.lerp(new THREE.Vector3(1, 1, 1), nightOut ? 0.55 : 0.8); CARD_K.uGain.value = nightOut ? 1.0 : 1.08;
    if (s.light === "day" && !inside && !storm) { TONE.uLitCol.value.set(1.16, 1.13, 1.08); TONE.uShadeCol.value.set(0.34, 0.33, 0.47); TONE.uShadeLift.value.set(0.04, 0.045, 0.1); } else if (inside && (s.light === "day" || s.light === "lamp") && !(s as { pit?: boolean }).pit) { TONE.uLitCol.value.set(1.13, 1.02, 0.9); TONE.uShadeCol.value.set(0.84, 0.72, 0.7); TONE.uShadeLift.value.set(0.05, 0.04, 0.04); }
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden" && !inside;
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.06).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    this.stars.visible = nightOut; this.stars.position.copy(cam.position);
    this.moon.visible = nightOut; if (nightOut) { this.moon.position.set(cam.position.x + 120, cam.position.y + 140, cam.position.z + 280); this.moon.lookAt(cam.position); }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.harbour.visible = s.set === "harbour"; this.throne.visible = s.set === "throne"; this.office.visible = s.set === "office";
    for (const g2 of this.nightGlows) g2.visible = s.light === "lamp" || s.light === "night" || (s.set === "throne" && s.light === "golden");
    for (const wm of this.dayWin) { const [r1, g1, b1] = s.light === "lamp" ? [0.12, 0.16, 0.36] : s.light === "golden" ? [2.6, 1.8, 1.0] : [1.9, 2.1, 2.5]; wm.color.setRGB(r1, g1, b1); }
    this.waterTex.offset.set((t * 0.004) % 1, (t * 0.0016) % 1);
    // ---- cast + effects + props ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const vd = cam.getWorldDirection(V(0, 0, 0)), yawAll = Math.atan2(-vd.x, -vd.z); let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, hgt, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, hgt, kk, p.draw);
      a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? yawAll, p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = true;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(Math.abs(p.w), p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft); e2.mesh.castShadow = !p.soft && !p.flat && p.w > 0.2 && p.z > cam.position.z - 40; e2.mesh.visible = true; e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else if (p.yaw !== undefined) e2.mesh.rotation.set(0, p.yaw, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e3 of fused) e3.bind();
    return focus;
  }
}

/** window mullions (thin gold bars) */

/** window mullions (thin bars) */
function bx2(parent: THREE.Object3D, x: number, y: number, z: number, hgt = 4.4) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, hgt, 0.04), col("#e8e0cc")); m.position.set(x, y, z); parent.add(m);
}
const carpetM = (key: string, f: string, b: string) => lam(key, () => ({ map: carpetTex(key + "T", f, b) }));
