// The Warship That Sank on Day One: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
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
import { SAILS as TT_SAILS, PORTZ as TT_PORTZ, PORTY as TT_PORTY, hullX as TT_HX } from "./world_sets";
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
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const thought = (draw: (p: Pen) => void) => (p: Pen) => {
  p.ell(250, 160, 220, 140, "#ffffff", 10); p.ell(110, 320, 30, 24, "#ffffff", 8); p.ell(70, 360, 16, 13, "#ffffff", 6);
  p.g.save(); p.g.translate(120, 50); p.g.scale(0.52, 0.52); draw(p); p.g.restore();
};



// ---------------- our cast (all original designs) ----------------
const { Rm, at3, W, pose, DK, QY, SY } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#e2ab80", "#f2cda6"];
/** King Gustav II Adolf: a golden beard, a buff coat, a great plumed hat */
const KING: Outfit = { jacket: "#d8a850", pants: "#8a3a34", boots: "#4a2c20", hat: "hair", hair: "#d8a040", beard: "#d8a040", moustache: "#d8a040", buttons: "#fff2d0", sash: "#3a66a8", skin: SK[3] };
/** Admiral Fleming: navy blue, dark moustache, white plume */
const ADM: Outfit = { jacket: "#2f4a7c", pants: "#26304c", boots: "#2a1e20", hat: "hair", hair: "#3a2822", moustache: "#3a2822", buttons: "#f0c040", sash: "#c8323a", skin: SK[1] };
const SAIL = (v: number): Outfit => ({ jacket: ["#d8d0bc", "#5a86a4", "#b86a44", "#7a9a68", "#c8a45c"][v % 5], pants: ["#4a5a74", "#6a4a3c", "#5a5a48"][v % 3], boots: "#2a2022", hat: v % 4 === 3 ? "hair" : "cap", cap: ["#c8483c", "#3f6a8c", "#d89a3c", "#5a7a4c"][(v * 3) % 4], hair: ["#8a5a34", "#d8a050", "#3a2a22", "#b8622c"][v % 4], beard: v % 3 === 1 ? ["#8a5a34", "#d8a050", "#3a2a22", "#b8622c"][v % 4] : undefined, belt: "#3a2a22", skin: SK[v % 4] });
const TOWN = (v: number): Outfit => v % 2 ? { jacket: ["#a84a44", "#4a7a8c", "#c88a3c", "#6a8a5a", "#8a5a84"][v % 5], pants: "#3a3040", boots: "#2a2022", dress: ["#4a6a8c", "#c86a4a", "#5a8a6a", "#b84a5a", "#d8a04c"][(v * 3) % 5], hat: v % 4 === 1 ? "mobcap" : "bonnet", cap: ["#f6eedc", "#e8d4a8", "#d86a5a"][v % 3], hair: ["#d8a050", "#8a5a34", "#b8622c"][v % 3], skin: SK[v % 4] }
  : { jacket: ["#7a5a8a", "#4a7a5a", "#b8643c", "#3f5a84", "#c89a4c"][(v >> 1) % 5], pants: ["#4a3a34", "#3a4458"][v % 2], boots: "#2a2022", hat: v % 6 === 0 ? "cap" : "fedora", cap: ["#4a3a44", "#8a5a34", "#3f5a4a"][v % 3], hair: ["#8a5a34", "#3a2a22", "#d8a050"][v % 3], beard: v % 6 === 2 ? "#b8622c" : undefined, moustache: v % 6 === 4 ? "#3a2a22" : undefined, buttons: "#f0e0b8", skin: SK[(v + 1) % 4] };
/** the inquiry: black gowns, big white ruffs */
const JUDGE = (v: number): Outfit => ({ jacket: ["#2e2a3a", "#3a2c3c", "#28303e", "#352a2a"][v % 4], pants: "#241e2a", boots: "#1a1620", hat: v % 3 === 2 ? "hair" : "fedora", cap: "#241e2a", hair: ["#c8c4cc", "#6a4028", "#e8e4e0"][v % 3], beard: v % 2 ? ["#c8c4cc", "#6a4028", "#e8e4e0"][v % 3] : undefined, moustache: v % 2 ? undefined : ["#c8c4cc", "#6a4028", "#e8e4e0"][v % 3], buttons: "#d8a840", skin: SK[v % 4] });
const CARVE: Outfit = { jacket: "#c8a45c", pants: "#5a4a3c", boots: "#2a2022", hat: "cap", cap: "#5a7a8c", hair: "#c8c4cc", beard: "#c8c4cc", skin: SK[1], buttons: "#fff2d0" };
const DIVER: Outfit = { jacket: "#c89a54", pants: "#b88a48", boots: "#4a4250", belt: "#4a4250", hat: "hair", hair: "#d8a050", skin: SK[0] };
const MODERN = (v: number): Outfit => v % 2 ? { jacket: ["#e86a5a", "#4aa0b0", "#f0b840", "#8a6ac0", "#6aaa5a"][v % 5], pants: "#3f5a84", boots: "#f4f0ec", hat: "long", hair: ["#d8a050", "#3a2a22", "#b8622c", "#6a4028"][(v >> 1) % 4], skin: SK[v % 4] }
  : { jacket: ["#3f7ab0", "#d8883c", "#5a9a6a", "#c84a54", "#f0e6d0"][(v >> 1) % 5], pants: ["#4a4a60", "#8a7a5a"][(v >> 1) % 2], boots: "#f4f0ec", hat: v % 4 ? "hair" : "cap", cap: "#d84a3c", hair: ["#3a2a22", "#d8a050", "#8a5a34"][v % 3], buttons: "#fff6dc", skin: SK[(v + 1) % 4] };
const GUARD: Outfit = { jacket: "#2c3a5a", pants: "#2c3a5a", boots: "#1a1620", hat: "cap", cap: "#2c3a5a", hair: "#8a5a34", moustache: "#8a5a34", buttons: "#f0c040", skin: SK[0] };

