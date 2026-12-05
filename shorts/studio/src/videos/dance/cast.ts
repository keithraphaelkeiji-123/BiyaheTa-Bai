// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxPuff, fxBurst, fxStars, fxNote, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, h, SPOT, DOOR, HALL, COUNCIL, HILLS, CHAPEL, STAGE_Y, CRIER, cartX,
  T_STEP, T_DANCE, T_JOIN, T_HOT, T_MORE, T_DROP, T_BAN1, T_BAN2, T_STOP, T_NAME, T_STRESS, T_YAWN, T_ONE, T_ALL, T_PARTY,
} from "./story";
import { LIGHTS } from "./lights";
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
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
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
/** the wall clock's time (world.ts sets it; minutes since midnight) */

// ---------------- our cast (all original) ----------------
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"];
const TROFFEA: Outfit = { jacket: "#7a3a2a", dress: "#b8503a", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[0] };
const FOLK: Outfit[] = [
  { jacket: "#6b5a3a", pants: "#4a4a3a", boots: "#3a2a20", hat: "cap", cap: "#5a4a3a", skin: SK[1], moustache: "#4a3020" },
  { jacket: "#5a6a8a", dress: "#d9c8a8", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[0] },
  { jacket: "#8a5a3a", pants: "#3f4a3a", boots: "#3a2a20", hat: "hair", hair: "#5a3a22", skin: SK[2] },
  { jacket: "#3f6a5a", dress: "#9ab07a", pants: "#3b3f52", boots: "#3a2a20", hat: "long", hair: "#3a2a22", skin: SK[1] },
  { jacket: "#a85a3a", pants: "#2f3a52", boots: "#3a2a20", hat: "cap", cap: "#7a2a2a", skin: SK[3], build: "stout" },
  { jacket: "#6b4a6e", dress: "#c9a0b8", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[2] },
  { jacket: "#4a5a3a", pants: "#5a4a3a", boots: "#3a2a20", hat: "hair", hair: "#a87a3a", skin: SK[0] },
  { jacket: "#8a6a4a", dress: "#d9a441", pants: "#3b3f52", boots: "#3a2a20", hat: "long", hair: "#6a3a22", skin: SK[3] },
];
const DOCTOR: Outfit = { jacket: "#3a2a4a", pants: "#3a2a4a", boots: "#1f1a20", hat: "cap", cap: "#1f1a2a", moustache: "#d8d8d8", build: "stout", buttons: "#e8c45a", skin: SK[0] };
const LEADERS: Outfit[] = [
  { jacket: "#8a2a2a", pants: "#3a2a2a", boots: "#1f1a20", hat: "cap", cap: "#2a2a2a", moustache: "#5a4030", build: "stout", buttons: "#e8c45a", skin: SK[1] },
  { jacket: "#2a4a6a", pants: "#2a2a3a", boots: "#1f1a20", hat: "hair", hair: "#e8e8e8", moustache: "#e8e8e8", skin: SK[0] },
  { jacket: "#4a6a3a", pants: "#2a2a3a", boots: "#1f1a20", hat: "cap", cap: "#3a1a1a", skin: SK[2], buttons: "#e8c45a" },
];
const CRIER_O: Outfit = { jacket: "#c8323a", pants: "#f2d27a", boots: "#2a1a1a", hat: "cap", cap: "#1f2a44", moustache: "#3a2a1a", buttons: "#f2d27a", skin: SK[1] };
const tired = (o: Outfit): Outfit => ({ ...o, boots: "#efe4d0" }); // feet wrapped in cloth
const redShoes = (o: Outfit): Outfit => ({ ...o, boots: "#d42f2f" });

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll;
  out.places.push(pl);
  if (g.blob !== false) blob(out, x, y, z, sc);
};
const ex = (t: number, ...steps: [number, Expr][]): Expr => { let e = steps[0][1]; for (const [ts, x] of steps) if (t >= ts - LEAD) e = x; return e; };
const card = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
const pop = (t: number, t0: number) => (t < t0 ? 0 : t < t0 + 0.12 ? 1.25 * smooth((t - t0) / 0.12) : 1 + 0.25 * Math.max(0, 1 - (t - t0 - 0.12) / 0.12));
/** dance pose: quantized phase so crowds share canvases */
const dance = (t: number, i: number, rate = 1.9, lift = 70, expr: Expr = "grin"): FrontOpts =>
  ({ mode: "dance", phase: q(((t * rate + hh(i, 3)) % 1), 24), lift, expr, tilt: 0 });

