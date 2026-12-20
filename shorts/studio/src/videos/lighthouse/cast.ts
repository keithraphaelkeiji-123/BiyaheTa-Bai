// "The Lighthouse Keeper's Last Night" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  add = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  use(soft: boolean, add = false) { this.mesh.material = add ? this.add : soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.add.map = t; this.mesh.renderOrder = this.mesh.material === this.add ? 6 : 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; pitch?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean; add?: boolean; yaw?: number };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3; bolt?: number; lampOn?: boolean };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [720, 1200, 1.2] : d < 6.5 ? [480, 800, 0.8] : d < 16 ? [240, 400, 0.4] : [150, 250, 0.25];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" | "night" | "lamp" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = {};
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden" | "night" | "lamp", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], night: [0.3, 0.3, 0.42], lamp: [0.28, 0.25, 0.36] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};


/** the wall clock's time (world.ts sets it; minutes since midnight) */

export type Stage = { places: Place[]; fx: FxPlace[] };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number; mirror?: boolean; yaw?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  if (!g.o || !g.o.jacket || !g.o.pants) throw new Error("bad outfit " + g.key + " " + JSON.stringify(g.o));
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll;
  if (g.mirror) pl.mirror = true;
  if (g.yaw !== undefined) pl.yaw = g.yaw;
  out.places.push(pl);
  if (g.blob !== false) blob(out, x, y, z, sc);
};
const ex = <E extends string = Expr>(t: number, ...steps: [number, E][]): E => { let e = steps[0][1]; for (const [ts, x] of steps) if (t >= ts - LEAD) e = x; return e; };
const card = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
const pop = (t: number, t0: number) => (t < t0 ? 0 : t < t0 + 0.12 ? 1.25 * smooth((t - t0) / 0.12) : 1 + 0.25 * Math.max(0, 1 - (t - t0 - 0.12) / 0.12));
const stand = (expr: Expr, extra: Partial<FrontOpts> = {}): FrontOpts => ({ mode: "stand", expr, ...extra });

// ---- drawings ----
const INKC = "#241726";
const label = (p: Pen, text: string, x: number, y: number, px: number, fill = INKC, font = "sans-serif", maxW = 0) => {
  const g = p.g; g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle";
  const room = maxW || 2 * Math.min(x, g.canvas.width - x) - 90;
  g.font = `bold ${px}px ${font}`; const w = g.measureText(text).width;
  if (w > room) g.font = `bold ${Math.floor(px * room / w)}px ${font}`;
  g.fillText(text, x, y);
};
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const thought = (draw: (p: Pen) => void) => (p: Pen) => {
  p.ell(250, 160, 220, 140, "#ffffff", 10); p.ell(110, 320, 30, 24, "#ffffff", 8); p.ell(70, 360, 16, 13, "#ffffff", 6);
  p.g.save(); p.g.translate(120, 50); p.g.scale(0.52, 0.52); draw(p); p.g.restore();
};





// ---------------- our cast (all original designs) ----------------
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067", "#a8744e"];
/** Ada indoors: a navy fisherman's jumper, a grey skirt, silver hair in a bun */
const ADA_IN: Outfit = { jacket: "#2e3a5a", pants: "#3a3a42", boots: "#2a2020", hat: "bun", hair: "#dcd8d2", dress: "#5a5a66", skin: SK[0] };
/** Ada in the storm: a yellow oilskin coat and sou'wester */
const ADA_OIL: Outfit = { jacket: "#f0b828", pants: "#3a3a42", boots: "#1e1e22", hat: "souwester", cap: "#f0b828", dress: "#e8ae22", skin: SK[0] };
/** Ada at dawn: the oilskin, hat off, hair coming loose */
const ADA_DAWN: Outfit = { ...ADA_OIL, hat: "bun", hair: "#dcd8d2" };
/** the captain (Tommy, forty years on): navy pea coat and cap, a grey beard */
const CAPT: Outfit = { jacket: "#22304e", pants: "#1e2a40", boots: "#1a1a1a", hat: "cap", cap: "#1e2a40", beard: "#cfcac2", moustache: "#cfcac2", buttons: "#e8c040", build: "stout", skin: SK[2] };

