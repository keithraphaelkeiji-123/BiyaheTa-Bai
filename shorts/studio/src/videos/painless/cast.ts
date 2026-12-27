// Painless Parker: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { DX, FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { drawArm as armPen, elbow, Pose, wrap } from "./hands";
import { drawMax, MaxO, SITY, SOLE, hatD, pliersD, toothD } from "./parker";
import { SY, RY } from "./world_sets";
import { sayAt } from "./talk";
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
  scale?: number; sy?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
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
const light2D = (_cam: CamInfo, mirror: boolean) => (mirror ? -3 : -1) * (Math.PI / 4); // one light for the whole film: upper right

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
  {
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
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number; sz?: number; lights?: boolean };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number; sy?: number; /** nothing is drawn below this height of the design (people inside the boat) */ cut?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  if (!g.o || !g.o.jacket || !g.o.pants) throw new Error("bad outfit " + g.key + " " + JSON.stringify(g.o));
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll; if (g.sy !== undefined) pl.sy = g.sy; if (g.cut) { const d0 = pl.draw, c = g.cut; pl.key += `|cut${c}`; pl.draw = (p) => { d0(p); p.g.clearRect(0, c, 600, 1000 - c); }; }
  out.places.push(pl);
  if (g.blob !== false) blob(out, x, y, z, sc);
};
const ex = <E extends string = Expr>(t: number, ...steps: [number, E][]): E => { let e = steps[0][1]; for (const [ts, x] of steps) if (t >= ts - LEAD) e = x; return e; };
const card = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
const pop = (t: number, t0: number) => (t < t0 ? 0 : t < t0 + 0.12 ? 1.25 * smooth((t - t0) / 0.12) : 1 + 0.25 * Math.max(0, 1 - (t - t0 - 0.12) / 0.12));
const stand = (expr: Expr, extra: Partial<FrontOpts> = {}): FrontOpts => ({ mode: "stand", expr, ...extra });