// ---- drawings ----
const fiddle = (p: Pen) => {
  p.ell(120, 160, 70, 90, "#b5653f", 9); p.ell(120, 150, 40, 14, "#7a3a1a", 5);
  p.poly([[110, 70], [130, 70], [132, 10], [108, 10]], "#5a3a1a", 7);
  p.stroke([[20, 40], [230, 260]], 8, "#e9dcc4");
};
const flame = (p: Pen) => {
  p.poly([[150, 280], [70, 200], [90, 110], [130, 150], [150, 30], [190, 130], [220, 90], [230, 200]], "#ff8a2a", 10);
  p.poly([[150, 270], [110, 210], [125, 160], [150, 185], [165, 120], [195, 200]], "#ffd84a", 0);
  p.ell(150, 235, 26, 34, "#d42f2f", 8);
};
const banSign = (kind: number) => (p: Pen) => {
  const g = p.g;
  p.ell(200, 200, 180, 180, "#f6ecd2", 12);
  if (kind === 0) { p.ell(170, 255, 50, 38, "#1f2a44", 8, 0, 360, -20); p.stroke([[214, 245], [214, 80]], 16); p.poly([[214, 80], [284, 112], [284, 156], [214, 124]], "#1f2a44", 8); }
  else { p.ell(200, 100, 34, 34, "#ffffff", 9); p.stroke([[200, 136], [200, 240]], 16); p.stroke([[200, 160], [140, 100]], 14); p.stroke([[200, 160], [262, 110]], 14);
    p.stroke([[200, 240], [150, 300]], 14); p.stroke([[200, 240], [262, 270], [290, 230]], 14); }
  g.lineCap = "round"; g.strokeStyle = "#d42f2f"; g.lineWidth = 40; g.beginPath(); g.arc(200, 200, 160, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(87, 87); g.lineTo(313, 313); g.stroke();
};
const bandage = (p: Pen) => {
  for (const x of [70, 190]) { p.poly([[x - 40, 20], [x + 40, 20], [x + 46, 90], [x - 46, 90]], "#efe4d0", 7); for (const y of [40, 62]) p.stroke([[x - 40, y], [x + 40, y + 8]], 4, "#bfb4a0"); p.ell(x + 10, 50, 10, 8, "#c8323a", 0); }
};
const scroll = (p: Pen) => {
  const g = p.g;
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  g.fillStyle = "#3a2410"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "bold 80px sans-serif"; g.fillText("MASS PSYCHOGENIC", 500, 150);
  g.font = "bold 110px sans-serif"; g.fillText("ILLNESS", 500, 285);
};
const confetti = (k: number) => (p: Pen) => { p.poly([[10, 10], [54, 16], [50, 40], [6, 34]], ["#d42f2f", "#f2c64a", "#3a8ad0", "#5ab04a", "#e06ab0"][k % 5], 4); };
const leaf = (p: Pen) => { p.ell(64, 64, 50, 26, "#c8782a", 6, 0, 360, -30); p.stroke([[24, 88], [104, 40]], 5, "#7a4a1a"); };
const zap = (p: Pen) => { const g = p.g; g.strokeStyle = "#ffb04a"; g.lineCap = "round";
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.lineWidth = 14; g.beginPath(); g.moveTo(150 + 70 * Math.cos(a), 150 + 70 * Math.sin(a)); g.lineTo(150 + 130 * Math.cos(a), 150 + 130 * Math.sin(a)); g.stroke(); } };
const notes = (out: Stage, t: number, at: V3, k: number) => {
  const u = q(((t * 0.6 + k * 0.37) % 1), 20);
  card(out, `note${k % 2}`, 220, 240, (p) => fxNote(p, k % 2, "#2a2a44"), [at[0] + 0.3 * Math.sin(u * 6 + k), at[1] + 0.4 + 1.4 * u, at[2]], 0.32, 0.35);
};