const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
/** rain streaks, 200 x 600, phase ph */
const rainDraw = (ph: number, k: number) => (p: Pen) => { const g = p.g; g.strokeStyle = "rgba(200,214,236,0.7)"; g.lineCap = "round"; g.lineWidth = 4;
  for (let i = 0; i < 6; i++) { const x = 15 + i * 33 + 9 * Math.sin(i * 7 + k), y = ((i * 137 + k * 59 + ph * 600) % 600); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 30, y + 110); g.stroke(); } };
/** a soft white spray plume (k 0..1 growth), 512 x 512 */
const sprayDraw = (k: number, seed: number) => (p: Pen) => { const g = p.g, r = rngP(seed), fade = 1 - smooth((k - 0.55) / 0.45); g.filter = "blur(7px)";
  const up = Math.sin(Math.min(1, k * 1.6) * Math.PI / 2);
  for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.5, d = (0.2 + 0.8 * r()) * up * 250, rr = (16 + 34 * r()) * (0.6 + 0.8 * k);
    const x = 256 + Math.cos(a) * d * 0.8, y = 500 + Math.sin(a) * d * 1.8 + k * k * 120 * r();
    g.fillStyle = `rgba(${232 + 20 * r()},${240 + 14 * r()},250,${(0.85 * fade).toFixed(2)})`; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); }
  g.filter = "blur(1.5px)";
  for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.6, d = up * (120 + 140 * r()), x = 256 + Math.cos(a) * d, y = 470 + Math.sin(a) * d * 1.5 + k * k * 200;
    g.fillStyle = `rgba(240,246,255,${(0.9 * fade).toFixed(2)})`; g.beginPath(); g.arc(x, y, 4 + 6 * r(), 0, 7); g.fill(); } g.filter = "none"; };
const rngP = (seed: number) => { let s = (seed * 9301 + 49297) % 233280 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
/** a soft round glow (additive), 256 x 256 */
const halo = (r: number, g2: number, b: number) => (p: Pen) => { const g = p.g, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, `rgba(${r},${g2},${b},1)`); gr.addColorStop(0.18, `rgba(${r},${g2},${b},0.55)`); gr.addColorStop(0.5, `rgba(${r},${g2},${b},0.14)`); gr.addColorStop(1, `rgba(${r},${g2},${b},0)`); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); };
/** the flare's smoke trail, 128 x 512 */
const trailDraw = (p: Pen) => { const g = p.g; for (let i = 0; i < 18; i++) { const y = 20 + i * 27, a = 0.5 * (i / 18); g.fillStyle = `rgba(230,120,110,${a.toFixed(2)})`; g.beginPath(); g.arc(64 + 10 * Math.sin(i), y, 18 + i * 1.6, 0, 7); g.fill(); } };
/** glass shards flying (k 0..1), 512 x 512 */
const shardsDraw = (k: number) => (p: Pen) => { const r = rngP(7);
  for (let i = 0; i < 22; i++) { const a = r() * Math.PI * 2, d = 40 + k * (120 + 140 * r()), x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d + k * k * 80, s = 10 + 18 * r(), rot = a + k * 6 * r();
    p.poly([[x + Math.cos(rot) * s, y + Math.sin(rot) * s], [x + Math.cos(rot + 2.2) * s * 0.6, y + Math.sin(rot + 2.2) * s * 0.6], [x + Math.cos(rot + 3.9) * s * 0.8, y + Math.sin(rot + 3.9) * s * 0.8]], "rgba(210,236,250,0.85)", 3); } };
/** a dark smoke puff, 256 x 256 */
const puffDraw = (c: string) => (p: Pen) => { const g = p.g, r = rngP(c.length + 3); for (let i = 0; i < 9; i++) { g.fillStyle = c; g.globalAlpha = 0.5; g.beginPath(); g.arc(128 + (r() - 0.5) * 120, 128 + (r() - 0.5) * 90, 40 + r() * 40, 0, 7); g.fill(); } g.globalAlpha = 1; };
/** a lightning bolt, 256 x 1024 */
const boltDraw = (seed: number) => (p: Pen) => { const g = p.g, r = rngP(seed); let x = 128, y = 0; const pts: [number, number][] = [[x, y]];
  while (y < 1024) { x += (r() - 0.5) * 90; y += 40 + r() * 70; pts.push([Math.max(10, Math.min(246, x)), y]); }
  g.strokeStyle = "rgba(190,200,255,0.5)"; g.lineWidth = 22; g.lineJoin = "round"; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
  g.strokeStyle = "#ffffff"; g.lineWidth = 7; g.stroke(); };