// ---- drawings ----
const INKC = "#1e1226";
const label = (p: Pen, text: string, x: number, y: number, px: number, fill = INKC, font = "sans-serif", maxW = 0) => {
  const g = p.g; g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle";
  const room = maxW || 2 * Math.min(x, g.canvas.width - x) - 90;
  g.font = `bold ${px}px ${font}`; const w = g.measureText(text).width;
  if (w > room) g.font = `bold ${Math.floor(px * room / w)}px ${font}`;
  g.fillText(text, x, y);
};
const { at3 } = TT;
type P2 = [number, number];
const SK = ["#fff1dd", "#ffe3c6", "#c98d62", "#f7d9b8"];
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = (seed: number, a: number, c = "200,196,190") => (p: Pen) => {
  const g = p.g;
  // one flat cloud: every bubble in a single fill, no see-through overlaps
  g.fillStyle = `rgba(${c},${(a * 0.8).toFixed(3)})`; g.beginPath(); for (let i = 0; i < 7; i++) { const x = 200 + 95 * Math.sin(seed * 3 + i * 1.9), y = 150 + 50 * Math.cos(seed * 2 + i * 2.3), r = 62 + 26 * Math.sin(i * 1.3 + seed); g.moveTo(x + r, y); g.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); } g.fill();
};
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a9d0fa", 7); };
const word1 = (p: Pen, s: string, x: number, y: number, px: number, c = INKC, font = "serif", w = 0) => { const g = p.g; g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px ${font}`; const tw = g.measureText(s).width; if (w && tw > w) g.font = `bold ${Math.floor((px * w) / tw)}px ${font}`; g.fillText(s, x, y); };
const g3 = (p: Pen, f: () => void) => { p.g.save(); f(); p.g.restore(); };
const starP = (p: Pen, x: number, y: number, r0: number, r1: number, n: number, c: string, lw: number, rot = 0) => { const P: P2[] = []; for (let i = 0; i < 2 * n; i++) { const a = (i * Math.PI) / n + rot, r = i % 2 ? r0 : r1; P.push([x + r * Math.cos(a), y + r * Math.sin(a) * 0.94]); } p.poly(P, c, lw); };
const smack = (p: Pen) => { starP(p, 200, 200, 108, 186, 10, "#ffc81a", 13); starP(p, 200, 200, 60, 112, 10, "#fff3de", 0, 0.1); };
const starD = (p: Pen) => { p.poly([[80, 6], [94, 64], [154, 80], [94, 96], [80, 154], [66, 96], [6, 80], [66, 64]], "#fff3de", 0); };
// ---------------- the wardrobe (closed colours: ink, cream, navy, red, yellow, green, brown, violet) ----------------
const O = (o: Partial<Outfit>): Outfit => ({ jacket: "#7a7098", pants: "#4e4372", boots: "#1e1226", buttons: "#ffc81a", skin: SK[0], ...o });
const COATS = ["#a4532c", "#3f8f6a", "#7a7098", "#4f62a8", "#6e3426"], DRESS = ["#d9352c", "#ffc81a", "#3f8f6a", "#4f62a8", "#a89fc0"], HAIR = ["#1e1226", "#6e3426", "#a89fc0", "#d9803c", "#c4501f"];
const GENT = (k: number) => O({ cut: "coat", shirt: "#fff3de", tie: k % 2 ? "#d9352c" : "#1e1226", jacket: COATS[k % 5], pants: k % 2 ? "#4e4372" : "#6e3426", hat: "tophat", cap: "#372c52", hair: HAIR[k % 5], moustache: k % 3 === 1 ? HAIR[k % 5] : undefined, beard: k % 3 === 2 ? HAIR[k % 5] : undefined, skin: SK[k % 4], build: k % 4 === 2 ? "stout" : "adult" });
const DAME = (k: number) => O({ jacket: DRESS[k % 5], dress: DRESS[k % 5], pants: "#fff3de", hat: k % 2 ? "ladyhat" : "bonnet", cap: DRESS[(k + 2) % 5], hair: HAIR[(k + 1) % 5], belt: "#fff3de", buttons: "#fff3de", skin: SK[(k + 1) % 4], build: k % 4 === 3 ? "stout" : "adult" });
const HAND = (k: number) => O({ cut: k % 2 ? "braces" : "vest", shirt: "#fff3de", jacket: ["#a4532c", "#fff3de", "#3f8f6a", "#e0b088"][k % 4], tie: "#d9352c", pants: ["#4e4372", "#6e3426"][k % 2], hat: "cap", cap: ["#4f62a8", "#a4532c", "#7a7098", "#d9352c"][k % 4], hair: HAIR[k % 5], moustache: k % 3 === 0 ? HAIR[k % 5] : undefined, skin: SK[(k * 3 + 1) % 4], build: k % 3 === 2 ? "stout" : "adult" });
const KID = (k: number) => O({ cut: "vest", shirt: "#fff3de", jacket: DRESS[k % 5], pants: "#6e3426", hat: "cap", cap: COATS[(k + 1) % 5], hair: HAIR[(k + 3) % 5], skin: SK[k % 4], build: "kid" });
const POET = O({ cut: "shirt", shirt: "#fff3de", jacket: "#e6dcf0", tie: "#a89fc0", pants: "#7a7098", hat: "beanie", cap: "#d9352c", hair: "#6e3426", skin: SK[0] });
const MODG = O({ cut: "suit", shirt: "#fff3de", tie: "#ffc81a", jacket: "#4f62a8", pants: "#2b3a78", hat: "hair", hair: "#1e1226", skin: SK[2] }), MODL = O({ jacket: "#d9352c", dress: "#d9352c", pants: "#d9352c", hat: "long", hair: "#6e3426", skin: SK[3], buttons: "#d9352c" }), WAIT = O({ cut: "vest", shirt: "#ffffff", jacket: "#372c52", tie: "#1e1226", pants: "#1e1226", hat: "hair", hair: "#d9803c", skin: SK[1] }), MODG2 = O({ cut: "suit", shirt: "#fff3de", tie: "#d9352c", jacket: "#ffc81a", pants: "#a4532c", hat: "hair", hair: "#6e3426", moustache: "#6e3426", skin: SK[0] }), MODL2 = O({ jacket: "#3f8f6a", dress: "#3f8f6a", pants: "#3f8f6a", hat: "long", hair: "#1e1226", skin: SK[2], buttons: "#3f8f6a" }), SWIM = O({ cut: "singlet", jacket: "#ffc81a", pants: "#d9352c", hat: "hair", hair: "#a4532c", skin: SK[1] });

// ---------------- props ----------------
const WOODC = "#c98a5c", STEEL = "#c8c0da";
const hammerD = (p: Pen) => { p.stroke([[40, 160], [560, 160]], 40, INKC); p.stroke([[44, 160], [556, 160]], 20, WOODC); p.poly([[500, 70], [600, 70], [600, 250], [500, 250]], STEEL, 16); };
const catD = (k: number, zz = false, shades = false, c = "#d9803c") => (p: Pen) => { const w = 26 * Math.sin((k / 8) * Math.PI * 2); if (zz) { p.ell(200, 270, 150, 74, c, 15); p.stroke([[330, 280], [360, 320], [230, 336 + w * 0.3]], 46, INKC); p.stroke([[330, 280], [360, 320], [230, 336 + w * 0.3]], 24, c); } else { p.stroke([[270, 330], [360, 320], [372 + w, 210]], 46, INKC); p.stroke([[270, 330], [360, 320], [372 + w, 210]], 24, c); p.poly([[120, 350], [128, 230], [160, 180], [240, 180], [280, 240], [290, 350]], c, 15); p.poly([[168, 350], [176, 250], [224, 250], [232, 350]], "#fff3de", 0); } const hx = zz ? 100 : 196, hy = zz ? 230 : 130; for (const s of [-1, 1]) p.poly([[hx + s * 20, hy - 44], [hx + s * 66, hy - 92], [hx + s * 72, hy - 16]], c, 13); p.ell(hx, hy, 78, 62, c, 15); if (shades) { for (const s of [-1, 1]) p.poly([[hx + s * 8, hy - 22], [hx + s * 58, hy - 22], [hx + s * 48, hy + 10], [hx + s * 14, hy + 10]], INKC, 5); p.stroke([[hx - 60, hy - 20], [hx + 60, hy - 20]], 9); } else for (const s of [-1, 1]) zz || k === 5 ? p.stroke([[hx + s * 40, hy - 4], [hx + s * 18, hy - 4]], 8) : p.ell(hx + s * 28, hy - 6, 10, 15, INKC, 0); p.poly([[hx - 9, hy + 14], [hx + 9, hy + 14], [hx, hy + 24]], "#d9352c", 0); p.stroke([[hx - 14, hy + 32], [hx, hy + 26], [hx + 14, hy + 32]], 6); };
const dropW = (p: Pen) => p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a9d0fa", 7);
const trayD = (p: Pen) => { p.ell(200, 180, 180, 24, STEEL, 13); for (const x of [110, 200, 290]) { p.poly([[x - 26, 60], [x + 26, 60], [x + 8, 120], [x - 8, 120]], "#ffc81a", 9); p.stroke([[x, 120], [x, 168]], 9); } };
const pigD = (w: number) => (p: Pen) => { p.poly([[40, 120], [150, 96], [220, 120], [140, 168]], "#a89fc0", 12); const y = [-70, -10, 50][w]; p.poly([[104, 120], [150, 116 + y], [196, 110 + y * 1.1], [176, 138]], "#7a7098", 11); p.ell(224, 100, 28, 26, "#a89fc0", 11); p.poly([[248, 94], [276, 104], [248, 112]], "#ffc81a", 7); p.dot(230, 96, 5); };
const zzzD = (p: Pen) => { word1(p, "Z", 60, 130, 110, INKC, "sans-serif"); word1(p, "z", 140, 60, 80, INKC, "sans-serif"); };
const cobD = (p: Pen) => { for (let i = 0; i < 5; i++) { const a = (i / 4) * Math.PI * 0.5; p.stroke([[10, 10], [10 + 380 * Math.cos(a), 10 + 380 * Math.sin(a)]], 7, "#fff3de"); } for (const r of [120, 220, 320]) { const P: P2[] = []; for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI * 0.5; P.push([10 + r * Math.cos(a), 10 + r * Math.sin(a)]); if (i < 4) P.push([10 + r * 0.88 * Math.cos(a + 0.2), 10 + r * 0.88 * Math.sin(a + 0.2)]); } p.stroke(P, 6, "#fff3de"); } };
const cloudD = (s: number) => (p: Pen) => { for (const [o, c] of [[0, "#ffffff"]] as const) for (const [x, y, r] of [[120, 150, 74], [220, 110, 96], [330, 120, 88], [430, 156, 70], [280, 164, 100]]) p.ell(x + 8 * Math.sin(s * 2 + x), y, r + o, r * 0.72 + o, c, 0); };
const hat1D = (c: string) => (p: Pen) => { p.ell(120, 120, 104, 26, c, 13); p.poly([[62, 116], [72, 46], [120, 32], [168, 46], [178, 116]], c, 13); p.stroke([[66, 98], [174, 98]], 14, INKC); };
const flagD = (w: number) => (p: Pen) => { p.stroke([[24, 16], [24, 290]], 15, INKC); p.poly([[24, 20], [110, 34 + w], [200, 20 - w], [200, 120 - w], [110, 134 + w], [24, 120]], "#d9352c", 11); };
const sheepD = (ph: number, lk: number, chew: number, wow: boolean) => (p: Pen) => { for (const [x, d] of [[190, 0], [250, 0.5], [380, 0.5], [440, 0]] as const) { const s = 24 * Math.sin((ph + d) * Math.PI * 2); p.stroke([[x, 330], [x + s, 440]], 34, INKC); p.stroke([[x, 330], [x + s, 420]], 14, "#4e4372"); } const B: P2[] = [[150, 250], [200, 176], [290, 150], [390, 168], [470, 230], [480, 300], [420, 352], [320, 366], [220, 354], [156, 314]]; for (const [x, y] of B) p.ell(x, y, 66, 58, "#fff3de", 15); for (const [x, y] of B) p.ell(x, y, 58, 50, "#fff3de", 0); p.ell(315, 260, 150, 90, "#fff3de", 0); p.stroke([[330, 300], [360, 320], [400, 308]], 8, "#c8c0da"); const hx = 110 + lk * 16, hy = 216 + 4 * chew; for (const s of [-1, 1]) p.ell(hx + s * 72, hy - 20, 34, 17, "#4e4372", 11); p.ell(hx, hy, 62, 78, "#4e4372", 14); p.ell(hx, hy - 66, 54, 34, "#fff3de", 11); for (const s of [-1, 1]) { p.ell(hx + s * 24, hy - 12, wow ? 22 : 17, wow ? 24 : 18, "#ffffff", 6); p.dot(hx + s * 24 + lk * 8, hy - 10, wow ? 5 : 8); } if (wow) p.ell(hx, hy + 44, 14, 18, "#6a1a30", 6); else p.stroke([[hx - 18, hy + 38 + 5 * chew], [hx + 6, hy + 44 - 5 * chew], [hx + 20, hy + 36]], 7, "#fff3de"); };
const gullD = (w: number) => (p: Pen) => { const y = [-74, -20, 46, -20][w]; p.poly([[200, 120], [120, 104 + y], [20, 96 + y * 1.1], [110, 138 + y * 0.6], [190, 160]], "#c8c0da", 12); p.poly([[220, 120], [300, 104 + y], [390, 96 + y * 1.1], [300, 138 + y * 0.6], [230, 160]], "#ffffff", 12); p.ell(210, 146, 62, 27, "#ffffff", 12); p.poly([[268, 138], [306, 150], [266, 158]], "#ffc81a", 8); p.dot(254, 140, 5); };
/** a horse from the side, nose to the right; ph = step, a = how far the legs swing, m = mouth open */
const horse = (coat: string, mane: string, ph: number, a = 0.5, wow = false, ride = false) => (p: Pen) => {
  const dark = mix(coat, INKC, 0.35), w = Math.PI * 2 * ph, nod = 6 * Math.sin(w * 2);
  const leg = (x: number, y: number, s: number, c: string) => { const kx = x + Math.sin(s) * 116, ky = y + Math.cos(s) * 116, b = s > 0 ? s * 0.3 : s * 1.4, fx = kx + Math.sin(b) * 118, fy = ky + Math.cos(b) * 118; p.stroke([[x, y], [kx, ky], [fx, fy]], 60, INKC); p.stroke([[x, y], [kx, ky], [fx, fy]], 34, c); p.poly([[fx - 22, fy - 6], [fx + 20, fy - 6], [fx + 32, fy + 20], [fx - 24, fy + 20]], INKC, 6); };
  const T: P2[] = [[206, 300], [150, 350 + 16 * Math.sin(w)], [130, 460 + 18 * Math.sin(w + 1)]]; p.stroke(T, 62, INKC); p.stroke(T, 38, mane);
  leg(250, 370, a * Math.sin(w), dark); leg(500, 370, a * Math.sin(w + Math.PI), dark);
  const hy = 150 + nod, N: P2[] = [[486, 262], [560, 220], [636, hy + 6], [694, hy + 66], [606, 336], [540, 360]];
  p.ell(380, 320, 200, 104, coat, 15); leg(280, 384, a * Math.sin(w + Math.PI), coat); leg(530, 384, a * Math.sin(w), coat); p.poly(N, coat, 15); p.ell(380, 320, 186, 90, coat, 0); p.poly([[500, 280], [600, 240], [596, 330], [520, 370]], coat, 0);
  if (ride) { p.poly([[290, 226], [440, 222], [452, 300], [282, 304]], "#d9352c", 12); p.stroke([[366, 230], [404, 330], [380, 410]], 66, INKC); p.stroke([[366, 230], [404, 330], [380, 410]], 40, "#4e4372"); p.poly([[356, 396], [404, 396], [436, 424], [432, 442], [352, 442]], INKC, 8); }
  const M: P2[] = [[512, 262], [575, 208], [632, hy - 4]]; p.stroke(M, 52, INKC); p.stroke(M, 30, mane);
  p.stroke([[520, 232], [584, 356]], 40, INKC); p.stroke([[520, 232], [584, 356]], 20, "#d9352c"); p.dot(556, 300, 10, "#ffc81a");
  p.g.save(); p.g.translate(670, hy + 30); p.g.rotate(0.5 + 0.05 * Math.sin(w * 2)); p.poly([[-40, -20], [-24, -84], [-2, -26]], coat, 13); p.ell(30, 20, 92, 46, coat, 15); p.ell(100, 32, 38, 34, mix(coat, "#ffffff", 0.3), 13); p.ell(14, -6, 24, 27, "#ffffff", 9); p.dot(22, wow ? -6 : -3, wow ? 6 : 10); p.dot(118, 24, 6); if (wow) p.ell(104, 58, 20, 16, "#6a1a30", 8); else p.stroke([[84, 52], [122, 50]], 7); p.stroke([[-14, 26], [58, 56], [118, 8]], 8, "#d9352c"); p.g.restore();
};
/** a gull gliding straight at you a little from the side: wings still, k = how far they are bent (a rare flap) */
const soarD = (k: number, lk: number) => (p: Pen) => { for (const s of [-1, 1]) { const y = 170 - k * 90, W: P2[] = [[450 + s * 40, 190], [450 + s * 190, 130 + y * 0.12], [450 + s * 430, y + 6], [450 + s * 330, y + 62], [450 + s * 180, 226], [450 + s * 50, 250]]; p.poly(W, s < 0 ? "#e6dcf0" : "#ffffff", 14); p.poly([[450 + s * 430, y + 6], [450 + s * 350, y + 8], [450 + s * 320, y + 56], [450 + s * 332, y + 62]], "#4e4372", 7); p.stroke([[450 + s * 90, 220], [450 + s * 260, 186 - k * 30]], 6, "#a89fc0"); } p.ell(450, 230, 74, 62, "#ffffff", 14); p.ell(450, 190, 60, 56, "#ffffff", 14); p.ell(450, 226, 50, 34, "#ffffff", 0); for (const s of [-1, 1]) { p.ell(450 + s * 24, 180, 19, 21, "#ffffff", 7); p.dot(450 + s * 24 + lk * 9, 184, 8); } p.poly([[430, 206], [470, 206], [450, 246]], "#ffc81a", 9); };
/** the little model: a kite wing over a stick body with a cross for a tail, nose to the right */
const modelD = (p: Pen) => { p.stroke([[60, 250], [520, 190]], 26, INKC); p.stroke([[60, 250], [520, 190]], 11, "#c98a5c"); p.poly([[20, 268], [70, 168], [116, 236], [84, 316]], "#d9352c", 13); p.poly([[150, 120], [330, 24], [560, 92], [420, 150]], "#fff3de", 15); p.stroke([[190, 116], [520, 94]], 7, "#c98a5c"); p.stroke([[330, 30], [404, 144]], 7, "#c98a5c"); p.stroke([[290, 130], [290, 220]], 10); p.stroke([[430, 146], [430, 200]], 10); };
/** a man-made wing of feathers, root at (30, 90), tip at (560, 60) */
const wingD = (flip: boolean, c: string) => (p: Pen) => { if (flip) { p.g.translate(0, 420); p.g.scale(1, -1); } const fe = (x: number, L: number, w: number, sl: number, col: string) => { const F: P2[] = [[x - w, 80]]; for (let i = 0; i <= 10; i++) { const a = Math.PI * (1 - i / 10); F.push([x + sl * L + w * Math.cos(a), 80 + L + w * 0.9 * Math.sin(a)]); } F.push([x + w, 80]); p.poly(F, col, 13); }; for (let i = 7; i >= 0; i--) fe(84 + i * 62, 130 + 110 * Math.sin(0.35 + (i / 7) * 2.1), 42, 0.05 + 0.03 * i, "#ffffff"); for (let i = 6; i >= 0; i--) fe(80 + i * 66, 62 + 30 * Math.sin(0.4 + (i / 6) * 2.1), 40, 0.05, c); p.stroke([[24, 94], [300, 70], [570, 56]], 42, INKC); p.stroke([[24, 94], [300, 70], [570, 56]], 21, "#c98a5c"); };
/** the tail: two red kites crossed on a pole */
const tailD = (k: number) => (p: Pen) => { p.stroke([[20, 330], [380, 230]], 34, INKC); p.stroke([[20, 330], [380, 230]], 16, "#c98a5c"); p.poly([[250, 262], [420, 40], [600, 170], [440, 380]], "#d9352c", 15); p.poly([[250, 262], [430, 160 + 46 * k], [660, 210], [440, 270 + 30 * k]], "#ffc81a", 14); p.stroke([[250, 262], [650, 210]], 8, "#a4532c"); };
const paperD = (p: Pen) => { p.poly([[14, 20], [300, 40], [586, 20], [586, 600], [300, 620], [14, 600]], "#fff3de", 15); p.stroke([[300, 44], [300, 616]], 6, "#c8b8a0"); word1(p, "1853", 300, 170, 230, "#1e1226", "serif", 520); p.poly([[50, 330], [270, 336], [270, 560], [50, 552]], "#a9d0fa", 8); p.ell(160, 420, 56, 62, "#d9352c", 8); p.poly([[142, 500], [178, 500], [174, 530], [146, 530]], "#c98a5c", 7); for (let i = 0; i < 6; i++) p.stroke([[334, 350 + i * 38], [550 - 40 * (i % 3), 346 + i * 38]], 13, "#7a7098"); for (const x of [30, 570]) for (const ps of [0, 1]) for (let i = 0; i < 4; i++) p.stroke([[x - 14, 250 + i * 30], [x + 14, 250 + i * 30]], ps ? 22 : 42, ps ? SK[1] : INKC); };
const signD = (s: string) => (p: Pen) => { for (const x of [90, 510]) p.stroke([[x, 0], [x, 80]], 10); p.poly([[14, 70], [586, 70], [586, 250], [14, 250]], "#c98a5c", 16); p.poly([[36, 92], [564, 92], [564, 228], [36, 228]], "#fff3de", 7); word1(p, s, 300, 162, 130, "#d9352c", "serif", 480); };
const brickD = (p: Pen) => { p.poly([[14, 40], [186, 14], [226, 60], [54, 92]], "#e0785a", 13); p.poly([[14, 40], [54, 92], [54, 150], [14, 98]], "#a4432c", 13); p.poly([[54, 92], [226, 60], [226, 118], [54, 150]], "#d9583c", 13); };
const featherD = (p: Pen) => { p.poly([[10, 50], [60, 14], [130, 20], [150, 44], [90, 74]], "#ffffff", 9); p.stroke([[4, 54], [130, 36]], 6, "#a89fc0"); };
const cakeD = (k: number) => (p: Pen) => { p.ell(200, 290, 186, 26, STEEL, 13); p.poly([[60, 170], [340, 170], [340, 290], [60, 290]], "#fff3de", 15); p.poly([[60, 170], [340, 170], [340, 206], [310, 226], [270, 204], [230, 228], [190, 204], [150, 226], [110, 204], [60, 222]], "#d9352c", 9); p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.lineWidth = 16; p.g.strokeStyle = "#ffffff"; p.g.lineJoin = "round"; p.g.font = "bold 150px sans-serif"; p.g.strokeText("79", 200, 106); p.g.fillStyle = "#d9352c"; p.g.fillText("79", 200, 106); for (const x of [160, 246]) p.poly([[x, 4 + 8 * k], [x + 13, 34], [x, 48], [x - 13, 34]], "#ffc81a", 7); };
const propD = (a: number) => (p: Pen) => { p.g.translate(150, 150); p.g.rotate(a); p.poly([[-140, -14], [0, -24], [140, -14], [140, 14], [0, 24], [-140, 14]], "#c98a5c", 12); p.ell(0, 0, 22, 22, "#ffc81a", 9); };
const canD = (p: Pen) => { p.poly([[50, 20], [150, 20], [186, 190], [14, 190]], "#7a7098", 13); p.stroke([[60, 24], [100, 2], [140, 24]], 10); };
const forkD = (p: Pen) => { p.stroke([[50, 130], [50, 590]], 28, INKC); p.stroke([[50, 130], [50, 586]], 13, "#c98a5c"); for (const x of [14, 50, 86]) p.stroke([[x, 14], [x, 120]], 13); p.stroke([[14, 122], [86, 122]], 15); };
type K3 = [number, V3];
/** smooth keyframes; a hop adds height in the middle of a move */
const kf = (t: number, K: K3[], hop = 0): V3 => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const u = smooth((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])), a = K[i - 1][1], b = K[i][1], far = Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.05 ? 1 : 0; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + far * hop * Math.sin(Math.PI * u), lerp(a[2], b[2], u)]; } return K[K.length - 1][1]; };
const up = (a: V3, y: number): V3 => [a[0], a[1] + y, a[2]];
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
  const O3 = (x: number, y: number, z: number): V3 => at3(s.set, x + (DX[id] ?? 0), y, z);
  const run2 = (i: number, rate = 2.1) => q((((t * rate + hh(i, 3)) % 1) + 1) % 1, 24);
  const wall = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, at, w, (w * ch) / cw, { yaw: 0, ...extra });
  const glowAt = (at: V3, w: number) => card(out, "gl", 400, 400, glowDraw, at, w, w, { soft: true });


  const fx2 = (key: string, w: number, h: number, d: (p: Pen) => void, at: V3, sz: number, extra: Partial<FxPlace> = {}) => card(out, key, w, h, d, at, sz, (sz * h) / w, extra);
  const sweat = (at: V3, n = 3) => { for (let k = 0; k < n; k++) { const u = (((t * 1.3 + k / n) % 1) + 1) % 1, sd = k % 2 ? 1 : -1; if (u < 0.8) held("drp", 60, 70, drop, at, sd * (0.26 + 0.24 * u), 1.6 + 0.22 * u - 0.7 * u * u, 0.12, 0.075, { rot: sd * 0.5 }); } };
  const dust = (key: string, at: V3, t0: number, w = 1.2, life = 0.8) => { const u = (t - t0) / life; if (u > 0 && u < 1) for (const sd of [-1, 0, 1]) card(out, `du${key}${q(u, 8)}${sd}`, 400, 300, smokeDraw(sd + 2, q(0.75 * (1 - u), 10), "226,206,180"), [at[0] + sd * w * (0.3 + 0.5 * u), at[1] + 0.12 + 0.25 * u, at[2] + 0.1], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); };
  const motes = (n: number, x: number, y: number, z: number, w: number, c = "rgba(255,236,190,.85)") => { for (let k = 0; k < n; k++) { const u = (((t * (0.08 + 0.08 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; card(out, "mt" + c, 32, 32, (p) => p.ell(16, 16, 9, 9, c, 0), [x + (hh(k, 7) - 0.5) * w + 0.1 * Math.sin(t + k), y + 2.4 * u - 1.2, z + (hh(k, 8) - 0.5) * 1.4], 0.03, 0.03, { soft: true }); } };

  const side = (i: number, o: Outfit, key: string, at: V3, so: SideOpts, mirror = false, bl = true) => { out.places.push(person(cam, { i, o, okey: key }, at[0], at[1], at[2], { side: true, mirror }, {}, { blink: lidAt(t, i), ...so })); if (bl) blob(out, at[0], O3(0, 0, 0)[1], at[2], 1); };
  const popF = (key: string, cw: number, ch: number, d: (p: Pen) => void, at: V3, w: number, t0: number, extra: Partial<FxPlace> = {}) => { const k = pop(t, t0); if (k > 0.02) fx2(key, cw, ch, d, at, w * k, extra); };



  const FW = { x: cam.right.z, z: -cam.right.x };
  const puff = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.9; if (u > 0 && u < 1) for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.62; card(out, `pf${key}${q(u, 8)}${k}`, 400, 300, smokeDraw((k % 5) + 1, q(0.7 * (1 - u), 10), "214,188,150"), [at[0] + w * Math.sin(a) * (0.4 + u), at[1] + w * 0.25 * (0.3 + u), at[2] + 0.2 + 0.1 * k], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); } };
  const wv = (k: number, r = 8) => q(0.72 + 0.22 * Math.sin(t * r + k * 1.7), 6), ht = (k: number, a = 5, r = 5) => q(a * Math.sin(t * r + k * 1.3), 4);
  const bobY = (i: number, r = 9, a = 0.05) => a * Math.abs(Math.sin(t * r + i * 1.3));
  const man = (k: number, o: Outfit, key: string, x: number, z: number, fo: FrontOpts, y = 0, extra: Partial<Fig> = {}) => P(400 + k, o, key, O3(x, y, z), fo, extra);
  const smk = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.22; if (u > 0 && u < 1) card(out, "smack", 400, 400, smack, at, w * (0.6 + 0.6 * u), w * (0.6 + 0.6 * u), { rot: 0.3 * hh(w * 10, t0) }); };

  // ---- helpers of this story ----
  const table = (at: V3, spec: string, yaw = 0) => veh("table", spec, at, yaw);
  const trail = (n: number, at: V3, dx: number, w: number, c: string, z = 0.2, life = 0.9) => { for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1; card(out, `dw${c}${k % 3}${q(1 - u, 8)}`, 400, 300, smokeDraw((k % 3) + 1, q(0.6 * (1 - u), 10), c), [at[0] + dx * u, at[1] + 0.15 + 0.5 * w * u, at[2] + z * (k % 2 ? 1 : -1)], w * (0.5 + 1.1 * u), w * 0.75 * (0.5 + 1.1 * u), { soft: true }); } };
  const eye = (at: V3): [V3, V3] => { const f: V3 = [at[0] - cam.pos.x, at[1] - cam.pos.y, at[2] - cam.pos.z], l = Math.hypot(...f) || 1, n: V3 = [f[0] / l, f[1] / l, f[2] / l], r3 = cam.right; return [n, [r3.y * n[2] - r3.z * n[1], r3.z * n[0] - r3.x * n[2], r3.x * n[1] - r3.y * n[0]]]; };
  /** a card whose drawing runs from pixel (x0, y) to (x1, y), stretched between two points of the world */
  const span = (key: string, cw: number, ch: number, d: (p: Pen) => void, A: V3, B: V3, x0: number, x1: number, dn = 0, y0 = ch / 2) => { const m: V3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], [n, u3] = eye(m), v: V3 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], dx = v[0] * cam.right.x + v[1] * cam.right.y + v[2] * cam.right.z, dy = v[0] * u3[0] + v[1] * u3[1] + v[2] * u3[2], L = Math.max(0.05, Math.hypot(dx, dy)), w = (L * cw) / (x1 - x0), rot = Math.atan2(dy, dx), ox = (cw / 2 - (x0 + x1) / 2) * (w / cw), oy = (y0 - ch / 2) * (w / cw), cs = Math.cos(rot), sn = Math.sin(rot), px = ox * cs - oy * sn, py = ox * sn + oy * cs; card(out, key, cw, ch, d, [m[0] + cam.right.x * px + u3[0] * py - n[0] * dn, m[1] + cam.right.y * px + u3[1] * py - n[1] * dn, m[2] + cam.right.z * px + u3[2] * py - n[2] * dn], w, (w * ch) / cw, { rot }); return L; };
  /** a whole arm between two points of the world: elbow by its real length, sleeve, cuff and a hand (hands.ts) */
  const arm2 = (A: V3, B: V3, o: { coat: string; skin?: string; cuff?: string; L?: number; w?: number; bend?: number; pose?: Pose; dir?: number; t?: number; dn?: number }) => {
    const m: V3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], [n, u3] = eye(m), pr = (P: V3): P2 => { const v = [P[0] - m[0], P[1] - m[1], P[2] - m[2]]; return [q(v[0] * cam.right.x + v[1] * cam.right.y + v[2] * cam.right.z, 200), q(v[0] * u3[0] + v[1] * u3[1] + v[2] * u3[2], 200)]; };
    const a = pr(A), b = pr(B), L = Math.max(o.L ?? 0.56, 1.004 * Math.hypot(a[0] - b[0], a[1] - b[1])), e1 = elbow(a, b, L, 1), e2 = elbow(a, b, L, -1), el = o.bend ? (o.bend > 0 ? e1 : e2) : e1[1] < e2[1] ? e1 : e2, SZ = Math.ceil((L + 0.5) * 20) / 20, W = Math.hypot(m[0] - cam.pos.x, m[1] - cam.pos.y, m[2] - cam.pos.z) > 6.5 ? 420 : 1000, k = W / SZ, X = (v: P2): P2 => [W / 2 + v[0] * k, W / 2 - v[1] * k], pose = o.pose ?? "fist", dir = o.dir === undefined ? undefined : q(o.dir, 30);
    card(out, `ar${W}${o.coat}${pose}${a}${b}${SZ}${dir}${o.t ?? 1}${o.bend ?? 0}${L.toFixed(3)}`, W, W, (p) => armPen(p, X(a), X(el), X(b), { w: (o.w ?? 0.062) * k, lit: o.coat, skin: o.skin ?? SK[0], cuff: o.cuff, pose, dir, t: o.t }), [m[0] - n[0] * (o.dn ?? 0.1), m[1] - n[1] * (o.dn ?? 0.1), m[2] - n[2] * (o.dn ?? 0.1)], SZ, SZ);
  };
  const limb = (A: V3, B: V3, coat: string, _bend = 1, dn = 0.1, o: { pose?: Pose; dir?: number; bend?: number; t?: number } = {}) => arm2(A, B, { coat, dn, ...o });
  const f = Math.round(t * FPS);
  /** everybody is alive: chest and shoulders breathe, the weight goes from foot to foot, the head never holds still, and both hands always do
   *  something. L and R are the hands (left and right in the picture), in metres from the feet; arms are two straight pieces */
  type H2 = [number, number, Pose?, number?];
  /** one swing out and back; and a hand on its way between two places */
  const bump = (t0: number, d: number) => Math.sin(clamp01((t - t0) / d) * Math.PI), go2 = (t0: number, a: H2, b: H2, d = 0.28): H2 => { const u = (t - t0) / d; if (u <= 0) return a; const k = 1 - Math.exp(-4.5 * u) * Math.cos(u * 5); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), u > 0.4 ? b[2] : a[2], u > 0.4 ? b[3] : a[3]]; };
  /** what a face drifts through while it means the same thing */
  const MOOD: Partial<Record<Expr, Expr[]>> = { neutral: ["neutral", "smile", "whistle"], smile: ["smile", "grin", "smile_closed"], grin: ["grin", "laugh", "smile"], laugh: ["laugh", "grin"], tired: ["tired", "yawn", "tired", "stern"], stern: ["stern", "angry", "stern", "neutral"], nervous: ["nervous", "shock"], shock: ["shock", "shock", "nervous"], proud: ["proud", "grin"], angry: ["angry", "stern"] };
  /** everyone's own clock: a new beat about every 0.9 s, never the same moment as the neighbour. n = beat, u = seconds into it */
  const beat = (i: number) => { const d = 0.72 + 0.3 * hh(i, 41), c = t / d + 7 * hh(i, 42), n = Math.floor(c); return { n, u: (c - n) * d, d }; };
  const mood = (i: number, e: Expr) => { const m = MOOD[e]; return m ? m[Math.floor(hh(beat(i).n, i * 3 + 1) * m.length)] : e; };
  /** small business for an empty hand: scratch the head, fix the hat, wave, rub the chin, shrug, hand on hip */
  const BIZ: ((sd: number, w: number) => H2)[] = [(sd) => [sd * 0.3, 0.84, "fist", 1.57], (sd, w) => [sd * 0.09, 1.02 + 0.02 * w, "fist"], (sd, w) => [sd * (0.4 + 0.08 * w), 1.52, "open"], (sd, w) => [sd * (0.44 + 0.02 * w), 1.4, "fist", -1.57], (sd, w) => [sd * 0.42, 1.12 + 0.04 * w, "open"], (sd) => [sd * 0.25, 0.92, "fist", 1.57]];
  const biz = (i: number, sd: number, h: H2): H2 => { const { n, u, d } = beat(i + (sd > 0 ? 0 : 50)), k = hh(n, i * 5 + sd + 2); if (k < 0.2) return h; const b = BIZ[Math.floor(((k - 0.2) / 0.8) * 5.99)](sd, Math.sin(t * 15)), on = 1 - Math.exp(-14 * u) * Math.cos(u * 11), off = glide01((u - d + 0.22) / 0.22), a = on * (1 - off); return [lerp(h[0], b[0], a), lerp(h[1], b[1], a), a > 0.4 ? b[2] : h[2], a > 0.4 ? b[3] : h[3]]; };
  let HL: V3 = [0, 0, 0], HR: V3 = [0, 0, 0]; // where the last person's hands ended up: things they hold go there
  const guy = (i: number, o: Outfit, key: string, x: number, y: number, z: number, e: Expr, L: H2 | null, R: H2, g: { /** the face stays as given */ fix?: boolean; /** hands with nothing to do or hold: they find something */ free?: "L" | "R" | "LR"; sc?: number; look?: number; facing?: -1 | 0 | 1; tilt?: number; roll?: number; fo?: Partial<FrontOpts>; blob?: boolean; dn?: number; amp?: number; cut?: number } = {}) => {
    const hop = g.free && beat(i).n % 2 ? 0.07 * bump(t - beat(i).u, 0.26) : 0, sc = g.sc ?? 1, at = O3(x + (g.free ? 0.03 * Math.sin(t * 2.3 + i) : 0), y + hop, z), am = g.amp ?? 1, zz = e === "sleep", { n, u } = beat(i), pop = zz ? 0 : Math.exp(-7 * u) * Math.sin(u * 20), roll = (g.roll ?? 0) + am * (0.036 * Math.sin(t * 2.3 + i * 2.1) + 0.02 * pop * (n % 2 ? 1 : -1)), sy = 1 + 0.02 * Math.sin(t * 3.4 + i * 1.7) - 0.05 * am * pop;
    if (L && g.free?.includes("L")) L = biz(i, -1, L); if (g.free?.includes("R")) R = biz(i, 1, R); if (!g.fix) e = mood(i, e);
    const wander = q(0.55 * Math.sin(Math.floor(t * 0.9 + i * 0.61) * 2.7 + i), 8);
    P(500 + i, o, key, at, { mode: "stand", expr: e, noArms: true, look: g.look !== undefined && hh(n, i + 60) < 0.7 ? g.look : wander, facing: g.facing ?? 0, headTilt: q((g.tilt ?? 0) + am * (6 * Math.sin(t * 2.6 + i * 1.3) + 5 * pop), 3), ...g.fo }, { scale: sc, roll, sy, blob: g.blob ?? true, cut: g.cut });
    const J = (dx: number, dy: number, dn = 0): V3 => { const X = (dx * Math.cos(-roll) - dy * Math.sin(roll)) * sc, Y = (dy * Math.cos(roll) + dx * Math.sin(roll)) * sy * sc; return near(at, X, Y, dn); }, w = o.build === "stout" ? 0.2 : 0.17, coat = o.cut === "singlet" ? o.skin! : o.cut === "vest" || o.cut === "braces" ? o.shirt ?? o.jacket : o.jacket;
    const low = o.build === "kid" ? 0.84 : 1; // a child's shoulders and hands sit lower
    [L, R].forEach((h, k) => { if (!h) return; const sd = k ? 1 : -1; if (low < 1 && h[1] > 0.95 && h[1] < 1.6 && Math.abs(h[0]) < 0.5) h = [sd * 0.5, h[1], h[2], h[3]]; const H = J(h[0] + 0.02 * Math.sin(t * 3.1 + i + k * 2), h[1] * low + 0.028 * Math.sin(t * 3.4 + i * 1.7 + k)); if (k) HR = near(H, 0, 0, (g.dn ?? 0.1) * 0.7); else HL = near(H, 0, 0, (g.dn ?? 0.1) * 0.7); limb(J(sd * w, 1.1 * low), H, coat, 1, g.dn ?? 0.1, { pose: h[2] ?? "fist", dir: h[3], t: sd }); });
    return J;
  };
  const HANG = (sd: number): H2 => [sd * 0.3, 0.72, "fist", 1.57], CROSS: [H2, H2] = [[0.13, 0.95, "fist", 0.1], [-0.13, 1.0, "fist", 3.0]];
  /** Max: feet at (x, y, z); the hands are given in his own drawing (see pilot.ts) */
  const mx = (x: number, y: number, z: number, sc: number, o: MaxO, roll = 0) => { const S = o.mode === "sit" || o.mode === "rock" ? SITY : SOLE, k = SU * sc; out.places.push({ key: `mx${f}|${id}|${o.k ?? 0}`, draw: (p) => { p.g.save(); p.g.translate(36, 118); p.g.scale(0.88, 0.88); drawMax(p, f, o); p.g.restore(); }, x: O3(x, 0, 0)[0], y: O3(0, y, 0)[1] - (975 - (S * 0.88 + 118)) * (k / 0.88), z: O3(0, 0, z)[2], scale: sc / 0.88, roll, size: [1200, 2000, 2] }); if (y < 0.4 && S === SOLE) blob(out, ...O3(x, y, z), 1.05); return (X: number, Y: number, dn = 0.05): V3 => near(O3(x, y, z), (X - 300) * k, (S - Y) * k, dn); };
  const pigeons = (n: number, x: number, z: number, t0: number, sx = 1) => { for (let k = 0; k < n; k++) { const u = t - t0 - 0.07 * k, a = hh(k, 21) * 2 - 1; if (u < 0) fx2("pg0", 300, 200, pigD(0), O3(x + a * 1.3, 0.16 + 0.03 * Math.abs(Math.sin(t * 9 + k)), z + hh(k, 22) * 2), 0.4); else if (u < 2.4) fx2(`pg${Math.floor(t * 12 + k) % 3}`, 300, 200, pigD(Math.floor(t * 12 + k) % 3), O3(x + a * 1.3 + sx * a * u * 2.2, 0.2 + 2.3 * u + hh(k, 23) * u, z + hh(k, 22) * 2 + 0.6 * u), 0.42); } };
  const confetti = (n: number, z0: number, dz: number, w = 7, h = 7) => { for (let k = 0; k < n; k++) { const u = (((t * (0.13 + 0.1 * hh(k, 1)) + hh(k, 2)) % 1) + 1) % 1, c = k % 5, sz = 0.11 + 0.05 * hh(k, 5); card(out, `cf${c}`, 40, 40, (p) => p.poly([[6, 12], [32, 6], [34, 28], [8, 34]], ["#fff3de", "#d9352c", "#ffc81a", "#3f8f6a", "#ffffff"][c], 0), O3((hh(k, 3) - 0.5) * w + 0.4 * Math.sin(t * 3 + k), h * (1 - u) + 0.1, z0 - dz * hh(k, 4)), sz, sz * Math.abs(Math.cos(t * 6 + k)) + 0.01, { rot: t * 3 + k }); } };
  const say = (a: number, r = 9) => a * Math.sin(t * r);
  const clouds = (n: number, y0: number, sp: number, w: number, x = 0, z = -14, c = 1) => { for (let k = 0; k < n; k++) { const u = (((t * sp * (0.7 + 0.5 * hh(k, 4)) + hh(k, 5)) % 1) + 1) % 1; card(out, `cl${k % 3}`, 560, 260, cloudD(k % 3), O3(x + (0.5 - u) * 34 * c, y0 + 7 * (hh(k, 6) - 0.5), z - 5 * hh(k, 7)), w * (0.6 + 0.8 * hh(k, 8)), w * 0.464 * (0.6 + 0.8 * hh(k, 8)), { soft: true }); } };
  const prints = (at: V3, w: number) => dust("pr", at, t, w);
  const stars = (at: V3, w = 0.34) => { for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; card(out, "star", 160, 160, starD, [at[0] + w * Math.cos(a), at[1] + 0.09 * Math.sin(a), at[2] + 0.12 * Math.sin(a)], 0.17, 0.17); } };
  const cat = (x: number, y: number, z: number, w = 0.7, zz = false, shades = false, c?: string) => { const k = Math.floor(t * 9) % 8, bl = !zz && Math.floor(t * 9) % 23 < 2 ? 5 : k; fx2(`cat${bl}${zz}${shades}${c}`, 420, 380, catD(bl, zz, shades, c), O3(x, y + w * 0.43 * (zz ? 0.95 + 0.04 * Math.sin(t * 2.4) : 1), z), w); };
  // ---- crowds: every person has a job of their own and changes it during the shot ----
  type Fan = [number, number, Outfit, string, number?];
  /** m = what the crowd is doing: watch (points, nudges, hats), gasp (hands to the face), hide (eyes covered), peek, cheer (jumping, hats in the air). `s0` = when this mood began, each reacts a few frames after the neighbour */
  const fans = (L: Fan[], y: number, m: (tt: number) => "watch" | "gasp" | "hide" | "peek" | "cheer", o: { look?: number; i0?: number; sc?: number } = {}) => L.forEach(([x, z, of, key, sc], n) => { const i = (o.i0 ?? 100) + n, late = 0.05 + 0.22 * hh(i, 71), mm = m(t - late), { n: bn, u } = beat(i), alt = (bn + n) % 4, hop = mm === "cheer" ? 0.17 * Math.abs(Math.sin(t * (7 + 2 * hh(i, 5)) + i)) : mm === "gasp" ? 0.05 * bump(u, 0.3) : 0, w = Math.sin(t * 13 + i);
    const P0: Record<string, [Expr, H2, H2]> = { watch: [alt === 1 ? "grin" : alt === 2 ? "shock" : "smile", alt === 0 ? [-0.36, 1.62 + 0.03 * w, "point", -1.9] : alt === 1 ? [-0.16, 1.2, "fist", -1.4] : HANG(-1), alt === 3 ? [0.42, 1.58 + 0.05 * w, "open"] : alt === 2 ? [0.12, 1.22, "open", 2.6] : alt === 0 ? [0.44, 1.12 + 0.05 * w, "fist"] : [0.3, 1.64, "fist", -2.2]], gasp: i % 3 === 0 ? ["shock", [-0.42, 1.1, "open"], [0.42, 1.34 + 0.05 * w, "point", x > 0 ? 2.8 : -0.3]] : i % 3 === 1 ? ["nervous", [-0.1, 1.42 + 0.02 * w, "open", -0.5], [0.12, 1.0, "fist"]] : ["shock", [-0.2, 1.42 + 0.02 * w, "open", -1.3], [0.2, 1.42 - 0.02 * w, "open", -1.8]], hide: i % 4 === 1 ? ["shock", [-0.22, 1.36 + 0.02 * w, "open", -1.3], [0.22, 1.36, "open", -1.8]] : i % 4 === 3 ? ["nervous", [-0.27, 1.6 - 0.03 * w, "fist", -1.2], [0.27, 1.6 - 0.03 * w, "fist", -1.9]] : [alt % 2 ? "nervous" : "shock", [-0.1, 1.54, "open", -0.5], [0.1, 1.54, "open", -2.6]], peek: i % 4 === 1 ? ["smile", [-0.36, 1.1, "fist"], [0.4, 1.5 + 0.05 * w, "point", -1.4]] : i % 4 === 3 ? ["grin", [-0.3, 0.95], [0.3, 1.66 + 0.04 * w, "fist", -2.2]] : ["nervous", [-0.1, 1.54 - 0.1 * bump(u, 0.5), "open", -0.5], [0.17 + 0.1 * bump(u, 0.6), 1.44, "open", -2.2]], cheer: i % 4 === 1 ? ["laugh", [-0.08 - 0.08 * w, 1.24, "open", 0], [0.08 + 0.08 * w, 1.24, "open", 3.1]] : i % 4 === 2 ? ["grin", [-0.28, 0.92, "fist"], [0.4, 1.7 + 0.08 * w, "fist"]] : [alt % 2 ? "laugh" : "grin", [-0.38 - 0.05 * w, 1.72 + 0.06 * w, alt === 2 ? "fist" : "open"], [0.38 + 0.05 * w, 1.72 - 0.06 * w, alt === 1 ? "fist" : "open"]] }; const [e, L0, R0] = P0[mm];
    const g0 = go2(0, L0, L0), J = guy(i, of, key, x, y + hop, z, e, g0, R0, { look: (x > 0 ? -0.7 : 0.7) * (o.look ?? 1), sc, blob: y < 0.4 && hop < 0.05, roll: mm === "cheer" ? 0.05 * w : mm === "hide" ? 0.06 * (x > 0 ? 1 : -1) : 0 }); if (mm === "cheer" && alt === 1 && i % 4 !== 1) card(out, "hatw", 240, 160, hat1D("#372c52"), J(0.4 + 0.05 * w, 1.95 - 0.06 * w, 0.14), 0.42, 0.28, { rot: 0.4 * w }); if (id !== 21 && mm === "cheer" && alt === 3 && i % 4 !== 1) { const fk = q(16 * Math.sin(t * 12 + i), 0.25); card(out, "flg" + fk, 220, 300, flagD(fk), J(0.46 + 0.05 * w, 1.98, 0.13), 0.42, 0.57); } });
  const tossed = (n: number, x: number, y: number, z: number, w: number, t0: number) => { for (let k = 0; k < n; k++) { const u = (t - t0 - 0.05 * k) / 1.5; if (u > 0 && u < 1) fx2("hatT" + (k % 2), 240, 160, hat1D(["#372c52", "#a4532c"][k % 2]), O3(x + (hh(k, 1) - 0.5) * w, y + 4.6 * u * (1 - u) * (1.6 + hh(k, 2)), z - 2 * hh(k, 4)), 0.5, { rot: t * 7 + k }); } };
  const people = (i0: number, z: number, y0: number, n: number, sp: number, w = 12) => { for (let k = 0; k < n; k++) { const d = k % 2 ? 1 : -1, u = (((t * sp * (0.8 + 0.4 * hh(k, i0)) + hh(k, i0 + 1) * w) % w) + w) % w; walker(i0 + k, k % 3 ? GENT(k + i0) : DAME(k + i0), (k % 3 ? "g" : "d") + ((k + i0) % 20), O3(d * (u - w / 2), y0, z - 0.7 * k), d, 0.02, k % 2 ? "whistle" : "smile"); } };
  // ---- the people and things of this story ----
  const W1 = (o: Partial<Outfit>) => O(o);
  const SHIL = W1({ moustache: undefined, cut: "suit", shirt: "#fff3de", tie: "#3f8f6a", jacket: "#d9803c", pants: "#6e3426", hat: "boater", cap: "#1e1226", hair: "#a4532c", skin: SK[0] }), FARM = W1({ cut: "braces", shirt: "#4f62a8", jacket: "#4f62a8", tie: "#4f62a8", pants: "#a4532c", hat: "hair", hair: "#6e3426", skin: SK[3], build: "stout" }), FARMA = { ...FARM, ache: true };
  const JUDG = W1({ cut: "coat", jacket: "#372c52", shirt: "#fff3de", tie: "#fff3de", pants: "#372c52", hat: "vanb", hair: "#e6dcf0", skin: SK[1], build: "stout" }), COP = W1({ jacket: "#2b3a78", pants: "#2b3a78", hat: "copcap", cap: "#2b3a78", hair: "#1e1226", moustache: "#1e1226", belt: "#ffc81a", skin: SK[2] }), CLRK = W1({ cut: "vest", shirt: "#ffffff", jacket: "#3f8f6a", tie: "#d9352c", pants: "#4e4372", hat: "hair", hair: "#1e1226", skin: SK[0] });
  const DEN = [W1({ cut: "suit", jacket: "#5c5488", shirt: "#fff3de", tie: "#d9352c", pants: "#372c52", hat: "hair", hair: "#c4501f", moustache: "#c4501f", skin: SK[1], build: "stout" }), W1({ cut: "suit", jacket: "#3f8f6a", shirt: "#fff3de", tie: "#ffc81a", pants: "#372c52", hat: "hair", hair: "#1e1226", beard: "#1e1226", moustache: "#1e1226", skin: SK[3] }), W1({ cut: "suit", jacket: "#a4532c", shirt: "#fff3de", tie: "#4f62a8", pants: "#372c52", hat: "jackson", hair: "#e6dcf0", moustache: "#e6dcf0", skin: SK[2] })];
  const BND = (k: number) => W1({ jacket: "#4f62a8", pants: "#fff3de", buttons: "#ffc81a", belt: "#ffc81a", hat: "copcap", cap: "#d9352c", hair: HAIR[k], moustache: k % 2 ? undefined : HAIR[k], skin: SK[k % 4], build: k === 0 ? "stout" : "adult" });
  type G = Parameters<typeof guy>[9]; type Man = (x: number, y: number, z: number, e: Expr, L: H2 | null, R: H2, g?: G) => ReturnType<typeof guy>;
  const who = (i: number, o: Outfit, key: string): Man => (x, y, z, e, L, R, g = {}) => guy(i, o, key, x, y, z, e, L, R, g);
  const shil = who(1, SHIL, "shil"), farm = who(2, FARM, "farm"), farmA = who(2, FARMA, "farmA"), judg = who(3, JUDG, "judg"), cop = who(4, COP, "cop"), clrk = who(5, CLRK, "clrk"), den = (k: number) => who(6 + k, DEN[k], "den" + k), gent = (k: number) => who(20 + k, GENT(k), "g" + k), dame = (k: number) => who(30 + k, DAME(k), "d" + k), dameA = (k: number) => who(30 + k, { ...DAME(k), ache: true, hat: "hair" }, "da" + k), hand = (k: number) => who(40 + k, HAND(k), "h" + k), kid = (k: number): Man => (x, y, z, e, L, R, g = {}) => guy(50 + k, KID(k), "k" + k, x, y, z, e, L, R, { sc: 0.9, ...g });
  const w9 = Math.sin(t * 9), w14 = Math.sin(t * 14), fl = (r: number, i = 0) => Math.abs(Math.sin(t * r + i)), S = (fr: number) => fr / FPS;
  const clampI = (v: number, m: number) => Math.max(0, Math.min(m, Math.floor(v))), cl1 = (v: number) => q(Math.max(-1, Math.min(1, v)), 8), back1 = (u: number) => (u <= 0 ? 0 : 1 - Math.exp(-4.5 * u) * Math.cos(u * 5));
  const rays = (at: V3, w: number) => { for (let k = 0; k < 8; k++) { const a = k * 0.785 + t * 0.7, r = w * (0.62 + 0.1 * Math.sin(t * 14 + k)); fx2("ryy", 200, 60, (p) => p.poly([[8, 30], [192, 8], [192, 52]], "#ffc81a", 9), [at[0] + r * Math.cos(a), at[1] + r * Math.sin(a), at[2]], w * 0.42, { rot: a }); } };
  const heartP = (p: Pen, x: number, y: number, r: number) => { p.g.save(); p.g.translate(x, y); p.g.scale(r / 70, r / 70); p.poly([[0, 74], [-70, 0], [-72, -36], [-40, -62], [-8, -46], [0, -26], [8, -46], [40, -62], [72, -36], [70, 0]], "#d9352c", 13); p.stroke([[-46, -34], [-50, -14]], 11, "#ffffff"); p.g.restore(); };
  /** one gesture after another: [frame, hand] */
  const seq = (...K: [number, H2][]): H2 => { let k = 0; while (k < K.length - 1 && f >= K[k + 1][0]) k++; return k ? go2(S(K[k][0]), K[k - 1][1], K[k][1], 0.24) : K[0][1]; };
  const gripT = (key: string, w: number, h: number, d: (p: Pen) => void, at: V3, sz: number, g: number, rot: number) => fx2(key, w, h, d, [at[0] - Math.sin(rot) * g * cam.right.x, at[1] + Math.cos(rot) * g, at[2] - Math.sin(rot) * g * cam.right.z], sz, { rot });
  /** fingers closed over the edge of a thing, in front of it */
  const grab = (at: V3, s: number, dn = 0.05) => fx2("wrp" + s, 130, 130, (p) => wrap(p, 65, 65, s, 1, SK[0]), [at[0], at[1], at[2] + dn], 0.21);
  const held2 = (w: number, d: (at: V3) => void, dy = 0) => { d([(HL[0] + HR[0]) / 2, (HL[1] + HR[1]) / 2 + dy, HL[2] + 0.06]); for (const s of [-1, 1]) grab([(HL[0] + HR[0]) / 2 + s * w / 2, (s < 0 ? HL : HR)[1] + dy, HL[2]], s, 0.1); };
  const coinD = (p: Pen) => { p.ell(40, 40, 32, 32, "#ffc81a", 9); p.stroke([[40, 24], [40, 56]], 8, "#e09a1c"); };
  const rope = (key: string, A: V3, B: V3, w = 10) => span("rp" + key + w, 1000, 60, (p) => { p.stroke([[10, 30], [990, 30]], w * 2, INKC); p.stroke([[10, 30], [990, 30]], w, "#e0b070"); }, A, B, 10, 990);
  const horseAt = (x: number, y: number, z: number, sc: number, dir = 1, rate = 0) => { const ph = rate ? PH(t, rate, 16) : q(0.02 * Math.sin(t * 2.5), 60); fx2(`hs${ph}${dir}`, 860, 660, (p) => { if (dir < 0) { p.g.translate(860, 0); p.g.scale(-1, 1); } p.g.translate(10, 6); horse("#c98a5c", "#6e3426", ph)(p); }, O3(x, y + 1.06 * sc, z), 2.8 * sc); blob(out, ...O3(x - 0.3, y, z), 1.9 * sc); };
  const mouse = (x: number, y: number, z: number, d: number, w = 0.4) => fx2("mou" + d + (Math.floor(t * 12) % 2), 260, 150, (p) => { if (d < 0) { p.g.translate(260, 0); p.g.scale(-1, 1); } const k = Math.floor(t * 12) % 2 ? 9 : -9; p.stroke([[60, 100], [10, 80 + k]], 11); p.ell(120, 94, 70, 40, "#a89fc0", 12); p.ell(170, 54, 22, 22, "#d977a8", 10); p.ell(196, 92, 38, 30, "#a89fc0", 11); p.dot(206, 84, 6); p.dot(234, 96, 6); for (const u of [90, 150]) p.stroke([[u, 130], [u + k, 144]], 11); }, O3(x, y + 0.3 * w, z), w);
  const tumble = (x: number, y: number, z: number) => fx2("tmb", 260, 260, (p) => { for (let i = 0; i < 7; i++) { p.g.save(); p.g.translate(130, 130); p.g.rotate(i * 0.9); p.stroke(Array.from({ length: 13 }, (_, k): P2 => [(94 - 4 * i) * Math.cos(k * 0.52), 0.62 * (94 + 3 * i) * Math.sin(k * 0.52)]), 11, i % 2 ? "#a4532c" : INKC); p.g.restore(); } }, O3(x, y + 0.3 + 0.18 * fl(5), z), 0.62, { rot: -x * 3 });
  const tooth = (at: V3, w: number, rot = 0) => fx2("tth", 120, 140, (p) => { toothD(p, 60, 66, 1.75, 0, 11); p.stroke([[38, 40], [44, 62]], 7, "#e6dcf0"); }, at, w, { rot });
  /** a tooth on its way: out of the mouth at t0, over a high arc */
  const toothFly = (A: V3, t0: number, vx: number, vy: number, w = 0.22, vz = 0) => { const u = t - t0; if (u > 0 && u < 1.6) tooth([A[0] + vx * u, A[1] + vy * u - 3.6 * u * u, A[2] + vz * u], w, 9 * u); };
  // the dentist's chair with somebody in it
  const chairD = (roll: number) => (p: Pen) => { const R = "#d9352c", D = "#a8242c"; for (const x of [240, 460]) p.stroke([[350, 900], [x, 950]], 44, INKC); p.poly([[312, 780], [388, 780], [388, 920], [312, 920]], STEEL, 14); p.poly([[180, 910], [520, 910], [560, 956], [140, 956]], "#7a7098", 14); for (const x of [180, 520]) { p.ell(x, 970, 25, 25, "#372c52", 10); p.stroke([[x, 970], [x + 20 * Math.cos(roll), 970 + 20 * Math.sin(roll)]], 7, "#ffc81a"); }
    p.poly([[236, 26], [464, 26], [476, 134], [224, 134]], R, 16); p.stroke([[350, 130], [350, 170]], 34, INKC); p.poly([[170, 176], ...bow2([170, 176], [350, 136], [530, 176]), [552, 740], [148, 740]], R, 17); for (const x of [270, 430]) p.stroke([[x, 196], [x, 720]], 9, D); for (const y of [320, 470, 620]) for (const x of [210, 350, 490]) p.ell(x, y, 11, 11, "#ffc81a", 6);
    for (const s of [-1, 1]) { p.poly([[350 + s * 214, 590], [350 + s * 262, 590], [350 + s * 262, 770], [350 + s * 214, 770]], "#6e3426", 12); p.poly([[350 + s * 186, 540], [350 + s * 300, 540], [350 + s * 300, 604], [350 + s * 186, 604]], "#a4532c", 13); } p.poly([[104, 716], [596, 716], [610, 796], [90, 796]], D, 16); };
  const chair = (x: number, y: number, z: number, roll = 0) => { fx2("chr" + q(roll % 6.283, 4), 700, 1000, chairD(roll), O3(x, y + 0.78, z), 1.09); blob(out, ...O3(x, y, z), 1.3); };
  /** m = who, pants = the colour of the knees; kick = how hard the feet kick */
  const sit = (m: Man, pants: string, x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: G & { kick?: number; noChair?: boolean } = {}) => { if (!g.noChair) chair(x, y, z - 0.3); const J = m(x, y - 0.17, z, e, L, R, { ...g, cut: g.cut ?? 690, blob: false }), k = g.kick ?? 0, a = q(k * w14, 6); fx2(`lap${pants}${a}`, 560, 660, (p) => { for (const s of [-1, 1]) { const kx = 280 + s * 92, up = -s * a * 60, fx = 280 + s * (110 + 30 * Math.abs(a)); p.stroke([[kx, 130], [fx, 500 + up]], 128, INKC); p.stroke([[kx, 130], [fx, 500 + up]], 98, pants); p.ell(kx, 118, 90, 80, pants, 14); p.poly([[fx - 50, 520 + up], [fx + 50, 520 + up], [fx + s * 74 + 20, 610 + up], [fx + s * 74 - 90, 610 + up]], INKC, 12); } }, O3(x, y + 0.32, z + 0.13), 0.68); return J; };
  /** the pliers from a fist at A to the tooth at B */
  const pliers = (A: V3, B0: V3, open = 0) => { const k = Math.min(1, 0.5 / Math.hypot(B0[0] - A[0], B0[1] - A[1], B0[2] - A[2])), B: V3 = [lerp(A[0], B0[0], k), lerp(A[1], B0[1], k), lerp(A[2], B0[2], k)]; span("pli" + q(open, 5), 300, 130, (p) => { p.g.translate(90, 65); p.g.rotate(Math.PI / 2); pliersD(p, q(open, 5)); }, A, B, 90, 246, 0.04); };
  // the brass band. lv = how loud it plays, 0 to 1
  const nodeP = (p: Pen, c: string) => { p.stroke([[78, 150], [78, 30], [150, 14], [150, 126]], 13); p.stroke([[78, 40], [150, 24]], 20); p.ell(56, 154, 30, 23, c, 11); p.ell(128, 130, 30, 23, c, 11); };
  const notes = (n: number, x: number, y: number, z: number, w: number, h = 1.6) => { for (let k = 0; k < n; k++) { const u = (((t * (0.7 + 0.3 * hh(k, 3)) + k / n) % 1) + 1) % 1, c = k % 3, sz = 0.34 * Math.min(1, u * 6) * (1 - 0.7 * u * u); if (sz > 0.03) fx2("nte" + c, 200, 200, (p) => nodeP(p, ["#ffc81a", "#fff3de", "#d9352c"][c]), O3(x + (hh(k, 1) - 0.5) * w * (0.5 + u) + 0.14 * Math.sin(t * 6 + k), y + h * u, z + 0.05 * k), sz, { rot: 0.3 * Math.sin(t * 5 + k) }); } };
  const tubaD = (p: Pen) => { const Y = "#ffc81a", D = "#e09a1c", T: P2[] = [[470, 280], [470, 640], [400, 740], [270, 760], [150, 700], [120, 560], [190, 450], [310, 440], [340, 540], [280, 620]]; p.stroke(T, 108, INKC); p.stroke(T, 78, Y); p.stroke([[450, 300], [450, 620]], 14, "#fff3de"); p.stroke([[150, 480], [110, 330], [180, 290]], 44, INKC); p.stroke([[150, 480], [110, 330], [180, 290]], 21, Y); for (const x of [250, 300, 350]) { p.poly([[x - 17, 470], [x + 17, 470], [x + 17, 600], [x - 17, 600]], "#fff3de", 10); p.ell(x, 462, 19, 11, D, 8); } p.poly([[330, 120], [610, 120], [520, 330], [420, 330]], Y, 16); p.ell(470, 116, 172, 76, Y, 16); p.ell(470, 112, 132, 52, "#6e3426", 10); };
  const tuba = (x: number, y: number, z: number, lv: number, g: G = {}) => { const b = lv * fl(10), J = guy(60, BND(0), "bn0", x, y + 0.04 * b, z, lv > 0.05 ? "whistle" : "neutral", [-0.13, 1.02], [0.14, 0.9 + 0.05 * w14 * lv], { fix: true, roll: 0.06 * w9 * lv, blob: false, ...g }); fx2("tba", 660, 860, tubaD, J(0.14, 1.27, 0.1), 0.86 * (1 + 0.05 * b), { rot: 0.05 * w9 * lv }); grab(J(-0.13, 1.02, 0.13), -1, 0.02); grab(J(0.12, 0.92, 0.13), 1, 0.02); return J; };
  const hornS = (key: string, d: (p: Pen) => void, w: number, h: number, A: V3, B: V3, a: number, b: number) => span(key, w, h, d, A, B, a, b, 0.03);
  const trum = (x: number, y: number, z: number, lv: number, sd = -1, g: G = {}) => { const up = lv > 0.05 ? 0.44 + 0.1 * Math.sin(t * 7) : -0.42, J = guy(61, BND(1), "bn1", x, y + 0.05 * lv * fl(10, 1), z, lv > 0.05 ? "whistle" : "neutral", [sd < 0 ? -0.36 : 0.12, 1.3 + up * (sd < 0 ? 0.5 : 0.15)], [sd < 0 ? -0.12 : 0.36, 1.3 + up * (sd < 0 ? 0.15 : 0.5)], { facing: sd as -1 | 1, look: sd * 0.6, fix: true, roll: 0.05 * w9 * lv, blob: false, ...g }); const A = J(sd * 0.05, 1.32, 0.13), B = J(sd * 0.66, 1.32 + up, 0.13); hornS("trp", (p) => { p.stroke([[20, 130], [470, 130]], 40, INKC); p.stroke([[20, 130], [470, 130]], 18, "#ffc81a"); p.stroke([[170, 130], [150, 190], [330, 190], [330, 130]], 34, INKC); p.stroke([[170, 130], [150, 190], [330, 190], [330, 130]], 14, "#ffc81a"); for (const u of [210, 250, 290]) p.poly([[u - 12, 90], [u + 12, 90], [u + 12, 180], [u - 12, 180]], "#fff3de", 8); p.poly([[430, 112], [560, 40], [560, 220], [430, 148]], "#ffc81a", 13); p.ell(564, 130, 26, 92, "#6e3426", 11); }, 620, 260, A, B, 20, 580); return J; };
  const drum = (x: number, y: number, z: number, lv: number, g: G = {}) => { const h1 = Math.sin(t * 15), hL = 1.02 + 0.3 * lv * Math.max(0, h1) + (lv > 0.05 ? 0 : 0.1), hR = 1.02 + 0.3 * lv * Math.max(0, -h1) + (lv > 0.05 ? 0 : 0.1), J = guy(62, BND(2), "bn2", x, y + 0.05 * lv * fl(8, 2), z, lv > 0.5 ? "laugh" : lv > 0.05 ? "grin" : "smile", [-0.5, hL, "fist"], [0.5, hR, "fist"], { fix: true, blob: false, ...g }), LL = HL, RR = HR; fx2("drm" + (Math.abs(h1) < 0.3 && lv > 0.05), 520, 520, (p) => { p.ell(260, 260, 244, 244, "#d9352c", 17); p.ell(260, 260, 196, 196, "#fff3de", 13); for (let i = 0; i < 8; i++) p.ell(260 + 220 * Math.cos(i * 0.785 + 0.39), 260 + 220 * Math.sin(i * 0.785 + 0.39), 13, 13, "#ffc81a", 7); toothD(p, 260, 262, 3, 0, 14); }, J(0, 0.86, 0.16), 0.86); for (const [H, s] of [[LL, -1], [RR, 1]] as const) gripT("mal", 120, 320, (p) => { p.stroke([[60, 300], [60, 80]], 26, INKC); p.stroke([[60, 300], [60, 80]], 11, "#c98a5c"); p.ell(60, 56, 44, 40, "#fff3de", 12); }, [H[0], H[1], H[2] + 0.06], 0.17, 0.12, s * 0.5 + s * 0.4 * (s < 0 ? h1 : -h1) * lv), grab([H[0], H[1], H[2] + 0.04], s, 0.06); return J; };
  const trom = (x: number, y: number, z: number, lv: number, sd = 1, g: G = {}) => { const sl = lv > 0.05 ? 0.62 + 0.2 * Math.sin(t * 6) : 0.5, up = lv > 0.05 ? 0.4 + 0.08 * Math.sin(t * 5 + 1) : -0.35, J = guy(63, BND(3), "bn3", x, y + 0.05 * lv * fl(9, 3), z, lv > 0.05 ? "whistle" : "smile", sd > 0 ? [0.1, 1.3] : [-(sl - 0.18), 1.28 + 0.7 * up], sd > 0 ? [sl - 0.18, 1.28 + 0.7 * up] : [-0.1, 1.3], { facing: sd as -1 | 1, look: 0.5 * sd, fix: true, roll: 0.05 * w9 * lv, blob: false, ...g }); const A = J(sd * 0.05, 1.29, 0.13), B = J(sd * sl, 1.29 + up, 0.13), C = J(sd * 0.36, 1.29 + up * 0.62 + 0.09, 0.15); span("tb1", 620, 140, (p) => { p.stroke([[20, 40], [596, 40], [596, 104], [120, 104]], 34, INKC); p.stroke([[20, 40], [596, 40], [596, 104], [120, 104]], 14, "#ffc81a"); }, A, B, 20, 596, 0, 40); fx2("tb2" + sd, 300, 260, (p) => { if (sd < 0) { p.g.translate(300, 0); p.g.scale(-1, 1); } p.stroke([[-130, 130], [170, 130]], 34, INKC); p.stroke([[-130, 130], [170, 130]], 14, "#ffc81a"); p.poly([[130, 114], [250, 30], [250, 230], [130, 146]], "#ffc81a", 13); p.ell(256, 130, 26, 102, "#6e3426", 11); }, C, 0.42, { rot: up }); return J; };
  /** the whole band on its riser behind the show */
  const band = (lv: number, lk = 0) => { const y = RYY + (lv > 1.5 ? 0.12 * fl(10.5, 0) : 0), z = -1.95, g = { look: lk || undefined }; tuba(-1.3, y, z, lv, g); trom(-0.52, y, z - 0.25, lv, 1, g); drum(0.54, y, z, lv, g); trum(1.44, y, z - 0.1, lv, -1, g); };
  /** the backs of the people who watch, along the bottom of the picture */
  const backs = (L: [number, number, number][], cheer = false) => L.forEach(([x, z, k], n) => { const o = { ...(k % 3 === 0 ? DAME(k) : k % 3 === 1 ? GENT(k) : HAND(k)), back: true }, up = cheer || beat(70 + k).n % 3 === 0, w = 0.06 * Math.sin(t * 12 + k); guy(70 + k, o, "bk" + k, x, cheer ? 0.12 * fl(8, n) : 0, z, "smile", up && k % 2 ? [-0.4, 1.7 + w, "open"] : [-0.34, 0.5], up && !(k % 2) ? [0.4, 1.7 - w, cheer ? "fist" : "open"] : [0.34, 0.5], { blob: false, sc: 0.92 }); });
  const heap = (at: V3, n: number, w: number) => { for (let k = 0; k < n; k++) { const r = Math.floor(Math.sqrt(k / 2.2)); tooth([at[0] + (hh(k, 1) - 0.5) * w * (1 - k / (n + 14)), at[1] + 0.012 * k * (w / 0.7), at[2] + 0.004 * k], 0.15, hh(k, 2) * 6); void r; } };
  const bucket = (x: number, y: number, z: number) => fx2("bkt", 420, 400, (p) => { p.poly([[30, 40], [390, 40], [340, 380], [80, 380]], "#7a7098", 16); p.ell(210, 44, 178, 34, "#372c52", 14); p.stroke([[50, 130], [370, 130]], 12, "#a89fc0"); p.stroke([[66, 270], [354, 270]], 12, "#a89fc0"); }, O3(x, y + 0.27, z), 0.6);
  const smallSign = (at: V3, w: number, rot: number) => fx2("ssg", 900, 330, (p) => { p.poly([[14, 14], [886, 14], [886, 316], [14, 316]], "#d9352c", 18); p.poly([[54, 54], [846, 54], [846, 276], [54, 276]], "#fff3de", 10); word1(p, "PAINLESS", 450, 170, 170, "#d9352c", "sans-serif", 730); }, at, w, { rot });
  const pB = (at: V3, w: number) => fx2("mbg", 360, 400, (p) => { p.poly([[130, 90], [80, 30], [180, 50], [280, 30], [230, 90]], "#c98a5c", 14); p.poly([[130, 90], [230, 90], [320, 220], [330, 340], [270, 388], [90, 388], [30, 340], [40, 220]], "#c98a5c", 16); p.stroke([[122, 96], [238, 96]], 22, "#d9352c"); p.ell(180, 250, 62, 62, "#ffc81a", 13); p.stroke([[180, 214], [180, 286]], 13, "#e09a1c"); }, at, w, { rot: 0.06 * w9 });
  const bow2 = (a: P2, c: P2, b: P2): P2[] => Array.from({ length: 9 }, (_, i) => { const u = i / 8, v = 1 - u; return [v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]] as P2; });
  const SYY = SY, RYY = RY, LAP = { farm: "#a4532c", shil: "#6e3426", judg: "#372c52" };
  const HIP = (s: number): H2 => [s * 0.3, 0.84, "fist", 1.57], ARMR = (s: number, w = 0): H2 => [s * 0.42, 0.86 + w, "fist", 1.57];
  /** Parker (left) pulls at the patient's mouth (right): tug 0..1 leans him back; o = his other MaxO */
  const pull = (x: number, z: number, M: V3, tug: number, o: Partial<MaxO> = {}) => { const J = mx(x, SYY, z, 1, { L: [440 - 40 * tug, 420 + 10 * tug], R: [505 - 50 * tug, 392 + 14 * tug], lean: -26 * tug + 4 * w9, k: id, ...o }), A = J(505 - 50 * tug, 392 + 14 * tug, 0.13); pliers(A, M, 0.1); grab(A, 1, 0.05); return J; };
  const goneHat = (at: V3) => fx2("hho", 240, 160, hat1D("#372c52"), at, 0.4, { rot: 3 * t });
  const cup = (at: V3) => fx2("cup", 160, 200, (p) => { p.poly([[20, 16], [140, 16], [112, 150], [48, 150]], "#a9d0fa", 11); p.poly([[34, 70], [126, 70], [112, 150], [48, 150]], "#d9352c", 0); p.poly([[20, 16], [140, 16], [112, 150], [48, 150]], null, 11); }, at, 0.15);
  const sweatAt = (J: (a: number, b: number, c?: number) => V3) => { const [x, y, z] = J(0, 0, 0.1); sweat([x, y, z]); };
  switch (id) {
    case 1: { // he hires a brass band to help him
      const tg = 0.5 + 0.5 * w9, J = sit(farm, LAP.farm, 0.42, SYY, 0, "cry", ARMR(-1, 0.02 * w14), ARMR(1, 0.02 * w14), { fix: true, facing: -1, kick: 1, roll: -0.05 * tg + 0.05 * w14, fo: { say: [1.0 + 0.25 * q(fl(14), 4), 0.8, false] } }); pull(-0.52, 0.1, J(-0.06, 1.36, 0.16), tg); band(1); notes(7, 0, 2.9, -1.4, 3.4, 1.5); sweatAt(J); break; }
    case 2: { // pull out a tooth
      const out1 = f >= 84, tg = out1 ? 0 : clamp01((f - 58) / 22) * (0.7 + 0.3 * w14), u = back1((f - 84) / 8), J = sit(farm, LAP.farm, 0.42, SYY, 0, out1 ? (f > 92 ? "dazed" : "shock") : "cry", ARMR(-1), ARMR(1), { fix: true, facing: -1, kick: out1 ? 0 : 1, roll: out1 ? 0.05 * w9 : -0.12 * tg, fo: out1 ? {} : { say: [1.3 + 0.2 * q(fl(16), 4), 0.9, false] } }), M = J(-0.06, 1.36, 0.16);
      if (!out1) pull(-0.52, 0.1, M, tg); else { const P = mx(-0.52 - 0.22 * u, SYY, 0.1, 1, { L: [150, 420], lp: "open", R: [470, 330 - 10 * w9], lean: -24 * (1 - u), hop: 24 * bump(S(84), 0.3), k: 2 }), A = P(470, 330 - 10 * w9, 0.13); pliers(A, P(560, 230, 0.13), 0.1); grab(A, 1, 0.05); tooth(P(572, 212, 0.16), 0.26, 0.1 * w14); smk("pp", M, S(84), 0.6); stars(J(0, 1.86, 0.1)); } trom(0.98, RYY, -2.0, 1, -1); tuba(-1.0, RYY, -1.95, 1); drum(0.12, RYY, -2.1, 1); break; }
    case 3: { // his sign: the cloth comes down
      const pu = f >= 134, dr = pu ? glide01((f - 134) / 9) : 0; mx(-0.62, SYY, 0.1, 1, { L: [150, f > 122 ? 330 - 10 * w9 : 520], lp: f > 122 ? "point" : "fist", ld: -1.4, R: f > 122 ? [470, 420] : [450, 500], rp: "open", hop: 22 * bump(S(139), 0.35), k: 3 }); const J = sit(dameA(1), "#ffc81a", 0.42, SYY, -0.1, pu ? "shock" : "nervous", pu ? go2(S(139), [-0.3, 1.3, "open", -1.4], [-0.4, 1.5, "open"]) : [-0.27, 1.36, "open", -1.3], pu ? ARMR(1) : [0.3, 1.2 + 0.03 * w14, "open", -1.9], { look: 0.4, fix: true, kick: 0.4 }); void J;
      band(pu ? 1 : 0.2); if (dr < 1) fx2("clo" + q(dr, 8), 1600, 520, (p) => { const s = 40 * w9; p.poly([[20, 20], [400, 50 + s * 0.3], [800, 24], [1200, 52 - s * 0.3], [1580, 20], [1570, 440 + s], [1200, 500], [800, 450 - s], [400, 500], [30, 440 + s]], "#a89fc0", 17); for (const x of [260, 620, 980, 1340]) p.stroke([[x, 60], [x + 20, 440]], 10, "#7a7098"); }, O3(0.4 * dr, 4.85 - 4.4 * dr * dr, -2.2 + 0.4 * dr), 4.3, { rot: 0.5 * dr }); if (!pu) for (const s of [-1, 1]) rope("cl", O3(s * 1.85, 4.5, -2.1), O3(s * 1.5, 2.9, -1.8), 9); if (f > 139) notes(6, 0, 2.9, -1.4, 3.6, 1.2); pigeons(3, 0.2, -2.6, 99); break; }
    case 4: { // the 1890s
      horseAt(lerp(-3.4, 1.4, clamp01((f - 164) / 54)), 0, -1.6, 0.82, 1, 1.5); people(140, -3.0, 0, 5, 1.2, 12); const J = kid(1)(-0.62, 0.14 * fl(8), 0.6, "laugh", seq([0, [-0.42, 1.3, "fist"]], [192, [-0.4, 1.54, "open"]]), seq([0, [0.42, 1.5, "fist"]], [192, [0.42, 1.36, "fist"]]), { look: 0.6, blob: false }); void J; fx2("npp", 300, 360, (p) => { p.poly([[14, 14], [286, 14], [286, 346], [14, 346]], "#fff3de", 14); word1(p, "NEWS", 150, 70, 80, INKC, "serif", 240); p.poly([[40, 120], [150, 120], [150, 230], [40, 230]], "#a9d0fa", 8); for (let i = 0; i < 5; i++) p.stroke([[i < 3 ? 172 : 40, 134 + i * 42], [260, 134 + i * 42]], 9, "#a89fc0"); }, [HR[0], HR[1] + 0.14, HR[2]], 0.38, { rot: 0.15 * w9 });
      dame(2)(0.2, 0, 0.1, f > 196 ? "shock" : "smile", seq([0, [-0.3, 1.0]], [196, [-0.42, 1.36, "open", -1.2]]), seq([0, [0.42, 1.2 + 0.04 * w9, "fist"]], [196, [0.4, 1.4, "open", -1.9]]), { look: -0.8, facing: -1 }); pigeons(4, 0.1, 1.5, S(188)); clouds(5, 12, 0.012, 9, 0, -34); break; }
    case 5: { // people feared the dentist
      const op = f >= 240, u = (f - 240) / 30, k = f > 243; farmA(-0.62 - 0.22 * back1((f - 243) / 8), 0.18 * bump(S(243), 0.3), -0.9, k ? "shock" : "nervous", seq([0, [-0.36, 1.3, "open", -1.3]], [243, [-0.42, 1.54, "open"]]), k ? go2(S(243), [0.42, 1.3, "fist"], [0.42, 1.5, "open"]) : [0.36 + 0.06 * Math.max(0, w14), 1.26, "fist", -0.2], { look: 0.8, facing: 1, fix: true, roll: 0.02 * w14 });
      if (op) { const x = 0.15 + 1.4 * u, z = -2.4 + 3.6 * u; hand(1)(x, 0.12 + 0.5 * bump(S(240), 0.5) + 0.08 * fl(12), z, "shock", [-0.44, 1.5 + 0.06 * w14, "open"], [0.44, 1.5 - 0.06 * w14, "open"], { roll: 0.12 * w9, fix: true, blob: false, fo: { say: [1.2, 0.8, false] } }); goneHat(O3(x - 0.3, 2.3 + 0.5 * u, z)); puff("dr", O3(0, 0.3, -2.2), S(240), 1.0); }
      dame(1)(1.02, 0.14 * bump(S(246), 0.3), -1.5, k ? "shock" : "nervous", seq([0, [-0.12, 1.02, "fist"]], [246, [-0.4, 1.4, "open", -1.2]]), seq([0, [0.12, 1.06, "fist"]], [246, [0.4, 1.4, "open", -1.9]]), { look: -0.7, facing: -1, blob: false }); kid(2)(-1.18, 0.12 * bump(S(248), 0.3), -1.6, k ? "shock" : "smile", seq([0, [-0.3, 0.9]], [248, [-0.4, 1.4, "open"]]), seq([0, [0.42, 1.2, "point", -0.4]], [248, [0.4, 1.4, "open"]]), { look: 0.7, blob: false }); cat(0.45, 0.3 * bump(S(242), 0.4), 0.1, 0.5); break; }
    case 6: { // more than the toothache: he loves his toothache
      const go = f >= 284, x = go ? 0.07 * (f - 284) : 0; farmA(x, go ? 0.08 * fl(14) : 0.03 * fl(6), 0, go ? "grin" : f > 268 ? "soft" : "shock", go ? [-0.42, 1.2 + 0.1 * w14, "fist"] : seq([0, [-0.4, 1.4, "open"]], [268, [-0.33 - 0.03 * w9, 1.34, "open", -1.3]]), go ? [0.42, 1.2 - 0.1 * w14, "fist"] : seq([0, [0.4, 1.4, "open"]], [268, [0.33 + 0.03 * w9, 1.34, "open", -1.8]]), { facing: 1, look: go ? 0.9 : 0.5, fix: true, tilt: go ? 0 : 12, roll: go ? 0.14 : 0.05 * w9, blob: !go }); if (!go && f > 268) for (let j = 0; j < 4; j++) { const v = ((t * 1.1 + j / 4) % 1); fx2("hrt", 200, 190, (p) => heartP(p, 100, 95, 82), O3(0.3 + 0.2 * Math.sin(j * 2.3 + t), 1.7 + 0.6 * v, 0.1), 0.2 * Math.min(1, 5 * v) * (1 - 0.7 * v * v)); } if (go) trail(4, O3(x - 0.3, 0, 0.1), -0.7, 0.4, "226,206,180");
      dame(1)(-0.85 + (f > 290 ? 0.06 * (f - 290) : 0), f > 290 ? 0.08 * fl(13) : 0, -1.2, f > 280 ? "shock" : "nervous", seq([0, [-0.12, 1.02, "fist"]], [280, [-0.4, 1.4, "open"]]), seq([0, [0.12, 1.06, "fist"]], [280, [0.4, 1.4, "open"]]), { look: 0.7, facing: 1 }); kid(2)(0.86 + (f > 288 ? 0.07 * (f - 288) : 0), f > 288 ? 0.09 * fl(14) : 0, -1.0, f > 280 ? "shock" : "neutral", seq([0, [-0.42, 1.2, "point", 2.8]], [280, [-0.4, 1.4, "open"]]), seq([0, [0.3, 0.9]], [280, [0.4, 1.4, "open"]]), { look: -0.7 }); break; }
    case 7: { // Parker opens his office
      const fl2 = f >= 346, th = glide01((f - 346) / 6); chair(0.62, 0, -0.9); mx(fl2 ? -0.35 : -0.05, 0, -0.35, 1, fl2 ? { white: true, hat: false, L: [118, 380 - 14 * w9], R: [482, 380 + 14 * w9], lp: "open", rp: "open", hop: 26 * bump(S(347), 0.35), k: 7 } : { white: true, hat: false, L: [170, 540], R: [476 + 20 * w14, 470 + 24 * w9], hr: "rag", lean: 6 * w9, k: 7 });
      fx2("opn" + (th > 0.5) + q(th, 8), 420, 300, (p) => { p.stroke([[120, 20], [210, 4], [300, 20]], 9); p.poly([[14, 24], [406, 24], [406, 286], [14, 286]], th > 0.5 ? "#3f8f6a" : "#d9352c", 15); p.poly([[40, 50], [380, 50], [380, 260], [40, 260]], "#fff3de", 8); word1(p, th > 0.5 ? "OPEN" : "CLOSED", 210, 158, 120, th > 0.5 ? "#3f8f6a" : "#d9352c", "sans-serif", 300); }, O3(-1.05, 2.05, -1.6), 0.9 * Math.max(0.12, Math.abs(Math.cos(Math.PI * th))), { rot: 0.06 * w9 }); rope("os", O3(-1.05, 5.2, -1.62), O3(-1.05, 2.36, -1.62), 8); if (fl2) stars(O3(0.62, 1.7, -0.7), 0.5); cat(0.62, 0.72 + 0.3 * bump(S(348), 0.35), -0.72, 0.55); mouse(lerp(-1.4, 0.9, clamp01((f - 304) / 75)), 0, 0.7, 1, 0.34); motes(8, 0, 1.9, 0, 3); break; }
    case 8: { // six weeks, one locked picture
      const w = clampI((f - 379) / 6.6, 5), wu = ((f - 379) % 6.6) / 6.6; chair(0.45, 0, -0.7); if (w < 2) mx(-0.5, 0, -0.1, 1, { white: true, hat: false, L: w ? [170, 560] : [130, 400], R: w ? [430, 560] : [470, 400], lp: "open", rp: "open", hop: 14 * bump(S(379 + 6.6 * w), 0.2), k: 8 }); else if (w < 4) mx(-0.5, 0, -0.1, 1, { white: true, hat: false, L: [262, 520], R: [w === 2 ? 440 : 392, w === 2 ? 540 : 356], rp: w === 2 ? "fist" : "open", lean: 14, k: 8 }); else mx(0.45, 0.46, -0.45, 1, { mode: "sit", white: true, hat: false, L: [200, 590], R: w === 5 ? [380, 360] : [400, 590], rp: w === 5 ? "open" : "fist", k: 8 });
      fx2("cal" + w, 520, 600, (p) => { p.poly([[14, 14], [506, 14], [506, 586], [14, 586]], "#fff3de", 16); p.poly([[14, 14], [506, 14], [506, 170], [14, 170]], "#d9352c", 13); word1(p, "WEEK", 260, 98, 130, "#fff3de", "sans-serif", 420); word1(p, String(w + 1), 260, 390, 360, INKC); }, O3(-0.85, 2.75, -1.6), 1.05); fx2("calf" + w, 520, 600, (p) => { p.poly([[14, 14], [506, 14], [506, 586], [14, 586]], "#e6dcf0", 16); word1(p, String(Math.max(1, w)), 260, 390, 360, "#a89fc0"); }, O3(-0.85 + 0.9 * wu, 2.75 - 2.4 * wu * wu, -1.4), 0.9, { rot: -2 * wu }); cat(0.74, 0, 0.4, 0.6, w > 1); if (w > 2) fx2("cbw", 420, 420, cobD, O3(0.0, 1.35, -0.6), 0.55); break; }
    case 9: { // nobody came
      chair(0, 0, -0.2); mx(0, 0.46, 0, 1, { mode: "sit", white: true, hat: false, L: [f > 446 ? 190 : 236, f > 446 ? 560 : 392], lp: f > 446 ? "fist" : "open", ld: -1.2, R: f > 446 ? [440, 330 - 8 * w9] : [410, 590], rp: f > 446 ? "point" : "fist", rd: -1.57, hop: 0, k: 9 }); fx2("cbw", 420, 420, cobD, O3(0.42, 1.25, -0.1), 0.62); fx2("cbl", 420, 420, (p) => { p.g.translate(420, 0); p.g.scale(-1, 1); cobD(p); }, O3(-0.46, 0.92, -0.1), 0.5);
      const sy = 1.75 + 0.16 * Math.sin(t * 2.6) - 0.3 * glide01((f - 419) / 16); fx2("thr", 20, 600, (p) => p.stroke([[10, 0], [10, 600]], 9, "#fff3de"), O3(0.54, sy + 1.05, 0.2), 0.06); fx2("spd" + (Math.floor(t * 8) % 2), 260, 220, (p) => { const k = Math.floor(t * 8) % 2 ? 10 : -6; for (const s of [-1, 1]) for (const a of [0, 1, 2]) p.stroke([[130, 110], [130 + s * 76, 66 + a * 34 + k], [130 + s * 108, 110 + a * 40 - k]], 10); p.ell(130, 116, 56, 52, "#4e4372", 12); for (const s of [-1, 1]) { p.ell(130 + s * 20, 108, 15, 17, "#ffffff", 6); p.dot(130 + s * 20 - 5, 112, 6); } }, O3(0.54, sy, 0.22), 0.36); tumble(lerp(-1.5, 1.5, clamp01((f - 419) / 40)), 0, -1.0); motes(8, 0, 1.6, 0.4, 2); break; }
    case 10: { // he takes his chair out to the street
      const x = TT.pushX(f), roll = x * 5, jg = 0.02 * w14; chair(x + 0.78, jg, 0, roll); cat(x + 0.8, 0.52 + jg, 0.2, 0.62, false, false, undefined); mx(x - 0.12, 0, 0.12, 1, { mode: "walk", white: true, hat: false, phase: PH(t, 1.9, 24), L: f > 486 && f < 504 ? [262 + 24 * w14, 250] : [456, 452 + 14 * fl(3)], lp: "fist", R: [476, 500 - 12 * fl(3)], hop: 14 * fl(3) * (f < 486 ? 1 : 0) + 22 * bump(S(505), 0.3), lean: f > 486 && f < 504 ? 4 : 22 + 12 * fl(3), k: 10 }); trail(3, O3(x + 0.5, 0, -0.25), -0.5, 0.3, "226,206,180");
      const jp = (i: number, X: number) => bump(S(459 + (X - 0.6 + 1.9) / 0.052), 0.45); gent(1)(-0.75, 0.2 * jp(0, -0.75), -1.3, jp(0, -0.75) > 0 ? "shock" : "whistle", seq([0, [-0.3, 1.0]], [462, [-0.42, 1.5, "open"]], [482, [-0.3, 0.84, "fist", 1.57]]), seq([0, [0.3, 1.0]], [462, [0.42, 1.5, "open"]], [484, [0.42, 1.4, "point", -0.4]]), { look: cl1(x + 0.8), blob: false }); dame(2)(0.45, 0.22 * jp(1, 0.45), -1.5, x > -0.7 ? "shock" : "smile", seq([0, [-0.12, 1.02, "fist"]], [482, [-0.42, 1.44, "open"]]), seq([0, [0.12, 1.04, "fist"]], [482, [0.42, 1.44, "open"]]), { look: cl1(x - 0.4), blob: false }); kid(1)(1.35, 0.14 * fl(8), -1.1, "laugh", seq([0, [-0.42, 1.2, "point", 2.8]], [496, [-0.4, 1.5, "fist"]]), seq([0, [0.3, 0.9]], [496, [0.4, 1.5, "fist"]]), { look: -0.7, blob: false }); pigeons(4, 0.6, 0.6, S(476)); break; }
    case 11: { // a top hat
      const u = glide01((f - 524) / 11), on = f >= 535; const J = mx(0, 0, 0, 1, { white: !on, hat: on, L: on ? [150, 470] : [150, 520], R: on ? (f < 548 ? [452, 236] : [470, 400]) : [lerp(480, 452, u), lerp(330, 236, u) - 60 * Math.sin(Math.PI * u)], rp: on && f > 546 ? "open" : "fist", hop: 14 * bump(S(535), 0.3), k: 11 }); if (!on) fx2("tph", 420, 330, (p) => { p.g.translate(-90, 6); hatD(p, 0); }, J(lerp(400, 300, u), lerp(230, 146, u) - 100 * Math.sin(Math.PI * u), 0.16), 0.9, { rot: 0.5 * (1 - u) }); else stars(J(300, 60, 0.2), 0.5);
      kid(3)(-0.72, 0.16 * fl(8), -0.9, on ? "laugh" : "neutral", seq([0, [-0.3, 0.9]], [537, [-0.12, 1.1, "open", 0]]), seq([0, [0.42, 1.2, "point", -0.6]], [537, [0.12 + 0.06 * w14, 1.1, "open", 3.1]]), { look: 0.7, blob: false }); gent(4)(0.78, 0.08 * bump(S(537), 0.3), -1.4, on ? "grin" : "neutral", seq([0, [-0.12, 1.02, "fist"]], [538, [-0.42, 1.4, "point", 2.8]]), seq([0, [0.3, 1.0]], [538, [0.38, 1.66, "fist", -2.2]]), { look: -0.7, blob: false }); break; }
    case 12: { // let everybody watch
      mx(-0.45, SYY, -0.1, 1, { L: [118, 360 - 14 * w9], R: [482, 360 + 14 * w9], lp: "open", rp: "open", hop: 18 * fl(4), lean: 8 * Math.sin(t * 3), k: 12 }); chair(0.55, SYY, -0.5); band(0.7); notes(5, 0, 2.9, -1.4, 3.4, 1.2); backs([[-1.0, 1.7, 1], [0.95, 1.8, 3], [-0.36, 2.2, 5], [0.42, 2.3, 7], [-1.5, 2.4, 9], [1.45, 2.5, 2]], f > 580); pigeons(3, 0.5, -2.6, S(560)); break; }
    case 13: { // the first man sits down
      const j = clamp01((f - 628) / 14), dn1 = f >= 642; mx(-0.62, SYY, 0, 1, { L: [150, 520], R: f < 628 ? [482, 470 + 12 * w9] : f < 642 ? [470, 430] : [430, 560], rp: "open", rd: 0.1, hop: 8 * bump(S(642), 0.25), k: 13 }); if (!dn1) { chair(0.42, SYY, -0.3); shil(lerp(1.05, 0.42, glide01((f - 610) / 20)), SYY + 0.5 * Math.sin(Math.PI * j) + 0.05 * fl(11) * (f < 628 ? 1 : 0), 0.1, "grin", seq([0, [-0.4, 1.1, "fist"]], [628, [-0.44, 1.4, "open"]]), seq([0, [0.38, 1.66, "fist", -2.2]], [628, [0.44, 1.4, "open"]]), { look: -0.7, facing: -1, fix: true, blob: false }); } else sit(shil, LAP.shil, 0.42, SYY, 0, f > 648 && f < 655 ? "pained" : "grin", ARMR(-1), seq([0, ARMR(1)], [648, [0.42, 1.3, "point", -1.6]]), { look: 0, fix: true, kick: 0.25, roll: 0.03 * w9 }); if (dn1) dust("st", O3(0.42, SYY, 0), S(642), 0.7);
      band(f < 642 ? 0.03 : 0.5, 0.4); break; }
    case 14: { // out came the tooth
      const o1 = f >= 680, tg = clamp01((f - 664) / 14) * (0.8 + 0.2 * w14), J = sit(shil, LAP.shil, 0.42, SYY, 0, o1 ? "grin" : "pained", o1 ? go2(S(682), ARMR(-1), [-0.44, 1.5, "open"]) : ARMR(-1), o1 ? go2(S(684), ARMR(1), [0.44, 1.5, "open"]) : ARMR(1), { facing: -1, fix: true, kick: o1 ? 0.3 : 0.8, fo: o1 ? {} : { say: [0.8, 0.9, false] } }), M = J(-0.06, 1.36, 0.16); if (!o1) pull(-0.52, 0.1, M, tg); else { const P = mx(-0.62, SYY, 0.1, 1, { L: [150, 420], lp: "open", R: [462, 300 - 12 * w9], hop: 30 * bump(S(681), 0.35), k: 14 }), A = P(462, 300 - 12 * w9, 0.13); pliers(A, P(530, 190, 0.13), 0.1); grab(A, 1, 0.05); tooth(P(540, 170, 0.16), 0.28, 0.12 * w14); rays(P(540, 170, 0.12), 0.42); smk("pq", M, S(680), 0.34); } band(o1 ? 1 : 0.1); if (o1) notes(5, 0, 2.9, -1.4, 3.2, 1.2); break; }
    case 15: { // he smiled
      const g = f > 700, y = SYY + (g ? 0.03 * fl(8) : 0), J = sit(shil, LAP.shil, 0, y, 0, g ? "laugh" : "nervous", seq([0, ARMR(-1)], [704, [-0.4, 1.32 + 0.03 * w14, "fist", -1.57]]), seq([0, [0.1, 1.24, "point", 2.8]], [704, [0.3, 1.24, "point", 2.8]], [722, [0.4, 1.32 - 0.03 * w14, "fist", -1.57]]), { fix: true, look: 0 }); mx(-0.82, SYY, -0.6, 1, { L: [150, 500], R: [470, 420], rp: "open", rd: 0, k: 15 });
      if (g) fx2("gap", 300, 170, (p) => { p.poly([[14, 26], ...bow2([90, 44], [210, 44], [286, 26]), ...bow2([270, 120], [210, 158], [150, 158]), ...bow2([90, 158], [30, 120], [14, 26])], "#fff3de", 13); p.poly([[132, 42], [172, 42], [170, 100], [134, 100]], INKC, 0); for (const x of [58, 96, 208, 246]) p.stroke([[x, 42], [x, 100]], 6, INKC); p.stroke([[34, 100], [266, 100]], 7, INKC); }, J(0, 1.365, 0.2), 0.27 * (0.7 + 0.3 * glide01((f - 700) / 4)));
      drum(0.72, RYY, -2.1, 0.9); tuba(-0.5, RYY, -2.0, 0.9); if (f < 728) { const u = (f - 702) / 26; stars(O3(0.24, SYY + 1.5, 0.3), 0.1 + 0.1 * u); } break; }
    case 16: { // he also worked for Parker
      const pay = f >= 758, tk = f >= 772; mx(-0.6, 0, 0, 1, { L: [160, 540 + 8 * w9], R: pay && !tk ? [490, 480] : [440, 420], rp: tk ? "open" : "fist", rd: -1.5, lean: 8, k: 16 }); const J = shil(0.6, 0.08 * bump(S(772), 0.3), 0, tk ? "laugh" : "smile", tk ? go2(S(772), [-0.42, 1.08, "open", 3.1], [-0.42, 1.2, "fist"]) : [-0.42, 1.08, "open", 3.1], seq([0, [0.3, 0.84, "fist", 1.57]], [746, [0.06, 1.3, "fist"]], [752, [0.42, 1.36, "fist"]]), { look: -0.7, facing: -1, fix: true }); void J; if (f >= 752) fx2("fmo", 260, 110, (p) => { p.poly([[130, 40], [60, 20], [14, 70], [70, 66], [130, 78], [190, 66], [246, 70], [200, 20]], "#a4532c", 12); }, [HR[0], HR[1] + 0.13, HR[2] + 0.03], 0.3, { rot: 0.2 * w14 });
      const B: V3 = tk ? [HL[0], HL[1] - 0.12, HL[2]] : pay ? O3(lerp(-0.16, 0.18, glide01((f - 758) / 10)), 0.86, 0.2) : O3(-0.3, 0.98, 0.2); pB(B, 0.36); if (pay) for (let k = 0; k < 4; k++) { const v = ((t * 1.3 + k / 4) % 1); fx2("con", 80, 80, coinD, [B[0] + 0.12 * Math.sin(k * 3), B[1] + 0.2 + 0.6 * v * (1 - v), B[2] + 0.02], 0.11, { rot: t * 6 }); }
      veh("crate", "FAKE TEETH", O3(0.05, 0, -0.75)); for (let k = 0; k < 9; k++) tooth(O3(-0.24 + 0.075 * k, 0.86 + 0.05 * (k % 3), -0.62), 0.17, hh(k, 2) * 5); for (const [k, x] of [-0.95, 1.3].entries()) { const J2 = (k ? dame(3) : kid(2))(x, 0.05 * fl(7, k), -1.2, f > 766 ? "shock" : "nervous", seq([0, [-0.3, 0.95]], [766 + 5 * k, [-0.4, 1.4, "open", -1.2]]), seq([0, [0.12, 1.3, "point", -1.5]], [766 + 5 * k, [0.4, 1.4, "open", -1.9]]), { look: k ? -0.8 : 0.8 }); void J2; } mouse(-0.1 + 0.3 * Math.sin(t * 2), 0, 0.3, 1, 0.34); break; }
    case 17: { // then came a real patient: the people make room
      const u = clamp01((f - 794) / 56), z = lerp(-2.7, 0.35, u); farmA(0.04 * w9, 0.03 * fl(9), z, f > 836 ? "shock" : "teary", [-0.33, 1.34 + 0.02 * w14, "open", -1.3], seq([0, [0.3, 0.95]], [836, [0.42, 1.4, "open"]]), { look: f > 836 ? 0 : 0.4 * w9, fix: true, roll: 0.05 * Math.sin(t * 9), sc: 1.05 }); if (z > -2) sweat(O3(0, 0, z)); fans([[-0.72 - 0.3 * u, -0.7, DAME(1), "d1"], [0.78 + 0.3 * u, -0.8, GENT(1), "g1"], [-1.15 - 0.2 * u, -1.6, GENT(4), "g4"], [1.2 + 0.2 * u, -1.7, DAME(2), "d2"], [-0.62 - 0.4 * u, -2.6, HAND(1), "h1"], [0.7 + 0.4 * u, -2.7, HAND(3), "h3"]], 0, (tt) => (tt > S(812) ? "gasp" : "watch"), { i0: 110 }); kid(1)(0.62, 0.1 * fl(8), 0.2, f > 822 ? "shock" : "grin", seq([0, [-0.5, 1.0, "point", 2.8]], [822, [-0.5, 1.16 + 0.05 * w14, "point", 2.8]]), seq([0, [0.3, 0.9]], [822, [0.12, 0.98, "fist"]]), { look: -0.7, blob: false, sc: 0.75 }); cat(-0.5, 0, 0.4, 0.5); break; }
    case 18: { // he taps his foot
      const near1 = TT.TAPS.filter((a) => f >= a - 7), last = near1[near1.length - 1] ?? 0, k = f - last, lift = f < 870 ? 0.3 + 0.1 * Math.sin(t * 5) : k < 0 ? Math.sin((Math.PI / 2) * ((k + 7) / 7)) : k < 2 ? 0 : TT.TAPS.includes(last) && last !== 895 ? glide01((k - 2) / 3) * 0.6 : 0.12 * fl(6); fx2("sho" + q(lift, 10), 1100, 2200, (p) => { p.g.translate(330, 2120); p.poly([[-190, -2140], [230, -2140], [150, -270], [-130, -270]], "#372c52", 18); p.stroke([[70, -2140], [40, -290]], 12, "#7a7098"); p.g.rotate(-0.42 * q(lift, 10)); p.poly([[-140, -300], [130, -300], [150, -190], ...bow2([200, -170], [560, -190], [600, -30]), [600, 10], [-150, 10], [-160, -120]], INKC, 18); p.poly([[-164, 4], [612, 4], [612, 50], [-164, 50]], "#fff3de", 14); p.stroke([[-90, -250], [-100, -90]], 16, "#5c5488"); for (const y of [-250, -200]) p.stroke([[20, y], [130, y + 18]], 14, "#fff3de"); p.ell(430, -70, 60, 20, "#5c5488", 0); }, O3(0.02, SYY + 1.145, 0.3), 1.2); for (const a of TT.TAPS) { dust("tp" + a, O3(0.52, SYY, 0.4), S(a), 0.5, 0.45); if (f >= a && f < a + 6) for (let j = 0; j < 3; j++) fx2("tpl", 200, 60, (p) => p.poly([[8, 30], [192, 8], [192, 52]], "#ffc81a", 9), O3(0.72 + 0.07 * j, SYY + 0.16 + 0.13 * j, 0.42), 0.2, { rot: 0.2 + 0.4 * j }); }
      const see = f >= 888; trum(0.56, SYY - 0.52 + (see ? 0.05 * bump(S(888), 0.3) : 0.02 * fl(4)), -0.75, see ? 0.06 : 0, -1, { look: -0.6, fix: true, fo: { headTilt: see ? 6 : -8 + 6 * w9 } }); mouse(0.72, SYY + (see ? 0.1 * fl(12) : 0), 0.5, -1, 0.3); break; }
    case 19: { // that was the signal
      const up = f >= 922, y = RYY, z = -1.95; const lv = 0.02; if (!up) { tuba(-0.86, y, z, 0, { look: -0.3, fo: { headTilt: 5 } }); drum(-0.03, y, z - 0.5, 0, { look: 0 }); trum(0.9, y, z, 0, -1); } else { tuba(-0.86, y + 0.1 * bump(S(922), 0.3) + 0.03 * fl(8), z, lv, { roll: 0.08 * w9, fo: { headTilt: -4 } }); drum(-0.03, y + 0.1 * bump(S(930), 0.3) + 0.03 * fl(9), z - 0.5, f > 930 ? 0.9 : 0.06, { fo: { headTilt: 6 * w9 } }); trum(0.9, y + 0.1 * bump(S(926), 0.3) + 0.03 * fl(8, 1), z, 0.06, -1, { roll: 0.08 * w14 }); } if (up) for (const x of [-0.86, 1.0]) stars(O3(x, y + 2.0, z + 0.3), 0.22); break; }
    case 20: { // the band plays louder
      band(1.7); notes(12, 0, 3.35, -1.2, 3.6, 2.0); mx(-0.5, SYY, 0.0, 1, { L: [120 + 40 * w14, 330 - 120 * w14], R: [480 + 40 * w14, 330 + 120 * w14], lp: "point", rp: "point", lean: 14 * w9, hop: 26 * fl(7), k: 20 }); sit(farmA, LAP.farm, 0.5, SYY, -0.1, f > 975 ? "shock" : "nervous", seq([0, ARMR(-1)], [962, [-0.42, 1.36 + 0.03 * w14, "open", -1.3]], [984, [-0.42, 1.6, "open"]]), seq([0, ARMR(1)], [966, [0.42, 1.36 - 0.03 * w14, "open", -1.9]], [986, [0.42, 1.6, "open"]]), { roll: 0.06 * w14,  fix: true, look: -0.8, kick: 0.6 }); break; }
    case 21: { // and nobody: everybody dances
      fans([[-1.2, 1.6, GENT(4), "g4"], [1.25, 1.5, DAME(2), "d2"], [-1.75, 1.2, HAND(3), "h3"], [1.8, 1.1, DAME(3), "d3"]], 0, () => "cheer", { i0: 120 }); const s = Math.sin(t * 7), sw = 0.16 * s; gent(1)(-0.42 + sw, 0.1 * fl(7), 2.5, "laugh", [-0.42, 1.3 + 0.1 * s, "fist"], [0.36, 1.3, "fist"], { look: 0.8, facing: 1, roll: 0.12 * s, blob: false }); dame(1)(0.42 + sw, 0.1 * fl(7, 1.5), 2.45, "laugh", [-0.36, 1.3, "fist"], [0.42, 1.3 - 0.1 * s, "open"], { look: -0.8, facing: -1, roll: 0.12 * s, blob: false }); const he = f >= 1024; kid(1)(-0.78, 0.2 * fl(8, 1), 3.2, "laugh", [-0.42, 1.4 + 0.1 * w14, "open"], [0.42, 1.4 - 0.1 * w14, "open"], { sc: 0.75, blob: false }); hand(1)(0.86, he ? 0 : 0.1 * fl(7, 2), 3.0, he ? "neutral" : "grin", he ? [-0.3, 0.84, "fist", 1.57] : [-0.1 - 0.08 * Math.abs(w14), 1.14, "open", 0], he ? [0.3, 1.5, "open", -1.9] : [0.1 + 0.08 * Math.abs(w14), 1.14, "open", 3.1], { look: he ? 0.9 : -0.6, tilt: he ? 14 : 0, sc: 0.95, blob: false }); notes(9, 0, 2.0, -0.8, 3.0, 1.4); confetti(10, 3.6, 1.2, 4, 2.6); band(1.2); { const J = sit(farmA, LAP.farm, 0.42, SYY, 0, "cry", [-0.42, 1.3 + 0.05 * w14, "open"], [0.42, 1.3 - 0.05 * w14, "open"], { fix: true, facing: -1, kick: 1, fo: { say: [1.4, 1, false] } }); pull(-0.52, 0.1, J(-0.06, 1.36, 0.16), 0.5 + 0.5 * w9); } break; }
    case 22: { // heard the scream
      const u = clamp01((f - 1042) / 14), v = 0.9 + 0.75 * u + 0.12 * q(fl(20), 4), J = sit(farmA, LAP.farm, 0.1, SYY, 0, "cry", [-0.42, 1.0 + 0.04 * w14, "open"], [0.42, 1.0 - 0.04 * w14, "open"], { fix: true, kick: 1, roll: 0.03 * w14, fo: { say: [v, 1, false] } }), M = J(0.02, 1.36, 0.16); if (f > 1050) for (const k of [0, 1, 2]) { const r = (((f - 1050) / 14 + k / 3) % 1); fx2("wvv", 700, 700, (p) => { p.g.lineWidth = 14; p.g.strokeStyle = "#ffffff"; p.g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * 6.2832, R = 320 + 16 * Math.sin(a * 12); p.g[i ? "lineTo" : "moveTo"](350 + R * Math.cos(a), 350 + R * Math.sin(a)); } p.g.stroke(); }, [M[0], M[1], M[2] - 0.35], 0.7 + 1.5 * r); } pull(-0.62, 0.14, J(-0.03, 1.29, 0.16), 0.5 + 0.5 * w9); trom(0.98, RYY, -1.95, 1.2, -1); drum(-0.1, RYY, -2.1, 1.2); notes(6, -0.5, 2.7, -1.0, 1.0, 1.0); break; }
    case 23: { // 357 teeth
      const J = mx(0, SYY, 0, 1, { neck: true, L: f > 1124 ? [120, 300 - 16 * w14] : f > 1112 ? [222, 560 + 8 * w9] : [150, 470], lp: f > 1112 && f <= 1124 ? "fist" : "open", R: f > 1098 ? [392, 560 - 12 * w9] : [450, 470], rp: f > 1098 ? "point" : "open", rd: 3.6, lean: 5 * w9, hop: 10 * bump(S(1099), 0.3) + 18 * bump(S(1124), 0.3) + 6 * fl(5), k: 23 }); for (let k = 0; k < 3; k++) { const v = (((t * 1.2 + k / 3) % 1) + 1) % 1; fx2("glt", 160, 160, starD, J(230 + 70 * k + 10 * Math.sin(k * 5), 530 + 36 * Math.sin(k * 2), 0.14), 0.16 * Math.sin(Math.PI * v), { rot: t * 2 }); } drum(0.75, RYY, -2.1, 0.6); tuba(-0.85, RYY, -2.0, 0.6); break; }
    case 24: { // around his neck
      const hv = f >= 1166; const J = mx(0, SYY, 0, 1, { neck: true, L: hv ? [150, 420] : [200, 560], lp: hv ? "open" : "fist", R: hv ? [450, 420] : [400, 560], rp: hv ? "open" : "fist", lean: hv ? 40 * Math.exp(-(f - 1166) / 8) * Math.cos((f - 1166) * 0.5) : 6 * w9, k: 24 }); void J; kid(2)(-0.76, SYY + 0.1 * bump(S(1150), 0.3), 0.2, f > 1150 ? "shock" : "grin", seq([0, [-0.3, 0.9]], [1150, [-0.42, 1.4, "open"]]), [0.42, 1.24 + 0.05 * Math.sin(t * 16), "point", -0.2], { look: 0.8, facing: 1, sc: 0.8 }); const fa = glide01((f - 1156) / 12); dame(1)(0.6 - 0.06 * fa, SYY, -0.1, f > 1156 ? "dazed" : f > 1146 ? "shock" : "smile", seq([0, [-0.42, 1.1, "point", 2.8]], [1146, [-0.4, 1.4, "open", -1.2]], [1156, [-0.12, 1.5, "open", -0.5]]), seq([0, [0.3, 0.9]], [1146, [0.4, 1.4, "open", -1.9]], [1156, [0.42, 1.3, "open"]]), { look: -0.7, facing: -1, fix: true, roll: -0.16 * fa }); hand(2)(1.28, SYY, -0.6, f > 1160 ? "shock" : "neutral", [-0.42, 1.2 - 0.1 * fa, "open", 2.9], [0.3, 0.95], { look: -0.7 }); band(0.6); break; }
    case 25: { // all in one day
      const P1 = [[farm, LAP.farm], [dame(2), "#3f8f6a"], [gent(1), "#4e4372"], [hand(3), "#6e3426"], [cop, "#2b3a78"], [gent(3), "#4e4372"], [shil, LAP.shil], [dame(1), "#ffc81a"]] as [Man, string][], n = Math.max(0, Math.floor((f - 1191) / 9)), k = (((f - 1191) % 9) + 9) % 9, [m, c] = P1[n % 8], inn = k < 3 ? 1 - k / 3 : 0; chair(0.52, SYY, -0.14); const J = sit(m, c, 0.52 + 0.4 * inn, SYY + 0.25 * inn, 0, k > 4 ? "shock" : "nervous", [-0.42, 0.9 + (k > 4 ? 0.5 : 0), "open"], [0.42, 0.9 + (k > 4 ? 0.5 : 0), "open"], { fix: true, noChair: true, facing: -1, kick: 0.6 }); const M = J(-0.06, 1.36, 0.16), y = k < 5 ? 0 : 1; mx(-0.42, SYY, 0.05, 1, { neck: true, L: f > 1232 ? [150, 350 - 10 * w9] : [150, 460 + 30 * w9], lp: f > 1232 ? "point" : "open", ld: -1.5, R: y ? [440, 400] : [492, 396], k: 25 }); const A = O3(-0.42 + ((y ? 440 : 492) - 300) * SU, SYY + (900 - (y ? 400 : 396)) * SU, 0.2); pliers(A, y ? [A[0] + 0.26, A[1] + 0.2, A[2]] : M, 0.1); grab(A, 1, 0.05); if (k >= 4) smk("d" + n, M, S(1191 + 9 * n + 4), 0.4);
      for (let j = Math.max(0, n - 3); j <= n; j++) toothFly(O3(0.4, SYY + 1.2, 0.3), S(1191 + 9 * j + 4), -0.6, 2.4, 0.2, 0.3); const nT = 6 + 3 * n; heap(O3(-0.14, SYY + 0.44, 0.62), Math.min(34, nT), 0.44); bucket(-0.14, SYY - 0.06, 0.66); band(0.8); break; }
    case 26: { // the other dentists
      table(O3(0, 0, 0.1), "2.5,0.8,0.86,#a4532c,#6e3426"); const bang = f >= 1284 ? Math.max(0, Math.sin((f - 1284) * 0.55)) : 0; den(0)(0, 0, -0.7, f > 1282 ? "angry" : "stern", seq([0, [-0.36, 1.1, "fist", 2.8]], [1282, [-0.42, 1.36, "fist"]]), f > 1282 ? [0.42, 1.36 - 0.3 * bang, "fist"] : [0.36, 1.1, "fist", 0.4], { look: 0, fix: true }); if (f < 1282) { fx2("pap", 760, 560, (p) => { p.poly([[14, 20], [746, 20], [746, 540], [14, 540]], "#fff3de", 17); p.stroke([[380, 24], [380, 536]], 7, "#c8b8a0"); word1(p, "PAINLESS?", 380, 90, 110, "#d9352c", "serif", 640); p.poly([[60, 170], [340, 170], [340, 500], [60, 500]], "#a9d0fa", 9); p.ell(200, 340, 62, 70, "#fff1dd", 10); p.poly([[140, 270], [144, 200], [256, 200], [260, 270]], INKC, 8); p.stroke([[110, 274], [290, 274]], 20); p.stroke([[170, 372], [230, 372]], 10); for (let i = 0; i < 6; i++) p.stroke([[420, 180 + i * 56], [700 - 60 * (i % 2), 180 + i * 56]], 12, "#a89fc0"); }, O3(0, 1.12 + 0.02 * w9, -0.45), 0.82); for (const s of [-1, 1]) grab(O3(s * 0.41, 1.12, -0.42), s, 0.05); }
      den(1)(-0.88, 0, -0.35, f > 1290 ? "shock" : "stern", seq([0, [-0.3, 0.84, "fist", 1.57]], [1276, [-0.42, 1.5, "point", -1.5]]), seq([0, [0.3, 1.18, "fist"]], [1276, [0.4, 1.0, "fist"]]), { look: 0.7, facing: 1, fix: true }); if (f < 1276) cup([HR[0], HR[1] + 0.06, HR[2] + 0.02]); den(2)(0.88, 0.05 * fl(8) * (f > 1290 ? 1 : 0), -0.35, f > 1270 ? "angry" : "tired", seq([0, [-0.12, 1.02, "fist"]], [1270, [-0.42, 1.3, "fist"]]), seq([0, [0.12, 1.0, "fist"]], [1270, [0.42, 1.44 + 0.06 * w14, "fist"]]), { look: -0.7, facing: -1, fix: true }); for (const x of [-0.5, 0.62]) cup(O3(x, 0.98 + 0.12 * bang, 0.2)); break; }
    case 27: { // the dignity of the profession
      const p1 = f >= 1348, u = t - S(1348); table(O3(0, 0, 0.35), "2.5,0.8,0.8,#a4532c,#6e3426"); den(0)(0, 0.03 * w9, -0.4, p1 ? "shock" : "angry", seq([0, [-0.42, 1.5, "point", -1.57]], [1350, [-0.12, 1.32, "open", -0.5]]), seq([0, [0.4, 1.2, "fist"]], [1350, [0.14, 1.34, "open", -2.6]], [1366, [0.36, 1.1, "point", 0.8]]), { look: p1 ? 0.3 : 0, fix: true, fo: { say: p1 ? null : [0.35 + 0.5 * q(fl(11), 4), 0.8, false] } }); if (p1) { const hop = Math.abs(Math.sin(u * 13)) * 0.14, x = Math.min(0.42, 0.7 * u), y = u < 0.3 ? 1.36 - 5.2 * u * u : 0.9 + hop; fx2("dnt" + (Math.floor(t * 14) % 2), 260, 220, (p) => { const o = Math.floor(t * 14) % 2 ? 26 : 4; for (const s of [-1, 1]) { const yy = 106 + s * (28 + o); p.poly([[24, yy + s * 30], [60, yy + s * 50], [200, yy + s * 50], [236, yy + s * 30], [232, yy - s * 6], [28, yy - s * 6]], "#e0607a", 12); for (let i = 0; i < 5; i++) p.poly([[42 + i * 36, yy], [74 + i * 36, yy], [72 + i * 36, yy - s * 26], [44 + i * 36, yy - s * 26]], "#ffffff", 7); } }, O3(x, y, 0.45), 0.34, { rot: 0.2 * w14 }); }
      den(1)(-0.7, 0.12 * bump(S(1354), 0.3), -0.7, p1 ? "laugh" : "stern", seq([0, [-0.3, 0.84, "fist", 1.57]], [1354, [-0.12, 1.3, "open", -0.6]]), seq([0, [0.42, 1.4, "fist"]], [1354, [0.42, 1.2, "point", 0.2]]), { look: 0.7, facing: 1, fix: true, blob: false }); den(2)(0.72, 0.14 * bump(S(1357), 0.3), -0.7, p1 ? "shock" : "angry", seq([0, [-0.42, 1.3 + 0.05 * w14, "fist"]], [1357, [-0.42, 1.44, "open"]]), seq([0, [0.3, 0.84, "fist", 1.57]], [1357, [0.42, 1.44, "open"]]), { look: -0.7, facing: -1, fix: true, blob: false }); cup(O3(-0.55, 0.92, 0.5)); break; }
    case 28: { // the law caught up with him
      const x = TT.runX(f), ct = f >= 1399, J = mx(x, ct ? 0 : 0.04 * fl(13), 0.1, 1, { mode: ct ? "stand" : "walk", phase: PH(t, 2.9, 24), stride: 40, neck: true, L: ct ? (f > 1418 ? [140, 350 + 16 * w14] : [150, 440]) : [150, 480 + 30 * w14], lp: ct ? "open" : "fist", R: [424, 636], lean: ct ? -10 : 30, hop: 20 * bump(S(1399), 0.3) + 12 * bump(S(1420), 0.3), k: 28 }); smallSign(J(ct ? 420 : 430, 700, 0.12), 0.95, 0.1 + 0.08 * w14); grab(J(424, 640, 0.12), 1, 0.06); const cx = lerp(x - 1.6, x - 0.92, glide01((f - 1381) / 18)); cop(cx, ct ? 0 : 0.07 * fl(13, 1), -0.15, ct ? "grin" : "angry", [-0.42, ct ? 0.9 : 1.2 + 0.1 * w14, "fist"], ct ? [0.12, 1.0, "fist"] : [0.46, 1.3, "open", -0.2], { look: 0.8, facing: 1, fix: true, roll: ct ? 0 : -0.12, blob: ct }); if (ct) { const H = J(228, 446, 0.2); limb(O3(cx + 0.2, 1.12, 0.14), H, "#4f62a8", 1, 0.02, { t: -1 }); grab(H, 1, 0.06); } if (ct && f < 1406) smk("ct", J(250, 440, 0.2), S(1399), 0.5);
      if (!ct) trail(4, O3(x - 0.3, 0, 0.1), -0.6, 0.35, "226,206,180"); else if (f > 1410) sweat(O3(x, 0, 0.1)); dame(2)(-1.75, 0.14 * bump(S(1386), 0.3), -1.5, f > 1386 ? "shock" : "smile", seq([0, [-0.3, 1.0]], [1386, [-0.42, 1.4, "open"]]), seq([0, [0.3, 1.0]], [1386, [0.42, 1.36, "point", -0.4]]), { look: 0.7, blob: false }); gent(3)(-0.12, 0.05 * fl(7), -1.4, ct ? "laugh" : "shock", seq([0, [-0.4, 1.4, "open"]], [1404, [-0.42, 1.2 + 0.05 * w9, "point", 2.8]], [1424, [-0.1, 0.96, "open", 0]]), seq([0, [0.4, 1.4, "open"]], [1404, [0.12, 1.0 + 0.05 * w14, "fist"]], [1420, [0.4, 1.56, "open"]]), { look: -0.8, blob: false }); break; }
    case 29: { // the judge: you cannot say painless if it hurts
      const J = judg(0, 0.86, -1.78, "stern", seq([0, [-0.42, 1.36, "point", 2.6]], [1478, [-0.42, 1.3, "open"]]), seq([0, [0.36, 1.3, "fist"]], [1488, [0.42, 1.44, "point", -0.6]]), { fix: true, look: f > 1488 ? 0.6 : -0.6, blob: false, sc: 1.1, fo: { say: sayAt(f, 1436, 1577) } }); void J; const P = mx(-0.5, 0, 0.2, 1, { neck: true, L: f > 1470 ? [150, 440] : [190, 560], lp: f > 1470 ? "open" : "fist", R: [424, 636], lean: -6 + 3 * w9, k: 29 }); smallSign(P(410, 700, 0.12), 0.85, 0.1 + 0.06 * w9 + (f > 1470 ? 0.05 * w14 : 0)); grab(P(424, 640, 0.12), 1, 0.06); farmA(0.66, 0.05 * fl(9), 0.1, "cry", f > 1486 ? [-0.32, 1.36, "open", -1.3] : [-0.42, 1.3 + 0.04 * w14, "point", 2.9], f > 1486 ? [0.33, 1.34, "open", -1.9] : f > 1456 ? [0.42, 1.5 + 0.05 * w14, "fist"] : [0.33, 1.34, "open", -1.9], { look: -0.7, facing: -1, fix: true, blob: true }); cop(-1.12, 0, -0.8, "stern", HIP(-1), seq([0, [0.12, 1.0, "fist"]], [1486, [0.42, 1.3, "point", 0.2]]), { look: 0.6, facing: 1 }); clrk(1.15, 0, -0.9, f > 1486 ? "shock" : "neutral", [-0.1, 1.04, "fist"], [0.08 + 0.05 * w14, 1.08, "fist", 3.4], { look: -0.5 }); if (f > 1466) sweat(O3(-0.5, 0, 0.2)); break; }
    case 30: { // false advertising
      const HT = [1532, 1542, 1566], a = HT.filter((h) => f >= h).pop() ?? 1500, nx = HT.find((h) => f < h), k = f - a, sw = nx === undefined ? 0 : Math.min(clamp01((nx - f) / 3), a > 1500 ? clamp01((k - 3) / 4) : 1); judg(0, 0.86, -1.78, "angry", [-0.5, 1.46 + 0.05 * w9, "point", 2.6], [0.34, 1.24 + 0.34 * sw, "fist", -1.2], { fix: true, look: 0, blob: false, sc: 1.1, fo: { say: sayAt(f, 1436, 1577) } }); gripT("gav", 340, 420, (p) => { p.stroke([[170, 400], [170, 120]], 40, INKC); p.stroke([[170, 400], [170, 120]], 20, "#c98a5c"); p.poly([[40, 30], [300, 30], [300, 150], [40, 150]], "#6e3426", 16); p.stroke([[84, 34], [84, 146]], 10, "#ffc81a"); p.stroke([[256, 34], [256, 146]], 10, "#ffc81a"); }, [HR[0], HR[1], HR[2] + 0.04], 0.36, 0.16, lerp(-1.35, 0.1, sw)); grab([HR[0], HR[1], HR[2]], 1, 0.09); for (const b of [1532, 1542, 1566]) smk("gv" + b, O3(0.62, 2.14, -1.1), S(b), 0.44);
      fx2("mug", 200, 180, (p) => { p.poly([[30, 30], [140, 30], [130, 160], [40, 160]], "#4f62a8", 12); p.g.lineWidth = 12; p.g.strokeStyle = INKC; p.g.beginPath(); p.g.arc(134, 92, 32, -1.5, 1.5); p.g.stroke(); }, O3(-0.55, 2.12 + 0.1 * Math.max(0, Math.exp(-Math.max(0, k) / 4) * (k >= 0 ? 1 : 0)), -1.25), 0.24, { rot: k >= 0 && k < 8 ? 0.2 * Math.sin(k) : 0 }); break; }
    case 31: { // 1915: an idea in front of city hall
      const id2 = f >= 1604, x = lerp(-0.35, 0.05, clamp01((f - 1578) / 24)); mx(x, 0, 0.3, 1, { mode: f < 1602 ? "walk" : "stand", phase: PH(t, 1.4, 24), neck: true, L: [160, 540], R: id2 ? [440, 300 - 10 * w9] : [420, 560], rp: id2 ? "point" : "fist", rd: -1.57, hop: 24 * bump(S(1604), 0.35), k: 31 }); if (id2) { rays(O3(x + 0.62, 2.3, 0.2), 0.4); fx2("blb", 220, 300, (p) => { p.ell(110, 110, 92, 96, "#ffc81a", 14); p.stroke([[84, 150], [96, 100], [110, 130], [124, 100], [136, 150]], 9); p.poly([[74, 196], [146, 196], [140, 266], [80, 266]], "#7a7098", 12); }, O3(x + 0.62, 2.3, 0.25), 0.36 * pop(t, S(1604))); } cop(-1.0, 0, -0.7, id2 ? "nervous" : "stern", HIP(-1), seq([0, [0.42, 1.3, "point", 0]], [1610, [0.3, 1.6, "fist", -2.2]]), { look: 0.7, facing: 1 }); dame(1)(1.02, 0, -0.9, id2 ? "shock" : "smile", seq([0, [-0.3, 1.0]], [1608, [-0.42, 1.4, "open", -1.2]]), seq([0, [0.42, 1.2, "fist"]], [1608, [0.4, 1.4, "open", -1.9]]), { look: -0.7, facing: -1 }); people(160, -4.2, 0, 4, 1.0, 12); pigeons(5, 0.1, 1.4, S(1604)); clouds(5, 13, 0.012, 9, 0, -34); break; }
    case 32: { // at the registry
      const wr = f >= 1660; clrk(0.55, 0, -1.05, f > 1688 ? "shock" : wr ? "nervous" : "smile", seq([0, [-0.42, 1.24, "open", 2.6]], [1660, [-0.1, 1.28, "fist"]], [1688, [-0.42, 1.44, "open"]]), seq([0, [0.4, 1.16, "fist"]], [1660, [0.3, 1.5, "fist", -2]], [1688, [0.42, 1.44, "open"]]), { look: -0.7, facing: -1, fix: true, blob: false }); mx(-0.5, 0, 0.75, 1, { neck: true, L: wr ? [250, 540] : [150, 420 - 10 * w9], lp: wr ? "fist" : "open", R: wr ? [516 + 12 * w14, 420 + 6 * w9] : [440, 420], hr: wr ? "pen" : undefined, rp: "open", lean: wr ? 20 : 4 * w9, hop: 12 * bump(S(1642), 0.3), k: 32 }); fx2("bok", 700, 300, (p) => { p.poly([[14, 60], [350, 30], [686, 60], [686, 270], [350, 250], [14, 270]], "#6e3426", 15); p.poly([[40, 50], [350, 24], [350, 226], [40, 246]], "#fff3de", 10); p.poly([[350, 24], [660, 50], [660, 246], [350, 226]], "#fff3de", 10); for (let i = 0; i < 4; i++) for (const s of [0, 1]) p.stroke([[80 + s * 310, 90 + i * 36], [300 + s * 310, 84 + i * 36]], 8, "#a89fc0"); }, O3(0.42, 1.13, 0.2), 0.86);
      cop(1.12, 0, -1.05, f > 1688 ? "shock" : "nervous", [-0.42, 1.2 + 0.03 * w9, "point", 3.1], seq([0, HIP(1)], [1672, [0.36, 1.6, "fist", -2]]), { look: -0.8, facing: -1 }); break; }
    case 33: { // his first name: Edgar goes
      const st = clamp01((f - 1716) / 9), n = clampI((f - 1725) / 1.5, 8), W2 = "PAINLESS".slice(0, n); fx2("frm" + q(st, 12) + n, 1200, 900, (p) => { p.poly([[20, 20], [1180, 20], [1180, 880], [20, 880]], "#fff3de", 20); p.poly([[60, 60], [1140, 60], [1140, 190], [60, 190]], "#4f62a8", 12); word1(p, "CHANGE OF NAME", 600, 128, 96, "#fff3de", "sans-serif", 980); p.stroke([[90, 560], [1110, 560]], 9, "#a89fc0"); word1(p, "EDGAR PARKER", 600, 480, 130, INKC, "serif", 980); if (st > 0) { const X = 110 + 460 * st; p.stroke([[110, 492], [(110 + X) / 2, 470], [X, 488]], 30, "#d9352c"); } if (n) { p.g.fillStyle = "#d9352c"; p.g.textAlign = "left"; p.g.textBaseline = "middle"; p.g.font = "bold 150px sans-serif"; p.g.fillText(W2, 110, 320); } p.stroke([[90, 700], [800, 700]], 12, "#a89fc0"); p.stroke([[90, 780], [640, 780]], 12, "#a89fc0"); p.ell(980, 740, 84, 84, "#ffc81a", 13); p.ell(980, 740, 54, 54, "#e09a1c", 0); }, O3(0, 1.6, 0), 1.12);
      const X = f < 1716 ? 110 : f < 1725 ? 110 + 460 * st : 122 + 92 * n, Y = f < 1725 ? 488 : 320 + 20 * w14, T: V3 = [O3(0, 0, 0)[0] - 0.56 + (X / 1200) * 1.12, 1.6 + 0.42 - (Y / 900) * 0.84, 0.08]; const H: V3 = [T[0] + 0.12, T[1] - 0.14, 0.16]; limb([H[0] + 1.15, H[1] - 1.27, H[2] + 0.35], H, "#d9352c", 1, 0.02, { pose: "fist", dir: 2.5, bend: 0 }); span("pen", 300, 60, (p) => { p.poly([[14, 30], [60, 16], [286, 12], [286, 48], [60, 44]], "#fff3de", 11); p.poly([[8, 30], [60, 18], [60, 42]], INKC, 4); }, T, [T[0] + 0.21, T[1] - 0.245, 0.24], 8, 286); grab(H, 1, 0.08); break; }
    case 34: { // to Painless
      const J = mx(0, 0, 0.75, 1, { neck: true, L: [150, 500], R: [450, 500], noArms: true, hop: 26 * bump(S(1752), 0.35), k: 34 }); const at = J(300, 562 - 8 * w9, 0.16); limb(J(244, 462, 0.05), [at[0] - 0.5, at[1] - 0.02, at[2] + 0.02], "#a8242c", 1, 0.04, { t: -1 }); limb(J(356, 462, 0.05), [at[0] + 0.5, at[1] - 0.02, at[2] + 0.02], "#d9352c", 1, 0.04, { t: 1 }); fx2("crt" + (f >= 1752), 1100, 640, (p) => { p.poly([[16, 16], [1084, 16], [1084, 624], [16, 624]], "#ffc81a", 20); p.poly([[60, 60], [1040, 60], [1040, 580], [60, 580]], "#fff3de", 11); word1(p, "PAINLESS", 550, 220, 210, "#d9352c", "sans-serif", 900); word1(p, "PARKER", 550, 420, 180, "#2b3a78", "sans-serif", 820); }, [at[0], at[1], at[2] + 0.06], 1.06); for (const s of [-1, 1]) grab([at[0] + s * 0.53, at[1] - 0.02, at[2] + 0.06], s, 0.06); if (f >= 1752) rays([at[0], at[1], at[2] - 0.2], 0.9);
      clrk(0.78, 0.1 * bump(S(1754), 0.3), -1.05, f > 1754 ? "shock" : "nervous", seq([0, [-0.12, 1.1, "fist"]], [1754, [-0.42, 1.46, "open", -1.2]]), seq([0, [0.42, 1.3, "fist"]], [1754, [0.42, 1.46, "open", -1.9]]), { look: -0.6, fix: true, blob: false }); cop(-0.85, 0.16 * bump(S(1757), 0.3), -0.95, f > 1757 ? "shock" : "stern", seq([0, HIP(-1)], [1757, [-0.4, 1.6, "fist", -1.2]]), seq([0, [0.3, 1.0]], [1757, [0.4, 1.5, "open"]]), { look: 0.6, blob: false }); break; }
    case 35: { // now the sign is true
      const dp = clamp01((f - 1788) / 13), hit = f >= 1801; if (f >= 1788 && !hit) fx2("prk", 1600, 460, (p) => { p.poly([[14, 14], [1586, 14], [1586, 446], [14, 446]], "#d9352c", 20); p.poly([[56, 56], [1544, 56], [1544, 404], [56, 404]], "#fff3de", 10); word1(p, "PARKER", 800, 236, 290, "#2b3a78", "sans-serif", 1300); }, O3(0, lerp(8.4, 4.4, dp * dp), -2.3), 4.0, { rot: 0.1 * (1 - dp) }); if (hit) { for (const s of [-1, 1]) puff("sg" + s, O3(s * 2.0, 4.3, -2.2), S(1801), 0.8); if (f < 1812) for (const s of [-1, 1]) stars(O3(s * 1.7, 5.4, -2.2), 0.4); }
      mx(-0.55, SYY, 0, 1, { neck: true, L: [150, 520], R: [440, 290 - 10 * w9], rp: "point", rd: -1.57, hop: 26 * bump(S(1803), 0.35), k: 35 }); judg(0.5, SYY + 0.12 * bump(S(1803), 0.3), -0.2, hit ? "shock" : "stern", seq([0, HIP(-1)], [1803, [-0.4, 1.4, "open", -1.2]]), seq([0, [0.38, 1.4, "fist", -2]], [1803, [0.4, 1.4, "open", -1.9]]), { look: 0, fix: true }); cop(1.1, SYY + 0.2 * bump(S(1806), 0.3), 0.1, hit ? "angry" : "neutral", seq([0, [-0.12, 1.02, "fist"]], [1806, [-0.42, 1.5, "fist"]]), seq([0, [0.12, 1.06, "fist"]], [1806, [0.42, 1.5, "fist"]], [1818, [0.42, 0.9, "open"]]), { look: -0.4, fix: true }); band(hit ? 1 : 0.1); backs([[-0.95, 2.2, 1], [0.9, 2.4, 5]], hit); break; }
    case 36: { // he was Painless Parker
      mx(0, SYY, 0.1, 1.05, { neck: true, L: f > 1862 ? [150, 330 - 10 * w14] : [160, 540], R: f > 1880 ? [482, 320 + 14 * w14] : f > 1862 ? [452, 236] : [450, 330 + 12 * w14], rp: f > 1862 && f <= 1880 ? "fist" : "open", lp: f > 1862 ? "open" : "fist", hop: 14 * fl(5), k: 36 }); judg(0.82, SYY, -0.7, "nervous", seq([0, [-0.3, 1.0]], [1862, [-0.32, 1.34, "open", -1.3]]), seq([0, [0.4, 1.4, "open"]], [1862, [0.33, 1.34, "open", -1.9]]), { look: -0.6, fix: true }); kid(1)(-0.86, SYY + 0.16 * fl(8), -0.2, "laugh", f > 1870 ? [-0.1 - 0.08 * Math.abs(w14), 1.14, "open", 0] : [-0.4, 1.4 + 0.1 * w14, "open"], f > 1870 ? [0.1 + 0.08 * Math.abs(w14), 1.14, "open", 3.1] : [0.4, 1.4 - 0.1 * w14, "open"], { sc: 0.78, blob: false }); band(1.1); confetti(16, 1.2, 3.6, 5, 6.5); notes(6, 0, 3.0, -1.4, 3.4, 1.2); break; }
    default: { // it still hurt
      const pq = f >= 1910, out1 = f >= 1927, J = sit(judg, LAP.judg, 0.45, SYY, 0, pq ? "cry" : "nervous", pq ? go2(S(1910), ARMR(-1), [-0.44, 1.5 + 0.05 * w14, "open"]) : ARMR(-1, 0.03 * w14), pq ? go2(S(1911), ARMR(1), [0.44, 1.5 - 0.05 * w14, "open"]) : ARMR(1, 0.03 * w14), { fix: true, facing: -1, kick: 1, fo: { say: pq ? [1.6 + 0.2 * q(fl(18), 4), 1, false] : [0.9, 0.9, false] } }), M = J(-0.06, 1.3, 0.16);
      if (!out1) pull(-0.52, 0.1, M, 0.5 + 0.5 * w9, { neck: true }); else { const P = mx(-0.62, SYY, 0.1, 1, { neck: true, L: [130, 380 - 14 * w14], lp: "open", R: [462, 290 - 12 * w9], hop: 34 * bump(S(1928), 0.35), k: 37 }), A = P(462, 290 - 12 * w9, 0.13); pliers(A, P(530, 180, 0.13), 0.1); grab(A, 1, 0.05); tooth(P(540, 150, 0.16), 0.46, 0.12 * w14); rays(P(540, 160, 0.12), 0.46); smk("pz", M, S(1927), 0.4); }
      band(1.2); notes(8, 0, 2.5, -1.4, 3.6, 0.7); confetti(8, 0.8, 3, 5, 6); }
  }
  return out;
};
