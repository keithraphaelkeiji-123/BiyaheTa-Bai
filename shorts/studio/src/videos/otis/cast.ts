// The elevator: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { drawArm as armPen, elbow, Pose } from "./hands";
import { drawMax, hatD, hk, MaxO, SITY, SOLE } from "./otisman";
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
import { HOUSE, LIFT, springW } from "./world_sets";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number; sz?: number; lights?: boolean };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number; sy?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  if (!g.o || !g.o.jacket || !g.o.pants) throw new Error("bad outfit " + g.key + " " + JSON.stringify(g.o));
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll; if (g.sy !== undefined) pl.sy = g.sy;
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
const axeD = (p: Pen) => { p.stroke([[40, 160], [560, 160]], 40, INKC); p.stroke([[44, 160], [556, 160]], 20, "#a4532c"); p.poly([[500, 140], [580, 140], [620, 20], [450, 34], [478, 90]], STEEL, 15); p.poly([[452, 36], [620, 22], [614, 46], [458, 62]], "#ffffff", 0); p.poly([[496, 176], [586, 176], [586, 214], [496, 214]], STEEL, 13); };
const hammerD = (p: Pen) => { p.stroke([[40, 160], [560, 160]], 40, INKC); p.stroke([[44, 160], [556, 160]], 20, WOODC); p.poly([[500, 70], [600, 70], [600, 250], [500, 250]], STEEL, 16); };
/** a rope end: strands standing out, k = wiggle */
const frayD = (k: number) => (p: Pen) => { for (let i = 0; i < 7; i++) { const x = 60 + i * 30, w = 16 * Math.sin(k + i * 2.1); p.stroke([[150, 250], [120 + i * 10, 150], [x + w, 40 + 14 * (i % 3)]], 26, INKC); } for (let i = 0; i < 7; i++) { const x = 60 + i * 30, w = 16 * Math.sin(k + i * 2.1); p.stroke([[150, 250], [120 + i * 10, 150], [x + w, 40 + 14 * (i % 3)]], 12, i % 2 ? "#e0b070" : "#fff3de"); } p.stroke([[150, 220], [150, 390]], 62, INKC); p.stroke([[150, 226], [150, 400]], 40, "#e0b070"); p.stroke([[132, 290], [168, 262]], 7); p.stroke([[132, 340], [168, 312]], 7); };
/** a loose length of rope: k = shape */
const limpD = (k: number) => (p: Pen) => { const P: P2[] = []; for (let i = 0; i <= 26; i++) { const u = i / 26; P.push([300 + (150 * u + 30) * Math.sin(u * 7 + k), 40 + 700 * u]); } p.stroke(P, 50, INKC); p.stroke(P, 27, "#e0b070"); };
/** the rope seen very close, u = how far it is frayed */
const bigRopeD = (u: number, k: number) => (p: Pen) => { const n = 7, gone = Math.floor(u * n + 0.01); for (const pass of [0, 1]) for (let i = 0; i < n; i++) { const x = 300 + (i - 3) * 17 * (1 - 0.5 * u), out = (i % 2 ? 1 : -1) * (i < 3 ? 1.1 : 0.8), c = i % 2 ? "#e0b070" : "#fff3de", P: P2[][] = i < gone ? [-1, 1].map((s): P2[] => [[300 + (i - 3) * 16, 600 + s * 250], [300 + (i - 3) * 24 + out * 24, 600 + s * 160], [300 + (i - 3) * 34 + out * (70 + 14 * Math.sin(k * 1.3 + i)), 600 + s * (84 + 16 * (i % 3))]]) : [[[300 + (i - 3) * 16, 350], [x, 600], [300 + (i - 3) * 16, 850]]]; for (const q2 of P) p.stroke(q2, pass ? 12 : 27, pass ? c : INKC); }
  for (const s of [-1, 1]) { const y = (v: number) => 600 + s * v, B: P2[] = [[212, y(640)], [212, y(300)], [226, y(236)], [246, y(196)], [262, y(232)], [282, y(180)], [302, y(224)], [322, y(174)], [342, y(228)], [360, y(200)], [374, y(240)], [388, y(300)], [388, y(640)]]; p.poly(B, "#e0b070", 17); p.clip(B, () => { for (let v = 150; v < 700; v += 62) { p.poly([[205, y(v + 70)], [395, y(v)], [395, y(v + 26)], [205, y(v + 96)]], "#c98a5c", 0); p.stroke([[205, y(v + 70)], [300, y(v + 44)], [395, y(v)]], 9); } }); } };