/** the hand lantern hanging on its hook (unlit / lit), 128 x 256 */
const hookLantern = (lit: boolean) => (p: Pen) => { p.g.save(); p.g.translate(64, 30); p.g.scale(2.4, 2.4); p.g.translate(-64 / 2.4 * 0, 0); lanternDraw(p, 0, 0, 2.4, lit); p.g.restore(); };
const lanternDraw = (p: Pen, hx: number, hy: number, u: number, lit: boolean) => {
  p.stroke([[hx - 7 * u, hy + 10 * u], [hx, hy - 2 * u], [hx + 7 * u, hy + 10 * u]], 1.6 * u, "#3a3a40");
  p.poly([[hx - 9 * u, hy + 10 * u], [hx + 9 * u, hy + 10 * u], [hx + 11 * u, hy + 16 * u], [hx - 11 * u, hy + 16 * u]], "#b88a30", 1.6 * u);
  p.ell(hx, hy + 28 * u, 11 * u, 13 * u, lit ? "#fff0b0" : "#a8b8c0", 1.8 * u);
  if (lit) p.ell(hx, hy + 29 * u, 5 * u, 7 * u, "#ffffff", 0);
  p.stroke([[hx - 11 * u, hy + 28 * u], [hx + 11 * u, hy + 28 * u]], 1.2 * u, "#3a3a40");
  p.poly([[hx - 12 * u, hy + 40 * u], [hx + 12 * u, hy + 40 * u], [hx + 13 * u, hy + 50 * u], [hx - 13 * u, hy + 50 * u]], "#b88a30", 1.6 * u);
};
/** the title card at the end, 1024 x 512 */
const titleDraw = (p: Pen) => { const g = p.g; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "bold 96px Georgia, 'DejaVu Serif', serif"; g.lineWidth = 14; g.strokeStyle = "rgba(20,12,10,0.85)"; g.fillStyle = "#fff4dc";
  for (const [txt, y, s] of [["THE KEEPER'S", 190, 96], ["LAST NIGHT", 310, 124]] as const) { g.font = `bold ${s}px Georgia, 'DejaVu Serif', serif`; g.strokeText(txt, 512, y); g.fillText(txt, 512, y); } };

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => { const dd = Math.hypot(cam.pos.x - g.at[0], cam.pos.z - g.at[2]); if (dd < 0.6) return; put(cam, out, t, g); };
  const profile = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, extra: Partial<SideOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "stand", expr, blink: lidAt(t, i), ...extra }, 1));
    blob(out, x, y, z, 1);
  };
  const glowAt = (at: V3, size: number, rgb: [number, number, number] = [255, 196, 110], key = "") => card(out, `halo${rgb.join(",")}${key}`, 256, 256, halo(...rgb), at, size, size, { add: true });
  /** where a front-view card's raised / low lantern glows: right of the card on screen, by the card's scale */
  const lanternPt = (at: V3, high: boolean, mirror = false, sc = 1): V3 => { const sd = mirror ? -1 : 1; return [at[0] + cam.right.x * 0.35 * sd * sc, at[1] + (high ? 1.66 : 0.81) * sc, at[2] + cam.right.z * 0.35 * sd * sc]; };
  const rain = (n = 26, near = 1.2, far = 9) => {
    const fwd = new THREE.Vector3(cam.right.z, 0, -cam.right.x); // horizontal, toward the view (up x right)
    for (let k = 0; k < n; k++) { const d = near + (far - near) * hh(k, 41), side = (hh(k, 42) - 0.5) * d * 1.4, up = (hh(k, 43) - 0.5) * d * 1.6, ph = PH(t + hh(k, 44), 2.2, 8);
      card(out, `rain${ph}|${k % 3}`, 200, 600, rainDraw(ph, k % 3), [cam.pos.x + fwd.x * d + cam.right.x * side, cam.pos.y + up, cam.pos.z + fwd.z * d + cam.right.z * side], 0.35 * d * 0.25, 1.05 * d * 0.25, { soft: true }); }
  };
  const spray = (x: number, y: number, z: number, t0: number, dur: number, size: number, seed = 1) => { const k = (t - t0) / dur; if (k < 0 || k > 1) return; const q2 = Math.round(k * 16) / 16;
    if (Math.hypot(cam.pos.x - x, cam.pos.y - y - size * 0.5, cam.pos.z - z) < size * 0.9 + 1.5) return; // never burst in the lens
    card(out, `spray${q2}|${seed}`, 512, 512, sprayDraw(q2, seed), [x, y + size * 0.5 * (0.6 + 0.6 * q2), z], size * (0.7 + 0.5 * q2), size * (0.7 + 0.5 * q2), { soft: true }); };
  const surf = (period: number, list: [number, number, number, number][]) => { list.forEach(([x, y, z, sz], i) => { const t0 = Math.floor((t + i * 1.3) / period) * period - i * 1.3; spray(x, y, z, t0, 1.6, sz, i + 3); }); };
  const strikeBolt = (at: V3, h: number, seed: number) => { const b = cam.bolt ?? 0; if (b > 0.3) card(out, `bolt${seed}`, 256, 1024, boltDraw(seed), at, h * 0.25, h, { add: true }); };
  const smokeFrom = (at: V3, n: number, wind: V3, c = "rgba(40,40,46,1)") => { for (let k = 0; k < n; k++) { const u = ((t * 0.5 + k / n) % 1);
    card(out, `puff${c}`, 256, 256, puffDraw(c), [at[0] + wind[0] * u * 12, at[1] + u * 4 + wind[1] * u * 12, at[2] + wind[2] * u * 12], 1.4 + 3 * u, 1.4 + 3 * u, { soft: true }); } };
  const shipLocal = (lx: number, ly: number, lz: number): V3 => { const sp = TT.shipAt(t); const c = Math.cos(sp.yaw), sn = Math.sin(sp.yaw); return [sp.x + lx * c + lz * sn, ly, sp.z - lx * sn + lz * c]; };
  const storm = s.storm > 0.5 && s.set !== "room";
  const lampOn = cam.lampOn ?? false;
  const { T_TONIGHT, T_BRING, T_LAST, T_HOME1, T_ONE, T_GIRL, T_REST, T_HITS, T_FLARE, T_TURNAWAY, T_TURN2, T_SMASH, T_DIES, T_NOT1, T_GRABS, T_HERE, T_FOLLOW, T_LIGHT2,
    T_SCRAPES, T_GROANS, T_SHAKING, T_FORTY2, T_PULLED, T_BOY, T_TOMMY, T_THEY, T_CAME, T_HOME2, T_THIS, ADA_LR, ADA_GAL, ADA_ROOM, ADA_J, CAP_J, JETTY_END, GAL_Y, LAMP, Rm, runAt, NEEDLE_Z } = TT;
  switch (id) {
    case 1: {
      // the hook: the far ship's lights as it turns away; surf on the rock
      surf(3.2, [[6, 0.5, 13, 9], [-9, 0.5, 11, 8], [13, 0.5, 4, 8]]);
      break;
    }
    case 2: {
      const e = ex<Expr>(t, [0, "soft"], [T_TONIGHT, "stern"], [T_BRING, "nervous"]);
      P({ i: 1, o: ADA_IN, key: "adaIn", at: ADA_LR, fo: stand(e, { look: -0.6, headTilt: -0.05, facing: -1 }) });
      break;
    }
    case 3: {
      const fold = t > 8.6;
      P({ i: 1, o: ADA_IN, key: "adaIn", at: ADA_ROOM, fo: stand(ex<Expr>(t, [0, "sad"], [T_LAST + 0.6, "softTear"], [T_HOME1, "soft"]), { prop: fold ? "hold" : null, headTilt: 0.12, look: -0.3, facing: -1 }) });
      break;
    }
    case 4: {
      const rub = Math.sin(t * 9) * 0.06;
      P({ i: 1, o: ADA_IN, key: "adaIn", at: TT.ADA_4, mirror: true, fo: stand(ex<Expr>(t, [0, "smile_closed"], [T_ONE, "soft"], [T_GIRL, "smile"], [T_REST, "tired"]), { prop: "cloth", headTilt: 0.08 + rub, tilt: rub * 20, facing: 1 }) });
      break;
    }
    case 5: {
      // the storm hits: a wave explodes over the north shoulder of the rock, white water everywhere
      spray(3, 0, 14, T_HITS - 0.35, 2.0, 30, 2); spray(-8, 0, 12, T_HITS - 0.1, 2.2, 22, 5); spray(12, 0, 8, T_HITS + 0.2, 1.8, 18, 9);
      strikeBolt([-60, 70, -120], 140, 3);
      rain(30, 2, 14);
      break;
    }
    case 6: {
      profile(1, ADA_OIL, "adaOil", TT.ADA_GAL6, 1, 1, ex<Expr>(t, [0, "stern"], [T_FLARE, "shock"]));
      // the flare: a red star climbing then hanging over the sea, a smoke trail under it
      if (t > T_FLARE - 0.4) { const k = smooth((t - T_FLARE + 0.4) / 0.8), y = 18 + 34 * k - 3 * Math.max(0, t - T_FLARE - 0.4); const at: V3 = [TT.FLARE_AT[0], y, TT.FLARE_AT[1]];
        glowAt(at, 30 + 6 * Math.sin(t * 23), [255, 60, 40], "f"); glowAt(at, 7, [255, 220, 200], "fc"); card(out, "trail", 128, 512, trailDraw, [at[0], y - 16 * k, at[2]], 7, 30 * k + 1, { soft: true }); }
      rain(26, 0.9, 8);
      break;
    }
    case 7: {
      const fl = smooth((t - T_FLARE) / 0.6) * (1 - smooth((t - 21) / 1.5)); if (fl > 0) glowAt([TT.FLARE_AT[0], 52 - 3 * (t - T_FLARE), TT.FLARE_AT[1]], 34 * fl, [255, 60, 40], "f");
      smokeFrom(shipLocal(0, 9, -9.8), 6, [0.8, 0.2, -0.4]);
      spray(shipLocal(-2.5, 0, 15)[0], -0.5, shipLocal(-2.5, 0, 15)[2], Math.floor(t / 1.4) * 1.4, 1.3, 6, 4);
      surf(2.4, [[40, 0.5, 70, 14], [-30, 0.5, 64, 12]]);
      rain(26, 1.5, 12);
      break;
    }
    case 8: {
      const e = ex<Expr>(t, [0, "shock"], [T_TURNAWAY, "angry"], [T_TURN2, "shock"]);
      P({ i: 1, o: ADA_OIL, key: "adaOil", at: ADA_GAL, fo: stand(e, { wave: Math.sin(t * 10) * 0.8, headTilt: 0.05 * Math.sin(t * 5), facing: 1 }) });
      rain(26, 0.6, 6);
      break;
    }
    case 9: {
      smokeFrom(shipLocal(0, 9, -9.8), 7, [1.2, 0.1, 0.2]);
      spray(shipLocal(2.5, 0, 15)[0], -0.5, shipLocal(2.5, 0, 15)[2], Math.floor(t / 1.6) * 1.6, 1.4, 7, 6);
      strikeBolt([shipLocal(0, 0, 0)[0] - 90, 60, shipLocal(0, 0, 0)[2] - 160], 120, 8);
      rain(26, 1.5, 12);
      break;
    }
    case 10: {
      surf(2.2, [[-NEEDLE_W_(0) - 4, 0.5, NEEDLE_Z + 3, 12], [9, 0.5, NEEDLE_Z + 4, 12], [-24, 0.5, NEEDLE_Z + 4, 10], [26, 0.5, NEEDLE_Z + 3, 10], [-44, 0.5, NEEDLE_Z + 1, 10], [46, 0.5, NEEDLE_Z, 10]]);
      smokeFrom(shipLocal(0, 9, -9.8), 5, [1.2, 0.1, 0.2]);
      break;
    }
    case 11: {
      P({ i: 1, o: ADA_OIL, key: "adaOil", at: TT.ADA_11, fo: stand(ex<Expr>(t, [0, "stern"], [T_SMASH, "shock"], [T_DIES, "pained"]), { headTilt: t > T_SMASH ? -0.12 : 0, facing: 1 }) });
      if (t > T_SMASH - 0.05 && t < T_SMASH + 1.0) { const k = Math.round(((t - T_SMASH + 0.05) / 1.05) * 12) / 12; card(out, `shards${k}`, 512, 512, shardsDraw(k), [-1.5, GAL_Y + 2.1, 1.25], 2.4, 2.4, { soft: true }); }
      if (lampOn) glowAt(LAMP, 2.6 + 0.3 * Math.sin(t * 13), [255, 210, 140], "lamp");
      else if (t < T_DIES + 0.4) glowAt(LAMP, 1.2 * (1 - (t - T_DIES) / 0.4), [255, 170, 90], "lampdie");
      rain(16, 2.2, 7);
      break;
    }
    case 12: {
      P({ i: 1, o: ADA_OIL, key: "adaOil", at: ADA_LR, fo: stand(ex<Expr>(t, [0, "pained"], [T_NOT1, "angry"], [33.3, "stern"]), { headTilt: -0.04, facing: -1 }) });
      break;
    }
    case 13: {
      const got = t > T_GRABS - 0.05;
      const hook: V3 = Rm(3.08, 1.0, 0.5);
      if (!got) card(out, "hookL0", 128, 256, hookLantern(false), hook, 0.34, 0.68);
      const at: V3 = Rm(2.45, 0, 0.0);
      P({ i: 1, o: ADA_OIL, key: "adaOil", at, fo: stand(ex<Expr>(t, [0, "stern"], [T_GRABS, "angry"]), { prop: got ? "lanternLow" : "reach", facing: 1 }) });
      if (got) glowAt(lanternPt(at, false), 1.4 * smooth((t - T_GRABS) / 0.3) + 0.08 * Math.sin(t * 17), [255, 196, 110], "lan");
      break;
    }
    case 14: {
      const p = runAt(t);
      P({ i: 1, o: ADA_OIL, key: "adaOil", at: p, fo: { mode: "march", phase: q((t * 2.6) % 1, 24), expr: "angry", prop: "lanternLow", facing: 1, tilt: 7, lift: 90 }, blob: true });
      glowAt(lanternPt(p, false), 2.4 + 0.15 * Math.sin(t * 15), [255, 196, 110], "lan");
      surf(2.0, [[3.2, 0.5, 22, 7], [-3.4, 0.5, 29, 8], [3.4, 0.5, 35, 7], [-3, 0.5, 18, 6]]);
      rain(24, 0.8, 7);
      break;
    }
    case 15: {
      const at: V3 = [JETTY_END[0] - 0.2, JETTY_END[1], JETTY_END[2]];
      P({ i: 1, o: ADA_OIL, key: "adaOil", at, fo: stand(ex<Expr>(t, [0, "angry"], [T_FOLLOW, "stern"], [T_LIGHT2, "proud"]), { prop: "lantern", headTilt: -0.06, facing: 1, tilt: 2 * Math.sin(t * 3) }) });
      glowAt(lanternPt(at, true), 3.2 + 0.2 * Math.sin(t * 15), [255, 196, 110], "lan");
      surf(1.8, [[3.6, 0.5, 39, 9], [-3.8, 0.5, 40, 10]]);
      smokeFrom(shipLocal(0, 9, -9.8), 4, [1.2, 0.1, 0.2]);
      rain(24, 0.8, 7);
      break;
    }
    case 16: {
      const at: V3 = [JETTY_END[0] - 0.2, JETTY_END[1], JETTY_END[2]];
      P({ i: 1, o: ADA_OIL, key: "adaOil", at, fo: stand("proud", { prop: "lantern", facing: 1 }) });
      glowAt(lanternPt(at, true), 6 + 0.3 * Math.sin(t * 15), [255, 196, 110], "lan");
      surf(1.6, [[-NEEDLE_W_(0) - 1, 0.5, NEEDLE_Z, 10], [NEEDLE_W_(0) + 1, 0.5, NEEDLE_Z + 1, 10]]);
      rain(26, 1.0, 8);
      break;
    }
    case 17: {
      if (t < 46.2) { for (let k = 0; k < 4; k++) if (t > T_SCRAPES + k * 0.12) spray(...shipLocal(-3.5, 0.2, 6 - k * 3), T_SCRAPES + k * 0.12, 1.0, 4 + k, 20 + k);
        if (t > T_SCRAPES && t < T_GROANS + 0.6) card(out, `sparks${PH(t, 8, 4)}`, 512, 512, shardsDraw(PH(t, 8, 4)), shipLocal(-3.6, 1.0, 4 - (t - T_SCRAPES) * 4), 3, 3, { add: true }); }
      const at: V3 = [JETTY_END[0] - 0.2, JETTY_END[1], JETTY_END[2]];
      if (t > 46) { P({ i: 1, o: ADA_OIL, key: "adaOil", at, fo: stand("relief", { prop: "lantern", facing: 1 }) }); glowAt(lanternPt(at, true), 3, [255, 196, 110], "lan"); }
      if (t < 46) rain(20, 1.5, 10);
      break;
    }
    case 18: {
      const b = (TT as unknown as { BOAT_IN: (t: number) => { x: number; z: number; yaw: number } }).BOAT_IN(t);
      const rowing = t < 52.6;
      const cp: V3 = [b.x - Math.sin(b.yaw) * 0.2, 0.42, b.z - Math.cos(b.yaw) * 0.2];
      P({ i: 2, o: CAPT, key: "capt", at: cp, fo: { mode: "sit", expr: ex<Expr>(t, [0, "stern"], [T_SHAKING, "nervous"]), prop: rowing ? "hold" : "hold", tilt: rowing ? 6 * Math.sin(t * 2 * Math.PI * 0.55) : 0 }, blob: false });
      break;
    }
    case 19: {
      P({ i: 2, o: CAPT, key: "capt", at: CAP_J, fo: stand(ex<Expr>(t, [0, "nervous"], [T_FORTY2, "soft"], [T_PULLED, "teary"], [T_BOY, "softTear"]), { headTilt: 0.06, facing: 1 }) });
      glowAt([ADA_J[0] + 0.3, ADA_J[1] + 0.8, ADA_J[2]], 0.7, [255, 196, 110], "lan");
      break;
    }
    case 20: {
      P({ i: 1, o: ADA_DAWN, key: "adaDawn", at: ADA_J, fo: stand(ex<Expr>(t, [0, "shock"], [T_TOMMY, "teary"]), { headTilt: -0.08, facing: -1, prop: "lanternLow" }) });
      break;
    }
    case 21: {
      const reach = t > T_CAME - 0.3;
      P({ i: 2, o: CAPT, key: "capt", at: CAP_J, fo: stand(ex<Expr>(t, [0, "soft"], [T_THEY, "smile"], [T_HOME2, "smile_closed"]), { prop: reach ? "reach" : null, facing: 1 }) });
      P({ i: 1, o: ADA_DAWN, key: "adaDawn", at: ADA_J, mirror: true, fo: stand(ex<Expr>(t, [0, "teary"], [T_HOME2, "softTear"], [63.6, "smile"]), { prop: t > T_HOME2 ? "reach" : "lanternLow", facing: 1 }) });
      break;
    }
    case 22: {
      const b = TT.BOAT_OUT(t), c = Math.cos(b.yaw), sn = Math.sin(b.yaw);
      const pt = (lz: number): V3 => [b.x + lz * sn, 0.42, b.z + lz * c];
      P({ i: 2, o: CAPT, key: "capt", at: pt(-0.3), fo: { mode: "sit", expr: "smile", prop: "hold", tilt: 6 * Math.sin(t * 2 * Math.PI * 0.55) }, blob: false });
      P({ i: 1, o: ADA_DAWN, key: "adaDawn", at: pt(1.4), fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile_closed"], [T_THIS, "smile"]), prop: "lanternLow", facing: -1 }, blob: false });
      glowAt(lanternPt(pt(1.4), false), 0.8, [255, 196, 110], "lan");
      break;
    }
    case 23: {
      smokeFrom([TT.shipOut(t).x, 9.5, TT.shipOut(t).z - 9], 5, [0.4, 0.3, -0.6], "rgba(120,110,120,1)");
      break;
    }
  }
  if (storm && id !== 2 && id !== 3 && id !== 4) { /* rain handled per shot */ }
  void [T_LAST, T_HERE, T_PULLED, T_HOME1, T_REST, LAMP, ADA_LR, ADA_GAL, ADA_ROOM, T_TONIGHT, lerp, clamp01, CARD_K, FPS, fxBurst, fxStars, fxPuff, fxDrum, mix, pop, label, stampMark, thought, lanternDraw, bodyFront, bodySide, fxShadow, fxContact];
  return out;
};
const NEEDLE_W_ = (_: number) => TT.NEEDLE_W / 2 + 2;
