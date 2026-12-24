// The Will That Started a Baby Race: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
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
  d < 2.1 ? [1200, 2000, 2] : d < 3.2 ? [720, 1200, 1.2] : d < 6.5 ? [480, 800, 0.8] : d < 16 ? [240, 400, 0.4] : [150, 250, 0.25];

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

export type { Kind } from "./world_sets";
import type { Kind } from "./world_sets";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number; lights?: boolean };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  if (!g.o || !g.o.jacket || !g.o.pants) throw new Error("bad outfit " + g.key + " " + JSON.stringify(g.o));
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
const { Rm, at3, SHOP, STEP } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#c98d62", "#e8b88e"];
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = (seed: number, a: number, c = "200,196,190") => (p: Pen) => {
  const g = p.g;
  for (let i = 0; i < 7; i++) { const x = 200 + 95 * Math.sin(seed * 3 + i * 1.9), y = 150 + 50 * Math.cos(seed * 2 + i * 2.3), r = 70 + 30 * Math.sin(i * 1.3 + seed);
    g.fillStyle = `rgba(${c},${(a * (0.55 + 0.1 * (i % 3))).toFixed(3)})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 7); g.fill(); }
};
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };
const mark = (ch: string, c = "#ffd84a") => (p: Pen) => { const g = p.g; g.font = "bold 190px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 32; g.strokeText(ch, 110, 116); g.fillStyle = c; g.fillText(ch, 110, 116); };
const burst = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 4, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,240,.7)"); gr.addColorStop(1, "rgba(255,255,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const dotB = (p: Pen) => p.ell(50, 50, 38, 36, "#ffffff", 9);

// ---------------- our cast (all original designs) ----------------
const MIL: Outfit = { jacket: "#3a4660", pants: "#3a4660", boots: "#1a1620", hat: "hair", hair: "#c8c4cc", moustache: "#c8c4cc", buttons: "#f0c040", skin: SK[0], build: "stout" };
const MILH: Outfit = { ...MIL, hat: "fedora", cap: "#5a4a4a" };
/** the three lawyers: tall blue, stout brown, green with a beard */
const LAW: Outfit[] = [{ jacket: "#3f6aa0", pants: "#33507a", boots: "#1a1620", hat: "hair", hair: "#5a3424", moustache: "#5a3424", buttons: "#ffe8b0", skin: SK[1] }, { jacket: "#a05a3a", pants: "#7a4430", boots: "#1a1620", hat: "fedora", cap: "#7a4430", hair: "#c8783c", buttons: "#ffe8b0", skin: SK[0], build: "stout" }, { jacket: "#4a8060", pants: "#386048", boots: "#1a1620", hat: "hair", hair: "#3a3036", beard: "#3a3036", buttons: "#ffe8b0", skin: SK[3] }];
const CLERK: Outfit = { jacket: "#6a5a80", pants: "#4a4058", boots: "#1a1620", hat: "hair", hair: "#3a2a22", buttons: "#ffe8b0", skin: SK[3] };
const PRIM = (v: number): Outfit => ({ jacket: ["#3e3c4a", "#54505e"][v % 2], pants: ["#3e3c4a", "#54505e"][v % 2], boots: "#1a1620", hat: v % 2 ? "hair" : "tophat", hair: ["#d8d0cc", "#6a4a34"][v % 2], beard: v % 2 ? undefined : "#d8d0cc", buttons: "#d8d8e0", skin: SK[v % 2] });
const REV = (v: number): Outfit => ({ jacket: "#33303e", pants: "#33303e", boots: "#1a1620", hat: "hair", hair: ["#e0d8d4", "#7a4a30", "#3a2a2a"][v % 3], buttons: "#33303e", skin: SK[v % 4], build: v === 1 ? "stout" : "adult", beard: v === 2 ? "#3a2a2a" : undefined });
const JUD = (v: number): Outfit => ({ jacket: "#8a2c34", pants: "#8a2c34", boots: "#1a1620", hat: "hair", hair: ["#e8e4e4", "#c8c0c0", "#a89890"][v % 3], moustache: v === 1 ? "#c8c0c0" : undefined, buttons: "#fffaf0", sash: "#f4ecd8", skin: SK[v % 4], build: v === 1 ? "stout" : "adult" });
const MC = ["#e0705a", "#4a94b0", "#8a68b0", "#5aa070"];
/** the mothers */
const MUM = (v: number): Outfit => ({ jacket: MC[v % 4], pants: "#5a4a50", boots: "#2a2230", dress: MC[v % 4], hat: ["long", "ladyhat", "long", "mobcap"][v % 4], cap: ["#f0c040", "#f0c040", "#fff6dc", "#fffaf0"][v % 4], hair: ["#7a4430", "#3a2a2a", "#d89a48", "#a0583a"][v % 4], buttons: "#fff6dc", skin: SK[v % 4] });
const DAD: Outfit = { jacket: "#8a7a5c", pants: "#5a5a68", boots: "#2a2230", hat: "cap", cap: "#6a6a72", hair: "#5a3424", buttons: "#d8c8a0", skin: SK[1] };
const FOLK = (v: number): Outfit => v % 2 ? { jacket: MC[v % 4], pants: "#4a4a5c", boots: "#2a2230", dress: ["#c8885a", "#6a88a8", "#a87888"][v % 3], hat: "ladyhat", cap: ["#7a4a5c", "#3f5a7a", "#5a7a5a"][v % 3], hair: ["#5a3424", "#c8783c", "#3a2a2a"][v % 3], skin: SK[v % 4] } : { jacket: ["#7a6a5a", "#5a6a80", "#6a7a5c"][v % 3], pants: "#4a4a58", boots: "#1a1620", hat: v % 4 ? "fedora" : "cap", cap: ["#5a4a40", "#4a5468", "#8a7a5a"][v % 3], hair: "#5a3a28", moustache: v % 3 === 0 ? "#5a3a28" : undefined, buttons: "#e8dcc0", skin: SK[(v + 1) % 4] };
const GREYF = (v: number): Outfit => ({ jacket: ["#7a7472", "#6a7078", "#847c6e"][v % 3], pants: "#54525e", boots: "#2a2230", hat: v % 3 === 1 ? "fedora" : "cap", cap: ["#5e5a60", "#6e685e", "#525a62"][v % 3], hair: "#5a4a44", buttons: "#a8a4a0", skin: SK[v % 4] });
const BOY: Outfit = { jacket: "#e0a040", pants: "#5a6a84", boots: "#4a3028", hat: "cap", cap: "#c2503e", hair: "#a0583a", buttons: "#fff6dc", skin: SK[0], build: "kid" };
const KIDS = (v: number): Outfit => ({ jacket: ["#c89a5c", "#7a9ab0", "#b07a7a", "#8aa07a"][v % 4], pants: "#6a6470", boots: "#4a3a38", hat: "hair", hair: ["#a0583a", "#5a3424", "#d89a48", "#3a2a2a"][v % 4], buttons: "#f0e4cc", skin: SK[v % 4], build: "kid" });
const TAN: Outfit = { jacket: "#fffaf0", pants: "#e8d8b0", boots: "#a8703c", hat: "fedora", cap: "#f4e4b8", hair: "#3a2a2a", buttons: "#d8a040", skin: SK[2] };

// ---- babies: eyes 0 awake, 1 asleep, 2 crying, 3 laughing, 4 shocked ----
const BC = ["#f2a0a8", "#90c4e4", "#f4d070", "#a8d49a", "#c8a8e0", "#f8b078"];
const bFace = (p: Pen, x: number, y: number, s: number, e: number, sk = SK[0], hair = "#a0683c") => { const g = p.g; g.save(); g.translate(x, y); g.scale(s, s);
  for (const d of [-1, 1]) p.ell(d * 76, 8, 16, 20, sk, 8); p.ell(0, 0, 80, 74, sk, 9); p.g.fillStyle = "rgba(240,120,110,.42)"; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 48, 26, 17, 11, 0, 0, 7); g.fill(); }
  p.stroke([[-6, -74], [2, -98], [20, -96], [18, -82]], 10, INKC); p.stroke([[-6, -74], [2, -96], [18, -94]], 4, hair);
  for (const d of [-1, 1]) { const X = d * 30; if (e === 1) p.arc(X, 0, 14, 10, 10, 170, 8, INKC); else if (e === 3) p.arc(X, 8, 14, 14, 190, 350, 8, INKC); else if (e === 2) p.stroke(d < 0 ? [[X - 14, -10], [X + 10, 0], [X - 14, 10]] : [[X + 14, -10], [X - 10, 0], [X + 14, 10]], 8, INKC); else if (e === 4) { p.ell(X, 0, 18, 21, "#ffffff", 6); p.ell(X, 0, 7, 8, INKC, 0); } else { p.ell(X, 2, 12, 15, INKC, 0); p.ell(X + 4, -4, 4, 5, "#ffffff", 0); } }
  if (e === 1) p.arc(0, 24, 10, 7, 10, 170, 7, INKC); else if (e === 2) { p.ell(0, 38, 30, 25, "#8a2c3c", 8); p.ell(0, 50, 17, 10, "#f08a8a", 0); } else if (e === 3) { p.ell(0, 24, 32, 28, "#8a2c3c", 8, 0, 180); p.stroke([[-32, 24], [32, 24]], 8, INKC); } else if (e === 4) p.ell(0, 38, 13, 16, "#8a2c3c", 7); else p.arc(0, 18, 26, 18, 15, 165, 8, INKC); g.restore(); };
/** a swaddled baby, 240 x 330 */
const swad = (e: number, c: string, v = 0) => (p: Pen) => { p.poly([[42, 120], [198, 120], [214, 220], [176, 300], [120, 318], [64, 300], [26, 220]], c, 11); p.stroke([[48, 176], [190, 262]], 9, mix(c, INKC, 0.45)); p.stroke([[194, 172], [98, 236]], 9, mix(c, INKC, 0.45)); p.ell(120, 104, 100, 94, c, 11); bFace(p, 120, 110, 0.92, e, SK[v % 4], ["#a0683c", "#4a3028", "#d8a048"][v % 3]); };
/** a baby sitting on the floor, 260 x 330; ar 0..1 lifts the arms */
const sitB = (e: number, c: string, ar: number, v = 0) => (p: Pen) => { const sk = SK[v % 4]; for (const d of [-1, 1]) { p.band([[130 + d * 34, 278], [130 + d * 92, 290]], sk, 42, 9, "round"); p.ell(130 + d * 104, 284, 18, 24, sk, 8); } p.poly([[84, 176], [176, 176], [196, 250], [186, 306], [74, 306], [64, 250]], c, 11); for (const d of [-1, 1]) p.band([[130 + d * 46, 196], [130 + d * (84 + 10 * ar), 232 - 78 * ar], [130 + d * (84 + 18 * ar), 256 - 140 * ar]], c, 30, 8, "round"); for (const d of [-1, 1]) p.ell(130 + d * (84 + 18 * ar), 260 - 150 * ar, 17, 17, sk, 8); p.poly([[92, 180], [168, 180], [156, 214], [104, 214]], "#ffffff", 7); bFace(p, 130, 104, 1, e, sk, ["#a0683c", "#4a3028", "#d8a048"][v % 3]); };

// ---- storks (side views face right) ----
const BILL = "#f0803c", LEGC = "#e8683c", WH = "#fffdf6", WBL = "#34303e";
const sHead = (p: Pen, x: number, y: number, e: number, hat = 0) => { p.poly([[x + 22, y - 12], [x + 150, y + 16], [x + 24, y + 18]], BILL, 9); p.stroke([[x + 26, y + 4], [x + 116, y + 12]], 5, INKC); p.ell(x, y, 40, 35, WH, 9); if (e === 1) { p.ell(x + 10, y - 6, 15, 16, "#ffffff", 5); p.ell(x + 15, y - 5, 7, 8, INKC, 0); p.stroke([[x - 6, y - 30], [x + 32, y - 16]], 10, INKC); } else if (e === 2) p.arc(x + 10, y - 2, 13, 11, 190, 350, 8, INKC); else if (e === 3) { p.ell(x + 10, y - 8, 20, 22, "#ffffff", 6); p.ell(x + 13, y - 7, 6, 7, INKC, 0); } else { p.ell(x + 10, y - 6, 14, 15, "#ffffff", 5); p.ell(x + 15, y - 5, 8, 9, INKC, 0); }
  if (hat) { const c = ["", "#c2402e", "#3f6aa0", "#4a8a5a", "#e8b040"][hat]; p.poly([[x - 40, y - 22], [x - 32, y - 56], [x + 4, y - 66], [x + 34, y - 42], [x + 34, y - 26]], c, 9); p.poly([[x + 20, y - 38], [x + 74, y - 26], [x + 30, y - 22]], c, 8); } };
const bundle = (p: Pen, x: number, y: number, s: number, e: number, c: string, v: number, rot = 0) => { const g = p.g; g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); p.poly([[0, 0], [-26, 40], [26, 40]], c, 10); p.ell(0, 122, 96, 92, c, 11); p.stroke([[-62, 70], [-20, 40]], 7, mix(c, INKC, 0.4)); bFace(p, 0, 118, 0.7, e, SK[v % 4]); g.restore(); };
/** flying with a baby, 760 x 620 */
const sFly = (ph: number, e: number, c: string, be: number, v = 0, hat = 0) => (p: Pen) => { const w = Math.sin(ph * 6.283);
  for (const d of [0, 16]) p.stroke([[170, 300 + d], [30, 330 + d + 8 * w]], 17, INKC); for (const d of [0, 16]) p.stroke([[170, 300 + d], [30, 330 + d + 8 * w]], 8, LEGC);
  const wing = (dx: number, dark: boolean) => { const Y = (y: number) => 260 - (260 - y) * w * 1.0; p.poly([[250 + dx, 262], [390 + dx, 262], [360 + dx, Y(150)], [300 + dx, Y(70)], [215 + dx, Y(20)], [170 + dx, Y(60)], [205 + dx, Y(150)]], dark ? "#dcd4d8" : WH, 10); p.poly([[300 + dx, Y(70)], [215 + dx, Y(20)], [170 + dx, Y(60)], [186 + dx, Y(104)], [226 + dx, Y(92)], [250 + dx, Y(124)], [292 + dx, Y(114)]], WBL, 8); };
  wing(26, true); p.poly([[180, 262], [120, 288], [130, 316], [200, 316]], WBL, 9); p.poly([[360, 236], [470, 196], [560, 208], [560, 246], [470, 252], [380, 304]], WH, 10); p.ell(290, 282, 128, 60, WH, 10); p.ell(400, 262, 44, 40, WH, 0); bundle(p, 690, 236, 1, be, c, v, 0.1 * Math.cos(ph * 6.283)); sHead(p, 566, 220, e, hat); wing(0, false); };
/** running like a racehorse, 640 x 820, soles near y 800; n = the number on its cloth */
const sRun = (ph: number, e: number, n: number, c: string, be: number, v = 0) => (p: Pen) => { const w = ph * 6.283, bob = 10 * Math.cos(2 * w);
  const leg = (o: number, back: boolean) => { const a = Math.sin(w + o), l = Math.max(0, Math.cos(w + o)), hx = 250, hy = 470 + bob, kx = hx + 78 * a + 16, ky = hy + 150 - 34 * l, fx = kx - 34 + 74 * a - 60 * l, fy = Math.min(790, ky + 176 - 104 * l); for (const [W2, cc] of [[27, INKC], [14, back ? "#c0522c" : LEGC]] as const) { p.stroke([[hx, hy], [kx, ky], [fx, fy]], W2, cc); p.stroke([[fx - 16, fy + 4], [fx + 44, fy + 6]], W2 * 0.86, cc); } };
  leg(Math.PI, true); p.poly([[110, 396 + bob], [40, 420 + bob], [52, 452 + bob], [140, 450 + bob]], WBL, 9); p.poly([[330, 380 + bob], [372, 300 + bob], [392, 210 + bob], [446, 196 + bob], [452, 300 + bob], [410, 420 + bob]], WH, 10); p.ell(240, 412 + bob, 142, 84, WH, 11); p.ell(352, 380 + bob, 46, 52, WH, 0);
  p.poly([[150, 352 + bob], [290, 336 + bob], [308, 440 + bob], [160, 458 + bob]], ["#c2402e", "#3f6aa0", "#4a8a5a", "#e8b040"][n % 4], 9); p.ell(226, 398 + bob, 42, 40, "#fffaf0", 6); label(p, String(n), 226, 400 + bob, 60, INKC, "sans-serif", 60);
  leg(0, false); if (be >= 0) bundle(p, 544, 214 + bob, 0.86, be, c, v, 0.12 * Math.sin(w)); sHead(p, 420, 196 + bob, e, (n % 4) + 1); };
/** head on, wings beating, a baby in the bill, 1000 x 760 */
const sFront = (ph: number, e: number, c: string, be: number, v = 0) => (p: Pen) => { const w = Math.sin(ph * 6.283), Y = (x: number, y: number) => y - w * 0.46 * x;
  for (const d of [-1, 1]) { const X = (x: number) => 500 + d * x, M = (L: P2[]): P2[] => L.map(([x, y]) => [X(x), Y(x, y)]); p.poly(M([[40, 300], [170, 232], [330, 214], [470, 250], [440, 320], [380, 352], [300, 372], [200, 380], [60, 396]]), WH, 12); p.poly(M([[330, 214], [470, 250], [440, 320], [380, 352], [300, 372], [286, 300]]), WBL, 9); for (const [x, y] of [[392, 330], [440, 296]]) p.stroke(M([[320, 270], [x, y]]), 6, "#6a6478"); }
  for (const d of [-1, 1]) { p.stroke([[500 + d * 26, 420], [500 + d * 34, 520]], 20, INKC); p.stroke([[500 + d * 26, 420], [500 + d * 34, 520]], 9, LEGC); } p.ell(500, 350, 98, 104, WH, 12); p.ell(500, 230, 70, 66, WH, 12); for (const d of [-1, 1]) { p.ell(500 + d * 36, 214, 22, 25, "#ffffff", 6); p.ell(500 + d * 32, 218, 10, 12, INKC, 0); if (e === 1) p.stroke([[500 + d * 64, 178], [500 + d * 14, 198]], 13, INKC); } bundle(p, 500, 372, 1.25, be, c, v, 0.1 * Math.cos(ph * 6.283)); p.poly([[470, 246], [530, 246], [510, 396], [490, 396]], BILL, 10); p.stroke([[500, 262], [500, 380]], 5, INKC); };
/** far off: a small dark-tipped bird with a bundle, 260 x 150 */
const sFar = (ph: number, c: string) => (p: Pen) => { const w = Math.sin(ph * 6.283) * 44; p.poly([[90, 78], [130, 78], [104, 78 - w], [62, 70 - w * 1.2]], "#fffdf6", 7); p.stroke([[40, 88], [10, 94]], 8, LEGC); p.ell(110, 84, 48, 18, "#fffdf6", 7); p.stroke([[150, 78], [196, 66]], 15, INKC); p.stroke([[150, 78], [196, 66]], 8, "#fffdf6"); p.stroke([[198, 66], [232, 74]], 9, BILL); p.ell(230, 104, 19, 24, c, 7); };

// ---- horses and a jockey, 900 x 760, hooves near y 740 ----
const horse = (ph: number, coat: string, mane: string, silk: string) => (p: Pen) => { const w = ph * 6.283, bob = 12 * Math.sin(w * 1 + 1); const leg = (x: number, y: number, o: number, c: string, f: number) => { const a = 0.95 * Math.sin(w + o), k = Math.max(0, Math.cos(w + o)) * 1.3, kx = x + 120 * Math.sin(a), ky = y + 120 * Math.cos(a), b = f > 0 ? a - k : a + k * 0.7 - 0.25, fx = kx + 126 * Math.sin(b), fy = ky + 126 * Math.cos(b); p.band([[x, y], [kx, ky], [fx, fy]], c, 38, 9, "round"); p.ell(fx + 6, fy + 8, 25, 16, "#2a2430", 6); };
  const dk = mix(coat, INKC, 0.32); p.poly([[176, 330 + bob], [70, 330 + bob], [10, 390 + bob + 14 * Math.sin(w * 2)], [90, 380 + bob], [180, 392 + bob]], mane, 10); leg(250, 430 + bob, 0.7, dk, -1); leg(560, 430 + bob, 2.6, dk, 1); p.poly([[168, 330 + bob], [240, 290 + bob], [420, 306 + bob], [560, 286 + bob], [636, 330 + bob], [620, 440 + bob], [480, 474 + bob], [280, 470 + bob], [180, 430 + bob]], coat, 12);
  p.poly([[540, 300 + bob], [640, 170 + bob], [716, 128 + bob], [760, 190 + bob], [690, 270 + bob], [628, 400 + bob]], coat, 11); p.ell(576, 366 + bob, 62, 58, coat, 0); p.poly([[690, 120 + bob], [742, 116 + bob], [866, 200 + bob], [858, 246 + bob], [806, 250 + bob], [716, 212 + bob]], coat, 11); p.poly([[690, 132 + bob], [692, 72 + bob], [728, 122 + bob]], coat, 9); p.ell(754, 166 + bob, 13, 14, INKC, 0); p.ell(844, 220 + bob, 7, 6, INKC, 0); p.stroke([[726, 128 + bob], [790, 236 + bob]], 9, "#5a3428");
  for (let i = 0; i < 6; i++) p.poly([[690 - i * 28, 122 + i * 32 + bob], [640 - i * 30, 122 + i * 32 + bob], [668 - i * 28, 170 + i * 30 + bob]], mane, 7); leg(230, 440 + bob, 0, coat, -1); leg(590, 440 + bob, 3.4, coat, 1);
  p.poly([[380, 300 + bob], [500, 292 + bob], [510, 344 + bob], [376, 350 + bob]], "#fffaf0", 8); p.band([[420, 262 + bob], [510, 318 + bob], [470, 390 + bob]], "#fffaf0", 36, 9, "round"); p.poly([[380, 268 + bob], [440, 282 + bob], [560, 190 + bob], [510, 134 + bob], [420, 176 + bob]], silk, 11); p.band([[524, 186 + bob], [600, 240 + bob], [650, 214 + bob]], silk, 28, 8, "round"); p.ell(566, 126 + bob, 46, 44, SK[1], 9); p.poly([[518, 120 + bob], [526, 76 + bob], [576, 62 + bob], [612, 96 + bob], [660, 108 + bob], [606, 120 + bob]], silk, 9); p.stroke([[584, 128 + bob], [600, 128 + bob]], 9, INKC); };

// ---- props ----
/** Millar's portrait in its gold frame, 520 x 660; wink 0..1 */
const portrait = (wink: boolean, grin: boolean) => (p: Pen) => { p.poly([[10, 10], [510, 10], [510, 650], [10, 650]], "#e8b040", 14); p.poly([[40, 40], [480, 40], [480, 620], [40, 620]], "#a8742c", 7); p.poly([[56, 56], [464, 56], [464, 604], [56, 604]], "#4a7a74", 8); const g = p.g; g.save(); g.beginPath(); g.rect(60, 60, 400, 540); g.clip(); p.ell(260, 640, 220, 190, "#3a4660", 13); p.poly([[210, 470], [310, 470], [260, 600]], "#fffaf0", 9); p.poly([[196, 470], [258, 492], [196, 524]], "#c2402e", 8); p.poly([[324, 470], [262, 492], [324, 524]], "#c2402e", 8); p.ell(260, 306, 146, 166, SK[0], 13); for (const d of [-1, 1]) { p.ell(260 + d * 140, 296, 28, 58, "#d4d0d8", 9); p.stroke([[260 + d * 86, 226], [260 + d * 34, 220 - (d < 0 && !wink ? 0 : 8)]], 16, "#a8a4b0"); } p.poly([[116, 252], [122, 190], [166, 142], [260, 124], [354, 142], [398, 190], [404, 252], [368, 206], [310, 188], [250, 200], [190, 194], [150, 210]], "#c8c4cc", 11); if (wink) p.stroke([[176, 288], [206, 298], [238, 288]], 13, INKC); else p.ell(206, 288, 17, 21, INKC, 0); p.ell(314, 288, 17, 21, INKC, 0); p.ell(320, 281, 6, 7, "#ffffff", 0); p.ell(260, 330, 24, 20, mix(SK[0], "#d87a5a", 0.3), 8); if (grin) { p.ell(260, 392, 60, 40, "#8a2c3c", 10, 0, 180); p.poly([[206, 394], [314, 394], [306, 410], [214, 410]], "#ffffff", 0); } else p.arc(260, 384, 48, 26, 15, 165, 11, INKC); p.poly([[176, 384], [214, 352], [260, 362], [306, 352], [344, 384], [300, 392], [260, 380], [220, 392]], "#d4d0d8", 9); g.restore(); };
const frameE = (big: boolean) => (p: Pen) => { p.poly([[12, 12], [288, 12], [288, 368], [12, 368]], "#e8b040", 13); p.poly([[46, 46], [254, 46], [254, 334], [46, 334]], "#efe6d4", 9); p.g.save(); p.g.setLineDash([16, 13]); p.g.strokeStyle = "#a89c94"; p.g.lineWidth = 8; p.g.beginPath(); p.g.ellipse(150, big ? 160 : 190, big ? 44 : 34, big ? 50 : 36, 0, 0, 7); p.g.stroke(); p.g.beginPath(); p.g.ellipse(150, 340, big ? 82 : 58, big ? 116 : 92, 0, Math.PI, 0); p.g.stroke(); p.g.restore(); };
const bill = (p: Pen) => { p.poly([[10, 10], [290, 10], [290, 130], [10, 130]], "#8ab87a", 10); p.poly([[30, 28], [270, 28], [270, 112], [30, 112]], "#a8d094", 5); p.ell(150, 70, 36, 34, "#f4f0d8", 6); label(p, "$1", 150, 73, 40, "#3a6a48", "serif", 60); label(p, "1", 54, 70, 38, "#3a6a48", "serif", 40); label(p, "1", 246, 70, 38, "#3a6a48", "serif", 40); };
const moneyD = (p: Pen) => { for (let i = 0; i < 6; i++) { p.poly([[14 + (i % 2) * 8, 176 - i * 28], [286 + (i % 2) * 8, 176 - i * 28], [286 + (i % 2) * 8, 204 - i * 28], [14 + (i % 2) * 8, 204 - i * 28]], "#8ab87a", 8); p.poly([[128 + (i % 2) * 8, 176 - i * 28], [176 + (i % 2) * 8, 176 - i * 28], [176 + (i % 2) * 8, 204 - i * 28], [128 + (i % 2) * 8, 204 - i * 28]], "#fff0c4", 5); } };
const goldD = (p: Pen) => { const bar = (x: number, y: number) => { p.poly([[x, y + 56], [x + 20, y], [x + 110, y], [x + 130, y + 56]], "#f0b838", 9); p.poly([[x + 28, y + 10], [x + 100, y + 10], [x + 106, y + 24], [x + 22, y + 24]], "#ffe89a", 0); }; bar(20, 150); bar(150, 150); bar(280, 150); bar(85, 88); bar(215, 88); bar(150, 26); };
const sackD = (p: Pen) => { p.poly([[90, 70], [40, 150], [24, 250], [60, 306], [220, 306], [256, 250], [240, 150], [190, 70]], "#d8b070", 12); p.poly([[96, 62], [80, 16], [140, 34], [200, 16], [184, 62]], "#d8b070", 10); p.stroke([[92, 68], [188, 68]], 16, "#8a4a34"); label(p, "$", 140, 196, 130, "#4a7a4a", "serif", 120); };
const willD = (big: number) => (p: Pen) => { p.poly([[14, 14], [386, 14], [386, 546], [14, 546]], "#fff6dc", 13); label(p, "LAST WILL", 200, 84, 62, INKC, "Georgia, serif", 330); for (let i = 0; i < 8; i++) p.stroke([[52, 156 + i * 38], [i % 3 === 2 ? 240 : 348, 156 + i * 38]], 8, "#8a849c"); p.stroke([[60, 492], [100, 462], [120, 500], [170, 468], [220, 490]], 8, "#3f5a9c"); p.ell(318, 484, 36, 36, "#c2402e", 9); if (big) p.ell(318, 484, 17, 17, "#e8705a", 0); };
/** the open will for the macro shot, 900 x 700 */
const pageD = (p: Pen) => { p.poly([[14, 20], [886, 20], [886, 680], [14, 680]], "#fff6dc", 15); label(p, "Everything else:", 450, 120, 92, INKC, "Georgia, serif", 740); label(p, "to the mother who", 450, 240, 70, "#4a4468", "Georgia, serif", 700); label(p, "has the most babies", 450, 330, 70, "#c2402e", "Georgia, serif", 740); label(p, "in ten years.", 450, 420, 70, "#4a4468", "Georgia, serif", 700); p.stroke([[110, 600], [180, 530], [214, 612], [300, 548], [380, 590], [470, 560]], 11, "#3f5a9c"); p.ell(748, 574, 68, 66, "#c2402e", 13); p.ell(748, 574, 38, 36, "#e8705a", 0); };
const leafD = (k: number) => (p: Pen) => { const x = 886 - 1700 * k; if (x > 14) p.poly([[14, 20], [886 - 500 * k, 20 - 60 * k], [886 - 560 * k, 700 - 80 * k], [14, 680]], "#fffaf0", 15); else p.poly([[14, 20], [14, 680], [14 - 0, 680]], "#fffaf0", 8); for (let i = 0; i < 9; i++) p.stroke([[80, 100 + i * 60], [760 - 480 * k, 96 + i * 60 - 40 * k]], 9, "#a8a2b8"); };
const cheque = (p: Pen) => { p.poly([[14, 14], [886, 14], [886, 426], [14, 426]], "#dff0d8", 15); p.poly([[38, 38], [862, 38], [862, 402], [38, 402]], null, 6); label(p, "PAY TO THE MOTHER", 330, 96, 50, "#3a6a58", "Georgia, serif", 520); label(p, "$110,000", 450, 224, 150, INKC, "Georgia, serif", 780); p.stroke([[80, 336], [420, 336]], 6, "#8a9a8c"); p.stroke([[540, 336], [820, 336]], 6, "#8a9a8c"); p.stroke([[570, 326], [620, 286], [650, 330], [710, 296], [790, 316]], 9, "#3f5a9c"); };
const envel = (p: Pen) => { p.poly([[12, 12], [308, 12], [308, 208], [12, 208]], "#fffaf0", 11); p.stroke([[16, 18], [160, 128], [304, 18]], 9, INKC); p.ell(160, 122, 26, 26, "#c2402e", 7); };
const signD = (t2: string, c: string, c2 = "#fffaf0") => (p: Pen) => { p.stroke([[230, 200], [230, 610]], 36, INKC); p.stroke([[230, 200], [230, 610]], 19, "#a8744c"); p.poly([[14, 14], [446, 14], [446, 236], [14, 236]], c, 14); const L2 = t2.split("|"); L2.forEach((s2, i) => label(p, s2, 230, L2.length > 1 ? 82 + i * 90 : 130, L2.length > 1 ? 84 : 140, c2, "sans-serif", 380)); };
/** a share certificate with a horse's head, or a paper roll */
const share = (p: Pen) => { p.poly([[12, 12], [388, 12], [388, 268], [12, 268]], "#fff0c8", 12); p.poly([[34, 34], [366, 34], [366, 246], [34, 246]], null, 7); label(p, "JOCKEY CLUB", 200, 78, 48, "#8a3a34", "Georgia, serif", 300); p.poly([[150, 220], [160, 160], [196, 118], [204, 100], [216, 120], [262, 160], [254, 178], [218, 172], [214, 220]], "#9a5c38", 8); };
const barrel = (a: number) => (p: Pen) => { const g = p.g; g.save(); g.translate(260, 260); g.rotate(a); p.ell(0, 0, 236, 236, "#c8843c", 15); p.ell(0, 0, 196, 196, "#e0a458", 10); for (const x of [-120, -60, 0, 60, 120]) p.stroke([[x, -Math.sqrt(190 * 190 - x * x)], [x, Math.sqrt(190 * 190 - x * x)]], 7, "#9a6030"); p.poly([[-150, -52], [150, -52], [150, 52], [-150, 52]], "#c2402e", 10); label(p, "BEER", 0, 4, 92, "#fff6dc", "sans-serif", 250); g.restore(); };
const mugD = (p: Pen) => { p.arc(150, 130, 40, 44, -90, 90, 26, INKC); p.arc(150, 130, 40, 44, -90, 90, 11, "#e8f4f8"); p.poly([[36, 70], [150, 70], [144, 220], [42, 220]], "#f0b030", 11); for (const [x, y, r] of [[50, 60, 28], [92, 44, 34], [134, 60, 28]] as const) p.ell(x, y, r + 7, r + 7, INKC, 0); for (const [x, y, r] of [[50, 60, 28], [92, 44, 34], [134, 60, 28], [92, 66, 30]] as const) p.ell(x, y, r, r, "#fffdf4", 0); };
const hymn = (p: Pen) => { p.poly([[14, 40], [150, 20], [286, 40], [286, 200], [150, 184], [14, 200]], "#8a3a44", 11); p.poly([[30, 32], [146, 16], [146, 168], [30, 184]], "#fffaf0", 7); p.poly([[270, 32], [154, 16], [154, 168], [270, 184]], "#fffaf0", 7); };
const pramD = (e: number, c: string, bc: string, n: number, a: number) => (p: Pen) => { p.stroke([[60, 120], [24, 60]], 22, INKC); p.stroke([[60, 120], [24, 60]], 9, "#d8c8a0"); for (let i = 0; i < n; i++) bFace(p, 210 + i * 92 - (n - 1) * 26, 132 - (i % 2) * 18, 0.68, e, SK[(i + 1) % 4], ["#a0683c", "#4a3028", "#d8a048"][i % 3]); p.poly([[60, 150], [420, 150], [400, 270], [330, 312], [150, 312], [80, 270]], c, 13); p.poly([[58, 140], [424, 140], [424, 176], [58, 176]], bc, 9); p.poly([[330, 150], [424, 150], [440, 90], [410, 30], [350, 12], [316, 30]], mix(c, INKC, 0.18), 12); for (const x of [140, 350]) { p.ell(x, 362, 52, 52, null, 0); p.arc(x, 362, 50, 50, 0, 360, 20, INKC); p.arc(x, 362, 50, 50, 0, 360, 8, "#d8c8a0"); for (let i = 0; i < 4; i++) { const b = a + (i * Math.PI) / 4; p.stroke([[x + 46 * Math.cos(b), 362 + 46 * Math.sin(b)], [x - 46 * Math.cos(b), 362 - 46 * Math.sin(b)]], 6, INKC); } p.ell(x, 362, 12, 12, "#d8c8a0", 6); } };
/** a cot, 320 x 340, with its baby looking over the rail */
const cot = (e: number, c: string, v: number) => (p: Pen) => { p.poly([[30, 90], [290, 90], [290, 250], [30, 250]], "#fff6e4", 9); bFace(p, 160, 116, 0.86, e, SK[v % 4], ["#a0683c", "#4a3028", "#d8a048"][v % 3]); p.poly([[40, 178], [280, 178], [280, 250], [40, 250]], c, 8); for (let i = 0; i < 6; i++) { const x = 40 + i * 48; p.stroke([[x, 176], [x, 270]], 19, INKC); p.stroke([[x, 176], [x, 270]], 8, "#fffdf6"); } for (const y of [176, 268]) { p.stroke([[22, y], [298, y]], 26, INKC); p.stroke([[22, y], [298, y]], 13, "#fffdf6"); } for (const x of [24, 296]) { p.stroke([[x, 60], [x, 326]], 28, INKC); p.stroke([[x, 60], [x, 326]], 14, "#fffdf6"); } };
const paperN = (p: Pen) => { p.poly([[14, 14], [486, 14], [486, 606], [14, 606]], "#f8f2e4", 13); label(p, "THE TORONTO NEWS", 250, 62, 40, INKC, "Georgia, serif", 420); p.stroke([[36, 94], [464, 94]], 7, INKC); label(p, "STORK", 250, 168, 128, INKC, "Georgia, serif", 420); label(p, "DERBY!", 250, 284, 128, "#c2402e", "Georgia, serif", 420); p.poly([[40, 356], [264, 356], [264, 566], [40, 566]], "#d8e4e8", 7); p.g.save(); p.g.translate(48, 366); p.g.scale(0.28, 0.28); sFly(0.2, 1, "#f2a0a8", 3)(p); p.g.restore(); for (let i = 0; i < 6; i++) p.stroke([[290, 372 + i * 36], [i % 3 === 2 ? 390 : 458, 372 + i * 36]], 9, "#a49cac"); };
const potato = (p: Pen) => { p.ell(200, 110, 180, 50, "#e8eef4", 12); p.ell(200, 100, 130, 32, "#c8d4e0", 0); p.poly([[140, 84], [160, 44], [214, 36], [256, 60], [258, 96], [214, 114], [160, 112]], "#c89a5c", 10); for (const [x, y] of [[180, 70], [220, 84], [204, 58]]) p.ell(x, y, 5, 4, "#8a6238", 0); };
const pumpkin = (g2: number) => (p: Pen) => { p.stroke([[150, 60], [160, 20]], 30, INKC); p.stroke([[150, 60], [160, 20]], 15, "#5a8a4a"); for (const [x, r] of [[80, 66], [220, 66], [150, 76]] as const) p.ell(x, 150, r, 94, "#f08a30", 11); const c = g2 ? "#ffe27a" : "#ffd060"; for (const d of [-1, 1]) p.poly([[150 + d * 26, 138], [150 + d * 74, 138], [150 + d * 50, 100]], c, 7); p.poly([[74, 168], [226, 168], [196, 212], [172, 196], [150, 216], [128, 196], [104, 212]], c, 7); };
const ghostD = (e: number, ph: number) => (p: Pen) => { const w = 8 * Math.sin(ph * 6.283); p.poly([[40, 470], [54, 200], [90, 80], [150, 40], [210, 80], [246, 200], [260 + w, 470], [216, 440], [180 + w, 474], [146, 442], [108 + w, 474], [76, 444]], "#fffdf6", 13); for (const d of [-1, 1]) p.ell(150 + d * 34, 150, 17, e ? 26 : 22, INKC, 0); p.ell(150, 208, e ? 20 : 12, e ? 24 : 9, INKC, 0); for (const d of [-1, 1]) p.stroke([[150 + d * 30, 470], [150 + d * 30, 520]], 24, INKC); };
/** the hourglass: s 1 full .. 0 empty at the top, 420 x 640 */
const hglass = (s: number) => (p: Pen) => { const g = p.g, bl: P2[] = [[90, 70], [330, 70], [322, 180], [230, 306], [230, 334], [322, 460], [330, 570], [90, 570], [98, 460], [190, 334], [190, 306], [98, 180]]; p.poly(bl, "#dcf0f4", 12); g.save(); p.path(bl, true); g.clip(); g.fillStyle = "#f0b040"; const top = 306 - 200 * s; g.fillRect(80, top, 260, 306 - top); g.beginPath(); g.moveTo(80, 580); g.lineTo(80, 556 - 60 * (1 - s)); g.lineTo(210, 540 - 170 * (1 - s)); g.lineTo(340, 556 - 60 * (1 - s)); g.lineTo(340, 580); g.fill(); if (s > 0.01) g.fillRect(204, 300, 12, 260); g.restore(); p.path(bl, true); g.lineWidth = 12; g.strokeStyle = INKC; g.stroke(); p.stroke([[126, 110], [130, 176], [160, 222]], 13, "#ffffff"); for (const y of [44, 596]) p.poly([[50, y - 28], [370, y - 28], [370, y + 28], [50, y + 28]], "#a8643c", 12); for (const x of [66, 354]) { p.stroke([[x, 70], [x, 570]], 26, INKC); p.stroke([[x, 70], [x, 570]], 12, "#c8844c"); } };
const tapeD = (cut: number) => (p: Pen) => { const w = (x: number) => 12 * Math.sin(x * 0.02 + cut * 9); if (cut <= 0) { p.stroke([[10, 40], [990, 40]], 34, INKC); p.stroke([[10, 40], [990, 40]], 18, "#e0483c"); } else for (const d of [-1, 1]) { const L: P2[] = []; for (let i = 0; i <= 8; i++) { const u = i / 8; L.push([500 + d * (490 - u * (430 - 160 * cut)), 40 + 120 * cut * u + w(u * 400)]); } p.stroke(L, 34, INKC); p.stroke(L, 18, "#e0483c"); } };
const suitc = (c: string) => (p: Pen) => { p.stroke([[80, 34], [80, 10], [140, 10], [140, 34]], 12, INKC); p.poly([[14, 34], [206, 34], [206, 154], [14, 154]], c, 11); for (const x of [58, 162]) p.stroke([[x, 36], [x, 152]], 13, mix(c, INKC, 0.4)); };
const bushD = (p: Pen) => { for (const [x, y, r] of [[90, 210, 84], [210, 150, 104], [340, 200, 92], [160, 240, 90], [270, 250, 90]] as const) p.ell(x, y, r + 11, r + 11, INKC, 0); for (const [x, y, r] of [[90, 210, 84], [210, 150, 104], [340, 200, 92], [160, 240, 90], [270, 250, 90]] as const) p.ell(x, y, r, r, "#6a9a50", 0); for (const [x, y] of [[120, 170], [220, 110], [320, 170], [200, 220], [290, 230]]) p.arc(x, y, 26, 18, 200, 340, 9, "#9ac070"); };
const wash = (ph: number) => (p: Pen) => { p.stroke([[6, 26], [894, 26]], 9, INKC); const C = ["#d8cfc4", "#a8b4c0", "#c8a8a0", "#d8cfc4", "#b0b89a"]; for (let i = 0; i < 5; i++) { const x = 90 + i * 176, s = 7 * Math.sin(ph * 6.283 + i); p.poly([[x - 46, 26], [x + 46, 26], [x + 52 + s, 150], [x - 40 + s, 150]], C[i], 9); if (i % 2) p.poly([[x - 6 + s, 92], [x + 26 + s, 92], [x + 26 + s, 124], [x - 6 + s, 124]], "#e8dcc0", 5); } };
const splat = (p: Pen) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; p.ell(200 + 110 * Math.cos(a), 150 + 70 * Math.sin(a), 44, 38, "#fffdf4", 8); } p.ell(200, 150, 120, 80, "#fffdf4", 0); };
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < 0.8) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz); if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 1.2) return;
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else put(cam, out, t, { i, o, key, at, fo: { mode: "stroll", phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false });
    blob(out, x, y, z, 1);
  };
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, c = "#3a3440", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `b${c}${ph}`, 200, 120, bird(ph, c), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
  const smoke = (key: string, at: V3, n: number, life: number, size: number, rise: number, dx: number, dz: number, c = "200,196,190", a0 = 0.8) => {
    for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1, seed = (k % 5) + 1, a = q(a0 * (1 - u) * Math.min(1, u * 6), 10);
      card(out, `sm${key}${seed}${a}`, 400, 300, smokeDraw(seed, a, c), [at[0] + dx * u, at[1] + rise * u, at[2] + dz * u], size * (0.5 + u), size * 0.75 * (0.5 + u), { soft: true }); }
  };
  /** a point facing the lens, dz metres nearer to it than the card at `at` (for hand props over a figure) */
  const near = (at: V3, dx: number, dy: number, dn: number): V3 => { const ex2 = cam.pos.x - at[0], ez = cam.pos.z - at[2], l = Math.hypot(ex2, ez) || 1; return [at[0] + cam.right.x * dx + (ex2 / l) * dn, at[1] + dy, at[2] + cam.right.z * dx + (ez / l) * dn]; };
  /** something on a character's head or in his hands: offsets in the card's own plane, dn toward the lens */
  const held = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, dx: number, dy: number, dn: number, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, near(at, dx, dy, dn), w, (w * ch) / cw, extra);
  /** a tool whose pixel (ax, ay) sits in the raised hand of a waving arm */
  const tool = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, wd: number, rot: number, ax: number, ay: number, hx = 0.4, hy = 1.28) => { const k = wd / cw, ox = (cw / 2 - ax) * k, oy = (ay - ch / 2) * k, cs = Math.cos(rot), sn = Math.sin(rot); held(key, cw, ch, draw, at, hx + ox * cs - oy * sn, hy + ox * sn + oy * cs, 0.12, wd, { rot }); };
  const O3 = (x: number, y: number, z: number) => at3(s.set, x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
  const run2 = (i: number, rate = 2.1) => q((((t * rate + hh(i, 3)) % 1) + 1) % 1, 24);
  const wall = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, at, w, (w * ch) / cw, { yaw: 0, ...extra });
  const glowAt = (at: V3, w: number) => card(out, "gl", 400, 400, glowDraw, at, w, w, { soft: true });


  const fx2 = (key: string, w: number, h: number, d: (p: Pen) => void, at: V3, sz: number, extra: Partial<FxPlace> = {}) => card(out, key, w, h, d, at, sz, (sz * h) / w, extra);
  const sweat = (at: V3, n = 3) => { for (let k = 0; k < n; k++) { const u = (((t * 1.3 + k / n) % 1) + 1) % 1, sd = k % 2 ? 1 : -1; if (u < 0.8) held("drp", 60, 70, drop, at, sd * (0.26 + 0.24 * u), 1.6 + 0.22 * u - 0.7 * u * u, 0.12, 0.075, { rot: sd * 0.5 }); } };
  const dust = (key: string, at: V3, t0: number, w = 1.2, life = 0.8) => { const u = (t - t0) / life; if (u > 0 && u < 1) for (const sd of [-1, 0, 1]) card(out, `du${key}${q(u, 8)}${sd}`, 400, 300, smokeDraw(sd + 2, q(0.75 * (1 - u), 10), "226,206,180"), [at[0] + sd * w * (0.3 + 0.5 * u), at[1] + 0.12 + 0.25 * u, at[2] + 0.1], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); };
  const motes = (n: number, x: number, y: number, z: number, w: number, c = "rgba(255,236,190,.85)") => { for (let k = 0; k < n; k++) { const u = (((t * (0.08 + 0.08 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; card(out, "mt" + c, 32, 32, (p) => p.ell(16, 16, 9, 9, c, 0), [x + (hh(k, 7) - 0.5) * w + 0.1 * Math.sin(t + k), y + 2.4 * u - 1.2, z + (hh(k, 8) - 0.5) * 1.4], 0.03, 0.03, { soft: true }); } };

  const side = (i: number, o: Outfit, key: string, at: V3, so: SideOpts, mirror = false, bl = true) => { out.places.push(person(cam, { i, o, okey: key }, at[0], at[1], at[2], { side: true, mirror }, {}, { blink: lidAt(t, i), ...so })); if (bl) blob(out, at[0], O3(0, 0, 0)[1], at[2], 1); };
  const popF = (key: string, cw: number, ch: number, d: (p: Pen) => void, at: V3, w: number, t0: number, extra: Partial<FxPlace> = {}) => { const k = pop(t, t0); if (k > 0.02) fx2(key, cw, ch, d, at, w * k, extra); };
  const B0 = { blob: false };



  const near4 = (at: V3) => Math.hypot(cam.pos.x - at[0], cam.pos.y - at[1], cam.pos.z - at[2]) < 1.1;
  /** babies: h metres tall, soles at `at` */
  const babe = (at: V3, h: number, e: number, c: string, v = 0, rot = 0) => fx2(`sw${e}${c}${v % 12}`, 240, 330, swad(e, c, v), [at[0], at[1] + h / 2, at[2]], (h * 240) / 330, { rot });
  const sitting = (at: V3, h: number, e: number, c: string, v = 0, ar = 0) => fx2(`sb${e}${c}${q(ar, 4)}${v % 12}`, 260, 330, sitB(e, c, q(ar, 4), v), [at[0], at[1] + h / 2 - 0.03 * h, at[2]], (h * 260) / 330);
  /** storks: w = card width in metres; `at` is the card's centre (flying) or the ground point (running) */
  const fly = (at: V3, w: number, v: number, o: { e?: number; be?: number; rot?: number; hat?: number; rate?: number; flip?: boolean } = {}) => { if (near4(at)) return; const ph = PH(t + v * 0.37, o.rate ?? 2.4, 8); fx2(`sf${ph}${o.e ?? 0}${o.be ?? 0}${v % 12}${o.hat ?? 0}`, 820, 620, sFly(ph, o.e ?? 0, BC[v % 6], o.be ?? 0, v, o.hat ?? 0), at, w * 1.08, { rot: o.rot ?? 0 }); if (o.flip) { const f = out.fx[out.fx.length - 1]; f.w = -f.w; } };
  const srun = (at: V3, w: number, n: number, o: { e?: number; be?: number; rate?: number; flip?: boolean; rot?: number } = {}) => { if (near4([at[0], at[1] + 1, at[2]])) return; const ph = PH(t + n * 0.23, o.rate ?? 2.2, 10), h = (w * 820) / 640; fx2(`sr${ph}${o.e ?? 1}${n}${o.be ?? 3}`, 640, 820, sRun(ph, o.e ?? 1, n, BC[n % 6], o.be ?? 3, n), [at[0], at[1] + h * 0.475, at[2]], w, { rot: o.rot ?? 0 }); if (o.flip) { const f = out.fx[out.fx.length - 1]; f.w = -f.w; } blob(out, at[0], at[1], at[2], 1.1); };
  const front = (at: V3, w: number, v: number, e = 1, be = 3, rate = 2.6) => { if (near4(at)) return; const ph = PH(t + v * 0.31, rate, 8); fx2(`sq${ph}${e}${be}${v % 12}`, 1000, 760, sFront(ph, e, BC[v % 6], be, v), at, w, { rot: 0.06 * Math.sin(t * 3 + v) }); };
  const farS = (at: V3, w: number, v: number) => { const ph = PH(t + v * 0.41, 2.2, 6); fx2(`sz${ph}${v % 6}`, 260, 150, sFar(ph, BC[v % 6]), at, w); };
  const pram = (at: V3, w: number, v: number, e: number, n: number, dir = 1, roll = 0) => { const a = q(((roll * 5) % 0.785 + 0.785) % 0.785, 12); fx2(`pr${v % 4}${e}${n}${a}`, 460, 430, pramD(e, MC[(v + 1) % 4], "#fff6dc", n, a), [at[0], at[1] + w * 0.45, at[2]], w); if (dir < 0) { const f = out.fx[out.fx.length - 1]; f.w = -f.w; } blob(out, at[0], at[1], at[2], 1.3); };
  const sideW = (i2: number, o: Outfit, key: string, at: V3, dx: number, expr: Expr, rate: number) => { const m = dx * cam.right.x < 0; out.places.push(person(cam, { i: i2, o, okey: key }, at[0], at[1], at[2], { side: true, mirror: m }, {}, { mode: "march", phase: q((((t * rate + hh(i2, 3)) % 1) + 1) % 1, 24), stride: 0.85, expr, blink: lidAt(t, i2) }, 1)); blob(out, at[0], at[1], at[2], 1); };
  const port = (at: V3, w: number, wink = false, grin = false) => fx2(`pt${wink}${grin}`, 520, 660, portrait(wink, grin), at, w, { yaw: 0 });
  const leaves = (n: number, x: number, y: number, z: number, w: number) => { for (let k = 0; k < n; k++) { const u = (((t * (0.16 + 0.12 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; fx2(`lf${k % 3}`, 60, 50, (p) => p.poly([[8, 26], [28, 8], [52, 22], [32, 42]], ["#e07a34", "#e8a83c", "#cc5a34"][k % 3], 6), [x + (hh(k, 7) - 0.5) * w + 0.4 * Math.sin(t * 2 + k), y + 3.2 * (1 - u), z + (hh(k, 8) - 0.5) * 3], 0.11, { rot: 3 * t + k }); } };
  const O = (x: number, y: number, z: number) => Rm(0, x, y, z), W = (x: number, y: number, z: number) => Rm(1, x, y, z), CH = (x: number, y: number, z: number) => Rm(2, x, y, z), CO = (x: number, y: number, z: number) => Rm(3, x, y, z), NU = (x: number, y: number, z: number) => Rm(4, x, y, z), KI = (x: number, y: number, z: number) => Rm(5, x, y, z);
  const lawyers = (at: (k: number) => V3, f: (k: number) => FrontOpts) => { for (let k = 0; k < 3; k++) P(10 + k, LAW[k], `law${k}`, at(k), f(k)); };

  switch (id) {
    case 1: { // hook: storks charge down the street
      for (const [k, z, y, dx, w, v] of [[0, -1.7, 1.55, 0, 2.5, 6.2], [1, 0.3, 2.7, -2.4, 2.5, 6.0], [2, -4.0, 2.9, -3.2, 2.6, 6.0], [3, -2.5, 4.3, -6.5, 2.7, 6.4], [4, 1.4, 1.5, -7.5, 2.5, 6.6], [5, -4.3, 1.5, -10.5, 2.5, 6.4], [6, 0.2, 4.8, -11, 2.6, 6.4], [7, -1.7, 2.6, -13, 2.5, 6.4], [8, -2.8, 1.7, -15, 2.5, 6.4], [9, -0.4, 3.4, -16.5, 2.5, 6.4], [10, -1.8, 1.6, -18.5, 2.6, 6.4], [11, -3.6, 3.6, -19.5, 2.5, 6.4]] as const) front(O3(-53 + dx + v * t, y + 0.15 * Math.sin(t * 5 + k), z), w, k, k % 3 === 1 ? 0 : 1, [3, 4, 3, 0, 2, 3, 4, 3, 0, 3, 3, 4][k]);
      for (let k = 0; k < 8; k++) farS(O3(-86 + 5 * t + 3 * hh(k, 3), 7 + 6 * hh(k, 4), -10 + 18 * hh(k, 5)), 2.2, k);
      walker(30, FOLK(2), "f2", O3(-49.5 + 1.9 * t, 0, -5.9), 1, 0.1, "shock", 3.0, { wave: 0.85 }); walker(31, FOLK(1), "f1", O3(-52.5 + 1.7 * t, 0, 1.9), 1, -0.1, "shock", 3.0); leaves(14, O3(-46, 0, 0)[0], 0.4, -1, 7); break;
    }
    case 2: { // a fortune, and babies on it
      const S2 = (x: number, y: number, z: number) => O3(x, y, z); for (const [x, y, z, w] of [[-1.25, 0.42, -5.5, 0.9], [1.25, 0.42, -5.5, 0.9], [-0.72, 1.0, -5.6, 0.85], [0.72, 1.0, -5.6, 0.85], [0, 1.45, -5.7, 0.95]] as const) fx2("sack", 280, 320, sackD, S2(x, y, z), w); fx2("gold", 430, 220, goldD, S2(-0.55, 0.36, -5.0), 1.25); fx2("gold", 430, 220, goldD, S2(0.62, 0.33, -4.9), 1.15); for (const [x, z] of [[-1.35, -4.6], [1.35, -4.6], [0.05, -4.5]] as const) fx2("mny", 310, 216, moneyD, S2(x, 0.2, z), 0.6);
      const L2: [number, number, number, number][] = [[-0.62, 0.68, -4.9, 4.4], [0.66, 0.64, -4.8, 4.62], [0.0, 1.98, -5.6, 4.72], [-1.28, 0.9, -5.4, 4.85], [1.28, 0.9, -5.4, 5.0], [0.02, 0.42, -4.4, 5.12]]; L2.forEach(([x, y, z, t0], k) => { const u = t - t0; if (u < -0.5) return; const d = u < 0 ? 9 * u * u + 1.2 * -u : 0.28 * Math.abs(Math.sin(u * 9)) * Math.exp(-u * 5); sitting(S2(x, y + d, z), 0.62, u < 0 ? 4 : 3, BC[k], k, u < 0 ? 1 : 0.5 + 0.5 * Math.sin(t * 9 + k)); dust(`b${k}`, S2(x, y, z), t0, 0.3, 0.4); });
      for (const [k, d, y, z, o] of [[0, 1, 3.1, -6.2, 2.4], [1, 1, 3.7, -7, 2.9], [2, 1, 2.8, -7.4, 3.6]] as const) fly(S2(-3.6 + 3.2 * (t - o) * d, y + 0.12 * Math.sin(t * 6 + k), z), 2.0, k, { be: 3, e: 2, hat: 0 }); for (let k = 0; k < 7; k++) { const u = (((t * 0.35 + k / 7) % 1) + 1) % 1; fx2("bill", 300, 140, bill, S2(-1.7 + 3.4 * hh(k, 2) + 0.2 * Math.sin(t * 3 + k), 3.8 - 3.4 * u, -5.9 + 1.2 * hh(k, 4)), 0.34, { rot: 0.7 * Math.sin(t * 3 + k * 2) }); } break;
    }
    case 3: { // Charles Millar
      port(O(0, 2.78, -3.72), 0.86); const at = O(0, -0.04, -2.75), c0 = 7.35, u = (((t - c0) / 0.7) % 1 + 1) % 1; P(3, MIL, "mil", at, stand(ex<Expr>(t, [0, "smile"], [TT.T_RICH, "grin"], [8.2, "proud"]), { wave: q(0.42 + 0.1 * Math.sin(t * 9), 6), headTilt: q(4 * Math.sin(t * 2.4), 4) })); const cn = Math.max(0.12, Math.abs(Math.cos(t * 14))); card(out, "coin", 100, 100, (p) => { p.ell(50, 50, 40, 40, "#f0c040", 9); label(p, "$", 50, 53, 52, "#a8742c", "serif", 60); }, near(at, 0.42, 1.32 + 2.4 * u * (1 - u), 0.14), 0.14 * cn, 0.14);
      for (const [x, k] of [[-0.92, 0], [-0.55, 1]] as const) if (t > TT.T_RICH - 0.1 + 0.2 * k) fx2("mny", 310, 216, moneyD, O(x, 1.06, -1.9 + 0.1 * k), 0.4 * Math.min(1, pop(t, TT.T_RICH - 0.1 + 0.2 * k))); fx2("gold", 430, 220, goldD, O(0.82, 1.06, -1.85), 0.55); fx2("npl", 620, 130, (p) => { p.poly([[12, 12], [608, 12], [608, 118], [12, 118]], "#6a3c28", 11); label(p, "C. MILLAR, LAWYER", 310, 68, 58, "#ffe8b0", "Georgia, serif", 540); }, O(-0.02, 1.0, -1.5), 0.62); break;
    }
    case 4: { // two empty frames
      const at = O(0, 0, -2.6); P(3, MIL, "mil", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_KIDS + 0.1, "smile"]), { noArms: true, headTilt: q(5 * Math.sin(t * 3), 4) } as Partial<FrontOpts>)); const k1 = pop(t, TT.T_WIFE - 0.1), k2 = pop(t, TT.T_KIDS - 0.1); if (k1 > 0.05) held("fr1", 300, 380, frameE(true), at, -0.36, 1.0 + 0.02 * Math.sin(t * 6), 0.2, 0.48 * k1, { rot: 0.1 + 0.03 * Math.sin(t * 5) }); if (k2 > 0.05) held("fr2", 300, 380, frameE(false), at, 0.36, 0.98 + 0.02 * Math.sin(t * 6 + 2), 0.21, 0.44 * k2, { rot: -0.1 - 0.03 * Math.sin(t * 5) }); for (const [dx, dy] of [[-0.36, 0.72], [0.36, 0.72]] as const) held("hnd", 80, 60, (p) => p.ell(40, 30, 28, 20, SK[0], 8), at, dx, dy, 0.24, 0.1); break;
    }
    case 5: { // the dollar on the pavement
      const got = t > 11.85, u = glide01((t - 11.85) / 0.35), px = lerp(15.5, 16.95, clamp01((t - 10.2) / 1.35)), at = O3(px, 0, -6.6); if (t < 11.55) sideW(32, FOLK(4), "f4", at, 1, "neutral", 1.8); else P(32, FOLK(4), "f4", at, stand(got ? "grin" : "shock", { wave: got ? 0.85 : 0.2, headTilt: got ? q(5 * Math.sin(t * 9), 4) : 6 }));
      const bp: V3 = got ? near(at, lerp(0.5, 0.42, u), lerp(0.1, 1.5, u), 0.2) : O3(17.5, 0.12 + 0.01 * Math.sin(t * 8), -6.3); fx2("bill", 300, 140, bill, bp, 0.42, { rot: got ? 0.3 * Math.sin(t * 9) : -0.08 }); const pk = t < 10.9 ? 0.25 + 0.2 * Math.sin(t * 5) : 0.62; const m = O3(18.42, -0.62 + 0.5 * pk + (got ? 0.05 * Math.abs(Math.sin(t * 11)) : 0), -8.35); P(3, MILH, "milh", m, stand(ex<Expr>(t, [0, "nervous"], [11.0, "smile"], [11.9, "laugh"]), { wave: got ? 0.5 : 0.1, headTilt: got ? q(6 * Math.sin(t * 11), 4) : 0 }), { blob: false }); fx2("bush", 440, 350, bushD, O3(18.42, 0.62, -8.0), 1.75); leaves(5, O3(17.7, 0, 0)[0], 0.4, -7.6, 3); break;
    }
    case 6: { // the will
      const wk = t > TT.T_PULL - 0.1; port(W(0, 2.6, -3.55), 1.26, wk, wk); const at = W(0, 0, -2.75), k = glide01((t - 12.95) / 0.5); P(13, CLERK, "clk", at, stand(ex<Expr>(t, [0, "neutral"], [13.9, "shock"], [14.9, "nervous"]), { headTilt: q(4 * Math.sin(t * 3), 4), wave: 0.3 })); held("gls", 300, 120, (p) => { for (const d of [-1, 1]) p.arc(150 + d * 62, 60, 44, 44, 0, 360, 11, INKC); p.stroke([[132, 54], [168, 54]], 10, INKC); }, at, 0, 1.475, 0.05, 0.38); card(out, "will1", 400, 560, willD(1), W(0.0, 0.86 + 0.23 * k, -2.32), 0.43, 0.6 * Math.max(0.06, k), { rot: 0.02 * Math.sin(t * 4) }); for (const d of [-1, 1]) if (k > 0.5) fx2("hnd3", 80, 60, (p) => p.ell(40, 30, 28, 20, SK[3], 8), W(d * 0.215, 1.08, -2.28), 0.1); fx2("cndl", 100, 220, (p) => { p.poly([[34, 90], [66, 90], [66, 190], [34, 190]], "#fff6dc", 8); p.ell(50, 194, 40, 14, "#e8b040", 8); p.poly([[50, 14], [68, 56], [50, 80], [32, 56]], "#ffb040", 7); }, W(-0.95, 1.14, -1.75), 0.24); glowAt(W(-0.95, 1.32, -1.7), 1.0 + 0.1 * Math.sin(t * 13)); sweat(at, 1); break;
    }
    case 7: { // three lawyers
      lawyers((k) => W(-0.64 + 0.64 * k + 0.03 * Math.sin(t * 14 + k), 0, -2.85 + (k === 1 ? 0.12 : 0)), (k) => stand(ex<Expr>(t, [0, "stern"], [16.9, "angry"]), { facing: (k === 0 ? 1 : k === 2 ? -1 : Math.floor(t * 2) % 2 ? 1 : -1) as -1 | 1, wave: k === 1 ? q(0.45 + 0.2 * Math.sin(t * 9), 6) : q(0.55 + 0.12 * Math.sin(t * 11 + k), 6), headTilt: q(4 * Math.sin(t * 6 + k * 2), 4) })); if (t > 16.85) for (const [k, x] of [[0, -0.64], [1, 0], [2, 0.64]] as const) for (const d of [-1, 1]) smoke(`an${k}${d}`, W(x + d * 0.26, 1.72, -2.8), 3, 0.7, 0.16, 0.3, d * 0.3, 0, "255,240,226", 0.7); fx2("will1", 400, 560, willD(1), W(0, 1.02, -1.75), 0.2, { rot: 1.5 }); break;
    }
    case 8: { // a house in Jamaica
      P(20, TAN, "tan", O3(-0.62, 0.4, -10.9), stand("smile", { wave: q(0.7 + 0.22 * Math.sin(t * 7), 6), headTilt: q(5 * Math.sin(t * 2.6), 4) })); fx2("sgj", 460, 620, signD("JAMAICA", "#2f8f94"), O3(0.72, 0.8, -8.2), 1.05); flyers(2, 8, -30, 4, 9, "#fffdf6", 1.4); for (let k = 0; k < 5; k++) { const u = (((t * 0.25 + k / 5) % 1) + 1) % 1; card(out, "wv", 400, 60, (p) => p.stroke([[20, 40], [110, 22], [200, 38], [290, 22], [380, 40]], 12, "rgba(255,255,255,.9)"), O3(-14 + 7 * k + 2 * u, 0.12, -34 - 6 * (k % 2)), 4 * (0.6 + 0.4 * Math.sin(u * 3.14)), 0.5, { soft: true }); } break;
    }
    case 9: { // to share
      lawyers((k) => O3(-0.44 + 0.44 * k + 0.04 * Math.sin(t * 19 + k * 2), 0.4, -10.95 + (k === 1 ? 0.16 : 0)), (k) => stand("angry", { facing: (k === 0 ? 1 : k === 2 ? -1 : 0) as -1 | 0 | 1, wave: k === 1 ? 0.9 : 0.6, headTilt: q((k - 1) * -7 + 4 * Math.sin(t * 13 + k), 4) })); fx2("suA", 220, 164, suitc("#c8743c"), O3(-0.52, 0.72, -10.6), 0.46, { rot: 0.1 * Math.sin(t * 15) }); fx2("suB", 220, 164, suitc("#4a7a9a"), O3(0.46, 0.7, -10.58), 0.44, { rot: -0.1 * Math.sin(t * 15) }); break;
    }
    case 10: { // men against gambling
      fx2("sng", 460, 620, signD("NO|GAMBLING", "#c2402e"), O3(0.03, 1.98 + 0.04 * Math.sin(t * 9), -2.3), 0.92, { rot: 0.07 * Math.sin(t * 7) }); for (const k of [0, 1]) P(14 + k, PRIM(k), `pr${k}`, O3(k ? 0.6 : -0.58, 0.03 * Math.abs(Math.sin(t * 8 + k)), -2), stand(ex<Expr>(t, [0, "stern"], [TT.T_GAMB - 0.1, "angry"]), { wave: q(0.72 + 0.2 * Math.sin(t * 12 + k * 2), 6), headTilt: q(4 * Math.sin(t * 6 + k), 4) })); break;
    }
    case 11: { // the horses
      const v = t - 22.27; for (const [k, z, d, c, m, s2] of [[0, -9.4, 0, "#8a4e30", "#3a2428", "#e8b040"], [1, -8.2, -1.7, "#d8d0c8", "#8a8490", "#3f7ab0"], [2, -7.2, -0.4, "#5a3a34", "#241726", "#d0483c"], [3, -8.8, -4.0, "#b87a48", "#fff0d0", "#5aa070"]] as const) { const ph = PH(t + k * 0.13, 2.3, 10), x = -3.4 + d + 4.4 * v; card(out, `hs${k}${ph}`, 900, 760, horse(ph, c, m, s2), O3(x, 1.22, z), 2.95, 2.49); blob(out, ...O3(x, 0, z), 1.6); for (let j = 0; j < 3; j++) { const u = (((t * 1.9 + j / 3 + k * 0.2) % 1) + 1) % 1; card(out, `hd${j}${q(u, 6)}`, 400, 300, smokeDraw(j + 1, q(0.7 * (1 - u), 10), "214,184,150"), O3(x - 0.9 - 1.3 * u, 0.25 + 0.4 * u, z + 0.1), 0.5 + 0.9 * u, 0.4 + 0.6 * u, { soft: true }); } }
      for (const [k, x] of [[0, -0.98], [1, 0.95]] as const) { const at = O3(x, 0, -4.1); P(14 + k, PRIM(k), `pr${k}`, at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_HORSE - 0.05, "shock"]), { wave: 0.6, headTilt: q((t > 23.4 ? 6 : 2) * Math.sin(t * 8 + k), 4) })); held("shr", 400, 280, share, at, k ? -0.05 : 0.05, 0.98, 0.14, 0.6, { rot: (k ? -1 : 1) * 0.08 + 0.05 * Math.sin(t * 12) }); } break;
    }
    case 12: { // the ministers
      for (let k = 0; k < 3; k++) { const at = CH(-0.72 + 0.72 * k, 0, -2.55 + (k === 1 ? 0.2 : 0)); P(16 + k, REV(k), `rv${k}`, at, stand(Math.floor(t * 2.4 + k) % 2 ? "relief_open" : "smile_closed", { noArms: false, wave: 0.2, headTilt: q(5 * Math.sin(t * 2.6 + k * 0.4), 4) })); held("clr", 80, 50, (p) => p.poly([[10, 10], [70, 10], [66, 42], [14, 42]], "#ffffff", 7), at, 0, 1.19, 0.05, 0.13); held("hym", 300, 214, hymn, at, 0, 0.94, 0.15, 0.4); } for (const d of [-1, 1]) { fx2("cndl2", 100, 220, (p) => { p.poly([[34, 90], [66, 90], [66, 210], [34, 210]], "#fff6dc", 8); p.poly([[50, 14], [68, 56], [50, 80], [32, 56]], "#ffb040", 7); }, CH(d * 1.32, 1.0, -3.1), 0.22); glowAt(CH(d * 1.32, 1.2, -3.0), 0.9); } motes(16, CH(0, 0, 0)[0], 1.9, CH(0, 0, -1.4)[2], 3.4); break;
    }
    case 13: { // the beer barrel
      const u = clamp01((t - 26.45) / 0.8), x = lerp(2.5, 0, 1 - (1 - u) * (1 - u)), hit = t > 27.2; for (let k = 0; k < 3; k++) { const at = CH(-0.66 + 0.66 * k, 0, -2.75 + (k === 1 ? 0.12 : 0)); P(16 + k, REV(k), `rv${k}`, at, stand(ex<Expr>(t, [0, "neutral"], [26.65, "shock"], [27.62 + 0.08 * k, k === 1 ? "lick" : k ? "grin" : "shock"]), { wave: k === 1 && t > 27.5 ? 0.75 : 0.5, headTilt: q((t > 26.6 ? 6 : 1) * Math.sin(t * 9 + k), 4) })); held("clr", 80, 50, (p) => p.poly([[10, 10], [70, 10], [66, 42], [14, 42]], "#ffffff", 7), at, 0, 1.19, 0.05, 0.13); if (k === 1 && t > 27.5) held("mug", 210, 240, mugD, at, 0.42, 1.38, 0.16, 0.26 * Math.min(1.1, pop(t, 27.5))); }
      const a = q(-x / 0.45 + 0.0, 16); fx2(`brl${a}`, 520, 520, barrel(a), CH(x, 0.48, -1.75), 0.98); if (hit) { const v = t - 27.2; fx2("spl", 400, 300, splat, CH(0.0, 0.98, -1.72), 0.5 * smooth(v / 0.12)); for (let k = 0; k < 8; k++) { const a2 = 0.5 + k * 0.3, y = 0.95 + 1.9 * Math.sin(a2) * v - 4.5 * v * v; if (y > 0) fx2("fdr", 60, 60, (p) => p.ell(30, 30, 20, 20, "#fffdf4", 7), CH(1.4 * Math.cos(a2) * v, y, -1.6), 0.09); } } break;
    }
    case 14: { // running for the house
      const v = t - 28; lawyers2(v); function lawyers2(v2: number) { for (const [k, d, z] of [[1, -0.95, -5.6], [0, 0.0, -5.2], [2, 0.9, -5.9]] as const) { const x = -2.5 + d + 1.45 * v2 + 0.22 * Math.sin(t * 3 + k * 2), at = O3(x, 0, z); sideW(10 + k, LAW[k], `law${k}`, at, 1, k === 1 ? "pained" : "angry", 2.9); fx2(`su${k}`, 220, 164, suitc(["#c8743c", "#4a7a9a", "#8a5a8a"][k]), [at[0] - 0.12 + 0.12 * Math.sin(t * 18), 0.66 + 0.05 * Math.sin(t * 18 + 1), at[2] + 0.12], 0.44, { rot: 0.2 * Math.sin(t * 18) }); const u = (((t * 2.6 + k * 0.3) % 1) + 1) % 1; card(out, `rd${q(u, 6)}`, 400, 300, smokeDraw(2, q(0.7 * (1 - u), 10), "240,214,170"), [at[0] - 0.5 - 0.6 * u, 0.15 + 0.25 * u, at[2]], 0.3 + 0.5 * u, 0.24 + 0.4 * u, { soft: true }); } } flyers(0, 8, -30, 3, 8, "#fffdf6", 1.4); break;
    }
    case 15: { // sold
      const sh = 0.1 * Math.exp(-Math.max(0, t - TT.T_SOLD) * 5) * Math.sin((t - TT.T_SOLD) * 26) * (t > TT.T_SOLD ? 1 : 0); fx2("sld", 460, 620, signD("SOLD", "#c2402e"), O3(0.33, 0.43 + 1.6 * (1 - glide01((t - TT.T_SOLD + 0.3) / 0.25)), -8.4), 0.88, { rot: sh }); dust("sg", O3(0.33, 0, -8.3), TT.T_SOLD - 0.05, 0.6, 0.6); P(20, TAN, "tan", O3(0.72, 0.4, -10.9), stand("grin", { wave: q(0.78 + 0.18 * Math.sin(t * 9), 6), headTilt: q(5 * Math.sin(t * 3), 4) })); P(10, LAW[0], "law0", O3(-0.08, 0, -8.9), stand(ex<Expr>(t, [0, "smile"], [31.05, "shock"], [31.75, "sad"]), { wave: t > 31.4 ? 0.1 : 0.5, headTilt: q(4 * Math.sin(t * 5), 4) })); break;
    }
    case 16: { // the last page
      const at = W(0, 0, -2.75); P(13, CLERK, "clk", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_LAST, "nervous"], [TT.T_NOJ - 0.05, "shock"]), { noArms: true, headTilt: q(3 * Math.sin(t * 4), 4) } as Partial<FrontOpts>)); held("gls", 300, 120, (p) => { for (const d of [-1, 1]) p.arc(150 + d * 62, 60, 44, 44, 0, 360, 11, INKC); p.stroke([[132, 54], [168, 54]], 10, INKC); }, at, 0, 1.475, 0.05, 0.38); fx2("pg", 900, 700, pageD, W(0, 1.17, -2.0), 0.6); const k = clamp01((t - 32.45) / 0.55); if (k < 0.5) fx2(`lf2${q(k, 24)}`, 900, 700, leafD(q(k, 24)), W(0, 1.17, -1.99), 0.6); for (const d of [-1, 1]) fx2("thm", 120, 160, (p) => { p.ell(60, 84, 34, 58, SK[3], 10); p.arc(60, 50, 20, 18, 200, 340, 6, INKC); }, W(0.275 * d, 1.05, -1.96), 0.085, { rot: 0.35 * d }); break;
    }
    case 17: { // everything else he had
      const op = 1.95 * glide01((t - 34.5) / 0.6); veh("sdoor", "", O(1.95, 0.16, -2.98), -op); if (op > 0.05) { fx2("gold", 430, 220, goldD, O(2.4, 0.46, -3.4), 0.78, { yaw: 0 }); fx2("gold", 430, 220, goldD, O(2.98, 0.44, -3.35), 0.66, { yaw: 0 }); fx2("sack", 280, 320, sackD, O(2.3, 1.13, -3.45), 0.48, { yaw: 0 }); fx2("mny", 310, 216, moneyD, O(2.88, 1.03, -3.4), 0.52, { yaw: 0 }); fx2("mny", 310, 216, moneyD, O(2.35, 1.66, -3.4), 0.5, { yaw: 0 }); glowAt(O(2.65, 1.1, -2.9), 2.4 * Math.min(1, op)); if (t > 35.75) sitting(O(2.92, 1.5, -3.3), 0.46 * Math.min(1.1, pop(t, 35.75)), 3, BC[2], 0, 0.5 + 0.5 * Math.sin(t * 10)); } for (let k = 0; k < 9; k++) { const u = t - 34.85 - 0.12 * k; if (u < 0 || u > 1.5) continue; fx2("bill", 300, 140, bill, O(2.65 + (hh(k, 3) - 0.5) * (0.6 + 1.6 * u), 1.4 + 1.5 * u - 1.5 * u * u, -2.9 + 1.3 * u), 0.3, { rot: 4 * u + k }); } break;
    }
    case 18: { // a Toronto mother
      const v = t - 36.67, x = -5.45 + 0.77 * v, n = t < 38.0 ? 1 : t < 38.5 ? 2 : 3; sideW(40, MUM(0), "mum0", O3(x, 0, -7.2), 1, ex<Expr>(t, [0, "smile"], [38, "grin"], [39.0, "laugh"]), 1.5); pram(O3(x + 0.86, 0.02 * Math.abs(Math.sin(t * 9)), -7.05), 1.25, 0, 3, n, 1, x); if (t > 38.65) sideW(41, KIDS(0), "kd0", O3(x - 0.75, 0, -7.35), 1, "smile", 2.0);
      for (const [k, t0] of [[1, 38.0], [2, 38.5]] as const) { const u = (t - t0) / 0.9; fly(O3(x + 0.5 + 3.2 * u, 2.35 + 0.35 * k + 1.0 * u * u, -7.1), 1.5, k, { be: 3, e: 2 }); } fly(O3(x - 3.6 + 1.7 * v, 3.9, -9.6), 1.6, 4, { be: 0 }); leaves(6, O3(x, 0, 0)[0], 0.4, -7.4, 3.6); break;
    }
    case 19: { // relatives
      const j = Math.sin(t * 13), at = (k: number): V3 => W([-0.56, 0.56, -0.19, 0.24][k] + (k < 2 ? 0.06 * j : 0.03 * Math.sin(t * 9 + k)), 0, k < 2 ? -2.5 : -3.2); for (const k of [2, 3]) P(50 + k, FOLK(k + 1), `f${k + 1}`, at(k), stand("angry", { wave: q(0.75 + 0.2 * Math.sin(t * 12 + k), 6), headTilt: q(5 * Math.sin(t * 9 + k), 4) })); for (const k of [0, 1]) P(50 + k, FOLK(k ? 6 : 1), `f${k ? 6 : 1}`, at(k), stand(k ? "pained" : "angry", { wave: 0.55, facing: (k ? -1 : 1) as -1 | 1, headTilt: q((k ? 7 : -7) + 4 * j, 4) })); fx2("will1", 400, 560, willD(1), W(0.07 * j, 1.12, -2.3), 0.44, { rot: 1.57 + 0.09 * j }); for (const d of [-1, 1]) fx2("hnd2", 80, 60, (p) => p.ell(40, 30, 28, 20, SK[1], 8), W(0.07 * j + d * 0.27, 1.12, -2.26), 0.11); for (let k = 0; k < 5; k++) { const u = (((t * 0.7 + k / 5) % 1) + 1) % 1; fx2("scr", 120, 90, (p) => { p.poly([[10, 14], [104, 8], [110, 76], [18, 82]], "#fff6dc", 8); for (const y of [30, 50]) p.stroke([[28, y], [88, y - 2]], 6, "#a8a2b8"); }, W(-1 + 2 * hh(k, 6), 2.6 - 1.7 * u, -2.0), 0.15, { rot: 3 * u + k }); } break;
    }
    case 20: { // judges
      for (let k = 0; k < 3; k++) { const dn = Math.sin(t * 11 + k * 2.1) > 0.2; P(60 + k, JUD(k), `jd${k}`, CO(-0.64 + 0.64 * k, 0.74, -3.45), stand(ex<Expr>(t, [0, "stern"], [TT.T_JUD + 0.05 + 0.15 * k, "angry"]), { prop: dn ? "gavelDown" : "gavelUp", facing: (k === 0 ? 1 : k === 2 ? -1 : 0) as -1 | 0 | 1, headTilt: q(5 * Math.sin(t * 8 + k), 4) }), { blob: false }); } for (let k = 0; k < 6; k++) { const u = (((t * 0.55 + k / 6) % 1) + 1) % 1; fx2("scr2", 160, 200, (p) => { p.poly([[10, 10], [150, 10], [150, 190], [10, 190]], "#fffaf0", 9); for (let i = 0; i < 5; i++) p.stroke([[32, 40 + i * 30], [126, 40 + i * 30]], 7, "#a8a2b8"); }, CO(-1.3 + 2.6 * hh(k, 6), 3.5 - 1.7 * u, -3.72), 0.26, { rot: 2.4 * u + k }); } break;
    }
    case 21: { // they kept coming
      const C2: [number, number, number, number][] = [[-0.98, 0, -2.0, 0], [0.98, 0, -2.0, 0], [0.0, 0, -1.7, TT.T_KEPT], [-0.52, 0.0, -2.6, 0], [0.52, 0.0, -2.6, 0], [-1.35, 0, -2.9, 0], [1.35, 0, -2.9, 0]]; C2.forEach(([x, y, z, t0], k) => { const s2 = t0 ? pop(t, t0) : 1; if (s2 > 0.05) fx2(`ct${k}${Math.floor(t * 2 + k) % 3 === 0 ? 2 : 3}`, 320, 340, cot(Math.floor(t * 2 + k) % 3 === 0 ? 2 : 3, BC[k % 6], k), NU(x, y + 0.47 * s2, z), 0.9 * s2); }); P(40, MUM(0), "mum0", NU(0, 0, -3.1), stand(ex<Expr>(t, [0, "tired"], [43.0, "shock"]), { wave: 0.6, headTilt: q(6 * Math.sin(t * 5), 4) })); babe(NU(-0.3, 1.0, -3.0), 0.5, 2, BC[4], 2, 0.4 + 0.08 * Math.sin(t * 9)); babe(NU(0.3, 0.98, -3.0), 0.5, 3, BC[1], 1, -0.4 + 0.08 * Math.sin(t * 9));
      for (const [k, sx, t0] of [[0, -1.25, 42.55], [1, 1.25, 42.95], [2, -1.25, 43.4], [3, 1.25, 43.75]] as const) { const u = (t - t0) / 1.0; if (u < 0 || u > 1.6) continue; fly(NU(sx + (sx < 0 ? 1 : -1) * 1.5 * u, 2.3 + 0.35 * Math.sin(u * 3), -3.6 + 1.9 * u), 1.0 + 0.4 * u, k, { be: 3, flip: sx > 0 }); } break;
    }
    case 22: { // extra
      const at = O3(-0.52, 0, -7.0); P(42, BOY, "boy", at, stand(ex<Expr>(t, [0, "grin"], [45.3, "laugh"]), { wave: q(0.75 + 0.2 * Math.sin(t * 13), 6), headTilt: q(5 * Math.sin(t * 7), 4) })); const k = pop(t, TT.T_NEWS - 0.1); if (k > 0.05) fx2("ppr", 500, 620, paperN, O3(0.3, 1.5 + 0.03 * Math.sin(t * 8), -6.55), 0.96 * k, { rot: -0.05 + 0.03 * Math.sin(t * 7) }); walker(33, FOLK(2), "f2", O3(1.6 - 0.5 * (t - 44.4), 0, -8.9), -1, 0, "shock", 1.4); for (let j = 0; j < 3; j++) fx2("stk", 300, 160, (p) => { p.poly([[14, 30], [286, 30], [286, 140], [14, 140]], "#f8f2e4", 11); p.stroke([[40, 62], [260, 62]], 14, INKC); p.stroke([[40, 100], [200, 100]], 8, "#a49cac"); p.stroke([[150, 32], [150, 138]], 10, "#a8743c"); }, O3(-1.12, 0.13 + 0.2 * j, -6.8), 0.6); break;
    }
    case 23: { // the Stork Derby
      const v = t - 45.8; for (const [n, z, d] of [[1, -9.6, 0.4], [2, -8.4, -1.6], [3, -7.3, -0.3], [4, -6.4, -2.7], [5, -9.0, -3.9]] as const) { const x = -2.4 + d + (3.0 + 0.3 * Math.sin(t * 2 + n)) * v; srun(O3(x, 0, z), 1.95, n, { be: n % 2 ? 3 : 4 }); for (let j = 0; j < 2; j++) { const u = (((t * 2.2 + j / 2 + n * 0.2) % 1) + 1) % 1; card(out, `hd${j}${q(u, 6)}`, 400, 300, smokeDraw(j + 1, q(0.7 * (1 - u), 10), "214,184,150"), O3(x - 0.5 - 1.0 * u, 0.2 + 0.35 * u, z + 0.1), 0.4 + 0.7 * u, 0.32 + 0.5 * u, { soft: true }); } } for (let k = 0; k < 10; k++) { const u = (((t * 0.4 + k / 10) % 1) + 1) % 1; fx2(`cf${k % 4}`, 40, 40, (p) => p.poly([[6, 10], [34, 6], [30, 34], [10, 30]], ["#f0c040", "#e0483c", "#4a94b0", "#fffaf0"][k % 4], 5), O3(-4 + 9 * hh(k, 2), 6 - 5 * u, -11 + 3 * hh(k, 3)), 0.16, { rot: 5 * t + k }); } break;
    }
    case 24: { // the Depression
      const v = t - 47.3; for (let k = 0; k < 6; k++) { const at = O3(SHOP - 2.9 + 1.12 * k + 0.12 * v, 0, -7.7 + 0.12 * (k % 2)); if (k === 3) { P(43, { ...MUM(2), dress: "#7a6a74", jacket: "#7a6a74" }, "mumg", at, stand("sad", { headTilt: q(4 * Math.sin(t * 1.6), 4) })); babe([at[0] + 0.06, 0.86, at[2] + 0.12], 0.46, 1, "#c8b8b0", 1, 0.3); } else P(70 + k, GREYF(k), `gy${k}`, at, stand((["sad", "tired", "stern", "sad", "tired", "sad"] as Expr[])[k], { headTilt: q(5 * Math.sin(t * 1.5 + k), 4), wave: 0.05 })); } P(80, { ...KIDS(2), jacket: "#8a8288" }, "kdg", O3(SHOP + 0.95 + 0.12 * v, 0, -6.9), stand("cry", { headTilt: q(4 * Math.sin(t * 2), 4) })); for (const [k, z] of [[0, -4.6], [1, -3.2]] as const) fx2("npw", 220, 180, (p) => { p.poly([[14, 30], [120, 12], [206, 40], [190, 150], [90, 166], [20, 140]], "#e8e2d6", 10); p.stroke([[44, 60], [160, 50]], 12, "#5a5464"); p.stroke([[50, 92], [150, 86]], 7, "#a49cac"); }, O3(SHOP - 3.4 + 2.3 * v + 1.6 * k, 0.4 + 0.3 * Math.abs(Math.sin(t * 5 + k)), z), 0.42, { rot: -4 * t + k }); leaves(12, O3(SHOP, 0, 0)[0], 0.3, -6, 7); break;
    }
    case 25: { // families with nothing
      veh("table", "", KI(0, 0, -1.85)); fx2(`ws${PH(t, 0.5, 8)}`, 900, 170, wash(PH(t, 0.5, 8)), KI(-0.1, 2.72, -3.0), 2.7, { yaw: 0 }); P(43, { ...MUM(2), dress: "#94788a", jacket: "#94788a" }, "mumk", KI(-0.42, 0, -3.05), stand(ex<Expr>(t, [0, "sad"], [50.3, "teary"]), { headTilt: q(4 * Math.sin(t * 2), 4) })); P(44, DAD, "dad", KI(0.42, 0, -3.05), stand("tired", { wave: t > 50.3 ? 0.45 : 0.1, headTilt: q(4 * Math.sin(t * 2 + 2), 4) })); for (let k = 0; k < 4; k++) P(45 + k, KIDS(k), `kd${k}`, KI(-0.63 + 0.42 * k, 0.14, -2.55), stand((["sad", "cry", "sad", "teary"] as Expr[])[k], { headTilt: q(5 * Math.sin(t * 2.4 + k), 4) }), { blob: false }); fx2("pot", 400, 170, potato, KI(0, 1.0, -1.7), 0.5); sitting(KI(-0.72, 0.9, -1.75), 0.44, 2, BC[4], 1, 0.5 + 0.5 * Math.sin(t * 6)); break;
    }
    case 26: { // racing for a fortune
      const v = t - 50.8; for (const [k, z, d] of [[2, -9.4, 0.5], [1, -8.0, -1.7], [3, -7.0, 0.1], [0, -6.0, -2.4]] as const) { const x = -2.6 + d + 2.15 * v + 0.25 * Math.sin(t * 2 + k); sideW(40 + k, MUM(k), `mum${k}`, O3(x, 0, z), 1, k % 2 ? "stern" : "pained", 3.0); pram(O3(x + 0.88, 0.05 * Math.abs(Math.sin(t * 17 + k)), z + 0.12), 1.25, k, k % 2 ? 3 : 4, 2, 1, x); for (let j = 0; j < 2; j++) { const u = (((t * 2.2 + j / 2 + k * 0.2) % 1) + 1) % 1; card(out, `hd${j}${q(u, 6)}`, 400, 300, smokeDraw(j + 1, q(0.7 * (1 - u), 10), "214,184,150"), O3(x - 0.4 - 0.9 * u, 0.18 + 0.3 * u, z + 0.1), 0.4 + 0.6 * u, 0.32 + 0.45 * u, { soft: true }); } } { const x = -0.6 + 2.0 * v, y = 3.6 + 0.12 * Math.sin(t * 5); fly(O3(x, y, -8.4), 2.0, 5, { be: 3, e: 2 }); fx2("sack", 280, 320, sackD, O3(x - 0.2, y - 0.95, -8.35), 0.72, { rot: 0.14 * Math.sin(t * 6) }); fx2("rpe", 40, 200, (p) => p.stroke([[20, 6], [20, 194]], 12, INKC), O3(x - 0.2, y - 0.42, -8.45), 0.09); } break;
    }
    case 27: { // Halloween 1936
      const gl = Math.floor(t * 7) % 2; fx2(`pk${gl}`, 300, 260, pumpkin(gl), O3(6.98, 0.42, -7.2), 0.72); fx2(`pk${gl}`, 300, 260, pumpkin(gl), O3(9.15, 0.36, -7.6), 0.56); glowAt(O3(6.98, 0.3, -7.1), 1.5); const G2 = (k: number, x: number, z: number, s2: number, bl: boolean) => { const ph = PH(t + k * 0.3, 1.4, 8), y = 0.06 * Math.abs(Math.sin(t * 6 + k)); fx2(`gh${ph}${k % 2}`, 300, 530, ghostD(k % 2, ph), O3(x, s2 * 0.88 + y, z), s2, { rot: 0.05 * Math.sin(t * 5 + k) }); if (bl) fx2("gbl", 200, 80, (p) => { p.poly([[10, 14], [190, 46], [12, 62]], BILL, 10); }, O3(x + 0.34, 1.12 + y, z + 0.05), 0.5); blob(out, ...O3(x, 0, z), 0.9); }; G2(0, 7.62, -7.3, 0.72, false); G2(1, 8.42, -7.0, 0.82, true); P(46, KIDS(1), "kd1", O3(8.98, 0, -8.2), stand("grin", { prop: "bag", headTilt: q(5 * Math.sin(t * 5), 4) })); leaves(12, O3(8, 0, 0)[0], 0.3, -7, 4.5); for (let k = 0; k < 4; k++) farS(O3(4 + 2.2 * (t - 52.6) + 1.7 * k, 8.4 + 0.8 * (k % 2), -15), 1.4, k); break;
    }
    case 28: { // time runs out
      const s2 = q(clamp01(1 - (t - 54.2) / 1.95), 60), dn = t > TT.T_OUT + 0.12; for (const [k, x] of [[0, -11.02], [2, -8.98]] as const) { P(40 + k, MUM(k), `mum${k}`, O3(x, 0, -4.7), stand(dn ? "shock" : "nervous", { wave: dn ? 0.75 : 0.55, headTilt: q((dn ? 7 : 4) * Math.sin(t * 6 + k), 4) })); babe(O3(x + (k ? -0.12 : 0.12), 0.72, -4.55), 0.5, dn ? 4 : 0, BC[k], k, k ? 0.25 : -0.25); } fx2(`hg${s2}`, 420, 640, hglass(s2), O3(-10, 1.52 + (dn ? 0.03 * Math.exp(-(t - 56.1) * 5) * Math.sin(t * 50) : 0), -4), 1.18); glowAt(O3(-10, 1.5, -4.2), 3.0); if (!dn) { sweat(O3(-11.02, 0, -4.7), 2); sweat(O3(-8.98, 0, -4.7), 2); } for (let k = 0; k < 5; k++) farS(O3(-14 + 3.4 * (t - 54.4) + 1.6 * k, 5.6 + 0.7 * (k % 3), -12), 1.5, k); break;
    }
    case 29: { // a tie
      const z = t < TT.T_TIE ? -5.6 - 8 * (TT.T_TIE - t) : -5.6 + 2.2 * (t - TT.T_TIE), cut2 = q(clamp01((t - TT.T_TIE) / 0.3), 10); for (let k = 0; k < 4; k++) front(O3(30 + (k % 2 ? 0.78 : -0.78) * (k < 2 ? 1 : 0.86), (k < 2 ? 1.5 : 2.55) + 0.1 * Math.sin(t * 7 + k * 1.6), z - 0.12 * k), 1.6, k, t > TT.T_TIE ? 0 : 1, 3, 2.8); fx2(`tp${cut2}`, 1000, 220, tapeD(cut2), O3(30, 1.2, -5.4), 4.7); if (cut2 > 0) for (let k = 0; k < 34; k++) { const u = t - TT.T_TIE, a = hh(k, 1) * 3.14, r = 1.5 + 3 * hh(k, 2); fx2(`cf${k % 4}`, 40, 40, (p) => p.poly([[6, 10], [34, 6], [30, 34], [10, 30]], ["#f0c040", "#e0483c", "#4a94b0", "#fffaf0"][k % 4], 5), O3(30 + r * Math.cos(a) * u * 2.4, 2.4 + r * Math.sin(a) * u * 2.2 - 2 * u * u, -5.2 + 1.5 * hh(k, 5)), 0.17, { rot: 9 * u + k }); } break;
    }
    case 30: { // four mothers, nine each
      const N9: [number, number, number][] = [[-0.69, 0, 0.95], [-0.23, 0, 1.0], [0.23, 0, 1.0], [0.69, 0, 0.95], [-0.46, 0.44, 0.7], [0, 0.46, 0.72], [0.46, 0.44, 0.7], [-0.25, 0.86, 0.45], [0.25, 0.86, 0.45]]; for (let m = 0; m < 4; m++) { const x = -28.3 + 2.15 * m; P(40 + m, MUM(m), `mum${m}`, O3(x, 0, -8.6), stand(ex<Expr>(t, [0, "smile"], [TT.T_NINE - 0.05 + 0.06 * m, "laugh"]), { wave: q(0.72 + 0.22 * Math.sin(t * 9 + m), 6), headTilt: q(5 * Math.sin(t * 4 + m), 4) })); N9.forEach(([dx, y, dz], k) => { const s2 = pop(t, TT.T_NINE - 0.75 + 0.095 * k + 0.03 * m); if (s2 > 0.05) sitting(O3(x + dx, y, -8.6 + dz), 0.54 * Math.min(1.15, s2), (k + m + Math.floor(t * 1.5)) % 5 === 0 ? 0 : 3, BC[(m * 2 + (k % 2)) % 6], k + m, 0.5 + 0.5 * Math.sin(t * 7 + k * 1.7)); }); } fly(O3(-30 + 3.2 * (t - 58.27), 3.6, -9.4), 1.9, 2, { be: 3, e: 2 }); fly(O3(-33.4 + 3.4 * (t - 58.27), 4.4, -9.6), 1.8, 3, { be: 3, e: 2 }); break;
    }
    case 31: { // the envelope
      const at = KI(-0.24, 0, -2.45), op = t > 61.2; P(40, MUM(0), "mum0", at, stand(ex<Expr>(t, [0, "nervous"], [61.15, "shock"], [61.5, "laugh"]), { wave: 0.55, headTilt: q(5 * Math.sin(t * 6), 4) })); P(44, DAD, "dad", KI(0.46, 0, -3.1), stand(ex<Expr>(t, [0, "neutral"], [61.25, "shock"]), { wave: 0.4, headTilt: q(4 * Math.sin(t * 4), 4) })); if (!op) held("env", 320, 220, envel, at, 0.12, 1.02, 0.2, 0.46, { rot: 0.06 * Math.sin(t * 9) }); else { held("chq", 900, 440, cheque, at, 0.08, 0.8, 0.2, 0.66 * Math.min(1.1, pop(t, 61.2)), { rot: 0.05 * Math.sin(t * 9) }); glowAt(near(at, 0.08, 1.05, -0.3), 1.7); } sitting(KI(-0.78, 0.0, -2.0), 0.5, op ? 3 : 0, BC[0], 0, op ? 1 : 0); break;
    }
    case 32: { // 110,000 dollars
      const at = KI(0, 0, -2.6), y = 1.0 + 0.006 * Math.sin(t * 5); P(40, MUM(0), "mum0", at, stand(ex<Expr>(t, [0, "shock"], [62.9, "laugh"], [63.6, "grin"]), { noArms: true, headTilt: q(5 * Math.sin(t * 6), 4) } as Partial<FrontOpts>)); fx2("chq", 900, 440, cheque, KI(0, y, -1.7), 0.5 * lerp(1.12, 1, clamp01((t - 61.87) / 0.25)), { rot: 0.012 * Math.sin(t * 3) }); for (const d of [-1, 1]) fx2("thm0", 120, 160, (p) => { p.ell(60, 84, 34, 58, SK[0], 10); p.arc(60, 50, 20, 18, 200, 340, 6, INKC); }, KI(0.228 * d, y - 0.11, -1.66), 0.085, { rot: 0.3 * d }); if (t > 63.05) sitting(KI(0.27, 1.15, -1.95), 0.26 * Math.min(1.1, pop(t, 63.05)), 3, BC[3], 1, 0.5 + 0.5 * Math.sin(t * 10)); for (let k = 0; k < 9; k++) { const u = (((t * 0.5 + k / 9) % 1) + 1) % 1; fx2("bill", 300, 140, bill, KI(-0.75 + 1.5 * hh(k, 2), 2.3 - 1.6 * u, -2.9 - 0.4 * hh(k, 4)), 0.2, { rot: 0.7 * Math.sin(t * 3 + k * 2) }); } break;
    }
    case 33: { // the man with no children
      const wk = t > TT.T_LEFT - 0.05 && t < TT.T_LEFT + 0.42; port(O(0, 2.36, -3.7), 1.42, wk, t > TT.T_LEFT - 0.05); fx2("hat", 360, 200, (p) => { p.ell(180, 150, 160, 34, "#5a4a4a", 12); p.poly([[84, 140], [92, 56], [150, 40], [180, 58], [212, 40], [268, 56], [276, 140]], "#5a4a4a", 12); p.poly([[86, 112], [274, 112], [276, 140], [84, 140]], "#c2402e", 8); }, O(-0.42, 1.03, -1.9), 0.5); fx2("cndl", 100, 220, (p) => { p.poly([[34, 90], [66, 90], [66, 190], [34, 190]], "#fff6dc", 8); p.ell(50, 194, 40, 14, "#e8b040", 8); p.poly([[50, 14], [68, 56], [50, 80], [32, 56]], "#ffb040", 7); }, O(0.62, 1.16, -1.9), 0.25); glowAt(O(0.62, 1.34, -1.8), 1.2 + 0.1 * Math.sin(t * 13)); motes(16, O(0, 0, 0)[0], 2.1, O(0, 0, -2.4)[2], 2.6); break;
    }
    case 34: { // thirty-six of them
      const J = t - TT.T_36K; for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) { const i2 = r * 9 + k, w0 = J - 0.03 * k - 0.05 * r, y = w0 > 0 ? 0.22 * Math.abs(Math.sin(w0 * 8)) * Math.exp(-w0 * 0.9) : 0; sitting(O3(STEP - 2.6 + 0.65 * k, 0.5 * (r + 1) + y, -9.35 - 0.8 * r), 0.6, (i2 * 7 + Math.floor(t * 1.2 + i2 * 0.37)) % 7 === 0 ? 0 : i2 % 11 === 5 ? 2 : i2 % 13 === 7 ? 1 : 3, BC[(r + (k % 2) * 3) % 6], i2, i2 % 13 === 7 ? 0 : 0.5 + 0.5 * Math.sin(t * 6 + i2 * 1.3)); }
      for (let m = 0; m < 4; m++) P(40 + m, MUM(m), `mum${m}`, O3(STEP - 1.95 + 1.3 * m, 2.5, -12.5), stand(m % 2 ? "laugh" : "grin", { wave: q(0.75 + 0.2 * Math.sin(t * 8 + m), 6), headTilt: q(5 * Math.sin(t * 3 + m), 4) })); const wk = t > 69.75 && t < 70.25; port(O3(STEP, 5.72, -12.7), 1.75, wk, t > 69.7); for (const [k, d, y, z, sp] of [[0, 1, 7.2, -12, 1.5], [1, -1, 8.0, -12.4, 1.4]] as const) fly(O3(STEP + d * (-3.6 + sp * (t - 67.3) * 0.62), y + 0.15 * Math.sin(t * 4 + k), z), 2.1, k, { be: 3, e: 2, flip: d < 0 }); for (let k = 0; k < 26; k++) { const u = (((t * 0.28 + hh(k, 9)) % 1) + 1) % 1; if (t > TT.T_36K) fx2(`cf${k % 4}`, 40, 40, (p) => p.poly([[6, 10], [34, 6], [30, 34], [10, 30]], ["#f0c040", "#e0483c", "#4a94b0", "#fffaf0"][k % 4], 5), O3(STEP + (k % 2 ? 1 : -1) * (1.3 + 2.3 * hh(k, 2)), 8.6 - 7.6 * u, -8.6 - 2 * hh(k, 3)), 0.15 * Math.min(1, u * 8), { rot: 4 * t + k }); } break;
    }
  }
  return out;
};
