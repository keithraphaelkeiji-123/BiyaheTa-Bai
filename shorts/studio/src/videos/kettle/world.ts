import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, Kit } from "./build";
import { ctex, cloudHD, grassHD, planksHD, stoneHD, cobbleHD, facadeHD, water, roofHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, RIVER, PALACE, HALL, WY, camAt, ShotDef } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

const col = (c: string) => lam("c" + c, () => ({ color: c }));
const dbl = (c: string) => lam("d" + c, () => ({ color: c, side: THREE.DoubleSide }));
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
const discTex = () => ctex("sunDisc2", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const starTex = () => ctex("starDot", 64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
const signTexC = (key: string, text: string, bg: string, fg: string, w = 1024, h = 256, font = "serif", sub = "", fit = 0.86) => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; let px = Math.floor(h * (sub ? 0.46 : 0.55)); g.font = `bold ${px}px ${font}`;
  const tw = g.measureText(text).width; if (tw > w * fit) { px = Math.floor((px * w * fit) / tw); g.font = `bold ${px}px ${font}`; }
  g.fillText(text, w / 2, sub ? h * 0.4 : h / 2 + 4);
  if (sub) { g.font = `bold ${Math.floor(h * (fit < 0.8 ? 0.16 : 0.2))}px ${font}`; g.fillText(sub, w / 2, h * 0.76); }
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
const tree = (b: Batch, x: number, z: number, s: number, c = "#4f9a46") => {
  b.add(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 6).translate(x, 1.1 * s, z), col("#5a3e2a"));
  b.add(new THREE.IcosahedronGeometry(1.5 * s, 1).scale(1, 0.9, 1).translate(x, 3.0 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(1.0 * s, 1).translate(x + 0.7 * s, 3.6 * s, z + 0.3 * s), col(c));
};
const poplar = (b: Batch, x: number, z: number, s: number) => {
  b.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.6 * s, 6).translate(x, 0.8 * s, z), col("#5a3e2a"));
  b.add(new THREE.SphereGeometry(1, 10, 8).scale(1.0 * s, 3.6 * s, 1.0 * s).translate(x, 4.4 * s, z), col("#3f8a44"));
};

