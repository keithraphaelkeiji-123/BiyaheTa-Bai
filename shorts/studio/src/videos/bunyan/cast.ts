// "Operation Paul Bunyan" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, h, OFFICE, DMZ, TREE, Dz, heli, T_VIEW, T_STOP, T_NK, T_SAW, T_SHOT, T_TWIST, T_REGRET, T_SHOW, T_NEVER, T_TODAY, T_B52 } from "./story";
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


/** the wall clock's time (world.ts sets it; minutes since midnight) */

export type Kind = "boat" | "sub" | "lander" | "heli" | "b52" | "truck" | "carrier";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"];
/** the UN captain: our lead in the tree scenes, khaki with a blue UN armband look (blue cap) */
const CAPTAIN: Outfit = { jacket: "#6a6a48", pants: "#5a5a3a", boots: "#2a2020", hat: "cap", cap: "#3a6ac8", skin: SK[0], buttons: "#c8a040" };
const LIEUT: Outfit = { jacket: "#6a6a48", pants: "#5a5a3a", boots: "#2a2020", hat: "cap", cap: "#3a6ac8", skin: SK[1], moustache: "#4a3020" };
const WORKER = (v: number): Outfit => ({ jacket: ["#c8a040", "#a8843a", "#b8943a"][v % 3], pants: "#4a4a52", boots: "#2a2020", hat: "cap", cap: "#e8e4dc", skin: SK[(v + 2) % 4] });
const NK = (v: number): Outfit => ({ jacket: ["#7a7a4a", "#6e6e44", "#84845a"][v % 3], pants: "#5a5a38", boots: "#1a1a1a", hat: "cap", cap: "#5a5a38", skin: SK[(v + 1) % 4], buttons: "#c8323a" });
const GI = (v: number): Outfit => ({ jacket: ["#5a6248", "#626a50", "#566046"][v % 3], pants: "#4e5640", boots: "#1a1a1a", hat: "helm", skin: SK[v % 4], rifle: true, belt: "#8a7a5a" });
const ENGINEER = (v: number): Outfit => ({ jacket: "#5a6248", pants: "#4e5640", boots: "#1a1a1a", hat: "helm", skin: SK[(v + 1) % 4], belt: "#c8a040" });
const GENERAL: Outfit = { jacket: "#4a5a3a", pants: "#4a5a3a", boots: "#141418", hat: "cap", cap: "#4a5a3a", skin: SK[0], buttons: "#e8c45a", build: "stout" };
const AIDE: Outfit = { jacket: "#3a4a6a", pants: "#3a4a6a", boots: "#141418", hat: "hair", hair: "#3a2a1a", skin: SK[1] };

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
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px, INKC, "sans-serif", 380);
};
const thought = (draw: (p: Pen) => void) => (p: Pen) => {
  p.ell(250, 160, 220, 140, "#ffffff", 10); p.ell(110, 320, 30, 24, "#ffffff", 8); p.ell(70, 360, 16, 13, "#ffffff", 6);
  p.g.save(); p.g.translate(120, 50); p.g.scale(0.52, 0.52); draw(p); p.g.restore();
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
const cap2 = (c: string) => (p: Pen) => { p.ell(150, 120, 110, 50, c, 9, 180, 360); p.poly([[40, 120], [260, 120], [300, 140], [20, 140]], c, 9); };
const chainsaw = (p: Pen) => { p.poly([[20, 70], [200, 70], [200, 170], [20, 170]], "#e8a03a", 9); p.poly([[200, 95], [480, 105], [480, 135], [200, 145]], "#c8ced6", 8); for (let x = 210; x < 470; x += 22) p.poly([[x, 95], [x + 11, 85], [x + 22, 97]], "#5a5a62", 3); p.stroke([[40, 70], [70, 30], [150, 30], [180, 70]], 12, "#2a2a32"); };
const sawdust = (k: number) => (p: Pen) => { for (let i = 0; i < 14; i++) { const a = i * 2.39 + k, r = 30 + ((i * 37 + k * 13) % 100); p.ell(150 + r * Math.cos(a), 150 + r * Math.sin(a) * 0.6, 6 + (i % 3) * 3, 4 + (i % 2) * 3, "#e8c890", 0); } };
const dot = (p: Pen) => { p.ell(32, 32, 22, 22, "#ffffff", 5); };
const bubbleS = (text: string) => (p: Pen) => { p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10); label(p, text, 250, 160, 110, INKC, "sans-serif", 380); };
/** the message of regret, 700 x 520 */
const message = (p: Pen) => {
  p.poly([[20, 20], [680, 20], [680, 500], [20, 500]], "#f4f0e4", 10); p.stroke([[60, 100], [640, 100]], 4);
  label(p, "MESSAGE", 350, 62, 48, INKC, "serif", 400);
  for (let i = 0; i < 3; i++) p.poly([[70, 140 + i * 34], [i % 2 ? 540 : 630, 140 + i * 34], [i % 2 ? 540 : 630, 152 + i * 34], [70, 152 + i * 34]], "#8a8a90", 0);
  label(p, "...REGRETTABLE...", 350, 330, 54, "#a8282e", "serif", 600);
  for (let i = 0; i < 2; i++) p.poly([[70, 400 + i * 34], [600, 400 + i * 34], [600, 412 + i * 34], [70, 412 + i * 34]], "#8a8a90", 0);
};
/** the general's wall chart: one tiny tree against everything that came, 1000 x 700 */
const forceChart = (p: Pen) => {
  p.poly([[20, 20], [980, 20], [980, 680], [20, 680]], "#e8e0c8", 12);
  p.stroke([[500, 60], [500, 640]], 4, "#8a8478");
  p.stroke([[250, 560], [250, 470]], 14, "#7a6a52"); p.ell(250, 430, 45, 70, "#4f8a3a", 6); // the tree
  for (let i = 0; i < 6; i++) { const x = 600 + (i % 3) * 120, y = 140 + Math.floor(i / 3) * 110; p.ell(x, y, 40, 16, "#5a6248", 5); p.stroke([[x - 50, y - 22], [x + 50, y - 22]], 5); } // helicopters
  p.poly([[560, 400], [940, 400], [900, 430], [600, 430]], "#7a8088", 6); p.poly([[700, 400], [760, 340], [800, 400]], "#7a8088", 6); // carrier
  for (let i = 0; i < 14; i++) p.ell(590 + (i % 7) * 50, 520 + Math.floor(i / 7) * 60, 14, 14, "#5a6248", 4); // troops
};
/** the memorial stone face, 600 x 460 */
const memorial = (p: Pen) => {
  p.poly([[30, 60], [570, 60], [570, 440], [30, 440]], "#d8d4cc", 10); p.poly([[30, 30], [570, 30], [570, 60], [30, 60]], "#c8c4bc", 6);
  label(p, "IN MEMORY OF", 300, 130, 40, "#3a3a3a", "serif", 480);
  label(p, "CPT ARTHUR BONIFAS", 300, 220, 40, "#2a2a2a", "serif", 500); label(p, "1LT MARK BARRETT", 300, 290, 40, "#2a2a2a", "serif", 500);
  label(p, "18 AUGUST 1976", 300, 380, 34, "#3a3a3a", "serif", 400);
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
  const TR = (x: number, y: number, z: number): V3 => Dz(TREE[0] + x, y, TREE[2] + z);
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const helis = (n: number) => { for (let i = 0; i < n; i++) { const [x, y, z, yaw] = heli(i, t); out.cars.push({ kind: "heli", color: "#5a6248", x, y, z, yaw }); } };
  const bomber = (t0: number, y = 70) => { const u = t - t0; if (u > -1 && u < 9) out.cars.push({ kind: "b52", color: "#8a9098", x: DMZ[0] + 160 - 40 * u, y, z: DMZ[2] + 60, yaw: -Math.PI / 2 }); };
  const dust = (key: string, at: V3, t0: number, life = 0.6, sz = 1) => { const u = (t - t0) / life; if (u >= 0 && u < 1) card(out, `${key}${Math.floor(u * 3)}`, 200, 140, puff(Math.floor(u * 3)), [at[0], at[1] + 0.2 + 0.2 * u, at[2]], (0.6 + 0.5 * u) * sz, (0.42 + 0.35 * u) * sz, { soft: true }); };
  switch (id) {
    case 1: {
      helis(6); bomber(2.6, 55);
      for (let i = 0; i < 3; i++) P({ i: 60 + i, o: GI(i), key: `gi${i}`, at: TR(2.6 + 0.9 * i, 0, -2.5 + 0.8 * i), fo: { mode: "stand", expr: "stern" } });
      break;
    }
    case 2: {
      // line of sight from the UN tower toward the far UN post, cut off by the poplar
      const A = Dz(9, 7, 3), B = Dz(12, 2.6, 26), n = 16;
      for (let k = 0; k < n; k++) { const u = k / n; if (u > 0.5) break; const at: V3 = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u]; if (t > 10.4 + 0.08 * k) card(out, "dot", 64, 64, dot, at, 0.35, 0.35); }
      icon("blocked", 300, 300, question, TR(0, 9, 0), T_VIEW + 0.6, 2.2, 2.2);
      P({ i: 70, o: CAPTAIN, key: "cpt", at: Dz(8, 0, 0), fo: { mode: "stand", expr: "neutral" } });
      for (let i = 0; i < 2; i++) P({ i: 72 + i, o: NK(i), key: `nk${i}`, at: Dz(-6 + 3 * i, 0, 14), fo: { mode: "stand", expr: "stern" } });
      break;
    }
    case 3: {
      // the crew at the tree; the captain supervises; the soldiers march in and order them to stop
      for (let i = 0; i < 3; i++) P({ i: 80 + i, o: WORKER(i), key: `wk${i}`, at: TR(0.9 + 0.7 * i, 0, -0.8 + 0.4 * i), fo: { mode: "stand", expr: ex<Expr>(t, [0, "whistle"], [T_STOP, "nervous"]), prop: i === 0 ? ["pick", (t * 1.4) % 1] : "wrenchUp" } });
      P({ i: 70, o: CAPTAIN, key: "cpt", at: TR(2.6, 0, -2.0), fo: { mode: "stand", expr: ex<Expr>(t, [0, "smile"], [T_NK, "stern"]), prop: t >= T_NK ? "point" : "paper" } });
      const k = smooth((t - 15.6) / 1.6);
      for (let i = 0; i < 3; i++) P({ i: 72 + i, o: NK(i), key: `nk${i}`, at: TR(-1.6 - 0.8 * i, 0, 5 - 3.6 * k + 0.5 * i), fo: k < 1 ? { mode: "march", phase: q(((t * 1.6 + 0.3 * i) % 1), 30), expr: "stern" } : { mode: "stand", expr: "stern", prop: i === 0 ? "point" : null } });
      icon("stop", 500, 400, bubbleS("STOP!"), TR(-1.4, 2.6, 1.4), T_STOP, 1.0, 0.8, -0.05);
      break;
    }
    case 4: {
      // the fight in a cloud of dust; then two caps lying in the grass
      if (t < 20.3) {
        for (let i = 0; i < 3; i++) P({ i: 72 + i, o: NK(i), key: `nk${i}`, at: TR(1.2 + 0.5 * i, 0, 2.2 + 0.3 * i), fo: { mode: "stand", expr: "stern", tilt: 0.1 * Math.sin(t * 9 + i) } });
        P({ i: 70, o: CAPTAIN, key: "cpt", at: TR(2.2, 0, 1.0), fo: { mode: "stand", expr: "shock", tilt: -0.1 * Math.sin(t * 8) } });
        P({ i: 71, o: LIEUT, key: "lt", at: TR(2.9, 0, 1.6), fo: { mode: "stand", expr: "pained" } });
        for (let k = 0; k < 4; k++) dust(`fd${k}`, TR(1.4 + 0.5 * k, 0.6, 1.4 + 0.2 * k), 18.4 + 0.35 * k, 0.9, 2.2);
      } else {
        card(out, "capA", 300, 160, cap2("#3a6ac8"), TR(1.7, 0.06, 0.0), 0.55, 0.3, { flat: true, rot: 0.4 });
        card(out, "capB", 300, 160, cap2("#3a6ac8"), TR(2.3, 0.06, 0.5), 0.55, 0.3, { flat: true, rot: -0.3 });
      }
      break;
    }
    case 5: break; // the lone tree at sunset
    case 6: {
      helis(8); bomber(T_B52 - 1.0, 60);
      for (let k = 0; k < 3; k++) { const z = -24 + 3.2 * (t - 24.3) - 8 * k; out.cars.push({ kind: "truck", color: "#5a6248", x: DMZ[0] - 0.2, y: 0, z: Math.min(z, -3 - 7 * k), yaw: 0 }); }
      for (let i = 0; i < 10; i++) { const z = Math.min(-1 - 0.9 * (i >> 1), -30 + 3.0 * (t - 24.3) - 0.9 * (i >> 1)); P({ i: 60 + i, o: GI(i), key: `gi${i % 3}`, at: Dz(2.4 + 0.9 * (i % 2), 0, z), fo: { mode: "march", phase: q(((t * 1.8 + 0.25 * i) % 1), 30), lift: 60, expr: "stern" } }); }
      break;
    }
    case 7: {
      out.cars.push({ kind: "carrier", color: "#5a5e66", x: 0, y: 0, z: 120, yaw: 0.25 });
      break;
    }
    case 8: {
      // the engineers saw at the trunk; soldiers stand guard
      for (let i = 0; i < 2; i++) { P({ i: 90 + i, o: ENGINEER(i), key: `en${i}`, at: TR(0.9 - 1.6 * i, 0, -0.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_SAW, "grin"]), tilt: 0.06 * Math.sin(t * 14 + i) } }); card(out, `saw${i}`, 500, 200, chainsaw, TR(0.55 - 1.1 * i, 0.95, -0.55), 0.7, 0.28, { rot: i ? 0.08 : -0.08 }); }
      if (t >= T_SAW) card(out, `dust${Math.floor(t * 10) % 4}`, 300, 300, sawdust(Math.floor(t * 10) % 4), TR(0, 0.9, -0.5), 1.1, 1.1, { soft: true });
      for (let i = 0; i < 3; i++) P({ i: 60 + i, o: GI(i), key: `gi${i}`, at: TR(2.8 + 0.8 * i, 0, 1.5 + 0.6 * i), fo: { mode: "stand", expr: "stern" } });
      break;
    }
    case 9: {
      for (let i = 0; i < 4; i++) P({ i: 60 + i, o: GI(i), key: `gi${i}`, at: TR(3.5 + 0.9 * i, 0, -1.5 + 0.7 * i), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_SHOT, i % 2 ? "smile" : "relief"]) } });
      for (let k = 0; k < 4; k++) dust(`td${k}`, TR(4 + 1.6 * k, 0.4, 0.2), 38.7 + 0.1 * k, 1.2, 3.0);
      break;
    }
    case 10: {
      P({ i: 95, o: AIDE, key: "aide", at: Of(0.5, 0, 4.0), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_REGRET, "shock"]), prop: "paperUp" } });
      P({ i: 96, o: GENERAL, key: "gen", at: Of(-0.6, 0, 4.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_TWIST, "nervous"], [T_REGRET, "shock"]) } });
      icon("msg", 700, 520, message, Of(0.2, 1.55, 3.4), 42.0, 0.62, 0.46, -0.04);
      break;
    }
    case 11: {
      card(out, "chart", 1000, 700, forceChart, Of(-1.8, 3.3, 5.88), 3.4, 2.38, { yaw: Math.PI });
      P({ i: 96, o: GENERAL, key: "gen", at: Of(-0.4, 0, 4.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_SHOW, "proud"], [T_NEVER, "smile_closed"]), prop: t < T_SHOW ? "point" : null, facing: -1 } });
      if (t >= T_SHOW - 0.2) { const k = pop(t, T_SHOW - 0.2); card(out, "sof", 1000, 420, scroll("SHOW OF", "FORCE"), Of(0.2, 2.5, 3.7), 1.3 * k, 0.55 * k); }
      break;
    }
    case 12: {
      // the stump with two soldiers saluting; then the memorial in its place
      const today = t >= T_TODAY - 0.2;
      for (let i = 0; i < 2; i++) P({ i: 60 + i, o: GI(i + 3), key: `gs${i}`, at: TR(1.3 + 0.8 * i, 0, 1.2 + 0.4 * i), fo: { mode: "stand", expr: "soft", prop: "point" } });
      if (today) { const k = pop(t, T_TODAY - 0.2); card(out, "memorial", 600, 460, memorial, TR(0, 0.7 * k, 0), 1.5 * k, 1.15 * k, { yaw: Math.atan2(cam.pos.x - (DMZ[0] + TREE[0]), cam.pos.z - (DMZ[2] + TREE[2])) }); }
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void bubble; void stars; void arrowDown; void thought; void sit; void sign; void wordBurst; void stampMark; void clamp01;
  return out;
};
export { FPS };