// ---- effect drawings and props ----
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = (seed: number, a: number, c = "200,196,190") => (p: Pen) => {
  const g = p.g;
  for (let i = 0; i < 7; i++) { const x = 200 + 130 * Math.sin(seed * 3 + i * 1.9), y = 170 + 60 * Math.cos(seed * 2 + i * 2.3), r = 70 + 30 * Math.sin(i * 1.3 + seed);
    g.fillStyle = `rgba(${c},${(a * (0.55 + 0.1 * (i % 3))).toFixed(3)})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 7); g.fill(); }
};
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };
/** a broad felt hat with a curling plume (460 x 250) */
const bigHat = (c: string, pl: string) => (p: Pen) => { p.stroke([[300, 128], [352, 58], [410, 44], [440, 84], [420, 120]], 50, INKC); p.stroke([[300, 128], [352, 58], [410, 44], [440, 84], [420, 120]], 31, pl); p.poly([[128, 180], [148, 62], [190, 44], [262, 44], [304, 62], [322, 180]], c, 13); p.poly([[131, 150], [319, 150], [322, 182], [128, 182]], "#d8a840", 9); p.ell(225, 194, 212, 34, c, 13); };
const ruff = (p: Pen) => { p.ell(150, 60, 138, 46, "#fffaf0", 11); for (let i = 0; i < 13; i++) { const a = (i / 12) * Math.PI; p.stroke([[150 - 74 * Math.cos(a), 60 + 20 * Math.sin(a)], [150 - 124 * Math.cos(a), 60 + 38 * Math.sin(a)]], 6, "#b8b0b8"); } };
const lace = (p: Pen) => { p.poly([[20, 20], [240, 20], [262, 66], [196, 98], [130, 62], [64, 98], [-2, 66]].map(([x, y]) => [x + 10, y] as P2), "#fffaf0", 10); };
/** the Swedish flag of the time: three tails; ph = how it flaps */
const flagD = (ph: number, limp = 0) => (p: Pen) => { const w = (x: number) => (limp ? 60 * Math.sin(x / 260) : 14 * Math.sin(ph * 6.283 - x * 0.016) * (x / 420)), Y = (x: number, y: number) => y + 40 + w(x) + limp * x * 0.55, L: P2[] = []; const sx = (x: number) => x * (1 - 0.45 * limp);
  for (let x = 0; x <= 400; x += 40) L.push([sx(x) + 12, Y(x, 0)]); L.push([sx(520) + 12, Y(520, 30)], [sx(430) + 12, Y(430, 78)], [sx(540) + 12, Y(540, 110)], [sx(430) + 12, Y(430, 142)], [sx(520) + 12, Y(520, 190)]); for (let x = 400; x >= 0; x -= 40) L.push([sx(x) + 12, Y(x, 220)]); p.poly(L, "#2f62a8", 12);
  const C: P2[] = []; for (let x = 0; x <= 520; x += 40) C.push([sx(x) + 12, Y(x, 110)]); p.stroke(C, 40, "#f4c83c"); p.stroke([[sx(150) + 12, Y(150, 8)], [sx(150) + 12, Y(150, 212)]], 40, "#f4c83c"); };
const leafD = (p: Pen) => { p.poly([[20, 80], [50, 30], [110, 12], [150, 20], [140, 62], [96, 104], [44, 104]], "#7ab84c", 10); p.stroke([[8, 116], [60, 74], [130, 32]], 8, INKC); };
const windD = (ph: number, a: number) => (p: Pen) => { p.g.globalAlpha = a; for (const [y, l, o] of [[60, 400, 0], [130, 490, 0.3], [200, 360, 0.6]] as const) { const x0 = 20 + 120 * ((ph + o) % 1), L: P2[] = []; for (let i = 0; i <= 12; i++) L.push([x0 + (i / 12) * l, y + 12 * Math.sin(i * 0.6 + o * 9)]); p.stroke(L, 13, "#ffffff"); p.arc(x0 + l, y - 26, 28, 26, -80, 90, 13, "#ffffff"); } p.g.globalAlpha = 1; };
/** a splash crown (500 x 360), k 0..1 */
const splash = (k: number, sd: number) => (p: Pen) => { const g = p.g; g.globalAlpha = Math.min(1, (1 - k) * 2.2); for (let i = 0; i < 9; i++) { const a = Math.PI * (0.12 + 0.76 * (i / 8)), r = (90 + 190 * k) * (0.75 + 0.35 * hh(i, sd)), x = 250 - r * Math.cos(a) * 1.15, y = 330 - r * Math.sin(a) * (1.25 - 0.4 * k); p.stroke([[250 - 60 * Math.cos(a), 330], [x, y]], 34 * (1 - 0.6 * k), "#e8f8ff"); p.ell(x, y, 20 * (1 - 0.5 * k), 24 * (1 - 0.5 * k), "#ffffff", 0); } p.ell(250, 330, 120 + 110 * k, 24, "#d8f0fa", 0); g.globalAlpha = 1; };
/** white water round something in the sea (800 x 260) */
const foam = (ph: number) => (p: Pen) => { for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283, r = 1 + 0.1 * Math.sin(ph * 6.283 + i * 2.1); p.ell(400 + 330 * r * Math.cos(a), 130 + 88 * r * Math.sin(a), 46 + 14 * Math.sin(ph * 6.283 + i), 20, "rgba(255,255,255,.9)", 0); } };
const jet = (ph: number) => (p: Pen) => { const L: P2[] = [[300, 60], [230, 70], [160, 130], [110, 260], [90, 420]]; p.stroke(L, 110, "rgba(120,196,216,.95)"); p.stroke(L.map(([x, y]) => [x + 14 * Math.sin(ph * 6.283 + y * 0.03), y] as P2), 58, "#c8ecf6"); p.stroke(L.map(([x, y]) => [x + 22 * Math.sin(ph * 6.283 + 2 + y * 0.04), y] as P2), 18, "#ffffff"); for (let i = 0; i < 6; i++) p.ell(60 + 26 * i + 10 * Math.sin(ph * 6.283 + i), 430 - 14 * Math.abs(Math.sin(ph * 6.283 + i * 1.3)), 30, 20, "#ffffff", 0); };
const fish = (ph: number, c: string) => (p: Pen) => { const w = 12 * Math.sin(ph * 6.283); p.poly([[52, 60], [10, 26 + w], [14, 96 + w]], c, 9); p.ell(112, 60, 72, 36, c, 9); p.ell(150, 50, 9, 9, "#ffffff", 4); p.ell(152, 50, 4, 4, INKC, 0); p.stroke([[100, 34], [92, 86]], 6, INKC); };
/** the brass diving helmet (340 x 340) */
const helmet = (p: Pen) => { p.poly([[50, 250], [290, 250], [326, 320], [14, 320]], "#c8963c", 13); p.ell(170, 150, 128, 128, "#e0ac48", 14); p.ell(170, 156, 74, 74, "#8a6430", 11); };
const lionP = (p: Pen) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; p.ell(200 + 128 * Math.cos(a), 190 + 128 * Math.sin(a), 48, 48, "#8a5a34", 11); } p.ell(200, 190, 130, 128, "#b07a48", 0); p.ell(200, 200, 96, 100, "#c08a54", 11); for (const s of [-1, 1]) { p.ell(200 + s * 38, 176, 17, 22, "#fff4d8", 8); p.ell(200 + s * 36, 180, 7, 9, INKC, 0); p.stroke([[200 + s * 16, 138], [200 + s * 62, 146]], 14, INKC); p.arc(200 + s * 22, 236, 22, 18, 10, 170, 10, INKC); } p.poly([[176, 208], [224, 208], [200, 236]], INKC, 4); p.poly([[182, 256], [218, 256], [200, 290]], "#d8604a", 8); };
/** the plan of the ship, signed by the king (640 x 520) */
const plan = (p: Pen) => { p.poly([[16, 24], [624, 12], [628, 500], [12, 508]], "#f6e8c4", 14); p.poly([[96, 250], [150, 330], [430, 330], [540, 236], [430, 262], [190, 262], [176, 196], [100, 184]], "#c8986a", 10); for (const [x, h] of [[210, 150], [320, 186], [430, 140]] as const) { p.stroke([[x, 262], [x, 262 - h]], 10, INKC); p.poly([[x - 40, 262 - h + 24], [x + 40, 262 - h + 24], [x + 46, 262 - h + 92], [x - 46, 262 - h + 92]], "#fffaf0", 8); } for (let i = 0; i < 7; i++) for (const y of [282, 306]) p.ell(196 + i * 38, y, 7, 7, INKC, 0); label(p, "Gustav Adolf", 270, 432, 84, "#2a3a8a", "cursive, serif", 430); p.stroke([[90, 478], [440, 470]], 7, "#2a3a8a"); p.ell(540, 424, 54, 54, "#c8323a", 11); p.ell(540, 424, 30, 30, "#e05a50", 0); };
const sheet = (p: Pen) => { p.poly([[14, 14], [226, 24], [218, 296], [10, 286]], "#fbf2da", 11); for (const y of [80, 130, 180, 230]) p.stroke([[46, y], [y === 230 ? 130 : 188, y + 4]], 9, "#a89c98"); };
const mallet = (p: Pen) => { p.stroke([[70, 300], [70, 100]], 38, INKC); p.stroke([[70, 300], [70, 100]], 20, "#c89a64"); p.poly([[10, 20], [130, 20], [130, 112], [10, 112]], "#8a5a34", 12); };
const brush = (c: string) => (p: Pen) => { p.stroke([[40, 290], [40, 90]], 26, INKC); p.stroke([[40, 290], [40, 90]], 11, "#c89a64"); p.poly([[16, 100], [64, 100], [70, 40], [40, 8], [12, 44]], c, 10); };
const finger = (p: Pen) => { p.stroke([[20, 90], [150, 80]], 56, INKC); p.stroke([[20, 90], [150, 80]], 36, "#2e2a3a"); p.ell(176, 78, 34, 30, "#f2cda6", 10); p.stroke([[196, 70], [262, 62]], 30, INKC); p.stroke([[196, 70], [262, 62]], 13, "#f2cda6"); };
const camera = (p: Pen) => { p.poly([[14, 50], [226, 50], [226, 180], [14, 180]], "#3a3a48", 12); p.poly([[80, 24], [160, 24], [160, 52], [80, 52]], "#3a3a48", 10); p.ell(120, 116, 46, 46, "#8ab8d0", 11); p.ell(120, 116, 20, 20, "#2a3a50", 0); };
const fan = (ph: number) => (p: Pen) => { p.stroke([[150, 200], [150, 460]], 40, INKC); p.stroke([[150, 200], [150, 460]], 22, "#d8dce4"); p.ell(150, 470, 86, 22, "#d8dce4", 11); p.ell(150, 140, 126, 126, "#eef4fa", 12); p.g.save(); p.g.translate(150, 140); p.g.rotate(ph * 6.283); for (let k = 0; k < 4; k++) { p.g.rotate(1.571); p.ell(0, -52, 24, 46, "#5aa0c8", 7); } p.g.restore(); p.ell(150, 140, 20, 20, "#3a4a66", 0); for (const r of [62, 100]) p.arc(150, 140, r, r, 0, 360, 6, "#7a8494"); };
const hatFloat = (p: Pen) => { p.ell(130, 90, 118, 24, "#8a5a34", 11); p.poly([[72, 86], [84, 34], [176, 34], [188, 86]], "#8a5a34", 11); p.poly([[73, 66], [187, 66], [189, 86], [71, 86]], "#c8323a", 6); };
/** a crisp cartoon puff of gun smoke (400 x 320), k = how full it still is */
const puffC = (sd: number, k: number) => (p: Pen) => { const C: [number, number, number][] = []; for (let i = 0; i < 7; i++) { const a = i * 0.9 + sd; C.push([200 + 92 * k * Math.cos(a) * (0.6 + 0.5 * hh(i, sd)), 160 + 58 * k * Math.sin(a), (44 + 30 * hh(i, sd + 4)) * k]); } C.push([200, 160, 84 * k]); for (const [x, y, r] of C) p.ell(x, y, r + 9, r + 9, INKC, 0); for (const [x, y, r] of C) p.ell(x, y, r, r, "#f6f0e6", 0); for (const [x, y, r] of C.slice(0, 4)) p.ell(x - r * 0.2, y - r * 0.24, r * 0.56, r * 0.5, "#ffffff", 0); };
const flash = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 4, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,250,1)"); gr.addColorStop(0.35, "rgba(255,226,140,.85)"); gr.addColorStop(1, "rgba(255,170,60,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const ray = (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 0, 800); gr.addColorStop(0, "rgba(150,230,225,.34)"); gr.addColorStop(1, "rgba(150,230,225,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(80, 0); g.lineTo(120, 0); g.lineTo(200, 800); g.lineTo(0, 800); g.fill(); };
const drip = (ph: number) => (p: Pen) => { for (let i = 0; i < 4; i++) { const x = 30 + i * 46; p.stroke([[x, 0], [x + 5 * Math.sin(ph * 6.283 + i), 200], [x, 400]], 14 + 5 * Math.sin(ph * 6.283 + i * 2), "rgba(226,246,252,.8)"); } };
const hourglass = (ph: number) => (p: Pen) => { p.poly([[40, 40], [160, 40], [112, 150], [160, 260], [40, 260], [88, 150]], "#e8f4fa", 10); p.poly([[62, 84 + 30 * ph], [138, 84 + 30 * ph], [104, 146], [96, 146]], "#e8b850", 0); p.poly([[52, 252], [148, 252], [100, 226 - 40 * ph]], "#e8b850", 0); p.stroke([[100, 146], [100, 250]], 5, "#e8b850"); for (const y of [30, 270]) p.poly([[22, y - 14], [178, y - 14], [178, y + 14], [22, y + 14]], "#8a5432", 10); };
/** the gilded lion in the carvers' shop: the same face, half painted */
const lionG = (p: Pen) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; p.ell(200 + 128 * Math.cos(a), 190 + 128 * Math.sin(a), 48, 48, i % 16 < 9 ? "#d8902c" : "#c89a64", 11); } p.ell(200, 190, 130, 128, "#d8902c", 0); p.ell(200, 200, 96, 100, "#f4c85a", 11); for (const s of [-1, 1]) { p.ell(200 + s * 38, 176, 17, 22, "#fffaf0", 8); p.ell(200 + s * 36, 180, 7, 9, INKC, 0); p.stroke([[200 + s * 16, 138], [200 + s * 62, 146]], 14, INKC); p.arc(200 + s * 22, 236, 22, 18, 10, 170, 10, INKC); } p.poly([[176, 208], [224, 208], [200, 236]], INKC, 4); p.poly([[182, 256], [218, 256], [200, 290]], "#c8323a", 8); };
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < (0.9)) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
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
  let TILT = 0; // the lean of the figure the next cards belong to
  const near = (at: V3, dx0: number, dy0: number, dn: number): V3 => { const cT = Math.cos(TILT), sT = Math.sin(TILT), dx = dx0 * cT - dy0 * sT, dy = dx0 * sT + dy0 * cT; const ex2 = cam.pos.x - at[0], ez = cam.pos.z - at[2], l = Math.hypot(ex2, ez) || 1; return [at[0] + cam.right.x * dx + (ex2 / l) * dn, at[1] + dy, at[2] + cam.right.z * dx + (ez / l) * dn]; };
  /** something on a character's head or in his hands: offsets in the card's own plane, dn toward the lens */
  const held = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, dx: number, dy: number, dn: number, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, near(at, dx, dy, dn), w, (w * ch) / cw, TILT ? { ...extra, rot: (extra.rot ?? 0) + TILT } : extra);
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


  const KT = (k: number) => (x: number, y: number, z: number) => Rm(k, x, y, z), K0 = KT(0), G1 = KT(1), C2 = KT(2), J3 = KT(3);
  const ps = pose(id, t);
  /** the ship and what is fixed to her */
  const ship = (mode: string) => { const b = { pitch: ps.pitch, roll: ps.roll }; out.cars.push({ kind: "vasa", color: mode, x: ps.x, y: ps.y, z: ps.z, yaw: ps.yaw, ...b }); };
  const onShip = (kind: Kind, color: string, x: number, y: number, z: number, extra: Partial<CarPlace> = {}) => { const p = W(id, t, x, y, z); out.cars.push({ kind, color, x: p[0], y: p[1], z: p[2], yaw: ps.yaw, pitch: ps.pitch, roll: ps.roll, ...extra }); };
  const sails = (k: (i: number) => number = () => 1) => TT_SAILS.forEach(([z, y, s], i) => { const u = k(i); if (u > 0.02) onShip("sail", "", 0, DK + y - 0.1, z + 0.75, { s, sy: u * (1 + 0.02 * Math.sin(t * 5 + i)) }); });
  /** the flags at the mastheads and the stern staff blow toward the bow */
  const flags = (limp = false, w = 5) => { [[0, DK + 24.6, 12.8], [0, DK + 28.6, -1.6], [0, DK + 20.2, -15.4]].forEach(([x, y, z], i) => { const a = W(id, t, x, y, z), vx = Math.sin(ps.yaw), side = vx * cam.right.x + Math.cos(ps.yaw) * cam.right.z, sg = side < 0 ? -1 : 1, ph = PH(t + i * 0.3, 1.5, 8), sq = Math.max(0.55, Math.abs(side)); card(out, `fl${ph}${limp}`, 580, 420, flagD(ph, limp ? 1 : 0), [a[0] + cam.right.x * sg * w * 0.5 * sq, a[1] - 0.4, a[2] + cam.right.z * sg * w * 0.5 * sq], sg * w * sq, w * 0.72); }); };
  /** someone standing on the ship, tilting with her */
  const deck = (i: number, o: Outfit, key: string, l: V3, fo: FrontOpts, sd?: { mirror: boolean; so: SideOpts }) => { const at = W(id, t, l[0], l[1], l[2]), nx = cam.pos.x - at[0], nz = cam.pos.z - at[2], n = Math.hypot(nx, nz) || 1; if (n < 1.1) return; const r = ps.roll * ((nx * Math.sin(ps.yaw) + nz * Math.cos(ps.yaw)) / n);
    if (sd) { const pl = person(cam, { i, o, okey: key }, at[0], at[1], at[2], { side: true, mirror: sd.mirror }, {}, { blink: lidAt(t, i), ...sd.so }); pl.roll = r; out.places.push(pl); } else put(cam, out, t, { i, o, key, at, fo, roll: r, blob: Math.abs(ps.roll) < 0.03 }); };
  const hatOn = (at: V3, c: string, pl: string, dx = 0, dy = 0, rot = 0, w = 0.8) => held(`bh${c}${pl}`, 460, 250, bigHat(c, pl), at, 0.02 + dx, 1.76 + dy, 0.07, w, { rot });
  const king = (at: V3, fo: FrontOpts) => { P(1, KING, "king", at, { headTilt: 0, ...fo }); held("lace", 270, 120, lace, at, 0, 1.14, 0.06, 0.42); hatOn(at, "#4a3a44", "#f4f0e4"); };
  const judge = (v: number, at: V3, fo: FrontOpts) => { P(40 + v, JUDGE(v), `jd${v}`, at, fo, { blob: false }); held("ruff", 300, 120, ruff, at, 0, 1.13, 0.05, 0.5); };
  const splashAt = (key: string, at: V3, t0: number, w: number, life = 0.7) => { const u = (t - t0) / life; if (u > 0 && u < 1) card(out, `sp${key}${q(u, 10)}`, 500, 360, splash(q(u, 10), 3), [at[0], at[1] + w * 0.36, at[2]], w, w * 0.72, { soft: true }); };
  const foamAt = (x: number, z: number, w: number, d = w * 0.4) => { const ph = PH(t, 0.9, 8); card(out, `fm${ph}`, 800, 260, foam(ph), [x, 0.07, z], w, d, { soft: true, flat: true }); };
  /** the people on the shore, in two rows; gap = metres between them */
  const crowd = (n: number, x0: number, dx: number, fo: (v: number) => FrontOpts, rows = 2, z0 = -36.2) => { for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const v = i + r * 11, x = x0 + i * dx + (r % 2) * dx * 0.5 + 0.18 * hh(v, 4); P(60 + v, TOWN(v + 1), `tw${v + 1}`, O3(x, SY + 0.05, z0 - r * 1.3), fo(v)); } };
  const wv = (v: number, k = 7) => q(0.55 + 0.4 * Math.sin(t * k + v * 1.9), 6), swy = (v: number, a = 5, k = 3) => q(a * Math.sin(t * k + v * 1.3), 4);
  const cheer = (v: number): FrontOpts => (v % 3 === 2 ? { mode: "dance", phase: q((((t * 1.1 + hh(v, 2)) % 1) + 1) % 1, 12), lift: 0, wave: 1, expr: "laugh" } : stand(v % 3 ? "grin" : "laugh", { wave: wv(v), headTilt: swy(v) }));
  const poles = () => { for (const x of [-15, -5.4, 4.2, 13.8]) { const ph = PH(t + x, 1.4, 8); card(out, `fl${ph}false`, 580, 420, flagD(ph), O3(x + 1.4, SY + 5.3, -40.35), 2.8, 2.0, { yaw: 0 }); } };
  const gulls = (x: number, y: number, z: number, n = 4, r = 9) => flyers(x, y, z, n, r, "#fdfaf4", 1.3);
  const spray = (x: number, z: number, w: number, key: string) => { for (let k = 0; k < 3; k++) { const u = (((t * 1.5 + k / 3) % 1) + 1) % 1; card(out, `sp${key}${q(u, 10)}`, 500, 360, splash(q(u, 10), 3 + k), O3(x + (k - 1) * w * 0.4, w * 0.24, z), w, w * 0.72, { soft: true }); } };

  switch (id) {
    case 1: { // under full sail, straight at us
      ship("shut"); sails(); flags(); const b = W(1, t, 0, 0, 23.5); spray(b[0], b[2] + 0.6, 4.2, "a"); foamAt(b[0], b[2] - 2, 9, 5); for (let i = 0; i < 5; i++) deck(20 + i, SAIL(i), `sl${i}`, [-2.6 + i * 1.3, DK + 2.06, 17.4], stand("grin", { wave: wv(i) }));
      const bo = O3(6.6, 0.02 + 0.04 * Math.sin(t * 2.2), 33.5); veh("boat", "", bo, 0.5, { roll: 0.05 * Math.sin(t * 2) }); P(62, TOWN(3), "tw3", [bo[0] - 0.35, bo[1] + 0.2, bo[2] - 0.5], cheer(1), { blob: false }); P(63, TOWN(4), "tw4", [bo[0] + 0.45, bo[1] + 0.2, bo[2] - 0.9], cheer(2), { blob: false }); gulls(2, 13, -4, 4, 9); break;
    }
    case 2: { // and over she goes
      ship("open"); sails(); flags(); foamAt(1, 5, 30, 14); for (let k = 0; k < 6; k++) splashAt("b" + k, O3(-6 + 3 * k, 0, 6 + 1.5 * hh(k, 3)), 4.75 + 0.42 * k, 5 + 2 * hh(k, 2), 0.8);
      for (let i = 0; i < 6; i++) { const t0 = 5.0 + i * 0.33, u = (t - t0) / 0.95, x0 = -4 + 1.9 * i; if (u > 0 && u < 1) out.places.push({ ...person(cam, { i: 20 + i, o: SAIL(i), okey: `sl${i}` }, x0 + 1.6 * u, 6.4 + 3.4 * u - 9.6 * u * u, 7 + 3.5 * u, { side: false, mirror: false }, { mode: "fall", expr: "shock", phase: PH(t, 3, 6) }, {}), roll: 2.4 * u * (i % 2 ? 1 : -1) }); splashAt("m" + i, O3(x0 + 1.6, 0, 10.5), t0 + 0.93, 2.6, 0.6); } gulls(4, 14, -8, 4, 9); break;
    }
    case 3: { ship("shut"); flags(); gulls(5, 15, -40, 3, 8); for (let i = 0; i < 3; i++) deck(24 + i, SAIL(i + 2), `sl${i + 2}`, [-1.8 + 1.8 * i, DK + 4.96, -21.5], stand("grin", { wave: wv(i) })); break; }
    case 4: { // the king and his cannons
      const at = K0(0.55, 0, -2.65), n = Math.floor(clamp01((t - 9.2) / 1.6) * 6); king(at, stand(ex<Expr>(t, [0, "proud"], [9.45, "grin"], [10.3, "laugh"]), { wave: q(0.5 + 0.45 * Math.sin(t * 9), 6) })); P(2, ADM, "adm", K0(-1.2, 0, -3.0), stand(ex<Expr>(t, [0, "smile"], [9.6, "nervous"]), { headTilt: swy(1) })); veh("model", "", K0(-0.42, 0.93, -1.85), 0, { roll: 0.03 * Math.sin(t * 8), s: 0.86 });
      for (let k = 0; k <= n; k++) { const t0 = 9.2 + k * 0.27, u = clamp01((t - t0) / 0.16); if (t > t0 - 0.1) veh("toygun", "", K0(-0.55 + k * 0.24, lerp(1.35, 0.9, u * u), -1.47), 0.15, { s: 1.35 }); } break;
    }
    case 5: { // two whole decks of them
      ship("bare"); TT_PORTZ.forEach((z, i) => TT_PORTY.forEach((y, r) => { const t0 = (r ? 11.62 : 11.12) + (7 - i) * 0.055, op = t > t0; onShip(op ? "portO" : "portC", `${y},${z}`, 0, 0, 0); if (op) { const u = (t - t0) / 0.5; if (u < 1) { const p2 = W(5, t, TT_HX(y, z) + 1.6, y, z); card(out, `pf${i % 3}${q(1 - u * u, 8)}`, 400, 320, puffC(i % 3, q(1 - u * u, 8)), p2, 0.7 + 0.8 * u, 0.56 + 0.64 * u); } } }));
      for (let i = 0; i < 6; i++) deck(20 + i, SAIL(i), `sl${i}`, [3.4, DK, -5 + 3.1 * i], stand(i % 2 ? "grin" : "laugh", { wave: wv(i) })); const bo = O3(9.4, 0.05, -4.5); veh("boat", "", bo, 0.1); P(62, TOWN(4), "tw4", [bo[0], bo[1] + 0.2, bo[2]], stand(ex<Expr>(t, [0, "smile"], [11.1, "shock"]), { headTilt: swy(2) }), { blob: false }); break;
    }
    case 6: { // hundreds of painted carvings
      const w = 0.02 * Math.sin(t * 14); fx2("lion", 400, 400, (p) => lionG(p), C2(-0.98, 1.24 + w * 0.3, -1.6), 1.02, { rot: 0.03 * Math.sin(t * 6) }); const a = C2(-0.26, 0, -2.35); P(3, CARVE, "carv", a, stand(ex<Expr>(t, [0, "smile"], [13.6, "proud"]), { wave: q(0.45 + 0.35 * Math.abs(Math.sin(t * 9)), 8), headTilt: swy(1, 6, 5) })); tool("mlt", 140, 320, mallet, a, 0.24, 0.5 * Math.sin(t * 18), 70, 240, 0.4, 1.2);
      const b = C2(-1.72, 0, -2.35); P(4, TOWN(5), "tw5", b, stand("grin", { headTilt: swy(3), wave: q(0.5 + 0.3 * Math.sin(t * 7), 6) })); tool("brr", 80, 310, brush("#c8323a"), b, 0.12, 0.3 + 0.4 * Math.sin(t * 7), 40, 240, 0.4, 1.24); for (let k = 0; k < 7; k++) { const u = (((t * 1.9 + k / 7) % 1) + 1) % 1; card(out, "chip", 60, 40, (p) => p.poly([[6, 10], [52, 6], [44, 34], [12, 32]], "#f0cc90", 7), C2(-0.45 + (0.9 * hh(k, 1) - 0.3) * u, 1.5 + 0.6 * u - 2.0 * u * u, -1.45), 0.08, 0.055, { rot: 9 * u }); } motes(8, C2(-0.8, 0, 0)[0], 1.6, C2(0, 0, -1.2)[2], 2); break;
    }
    case 7: { // top-heavy
      const tip = t < 16.2 ? 0.05 * Math.sin(t * 5) + 0.16 * clamp01((t - 15.3) / 0.8) * Math.sin(t * 7) : -Math.min(1.45, 1.45 * smooth((t - 16.2) / 0.42)) + 0.12 * Math.exp(-Math.max(0, t - 16.62) * 4) * Math.sin((t - 16.62) * 20), dy = t > 16.3 ? -0.06 : 0; const at = C2(2.32, 0, -2.85); P(3, CARVE, "carv", at, stand(ex<Expr>(t, [0, "nervous"], [16.2, "shock"], [16.9, "sad"]), { headTilt: swy(2, 4) })); { const m = C2(1.62, 0.8 + dy + 0.02 * Math.sin(t * 5), -1.8); out.cars.push({ kind: "model", color: "", x: m[0], y: m[1], z: m[2], yaw: -0.25, pitch: tip, s: 0.8 }); }
      for (let k = 0; k < 3; k++) splashAt("t" + k, C2(1.5 + 0.25 * k, 0.78, -1.35), 16.5 + 0.08 * k, 0.38, 0.5); motes(8, C2(1.7, 0, 0)[0], 1.6, C2(0, 0, -1.2)[2], 2); break;
    }
    case 8: { // the admiral's test
      ship("shut"); flags(); const l: V3 = [0.55, DK, 1.6], at = W(8, t, ...l); deck(2, ADM, "adm", l, stand(ex<Expr>(t, [0, "stern"], [18.0, "proud"], [18.95, "smile_closed"]), { wave: q(t < 18.6 ? 0.25 : 0.95, 6), headTilt: swy(1, 3) })); hatOn(at, "#2c3044", "#fffaf0"); held("lace", 270, 120, lace, at, 0, 1.14, 0.06, 0.42); for (let i = 0; i < 9; i++) deck(20 + i, SAIL(i), `sl${i}`, [-4.2 + 0.62 * (i % 3) - 0.1 * i, DK, -5.5 + 2.4 * Math.floor(i / 3)], stand(i % 3 ? "neutral" : "smile", { headTilt: swy(i), look: 1 })); gulls(0, 22, -34, 3, 8); break;
    }
    case 9: case 10: case 11: case 12: { // thirty men, three runs
      ship("shut"); flags(); const N = id === 9 ? 18 : id === 10 ? 20 : 14, S0 = id === 9 ? 3.1 : id === 10 ? 3.0 : 4.3, fy = id === 11 ? DK + 2.06 : DK; // where the pack is: -1 quay side .. +1 port side
      const run3 = (tt: number): [number, number] => { const T3: [number, number, number, number][] = [[19.4, 21.3, -1, 1], [21.4, 22.05, 1, -1], [22.15, 23.1, -1, 1], [23.5, 24.6, 1, -1], [24.7, 25.6, -1, 1]]; for (const [a, b, x0, x1] of T3) if (tt >= a && tt < b) { const u = (tt - a) / (b - a); return [lerp(x0, x1, u), x1 > x0 ? 1 : -1]; } let x = -1; for (const [, b, , x1] of T3) if (tt >= b) x = x1; return [x, 0]; };
      for (let i = 0; i < N; i++) { const lag = id === 9 ? 0.4 * hh(i, 8) - 0.2 : 0.22 * hh(i, 8) - 0.05, [k, d] = run3(t - lag), x = k * (id === 11 ? 2.9 : S0) + 0.7 * (hh(i, 3) - 0.5), z = id === 10 ? 1.4 + 5.0 * ((i * 7) % N) / N : id === 9 ? -0.6 + 4.4 * ((i * 5) % N) / N : id === 11 ? 15 + 3 * i / N : -7 + 5 * i / N, right = d * (cam.right.x) > 0;
        if (id === 12) { deck(20 + i, SAIL(i), `sl${i}`, [3.9 - 0.75 * (i % 5) - 4.8 * (i % 2), DK, -3.5 - 0.7 * (i % 4)], stand(i % 2 ? "dazed" : "nervous", { headTilt: swy(i, 9, 4) })); continue; }
        if (d) deck(20 + i, SAIL(i), `sl${i}`, [x, fy, z], stand("grin"), { mirror: !right, so: { mode: "march", phase: q((((t * 2.7 + hh(i, 5)) % 1) + 1) % 1, 24), stride: 1.25, expr: i % 3 ? "nervous" : "laugh" } }); else deck(20 + i, SAIL(i), `sl${i}`, [x, fy, z], stand(i % 3 ? "nervous" : "grin", { headTilt: swy(i, 8, 5) })); }
      if (id === 11) { for (let i = 0; i < 7; i++) P(60 + i, TOWN(i + 1), `tw${i + 1}`, O3(-8.9 - 1.0 * i, QY, 27 + 1.6 * (i % 3)), stand(ex<Expr>(t, [0, "neutral"], [23.9, "shock"]), { headTilt: swy(i, 6) })); foamAt(ps.x, 18, 13, 7); }
      if (id === 12) { const l: V3 = [0.3, DK, 0.5], at = W(12, t, ...l), sl = 0.1 * Math.sin((t - 19.6) * 2.35); TILT = ps.roll; deck(2, ADM, "adm", l, stand(ex<Expr>(t, [0, "shock"], [26.9, "angry"]), { wave: 1, headTilt: q(8 * Math.sin((t - 19.6) * 2.35), 4) })); hatOn(at, "#2c3044", "#fffaf0", sl, 0.03 + Math.abs(sl) * 0.4, -1.3 * sl); held("lace", 270, 120, lace, at, 0, 1.14, 0.06, 0.42); sweat(at, 4); TILT = 0; } break;
    }
    case 13: { // she might tip over, right there at the dock
      ship("shut"); flags(); for (let i = 0; i < 6; i++) { const at = O3(-15.8 + 1.0 * i - (i % 2) * 0.2, QY, 16.4 - 1.5 * (i % 2)); P(60 + i, i % 2 ? SAIL(i + 3) : TOWN(i * 2 + 2), i % 2 ? `sl${i + 3}` : `tw${i * 2 + 2}`, at, stand("shock", { wave: i % 2 ? 1 : undefined, headTilt: swy(i, 8, 6) })); if (i % 2) sweat(at, 2); } for (let i = 0; i < 4; i++) deck(24 + i, SAIL(i), `sl${i}`, [-4.4, DK, 1 + 2.2 * i], stand("shock", { wave: 1 })); dust("dk", O3(-9, QY, 14), 28.6, 1.2); foamAt(0, 17, 13, 8); break;
    }
    case 14: case 15: { // so what did he do? nothing
      ship("shut"); flags(); const go2 = id === 15 ? Math.max(0, t - 32.75) : 0, at = O3(-10.05 - 1.25 * go2, QY, 13); if (go2 > 0) { walker(2, ADM, "adm", at, -1, 0.02, "whistle", 1.5); held("bh2", 460, 250, bigHat("#2c3044", "#fffaf0"), at, 0, 1.78 + 0.02 * Math.sin(t * 9), 0.08, 0.8, {}); } else { P(2, ADM, "adm", at, stand(ex<Expr>(t, [0, "nervous"], [31.0, "nervous"], [31.75, "lick"], [32.4, "whistle"]), { headTilt: swy(1, 5, 2), look: t < 31.4 ? -1 : t < 32.0 ? 1 : 0 })); hatOn(at, "#2c3044", "#fffaf0"); held("lace", 270, 120, lace, at, 0, 1.14, 0.06, 0.42); if (id === 14) sweat(at, 4); }
      for (let i = 0; i < 4; i++) deck(24 + i, SAIL(i), `sl${i}`, [-4.3, DK, 5 + 2.0 * i], stand("dazed", { headTilt: swy(i, 10, 4) })); if (id === 15) for (let i = 0; i < 2; i++) P(64 + i, TOWN(i * 2 + 2), `tw${i * 2 + 2}`, O3(-14.2 - 1.1 * i, QY, 9.4), stand("stern", { headTilt: swy(i), look: 1 })); foamAt(0, 20, 13, 6); break;
    }
    case 16: { const at = K0(0.05, 0, -2.6); king(at, stand(ex<Expr>(t, [0, "stern"], [33.9, "angry"]), { wave: undefined, headTilt: swy(1, 5, 9), prop: t > 33.75 ? "point" : null })); veh("model", "", K0(-0.92, 0.93, -1.95), 0.1, { s: 0.7 }); card(out, `hg${PH(t, 0.5, 8)}`, 200, 300, hourglass(PH(t, 0.5, 8)), K0(0.62, 1.12, -1.6), 0.3, 0.45); break; }
    case 17: { crowd(14, -12.4, 1.75, cheer, 3); poles(); gulls(0, 10, -44, 4, 9); for (let k = 0; k < 14; k++) { const u = (((t * 0.35 + hh(k, 1)) % 1) + 1) % 1; card(out, `cf${k % 4}`, 40, 40, (p) => p.poly([[6, 8], [34, 6], [32, 34], [8, 32]], ["#f4c83c", "#3a6ab0", "#e8584a", "#fffaf0"][k % 4], 5), O3(-10 + 20 * hh(k, 2) + Math.sin(t * 2 + k), SY + 6 - 5.6 * u, -35.2), 0.13, 0.13, { rot: t * 3 + k }); } break; }
    case 18: { // the salute
      ship("bare"); TT_PORTZ.forEach((z, i) => TT_PORTY.forEach((y) => { const p2 = W(18, t, 0, 0, 0); void p2; onShip("portO", `${y},${z}`, 0, 0, 0); void i; })); sails((i) => (t > 39.25 ? smooth((t - 39.25 - 0.06 * i) / 0.4) : 0)); flags(); foamAt(ps.x, 3, 40, 9); crowd(22, -20, 1.9, cheer, 1, -35.4); poles();
      TT_PORTZ.forEach((z, i) => { const t0 = 38.62 + 0.07 * (7 - i), u = (t - t0) / 1.6, y = TT_PORTY[i % 2]; if (u > 0 && u < 1) { const p2 = W(18, t, TT_HX(y, z) + 1.8 + 5 * smooth(u), y + 1.6 * u, z); if (t - t0 < 0.13) card(out, "gfl", 400, 400, flash, W(18, t, TT_HX(y, z) + 2.4, y, z), 3.4, 3.4, { soft: true }); card(out, `pf${i % 5}${q(1 - u * u, 12)}`, 400, 320, puffC(i % 5, q(1 - u * u, 12)), p2, 2.6 + 4.4 * smooth(u * 1.4), 2.08 + 3.52 * smooth(u * 1.4)); } }); break;
    }
    case 19: { // up go the sails
      ship("shut"); sails((i) => smooth((t - 39.7 - 0.12 * (3 - i)) / 0.75)); flags(); for (let i = 0; i < 4; i++) { const l: V3 = [-1.5 + 1.1 * i, DK, 1.2 + 0.6 * (i % 2)]; deck(20 + i, SAIL(i), `sl${i}`, l, stand(i % 2 ? "grin" : "laugh", { wave: q(0.5 + 0.5 * Math.sin(t * 11 + i), 6), headTilt: swy(i, 6, 8) })); } gulls(2, 26, -14, 4, 8); break;
    }
    case 20: case 21: { // braced for a storm; a leaf goes by
      ship("shut"); sails(); flags(); const calm = 42.75; for (const [i, x, z] of [[0, 0.1, 0.2], [1, -1.15, -0.7], [2, 1.35, -0.6], [3, -2.3, -1.6], [6, 2.5, -1.8]] as const) { const l: V3 = [x, DK, z]; deck(20 + i, SAIL(i), `sl${i}`, l, stand(ex<Expr>(t, [0, i % 2 ? "shock" : "pained"], [41.9, i ? "nervous" : "pained"], [calm - 0.25, i ? "neutral" : "neutral"], [calm + 0.2, i % 2 ? "smile" : "relief"]), { wave: t < 41.7 ? 1 : undefined, headTilt: q((t < 42.2 ? 7 : 3) * Math.sin(t * (t < 42.2 ? 11 : 2) + i), 4) })); }
      if (id === 20) { const ph = PH(t, 1.6, 10); card(out, `wn${ph}`, 700, 260, windD(ph, 0.85), W(id, t, -0.2, DK + 2.35, 1.6), 3.4, 1.26, { soft: true }); } { const u = (t - 41.9) / 2.0, p2 = W(id, t, lerp(-1.4, 0.75, u), DK + 1.86 + 0.13 * Math.sin(u * 9), 1.0); if (u > 0) card(out, "leaf", 170, 130, leafD, p2, 0.2, 0.153, { rot: 0.7 * Math.sin(u * 9 + 1) }); } break;
    }
    case 22: { ship("open"); sails(); flags(); foamAt(ps.x + 1, 14, 17, 9); const b = W(22, t, 0, 0, 23.5); spray(b[0], b[2] + 0.4, 3.6, "a"); crowd(20, -20, 2, (v) => stand(ex<Expr>(t, [0, "grin"], [44.0, "shock"]), { headTilt: swy(v) }), 1, -35.4); for (let i = 0; i < 4; i++) deck(20 + i, SAIL(i), `sl${i}`, [-2.6 + 1.7 * i, DK + 2.06, 17.3], stand("shock", { wave: 1 })); break; }
    case 23: { // phew
      ship("open"); sails(); flags(); for (const [i, x, z] of [[0, 0.05, 0.2], [1, -1.05, -0.8], [2, 1.2, -0.7], [3, -2.0, -2], [6, 2.3, -2.2]] as const) { const l: V3 = [x, DK, z]; deck(20 + i, SAIL(i), `sl${i}`, l, stand(ex<Expr>(t, [0, "shock"], [44.72, i % 2 ? "relief_open" : "relief"]), { headTilt: swy(i, 5), wave: t < 44.7 ? 1 : i % 2 ? undefined : q(0.62 + 0.04 * Math.sin(t * 6), 8) })); if (i < 3) sweat(W(23, t, ...l), 2); } break;
    }
    case 24: { // she leaned again: everything slides
      ship("open"); sails(); flags(); const u = clamp01((t - 45.75) / 0.95), sl = u * u; for (let i = 0; i < 8; i++) { const x0 = -3.4 + 0.75 * i, l: V3 = [Math.min(4.6 - 0.12 * i, x0 + 4.4 * sl), DK, -4.4 + 1.05 * i * 0.9 - (i % 2)]; deck(20 + i, SAIL(i), `sl${i}`, l, u > 0.12 ? { mode: "stroll", phase: PH(t + i * 0.2, 3, 12), expr: "shock", wave: 1, headTilt: swy(i, 10, 7) } as FrontOpts : stand("relief")); } for (let i = 0; i < 7; i++) { const x = Math.min(4.8, -2.6 + 0.8 * hh(i, 1) + 7.6 * sl * (0.8 + 0.4 * hh(i, 2))); onShip("ball", "", x, DK + 0.02, -1.5 + 0.8 * i, { s: 1.2 }); } { const fi = -9 * sl, r = 0.42; onShip("barrel", "", Math.min(4.3, -1.8 + 6.4 * sl) + r * Math.sin(fi), DK + r - r * Math.cos(fi) + 0.03, 2.9, { roll: ps.roll + fi }); }; break;
    }
    case 25: { // the sea finds the ports
      ship("open"); sails(); flags(); TT_PORTZ.forEach((z, i) => { const p2 = W(25, t, TT_HX(1.35, z) + 0.5, 1.0, z); if (p2[1] < 0.55 && z > -10) for (let k = 0; k < 2; k++) { const u = (((t * 1.7 + 0.31 * i + k / 2) % 1) + 1) % 1; card(out, `sp${i % 3}${q(u, 10)}`, 500, 360, splash(q(u, 10), 3 + (i % 3)), [p2[0] + 0.35, 0.55, p2[2]], 1.9, 1.37, { soft: true }); } }); for (let i = 0; i < 4; i++) { const l: V3 = [3.9, DK, 0.5 + 2.4 * i]; deck(20 + i, SAIL(i), `sl${i}`, l, stand("shock", { wave: 1, headTilt: swy(i, 8, 7) })); } break;
    }
    case 26: { // the flood below
      for (const [i, x] of [[0, -2.3], [1, 0], [2, 2.3]] as const) { veh("cannon", "", G1(x, 0, -2.9 + (t > 48.4 ? 0.5 * smooth((t - 48.4) / 0.6) : 0)), Math.PI, { s: 0.9 }); if (t > 48.12 + 0.12 * i) { const ph = PH(t + i * 0.3, 2.6, 6); card(out, `jt${ph}`, 340, 470, jet(ph), G1(x - 0.36, 0.72, -3.3), 1.15, 1.6, { soft: true, yaw: 0 }); } } const lv = 0.05 + clamp01((t - 48.1) / 1.3); for (const [i, x, z] of [[0, -0.82, -1.9], [2, 0.86, -2.0], [1, 0.05, -2.4]] as const) P(20 + i, SAIL(i), `sl${i}`, G1(x + 0.04 * Math.sin(t * 9 + i), 0.05 * Math.sin(t * 5 + i), z), stand("shock", { wave: q(0.75 + 0.25 * Math.sin(t * 12 + i * 2), 6), headTilt: swy(i, 9, 7) }), { blob: false }); for (let k = 0; k < 5; k++) splashAt("f" + k, G1(-1.6 + 0.8 * k, lv, -1.9 + 0.3 * (k % 2)), 48.25 + 0.2 * k, 0.9, 0.5); veh("wood", "", G1(-0.3, lv, -1.2), 0.5, { roll: 0.1 * Math.sin(t * 4) }); break;
    }
    case 27: { // down she goes
      ship("open"); sails(); flags(); foamAt(3, 3, 52, 22); for (let k = 0; k < 9; k++) splashAt("d" + k, O3(-16 + 4.2 * ((k * 4) % 9), 0, 5 + 2 * hh(k, 4)), 49.35 + 0.16 * k, 5.5 + 3 * hh(k, 5), 0.75); crowd(22, -20, 1.9, (v) => stand("shock", { headTilt: swy(v, 6, 5), wave: v % 3 ? undefined : 1 }), 1, -35.4); poles(); for (let i = 0; i < 5; i++) { const t0 = 49.5 + i * 0.22, u = (t - t0) / 0.9, x0 = -9 + 4.4 * i; if (u > 0 && u < 1) out.places.push({ ...person(cam, { i: 20 + i, o: SAIL(i), okey: `sl${i}` }, x0, 4.6 + 3 * u - 8.2 * u * u, 6 + 4 * u, { side: false, mirror: false }, { mode: "fall", expr: "shock", phase: PH(t, 3, 6) }, {}), roll: 2.2 * u * (i % 2 ? 1 : -1) }); } break;
    }
    case 28: { const d = (v: number): FrontOpts => stand(v % 4 === 3 ? "dazed" : "shock", { headTilt: swy(v, 4, 2), wave: v % 3 === 1 ? q(0.62, 8) : undefined }); crowd(8, -4.9, 1.12, d, 3, -36.8); poles(); { const at = O3(0.14, SY + 0.05, -35.5); P(9, TOWN(8), "tw8", at, stand("shock", { headTilt: swy(3, 4, 2) })); const u = clamp01((t - 51.2) / 0.5); fx2("fl0.25flagS", 580, 420, flagD(0.25), O3(0.95, SY + lerp(1.3, 0.1, u * u), -35.35), 0.62, { rot: -0.3 - 1.0 * u }); } break; }
    case 29: { // about thirty people died
      ship("open"); flags(true); for (const [x, z, k] of [[-1.7, 3.6, 0], [0.9, 5.2, 1], [2.6, 2.0, 2]] as const) card(out, "hatf", 260, 130, hatFloat, O3(x + 0.1 * Math.sin(t * 0.8 + k), 0.13 + 0.03 * Math.sin(t * 1.6 + k), z), 0.72, 0.36, { rot: 0.1 * Math.sin(t * 1.3 + k) }); for (const [x, z, y] of [[-0.6, 1.4, 0.4], [2.0, 6.0, -0.5], [-3.2, -1, 1.2]] as const) veh("wood", "", O3(x, 0.03 + 0.02 * Math.sin(t * 1.4 + x), z), y, { roll: 0.04 * Math.sin(t * 1.5 + x) }); { const bo = O3(-2.9 + 0.12 * (t - 52), 0.02 + 0.03 * Math.sin(t * 1.5), -3.2); veh("boat", "", bo, 1.2, { roll: 0.03 * Math.sin(t * 1.4) }); for (const [i, dx] of [[2, -0.75], [5, 0.7]] as const) P(20 + i, { ...SAIL(i), hat: "hair" }, `slh${i}`, [bo[0] + dx, bo[1] + 0.2, bo[2]], stand(i === 2 ? "teary" : "sad", { headTilt: q(4 + 2 * Math.sin(t * 1.5 + i), 4), prop: "hold" }), { blob: false }); } crowd(16, -15, 2, () => stand("sad"), 1, -35.4); break;
    }
    case 30: { // everyone points at everyone
      for (const [v, x, m] of [[0, -1.45, 1], [1, -0.5, -1], [2, 0.5, 1], [3, 1.45, -1]] as const) { const at = J3(x, 0, -2.45), up = t > 54.35 + 0.12 * v; judge(v, at, stand(ex<Expr>(t, [0, "stern"], [54.35 + 0.12 * v, v % 2 ? "angry" : "shock"]), { headTilt: swy(v, 6, 7), look: m })); if (up) card(out, `fg`, 290, 140, finger, near(at, m * 0.38, 1.02 + 0.03 * Math.sin(t * 13 + v), 0.12), m * 0.62, 0.3); } { const a = J3(-0.88, 0, -0.75), b = J3(0.86, 0, -0.75); P(2, ADM, "adm", a, stand("shock", { wave: 1, headTilt: swy(1, 6, 6) })); held("lace", 270, 120, lace, a, 0, 1.14, 0.06, 0.42); P(22, SAIL(2), "sl2", b, stand("nervous", { wave: 1, headTilt: swy(2, 6, 6) })); } break;
    }
    case 31: { // the empty chair
      veh("chair", "", J3(-0.72, 0, -0.35), 0.5, { s: 1.15 }); for (const [v, x] of [[0, -0.95], [1, 0.0], [2, 0.9], [3, 1.75]] as const) { const at = J3(x, 0, -2.45); judge(v, at, stand(ex<Expr>(t, [0, "neutral"], [55.85, v % 2 ? "angry" : "stern"]), { headTilt: swy(v, 4, 4), look: -1 })); const k = smooth((t - 55.8 - 0.05 * v) / 0.14); if (k > 0) card(out, `fg`, 290, 140, finger, near(at, -0.36, 1.04 + 0.02 * Math.sin(t * 12 + v), 0.12), -0.62 * k, 0.3, { rot: 0.18 }); } fx2("hhp", 420, 240, (p) => { p.poly([[12, 12], [408, 12], [408, 228], [12, 228]], "#fbf2da", 13); label(p, "SHIP-", 210, 80, 84); label(p, "BUILDER", 210, 164, 84); }, J3(-0.7, 0.98, -0.2), 0.6, { yaw: 0.2 }); break;
    }
    case 32: { // dead for a year
      const at = O3(-0.62, 0, -1.3); judge(0, at, stand(ex<Expr>(t, [0, "angry"], [57.55, "shock"], [58.1, "nervous"]), { headTilt: swy(1, 4, 3), look: 1 })); const k = 1 - smooth((t - 57.75) / 0.5); if (k > 0.05) held("fg", 290, 140, finger, at, 0.3, 0.72 + 0.32 * k, 0.12, 0.6, { rot: -0.6 * (1 - k) }); fx2("fr", 160, 240, (p) => { p.stroke([[80, 90], [84, 230]], 18, INKC); p.stroke([[80, 90], [84, 230]], 8, "#4a8a4e"); for (let i = 0; i < 6; i++) p.ell(80 + 34 * Math.cos(i * 1.047), 62 + 34 * Math.sin(i * 1.047), 24, 24, "#fffaf0", 7); p.ell(80, 62, 18, 18, "#f0c040", 6); }, O3(1.42, 0.3, -0.42), 0.36, { rot: 0.25 }); for (let k2 = 0; k2 < 5; k2++) { const u = (((t * 0.22 + k2 / 5) % 1) + 1) % 1; card(out, "leafg", 170, 130, (p) => { leafD(p); }, O3(-1.6 + 0.8 * k2 + 0.4 * Math.sin(t * 2 + k2), 3.2 - 3.2 * u, -0.6 - 0.4 * (k2 % 2)), 0.15, 0.115, { rot: t * 2 + k2 }); } flyers(3, 9, -16, 3, 7); break;
    }
    case 33: { // the king's own signature
      for (const [v, x, z] of [[1, 0, -2.4], [0, -0.98, -2.65], [2, 0.98, -2.65]] as const) judge(v, J3(x, 0, z), stand(ex<Expr>(t, [0, "neutral"], [59.35, v === 1 ? "shock" : "nervous"], [60.3, "nervous"]), { headTilt: swy(v, 4, 4), look: v === 1 ? 0 : v ? -1 : 1 })); const k = smooth((t - 58.9) / 0.35); card(out, "plan", 640, 520, plan, J3(0, lerp(0.4, 0.98, k) + 0.005 * Math.sin(t * 20), -1.12), 0.86, 0.7, { yaw: 0, rot: 0.01 * Math.sin(t * 5) }); if (t > 59.4) for (const [x, z] of [[0, -2.4], [-0.98, -2.65], [0.98, -2.65]] as const) sweat(J3(x, 0, z), 2); break;
    }
    case 34: { // nobody was punished
      for (const [v, x] of [[0, -1.45], [1, -0.5], [2, 0.5], [3, 1.45]] as const) judge(v, J3(x, 0, -2.45), stand(ex<Expr>(t, [0, "nervous"], [61.55, "whistle"]), { headTilt: swy(v, 7, 3), look: v % 2 ? 1 : -1, wave: t < 62 && t > 61.4 ? 1 : undefined })); for (let k = 0; k < 11; k++) { const t0 = 61.45 + 0.05 * (k % 6), u = (t - t0) / (1.1 + 0.4 * hh(k, 2)); if (u > 0) { const y = Math.max(0.06, 1.05 + 1.1 * u - 3.2 * u * u + 0.1 * k * 0.02); fx2("sht", 240, 310, sheet, J3(-1.4 + 0.29 * k + (hh(k, 3) - 0.5) * 1.6 * Math.min(1, u), y, -1.55 + 1.2 * hh(k, 5) * Math.min(1.1, u)), 0.3, { rot: Math.min(1.3, u) * 5 * (hh(k, 4) - 0.5) * 2 }); } } break;
    }
    case 35: { // the cold, dark mud
      const sh = O3(0, 1.2, 0); out.cars.push({ kind: "vasa", color: "wreck", x: sh[0], y: sh[1], z: sh[2], yaw: 0.62, pitch: 0.03, roll: 0.1 }); for (let k = 0; k < 9; k++) { const c = ["#d8a85a", "#8ab0a8", "#c87a5a"][k % 3], sp = 0.7 + 0.5 * hh(k, 1), x = ((k * 7.3 + (t - 63) * sp * (k % 2 ? -1 : 1) * 2) % 34 + 34) % 34 - 15, ph = PH(t + k * 0.2, 2, 6), m = k % 2 ? -1 : 1; card(out, `fs${ph}${c}`, 200, 120, fish(ph, c), O3(x, 2.4 + 9 * hh(k, 3) + 0.3 * Math.sin(t + k), 12 + 8 * hh(k, 4)), m * (0.9 + 0.7 * hh(k, 5)), 0.55 + 0.4 * hh(k, 5)); } for (let k = 0; k < 12; k++) { const u = (((t * 0.16 + hh(k, 6)) % 1) + 1) % 1; card(out, "bub", 60, 60, (p) => { p.ell(30, 30, 22, 22, "rgba(190,236,240,.5)", 5); p.ell(22, 22, 6, 6, "#ffffff", 0); }, O3(-6 + 16 * hh(k, 7) + 0.2 * Math.sin(t * 3 + k), 1 + 13 * u, 11 + 6 * hh(k, 8)), 0.26, 0.26, { soft: true }); } for (const [x, w, k] of [[-10, 7, 0], [3, 9, 1], [15, 6, 2]] as const) card(out, `ray${k}`, 200, 800, ray, O3(x + 0.6 * Math.sin(t * 0.5 + k), 17, -6), w, 40, { soft: true, yaw: 0, rot: 0.16 }); break;
    }
    case 36: { // 1961
      ship("wreck"); foamAt(0, 7, 17, 32); for (let k = 0; k < 7; k++) splashAt("u" + k, O3(-4.5 + 1.5 * k, 0, 15.5 + 1.5 * (k % 2)), 67.7 + 0.22 * k, 4.4, 0.8); for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; P(70 + i, i % 3 ? MODERN(i) : DIVER, i % 3 ? `md${i}` : "divr", O3(s * 10.4 + 0.4 * (i % 3), 1.98, 17 - 2.6 * Math.floor(i / 2)), cheer(i)); } { { const bo = O3(2.6, 0.03 * Math.sin(t * 2), 27); veh("boat", "", bo, 1.2, { roll: 0.05 * Math.sin(t * 2.2) }); P(72, DIVER, "divr", [bo[0] - 0.8, bo[1] + 0.2, bo[2] - 0.1], cheer(2), { blob: false }); P(75, MODERN(5), "md5", [bo[0] + 0.5, bo[1] + 0.2, bo[2]], cheer(1), { blob: false }); } const n = 6; for (let k = 0; k < n; k++) { const z = 14 - 5 * k, p2 = W(36, t, TT_HX(3, z) + 0.2, 3.2, z); if (p2[1] > 0.7) for (const s of [-1, 1]) { const p3 = W(36, t, s * (TT_HX(3, z) + 0.2), 3.0, z), hhh = Math.min(3, p3[1]), ph = PH(t + k * 0.17, 2.4, 6); card(out, `dr${ph}`, 200, 400, drip(ph), [p3[0], p3[1] - hhh / 2, p3[2] + 0.2], 0.9, hhh, { soft: true }); } } } gulls(0, 14, -4, 4, 9); break;
    }
    case 37: { // almost whole
      const a = O3(-11.25, 1.42, 20.0); P(72, DIVER, "divr", a, stand(ex<Expr>(t, [0, "grin"], [70.0, "laugh"]), { prop: "hug", headTilt: swy(1, 5, 4) })); held("lionw", 400, 400, lionP, a, 0, 0.86 + 0.02 * Math.sin(t * 8), 0.14, 0.86, { rot: 0.05 * Math.sin(t * 5) }); held("drp", 60, 70, drop, a, 0.2, 0.42 - 0.5 * PH(t, 1.4, 10), 0.16, 0.08); const b = O3(-12.12, 1.42, 19.3), c = O3(-10.42, 1.42, 19.3); P(73, DIVER, "divr2", b, stand("neutral", { wave: 1 })); held("helm", 340, 340, helmet, b, 0, 1.55, 0.08, 0.74); P(74, MODERN(4), "md4", c, stand("shock", { prop: "hold" })); held("camr", 240, 200, camera, c, 0.02, 1.02, 0.12, 0.42); if (Math.floor(t * 30) % 26 < 3) card(out, "gfl", 400, 400, flash, near(c, 0.0, 1.1, 0.3), 0.9, 0.9, { soft: true }); gulls(-8, 12, -8, 3, 7); break;
    }
    case 38: case 39: case 40: { // her own museum
      const sh = O3(0, 5.2, -14); if (id > 38) sh[2] -= 0; out.cars.push({ kind: "vasa", color: "museum", x: sh[0], y: sh[1], z: sh[2], yaw: id === 38 ? 0.32 : 0.12, pitch: 0, roll: 0 });
      if (id === 38) for (let i = 0; i < 9; i++) { const x = -13 + 2.6 * i + (i % 2) * 0.6, z = 13.6 + 2.2 * (i % 3); if (i % 3 === 2) walker(76 + i, MODERN(i), `md${i}`, O3(x + 0.9 * (t - 72), 0, z), 1, 0, "smile"); else P(76 + i, MODERN(i), `md${i}`, O3(x, 0, z), stand(i % 2 ? "shock" : "grin", { wave: wv(i, 5), headTilt: swy(i) })); }
      if (id === 39) for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const v = r * 9 + i, x = -6.2 + 1.45 * i + (r % 2) * 0.7, z = 17.6 - 1.7 * r; if (z > 17 && Math.abs(x) > 5) continue; const at = O3(x, 0, z); P(76 + v, MODERN(v), `md${v % 20}`, at, v % 4 === 1 ? stand("grin", { prop: "hold", headTilt: swy(v) }) : { mode: v % 3 ? "stand" : "stroll", phase: q((((t * 1.3 + hh(v, 2)) % 1) + 1) % 1, 12), expr: v % 2 ? "grin" : "shock", wave: v % 3 ? wv(v, 6) : undefined, headTilt: swy(v) } as FrontOpts); if (v % 4 === 1) { held("camr", 240, 200, camera, at, 0.02, 1.1, 0.12, 0.42); if ((Math.floor(t * 30) + v * 7) % 34 < 3) card(out, "gfl", 400, 400, flash, near(at, 0, 1.15, 0.3), 1.0, 1.0, { soft: true }); } }
      if (id === 40) { const off = t > 77.35, spin = off ? 77.35 * 5 + 0.35 * (1 - Math.exp(-(t - 77.35) * 3)) * 4 : t * 5, k = smooth((t - 76.75) / 0.5), at = O3(lerp(1.9, 0.6, k), 0, 13.7); if (k > 0 && k < 1) walker(90, GUARD, "grd", at, -1, 0.02, "shock", 3); else P(90, GUARD, "grd", at, stand(ex<Expr>(t, [0, "whistle"], [76.35, "shock"], [77.55, "nervous"], [78.1, "relief"]), { headTilt: swy(1, 4, 3), wave: k >= 1 && t < 77.7 ? 0.4 : undefined })); { const f = O3(-0.22, 0, 14.0), a = PH(spin, 1, 16); card(out, `fan${a}`, 300, 500, fan(a), [f[0], 0.77, f[2]], 0.92, 1.54, { yaw: 0.2 }); blob(out, f[0], 0, f[2], 1); if (!off) { const ph = PH(t, 1.6, 10); card(out, `wn${ph}`, 700, 260, windD(ph, 0.8), O3(-0.35, 1.95, 13.6), 1.4, 0.53, { soft: true }); } } if (t > 77.5) sweat(at, 2); for (let i = 0; i < 6; i++) P(76 + i, MODERN(i + 1), `md${i + 1}`, O3([-4.9, -3.7, 3.4, 4.7, 5.9, -6.2][i], 0, 14.4 - 0.6 * (i % 2)), stand(t > 77.9 ? "laugh" : "smile", { headTilt: swy(i), look: i < 2 ? 1 : -1 })); } break;
    }
  }
  return out;
};