// ---------------- painted textures ----------------
/** the hull: bands across v (0 = port deck edge, .5 = keel, 1 = starboard deck edge), planks along u */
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
const sternTex = (key: string, base: string, gold: string, glass: string) => ctex("stern" + key, 512, 512, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  g.fillStyle = gold; g.fillRect(0, 60, 512, 22); g.fillRect(0, 300, 512, 18);
  for (let k = 0; k < 4; k++) { const x = 70 + k * 100; g.fillStyle = gold; g.fillRect(x - 8, 110, 76, 150); g.fillStyle = glass; g.fillRect(x, 120, 60, 130); g.fillStyle = gold; g.fillRect(x + 27, 120, 6, 130); }
  g.fillStyle = gold; g.beginPath(); g.ellipse(256, 400, 90, 40, 0, 0, 7); g.fill();
});
const mapTex = () => ctex("scheldtMap", 1536, 920, (g, r) => {
  g.fillStyle = "#ead9b0"; g.fillRect(0, 0, 1536, 920);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(150,110,60,${0.04 + r() * 0.06})`; g.beginPath(); g.arc(r() * 1536, r() * 920, 10 + r() * 40, 0, 7); g.fill(); }
  // the sea on the right
  g.fillStyle = "#8fb8d0"; g.beginPath(); g.moveTo(1240, 0); g.bezierCurveTo(1180, 300, 1300, 600, 1220, 920); g.lineTo(1536, 920); g.lineTo(1536, 0); g.fill();
  for (let i = 0; i < 18; i++) { g.strokeStyle = "rgba(60,100,140,.5)"; g.lineWidth = 3; g.beginPath(); const x = 1300 + (i % 4) * 55, y = 60 + i * 48; g.moveTo(x, y); g.quadraticCurveTo(x + 16, y - 10, x + 32, y); g.stroke(); }
  // the river: Antwerp (left) to the sea (right)
  const path = (w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(220, 520); g.bezierCurveTo(420, 640, 560, 360, 760, 420); g.bezierCurveTo(960, 480, 1060, 300, 1260, 380); g.stroke(); };
  path(70, "#5a7a9a"); path(54, "#8fb8d0");
  // Antwerp: little towers
  for (let k = 0; k < 6; k++) { const x = 120 + k * 26, y = 470 + (k % 2) * 10; g.fillStyle = "#b8543a"; g.fillRect(x, y, 20, 40); g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 10, y - 18); g.lineTo(x + 23, y); g.fill(); }
  g.fillStyle = "#6a4a3a"; g.fillRect(186, 400, 14, 110); g.beginPath(); g.moveTo(180, 400); g.lineTo(193, 350); g.lineTo(206, 400); g.fill();
  // the Dutch fort and the chain across the mouth
  g.fillStyle = "#c0603a"; g.beginPath(); const fx = 1140, fy = 470; for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, rr = k % 2 ? 26 : 50; g.lineTo(fx + rr * Math.cos(a), fy + rr * Math.sin(a)); } g.fill();
  g.strokeStyle = "#3a2a2a"; g.lineWidth = 9; g.setLineDash([18, 10]); g.beginPath(); g.moveTo(1200, 300); g.lineTo(1170, 440); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#c8282a"; g.font = "bold 70px serif"; g.textAlign = "center"; g.fillText("X", 1190, 395);
  g.fillStyle = "#3a2a20"; g.font = "bold 58px serif"; g.fillText("ANTWERP", 250, 620); g.font = "italic bold 46px serif"; g.fillText("Scheldt", 720, 330);
  g.save(); g.translate(1420, 520); g.rotate(-Math.PI / 2); g.font = "bold 50px serif"; g.fillText("NORTH SEA", 0, 0); g.restore();
  // compass + border
  g.strokeStyle = "#7a5a3a"; g.lineWidth = 18; g.strokeRect(14, 14, 1508, 892); g.lineWidth = 4; g.strokeRect(40, 40, 1456, 840);
  g.fillStyle = "#3a2a20"; g.beginPath(); g.moveTo(140, 200); g.lineTo(160, 120); g.lineTo(180, 200); g.fill(); g.font = "bold 40px serif"; g.fillText("N", 160, 100);
});
/** a flag painted on a canvas (used for banners in the sets) */
const eagleFlag = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "#f0c030"; g.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2, s = h / 200;
  g.fillStyle = "#1a1a1e";
  g.beginPath(); g.ellipse(cx, cy + 10 * s, 26 * s, 44 * s, 0, 0, 7); g.fill();
  for (const d of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + d * 14 * s, cy - 10 * s); g.lineTo(cx + d * 90 * s, cy - 60 * s); g.lineTo(cx + d * 80 * s, cy - 20 * s); g.lineTo(cx + d * 96 * s, cy - 10 * s); g.lineTo(cx + d * 74 * s, cy + 10 * s); g.lineTo(cx + d * 84 * s, cy + 30 * s); g.lineTo(cx + d * 20 * s, cy + 30 * s); g.fill();
    g.beginPath(); g.arc(cx + d * 22 * s, cy - 52 * s, 13 * s, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx + d * 30 * s, cy - 56 * s); g.lineTo(cx + d * 46 * s, cy - 50 * s); g.lineTo(cx + d * 30 * s, cy - 46 * s); g.fill();
    g.fillRect(cx + d * 6 * s - 4 * s, cy - 44 * s, 8 * s, 20 * s);
  }
  g.beginPath(); g.moveTo(cx - 20 * s, cy + 50 * s); g.lineTo(cx, cy + 80 * s); g.lineTo(cx + 20 * s, cy + 50 * s); g.fill();
};
const damask = (key: string, base: string, ink: string, lily = false) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  g.fillStyle = ink;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const cx = x * 128 + (y % 2) * 64 + 32, cy = y * 128 + 64;
    if (lily) { g.beginPath(); g.ellipse(cx, cy - 14, 7, 20, 0, 0, 7); g.fill(); for (const d of [-1, 1]) { g.beginPath(); g.ellipse(cx + d * 14, cy - 4, 6, 15, d * 0.7, 0, 7); g.fill(); } g.fillRect(cx - 16, cy + 8, 32, 5); g.fillRect(cx - 3, cy + 8, 6, 16); }
    else { g.beginPath(); g.ellipse(cx, cy, 14, 26, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx, cy, 26, 10, 0, 0, 7); g.fill(); }
  }
  for (let i = 0; i < 300; i++) { g.fillStyle = r() > 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.04)"; g.fillRect(r() * 512, r() * 512, 6, 6); }
});
const paintingTex = (key: string, sky: string, body: string) => ctex(key, 256, 320, (g) => {
  g.fillStyle = sky; g.fillRect(0, 0, 256, 320); g.fillStyle = "#3a4a2a"; g.fillRect(0, 230, 256, 90);
  g.fillStyle = body; g.beginPath(); g.ellipse(128, 250, 70, 110, 0, Math.PI, 0); g.fill();
  g.fillStyle = "#f2d2b0"; g.beginPath(); g.arc(128, 110, 38, 0, 7); g.fill(); g.fillStyle = "#e8e4dc"; g.beginPath(); g.arc(128, 86, 40, Math.PI, 0); g.fill();
  g.fillStyle = "#2a2a2a"; g.fillRect(112, 108, 6, 6); g.fillRect(138, 108, 6, 6);
});

// ---------------- vehicles and big props ----------------
type HullOpts = { L: number; B: number; deck: number; keel: number; top: string; wale: string; wood: string; bottom: string; stern: THREE.Material };
/** a rounded wooden hull, bow +z, the waterline at y 0, local +x = port; returns the half-width at a length fraction */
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
const sailGeo = (w0: number, w1: number, hgt: number, bulge: number) => {
  const g = new THREE.PlaneGeometry(1, hgt, 8, 5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), v = y / hgt + 0.5, w = w1 + (w0 - w1) * v;
    p.setX(i, x * w); p.setZ(i, bulge * Math.sin(Math.PI * (x + 0.5)) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1))); }
  g.computeVertexNormals(); return g;
};
/** a square-rigged mast at local z, with yards and sails (furl 0..1 shrinks the sails up to the yards) */
const mast = (b: Batch, z: number, deck: number, hgt: number, span: number, wOf: (s: number) => number, L: number, sail: THREE.Material, dark: THREE.Material, furl = 0) => {
  b.add(new THREE.CylinderGeometry(0.13, 0.2, hgt, 8).translate(0, deck + hgt / 2, z), col("#6a4428"));
  const ys = [deck + hgt * 0.36, deck + hgt * 0.62, deck + hgt * 0.84], ws = [span, span * 0.8, span * 0.58];
  ys.forEach((y, k) => {
    b.add(new THREE.CylinderGeometry(0.07, 0.07, ws[k] + 0.6, 6).rotateZ(Math.PI / 2).translate(0, y, z + 0.18), col("#5a3a22"));
    const top = y, bot = (k === 0 ? deck + 2.2 : ys[k - 1]) + 0.1, sh = (top - bot) * (1 - 0.8 * furl);
    if (sh > 0.2) b.add(sailGeo(ws[k], k === 0 ? ws[k] * 1.04 : ws[k - 1] * 0.96, sh, 0.45 * (1 - furl)).translate(0, top - sh / 2, z + 0.32), sail);
    else b.add(new THREE.CylinderGeometry(0.16, 0.16, ws[k], 6).rotateZ(Math.PI / 2).translate(0, y - 0.18, z + 0.28), sail);
  });
  b.add(new THREE.SphereGeometry(0.16, 8, 6).translate(0, deck + hgt + 0.1, z), col("#c8a040"));
  const s = (z + L / 2) / L, w = wOf(Math.min(0.98, Math.max(0.02, s))) * 0.95;
  for (const sd of [-1, 1]) for (const dz of [-0.8, -0.1, 0.6]) line(b, dark, V(0, deck + hgt * 0.7, z), V(sd * w, deck + 0.55, z + dz), 0.022);
};
const shipBuild = (b: Batch, kind: "louis" | "dolfijn" | "merchant", paint: string) => {
  const dark = col("#2a2420"), sail = dbl(kind === "dolfijn" ? "#efe6d0" : "#f6efdc");
  if (kind === "dolfijn") {
    const L = 22, deck = 1.9;
    const { wOf } = hull(b, { L, B: 6.0, deck, keel: -1.7, top: "#2a2a30", wale: "#d8a040", wood: "#3a2e2a", bottom: "#6a3a2a", stern: lam("sternD", () => ({ map: sternTex("D", "#2a3050", "#e0b040", "#bfe0f0") })) });
    // gun ports with red lids and barrels along both sides
    for (let k = 0; k < 7; k++) { const z = -7.5 + k * 2.4, s = (z + L / 2) / L, w = wOf(s);
      for (const sd of [-1, 1]) { const x = sd * (w * 0.985); bx(b, col("#141216"), x - 0.06, 1.0, z - 0.3, x + 0.06, 1.5, z + 0.3); bx(b, col("#b8282e"), x - 0.05 + sd * 0.04, 1.52, z - 0.32, x + 0.05 + sd * 0.04, 1.62, z + 0.32);
        b.add(new THREE.CylinderGeometry(0.1, 0.13, 1.2, 10).rotateZ(Math.PI / 2).translate(x + sd * 0.45, 1.25, z), col("#2a2a2e")); } }
    for (const [z, h, sp] of [[6.2, 15, 8.4], [0.4, 16.5, 9.2], [-5.6, 12, 6.6]] as const) mast(b, z, deck, h, sp, wOf, L, sail, dark);
    line(b, col("#6a4428"), V(0, deck + 0.8, L / 2 - 0.2), V(0, deck + 3.4, L / 2 + 5.2), 0.12);
    line(b, dark, V(0, deck + 3.3, L / 2 + 5.0), V(0, deck + 13.5, 6.2), 0.025); line(b, dark, V(0, deck + 15, 6.2), V(0, deck + 15.4, 0.4), 0.025);
    b.add(new THREE.BufferGeometry().setFromPoints([V(0, deck + 3.1, L / 2 + 4.6), V(0, deck + 12.4, 6.5), V(0, deck + 1.2, L / 2 - 0.4)]).setIndex([0, 1, 2]), sail);
    // the quarterdeck, the stern lantern and staff
    bx(b, col("#4a3020"), -2.4, deck, -L / 2 + 0.2, 2.4, deck + 0.6, -L / 2 + 4.2); bx(b, col("#d8a040"), -2.45, deck + 0.55, -L / 2 + 0.15, 2.45, deck + 0.65, -L / 2 + 4.25);
    b.add(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 6).rotateX(-0.3).translate(0, deck + 2.6, -L / 2 - 0.6), col("#6a4428"));
    b.add(new THREE.CylinderGeometry(0.22, 0.28, 0.6, 8).translate(0, deck + 1.9, -L / 2 + 0.1), col("#d8a040"));
  } else {
    const L = 16, deck = 1.4, merch = kind === "merchant";
    const { wOf } = hull(b, { L, B: 4.6, deck, keel: -1.4, top: paint, wale: "#1e1a1a", wood: "#7a5232", bottom: "#3a2a22", stern: lam("sternL" + paint, () => ({ map: sternTex("L" + paint, "#5a3a22", paint, "#bfe0f0") })) });
    mast(b, 3.6, deck, 12.5, 7.0, wOf, L, sail, dark, merch ? 1 : 0); mast(b, -1.6, deck, 13.5, 7.4, wOf, L, sail, dark, merch ? 1 : 0);
    line(b, col("#6a4428"), V(0, deck + 0.6, L / 2 - 0.2), V(0, deck + 2.6, L / 2 + 4.2), 0.1);
    line(b, dark, V(0, deck + 2.5, L / 2 + 4.0), V(0, deck + 11.6, 3.6), 0.022); line(b, dark, V(0, deck + 12.5, 3.6), V(0, deck + 13.0, -1.6), 0.022);
    if (!merch) b.add(new THREE.BufferGeometry().setFromPoints([V(0, deck + 2.4, L / 2 + 3.7), V(0, deck + 10.6, 3.9), V(0, deck + 0.9, L / 2 - 0.3)]).setIndex([0, 1, 2]), sail);
    // the gaff sail aft of the mainmast
    if (!merch) b.add(new THREE.BufferGeometry().setFromPoints([V(0, deck + 2.2, -1.9), V(0, deck + 9.0, -1.9), V(0, deck + 7.6, -6.6), V(0, deck + 2.2, -6.9)]).setIndex([0, 1, 2, 0, 2, 3]), sail);
    line(b, col("#5a3a22"), V(0, deck + 2.2, -1.8), V(0, deck + 2.2, -7.2), 0.07); line(b, col("#5a3a22"), V(0, deck + 9.0, -1.8), V(0, deck + 7.6, -6.8), 0.06);
    // deck dressing: the hatch, barrels, rope coils, the wheel; the cook's brazier sits by the kettle (a prop)
    bx(b, col("#5a3a22"), -0.8, deck, 0.4, 0.8, deck + 0.35, 2.2); bx(b, col("#3a2a1a"), -0.7, deck + 0.35, 0.5, 0.7, deck + 0.38, 2.1);
    for (const [x, z] of [[1.4, 5.4], [1.5, 4.6], [-1.5, 1.0]] as const) b.add(new THREE.CylinderGeometry(0.3, 0.26, 0.75, 12).translate(x, deck + 0.38, z), col("#8a5a32"));
    for (const [x, z] of [[1.2, -3.2], [-1.4, 6.4]] as const) b.add(new THREE.TorusGeometry(0.28, 0.08, 6, 14).rotateX(Math.PI / 2).translate(x, deck + 0.08, z), col("#c8a870"));
    b.add(new THREE.TorusGeometry(0.42, 0.05, 6, 18).translate(0.9, deck + 1.0, -6.6), col("#6a4428")); for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 4).rotateZ((k * Math.PI) / 4).translate(0.9, deck + 1.0, -6.6), col("#6a4428"));
    bx(b, col("#4a3020"), 0.86, deck, -6.66, 0.94, deck + 0.6, -6.54);
    b.add(new THREE.CylinderGeometry(0.05, 0.07, 3.6, 6).rotateX(-0.3).translate(0, deck + 1.9, -L / 2 - 0.4), col("#6a4428"));
  }
};
/** louis / dolfijn / merchant: ships (waterline y 0, bow +z); kettle (+ kettleHit): the soup kettle on its brazier;
 *  cannon: a field gun (muzzle +z); chest: an open money chest; tent: a soldier's tent; fire: a camp fire with a glow;
 *  boom: one floating log of the boom (along z, 3 m) */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), dark = col("#1e1e22");
  const lights: THREE.Mesh[] = [];
  const wheel = (x: number, y: number, z: number, r: number) => {
    b.add(new THREE.TorusGeometry(r, 0.05, 6, 24).rotateY(Math.PI / 2).translate(x, y, z), col("#4a3020"));
    for (let k = 0; k < 6; k++) b.add(new THREE.CylinderGeometry(0.025, 0.025, 2 * r, 4).rotateX((k * Math.PI) / 6).translate(x, y, z), col("#6a4428"));
    b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10).rotateZ(Math.PI / 2).translate(x, y, z), dark);
  };
  if (kind === "louis" || kind === "dolfijn" || kind === "merchant") shipBuild(b, kind, paint);
  else if (kind === "kettle" || kind === "kettleHit") {
    const hit = kind === "kettleHit";
    bx(b, col("#3a3430"), -0.34, 0, -0.34, 0.34, 0.26, 0.34); bx(b, col("#d8c89a"), -0.3, 0.26, -0.3, 0.3, 0.28, 0.3);
    const coals = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.5).translate(0, 0.3, 0), glowM(hit ? 1.8 : 4.5, hit ? 0.5 : 1.4, 0.3)); coals.layers.set(NOINK); g.add(coals); lights.push(coals);
    const prof = [[0.001, 0], [0.2, 0.01], [0.33, 0.08], [0.39, 0.22], [0.38, 0.38], [0.34, 0.5], [0.33, 0.55], [0.37, 0.57], [0.36, 0.6]].map(([x, y]) => new THREE.Vector2(x, y));
    const kg = new THREE.LatheGeometry(prof, 28);
    if (hit) { const p = kg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x - 0.38, y - 0.3, z * 1.3); if (d < 0.3) { const k = (1 - d / 0.3) ** 2 * 0.17; p.setX(i, x - k); } } kg.computeVertexNormals(); }
    b.add(kg.translate(0, 0.3, 0), lam("kettleM", () => ({ color: "#4a4440", side: THREE.DoubleSide })));
    b.add(new THREE.TorusGeometry(0.33, 0.025, 6, 20, Math.PI).translate(0, 0.9, 0), dark);
    if (!hit) b.add(new THREE.CircleGeometry(0.335, 24).rotateX(-Math.PI / 2).translate(0, 0.82, 0), lam("soupM", () => ({ map: ctex("soupT", 256, 256, (g2, r) => { g2.fillStyle = "#d4782e"; g2.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 40; i++) { g2.fillStyle = ["#f0a040", "#6aa040", "#f4e0b0", "#c85a2a"][i % 4]; g2.beginPath(); g2.ellipse(r() * 256, r() * 256, 8 + r() * 8, 6 + r() * 5, r() * 3, 0, 7); g2.fill(); } }) })));
    else { const hole = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10).scale(1, 0.8, 1).rotateY(Math.PI / 2).translate(0.235, 0.6, 0.0), new THREE.MeshBasicMaterial({ color: "#0e0c0c" })); g.add(hole);
      b.add(new THREE.CircleGeometry(0.33, 24).rotateX(-Math.PI / 2).translate(0, 0.42, 0), col("#a8602a")); }
    for (const a of [0, 2.1, 4.2]) line(b, dark, V(0.36 * Math.cos(a), 0.62, 0.36 * Math.sin(a)), V(0.4 * Math.cos(a), 0.28, 0.4 * Math.sin(a)), 0.02);
  } else if (kind === "cannon") {
    wheel(-0.5, 0.55, -0.2, 0.55); wheel(0.5, 0.55, -0.2, 0.55);
    bx(b, col("#5a3a22"), -0.36, 0.4, -1.6, 0.36, 0.7, 0.4); bx(b, col("#5a3a22"), -0.12, 0.0, -2.6, 0.12, 0.25, -1.4);
    b.add(new THREE.CylinderGeometry(0.13, 0.19, 1.9, 14).rotateX(Math.PI / 2).translate(0, 0.86, 0.3), col(paint));
    b.add(new THREE.TorusGeometry(0.15, 0.04, 6, 14).translate(0, 0.86, 1.25), col(paint));
    b.add(new THREE.SphereGeometry(0.18, 10, 8).translate(0, 0.86, -0.7), col(paint));
  } else if (kind === "chest") {
    const wood = col("#6a3a20"), iron = col("#3a3434");
    bx(b, wood, -0.5, 0, -0.3, 0.5, 0.5, 0.3); for (const x of [-0.35, 0.35]) bx(b, iron, x - 0.04, -0.01, -0.31, x + 0.04, 0.51, 0.31);
    const lid = new THREE.Group(); const lb = new Batch(); bx(lb, wood, -0.5, 0, -0.6, 0.5, 0.08, 0); bx(lb, iron, -0.39, -0.01, -0.61, -0.31, 0.09, 0.01); bx(lb, iron, 0.31, -0.01, -0.61, 0.39, 0.09, 0.01); lb.build(lid);
    lid.position.set(0, 0.5, 0.3); lid.rotation.x = -1.9; g.add(lid);
    b.add(new THREE.SphereGeometry(0.46, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.0, 0.45, 0.6).translate(0, 0.46, 0), col("#f0c030"));
    for (let k = 0; k < 14; k++) b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 12).rotateX(0.3 * Math.sin(k)).translate(-0.4 + 0.06 * k, 0.6 + 0.06 * Math.sin(k * 2.3), -0.15 + 0.1 * Math.cos(k * 1.7)), col("#f6d040"));
  } else if (kind === "tent") {
    const c = dbl(paint);
    b.add(new THREE.CylinderGeometry(1.1, 1.1, 2.4, 3).rotateX(-Math.PI / 2).scale(1, 1.1, 1).translate(0, 0.55, 0), c);
    bx(b, col("#5a3a22"), -0.04, 0, -1.15, 0.04, 1.6, -1.05); bx(b, col("#5a3a22"), -0.04, 0, 1.05, 0.04, 1.6, 1.15);
  } else if (kind === "fire") {
    for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 6).rotateZ(Math.PI / 2).rotateY((k * Math.PI) / 4).translate(0, 0.08, 0), col("#4a3020"));
    for (let k = 0; k < 8; k++) b.add(new THREE.SphereGeometry(0.12, 6, 5).translate(0.55 * Math.cos(k * 0.8), 0.05, 0.55 * Math.sin(k * 0.8)), col("#7a7a80"));
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8).scale(1, 0.6, 1).translate(0, 0.14, 0), glowM(8, 3.6, 1.0)); gl.layers.set(NOINK); g.add(gl); lights.push(gl);
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const l of lights) l.castShadow = false;
  return { g, lights };
};

/** a Flemish step-gabled house facing +z at (x, z): body w x d, eaves at h */
const stepHouse = (b: Batch, x: number, z: number, w: number, d: number, h: number, si: number) => {
  const walls = ["#d8c4a0", "#c8643f", "#e8dcc4", "#b85a3a", "#d4b48a"], shut = ["#2a4a3a", "#3a2a2a", "#2a3a5a", "#5a3a2a"];
  const wall = walls[si % 5], brick = wall === "#c8643f" || wall === "#b85a3a";
  bx(b, col(brick ? "#c8643f" : wall), x - w / 2, 0, z - d, x + w / 2, h, z);
  b.add(quad(V(x - w / 2, 0, z + 0.12), V(x + w / 2, 0, z + 0.12), V(x + w / 2, h, z + 0.12), V(x - w / 2, h, z + 0.12)), lam(`sh${si % 5}_${w}_${h}`, () => ({ map: facadeHD(`sh${si % 5}_${w}_${h}`, w, h, { wall, shutter: shut[si % 4], door: true, brick }) })));
  // the stepped gable on the front and the roof behind it
  const rh = w * 0.75, steps = 4;
  for (let k = 0; k < steps; k++) { const f = k / steps, hw = (w / 2) * (1 - f) - 0.05; bx(b, col(brick ? "#c8643f" : wall), x - hw, h + rh * f, z - 0.4, x + hw, h + rh * (f + 1 / steps), z + 0.12); }
  b.add(new THREE.CylinderGeometry(rh * 0.8, rh * 0.8, d - 0.4, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(w / (2 * rh * 0.8 * 0.866), 1, 1).translate(x, h + rh * 0.38, z - d / 2 - 0.2), lam("roofT" + (si % 2), () => ({ map: roofHD(si % 2 ? "#a8483a" : "#4a4a56", si % 2 === 0) })));
};

export class World {
  root = new THREE.Group();
  private boom = new THREE.Group(); // hidden from far off: its thin planks would blink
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
  private river = new THREE.Group(); private palace = new THREE.Group(); private hall = new THREE.Group();
  private moon!: THREE.Mesh; private nightGlows: THREE.Mesh[] = []; private dayWin: THREE.MeshBasicMaterial[] = [];
  private mills: THREE.Group[] = []; private waterTex!: THREE.Texture;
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
    const grass = lam("grassG", () => { const t = grassHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const earth = col("#7a5a3a");

    // ---- the river (RIVER): water along x, banks at |z| 14, dikes, Antwerp, polders, mills, the fort, the boom, the sea ----
    const Rg = this.river, rb = new Batch(), bb = new Batch();
    { const E = 420, X1 = 96, RW = 14;
      this.waterTex = water(); this.waterTex.wrapS = this.waterTex.wrapT = THREE.RepeatWrapping; this.waterTex.repeat.set(60, 60);
      const wm = lam("riverW", () => ({ map: this.waterTex }));
      rb.add(quad(V(-E, WY, E), V(E + 400, WY, E), V(E + 400, WY, -E), V(-E, WY, -E), 1, 1), wm);
      // the banks (ground at y 0) on both sides up to the mouth, and the earth faces down to the water
      for (const sd of [-1, 1]) {
        const z0 = sd * RW, z1 = sd * E;
        rb.add(sd > 0 ? quad(V(-E, 0, z1), V(X1, 0, z1), V(X1, 0, z0), V(-E, 0, z0), 80, 60) : quad(V(-E, 0, -22), V(X1, 0, -22), V(X1, 0, z1), V(-E, 0, z1), 80, 59), grass);
        if (sd < 0) { rb.add(quad(V(-E, 0, z0), V(-175, 0, z0), V(-175, 0, -22), V(-E, 0, -22), 38, 1), grass); rb.add(quad(V(-92, 0, z0), V(X1, 0, z0), V(X1, 0, -22), V(-92, 0, -22), 29, 1), grass); }
        for (const [ea, eb] of sd > 0 ? [[-E, X1]] : [[-E, -175], [-92, X1]]) rb.add(sd > 0 ? quad(V(eb, WY - 0.6, z0), V(ea, WY - 0.6, z0), V(ea, 0, z0), V(eb, 0, z0)) : quad(V(ea, WY - 0.6, z0), V(eb, WY - 0.6, z0), V(eb, 0, z0), V(ea, 0, z0)), earth);
        // the dikes, except along Antwerp's quay and the fort
        for (const [xa, xb] of sd < 0 ? [[-92, 54], [86, X1]] : [[-E, X1]]) { bx(rb, grass, xa, 0, sd > 0 ? 18 : -20, xb, 1.1, sd > 0 ? 20 : -18, 8); }
        // the sea-side end of the land: a sandy beach
        bx(rb, col("#e4cf98"), X1, WY - 0.4, sd > 0 ? RW : -E, X1 + 8, 0.02, sd > 0 ? E : -RW);
      }
      // Antwerp: the quay wall, a cobbled quay, a row of step-gabled houses, the cathedral spire, moored ships
      const cob = lam("cobQ", () => { const t = cobbleHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      bx(rb, lam("quayStone", () => { const t = stoneHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; }), -175, WY - 0.6, -15, -92, 0.06, -14, 2);
      bx(rb, cob, -175, 0.0, -22, -92, 0.05, -15, 3);
      let hx = -172, si = 0;
      while (hx < -96) { const w = [5, 6, 7][si % 3], hgt = [8, 9.5, 11][(si * 2) % 3]; stepHouse(rb, hx + w / 2, -22.2, w, 7, hgt, si); hx += w + 0.15; si++; }
      for (let k = 0; k < 18; k++) { const x = -172 + k * 4.4, z = -36 - (k % 3) * 6; stepHouse(rb, x, z, 4.2, 6, 9 + (k % 4), k + 3); }
      { const cx = -130, cz = -46, st = col("#d8ccb0"), st2 = col("#c4b494");
        bx(rb, st, cx - 6, 0, cz - 6, cx + 6, 30, cz + 6, 4); bx(rb, st2, cx - 5, 30, cz - 5, cx + 5, 42, cz + 5, 4);
        bx(rb, st, cx - 3.8, 42, cz - 3.8, cx + 3.8, 52, cz + 3.8, 4);
        b8(rb, cx, cz, st2);
        rb.add(new THREE.ConeGeometry(2.6, 18, 8).translate(cx, 61, cz), col("#a8a090")); rb.add(new THREE.SphereGeometry(0.6, 8, 6).translate(cx, 70.5, cz), col("#e0b040"));
        for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; bx(rb, col("#2a2a3a"), cx + 6.1 * Math.cos(a) - (Math.cos(a) ? 0.1 : 1.2), 20, cz + 6.1 * Math.sin(a) - (Math.sin(a) ? 0.1 : 1.2), cx + 6.1 * Math.cos(a) + (Math.cos(a) ? 0.1 : 1.2), 27, cz + 6.1 * Math.sin(a) + (Math.sin(a) ? 0.1 : 1.2)); }
        bx(rb, col("#c8643f"), cx - 4, 0, cz - 40, cx + 4, 22, cz - 6); rb.add(new THREE.CylinderGeometry(4.6, 4.6, 32, 3).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.55, 1).translate(cx, 24, cz - 23), col("#4a4a56")); }
      // polders: hedges, poplars along the dikes, round trees, farms
      for (let i = 0; i < 40; i++) { const x = -90 + i * 4.6; if (x > 50 && x < 90) continue; poplar(rb, x, 23 + (i % 2) * 1.2, 1.4 + (i % 3) * 0.2); }
      for (let i = 0; i < 26; i++) { const x = -84 + i * 5.2; if (x > 52) continue; poplar(rb, x, -24 - (i % 2), 1.3 + (i % 3) * 0.2); }
      for (let i = 0; i < 30; i++) tree(rb, -150 + i * 11 + (i % 3) * 3, 46 + (i % 4) * 9 + (i > 12 && i < 20 ? 40 : 0), 1.5 + (i % 3) * 0.3, ["#4f9a46", "#5aa84c", "#3f8a44"][i % 3]);
      for (let i = 0; i < 16; i++) tree(rb, -60 + i * 9, -58 - (i % 3) * 8, 1.6, ["#4f9a46", "#5aa84c"][i % 2]);
      for (const [x, z, yaw] of [[-40, 34, 0], [44, 40, 0.5], [-16, -42, 3.0]] as const) {
        const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z), fb = new Batch();
        bx(fb, col("#e8dcc4"), -3, 0, -2.5, 3, 3.2, 2.5); fb.add(new THREE.CylinderGeometry(3.4, 3.4, 6.4, 3).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.6, 0.84).translate(0, 4.6, 0), col("#a8483a"));
        bx(fb, col("#3a2a2a"), -0.5, 0, 2.49, 0.5, 2.0, 2.52); for (const wx of [-2, 2]) bx(fb, col("#2a3a5a"), wx - 0.4, 1.3, 2.49, wx + 0.4, 2.2, 2.52);
        const g2 = new THREE.Group(); fb.build(g2); g2.applyMatrix4(m); Rg.add(g2); }
      // the field (FIELD, around (20, 0, 80)): a dirt road along x, hedgerows
      rb.add(quad(V(-60, 0.04, 81.6), V(96, 0.04, 81.6), V(96, 0.04, 78.4), V(-60, 0.04, 78.4), 40, 1), lam("dirtR", () => ({ map: ctex("dirtRT", 256, 256, (g, r) => { g.fillStyle = "#a88a5a"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 300; i++) { g.fillStyle = r() > 0.5 ? "rgba(120,90,60,.4)" : "rgba(200,180,140,.4)"; g.fillRect(r() * 256, r() * 256, 4, 3); } }) })));
      for (let i = 0; i < 14; i++) tree(rb, -40 + i * 11, 100 + (i % 2) * 5, 1.7, ["#4f9a46", "#5aa84c", "#3f8a44"][i % 3]);
      for (let i = 0; i < 10; i++) tree(rb, -40 + i * 13, 58 + (i % 2) * 3, 1.4, "#5aa84c");
      // the Dutch fort (four bastions, brick walls) on the south bank, the gate on its west face at x 59
      { const fx = 72, fz = -30, brickM = lam("fortBrick", () => ({ map: facadeHD("fortB", 8, 3.6, { wall: "#c8643f", shutter: "#3a2a2a", brick: true }) }));
        const S = 9; bx(rb, brickM, fx - S, 0, fz - S, fx + S, 3.6, fz - S + 1.2); bx(rb, brickM, fx - S, 0, fz + S - 1.2, fx + S, 3.6, fz + S);
        bx(rb, brickM, fx + S - 1.2, 0, fz - S, fx + S, 3.6, fz + S); bx(rb, brickM, fx - S, 0, fz - S, fx - S + 1.2, 3.6, fz - 1.6); bx(rb, brickM, fx - S, 0, fz + 1.6, fx - S + 1.2, 3.6, fz + S);
        bx(rb, col("#3a2a1a"), fx - S - 0.05, 0, fz - 1.6, fx - S + 1.25, 3.0, fz - 1.5); bx(rb, col("#3a2a1a"), fx - S - 0.05, 0, fz + 1.5, fx - S + 1.25, 3.0, fz + 1.6);
        bx(rb, brickM, fx - S - 0.1, 3.0, fz - 1.7, fx - S + 1.3, 3.8, fz + 1.7);
        for (const [cx2, cz2] of [[-S, -S], [S, -S], [-S, S], [S, S]] as const) rb.add(new THREE.BoxGeometry(5.4, 3.6, 5.4).rotateY(Math.PI / 4).translate(fx + cx2, 1.8, fz + cz2), brickM);
        bx(rb, grass, fx - S + 1.2, 0, fz - S + 1.2, fx + S - 1.2, 0.05, fz + S - 1.2, 6);
        bx(rb, col("#e8dcc4"), fx - 2, 0, fz + 2, fx + 6, 3.2, fz + 6); rb.add(new THREE.CylinderGeometry(3.0, 3.0, 8.2, 3).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.5, 0.8).translate(fx + 2, 4.0, fz + 4), col("#4a4a56"));
        rb.add(new THREE.CylinderGeometry(0.08, 0.12, 12, 6).translate(fx, 6, fz - 2), col("#e8e4dc"));
        for (const [x, z] of [[fx - S - 2.4, fz - S - 2.4], [fx - S - 2.4, fz + S + 2.4], [fx + S + 2.4, fz + S + 2.4]] as const) for (const dx of [-0.8, 0.8]) rb.add(new THREE.CylinderGeometry(0.12, 0.15, 1.4, 8).rotateZ(Math.PI / 2).rotateY(Math.atan2(z - fz, x - fx)).translate(x + dx * 0.3, 3.75, z), col("#2a2a2e"));
        // the jetty from the fort to the river
        bx(rb, col("#6a4a2a"), fx - 3, 0.05, -21, fx - 1, 0.25, -12.5); for (let k = 0; k < 4; k++) for (const x of [fx - 3, fx - 1.1]) bx(rb, col("#4a3020"), x, WY - 0.5, -20 + k * 2.4, x + 0.12, 0.25, -19.88 + k * 2.4); }
      // the boom across the river at x 66: floating logs, chains, a raft in the middle with the CLOSED board and the lock post
      { const BX = 66, logM = col("#7a5232"), iron = col("#2e2a2a");
        for (let z = -13.5; z < 13.5; z += 1.5) { if (z > -1.8 && z < 4.8) continue; bb.add(new THREE.CylinderGeometry(0.28, 0.28, 1.3, 10).rotateX(Math.PI / 2).translate(BX, WY + 0.1, z + 0.75), logM); line(bb, iron, V(BX, WY + 0.3, z + 1.38), V(BX, WY + 0.3, z + 1.62), 0.05); }
        for (const z of [-14.2, 14.2]) bx(bb, col("#5a3e28"), BX - 0.3, WY - 0.6, z - 0.3, BX + 0.3, 1.6, z + 0.3);
        for (let k = 0; k < 9; k++) bb.add(new THREE.CylinderGeometry(0.3, 0.3, 1.8, 10).rotateZ(Math.PI / 2).translate(BX, WY + 0.1, -1.6 + k * 0.72), logM);
        bx(bb, col("#8a6a42"), BX - 0.9, 0.08, -1.8, BX + 0.9, 0.14, 4.6, 0);
        for (const z of [-0.6, 1.4]) bx(bb, col("#5a3e28"), BX - 0.62, 0.1, z - 0.07, BX - 0.48, 1.95, z + 0.07);
        bx(bb, col("#5a3e28"), BX - 0.15, 0.1, 3.85, BX + 0.15, 1.35, 4.15); bb.add(new THREE.SphereGeometry(0.2, 8, 6).translate(BX, 1.4, 4.0), col("#5a3e28"));
        line(bb, iron, V(BX, 1.1, 4.0), V(BX, WY + 0.3, 5.2), 0.06); line(bb, iron, V(BX, 1.1, 4.0), V(BX - 0.1, 1.05, 4.18), 0.05); }
    }
    rb.build(Rg); bb.build(this.boom); Rg.add(this.boom);
    plane(Rg, 2.3, 1.1, lam("closedSign", () => ({ map: signTexC("closedT", "CLOSED", "#f2e6c8", "#b8282e", 1024, 480, "serif", "BY ORDER · 1648", 0.68) })), 66 - 0.57, 1.35, 0.4, -Math.PI / 2);
    // windmills along the dikes (sails turn in update)
    for (const [x, z, yaw] of [[-62, 26, 0.2], [-8, 30, -0.1], [26, 24, 0.15], [4, -28, Math.PI], [-46, -30, Math.PI + 0.2], [-110, 30, 0]] as const) {
      const g2 = new THREE.Group(), mb = new Batch();
      mb.add(new THREE.CylinderGeometry(1.5, 2.4, 8, 8).translate(0, 4, 0), col("#5a4a3e")); mb.add(new THREE.ConeGeometry(1.9, 2.4, 8).translate(0, 9.2, 0), col("#3a3434"));
      bx(mb, col("#e8dcc4"), -0.5, 0, 2.05, 0.5, 1.8, 2.25); bx(mb, col("#2a3a5a"), -0.35, 4.5, 1.7, 0.35, 5.4, 1.95);
      mb.build(g2);
      const sails = new THREE.Group(), sb = new Batch();
      for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, m = new THREE.Matrix4().makeRotationZ(a);
        const arm = new THREE.BoxGeometry(0.16, 7, 0.12).translate(0, 3.6, 0).applyMatrix4(m); sb.add(arm, col("#4a3020"));
        const cloth = new THREE.PlaneGeometry(1.4, 5.6).translate(0.8, 4.2, 0.02).applyMatrix4(m); sb.add(cloth, lam("millSail", () => ({ map: ctex("millSailT", 128, 512, (g) => { g.fillStyle = "#efe6d4"; g.fillRect(0, 0, 128, 512); g.strokeStyle = "#5a3a22"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 506); for (let y = 0; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 512); g.stroke(); }), side: THREE.DoubleSide })));
      }
      sb.build(sails); sails.position.set(0, 8.2, 2.3); g2.add(sails); this.mills.push(sails);
      g2.position.set(x, 0, z); g2.rotation.y = yaw; Rg.add(g2);
    }
    Rg.position.set(...RIVER); R.add(Rg);

    // ---- the palace hall in Vienna (PALACE): red damask, columns, windows, the map table at the origin, a chandelier ----
    const Pg = this.palace, pb = new Batch();
    { const H = 6.4, wall = lam("palWall", () => { const t = damask("palDam", "#8a2a32", "rgba(230,180,90,0.32)"); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); return { map: t }; });
      bx(pb, lam("palFloor", () => ({ map: stoneHD("palFloorT", ["#e8dcc4", "#3a3030", "#e8dcc4", "#3a3030"], "#8a7a60") })), -7, -0.2, -9, 7, 0, 6, 2);
      bx(pb, wall, -7.2, 0, -9, -7, H, 6); bx(pb, wall, 7, 0, -9, 7.2, H, 6); bx(pb, wall, -7, 0, 6, 7, H, 6.2); bx(pb, wall, -7, 0, -9.2, 7, H, -9);
      bx(pb, col("#f0e4c4"), -7, H, -9, 7, H + 0.3, 6);
      for (const [x0, z0, x1, z1] of [[-7, 5.9, 7, 6], [-7, -9, -6.9, 6], [6.9, -9, 7, 6]] as const) { bx(pb, col("#f2ead8"), x0, 0, z0, x1, 1.0, z1); bx(pb, col("#c8a040"), x0, 1.0, z0, x1, 1.08, z1); bx(pb, col("#c8a040"), x0, H - 0.4, z0, x1, H - 0.3, z1); }
      for (const x of [-5.6, 5.6]) for (const z of [-6, -1.5, 3.5]) { pb.add(new THREE.CylinderGeometry(0.34, 0.4, H, 14).translate(x, H / 2, z), col("#f2ead8")); bx(pb, col("#c8a04a"), x - 0.5, H - 0.4, z - 0.5, x + 0.5, H, z + 0.5); bx(pb, col("#c8a04a"), x - 0.5, 0, z - 0.5, x + 0.5, 0.3, z + 0.5); }
      bx(pb, lam("palCarpet", () => ({ map: ctex("palCarpetT", 256, 512, (g) => { g.fillStyle = "#a81e2a"; g.fillRect(0, 0, 256, 512); g.strokeStyle = "#e0b040"; g.lineWidth = 12; g.strokeRect(14, 14, 228, 484); }) })), -1.8, 0, -8, 1.8, 0.03, 4.4);
      // the map table
      bx(pb, col("#5a3420"), -1.6, 0.85, -0.95, 1.6, 0.95, 0.95); for (const x of [-1.45, 1.45]) for (const z of [-0.8, 0.8]) bx(pb, col("#3a2418"), x - 0.08, 0, z - 0.08, x + 0.08, 0.85, z + 0.08);
      bx(pb, col("#c8a040"), -1.62, 0.86, -0.97, 1.62, 0.9, 0.97);
      // the windows in the back wall and curtains; the banner between them; portraits on the side walls
      for (const x of [-3.6, 3.6]) { for (const s2 of [-1, 1]) bx(pb, col("#5a1a22"), x + s2 * 1.3 - 0.25, 0.4, 5.6, x + s2 * 1.3 + 0.25, 5.6, 5.95); bx(pb, col("#c8a040"), x - 1.15, 5.0, 5.84, x + 1.15, 5.15, 5.95); }
      // a writing desk and a globe to one side, a dresser and candles to the other, the chest corner
      bx(pb, col("#5a3420"), -5.4, 0.75, 1.6, -3.6, 0.85, 2.6); for (const x of [-5.3, -3.7]) for (const z of [1.7, 2.5]) bx(pb, col("#3a2418"), x - 0.05, 0, z - 0.05, x + 0.05, 0.75, z + 0.05);
      pb.add(new THREE.SphereGeometry(0.42, 18, 14).translate(5.0, 1.45, -3.2), lam("globeM", () => ({ map: ctex("globeT", 256, 128, (g, r) => { g.fillStyle = "#8ab8c8"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#d8c08a"; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(r() * 256, 20 + r() * 90, 14 + r() * 26, 10 + r() * 16, r() * 3, 0, 7); g.fill(); } }) })));
      bx(pb, col("#3a2418"), 4.9, 0, -3.3, 5.1, 1.03, -3.1); pb.add(new THREE.TorusGeometry(0.5, 0.03, 6, 20, Math.PI).rotateZ(Math.PI / 2).translate(5.0, 1.45, -3.2), col("#c8a040"));
      bx(pb, col("#5a3420"), 3.9, 0, 5.2, 5.6, 0.95, 5.85); bx(pb, col("#c8a040"), 3.88, 0.95, 5.18, 5.62, 1.0, 5.87);
      for (let k = 0; k < 3; k++) pb.add(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8).translate(4.2 + 0.25 * k, 1.16, 5.5), col("#f4f0e4"));
      for (let k = 0; k < 2; k++) pb.add(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8).translate(-5.4 + 1.6 * k, 1.01, 2.4), col("#f4f0e4"));
      // the chandelier
      pb.add(new THREE.TorusGeometry(1.0, 0.05, 6, 24).rotateX(Math.PI / 2).translate(0, 4.6, 0), col("#c8a040")); line(pb, col("#c8a040"), V(0, 4.6, 0), V(0, 6.4, 0), 0.03);
      for (let k = 0; k < 8; k++) pb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6).translate(Math.cos(k * 0.785), 4.75, Math.sin(k * 0.785)), col("#f4f0e4")); }
    pb.build(Pg); { const c = plane(Pg, 14, 15, col("#f0e4c4"), 0, 6.38, -1.5, 0, Math.PI / 2); c.receiveShadow = false; } // the ceiling seen from below (casts no shadow)
    { const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.1, 2.5) }); this.dayWin.push(wm);
      for (const x of [-3.6, 3.6]) { const w = plane(Pg, 2.2, 4.4, wm, x, 2.8, 5.98, Math.PI); w.layers.set(NOINK); for (const dx of [-0.37, 0.37]) bx2(Pg, x + dx, 2.8, 5.95); const hb2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.04), col("#c8a040")); hb2.position.set(x, 3.6, 5.95); Pg.add(hb2); }
      plane(Pg, 1.9, 2.8, lam("palBanner", () => ({ map: ctex("palBannerT", 380, 560, (g) => { eagleFlag(g, 380, 480); g.fillStyle = "#1a1a1e"; g.fillRect(0, 480, 380, 80); g.fillStyle = "#f0c030"; g.beginPath(); g.moveTo(0, 560); g.lineTo(190, 500); g.lineTo(380, 560); g.fill(); }), side: THREE.DoubleSide })), 0, 3.6, 5.92, Math.PI);
      for (const [x, z, ry] of [[-6.95, -3.5, Math.PI / 2], [-6.95, 1.0, Math.PI / 2], [6.95, 0.5, -Math.PI / 2]] as const) { plane(Pg, 1.4, 1.8, col("#c8a040"), x, 3.2, z, ry); plane(Pg, 1.2, 1.55, lam("pt" + z, () => ({ map: paintingTex("pt" + z, z > 0 ? "#6a8ab0" : "#8a6a4a", z > 0 ? "#2a3a6a" : "#7a2a3a") })), x + (x < 0 ? 0.02 : -0.02), 3.2, z, ry); }
      plane(Pg, 3.08, 1.86, lam("mapTop", () => ({ map: mapTex() })), 0, 0.952, 0, Math.PI, -Math.PI / 2);
      for (let k = 0; k < 8; k++) this.nightGlows.push(glow(Pg, Math.cos(k * 0.785), 4.9, Math.sin(k * 0.785), 0.07, [7, 4.6, 2]));
      for (let k = 0; k < 3; k++) this.nightGlows.push(glow(Pg, 4.2 + 0.25 * k, 1.36, 5.5, 0.05, [7, 4.6, 2]));
      for (let k = 0; k < 2; k++) this.nightGlows.push(glow(Pg, -5.4 + 1.6 * k, 1.21, 2.4, 0.05, [7, 4.6, 2]));
      for (const x of [-6.6, 6.6]) for (const z of [-4, 1.5]) { const sconce = glow(Pg, x, 3.0, z, 0.09, [7, 4.6, 2]); this.nightGlows.push(sconce); } }
    Pg.position.set(...PALACE); R.add(Pg);

    // ---- the treaty room at Fontainebleau (HALL): blue walls with gold lilies, the long table at z 0, side doors, a fireplace ----
    const Hg = this.hall, hb = new Batch();
    { const H = 6.2, wall = lam("hallWall", () => { const t = damask("hallDam", "#2a3a7a", "rgba(232,190,80,0.55)", true); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 2); return { map: t }; });
      bx(hb, lam("hallFloor", () => ({ map: planksHD() })), -7, -0.2, -9, 7, 0, 6, 2);
      bx(hb, wall, -7.2, 0, -9, -7, H, 6); bx(hb, wall, 7, 0, -9, 7.2, H, 6); bx(hb, wall, -7, 0, 6, 7, H, 6.2); bx(hb, wall, -7, 0, -9.2, 7, H, -9);
      bx(hb, col("#f0e4c4"), -7, H, -9, 7, H + 0.3, 6);
      for (const [x0, z0, x1, z1] of [[-7, 5.9, 7, 6], [-7, -9, -6.9, 6], [6.9, -9, 7, 6]] as const) { bx(hb, col("#f2ead8"), x0, 0, z0, x1, 1.0, z1); bx(hb, col("#d8b040"), x0, 1.0, z0, x1, 1.1, z1); }
      // the long table with a green cloth, chairs, a candelabrum
      bx(hb, col("#2e6a46"), -3.2, 0.72, -0.65, 3.2, 0.8, 0.65); bx(hb, col("#2e6a46"), -3.2, 0.3, -0.66, 3.2, 0.8, -0.64); bx(hb, col("#2e6a46"), -3.2, 0.3, 0.64, 3.2, 0.8, 0.66);
      bx(hb, col("#d8b040"), -3.22, 0.3, -0.67, 3.22, 0.34, 0.67);
      for (const x of [-2.2, 0, 2.2]) { bx(hb, col("#6a3a22"), x - 0.3, 0.45, 1.0, x + 0.3, 0.5, 1.5); bx(hb, col("#8a2a3a"), x - 0.3, 0.5, 1.45, x + 0.3, 1.5, 1.55); for (const dx of [-0.25, 0.25]) bx(hb, col("#4a2a1a"), x + dx - 0.03, 0, 1.05, x + dx + 0.03, 0.45, 1.11); }
      hb.add(new THREE.CylinderGeometry(0.05, 0.12, 0.6, 8).translate(-1.6, 1.1, 0.2), col("#d8b040")); bx(hb, col("#d8b040"), -1.9, 1.38, 0.18, -1.3, 1.42, 0.22);
      for (const dx of [-0.3, 0, 0.3]) hb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8).translate(-1.6 + dx, 1.52, 0.2), col("#f4f0e4"));
      // the fireplace on the back wall with a clock and a mirror
      bx(hb, col("#e8e0d0"), -1.4, 0, 5.4, 1.4, 1.4, 6.0); bx(hb, col("#1e1a1a"), -0.8, 0, 5.35, 0.8, 0.9, 5.5); bx(hb, col("#e8e0d0"), -1.6, 1.4, 5.3, 1.6, 1.52, 6.0);
      bx(hb, col("#d8b040"), -0.2, 1.52, 5.6, 0.2, 2.0, 5.8); bx(hb, col("#d8b040"), -1.1, 2.2, 5.92, 1.1, 4.2, 5.98);
      // side doors (the envoys leave through them)
      for (const sd of [-1, 1]) { bx(hb, col("#d8b040"), sd * 6.9 - 0.12, 0, 0.0, sd * 6.9 + 0.12, 3.4, 2.4); bx(hb, col("#5a3420"), sd * 6.92 - 0.1, 0, 0.15, sd * 6.92 + 0.1, 3.2, 2.25); }
      for (const z of [-5, 3.5]) for (const sd of [-1, 1]) { bx(hb, col("#d8b040"), sd * 6.95 - 0.06, 1.6, z - 1.3, sd * 6.95 + 0.06, 5.2, z + 1.3); } }
    hb.build(Hg); { const c = plane(Hg, 14, 15, col("#f0e4c4"), 0, 6.18, -1.5, 0, Math.PI / 2); c.receiveShadow = false; }
    { const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.6) }); this.dayWin.push(wm);
      for (const z of [-5, 3.5]) for (const sd of [-1, 1]) { const w = plane(Hg, 2.3, 3.4, wm, sd * 6.88, 3.4, z, -sd * Math.PI / 2); w.layers.set(NOINK); }
      plane(Hg, 2.0, 1.8, lam("hallMirror", () => ({ map: ctex("hallMirT", 256, 256, (g) => { const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, "#c8d8e8"); gr.addColorStop(0.5, "#8aa0b8"); gr.addColorStop(1, "#c8d8e8"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }) })), 0, 3.2, 5.9, Math.PI);
      plane(Hg, 1.6, 2.0, col("#d8b040"), -4.2, 3.4, 5.94, Math.PI); plane(Hg, 1.4, 1.8, lam("ptH", () => ({ map: paintingTex("ptH", "#8aa8c8", "#2a3a8a") })), -4.2, 3.4, 5.92, Math.PI);
      plane(Hg, 1.6, 2.0, col("#d8b040"), 4.2, 3.4, 5.94, Math.PI); plane(Hg, 1.4, 1.8, lam("ptH2", () => ({ map: paintingTex("ptH2", "#c8a878", "#6a2a4a") })), 4.2, 3.4, 5.92, Math.PI);
      for (const dx of [-0.3, 0, 0.3]) this.nightGlows.push(glow(Hg, -1.6 + dx, 1.67, 0.2, 0.045, [7, 4.6, 2])); }
    Hg.position.set(...HALL); R.add(Hg);

    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 1.9), fog: false })); this.moon.layers.set(NOINK); R.add(this.moon);
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.cos(el) * Math.sin(az) * 900); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(2.2, 2.2, 2.4), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
    void FPS;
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
    const inside = s.set === "palace" || s.set === "hall";
    const warm = inside && (s.light === "lamp" || s.light === "golden");
    const nightOut = !inside && s.light === "night";
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 8, 90);
    if (inside) Rr = 12;
    this.sun.position.copy(focus).addScaledVector(sunDir, 300); this.sun.target.position.copy(focus);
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
    this.river.visible = s.set === "river" || s.set === "field"; this.palace.visible = s.set === "palace"; this.hall.visible = s.set === "hall";
    for (const g2 of this.nightGlows) g2.visible = s.light === "lamp" || s.light === "night" || (s.set === "hall" && s.light === "golden");
    for (const wm of this.dayWin) { const [r1, g1, b1] = s.light === "lamp" ? [0.12, 0.16, 0.36] : s.light === "golden" ? [2.6, 1.8, 1.0] : [1.9, 2.1, 2.5]; wm.color.setRGB(r1, g1, b1); }
    this.mills.forEach((m, i) => { m.rotation.z = -t * 0.7 - i * 0.9; });
    this.waterTex.offset.set((t * 0.004) % 1, (t * 0.0016) % 1);
    this.boom.visible = Math.abs(cam.position.x - RIVER[0] - 66) < 150;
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
function bx2(parent: THREE.Object3D, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.4, 0.04), col("#c8a040")); m.position.set(x, y, z); parent.add(m);
}
/** the cathedral's open octagonal lantern stage */
function b8(b: Batch, cx: number, cz: number, m: THREE.Material) {
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; b.add(new THREE.BoxGeometry(0.6, 8, 0.6).translate(cx + 3.2 * Math.cos(a), 56, cz + 3.2 * Math.sin(a)), m); }
}