// ---- crowd layout: a fixed scatter over the street, sorted by distance from her spot ----
const CROWD: V3[] = (() => {
  const pts: V3[] = [];
  for (let i = 0; i < 160; i++) {
    const x = -34 + 62 * hh(i, 1), z = -4.4 + 8.8 * hh(i, 2);
    if (Math.hypot(x - SPOT[0], z - SPOT[2]) < 0.9) continue;
    if (pts.every((p) => Math.hypot(p[0] - x, p[2] - z) > 0.85)) pts.push([x, 0, z]);
  }
  return pts.sort((a, b) => Math.hypot(a[0] - SPOT[0], a[2] - SPOT[2]) - Math.hypot(b[0] - SPOT[0], b[2] - SPOT[2]));
})();
const crowd = (cam: CamInfo, out: Stage, t: number, n: number, opts: (i: number) => FrontOpts = (i) => dance(t, i)) => {
  for (let i = 0; i < Math.min(n, CROWD.length); i++) {
    const o = FOLK[i % FOLK.length];
    put(cam, out, t, { i: 100 + i, o, key: `folk${i % FOLK.length}`, at: CROWD[i], fo: opts(i) });
  }
};
const ROW = (i: number): V3 => [-6 + i * 1.9, 0, (i % 2) * 0.5];

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const trof = (at: V3, fo: FrontOpts, o = TROFFEA) => P({ i: 1, o, key: o === TROFFEA ? "trof" : "trofX", at, fo });
  switch (id) {
    case 1: {
      for (let k = 0; k < 4; k++) {
        const x = [-6, 14, -14, 22][k] + (k % 2 ? -1 : 1) * 0.9 * t, z = [-3.6, 3.2, 2.6, -2.8][k];
        P({ i: 40 + k, o: FOLK[k + 1], key: `folk${k + 1}`, at: [x, 0, z], fo: { mode: "stroll", phase: q(((t * 1.5 + k * 0.3) % 1), 24), expr: t > T_DANCE + 0.4 ? "shock" : "neutral", lift: 40 } });
      }
      if (t >= T_STEP) {
        const u = smooth((t - T_STEP) / 1.4), at: V3 = [DOOR[0] + (SPOT[0] - DOOR[0]) * u, 0, DOOR[2] - 0.3 + (SPOT[2] - DOOR[2] + 0.3) * u];
        trof(at, t < T_DANCE ? { mode: u < 1 ? "stroll" : "stand", phase: q(((t * 1.5) % 1), 24), expr: "neutral", lift: 40 } : dance(t, 1, 2.0, 80, "neutral"));
      }
      break;
    }
    case 2: trof(SPOT, dance(t, 1, 1.5, 55, ex(t, [0, "tired"], [9.2, "neutral"]))); break;
    case 3: {
      trof(SPOT, dance(t, 1, 1.9, 70, "neutral"));
      const n = Math.floor(clamp01((t - T_JOIN) / 3.6) * 34);
      crowd(cam, out, t, n, (i) => dance(t, i, 1.7 + 0.4 * hh(i, 5), 60 + 30 * hh(i, 6), (["neutral", "dazed", "tired", "neutral"] as Expr[])[i % 4]));
      break;
    }
    case 4: case 5: {
      LEADERS.forEach((o, k) => P({ i: 60 + k, o, key: `lead${k}`, at: h(COUNCIL, -2 + k * 2, 0, 2.05), blob: false,
        fo: { mode: "stand", expr: id === 5 ? "shock" : ex(t, [0, "nervous"], [T_HOT, "stern"]) } }));
      const more = id === 5 && t >= T_MORE - LEAD;
      P({ i: 70, o: DOCTOR, key: "doc", at: h(COUNCIL, 0.75, 0, 0.6), fo: more ? { ...dance(t, 70, 2.4, 50, "laugh") } :
        { mode: "stand", expr: ex(t, [0, "proud"], [18.5, "stern"], [T_HOT, "grin"]), prop: t > 18.3 ? "paperUp" : null } });
      if (id === 4 && t > T_HOT) { const k = pop(t, T_HOT); card(out, "flame", 300, 300, flame, h(COUNCIL, 1.75, 1.9, 0.5), 0.8 * k, 0.8 * k); }
      if (more) { const u = clamp01((t - T_MORE) / 0.5); if (u < 1) card(out, `burst${q(u, 30)}`, 500, 500, (p) => fxBurst(p, q(u, 30)), h(COUNCIL, 0.75, 1.5, 0.75), 2.6, 2.6); }
      break;
    }
    case 6: {
      const H = (x: number, y: number, z: number) => h(HALL, x, y, z);
      const mus: [number, string][] = [[0.9, "fiddle"], [1.9, "drum"], [2.9, "pipe"]];
      mus.forEach(([x, kind], k) => {
        const at = H(x, STAGE_Y, 3.4);
        P({ i: 80 + k, o: FOLK[(k * 3) % 8], key: `folk${(k * 3) % 8}`, at, fo: { mode: "stand", expr: "grin", prop: kind === "drum" ? "basket" : "cup", tilt: 3 * Math.sin(t * 8 + k) } });
        if (kind === "fiddle") card(out, "fiddle", 250, 280, fiddle, [at[0] + 0.3, at[1] + 1.25, at[2] - 0.15], 0.55, 0.6, { rot: 0.5 });
        if (kind === "drum") card(out, "drum", 260, 240, fxDrum, [at[0], at[1] + 0.95, at[2] - 0.2], 0.6, 0.55);
        notes(out, t, [at[0], at[1] + 1.6, at[2] - 0.2], k);
      });
      for (let k = 0; k < 2; k++) P({ i: 85 + k, o: FOLK[k * 2 + 3], key: `folk${k * 2 + 3}`, at: H(-1.4 - k * 1.5, STAGE_Y, 3.1), fo: dance(t, 85 + k, 2.2, 70, "grin") });
      for (let k = 0; k < 12; k++) P({ i: 120 + k, o: FOLK[k % 8], key: `folk${k % 8}`, at: H(-5 + 10 * hh(k, 7), 0, -4.2 + 5.2 * hh(k, 8)), fo: dance(t, 120 + k, 1.8, 60, (["tired", "neutral", "dazed"] as Expr[])[k % 3]) });
      break;
    }
    case 7: {
      const n = 34 + Math.floor(clamp01((t - 27.8) / 4.6) * (CROWD.length - 34));
      trof(SPOT, dance(t, 1, 1.8, 60, "tired"));
      crowd(cam, out, t, n, (i) => dance(t, i, 1.6 + 0.5 * hh(i, 5), 55 + 30 * hh(i, 6), (["tired", "dazed", "neutral", "pained"] as Expr[])[i % 4]));
      break;
    }
    case 8: {
      const feet = t < 34.6;
      if (feet) {
        trof(SPOT, dance(t, 1, 1.2, 40, "pained"), tired(TROFFEA));
        card(out, "bandage", 260, 110, bandage, [SPOT[0], 0.12, SPOT[2] - 0.05], 0.5, 0.21);
      } else {
        const spots: V3[] = [[SPOT[0], 0, SPOT[2]], [SPOT[0] - 1.4, 0, SPOT[2] + 0.9], [SPOT[0] + 1.3, 0, SPOT[2] + 1.2], [SPOT[0] - 0.6, 0, SPOT[2] + 2.4], [SPOT[0] + 1.0, 0, SPOT[2] - 0.4]];
        spots.forEach((at, k) => {
          const o = k === 0 ? tired(TROFFEA) : tired(FOLK[k]);
          if (k === 4 && t >= T_DROP - LEAD) {
            P({ i: 90 + k, o, key: `tfolk${k}`, at, fo: { mode: "sit", expr: "dazed" } });
            const u = q(((t - T_DROP) * 0.8) % 1, 24);
            card(out, `stars${u}`, 420, 220, (p) => fxStars(p, u), [at[0], 1.15, at[2]], 0.8, 0.42);
            if (t < T_DROP + 0.5) { const v = (t - T_DROP) / 0.5; card(out, `puff${q(v, 30)}`, 300, 300, (p) => fxPuff(p, q(v, 30)), [at[0], 0.3, at[2] - 0.2], 1.4, 1.4, { soft: true }); }
          } else P({ i: k === 0 ? 1 : 90 + k, o, key: k === 0 ? "trofT" : `tfolk${k}`, at, fo: dance(t, 90 + k, 1.1, 35, (["pained", "tired", "pained", "tired", "dazed"] as Expr[])[k]) });
        });
      }
      break;
    }
    case 9: {
      P({ i: 75, o: CRIER_O, key: "crier", at: CRIER, blob: false, fo: { mode: "stand", expr: ex(t, [0, "stern"], [T_BAN1, "proud"]), prop: "paperUp" } });
      if (t >= T_BAN1) { const k = pop(t, T_BAN1); card(out, "ban0", 400, 400, banSign(0), [CRIER[0] + 1.25, 2.95, CRIER[2] + 0.4], 1.1 * k, 1.1 * k); }
      if (t >= T_BAN2) { const k = pop(t, T_BAN2); card(out, "ban1", 400, 400, banSign(1), [CRIER[0] - 1.25, 2.95, CRIER[2] + 0.4], 1.1 * k, 1.1 * k); }
      const playing = t < T_BAN1;
      P({ i: 81, o: FOLK[0], key: "folk0", at: [-1.2, 0, -2.2], fo: { mode: "stand", expr: playing ? "grin" : "sad", prop: playing ? "cup" : null } });
      if (playing) { card(out, "fiddle", 250, 280, fiddle, [-0.9, 1.25, -2.35], 0.55, 0.6, { rot: 0.5 }); notes(out, t, [-1.2, 1.6, -2.4], 0); }
      else card(out, "fiddle", 250, 280, fiddle, [-0.8, 0.15, -2.0], 0.55, 0.6, { flat: true, rot: 1.2 });
      const stopped = t >= T_BAN2;
      for (let k = 0; k < 8; k++) {
        const at: V3 = [3.5 + 9 * hh(k, 11), 0, -1.2 + 4.8 * hh(k, 12)];
        P({ i: 130 + k, o: FOLK[(k + 2) % 8], key: `folk${(k + 2) % 8}`, at, fo: stopped ? { mode: "stand", expr: (["tired", "nervous", "sad"] as Expr[])[k % 3] } : dance(t, 130 + k, 1.6, 55, "tired") });
      }
      break;
    }
    case 10: {
      const x = cartX(t);
      if (t < 46.3) {
        for (let k = 0; k < 3; k++) P({ i: 140 + k, o: FOLK[k * 2 + 1], key: `folk${k * 2 + 1}`, at: h(HILLS, x - 1.0 + k * 0.9, 0.62, -0.2 + 0.35 * (k % 2)), blob: false,
          fo: { mode: "sit", expr: (["tired", "dazed", "sad"] as Expr[])[k], tilt: 4 * Math.sin(t * 5 + k) } });
        P({ i: 145, o: FOLK[4], key: "folk4", at: h(HILLS, x + 3.9, 0, 0), fo: { mode: "march", phase: q(((t * 1.2) % 1), 24), lift: 50, expr: "stern", tilt: -6 } });
      } else {
        for (let k = 0; k < 3; k++) {
          const at = h(HILLS, CHAPEL[0] - 1.25 + k * 1.0, 0, CHAPEL[2] - 3.3 + 0.25 * (k % 2));
          P({ i: 140 + k, o: redShoes(FOLK[k * 2 + 1]), key: `red${k}`, at, fo: { mode: "stand", expr: ex(t, [0, "dazed"], [47.6, "soft"]) } });
          const u = q(((t * 0.7 + k * 0.3) % 1), 20);
          if (t > 47.1) card(out, `sparkle${u}`, 420, 220, (p) => fxStars(p, u), [at[0], 0.16, at[2] - 0.1], 0.36, 0.19);
        }
      }
      break;
    }
    case 11: {
      for (let k = 0; k < 9; k++) {
        const at: V3 = [-5 + 9 * hh(k, 21), 0, -3.8 + 7.6 * hh(k, 22)];
        const moving = t < T_STOP - 0.2;
        P({ i: 150 + k, o: FOLK[k % 8], key: `folk${k % 8}`, at, fo: moving ? dance(t, 150 + k, 0.9, 25, "tired") : { mode: "stand", expr: ex(t, [0, "dazed"], [T_STOP + 0.6 + 0.1 * k, "neutral"]) } });
      }
      const u = q(((t - 48) * 0.35) % 1, 30);
      card(out, `leaf${u}`, 128, 128, leaf, [6 - 4 * u, 3.2 - 3.0 * u, 0.3 + 0.6 * Math.sin(u * 9)], 0.22, 0.22, { rot: u * 7 });
      break;
    }
    case 12: {
      P({ i: 160, o: FOLK[1], key: "folk1", at: [0, 0, 0], fo: { mode: "stand", expr: ex(t, [0, "tired"], [T_NAME + 0.5, "sad"]) } });
      if (t >= T_NAME) { const k = pop(t, T_NAME); card(out, "scroll", 1000, 420, scroll, [0, 2.78, 0], 1.6 * k, 0.67 * k); }
      break;
    }
    case 13: case 14: {
      for (let i = 0; i < 7; i++) {
        const at = ROW(i), o = FOLK[i % 8];
        let fo: FrontOpts;
        if (id === 13) {
          const hit = T_STRESS + 0.28 * i, yawn = T_YAWN - 0.15 + 0.12 * i;
          const e: Expr = t >= yawn && t < yawn + 0.9 ? "yawn" : t >= hit ? "nervous" : (i % 2 ? "sad" : "tired");
          fo = { mode: "stand", expr: e };
          if (t >= hit && t < hit + 0.45) { const u = (t - hit) / 0.45; card(out, `zap${q(u, 10)}`, 300, 300, zap, [at[0], 2.55, at[2]], 0.9 * (0.6 + u), 0.9 * (0.6 + u), { soft: true }); }
        } else {
          const start = i === 3 ? T_ONE : T_ALL + 0.16 * Math.abs(i - 3);
          fo = t >= start ? dance(t, 170 + i, 1.8, 60, i === 3 ? "dazed" : "nervous") : { mode: "stand", expr: i === 3 ? "tired" : t > T_ONE + 0.3 ? "shock" : "tired" };
        }
        P({ i: 170 + i, o, key: `folk${i % 8}`, at, fo });
      }
      break;
    }
    case 15: {
      const H = (x: number, y: number, z: number) => h(HALL, x, y, z);
      P({ i: 70, o: DOCTOR, key: "doc", at: H(0, STAGE_Y, 3.2), fo: dance(t, 70, 2.2, 60, ex(t, [0, "grin"], [T_PARTY, "laugh"])) });
      for (const [x, k] of [[2.0, 0], [3.0, 1]] as const) {
        const at = H(x, STAGE_Y, 3.5);
        P({ i: 80 + k, o: FOLK[(k * 3) % 8], key: `folk${(k * 3) % 8}`, at, fo: { mode: "stand", expr: "grin", prop: k ? "basket" : "cup", tilt: 3 * Math.sin(t * 8 + k) } });
        if (k === 0) card(out, "fiddle", 250, 280, fiddle, [at[0] + 0.3, at[1] + 1.25, at[2] - 0.15], 0.55, 0.6, { rot: 0.5 }); else card(out, "drum", 260, 240, fxDrum, [at[0], at[1] + 0.95, at[2] - 0.2], 0.6, 0.55);
        notes(out, t, [at[0], at[1] + 1.6, at[2] - 0.2], k);
      }
      for (let k = 0; k < 16; k++) P({ i: 120 + k, o: FOLK[k % 8], key: `folk${k % 8}`, at: H(-5.5 + 11 * hh(k, 7), 0, -4.5 + 5.6 * hh(k, 8)), fo: dance(t, 120 + k, 2.0, 70, (["grin", "laugh", "dazed", "tired"] as Expr[])[k % 4]) });
      const burst = t >= T_PARTY + 0.3;
      for (let k = 0; k < (burst ? 46 : 10); k++) {
        const u = ((t * (0.25 + 0.15 * hh(k, 31)) + hh(k, 32)) % 1);
        card(out, `conf${k % 5}`, 64, 48, confetti(k), H(-5 + 10 * hh(k, 33) + 0.3 * Math.sin(u * 8 + k), 4.0 - 3.9 * u, -3.5 + 6 * hh(k, 34)), 0.14, 0.1, { rot: u * 9 + k });
      }
      if (burst && t < T_PARTY + 0.9) { const v = (t - T_PARTY - 0.3) / 0.6; card(out, `burst${q(v, 30)}`, 500, 500, (p) => fxBurst(p, q(v, 30), "#ffe27a"), H(0, 2.6, 2.6), 3.2, 3.2); }
      break;
    }
  }
  void bodySide; void LIGHTS; void CARD_K; void T_HOT;
  return out;
};
export { FPS };
