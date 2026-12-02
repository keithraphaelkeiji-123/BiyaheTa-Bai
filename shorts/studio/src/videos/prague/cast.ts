// "The Defenestration of Prague" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, h, HALL, NORTH, fallY, T_SURVIVED, T_FURIOUS, T_BREAKING, T_TRIAL, T_THREW, T_TITLE, T_BARON, T_HIGHFALL, T_HOW, T_MOTIV, T_GOOD } from "./story";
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
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean; yaw?: number };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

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



export type Stage = { places: Place[]; fx: FxPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"];
/** the three thrown men: two governors in black with gold chains, the secretary in brown */
const GOV1: Outfit = { jacket: "#1f1f28", pants: "#1f1f28", boots: "#141418", hat: "hair", hair: "#3a2a1a", skin: SK[0], moustache: "#3a2a1a", buttons: "#e8c45a", build: "stout" };
const GOV2: Outfit = { jacket: "#2a2232", pants: "#2a2232", boots: "#141418", hat: "hair", hair: "#6a4a2a", skin: SK[1], moustache: "#6a4a2a", buttons: "#e8c45a" };
const SECRETARY: Outfit = { jacket: "#6a4a2a", pants: "#4a3a2a", boots: "#2a2020", hat: "hair", hair: "#2a1a10", skin: SK[2] };
/** the Protestant nobles: tall capotain hats, colourful doublets, our lead noble in red */
const NOBLE = (v: number): Outfit => ({ jacket: ["#8a2a2a", "#2a5a3a", "#3a4a7a", "#7a5a2a"][v % 4], pants: "#2a2a2a", boots: "#2a2020", hat: "tophat", skin: SK[v % 4], moustache: v % 2 ? "#3a2a1a" : "#6a4a2a", sash: v === 0 ? "#e8c45a" : undefined });
const EMPEROR: Outfit = { jacket: "#5a1a3a", pants: "#2a1a2a", boots: "#141418", hat: "crown", skin: SK[0], moustache: "#3a2a1a", buttons: "#e8c45a", sash: "#e8c45a", build: "stout" };
const ANGEL: Outfit = { jacket: "#f8f6f0", dress: "#f4f0e8", pants: "#f4f0e8", boots: "#f4f0e8", hat: "long", hair: "#f0c860", skin: SK[0] };
const SOLDIER = (v: number): Outfit => ({ jacket: ["#7a3a2a", "#3a4a6a", "#6a6a3a"][v % 3], pants: "#3a3a3a", boots: "#2a2020", hat: "helm", skin: SK[v % 4], rifle: true, belt: "#8a6a3a" });
const CATH: Outfit = { jacket: "#6a1a2a", pants: "#2a2a2a", boots: "#1a1a1a", hat: "hair", hair: "#d8d0c8", skin: SK[0], build: "stout" };
const PROT: Outfit = { jacket: "#2a3a2a", pants: "#2a2a2a", boots: "#1a1a1a", hat: "tophat", skin: SK[1], moustache: "#3a2a1a" };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll;
  out.places.push(pl);
  if (g.blob !== false) blob(out, x, y, z, sc);
};
const ex = <E extends string = Expr>(t: number, ...steps: [number, E][]): E => { let e = steps[0][1]; for (const [ts, x] of steps) if (t >= ts - LEAD) e = x; return e; };
const card = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
const pop = (t: number, t0: number) => (t < t0 ? 0 : t < t0 + 0.12 ? 1.25 * smooth((t - t0) / 0.12) : 1 + 0.25 * Math.max(0, 1 - (t - t0 - 0.12) / 0.12));
const sit = (expr: Expr, tilt = 0): FrontOpts => ({ mode: "sit", expr, tilt });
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
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px, INKC, "sans-serif", 330);
};
const sign = (t1: string, t2: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, t2 ? 115 : 165, 84, INKC, "sans-serif", 700); if (t2) label(p, t2, 400, 225, 62, "#5a3a20", "sans-serif", 700); };
/** a wall calendar page, 300 x 360 */
const calendar = (n: number) => (p: Pen) => {
  p.poly([[20, 40], [280, 40], [280, 340], [20, 340]], "#f4f0e4", 10); p.poly([[20, 40], [280, 40], [280, 110], [20, 110]], "#c8323a", 0); p.stroke([[20, 110], [280, 110]], 8);
  label(p, "YEAR", 150, 76, 48, "#f4f0e4"); label(p, `${n}`, 150, 230, 170);
  for (const x of [80, 220]) p.ell(x, 40, 12, 22, "#b8c0c8", 6);
};
/** a rubber-stamp mark, 900 x 300 */
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px, INKC, "sans-serif", 380);
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 96, "#3a2410", "sans-serif", 820); label(p, text2, 500, 285, 96, "#3a2410", "sans-serif", 820);
};
const question = (p: Pen) => { p.ell(150, 150, 120, 120, "#ffe27a", 10); label(p, "?", 150, 160, 190); };
const stars = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const a = k * 0.7 + i * 2.1, x = 150 + 90 * Math.cos(a), y = 100 + 30 * Math.sin(a); p.poly([[x, y - 26], [x + 8, y - 8], [x + 26, y], [x + 8, y + 8], [x, y + 26], [x - 8, y + 8], [x - 26, y], [x - 8, y - 8]], "#ffe27a", 5); } };
const puff = (k: number) => (p: Pen) => { for (let i = 0; i < 4; i++) p.ell(50 + i * 34, 80 - 20 * ((i + k) % 2), 36 + 6 * ((i + k) % 3), 30, "#e8e4dc", 6); };
const arrowDown = (p: Pen) => p.poly([[70, 20], [130, 20], [130, 120], [180, 120], [100, 200], [20, 120], [70, 120]], "#ffe27a", 10);