const catD = (k: number, zz = false, shades = false, c = "#d9803c") => (p: Pen) => { const w = 26 * Math.sin((k / 8) * Math.PI * 2); if (zz) { p.ell(200, 270, 150, 74, c, 15); p.stroke([[330, 280], [360, 320], [230, 336 + w * 0.3]], 46, INKC); p.stroke([[330, 280], [360, 320], [230, 336 + w * 0.3]], 24, c); } else { p.stroke([[270, 330], [360, 320], [372 + w, 210]], 46, INKC); p.stroke([[270, 330], [360, 320], [372 + w, 210]], 24, c); p.poly([[120, 350], [128, 230], [160, 180], [240, 180], [280, 240], [290, 350]], c, 15); p.poly([[168, 350], [176, 250], [224, 250], [232, 350]], "#fff3de", 0); } const hx = zz ? 100 : 196, hy = zz ? 230 : 130; for (const s of [-1, 1]) p.poly([[hx + s * 20, hy - 44], [hx + s * 66, hy - 92], [hx + s * 72, hy - 16]], c, 13); p.ell(hx, hy, 78, 62, c, 15); if (shades) { for (const s of [-1, 1]) p.poly([[hx + s * 8, hy - 22], [hx + s * 58, hy - 22], [hx + s * 48, hy + 10], [hx + s * 14, hy + 10]], INKC, 5); p.stroke([[hx - 60, hy - 20], [hx + 60, hy - 20]], 9); } else for (const s of [-1, 1]) zz || k === 5 ? p.stroke([[hx + s * 40, hy - 4], [hx + s * 18, hy - 4]], 8) : p.ell(hx + s * 28, hy - 6, 10, 15, INKC, 0); p.poly([[hx - 9, hy + 14], [hx + 9, hy + 14], [hx, hy + 24]], "#d9352c", 0); p.stroke([[hx - 14, hy + 32], [hx, hy + 26], [hx + 14, hy + 32]], 6); };
const ladD = (p: Pen) => { for (let i = 0; i < 9; i++) { p.stroke([[80 + i * 105, 40], [80 + i * 105, 160]], 34, INKC); p.stroke([[80 + i * 105, 40], [80 + i * 105, 160]], 16, "#c98a5c"); } for (const y of [34, 166]) { p.stroke([[24, y], [976, y]], 44, INKC); p.stroke([[24, y], [976, y]], 24, "#c98a5c"); } };
const boardD = (k: number) => (p: Pen) => p.poly(k ? [[14, 60], [280, 14], [290, 60], [24, 110]] : [[14, 40], [180, 14], [300, 50], [286, 96], [20, 84]], k ? "#e0a878" : WOODC, 13);
const dropW = (p: Pen) => p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a9d0fa", 7);
const candleD = (k: number) => (p: Pen) => { p.poly([[60, 130], [100, 130], [100, 250], [60, 250]], "#fff3de", 11); p.ell(80, 252, 60, 16, STEEL, 10); p.poly([[80, 24 + 6 * k], [104, 92], [80, 122], [56, 92]], "#ffc81a", 10); p.ell(80, 98, 11, 18, "#fff3de", 0); };
const giftD = (c: string) => (p: Pen) => { p.poly([[14, 60], [226, 60], [226, 220], [14, 220]], c, 14); p.poly([[104, 60], [136, 60], [136, 220], [104, 220]], "#fff3de", 6); p.poly([[120, 58], [60, 14], [50, 52]], "#fff3de", 9); p.poly([[120, 58], [180, 14], [190, 52]], "#fff3de", 9); };
const cashD = (p: Pen) => { for (let i = 0; i < 3; i++) g3(p, () => { p.g.translate(110, 170); p.g.rotate(-0.4 + i * 0.36); p.poly([[-34, 20], [34, 20], [34, -120], [-34, -120]], "#5f9e52", 11); p.ell(0, -56, 16, 22, "#fff3de", 5); }); };
const trayD = (p: Pen) => { p.ell(200, 180, 180, 24, STEEL, 13); for (const x of [110, 200, 290]) { p.poly([[x - 26, 60], [x + 26, 60], [x + 8, 120], [x - 8, 120]], "#ffc81a", 9); p.stroke([[x, 120], [x, 168]], 9); } };
const ringD = (p: Pen) => { p.ell(200, 100, 180, 80, "#fff3de", 16); for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; p.poly([[200 + 176 * Math.cos(a), 100 + 76 * Math.sin(a)], [200 + 176 * Math.cos(a + 0.5), 100 + 76 * Math.sin(a + 0.5)], [200 + 90 * Math.cos(a + 0.5), 100 + 36 * Math.sin(a + 0.5)], [200 + 90 * Math.cos(a), 100 + 36 * Math.sin(a)]], "#d9352c", 0); } p.ell(200, 100, 88, 34, "#a9d0fa", 12); };
const pigD = (w: number) => (p: Pen) => { p.poly([[40, 120], [150, 96], [220, 120], [140, 168]], "#a89fc0", 12); const y = [-70, -10, 50][w]; p.poly([[104, 120], [150, 116 + y], [196, 110 + y * 1.1], [176, 138]], "#7a7098", 11); p.ell(224, 100, 28, 26, "#a89fc0", 11); p.poly([[248, 94], [276, 104], [248, 112]], "#ffc81a", 7); p.dot(230, 96, 5); };
const zzzD = (p: Pen) => { word1(p, "Z", 60, 130, 110, INKC, "sans-serif"); word1(p, "z", 140, 60, 80, INKC, "sans-serif"); };
const cobD = (p: Pen) => { for (let i = 0; i < 5; i++) { const a = (i / 4) * Math.PI * 0.5; p.stroke([[10, 10], [10 + 380 * Math.cos(a), 10 + 380 * Math.sin(a)]], 7, "#fff3de"); } for (const r of [120, 220, 320]) { const P: P2[] = []; for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI * 0.5; P.push([10 + r * Math.cos(a), 10 + r * Math.sin(a)]); if (i < 4) P.push([10 + r * 0.88 * Math.cos(a + 0.2), 10 + r * 0.88 * Math.sin(a + 0.2)]); } p.stroke(P, 6, "#fff3de"); } };
const crowdD = (k: number, s: number) => (p: Pen) => { const CO = ["#d9352c", "#2b3a78", "#ffc81a", "#a9d0fa", "#5f9e52", "#fff3de", "#a4532c"], HT = ["#6e3426", "#1e1226", "#a4532c", "#fff3de", "#4e4372"]; for (let i = 0; i < 9; i++) { const x = 90 + i * 128 + 16 * Math.sin(i * 7 + s * 3), y = 250 + 22 * Math.sin(i * 5.1 + s) - 26 * Math.abs(Math.sin((k / 8 + i * 0.37) * Math.PI)), c = CO[(i * 3 + s) % 7], up = (i + s) % 2 === 0, w = 26 * Math.sin((k / 8 + i * 0.31) * Math.PI * 2); if (up) { const h: P2 = [x + 62 + w, y - 130]; p.stroke([[x + 34, y + 96], [x + 66, y + 10], h], 46, INKC); p.stroke([[x + 34, y + 96], [x + 66, y + 10], h], 24, c); p.ell(h[0], h[1], 22, 22, SK[i % 4], 9); if (i % 4 === 0) { p.stroke([h, [h[0] + 8, h[1] - 96]], 9); p.poly([[h[0] + 8, h[1] - 96], [h[0] + 82, h[1] - 84 + w * 0.4], [h[0] + 8, h[1] - 48]], "#d9352c", 9); } } p.poly([[x - 66, 470], [x - 58, y + 104], [x - 30, y + 72], [x + 30, y + 72], [x + 58, y + 104], [x + 66, 470]], c, 14); p.ell(x, y + 12, 52, 56, SK[(i * 5 + s) % 4], 13); if (i % 3) { p.poly([[x - 74, y - 18], [x + 74, y - 18], [x + 66, y - 4], [x - 66, y - 4]], HT[(i + s) % 5], 10); p.poly([[x - 44, y - 18], [x - 38, y - 62], [x + 38, y - 62], [x + 44, y - 18]], HT[(i + s) % 5], 11); } else p.poly([[x - 54, y + 6], [x - 50, y - 40], [x, y - 58], [x + 50, y - 40], [x + 54, y + 6], [x + 30, y - 18], [x - 30, y - 18]], HT[(i + s) % 5], 10); for (const q2 of [-1, 1]) { p.ell(x + q2 * 19, y + 11, 17, 15, "#ffffff", 5); p.dot(x + q2 * 19 + 5 * Math.sin(i * 2.3 + s), y + 9, 6.5); } if ((i + (k >> 1)) % 3) { p.ell(x, y + 43, 13, 11, "#6a1a30", 6); } else p.stroke([[x - 14, y + 38], [x, y + 46], [x + 14, y + 38]], 7); } };
const cloudD = (s: number) => (p: Pen) => { for (const [o, c] of [[0, "#ffffff"]] as const) for (const [x, y, r] of [[120, 150, 74], [220, 110, 96], [330, 120, 88], [430, 156, 70], [280, 164, 100]]) p.ell(x + 8 * Math.sin(s * 2 + x), y, r + o, r * 0.72 + o, c, 0); };
const hat1D = (c: string) => (p: Pen) => { p.ell(120, 120, 104, 26, c, 13); p.poly([[62, 116], [72, 46], [120, 32], [168, 46], [178, 116]], c, 13); p.stroke([[66, 98], [174, 98]], 14, INKC); };
const flagD = (w: number) => (p: Pen) => { p.stroke([[24, 16], [24, 290]], 15, INKC); p.poly([[24, 20], [110, 34 + w], [200, 20 - w], [200, 120 - w], [110, 134 + w], [24, 120]], "#d9352c", 11); };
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
  const O3 = (x: number, y: number, z: number): V3 => at3(s.set, x + (s.set === "rooms" ? TT.ROOM_X[s.room ?? 0] : 0), y, z);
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
  const BIZ: ((sd: number, w: number) => H2)[] = [(sd, w) => [sd * (0.3 + 0.03 * w), 1.58, "fist", sd > 0 ? -2.2 : -0.9], (sd, w) => [sd * 0.33, 1.5 + 0.04 * w, "fist", sd > 0 ? -2.6 : -0.5], (sd, w) => [sd * (0.4 + 0.08 * w), 1.52, "open"], (sd, w) => [sd * (0.07 + 0.02 * w), 1.24, "fist", -1.57], (sd, w) => [sd * 0.42, 1.12 + 0.04 * w, "open"], (sd) => [sd * 0.25, 0.92, "fist", 1.57]];
  const biz = (i: number, sd: number, h: H2): H2 => { const { n, u, d } = beat(i + (sd > 0 ? 0 : 50)), k = hh(n, i * 5 + sd + 2); if (k < 0.2) return h; const b = BIZ[Math.floor(((k - 0.2) / 0.8) * 5.99)](sd, Math.sin(t * 15)), on = 1 - Math.exp(-14 * u) * Math.cos(u * 11), off = glide01((u - d + 0.22) / 0.22), a = on * (1 - off); return [lerp(h[0], b[0], a), lerp(h[1], b[1], a), a > 0.4 ? b[2] : h[2], a > 0.4 ? b[3] : h[3]]; };
  const guy = (i: number, o: Outfit, key: string, x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: { /** hands with nothing to do or hold: they find something */ free?: "L" | "R" | "LR"; sc?: number; look?: number; facing?: -1 | 0 | 1; tilt?: number; roll?: number; fo?: Partial<FrontOpts>; blob?: boolean; dn?: number; amp?: number; front?: boolean } = {}) => {
    const hop = g.free && beat(i).n % 2 ? 0.07 * bump(t - beat(i).u, 0.26) : 0, sc = g.sc ?? 1, at = O3(x + (g.free ? 0.03 * Math.sin(t * 2.3 + i) : 0), y + hop, z), am = g.amp ?? 1, zz = e === "sleep", { n, u } = beat(i), pop = zz ? 0 : Math.exp(-7 * u) * Math.sin(u * 20), roll = (g.roll ?? 0) + am * (0.036 * Math.sin(t * 2.3 + i * 2.1) + 0.02 * pop * (n % 2 ? 1 : -1)), sy = 1 + 0.02 * Math.sin(t * 3.4 + i * 1.7) - 0.05 * am * pop;
    if (g.free?.includes("L")) L = biz(i, -1, L); if (g.free?.includes("R")) R = biz(i, 1, R); e = mood(i, e);
    const wander = q(0.55 * Math.sin(Math.floor(t * 0.9 + i * 0.61) * 2.7 + i), 8);
    P(500 + i, o, key, at, { mode: "stand", expr: e, noArms: true, look: g.look !== undefined && hh(n, i + 60) < 0.7 ? g.look : wander, facing: g.facing ?? 0, headTilt: q((g.tilt ?? 0) + am * (6 * Math.sin(t * 2.6 + i * 1.3) + 5 * pop), 3), ...g.fo }, { scale: sc, roll, sy, blob: g.blob ?? y < 0.4 });
    const J = (dx: number, dy: number, dn = 0): V3 => { const X = (dx * Math.cos(-roll) - dy * Math.sin(roll)) * sc, Y = (dy * Math.cos(roll) + dx * Math.sin(roll)) * sy * sc; return near(at, X, Y, dn); }, w = o.build === "stout" ? 0.2 : 0.17, coat = o.cut === "vest" || o.cut === "braces" ? o.shirt ?? o.jacket : o.jacket;
    const low = o.build === "kid" ? 0.84 : 1; // a child's shoulders and hands sit lower
    [L, R].forEach((h, k) => { const sd = k ? 1 : -1; limb(J(sd * w, 1.1 * low), J(h[0] + 0.02 * Math.sin(t * 3.1 + i + k * 2), h[1] * low + 0.028 * Math.sin(t * 3.4 + i * 1.7 + k)), coat, 1, g.dn ?? 0.1, { pose: h[2] ?? "fist", dir: h[3], t: sd }); });
    return J;
  };
  const HANG = (sd: number): H2 => [sd * 0.3, 0.72, "fist", 1.57], CROSS: [H2, H2] = [[0.13, 0.95, "fist", 0.1], [-0.13, 1.0, "fist", 3.0]];
  /** Max: feet at (x, y, z); the hands are given in his own drawing (see pilot.ts) */
  const mx = (x: number, y: number, z: number, sc: number, o: MaxO, roll = 0) => { const S = o.mode === "sit" || o.mode === "rock" ? SITY : SOLE, k = SU * sc; out.places.push({ key: `mx${f}|${id}|${o.k ?? 0}`, draw: (p) => drawMax(p, f, o), x: O3(x, 0, 0)[0], y: O3(0, y, 0)[1] - (975 - S) * k, z: O3(0, 0, z)[2], scale: sc, roll, size: [1200, 2000, 2] }); if (y < 0.4 && S === SOLE) blob(out, ...O3(x, y, z), 1.05); return (X: number, Y: number, dn = 0.05): V3 => near(O3(x, y, z), (X - 300) * k, (S - Y) * k, dn); };
  const pigeons = (n: number, x: number, z: number, t0: number, sx = 1) => { for (let k = 0; k < n; k++) { const u = t - t0 - 0.07 * k, a = hh(k, 21) * 2 - 1; if (u < 0) fx2("pg0", 300, 200, pigD(0), O3(x + a * 1.3, 0.16 + 0.03 * Math.abs(Math.sin(t * 9 + k)), z + hh(k, 22) * 2), 0.4); else if (u < 2.4) fx2(`pg${Math.floor(t * 12 + k) % 3}`, 300, 200, pigD(Math.floor(t * 12 + k) % 3), O3(x + a * 1.3 + sx * a * u * 2.2, 0.2 + 2.3 * u + hh(k, 23) * u, z + hh(k, 22) * 2 + 0.6 * u), 0.42); } };
  const confetti = (n: number, z0: number, dz: number, w = 7, h = 7) => { for (let k = 0; k < n; k++) { const u = (((t * (0.13 + 0.1 * hh(k, 1)) + hh(k, 2)) % 1) + 1) % 1, c = k % 5, sz = 0.11 + 0.05 * hh(k, 5); card(out, `cf${c}`, 40, 40, (p) => p.poly([[6, 12], [32, 6], [34, 28], [8, 34]], ["#fff3de", "#d9352c", "#ffc81a", "#3f8f6a", "#ffffff"][c], 0), O3((hh(k, 3) - 0.5) * w + 0.4 * Math.sin(t * 3 + k), h * (1 - u) + 0.1, z0 - dz * hh(k, 4)), sz, sz * Math.abs(Math.cos(t * 6 + k)) + 0.01, { rot: t * 3 + k }); } };
  const crowd = (i: number, x: number, z: number, sc2: number, yaw = 0, y = 0.18) => { const k = Math.floor(t * 10 + i * 3) % 8; card(out, `crd${k}${i % 5}`, 1200, 470, crowdD(k, i), O3(x, y + sc2 * 0.196, z), sc2, sc2 * 0.392, { yaw }); };
  const say = (a: number, r = 9) => a * Math.sin(t * r);
  const clouds = (n: number, y0: number, sp: number, w: number, x = 0, z = -14, c = 1) => { for (let k = 0; k < n; k++) { const u = (((t * sp * (0.7 + 0.5 * hh(k, 4)) + hh(k, 5)) % 1) + 1) % 1; card(out, `cl${k % 3}`, 560, 260, cloudD(k % 3), O3(x + (0.5 - u) * 34 * c, y0 + 7 * (hh(k, 6) - 0.5), z - 5 * hh(k, 7)), w * (0.6 + 0.8 * hh(k, 8)), w * 0.464 * (0.6 + 0.8 * hh(k, 8)), { soft: true }); } };
  const prints = (at: V3, w: number) => dust("pr", at, t, w);
  // ---- the elevator ----
  /** the car at height y with its spring; rope: "on" hangs from the beam at `top`, or cut at height `cut` (then f0 = the frame of the cut) */
  const lift = (x: number, y: number, z: number, u: number, o: { top?: number; cut?: number; f0?: number; sc?: number; roll?: number; bare?: boolean; none?: boolean } = {}) => { const sc = o.sc ?? 1, eyeY = y + (LIFT.SPR + springW(u).h + 0.46) * sc, top = o.top ?? LIFT.BEAM; veh("car", "", O3(x, y, z), 0, { s: sc, roll: o.roll }); if (!o.bare) veh("spring", `${q(u, 4)}`, O3(x, y + LIFT.SPR * sc, z), 0, { s: sc }); const y0 = o.bare ? y + LIFT.SPR * sc : eyeY; if (o.none) return;
    if (o.cut === undefined) { veh("rope", "", O3(x, y0, z), 0, { sy: top - y0 }); if (o.bare) for (const s1 of [-1, 1]) span("bare", 400, 40, (p) => { p.stroke([[10, 20], [390, 20]], 34, INKC); p.stroke([[10, 20], [390, 20]], 17, "#e0b070"); }, O3(x + s1 * 1.0, y + LIFT.SPR, z), O3(x, y0 + 0.5, z), 14, 386); return; }
    const n = f - (o.f0 ?? 0), kick = 0.35 * Math.exp(-n / 9) * Math.sin(n * 0.9), up0 = o.cut + 0.12 + 0.25 * (1 - Math.exp(-n / 5)); veh("rope", "", O3(x, up0 + 0.3, z), 0, { sy: top - up0 - 0.3 }); const kf0 = Math.floor(n / 2) % 6; card(out, "fray" + kf0, 300, 400, frayD(kf0 * 1.05), O3(x + kick * 0.3, up0 + 0.14, z + 0.02), 0.42, 0.56, { rot: Math.PI + kick });
    if (n < 16) { const uu = n / 16, L = o.cut - y0; card(out, "limp" + (n >> 1), 600, 780, limpD(n * 0.4), O3(x + 0.2 * uu, y0 + (L * 0.5) * (1 - uu) + 0.1, z + 0.12), 1.0, Math.max(0.5, L * (1 - 0.7 * uu)), { rot: 0.5 * uu }); } else card(out, "limpR", 600, 780, limpD(6.4), O3(x + 0.42, y0 - 0.32, z + 0.2), 0.7, 0.9, { rot: 0.5 }); };
  /** the axe man: sw = 0 the axe is up over his shoulder .. 1 it is in the rope at local (0.62, 0.92) */
  const axeman = (sw: number, e: Expr, look = 0.6, o: { x?: number; roll?: number; free?: boolean } = {}) => { const x = o.x ?? -0.62, w = (1 - sw) * 0.03 * Math.sin(t * 9), a = lerp(1.8, -0.06, sw) + w, hx = lerp(-0.38, 0.16, sw), hy = lerp(1.28, 1.0, sw), dx = Math.cos(a), dy = Math.sin(a); const J = guy(90, HAND(1), "axe", x, LIFT.WALK, -0.3, e, [hx - 0.1 * dx, hy - 0.1 * dy, "fist", a], [hx + 0.16 * dx, hy + 0.16 * dy, "fist", a], { look, facing: 1, roll: (o.roll ?? 0) - 0.12 * sw + 0.07 * (1 - sw), blob: false, dn: 0.24, amp: 0.7 }); span("axe", 640, 240, axeD, J(hx - 0.22 * dx, hy - 0.22 * dy), J(hx + 0.52 * dx, hy + 0.52 * dy), 60, 540, 0.2, 160); };
  /** struck at frame c: a wind-up, a 4-frame swing, a shudder in the rope, then the axe comes loose */
  const swing = (c: number) => f < c - 14 ? 0.12 * Math.sin(Math.max(0, f - c + 40) / 8) : f < c - 4 ? -0.13 * glide01((f - c + 14) / 8) : f < c ? lerp(-0.13, 1, ((f - c + 5) / 5) ** 1.6) : f < c + 16 ? 1 + 0.03 * Math.sin((f - c) * 2.4) * Math.exp(-(f - c) / 4) : lerp(1, 0.55, glide01((f - c - 16) / 14));
  const chips = (at: V3, c: number) => { const n = f - c; if (n >= 0 && n < 14) for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283 + 0.4, r = 0.06 * n * (0.6 + 0.5 * hh(k, 3)); card(out, "chip" + (k % 2), 80, 40, (p) => p.stroke([[10, 20], [70, 20]], 16, k % 2 ? "#e0b070" : "#fff3de"), [at[0] + r * Math.cos(a), at[1] + r * Math.sin(a) - 0.004 * n * n, at[2] + 0.3], 0.14, 0.07, { rot: a + n * 0.3 }); } };
  const stars = (at: V3, w = 0.34) => { for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; card(out, "star", 160, 160, starD, [at[0] + w * Math.cos(a), at[1] + 0.09 * Math.sin(a), at[2] + 0.12 * Math.sin(a)], 0.17, 0.17); } };
  const cat = (x: number, y: number, z: number, w = 0.7, zz = false, shades = false, c?: string) => { const k = Math.floor(t * 9) % 8, bl = !zz && Math.floor(t * 9) % 23 < 2 ? 5 : k; fx2(`cat${bl}${zz}${shades}${c}`, 420, 380, catD(bl, zz, shades, c), O3(x, y + w * 0.43 * (zz ? 0.95 + 0.04 * Math.sin(t * 2.4) : 1), z), w); };
  // ---- crowds: every person has a job of their own and changes it during the shot ----
  type Fan = [number, number, Outfit, string, number?];
  /** m = what the crowd is doing: watch (points, nudges, hats), gasp (hands to the face), hide (eyes covered), peek, cheer (jumping, hats in the air). `s0` = when this mood began, each reacts a few frames after the neighbour */
  const fans = (L: Fan[], y: number, m: (tt: number) => "watch" | "gasp" | "hide" | "peek" | "cheer", o: { look?: number; i0?: number; sc?: number } = {}) => L.forEach(([x, z, of, key, sc], n) => { const i = (o.i0 ?? 100) + n, late = 0.05 + 0.22 * hh(i, 71), mm = m(t - late), { n: bn, u } = beat(i), alt = (bn + n) % 4, hop = mm === "cheer" ? 0.17 * Math.abs(Math.sin(t * (7 + 2 * hh(i, 5)) + i)) : mm === "gasp" ? 0.05 * bump(u, 0.3) : 0, w = Math.sin(t * 13 + i);
    const P0: Record<string, [Expr, H2, H2]> = { watch: [alt === 1 ? "grin" : alt === 2 ? "shock" : "smile", alt === 0 ? [-0.36, 1.62 + 0.03 * w, "point", -1.9] : alt === 1 ? [-0.16, 1.2, "fist", -1.4] : HANG(-1), alt === 3 ? [0.42, 1.58 + 0.05 * w, "open"] : alt === 2 ? [0.12, 1.22, "open", 2.6] : alt === 0 ? [0.44, 1.12 + 0.05 * w, "fist"] : [0.3, 1.64, "fist", -2.2]], gasp: ["shock", [-0.2, 1.42 + 0.02 * w, "open", -1.3], [0.2, 1.42 - 0.02 * w, "open", -1.8]], hide: i % 4 === 1 ? ["shock", [-0.22, 1.36 + 0.02 * w, "open", -1.3], [0.22, 1.36, "open", -1.8]] : i % 4 === 3 ? ["nervous", [-0.27, 1.6 - 0.03 * w, "fist", -1.2], [0.27, 1.6 - 0.03 * w, "fist", -1.9]] : [alt % 2 ? "nervous" : "shock", [-0.1, 1.54, "open", -0.5], [0.1, 1.54, "open", -2.6]], peek: i % 4 === 1 ? ["smile", [-0.36, 1.1, "fist"], [0.4, 1.5 + 0.05 * w, "point", -1.4]] : i % 4 === 3 ? ["grin", [-0.3, 0.95], [0.3, 1.66 + 0.04 * w, "fist", -2.2]] : ["nervous", [-0.1, 1.54 - 0.1 * bump(u, 0.5), "open", -0.5], [0.17 + 0.1 * bump(u, 0.6), 1.44, "open", -2.2]], cheer: [alt % 2 ? "laugh" : "grin", [-0.38 - 0.05 * w, 1.72 + 0.06 * w, alt === 2 ? "fist" : "open"], [0.38 + 0.05 * w, 1.72 - 0.06 * w, alt === 1 ? "fist" : "open"]] }; const [e, L0, R0] = P0[mm];
    const g0 = go2(0, L0, L0), J = guy(i, of, key, x, y + hop, z, e, g0, R0, { look: (x > 0 ? -0.7 : 0.7) * (o.look ?? 1), sc, blob: y < 0.4 && hop < 0.05, roll: mm === "cheer" ? 0.05 * w : mm === "hide" ? 0.06 * (x > 0 ? 1 : -1) : 0 }); if (mm === "cheer" && alt === 1) card(out, "hatw", 240, 160, hat1D("#372c52"), J(0.4 + 0.05 * w, 1.95 - 0.06 * w, 0.14), 0.42, 0.28, { rot: 0.4 * w }); if (mm === "cheer" && alt === 3) { const fk = q(16 * Math.sin(t * 12 + i), 0.25); card(out, "flg" + fk, 220, 300, flagD(fk), J(0.46 + 0.05 * w, 1.98, 0.13), 0.42, 0.57); } });
  const HALL: Fan[] = [[-2.9, -2.8, GENT(0), "g0"], [-1.95, -3.6, DAME(0), "d0"], [-0.95, -4.2, GENT(2), "g2"], [0.1, -3.7, DAME(3), "d3"], [1.1, -4.3, GENT(1), "g1"], [2.1, -3.4, DAME(1), "d1"], [3.1, -2.7, GENT(4), "g4"]], BALC: Fan[] = [[-2.4, -11.4, DAME(2), "d2"], [-1.45, -11.5, GENT(3), "g3"], [-0.45, -11.4, KID(0), "k0", 0.8], [0.6, -11.5, DAME(4), "d4"], [1.55, -11.4, GENT(0), "g0"], [2.5, -11.5, DAME(1), "d1"]];
  const hall = (n = 1) => { for (let k = 0; k < 4 * n; k++) crowd(k, -6.4 + 4.3 * (k % 4), -6.6 - 1.2 * (k >> 2), 4.2, 0, 0.02); for (const s1 of [-1, 1]) for (let k = 0; k < 5; k++) crowd(k + 10, s1 * 9.4, -14 + 5 * k, 4.6, -s1 * Math.PI / 2, 4.76); for (const x of [-6.2, 6.2]) crowd(3 + x, x, -11.6, 3.6, 0, 4.76); };
  const tossed = (n: number, x: number, y: number, z: number, w: number, t0: number) => { for (let k = 0; k < n; k++) { const u = (t - t0 - 0.05 * k) / 1.5; if (u > 0 && u < 1) fx2("hatT" + (k % 2), 240, 160, hat1D(["#372c52", "#a4532c"][k % 2]), O3(x + (hh(k, 1) - 0.5) * w, y + 4.6 * u * (1 - u) * (1.6 + hh(k, 2)), z - 2 * hh(k, 4)), 0.5, { rot: t * 7 + k }); } };
  /** four shoppers and the lift man on the store's elevator, all busy */
  const riders = (y0: number, j: number) => { const J1 = guy(65, DAME(0), "d0", -0.62, y0 + j, 0.2, f < 1775 ? "nervous" : f < 1822 ? "shock" : "laugh", [-0.26, 1.05, "fist"], go2(60.9, go2(60.2, [0.26, 1.55 + 0.05 * Math.sin(t * 8), "open"], [0.4, 1.75, "point", -1.4]), [0.08, 1.24, "open", -2.4]), { blob: false, sc: 0.92, look: 0.5 }), J2 = guy(66, DAME(3), "d3", 0.66, y0 - j, 0.25, f < 1812 ? "smile" : "laugh", go2(60.6, [-0.3, 1.0], [-0.42, 1.35 + 0.04 * Math.sin(t * 14), "open"]), [0.3, 1.02, "fist"], { free: f < 1812 ? "L" : undefined, blob: false, sc: 0.92, look: -0.6 }), J3 = guy(67, GENT(3), "g3", 0.05, y0 + j, -0.3, f < 1826 ? "shock" : "grin", [-0.3, 1.3, "fist"], go2(60.85, go2(59.4, [0.28, 1.66, "fist", -2.4], [0.42, 1.2, "open"]), [0.36, 1.78, "fist", -2.0]), { blob: false, sc: 0.95, look: 0.3 }); card(out, "gift1", 240, 234, giftD("#4f62a8"), J1(-0.26, 0.86, 0.13), 0.44, 0.43); card(out, "gift2", 240, 234, giftD("#ffc81a"), J2(0.3, 0.82, 0.13), 0.42, 0.41); card(out, "gift3", 240, 234, giftD("#3f8f6a"), J3(-0.3, 1.5, 0.13), 0.36, 0.35); };
  const y = TT.carY(id, f), U = TT.springU(id, f);
  /** somebody on the stairs: s = steps climbed from the ground floor */
  const climber = (i: number, of: Outfit, key: string, s0: number, e: Expr, L: H2, R: H2, sc = 0.8) => { const s1 = Math.floor(s0), fr = glide01((s0 - s1) / 0.7), st = s1 + fr, fl = Math.floor(st / 11.001), u = clamp01((st - fl * 11) / 11), up1 = fl % 2 === 0, x = up1 ? lerp(HOUSE.S0, HOUSE.S1, u) : lerp(HOUSE.S1, HOUSE.S0, u); return guy(i, of, key, x, fl * HOUSE.H + st % 11.001 * (HOUSE.H / 11) + 0.1 * Math.sin(fr * Math.PI) + 0.05, -0.36, e, L, R, { sc, look: up1 ? 0.8 : -0.8, facing: up1 ? 1 : -1, roll: (up1 ? -1 : 1) * 0.08 * (1 + Math.sin(fr * Math.PI)), blob: false }); };
  const people = (i0: number, z: number, y0: number, n: number, sp: number, w = 12) => { for (let k = 0; k < n; k++) { const d = k % 2 ? 1 : -1, u = (((t * sp * (0.8 + 0.4 * hh(k, i0)) + hh(k, i0 + 1) * w) % w) + w) % w; walker(i0 + k, k % 3 ? GENT(k + i0) : DAME(k + i0), (k % 3 ? "g" : "d") + ((k + i0) % 20), O3(d * (u - w / 2), y0, z - 0.7 * k), d, 0.02, k % 2 ? "whistle" : "smile"); } };
  switch (id) {
    case 1: { // high over the crowd, hat off, the platform still rising
      lift(0, y, 0, 0); const [L, R] = hk(f, [[0, [104, 380], [522, 330]], [16, [130, 540], [520, 290]], [30, [96, 330], [520, 380]]]); mx(0, y, 0.25, 1.05, { L, R, lp: "open", hr: "hat", hat: false, k: 1, lean: 5 * Math.sin(t * 5) }); fans(BALC, 4.76, () => (t < 0.9 ? "cheer" : "watch")); hall(); break; }
    case 2: { // the man above him, and what the axe is for
      const c = TT.CHOP[0], sw = swing(c); lift(0, y, 0, f >= c ? 1 : 0, f >= c ? { cut: 11.1, f0: c } : {}); axeman(sw, f < c - 6 ? "grin" : f < c + 3 ? "angry" : "shock"); chips(O3(0, 11.1, 0), c); const cv = f > c - 8; guy(91, KID(1), "kflag", 0.95, LIFT.WALK, -0.75, cv ? "shock" : "nervous", cv ? [-0.15, 1.42, "open", -0.6] : [-0.3, 1.1 + 0.05 * Math.sin(t * 9), "fist"], cv ? [0.15, 1.42, "open", -2.5] : [0.34, 1.5 + 0.06 * Math.sin(t * 7), "fist"], { look: -0.9, facing: -1, blob: false, sc: 0.95 }); hall(2); break; }
    case 3: { // on purpose
      lift(0, y, 0, 1, { cut: 11.1, f0: 71 }); const [L, R] = hk(f, [[83, [150, 600], [450, 600]], [88, [150, 600], [352, 540]], [97, [120, 520], [480, 520]]]); mx(0, y, 0.25, 1.05, { L, R, rp: f < 97 ? "point" : "open", rd: f < 97 ? 2.7 : undefined, lp: "open", k: 3 }); const n = f - 83; if (n < 14) card(out, "limp3" + (n >> 1), 600, 780, limpD(n * 0.5), O3(0.62, y + 3.2 - 0.03 * n * n, -0.5), 0.7, 0.95, { rot: 0.4 + 0.08 * n }); fans(BALC, 4.76, () => "gasp"); hall(); break; }
    case 4: { // the whole palace holds its breath
      lift(0, y, 0, 1, { cut: 11.1, f0: 71 }); mx(0, y, 0.25, 1.05, { L: [96, 400 + 12 * Math.sin(t * 8)], R: [504, 400 - 12 * Math.sin(t * 8)], lp: "open", rp: "open", k: 4 }); axeman(0.55 + 0.05 * Math.sin(t * 4), "grin", 0.4); fans(HALL, 0.02, (a) => (a < 3.95 ? "gasp" : "cheer")); fans([[-3.4, 2.4, GENT(3), "g3b"], [3.5, 2.0, DAME(2), "d2b"], [-3.7, -0.6, DAME(4), "d4b"], [3.9, -0.5, GENT(2), "g2b"]], 0.02, (a) => (a < 3.95 ? "gasp" : "cheer"), { i0: 120 }); fans(BALC, 4.76, (a) => (a < 3.95 ? "gasp" : "cheer"), { i0: 130 }); hall(2); break; }
    case 5: { // an elevator, before him: planks on a rope
      lift(0, y, 0, 0, { bare: true }); veh("crate", "0.8", O3(-0.62, y + 0.4, -0.2), 0.1); veh("barrel", "", O3(0.72, y + 0.48, -0.25), 0); guy(1, HAND(0), "h0", 0.05, y, 0.3, "whistle", [-0.36, 1.5, "fist", -1.5], [0.3, 0.95], { free: "R", blob: false, look: 0.4 }); const pull = Math.sin(t * 5); guy(2, HAND(2), "h2", 2.2, 0, 1.6, "stern", [-0.18, 1.3 + 0.14 * pull, "fist", -1.5], [-0.12, 1.0 + 0.14 * pull, "fist", -1.5], { look: -0.6, facing: -1, roll: 0.1 + 0.07 * pull }); span("hrope", 4000, 40, (p) => { p.stroke([[10, 20], [3990, 20]], 36, INKC); p.stroke([[10, 20], [3990, 20]], 19, "#e0b070"); }, O3(2.03, 0.5, 1.75), O3(1.0, 13.0, 0.35), 14, 3986);
      guy(3, HAND(3), "h3", -0.2, 4.2, -1.75, "smile", [-0.36, 1.5 + 0.06 * Math.sin(t * 9), "open"], [0.3, 0.9], { free: "R", look: -0.4, blob: false }); guy(4, HAND(4), "h4", 0.35, 8.4, -1.75, "tired", [-0.3, 0.9], [0.3, 0.9], { free: "LR", blob: false }); guy(5, GENT(4), "g4", -2.4, 0, 1.7, "stern", [-0.1, 1.15, "fist", 0], [0.24, 1.2 + 0.04 * Math.sin(t * 13), "point", -1.8], { look: 0.8, facing: 1 }); pigeons(5, -3.0, 0.6, 5.3); break; }
    case 6: { // riding along
      lift(0, y, 0, 0, { bare: true }); const j = 0.02 * Math.sin(t * 21); veh("crate", "0.8", O3(-0.62, y + 0.4 + j, -0.2), 0.1); veh("barrel", "", O3(0.78, y + 0.48, -0.25), 0); guy(1, HAND(0), "h0", 0.05, y, 0.3, t < 7.4 ? "whistle" : "smile", [-0.36, 1.5, "fist", -1.5], t < 7.4 ? [0.3, 0.95] : [0.42, 1.6 + 0.07 * Math.sin(t * 12), "open"], { blob: false, look: t < 7.2 ? 0.5 : -0.6 }); guy(3, HAND(3), "h3", 0.55, 8.4, -1.75, "grin", [-0.36, 1.5 + 0.08 * Math.sin(t * 10), "open"], [0.3, 0.9], { free: "R", look: -0.6, blob: false }); fx2("pg0", 300, 200, pigD(0), O3(-0.75 + 0.05 * Math.sin(t * 5), 13.62 + 0.02 * Math.abs(Math.sin(t * 8)), 0.1), 0.42); fx2("pg0", 300, 200, pigD(0), O3(0.8, 13.62 + 0.03 * Math.abs(Math.sin(t * 6)), 0.1), 0.42); break; }
    case 7: { // the rope gives up
      const c = 278, u = clamp01((f - 263) / (c - 263)); if (f < c) card(out, `big${q(u, 5)}${Math.floor(t * 10) % 5}`, 600, 1200, bigRopeD(q(u, 5), Math.floor(t * 10) % 5), O3(0.012 * Math.sin(f * 2.4) * u, 12.0, 0.1), 1.1, 2.2); else { const n = f - c, r = 0.55 * (1 - Math.exp(-n / 4)), k = (n >> 1) % 6; for (const s1 of [-1, 1]) card(out, "fray" + k, 300, 400, frayD(k * 1.05), O3(0.07 * Math.sin(n * 0.8), 12.0 + s1 * (0.36 + (s1 < 0 ? r * 3.2 : r)), 0.1), 0.62, 0.83, { rot: s1 > 0 ? Math.PI : 0 }); veh("rope", "", O3(0, 12.6 + r, 0.1), 0, { sy: 1, s: 1 }); chips(O3(0, 12, 0.1), c); }
      const fl = f - c; for (const s1 of [-1, 1]) { const w = fl > 2 ? Math.floor(t * 14 + s1) % 3 : 0, x = s1 * (0.42 + Math.max(0, fl - 2) * 0.05), yy = 12.55 + Math.max(0, fl - 2) * 0.05; void w; if (fl > 2) fx2("pg" + Math.abs(w), 300, 200, pigD(Math.abs(w)), O3(x, yy, -0.3), 0.42); } break; }
    case 8: { // everything falls
      const n = f - 299, hit = f >= 322; lift(0, y, 0, 0, { bare: true, cut: 12.2, f0: 270, roll: hit ? 0.05 * Math.sin((f - 322) * 1.1) * Math.exp(-(f - 322) / 5) : 0.03 * Math.sin(t * 20) }); const fl = (k: number) => (n < 0 ? 0 : hit ? 1.0 + 0.7 * Math.sin((f - 322) * 0.13 + k) : Math.min(1.1, 0.06 * n * (0.8 + 0.3 * k))); veh("crate", "0.8", O3(-0.62, y + 0.4 + fl(0), -0.2), 0.1, { roll: 0.05 * n * (n > 0 ? 1 : 0) * 0.4 }); veh("barrel", "", O3(0.78, y + 0.48 + fl(1), -0.25), 0, { roll: n > 0 ? -0.03 * n : 0 }); guy(1, HAND(0), "h0", 0.05, y + (n > 0 ? fl(0.4) * 0.8 : 0), 0.3, "shock", [-0.42, 1.8 + 0.1 * Math.sin(t * 25), "open"], [0.42, 1.8 - 0.1 * Math.sin(t * 25), "open"], { blob: false, roll: 0.12 * Math.sin(t * 17) });
      const jp = f > 306 ? glide01((f - 306) / 12) : 0; guy(2, HAND(2), "h2", 1.25 + 0.5 * jp, 0.3 * bump(306 / 30, 0.4), 1.2, f > 300 ? "shock" : "stern", [-0.3, f > 300 ? 1.6 : 1.1, "open"], [0.34, f > 300 ? 1.5 : 1.0, "open"], { look: -0.7, facing: -1, roll: -0.2 * jp }); guy(5, GENT(4), "g4", -1.3 - 0.45 * jp, 0.3 * bump(309 / 30, 0.4), 1.4, f > 302 ? "shock" : "neutral", [-0.34, f > 302 ? 1.5 : 1.0, "open"], [0.28, f > 302 ? 1.6 : 1.1, "open"], { look: 0.7, facing: 1, roll: 0.2 * jp }); if (hit) { puff("smash", O3(0, 0.2, 0.7), 322 / 30, 2.6); dust("sm2", O3(0, 0.1, 1.0), 322 / 30, 2.4); } break; }
    case 9: { // the crates, the barrels, and anybody riding along
      const fall = (a: number, y0: number, h = 5) => { const n = f - a; return n >= 0 ? y0 + 0.16 * Math.abs(Math.sin(n * 0.42)) * Math.exp(-n / 5) : y0 + h * ((-n) / 14) ** 1.3; }; lift(0, 0.2, 0, 0, { bare: true, none: true, roll: -0.05 }); if (f < 340) veh("crate", "0.8", O3(-0.6, fall(340, 0.62), 0.2), 0.1, { roll: 0.3 }); else { for (let k = 0; k < 7; k++) { const u = clamp01((f - 340) / 12), a = -0.2 + k * 0.6; card(out, "brd" + (k % 2), 310, 120, boardD(k % 2), O3(-0.6 + (Math.cos(a) * 0.75) * u, 0.32 + 1.4 * u * (1 - u) + 0.05 * k * u, 0.55 + 0.05 * k), 0.75, 0.29, { rot: a * 0.6 + (1 - u) * 3 }); } puff("cr", O3(-0.6, 0.3, 0.7), 340 / 30, 0.9); }
      if (f > 330) veh("barrel", "", O3(0.72 + 0.16 * glide01((f - 356) / 30), fall(353, 0.7), 0.45), 0, { roll: f < 353 ? 0.4 : -1.5 * glide01((f - 353) / 10) }); const sit = f >= 384, yy = fall(384, 0.32, 6); const J = guy(1, HAND(0), "h0", 0.0, sit ? yy - 0.0 : yy, 0.75, sit ? "dazed" : "shock", sit ? [-0.36, 0.55 + 0.03 * Math.sin(t * 5), "open", 1.6] : [-0.45, 1.8, "open"], sit ? [0.24, 1.12, "open", -2.2] : [0.45, 1.8, "open"], { blob: false, fo: { mode: sit ? "sit" : "fall" }, roll: sit ? 0.1 * Math.sin(t * 5) : 0.3 }); if (sit) { stars(J(0, 1.5, 0.1)); puff("mn", O3(0, 0.3, 1.0), 384 / 30, 1.0); }
      guy(2, HAND(2), "h2", 1.3, 0, 0.9, sit ? "pained" : "shock", sit ? [-0.3, 1.0 + 0.04 * Math.sin(t * 9), "open"] : [-0.3, 1.5, "open"], sit ? [0.09, 1.28, "open", -2.0] : [0.32, 1.5, "open"], { look: -0.8, facing: -1 }); guy(5, GENT(4), "g4", -1.3, 0, 0.9, "shock", f > 352 ? [-0.3, 1.0] : [-0.3, 1.5, "open"], [0.3, 1.62, "fist", -2.2], { look: 0.8, facing: 1 }); trail(3, O3(0, 0.2, 1.1), 0.5, 0.9, "226,206,180", 0.6, 1.6); break; }
    case 10: { // so people took the stairs
      const w = t * 4.2; const J1 = climber(11, DAME(3), "d3", (w - 55.6) % 22 + 0.0, "tired", [-0.36, 1.05, "fist", 1.5], [0.2, 1.5, "open", -2.4], 0.82); card(out, "gift1", 240, 234, giftD("#4f62a8"), J1(-0.4, 0.82, 0.13), 0.42, 0.41); const J2 = climber(12, HAND(2), "h2", w - 48.6, "stern", [-0.42, 1.25, "fist", -0.4], [0.42, 1.25, "fist", 3.5], 0.82); fx2("trunkx", 240, 234, giftD("#a4532c"), J2(0, 1.05, 0.2), 0.7); climber(13, KID(2), "k2", w * 1.0 - 43.0, "grin", [-0.3, 1.3, "open"], [0.34, 1.5, "open"], 0.66); guy(14, GENT(2), "g2", -1.4, 0, -0.5, t < 14.4 ? "smile" : "laugh", [-0.18, 1.05, "fist", 0.2], [0.34, 1.36 + 0.05 * Math.sin(t * 9), "open"], { free: "R", sc: 0.85, look: 0.7 }); guy(15, DAME(1), "d1", -0.7, HOUSE.H, -0.5, "smile", [-0.2, 1.1, "fist", 0.2], [0.3, 1.0], { free: "R", sc: 0.85, look: 0.7, blob: false }); break; }
    case 11: { // floor after floor, up to the cheap one
      const w = (f - 452) / 30; climber(12, HAND(2), "h2", 11.5 + 2.2 * w, "tired", [-0.42, 1.25, "fist", -0.4], [0.42, 1.25, "fist", 3.5], 0.82); climber(16, GENT(2), "g2", 24 + 1.8 * w, "tired", [-0.3, 0.8, "fist", 1.5], [0.12, 1.5, "fist", -2.6], 0.82); climber(17, DAME(2), "d2", 34 + 2.0 * Math.min(w, 2.9), w > 2.4 ? "dazed" : "tired", [-0.3, 1.3, "open"], [0.2, 1.62, "open", -2.4], 0.8); climber(13, KID(2), "k2", 29 + 3 * Math.min(w, 2.6), "grin", [-0.3, 1.5, "open"], [0.34, 1.5, "open"], 0.6);
      guy(15, DAME(1), "d1", -0.2, HOUSE.H, -0.5, "smile", [-0.2, 1.1, "fist", 0.2], [0.3, 1.5, "open"], { free: "R", sc: 0.85, look: 0.7, blob: false }); guy(18, GENT(4), "g4", -0.7, 2 * HOUSE.H, -0.5, "yawn", [-0.3, 1.7, "fist"], [0.3, 1.72, "fist"], { free: "L", sc: 0.85, blob: false }); guy(19, HAND(1), "h1", -0.7, 3 * HOUSE.H, -0.5, "whistle", [-0.2, 1.0], [0.2, 1.0], { free: "LR", sc: 0.85, blob: false }); const Y4 = 4 * HOUSE.H, wave = f > 505; const J = guy(20, POET, "poet", -1.55, Y4, -0.55, wave ? "grin" : "nervous", [-0.24, 1.12, "fist", -1.5], wave ? [0.42, 1.55 + 0.08 * Math.sin(t * 14), "open"] : [0.12, 1.1 + 0.03 * Math.sin(t * 30), "fist", 3.0], { sc: 0.86, look: 0.5, blob: false }); card(out, "cnd" + (Math.floor(t * 9) % 2), 160, 280, candleD(Math.floor(t * 9) % 2), J(-0.24, 1.38, 0.14), 0.24, 0.42); cat(-0.55, Y4, -0.75, 0.62); for (let k = 0; k < 2; k++) { const u = (t * 1.2 + k * 0.5) % 1; fx2("dw", 60, 70, dropW, O3(0.2, Y4 + 2.6 - 2.1 * u * u, -0.95), 0.12); } pigeons(3, -1, -2, 16.4); break; }
    case 12: { // Elisha Otis
      const [L, R] = hk(f, [[543, [214, 560], [372, 560]], [566, [214, 560], [372, 560]], [571, [190, 600], [470, 300]], [588, [190, 600], [420, 540]]]); mx(0, 0, -0.5, 1.05, { work: true, L: [L[0] + 14 * Math.sin(t * 14) * (f < 566 ? 1 : 0), L[1]], R, hl: "rag", rp: "open", k: 12 }); const hm = Math.sin(t * 13); const J = guy(21, HAND(1), "h1", 0.84, 0, -2.2, "stern", [-0.3, 0.95, "fist"], [0.36, 1.4 + 0.24 * hm, "fist"], { look: 0.6, facing: 1 }); fx2("ham", 640, 320, hammerD, J(0.44, 1.62 + 0.24 * hm, 0.14), 0.5, { rot: 1.2 + 0.5 * hm }); const bj = Math.abs(Math.sin(t * 6)); guy(22, KID(0), "k0", -0.85, 0.65 + 0.4 * bj, -2.5, "laugh", [-0.4, 1.5 + 0.2 * bj, "open"], [0.4, 1.5 + 0.2 * bj, "open"], { blob: false, sc: 0.85 }); veh("bed", "", O3(-0.9, 0, -2.7), 0); motes(8, 0, 1.6, -1, 2.4); break; }
    case 13: { // heavy machines
      const st = f - 608 > 0 && f - 608 < 56; lift(0, y, 0, 0, { bare: true, top: 7.1, roll: st ? 0.012 * Math.sin(t * 19) : 0 }); veh("press", "", O3(0, y, 0), 0.15 + 0.02 * Math.sin(t * 11), { roll: st ? 0.02 * Math.sin(t * 17) : 0 }); const [L, R] = hk(f, [[605, [120, 380], [480, 380]], [630, [96, 330], [504, 330]], [650, [150, 560], [470, 300]]]); mx(-1.3, 0, 1.7, 1.0, { work: true, L, R, lp: "open", rp: "open", k: 13 }); const pl = Math.sin(t * 8); guy(23, HAND(2), "h2", 0.95, 0, 1.7, "pained", [-0.2, 1.35 + 0.16 * pl, "fist", -1.5], [-0.12, 1.02 + 0.16 * pl, "fist", -1.5], { facing: -1, look: -0.8, roll: -0.14 - 0.08 * pl }); guy(24, HAND(0), "h0", 1.5, 0, 1.0, "pained", [-0.2, 1.3 - 0.16 * pl, "fist", -1.5], [-0.12, 1.0 - 0.16 * pl, "fist", -1.5], { facing: -1, look: -0.8, roll: -0.14 + 0.08 * pl }); span("hrope", 4000, 40, (p) => { p.stroke([[10, 20], [3990, 20]], 36, INKC); p.stroke([[10, 20], [3990, 20]], 19, "#e0b070"); }, O3(0.8, 0.7, 1.9), O3(1.55, 7.1, 0.3), 14, 3986); const bj = Math.abs(Math.sin(t * 5.5)); guy(22, KID(0), "k0", 3.1, 0.62 + 0.45 * bj, -2.1, "laugh", [-0.4, 1.5 + 0.2 * bj, "open"], [0.4, 1.5 + 0.2 * bj, "open"], { blob: false, sc: 0.8 }); guy(25, GENT(2), "g2", -3.1, 0, -1.6, "stern", [-0.2, 1.1, "fist", 0], [0.3, 1.0], { free: "R", look: 0.8 }); break; }
    case 14: { // the old accident
      lift(0, 0.2, 0, 0, { bare: true, cut: 4.4, f0: 600, top: 7.1, roll: -0.12 }); for (let k = 0; k < 5; k++) card(out, "brd" + (k % 2), 310, 120, boardD(k % 2), O3(-0.7 + 0.35 * k, 0.42 + 0.06 * (k % 3), 0.95), 0.8, 0.31, { rot: -0.7 + 0.4 * k }); const up1 = f > 700; const [L, R] = hk(f, [[669, [196, 610], [404, 610]], [686, [196, 610], [352, 470]], [702, [150, 560], [430, 330]]]); mx(-0.62, 0.02, 1.3, 1.0, { work: true, L, R, rp: up1 ? "open" : "fist", k: 14 }); const J = guy(26, HAND(0), "h0c", 0.72, 0.02, 1.2, up1 ? "shock" : "sad", [-0.3, 0.8 + 0.02 * Math.sin(t * 4), "fist", 1.5], up1 ? [0.3, 1.66, "open", -2.2] : [0.36, 1.5, "fist", -2.4], { look: -0.6, tilt: 5 }); card(out, "bdg", 200, 120, (p) => { p.poly([[16, 24], [180, 14], [186, 60], [20, 74]], "#ffffff", 11); p.stroke([[90, 26], [96, 58]], 9, "#d9352c"); p.stroke([[74, 44], [112, 40]], 9, "#d9352c"); }, J(0.1, 1.62, 0.12), 0.34, 0.2, { rot: 0.1 }); span("crt", 60, 400, (p) => { p.stroke([[30, 30], [30, 380]], 30, INKC); p.stroke([[30, 34], [30, 376]], 13, WOODC); p.stroke([[8, 30], [52, 30]], 26, INKC); }, J(-0.32, 0.0, 0.1), J(-0.32, 1.12, 0.1), 0, 0.001); guy(27, HAND(3), "h3", -1.75, 0.02, 0.2, "sad", [-0.12, 1.0, "fist", 0.2], [0.12, 1.02, "fist", 3.0], { look: 0.6, tilt: -6 }); guy(28, HAND(2), "h2", 1.75, 0.02, 0.1, up1 ? "nervous" : "sad", [-0.2, 1.1, "fist"], [0.2, 1.1, "fist"], { free: "R", look: -0.6 }); trail(2, O3(0, 0.3, 0.9), 0.4, 0.7, "226,206,180", 0.4, 2); break; }
    case 15: { // a big steel spring, by lamplight
      lift(0, y, 0, 0.5, { none: true }); const tw = Math.sin(t * 9); span("lad", 1000, 200, ladD, O3(-0.62, -0.2, 0.42), O3(-0.62, 2.7, 0.42), 20, 980); mx(-0.62, 1.86, 0.55, 0.95, { work: true, L: [150, 560], R: [510 + 10 * tw, 430 + 22 * tw], hr: "wrench", k: 15, lean: 6 * tw }); const J = guy(29, HAND(3), "h3", 1.0, 0.72, -0.4, tw > 0.4 ? "grin" : "smile", [-0.38, 1.5, "fist", -1.5], [0.32, 1.2, "fist"], { look: -0.8, facing: -1, blob: false }); card(out, "lnt", 200, 300, (p) => { p.stroke([[60, 70], [100, 20], [140, 70]], 13); p.poly([[50, 70], [150, 70], [160, 240], [40, 240]], "#ffe48a", 15); p.poly([[34, 236], [166, 236], [166, 276], [34, 276]], "#d9352c", 12); p.poly([[100, 110], [124, 176], [100, 212], [76, 176]], "#ffc81a", 8); }, J(-0.4, 1.34 + 0.02 * Math.sin(t * 5), 0.16), 0.4, 0.6, { rot: 0.1 * Math.sin(t * 4) }); glowAt(O3(0.64, 2.1, -0.65), 1.5); veh("crate", "0.8", O3(0.2, 0.72, 0.9), 0.1); guy(22, KID(0), "k0", 0.2, 1.12 + 0.05 * Math.abs(Math.sin(t * 7)), 0.95, "grin", [-0.3, 1.0], [0.38, 1.32 + 0.03 * tw, "open", -0.2], { look: 0.8, facing: 1, sc: 0.9, blob: false }); if (f % 9 < 3) card(out, "star", 160, 160, starD, O3(-0.1, 3.3, 0.7), 0.26, 0.26, { rot: f }); break; }
    case 16: { // like the ones under a wagon
      const x = 17.4 + 0.75 * (t - 26.7), bo = 0.11 * Math.abs(Math.sin(t * 7.5)), z = -2.6; for (const s1 of [-1, 1]) for (const dz of [0.95, -0.7]) veh("wagon", "wheel", O3(x + s1 * 1.15, 0.66, z + dz), 0, { roll: -(x - 17) / 0.66 }); for (const s1 of [-1, 1]) veh("spring", `${q(bo * 7, 4)}`, O3(x + s1 * 1.15, 1.36, z + 0.86), 0, { s: 0.6 }); veh("wagon", "", O3(x, 1.86 - bo, z), 0, { roll: 0.02 * Math.sin(t * 9) }); const by = 1.84 + 0.16 * Math.abs(Math.sin(t * 7.5 + 0.7)); guy(31, DAME(3), "d3", x - 0.95, by, z + 0.1, bo > 0.07 ? "shock" : "laugh", [-0.2, 1.72, "open", -1.2], [0.3, 1.0], { free: "R", blob: false, sc: 0.9 }); guy(32, GENT(2), "g2", x + 0.62, by + 0.05 * Math.sin(t * 9), z + 0.1, "smile", [-0.1, 1.0 + 0.05 * Math.sin(t * 15), "fist", 0.2], [0.24, 1.04 + 0.05 * Math.sin(t * 15), "fist", 0.2], { blob: false, sc: 0.9, look: 0.8 }); trail(4, O3(x - 1.8, 0, z + 0.6), -0.9, 0.9, "226,206,180", 0.4, 0.8); people(40, -6, 0, 3, 1.2, 9); break; }
    case 17: { // rope tight, spring bent
      const v = 0.008 * Math.sin(f * 2.2); lift(v, y, 0, 0, { top: 7.1 }); const pt = f > 868; const [L, R] = hk(f, [[850, [150, 600], [450, 600]], [860, [150, 600], [420, 300]], [890, [130, 330], [440, 320]]]); mx(-0.5, y, 0.35, 0.95, { work: true, L, R, rp: "point", rd: -1.4, lp: f > 890 ? "point" : "fist", ld: f > 890 ? -1.5 : undefined, k: 17 }); guy(29, HAND(3), "h3", 0.55, y, 0.3, pt ? "shock" : "smile", f > 905 ? [-0.4, 1.35, "fist", -1.57] : go2(29.4, [-0.2, 1.1, "fist"], [-0.3, 1.66, "point", -1.4]), go2(30.0, go2(29.0, [0.2, 1.24, "fist", 2.7], [0.36, 1.6, "point", -1.3]), [0.12, 1.22, "fist", -2.4]), { look: -0.4, blob: false, sc: 0.95 }); guy(22, KID(0), "k0", 1.05, 0.8 + 0.14 * bump(29.8, 0.4) + 0.14 * bump(30.4, 0.4), 1.0, f > 880 ? "shock" : "grin", go2(29.2, [-0.3, 1.0], [-0.34, 1.75, "point", -1.8]), [0.3, 1.0], { free: "R", look: -0.7 }); veh("crate", "0.8", O3(1.05, 0.4, 0.9), 0.1); break; }
    case 18: { // the rope breaks: it springs open
      const c = 945; lift(0, y, 0, U, f >= c ? { cut: 5.0, f0: c, top: 7.1 } : { top: 7.1 }); chips(O3(0, 5.0, 0), c); const a = f >= c; mx(-0.5, y, 0.35, 0.95, { work: true, L: a ? [96, 380] : [150, 600], R: a ? [500, 370] : [430, 320], lp: a ? "open" : "fist", rp: a ? "open" : "point", rd: a ? undefined : -1.4, k: 18, hop: a ? 40 * bump(c / 30, 0.35) : 0 }); guy(29, HAND(3), "h3", 0.55, y + 0.1 * bump(c / 30 + 0.1, 0.35), 0.3, a ? "shock" : "nervous", a ? [-0.36, 1.6, "open"] : [-0.12, 1.2, "fist"], a ? [0.36, 1.6, "open"] : [0.12, 1.22, "fist"], { look: -0.3, blob: false, sc: 0.95 }); break; }
    case 19: { // teeth in the notches, on both sides
      lift(0, y, 0, 1, { cut: 5.0, f0: 945, top: 7.1 }); for (const [s1, a] of [[1, 981], [-1, 1018]] as const) { const n = f - a; if (n >= 0 && n < 10) for (let k = 0; k < 7; k++) { const an = (k / 7) * 6.283; card(out, "star", 160, 160, starD, O3(s1 * 1.3 + 0.045 * n * Math.cos(an), 3.32 + 0.045 * n * Math.sin(an), 0.35), 0.16, 0.16, { rot: an }); } } const [L, R] = hk(f, [[974, [160, 560], [430, 380]], [1016, [160, 560], [430, 380]], [1022, [96, 330], [504, 330]]]); mx(-0.42, y, 0.35, 0.95, { work: true, L, R, lp: "open", rp: "open", k: 19 }); const tap = f < 1016 ? Math.max(0, Math.sin((f - 974) * 0.36)) : 0; const J = guy(29, HAND(3), "h3", 0.62, y, 0.3, f > 1016 ? "laugh" : "grin", f > 1016 ? go2(34.7, [-0.36, 1.6, "open"], [-0.42, 1.2, "fist"]) : [-0.2, 1.05, "fist"], f > 1016 ? go2(34.4, [0.36, 1.62, "open"], [0.4, 1.7, "point", -1.1]) : [0.36 + 0.06 * tap, 1.72, "fist"], { look: f > 1016 ? -0.5 : 0.8, blob: false, sc: 0.95 }); if (f <= 1016) fx2("ham", 640, 320, hammerD, J(0.5 + 0.05 * tap, 1.95 + 0.05 * tap, 0.14), 0.46, { rot: 1.35 - 0.6 * tap }); guy(22, KID(0), "k0", 1.0, 0.8 + 0.12 * Math.abs(Math.sin(t * 7)), 0.8, "laugh", [-0.4, 1.6, "open"], [0.4, 1.6, "open"], { look: -0.6 }); if (f < 1010) glowAt(O3(1.15, 3.45, -0.5), 1.5); veh("crate", "0.8", O3(1.0, 0.4, 0.7), 0.1); break; }
    case 20: { // brilliant
      lift(0, y, 0, 0, { top: 7.1 }); const [L, R] = hk(f, [[1058, [150, 560], [450, 560]], [1064, [90, 340], [510, 340]]]); mx(0, y, 0.3, 1.0, { L, R, lp: "open", rp: "open", k: 20, hop: 26 * bump(1066 / 30, 0.35) }); confetti(26, 1.2, 2.4, 3.6, 4.6); people(60, -5.4, 0, 4, 1.3, 10); cat(1.75, 1.0, -1.2, 0.6, true, false, "#a89fc0"); break; }
    case 21: { // nobody
      lift(0, y, 0, 0, { top: 7.1 }); const [L, R] = hk(f, [[1083, [90, 340], [510, 340]], [1096, [120, 460], [480, 460]], [1108, [190, 620], [410, 620]]]); mx(0, y, 0.3, 1.0, { L, R, lp: "open", rp: "open", k: 21 }); cat(2.7, 1.0, -1.1, 0.75, true, false, "#a89fc0"); fx2("zz", 200, 200, zzzD, O3(3.0 + 0.08 * Math.sin(t * 3), 2.0 + 0.25 * ((t * 0.7) % 1), -1.1), 0.4); const x = f < 1106 ? -0.72 : -0.72 - 2.6 * glide01((f - 1106) / 26); guy(41, GENT(1), "g1", x, 0.04 * Math.abs(Math.sin(t * 9)) * (f > 1106 ? 1 : 0), 1.6, f < 1098 ? "stern" : "whistle", f < 1098 ? [-0.1, 1.24, "fist", -1.5] : [-0.3, 0.8], f < 1098 ? [0.3, 1.0] : [0.36, 1.35 + 0.12 * Math.sin(t * 16), "open"], { look: f < 1104 ? 0.8 : -0.8, facing: f < 1106 ? 1 : -1 }); people(60, -5.4, 0, 6, 1.5, 11); fx2("cob", 420, 420, cobD, O3(-3.7, 6.2, -3.4), 1.5, { rot: 0 }); break; }
    case 22: case 23: { // the road to the fair
      const x = id === 22 ? -0.7 + 0.42 * (t - 37.73) : 0.0 + 0.3 * Math.min(1.1, t - 39.47), stop = id === 23 && f > 1213, bo = stop ? 0 : 0.03 * Math.abs(Math.sin(t * 9)), z = 0, X = x - 1.5; veh("wagon", "", O3(X, 0.62 + bo, z), 0, { s: 0.62, roll: 0.01 * Math.sin(t * 9) }); for (const s1 of [-1, 1]) veh("wagon", "wheel", O3(X + s1 * 0.72, 0.42, z + 0.52), 0, { s: 0.66, roll: -x / 0.42 }); lift(X, 1.1 + bo, z, 0, { sc: 0.56, none: true }); const ph = q((t * 1.5) % 1, 24), [L, R] = stop ? hk(f, [[1213, [170, 560], [430, 560]], [1219, [110, 350], [490, 330]]]) : [[170, 560] as P2, [420 + 10 * Math.sin(t * 9), 520] as P2]; mx(x + 0.35, 0, 0.5, 1.0, { mode: stop ? "stand" : "walk", phase: ph, L, R, lp: stop ? "open" : "fist", rp: "open", k: id, lean: stop ? 0 : 9 }); if (!stop) span("hnd", 400, 40, (p) => { p.stroke([[10, 20], [390, 20]], 34, INKC); p.stroke([[10, 20], [390, 20]], 17, WOODC); }, O3(X + 0.95, 0.86 + bo, 0.62), O3(x + 0.08, 0.85, 0.72), 14, 386);
      if (id === 22) walker(41, KID(0), "k0", O3(X - 1.35, 0, 0.5), 1, 0.05, stop ? "grin" : "pained", stop ? 0 : 1.6); guy(42, DAME(0), "d0", id === 23 ? 1.5 : 3.2, 0, id === 23 ? -3.4 : -1.6, "smile", [-0.3, 1.0], [0.3, 1.0], { free: "LR", look: -0.7 }); guy(43, GENT(4), "g4", 2.55 - (id === 23 ? 0.3 : 0), 0, -1.9, "shock", [-0.3, 1.3, "point", -2.6], [0.3, 1.0], { free: "R", look: -0.7 }); for (let k = 0; k < 7; k++) { const s1 = k % 2 ? 1 : -1, zz = -4 - 2.1 * k - 0.8 * (t % 3); guy(44 + k, k % 2 ? DAME(k) : GENT(k), (k % 2 ? "d" : "g") + (k % 60), s1 * (0.8 + 0.5 * (k % 3)) + (id === 22 ? 1.1 : 0), 0.05 * Math.abs(Math.sin(t * 8 + k)), zz, "smile", [-0.3, 1.0], [0.34, 1.5, "open"], { free: "LR", look: s1 * -0.5 }); } pigeons(5, 2.9, 1.8, 39.6); break; }
    case 24: { // a giant palace made of glass
      const x = 0.45; veh("wagon", "", O3(x - 1.5, 0.62, 0), 0, { s: 0.62 }); for (const s1 of [-1, 1]) veh("wagon", "wheel", O3(x - 1.5 + s1 * 0.72, 0.42, 0.52), 0, { s: 0.66 }); lift(x - 1.5, 1.1, 0, 0, { sc: 0.56, none: true }); mx(x, 0, 0.5, 1.0, { L: [104, 350 + 10 * Math.sin(t * 7)], R: [496, 330 - 10 * Math.sin(t * 7)], lp: "open", rp: "open", k: 24 }); guy(41, KID(0), "k0", x - 2.6, 0.2 * Math.abs(Math.sin(t * 8)), 0.5, "laugh", [-0.4, 1.6, "open"], [0.4, 1.6, "open"]); for (let k = 0; k < 14; k++) { const s1 = k % 2 ? 1 : -1, zz = -2 - 1.6 * k - 0.9 * (t - 41); guy(44 + k, k % 2 ? DAME(k) : GENT(k), (k % 2 ? "d" : "g") + (k % 60), s1 * (0.9 + 0.55 * (k % 4)), 0.05 * Math.abs(Math.sin(t * 8 + k)), zz, k % 3 ? "smile" : "shock", [-0.3, 1.0], [0.34, 1.5, "open"], { free: "LR", look: s1 * -0.5 }); } for (const [k, fx1] of [-26, -7, 7, 26].entries()) { const w = q(16 * Math.sin(t * 9 + k), 0.25); fx2("flg" + w, 220, 300, flagD(w), O3(fx1 + 1.0, (Math.abs(fx1) < 10 ? 15 : 12.5) + 4.2, Math.abs(fx1) < 10 ? -23.4 : -25.8), 2.4); } pigeons(7, 3.0, 2.0, 41.7); break; }
    case 25: { // he climbs on, and up he goes
      lift(0, y, 0, 0); const on = glide01((f - 1294) / 13), px = lerp(-1.55, 0, on), py = f < 1307 ? 0.28 + 0.06 * Math.abs(Math.sin(t * 12)) : y; const [L, R] = hk(f, [[1293, [160, 520], [440, 520]], [1309, [150, 600], [456, 250]], [1322, [104, 350], [480, 330]]]); mx(px, py, 0.35, 1.05, { mode: f < 1307 ? "walk" : "stand", phase: q((t * 2) % 1, 24), L, R, lp: "open", hr: f > 1312 ? "hat" : undefined, hat: f <= 1312, k: 25 }); fans(HALL, 0.02, (a) => (a > 44.1 ? "cheer" : "watch")); fans(BALC, 4.76, () => "watch", { i0: 130 }); hall(); break; }
    case 26: { // high over the crowd
      lift(0, y, 0, 0); mx(0, y, 0.25, 1.05, { L: [96, 380 + 22 * Math.sin(t * 9)], R: [500, 330], lp: "open", hr: "hat", hat: false, k: 26, lean: 6 * Math.sin(t * 4) }); fans(HALL, 0.02, () => "cheer"); fans([[-3.2, 0.6, DAME(4), "d4"], [3.2, 0.8, GENT(3), "g3"], [-2.6, 2.9, GENT(2), "g2"], [2.4, 3.0, DAME(2), "d2"], [-1.0, 3.6, KID(1), "k1", 0.8], [0.8, 3.9, KID(2), "k2", 0.8]], 0.02, (a) => (a % 1 < 0.5 ? "cheer" : "watch"), { i0: 120 }); hall(2); break; }
    case 27: { // then came the axe
      const c = TT.CHOP[1], sw = swing(c); lift(0, y, 0, 0, f >= c ? { cut: 11.1, f0: c } : {}); axeman(sw, f < c - 6 ? "stern" : f < c + 4 ? "angry" : f < c + 20 ? "shock" : "nervous", f > c + 14 ? 0.2 : 0.6); chips(O3(0, 11.1, 0), c); hall(2); break; }
    case 28: { // it drops
      const n = f - TT.DROP; lift(0, y, 0, U, { cut: 11.1, f0: 1382 }); const a = n >= 0; mx(0, y, 0.25, 1.05, { L: a ? [92, 330 + 14 * Math.sin(t * 30)] : [170, 600], R: a ? [508, 330 - 14 * Math.sin(t * 30)] : [430, 600], lp: "open", rp: "open", hop: a ? 80 * bump(TT.DROP / 30, 0.4) : 0, k: 28 }); fans(BALC, 4.76, (tt) => (tt * 30 < TT.DROP - 8 ? "gasp" : "hide")); hall(); if (a) dust("dr", O3(0, y + 2.9, 0.3), TT.DROP / 30 + 0.12, 1.2, 0.6); break; }
    case 29: { // a few inches. and stopped.
      lift(0, y, 0, 1, { cut: 11.1, f0: 1382 }); const n = f - 1451; if (n < 9) for (const k of [0, 1, 2, 3, 4, 5]) { const an = k * 1.05; card(out, "star", 160, 160, starD, O3(1.3 + 0.05 * n * Math.cos(an), 8.38 + 0.05 * n * Math.sin(an), 0.35), 0.16, 0.16, { rot: an }); } const [L, R] = hk(f, [[1450, [150, 560], [450, 560]], [1468, [150, 540], [478, 262]], [1482, [104, 420], [478, 262]]]); mx(0.36, y + 0.12 * glide01((f - 1455) / 8), 0.3, 1.0, { L, R, rp: "point", rd: -0.9, k: 29, hat: false, lean: 14 * glide01((f - 1455) / 8) }); fans(BALC, 4.76, () => "peek", { i0: 130 }); crowd(3, 6.2, -11.6, 3.6, 0, 4.76); crowd(4, 9.4, -9, 4.6, -Math.PI / 2, 4.76); crowd(5, 9.4, -4, 4.6, -Math.PI / 2, 4.76); break; }
    case 30: { // one eye at a time
      lift(0, y, 0, 1, { cut: 11.1, f0: 1382 }); mx(0, y, 0.25, 1.05, { L: [180, 620], R: hk(f, [[1494, [420, 620], [420, 620]], [1512, [420, 620], [440, 250]]])[1], rp: "open", k: 30 }); fans(HALL, 0.02, (a) => (a < 50.1 ? "hide" : "peek")); fans([[-3.3, 1.2, GENT(3), "g3"], [3.4, 1.0, DAME(2), "d2"]], 0.02, (a) => (a < 50.1 ? "hide" : "peek"), { i0: 120 }); fans(BALC, 4.76, () => "peek", { i0: 130 }); hall(2); break; }
    case 31: { // "All safe, gentlemen. All safe."
      lift(0, y, 0, 1, { cut: 11.1, f0: 1382 }); const nod = (a: number) => 6 * bump(a / 30, 0.22); const [L, R] = hk(f, [[1534, [170, 600], [500, 330]], [1541, [110, 470], [512, 470]], [1560, [92, 420], [512, 480]], [1575, [130, 540], [512, 470]], [1590, [92, 380], [516, 330]]]); mx(0, y, 0.25, 1.05, { L, R, lp: "open", hr: "hat", hat: false, k: 31, lean: nod(1544) - nod(1562) + nod(1577) }); fans(BALC, 4.76, (a) => (a < 53.0 ? "peek" : "cheer")); hall(); break; }
    case 32: { // again: the rope goes, he could not care less
      const c = TT.CHOP[2]; lift(0, y, 0, U, f >= c ? { cut: 11.1, f0: c } : {}); const [L, R] = hk(f, [[1599, [150, 600], [500, 380]], [1604, [150, 600], [404, 430]], [1624, [96, 420], [504, 420]]]); mx(0, y, 0.25, 1.05, { L, R, lp: f < 1624 ? "fist" : "open", rp: "open", k: 32, hop: f >= c ? 30 * bump(c / 30, 0.35) : 0 }); fans(BALC, 4.76, (a) => (a * 30 < c + 6 ? "watch" : "cheer"), { i0: 130 }); hall(); break; }
    case 33: { // and again: the hall goes wild
      const c = TT.CHOP[3], a = f >= c; lift(0, y, 0, U, a ? { cut: 11.1, f0: c } : {}); axeman(swing(c), "laugh"); mx(0, y, 0.25, 1.05, { L: [96, 340 + 20 * Math.sin(t * 11)], R: [502, 320], lp: "open", hr: "hat", hat: false, k: 33, hop: a ? 40 * bump(c / 30, 0.4) : 0 }); fans(HALL, 0.02, () => "cheer"); fans([[-3.4, 1.4, DAME(4), "d4"], [3.4, 1.2, GENT(3), "g3"], [-3.0, 3.2, GENT(2), "g2"], [2.6, 3.4, DAME(2), "d2"]], 0.02, () => "cheer", { i0: 120 }); fans(BALC, 4.76, () => "cheer", { i0: 130 }); tossed(14, 0, 1.8, -2.5, 9, 1628 / 30); hall(2); break; }
    case 34: case 35: { // eight, then fifteen
      const two = id === 35; lift(0, y, 0, 0, { top: 7.1 }); const flip = f - 1703, k = two && flip >= 0 ? "15" : "8", sw = 0.04 * Math.sin(t * 3) + (two && flip > 0 ? 0.25 * Math.exp(-flip / 8) * Math.sin(flip * 0.8) : 0), sy2 = two && Math.abs(flip) < 4 ? Math.max(0.08, Math.abs(flip) / 4) : 1; veh("sold", k, O3(0.8, y + 1.95, 0.42), 0, { s: 0.72, sy: sy2, roll: sw }); const [L, R] = two ? hk(f, [[1692, [150, 560], [430, 560]], [1700, [150, 560], [450, 340]], [1712, [104, 350], [500, 330]]]) : hk(f, [[1652, [150, 560], [430, 540]], [1660, [190, 560], [470, 480]], [1674, [100, 350], [490, 330]]]); mx(two ? 0.05 : -0.45, y, 0.42, 1.0, { L, R, lp: "open", rp: "open", k: id, hop: two ? 22 * bump(1705 / 30, 0.35) : 0 });
      const B1: [number, number, Outfit, string][] = [[-1.3, 1.4, GENT(1), "g1"], [1.3, 1.3, GENT(2), "g2"], [-1.8, 0.4, DAME(1), "d1"], [1.85, 0.3, GENT(4), "g4"], [-1.9, -1.4, GENT(3), "g3"], [1.95, -1.5, DAME(4), "d4"]]; B1.slice(0, two ? 6 : 5).forEach(([x, z, of, key], n) => { const w = Math.sin(t * (10 + n) + n * 2), up1 = (beat(50 + n).n + n) % 3; const J = guy(50 + n, of, key, x * (two ? 1 + 1.5 * (1 - glide01((f - 1700 - 2 * n) / 13)) : 1), two ? 0.1 * Math.abs(Math.sin(t * 8 + n)) : 0, z, up1 ? "laugh" : "shock", up1 === 2 ? [-0.36, 1.6 + 0.05 * w, "open"] : [-0.24, 1.1, "fist"], [0.36, 1.62 + 0.07 * w, "fist"], { look: x > 0 ? -0.7 : 0.7 }); card(out, "cash", 220, 220, cashD, J(0.38, 1.8 + 0.07 * w, 0.14), 0.4, 0.4, { rot: 0.2 * w }); }); cat(two ? 2.7 : 2.7, 1.0, -1.1, 0.75, false, false, "#a89fc0"); if (two && flip > 0) confetti(24, 1.0, 2.4, 4, 4.4); break; }
    case 36: { // a store in New York
      const J0 = 0.012 * Math.sin(t * 20) * (f > 1760 ? 1 : 0); lift(0, y, 0, 0, { top: 7.1 }); riders(y, J0); const [L, R] = hk(f, [[1734, [170, 590], [440, 250]], [1760, [120, 420], [470, 420]], [1782, [150, 560], [460, 300]]]); mx(-1.35, 0, 1.6, 1.0, { L, R, lp: "open", rp: "open", k: 36 }); guy(61, DAME(4), "d4", 1.75, 0, 0.9, "shock", [-0.3, 1.3, "point", -2.6], [0.12, 1.3, "open", 2.6], { look: -0.8, facing: -1 }); guy(62, KID(2), "k2", 1.15, 0.16 * Math.abs(Math.sin(t * 9)), 1.7, "laugh", [-0.4, 1.5, "open"], [0.4, 1.5, "open"], { look: -0.8 }); guy(63, GENT(4), "g4", 2.85, 0, 0.4, "smile", [-0.3, 1.0], [0.3, 1.0], { free: "LR", look: -0.7 }); guy(64, DAME(1), "d1", -2.95, 0, 0.2, "smile", [-0.3, 1.0], [0.3, 1.0], { free: "LR", look: 0.7 }); break; }
    case 37: { // shoppers going up
      lift(0, y, 0, 0, { top: 7.1, roll: 0.006 * Math.sin(t * 17) }); riders(y, 0.01 * Math.sin(t * 20)); break; }
    case 38: { // years go by over the attic
      const Y4 = 4 * HOUSE.H, rich = t > 62.9, n = t - 62.9; if (!rich) { const J = guy(20, POET, "poet", -1.55, Y4, -0.55, t < 62.4 ? "nervous" : "shock", [-0.24, 1.12, "fist", -1.5], t < 62.4 ? [0.12, 1.1 + 0.03 * Math.sin(t * 30), "fist", 3.0] : [0.4, 1.55, "point", -0.8], { sc: 0.86, look: 0.5, blob: false }); card(out, "cnd" + (Math.floor(t * 9) % 2), 160, 280, candleD(Math.floor(t * 9) % 2), J(-0.24, 1.38, 0.14), 0.24, 0.42); for (let k = 0; k < 2; k++) { const u = (t * 1.2 + k * 0.5) % 1; fx2("dw", 60, 70, dropW, O3(0.2, Y4 + 2.6 - 2.1 * u * u, -0.95), 0.12); } } else { const w = Math.sin(t * 6); guy(71, GENT(2), "g2", -2.0 + 0.06 * w, Y4, -0.6, "laugh", [-0.3, 1.0, "fist"], [0.36, 1.5 + 0.06 * w, "open"], { sc: 0.86, look: 0.6, blob: false, roll: 0.05 * w }); guy(72, DAME(0), "d0", -0.95 + 0.06 * w, Y4, -0.6, "smile", [-0.34, 1.5 - 0.06 * w, "open"], [0.28, 1.1, "fist"], { sc: 0.84, look: -0.6, blob: false, roll: -0.05 * w }); }
      if (n > -0.3 && n < 0.6) for (const [x, k] of [[-1.7, 0], [-0.9, 1], [-0.2, 2]]) puff("rc" + k, O3(x, Y4 + 0.15, -0.35), 62.6 + 0.04 * k, 0.9); cat(rich ? -0.25 : -0.55, Y4 + (rich ? 0.0 : 0), -0.5, 0.62); climber(12, HAND(2), "h2", 33 + 1.4 * (t - 61.7), rich ? "smile" : "tired", [-0.42, 1.25, "fist", -0.4], [0.42, 1.25, "fist", 3.5], 0.8); break; }
    case 39: { // the penthouse
      const op = glide01((f - 1930) / 11) * 0.86, w = Math.sin(t * 7); if (op < 0.84) for (const s1 of [-1, 1]) veh("liftdoor", "", O3(s1 * (0.49 + op), 0, -5.12), 0); const gox = glide01((f - 1938) / 22); const [L, R] = hk(f, [[1927, [170, 590], [430, 590]], [1940, [120, 420], [460, 290]], [1956, [100, 360], [500, 340]]]); mx(0.0, 0.02, -5.0 + 1.5 * gox, 1.0, { L, R, lp: "open", hr: "hat", hat: false, k: 39, mode: gox > 0 && gox < 1 ? "walk" : "stand", phase: q((t * 1.8) % 1, 24) }); guy(81, MODL, "modl", 1.55, 0, -3.0, "laugh", [-0.36, 1.55 + 0.08 * w, "open"], [0.3, 1.3, "fist"], { look: -0.6, roll: 0.05 * w }); guy(82, MODG, "modg", -1.0, 0, -3.6, "grin", [-0.3, 1.0], [0.34, 1.6 + 0.05 * w, "fist"], { free: "L", look: -0.6, roll: -0.05 * w }); const J = guy(83, WAIT, "wait", -2.0, 0, -3.3, "smile", [-0.4, 1.5, "open", -1.5], [0.2, 1.0, "fist"], { free: "R", look: 0.6 }); card(out, "tray", 400, 210, trayD, J(-0.42, 1.76 + 0.02 * w, 0.14), 0.62, 0.33, { rot: 0.05 * w }); guy(85, MODL2, "modl2", 0.98, 0, -4.3, "laugh", [-0.4, 1.6 - 0.08 * w, "open"], [0.4, 1.6 + 0.08 * w, "open"], { roll: 0.07 * w }); cat(0.62, 0, 0.2, 0.72, false, true); break; }
  }
  return out;
};