// ---- props drawn as cards (text only where it lives on a real object) ----
/** the charter of religious freedom, 600 x 760; torn k = 0..1 */
const charter = (torn: number) => (p: Pen) => {
  const half = (dx: number, dy: number, rot: number, left: boolean) => {
    p.g.save(); p.g.translate(300 + dx, 380 + dy); p.g.rotate(rot); p.g.translate(-300, -380);
    p.g.beginPath(); if (left) { p.g.rect(0, 0, 300, 760); } else { p.g.rect(300, 0, 300, 760); } p.g.clip();
    p.poly([[30, 30], [570, 30], [570, 730], [30, 730]], "#f2e6c4", 10);
    label(p, "LETTER OF", 300, 110, 56, "#3a2410", "serif", 480); label(p, "MAJESTY", 300, 180, 64, "#3a2410", "serif", 480);
    for (let i = 0; i < 9; i++) p.stroke([[80, 260 + i * 42], [i % 3 ? 520 : 470, 260 + i * 42]], 5, "#8a7a5a");
    p.ell(300, 650, 50, 50, "#a8282e", 6); p.g.restore();
  };
  half(-40 * torn, 10 * torn, -0.25 * torn, true); half(40 * torn, -10 * torn, 0.25 * torn, false);
};
/** the patent of nobility, 700 x 520 */
const patent = (p: Pen) => {
  p.poly([[20, 20], [680, 20], [680, 500], [20, 500]], "#f2e6c4", 10);
  label(p, "BARON", 350, 120, 70, "#3a2410", "serif", 560); label(p, "VON HOHENFALL", 350, 220, 72, "#3a2410", "serif", 600);
  for (let i = 0; i < 3; i++) p.stroke([[90, 300 + i * 40], [610, 300 + i * 40]], 5, "#8a7a5a");
  p.ell(560, 430, 50, 50, "#a8282e", 6); p.stroke([[540, 470], [520, 510]], 10, "#a8282e"); p.stroke([[580, 470], [600, 510]], 10, "#a8282e");
};
/** a pair of feathered wings, 600 x 300 */
const wings = (p: Pen) => { for (const s of [-1, 1]) { const pts: [number, number][] = [[300, 160]]; for (let i = 0; i <= 6; i++) { const a = -0.2 + i * 0.28; pts.push([300 + s * (80 + 200 * Math.cos(a)), 160 - 130 * Math.sin(a) + i * 12]); } pts.push([300 + s * 60, 220]); p.poly(pts, "#fbfaf4", 8); for (let i = 0; i < 4; i++) p.stroke([[300 + s * 80, 175 + i * 8], [300 + s * (150 + 40 * i), 100 + i * 25]], 3, "#d8d4c8"); } };
const halo = (p: Pen) => { p.ell(100, 40, 80, 22, null, 12); p.g.save(); p.g.strokeStyle = "#f4c83a"; p.ell(100, 40, 80, 22, null, 10); p.g.restore(); };
/** buzzing flies, 300 x 200; k frame */
const flies = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) { const x = 60 + i * 45 + 14 * Math.sin(k * 1.7 + i), y = 100 + 40 * Math.sin(k * 2.3 + i * 1.9); p.ell(x, y, 8, 6, "#1a1a1a", 0); p.ell(x - 6, y - 7, 6, 4, "#dfe8f4", 2); p.ell(x + 6, y - 7, 6, 4, "#dfe8f4", 2); } };
/** a painting on an easel: angels catching the men, or the men in the dung heap; 600 x 760 */
const easelPic = (angels: boolean) => (p: Pen) => {
  p.poly([[100, 720], [160, 420], [180, 420], [130, 720]], "#6a4a2a", 0); p.poly([[500, 720], [440, 420], [420, 420], [470, 720]], "#6a4a2a", 0);
  p.poly([[40, 40], [560, 40], [560, 460], [40, 460]], "#c8a040", 12); p.poly([[70, 70], [530, 70], [530, 430], [70, 430]], angels ? "#a8c8e8" : "#c8d8a8", 6);
  if (angels) { for (const x of [190, 410]) { p.ell(x, 180, 40, 40, "#ffe2c2", 5); p.poly([[x - 40, 230], [x + 40, 230], [x + 50, 340], [x - 50, 340]], "#fbfaf4", 5); p.ell(x, 130, 40, 10, null, 6); p.poly([[x - 50, 230], [x - 120, 180], [x - 60, 270]], "#fbfaf4", 4); p.poly([[x + 50, 230], [x + 120, 180], [x + 60, 270]], "#fbfaf4", 4); } p.ell(300, 300, 40, 34, "#ffe2c2", 5); p.poly([[260, 330], [340, 330], [330, 400], [270, 400]], "#1f1f28", 5); }
  else { p.ell(300, 400, 220, 70, "#6a4a2a", 6); for (const x of [210, 300, 390]) { p.ell(x, 330, 36, 32, "#ffe2c2", 5); p.poly([[x - 36, 360], [x + 36, 360], [x + 30, 400], [x - 30, 400]], "#1f1f28", 4); } for (let i = 0; i < 4; i++) p.ell(150 + i * 90, 170 + (i % 2) * 30, 7, 5, "#1a1a1a", 0); }
};
/** smoke column, 300 x 500; k */
const smoke = (k: number) => (p: Pen) => { for (let i = 0; i < 6; i++) p.ell(150 + 30 * Math.sin(k + i * 1.3), 450 - i * 75, 60 + i * 10, 45 + i * 8, i < 2 ? "#5a5a5a" : "#7a7a7a", 0); };
const fire = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) { const x = 60 + i * 45, hh = 120 + 60 * Math.abs(Math.sin(k * 2 + i)); p.poly([[x - 30, 280], [x, 280 - hh], [x + 30, 280]], i % 2 ? "#f4a83a" : "#e8502a", 0); } };

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Hl = (x: number, y: number, z: number) => h(HALL, x, y, z);
  const No = (x: number, y: number, z: number) => h(NORTH, x, y, z);
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const dust = (key: string, at: V3, t0: number, life = 0.6, sz = 1) => { const u = (t - t0) / life; if (u >= 0 && u < 1) card(out, `${key}${Math.floor(u * 3)}`, 200, 140, puff(Math.floor(u * 3)), [at[0], at[1] + 0.2 + 0.2 * u, at[2]], (0.6 + 0.5 * u) * sz, (0.42 + 0.35 * u) * sz, { soft: true }); };
  const three: [Outfit, string][] = [[GOV1, "g1"], [GOV2, "g2"], [SECRETARY, "sec"]];
  /** a man tumbling: card spinning as it falls */
  const tumble = (i: number, o: Outfit, key: string, x: number, y: number, z: number, spin: number) => { const pl = person(cam, { i, o, okey: key }, x, y, z, { side: false, mirror: false }, { mode: "fall", expr: "shock", blink: 0 }, {}, 1); pl.roll = spin; out.places.push(pl); };
  switch (id) {
    case 1: {
      // three men fall past the camera into the heap; then they sit up, dazed
      three.forEach(([o, key], i) => {
        const t0 = 1.6 + 0.35 * i, landed = t >= t0 + 1.3;
        if (!landed && t >= t0 - 0.4) tumble(10 + i, o, key, -0.9 + 0.9 * i, Math.min(19, fallY(t, t0)), 8.2 - 1.2 * clamp01((t - t0) / 1.3), (t - t0) * (3 + i));
        else if (landed) P({ i: 10 + i, o, key, at: [-0.9 + 0.9 * i, 1.0, 6.8], fo: { mode: "stand", expr: t >= T_SURVIVED ? (i === 1 ? "dazed" : "shock") : "dazed", tilt: 0.15 * (i - 1) }, blob: false });
      });
      for (let i = 0; i < 3; i++) dust(`ld${i}`, [-0.9 + 0.9 * i, 1.2, 6.6], 2.9 + 0.35 * i, 0.8, 2.2);
      if (t >= T_SURVIVED) card(out, `st${Math.floor(t * 6) % 2}`, 300, 200, stars(Math.floor(t * 6) % 2), [0, 3.1, 6.6], 1.2, 0.8);
      break;
    }
    case 2: {
      // the council room: furious nobles; the charter torn in two
      for (let i = 0; i < 3; i++) P({ i: 20 + i, o: NOBLE(i), key: `nb${i}`, at: Hl(-0.9 + 0.9 * i, 0, 3.2 + 0.4 * (i % 2)), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_FURIOUS, i === 1 ? "shock" : "pained"]), prop: i === 0 ? "point" : null, tilt: 0.04 * Math.sin(t * 6 + i) } });
      const torn = smooth((t - T_BREAKING) / 0.5);
      icon(`charter${Math.round(torn * 6)}`, 600, 760, charter(torn), Hl(0.05, 2.35, 3.9), 9.4, 0.5, 0.63, 0);
      break;
    }
    case 3: {
      // the nobles drag the three to the open window; out they go
      const out1 = (i: number) => smooth((t - (T_THREW + 0.5 * i)) / 0.7);
      for (let i = 0; i < 4; i++) P({ i: 20 + i, o: NOBLE(i), key: `nb${i}`, at: Hl(-1.8 + 1.2 * i, 0, 3.0 + 0.3 * (i % 2)), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_TRIAL, "pained"], [T_THREW, "grin"]), prop: i === 1 && t < T_THREW ? "gavelUp" : i % 2 ? null : "point" } });
      three.forEach(([o, key], i) => { const u = out1(i); if (u < 1) P({ i: 10 + i, o, key, at: Hl(-0.6 + 0.6 * i - (-0.6 + 0.6 * i) * u, 0.2 + 2.4 * u, 4.2 + 1.6 * u), fo: { mode: u > 0 ? "fall" : "stand", expr: ex<Expr>(t, [0, "nervous"], [T_TRIAL, "shock"]) }, roll: 1.2 * u, blob: u === 0 }); });
      break;
    }
    case 4: {
      // looking down from the window: the three falling away below
      three.forEach(([o, key], i) => { const t0 = 19.3 + 0.3 * i; if (t >= t0 && t < t0 + 1.3) tumble(10 + i, o, key, -0.6 + 0.6 * i, fallY(t, t0), 8.0 - 1.2 * clamp01((t - t0) / 1.3), (t - t0) * 4); });
      for (let i = 0; i < 3; i++) dust(`ld${i}`, [-0.6 + 0.6 * i, 1.2, 6.8], 20.6 + 0.3 * i, 0.8, 2.6);
      break;
    }
    case 5: {
      // they climb out of the heap and run off
      three.forEach(([o, key], i) => { const u = clamp01((t - (22.6 + 0.2 * i)) / 1.0), run = t > 22.9 + 0.2 * i; P({ i: 10 + i, o, key, at: [-0.9 + 0.9 * i + 4.5 * u * u, run ? 0 : 1.0 * (1 - u), 6.8 - 2.5 * u], fo: run ? { mode: "march", phase: q(((t * 2.4 + 0.3 * i) % 1), 30), lift: 80, expr: "nervous" } : { mode: "stand", expr: "dazed" }, blob: run }); });
      break;
    }
    case 6: {
      // the Catholic story: angels hold them gently in mid-air
      three.forEach(([o, key], i) => {
        const y = 13 - 0.6 * (t - 24.0) - 0.4 * i;
        P({ i: 10 + i, o, key, at: [-1.2 + 1.2 * i, y, 8.0], fo: { mode: "stand", expr: "relief" }, blob: false, scale: 0.8 });
        P({ i: 30 + i, o: ANGEL, key: "angel", at: [-1.2 + 1.2 * i, y + 1.2, 8.15], fo: { mode: "stand", expr: "smile_closed" }, blob: false, scale: 0.75 });
        card(out, "wings", 600, 300, wings, [-1.2 + 1.2 * i, y + 2.1, 8.2], 1.4, 0.7);
        card(out, "halo", 200, 80, halo, [-1.2 + 1.2 * i, y + 2.95, 8.1], 0.45, 0.18);
      });
      break;
    }
    case 7: {
      // the Protestant story: three heads poke out of the heap; flies
      three.forEach(([o, key], i) => P({ i: 10 + i, o, key, at: [-0.9 + 0.9 * i, 0.1, 5.6], fo: { mode: "stand", expr: ["pained", "tired", "dazed"][i] as Expr }, blob: false }));
      card(out, `fl${Math.floor(t * 10) % 6}`, 300, 200, flies(Math.floor(t * 10) % 6), [0, 2.0, 6.0], 1.0, 0.66);
      break;
    }
    case 8: {
      // the throne room: the emperor ennobles the secretary
      P({ i: 40, o: EMPEROR, key: "emp", at: Hl(-0.3, 0.5, 4.6), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_TITLE, "proud"], [T_HIGHFALL, "laugh"]), prop: "point" } });
      P({ i: 12, o: SECRETARY, key: "sec", at: Hl(0.7, 0, 3.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [T_BARON, "grin"]) } });
      icon("patent", 700, 520, patent, Hl(0.35, 1.9, 3.0), T_BARON - 0.2, 0.75, 0.56, -0.05);
      break;
    }
    case 9: {
      // the war: two lines of soldiers, smoke, burning houses
      for (let i = 0; i < 12; i++) { const side = i % 2 ? 1 : -1, z = 8 + (i >> 1) * 1.4; P({ i: 50 + i, o: SOLDIER(i), key: `so${i % 3}`, at: No(side * (2.2 + 0.5 * Math.sin(t * 2 + i)), 0, z), fo: { mode: "march", phase: q(((t * 1.8 + 0.2 * i) % 1), 30), lift: 50, expr: i % 3 ? "stern" : "pained" } }); }
      for (let k = 0; k < 5; k++) card(out, `smk${k}${Math.floor(t * 4) % 4}`, 300, 500, smoke(Math.floor(t * 4) % 4 + k), No(-10 + 5 * k, 3.5, 28), 3.0, 5.0, { soft: true });
      for (let k = 0; k < 3; k++) card(out, `fire${Math.floor(t * 8) % 4}`, 300, 300, fire(Math.floor(t * 8) % 4 + k), No(-12 + 10 * k, 1.6, 27), 2.6, 2.6);
      break;
    }
    case 10: {
      // night: two pictures of the same event
      card(out, "picA", 600, 760, easelPic(true), Hl(0.8, 1.35, 3.3), 1.3, 1.65);
      card(out, "picB", 600, 760, easelPic(false), Hl(-0.8, 1.35, 3.3), 1.3, 1.65);
      icon("q", 300, 300, question, Hl(0, 2.5, 3.2), T_HOW, 0.55, 0.55);
      break;
    }
    case 11: {
      // each side nods at its own picture
      card(out, "picA", 600, 760, easelPic(true), Hl(0.8, 1.35, 3.3), 1.3, 1.65);
      card(out, "picB", 600, 760, easelPic(false), Hl(-0.8, 1.35, 3.3), 1.3, 1.65);
      P({ i: 60, o: CATH, key: "cath", at: Hl(1.55, 0, 2.6), fo: { mode: "stand", expr: ex<Expr>(t, [0, "smile"], [T_GOOD, "proud"]), prop: "point", facing: 1 } });
      P({ i: 61, o: PROT, key: "prot", at: Hl(-1.55, 0, 2.6), fo: { mode: "stand", expr: ex<Expr>(t, [0, "smile"], [T_GOOD, "laugh"]), prop: "point", facing: -1 } });
      if (t >= T_MOTIV - 0.2) { const k = pop(t, T_MOTIV - 0.2); card(out, "mr", 1000, 420, scroll("MOTIVATED", "REASONING"), Hl(0, 2.75, 3.1), 1.4 * k, 0.59 * k); }
      break;
    }
    case 12: break; // the empty window; the shutters move in the wind (world)
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void sign; void stampMark; void arrowDown; void wordBurst;
  return out;
};
export { FPS };
