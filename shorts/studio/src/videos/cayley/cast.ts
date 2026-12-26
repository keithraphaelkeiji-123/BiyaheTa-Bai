// Cayley: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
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
import { drawMax, hatD, hk, MaxO, SITY, SOLE } from "./coachman";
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
import { RIM } from "./world_sets";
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
  const O3 = (x: number, y: number, z: number): V3 => at3(s.set, x, y, z);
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
  const BIZ: ((sd: number, w: number) => H2)[] = [(sd) => [sd * 0.3, 0.84, "fist", 1.57], (sd, w) => [sd * 0.09, 1.02 + 0.02 * w, "fist"], (sd, w) => [sd * (0.4 + 0.08 * w), 1.52, "open"], (sd, w) => [sd * (0.07 + 0.02 * w), 1.24, "fist", -1.57], (sd, w) => [sd * 0.42, 1.12 + 0.04 * w, "open"], (sd) => [sd * 0.25, 0.92, "fist", 1.57]];
  const biz = (i: number, sd: number, h: H2): H2 => { const { n, u, d } = beat(i + (sd > 0 ? 0 : 50)), k = hh(n, i * 5 + sd + 2); if (k < 0.2) return h; const b = BIZ[Math.floor(((k - 0.2) / 0.8) * 5.99)](sd, Math.sin(t * 15)), on = 1 - Math.exp(-14 * u) * Math.cos(u * 11), off = glide01((u - d + 0.22) / 0.22), a = on * (1 - off); return [lerp(h[0], b[0], a), lerp(h[1], b[1], a), a > 0.4 ? b[2] : h[2], a > 0.4 ? b[3] : h[3]]; };
  const guy = (i: number, o: Outfit, key: string, x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: { /** hands with nothing to do or hold: they find something */ free?: "L" | "R" | "LR"; sc?: number; look?: number; facing?: -1 | 0 | 1; tilt?: number; roll?: number; fo?: Partial<FrontOpts>; blob?: boolean; dn?: number; amp?: number; cut?: number } = {}) => {
    const hop = g.free && beat(i).n % 2 ? 0.07 * bump(t - beat(i).u, 0.26) : 0, sc = g.sc ?? 1, at = O3(x + (g.free ? 0.03 * Math.sin(t * 2.3 + i) : 0), y + hop, z), am = g.amp ?? 1, zz = e === "sleep", { n, u } = beat(i), pop = zz ? 0 : Math.exp(-7 * u) * Math.sin(u * 20), roll = (g.roll ?? 0) + am * (0.036 * Math.sin(t * 2.3 + i * 2.1) + 0.02 * pop * (n % 2 ? 1 : -1)), sy = 1 + 0.02 * Math.sin(t * 3.4 + i * 1.7) - 0.05 * am * pop;
    if (g.free?.includes("L")) L = biz(i, -1, L); if (g.free?.includes("R")) R = biz(i, 1, R); e = mood(i, e);
    const wander = q(0.55 * Math.sin(Math.floor(t * 0.9 + i * 0.61) * 2.7 + i), 8);
    P(500 + i, o, key, at, { mode: "stand", expr: e, noArms: true, look: g.look !== undefined && hh(n, i + 60) < 0.7 ? g.look : wander, facing: g.facing ?? 0, headTilt: q((g.tilt ?? 0) + am * (6 * Math.sin(t * 2.6 + i * 1.3) + 5 * pop), 3), ...g.fo }, { scale: sc, roll, sy, blob: g.blob ?? true, cut: g.cut });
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
  const say = (a: number, r = 9) => a * Math.sin(t * r);
  const clouds = (n: number, y0: number, sp: number, w: number, x = 0, z = -14, c = 1) => { for (let k = 0; k < n; k++) { const u = (((t * sp * (0.7 + 0.5 * hh(k, 4)) + hh(k, 5)) % 1) + 1) % 1; card(out, `cl${k % 3}`, 560, 260, cloudD(k % 3), O3(x + (0.5 - u) * 34 * c, y0 + 7 * (hh(k, 6) - 0.5), z - 5 * hh(k, 7)), w * (0.6 + 0.8 * hh(k, 8)), w * 0.464 * (0.6 + 0.8 * hh(k, 8)), { soft: true }); } };
  const prints = (at: V3, w: number) => dust("pr", at, t, w);
  const stars = (at: V3, w = 0.34) => { for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; card(out, "star", 160, 160, starD, [at[0] + w * Math.cos(a), at[1] + 0.09 * Math.sin(a), at[2] + 0.12 * Math.sin(a)], 0.17, 0.17); } };
  const cat = (x: number, y: number, z: number, w = 0.7, zz = false, shades = false, c?: string) => { const k = Math.floor(t * 9) % 8, bl = !zz && Math.floor(t * 9) % 23 < 2 ? 5 : k; fx2(`cat${bl}${zz}${shades}${c}`, 420, 380, catD(bl, zz, shades, c), O3(x, y + w * 0.43 * (zz ? 0.95 + 0.04 * Math.sin(t * 2.4) : 1), z), w); };
  // ---- crowds: every person has a job of their own and changes it during the shot ----
  type Fan = [number, number, Outfit, string, number?];
  /** m = what the crowd is doing: watch (points, nudges, hats), gasp (hands to the face), hide (eyes covered), peek, cheer (jumping, hats in the air). `s0` = when this mood began, each reacts a few frames after the neighbour */
  const fans = (L: Fan[], y: number, m: (tt: number) => "watch" | "gasp" | "hide" | "peek" | "cheer", o: { look?: number; i0?: number; sc?: number } = {}) => L.forEach(([x, z, of, key, sc], n) => { const i = (o.i0 ?? 100) + n, late = 0.05 + 0.22 * hh(i, 71), mm = m(t - late), { n: bn, u } = beat(i), alt = (bn + n) % 4, hop = mm === "cheer" ? 0.17 * Math.abs(Math.sin(t * (7 + 2 * hh(i, 5)) + i)) : mm === "gasp" ? 0.05 * bump(u, 0.3) : 0, w = Math.sin(t * 13 + i);
    const P0: Record<string, [Expr, H2, H2]> = { watch: [alt === 1 ? "grin" : alt === 2 ? "shock" : "smile", alt === 0 ? [-0.36, 1.62 + 0.03 * w, "point", -1.9] : alt === 1 ? [-0.16, 1.2, "fist", -1.4] : HANG(-1), alt === 3 ? [0.42, 1.58 + 0.05 * w, "open"] : alt === 2 ? [0.12, 1.22, "open", 2.6] : alt === 0 ? [0.44, 1.12 + 0.05 * w, "fist"] : [0.3, 1.64, "fist", -2.2]], gasp: ["shock", [-0.2, 1.42 + 0.02 * w, "open", -1.3], [0.2, 1.42 - 0.02 * w, "open", -1.8]], hide: i % 4 === 1 ? ["shock", [-0.22, 1.36 + 0.02 * w, "open", -1.3], [0.22, 1.36, "open", -1.8]] : i % 4 === 3 ? ["nervous", [-0.27, 1.6 - 0.03 * w, "fist", -1.2], [0.27, 1.6 - 0.03 * w, "fist", -1.9]] : [alt % 2 ? "nervous" : "shock", [-0.1, 1.54, "open", -0.5], [0.1, 1.54, "open", -2.6]], peek: i % 4 === 1 ? ["smile", [-0.36, 1.1, "fist"], [0.4, 1.5 + 0.05 * w, "point", -1.4]] : i % 4 === 3 ? ["grin", [-0.3, 0.95], [0.3, 1.66 + 0.04 * w, "fist", -2.2]] : ["nervous", [-0.1, 1.54 - 0.1 * bump(u, 0.5), "open", -0.5], [0.17 + 0.1 * bump(u, 0.6), 1.44, "open", -2.2]], cheer: i % 4 === 1 ? ["laugh", [-0.08 - 0.08 * w, 1.24, "open", 0], [0.08 + 0.08 * w, 1.24, "open", 3.1]] : i % 4 === 2 ? ["grin", [-0.28, 0.92, "fist"], [0.4, 1.7 + 0.08 * w, "fist"]] : [alt % 2 ? "laugh" : "grin", [-0.38 - 0.05 * w, 1.72 + 0.06 * w, alt === 2 ? "fist" : "open"], [0.38 + 0.05 * w, 1.72 - 0.06 * w, alt === 1 ? "fist" : "open"]] }; const [e, L0, R0] = P0[mm];
    const g0 = go2(0, L0, L0), J = guy(i, of, key, x, y + hop, z, e, g0, R0, { look: (x > 0 ? -0.7 : 0.7) * (o.look ?? 1), sc, blob: y < 0.4 && hop < 0.05, roll: mm === "cheer" ? 0.05 * w : mm === "hide" ? 0.06 * (x > 0 ? 1 : -1) : 0 }); if (mm === "cheer" && alt === 1 && i % 4 !== 1) card(out, "hatw", 240, 160, hat1D("#372c52"), J(0.4 + 0.05 * w, 1.95 - 0.06 * w, 0.14), 0.42, 0.28, { rot: 0.4 * w }); if (mm === "cheer" && alt === 3 && i % 4 !== 1) { const fk = q(16 * Math.sin(t * 12 + i), 0.25); card(out, "flg" + fk, 220, 300, flagD(fk), J(0.46 + 0.05 * w, 1.98, 0.13), 0.42, 0.57); } });
  const tossed = (n: number, x: number, y: number, z: number, w: number, t0: number) => { for (let k = 0; k < n; k++) { const u = (t - t0 - 0.05 * k) / 1.5; if (u > 0 && u < 1) fx2("hatT" + (k % 2), 240, 160, hat1D(["#372c52", "#a4532c"][k % 2]), O3(x + (hh(k, 1) - 0.5) * w, y + 4.6 * u * (1 - u) * (1.6 + hh(k, 2)), z - 2 * hh(k, 4)), 0.5, { rot: t * 7 + k }); } };
  const people = (i0: number, z: number, y0: number, n: number, sp: number, w = 12) => { for (let k = 0; k < n; k++) { const d = k % 2 ? 1 : -1, u = (((t * sp * (0.8 + 0.4 * hh(k, i0)) + hh(k, i0 + 1) * w) % w) + w) % w; walker(i0 + k, k % 3 ? GENT(k + i0) : DAME(k + i0), (k % 3 ? "g" : "d") + ((k + i0) % 20), O3(d * (u - w / 2), y0, z - 0.7 * k), d, 0.02, k % 2 ? "whistle" : "smile"); } };
  // ---- the people and things of this story ----
  const { WX, HIT, flyAt, onFly, dale } = TT, Y = -TT.DROP;
  const CAY = O({ cut: "coat", shirt: "#fff3de", tie: "#d9352c", jacket: "#3f8f6a", pants: "#6e3426", hat: "vanb", hair: "#ffffff", skin: SK[0] });
  const BUT = O({ cut: "suit", shirt: "#fff3de", tie: "#1e1226", jacket: "#4e4372", pants: "#372c52", hat: "hair", hair: "#a89fc0", skin: SK[1] }), MAID = O({ jacket: "#4f62a8", dress: "#4f62a8", pants: "#fff3de", hat: "mobcap", cap: "#ffc81a", hair: "#d9803c", belt: "#fff3de", buttons: "#fff3de", skin: SK[3] });
  const GROOM = O({ cut: "vest", shirt: "#fff3de", jacket: "#a4532c", tie: "#ffc81a", pants: "#4e4372", hat: "cap", cap: "#4f62a8", hair: "#1e1226", moustache: "#1e1226", skin: SK[2] }), COOK = O({ cut: "braces", shirt: "#ffffff", jacket: "#fff3de", tie: "#d9352c", pants: "#7a7098", hat: "hair", hair: "#c4501f", moustache: "#c4501f", skin: SK[0], build: "stout" });
  const GIRL = O({ jacket: "#ffc81a", dress: "#ffc81a", pants: "#fff3de", hat: "braids", cap: "#d9352c", hair: "#6e3426", skin: SK[0], buttons: "#fff3de", build: "kid" }), BOY = O({ cut: "vest", shirt: "#fff3de", jacket: "#3f8f6a", pants: "#6e3426", hat: "cap", cap: "#a4532c", hair: "#d9803c", skin: SK[1], build: "kid" });
  type G = Parameters<typeof guy>[9];
  const cay = (x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: G = {}) => guy(1, CAY, "cay", x, y, z, e, L, R, g), but = (x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: G = {}) => guy(2, BUT, "but", x, y, z, e, L, R, g), maid = (x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: G = {}) => guy(3, MAID, "maid", x, y, z, e, L, R, g), groom = (x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: G = {}) => guy(4, GROOM, "grm", x, y, z, e, L, R, g), cook = (x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: G = {}) => guy(5, COOK, "cook", x, y, z, e, L, R, g);
  const girl = (x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: G = {}) => guy(6, GIRL, "girl", x, y, z, e, L, R, { sc: 0.9, ...g }), boy = (x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: G = {}) => guy(7, BOY, "boy", x, y, z, e, L, R, { sc: 0.9, ...g });
  const w9 = Math.sin(t * 9), w14 = Math.sin(t * 14), fl = (r: number, i = 0) => Math.abs(Math.sin(t * r + i));
  const gulls = (n: number, x: number, y: number, z: number, w = 0.7, sp = 0.9) => { for (let k = 0; k < n; k++) { const u = t * sp * (0.7 + 0.5 * hh(k, 1)) + k * 2.1, X = x + (((u + hh(k, 2) * 9) % 9) - 4.5) * 1.1, m = Math.floor(t * 9 + k * 1.3) % 4; card(out, `gu${m}`, 420, 260, gullD(m), O3(X, y + 0.9 * (hh(k, 3) - 0.5) + 0.2 * Math.sin(u * 2), z - 1.4 * k), w, w * 0.62); } };
  const sheep = (i: number, x: number, y: number, z: number, o: { w?: number; run?: number; wow?: boolean; look?: number; flip?: boolean; hop?: number } = {}) => { const w = o.w ?? 1.15, ph = o.run ? q((t * o.run) % 1, 12) : 0, lk = q(o.look ?? 0.8 * Math.sin(Math.floor(t * 1.1 + i) * 2.2), 4), ch = q(Math.sin(t * 9 + i), 2); fx2(`shp${ph}${lk}${ch}${!!o.wow}${!!o.flip}`, 560, 460, (p) => { if (o.flip) { p.g.translate(560, 0); p.g.scale(-1, 1); } sheepD(ph, lk, ch, !!o.wow)(p); }, O3(x, y + (o.hop ?? 0) + w * 0.4 * (1 + 0.02 * Math.sin(t * 3 + i)), z), w); blob(out, ...O3(x, y, z), 0.95); };
  const horseAt = (x: number, y: number, z: number, sc: number, o: { dir?: number; rate?: number; a?: number; coat?: string; wow?: boolean; rot?: number; ride?: boolean } = {}) => { const ph = o.rate ? PH(t, o.rate, 16) : q(0.02 * Math.sin(t * 2.5), 60), k = `hs${ph}${o.dir ?? 1}${o.a}${o.coat}${!!o.wow}${!!o.ride}`; fx2(k, 860, 660, (p) => { if (o.dir === -1) { p.g.translate(860, 0); p.g.scale(-1, 1); } p.g.translate(10, 6); horse(o.coat ?? "#c98a5c", "#6e3426", ph, o.a, o.wow, o.ride)(p); }, O3(x, y + 1.06 * sc, z), 2.8 * sc, { rot: o.rot }); blob(out, ...O3(x - 0.3, y, z), 1.9 * sc); };
  /** a rope that hangs: sag 0 = tight */
  const rope = (key: string, A: V3, B: V3, sag = 0, thick = 0.1) => { const s0 = q(sag, 40), w = Math.max(3, Math.round((thick * 780) / Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]))); span(`rp${key}${s0}${w}`, 1600, 420, (p) => { const P: P2[] = []; for (let i = 0; i <= 30; i++) { const u = i / 30; P.push([20 + 1560 * u, 60 + 4 * u * (1 - u) * 330 * s0]); } p.stroke(P, w * 2, INKC); p.stroke(P, w * 1.1, "#e0b070"); if (w > 7) for (let x = 0.01; x < 0.99; x += (w * 2.4) / 1560) { const y = 60 + 4 * x * (1 - x) * 330 * s0; p.stroke([[20 + 1560 * x, y - w * 0.5], [20 + 1560 * x + w * 0.8, y + w * 0.5]], w * 0.22, "#a4532c"); } }, A, B, 20, 1580, 0, 60); };
  const mach = (id0 = id) => { const k = flyAt(id0, f), wr = id0 > 29 || (id0 === 29 && f >= HIT); veh(wr ? "wreck" : "glider", "", O3(k.x, k.y, k.z), k.yaw, { roll: k.p, pitch: k.bank }); return k; };
  /** the coachman INSIDE the boat: only head, shoulders and hands come over the rim. grip = which hands hold the rim */
  const rider = (k: ReturnType<typeof flyAt>, o: Partial<MaxO> & { grip?: string; down?: number } = {}) => { const S = onFly(k, 0, 0.55 - (o.down ?? 0)), g = o.grip ?? "LR", yR = 728 - (RIM - 0.55 + (o.down ?? 0)) / 0.00216 - 2, J = mx(S[0], S[1], S[2], 1, { L: [168, yR], R: [432, yR], ...o, mode: "sit", noLegs: true, k: id }, k.p * 0.8);
    for (const sd of [-1, 1]) if (g.includes(sd < 0 ? "L" : "R")) { const cy = Math.cos(k.yaw), z = 0.53, x = (sd * 0.3 - z * Math.sin(k.yaw)) / cy; card(out, "grip" + sd, 200, 160, (p) => { for (const pass of [0, 1]) for (let i = 0; i < 4; i++) p.stroke([[46 + i * 34, 36], [44 + i * 34, 104 - 8 * Math.abs(i - 1.5)]], pass ? 26 : 48, pass ? SK[0] : INKC); for (let i = 0; i < 3; i++) p.stroke([[62 + i * 34, 40], [61 + i * 34, 96]], 7); }, O3(...onFly(k, x, RIM + 0.015, z)), 0.27, 0.216, { rot: k.p }); }
    return J; };
  const feathers = (n: number, x: number, y0: number, y1: number, z: number, w: number, life = 1.6) => { for (let k = 0; k < n; k++) { const u = (((t / life + hh(k, 31)) % 1) + 1) % 1; card(out, "fth", 160, 90, featherD, O3(x + (hh(k, 32) - 0.5) * w + 0.25 * Math.sin(t * 5 + k), lerp(y0, y1, u), z + hh(k, 33)), 0.24, 0.135, { rot: 0.9 * Math.sin(t * 4 + k * 2) }); } };
  /** a man with feather wings tied to his arms; a = wing angle */
  const flapper = (i: number, of: Outfit, key: string, x: number, y: number, z: number, e: Expr, a: number, g: G = {}) => { const h = (sd: number): H2 => [sd * 0.62 * Math.cos(a), 1.14 + 0.62 * Math.sin(a), "fist", sd > 0 ? -a : Math.PI + a], J = guy(i, of, key, x, y, z, e, h(-1), h(1), { blob: false, ...g }); for (const sd of [-1, 1]) span(`wng${sd}${i % 3}`, 600, 420, wingD(sd < 0, ["#fff3de", "#a9d0fa", "#ffc81a"][i % 3]), J(sd * 0.12, 1.1, -0.03), J(sd * 1.42 * Math.cos(a), 1.1 + 1.42 * Math.sin(a), -0.03), 24, 570, 0, sd < 0 ? 345 : 75); return J; };
  /** a long upright drawing (cw wide, ch long) stretched from A (its top) to B */
  const stick = (key: string, cw: number, ch: number, d: (p: Pen) => void, A: V3, B: V3) => span(key, ch, cw, (p) => { p.g.translate(0, cw); p.g.rotate(-Math.PI / 2); d(p); }, A, B, 20, ch - 20);
  const hammer = (at: V3, r: number, w = 0.46) => fx2("ham", 640, 320, hammerD, [at[0] + w * 0.33 * Math.cos(r), at[1] + w * 0.33 * Math.sin(r), at[2] + 0.02], w, { rot: r });
  const FLY3: [Outfit, string][] = [[GENT(0), "g0"], [HAND(1), "h1"], [GENT(3), "g3"]];
  const cane = (J: ReturnType<typeof guy>, dx: number, dy: number) => stick("cane", 60, 500, (p) => { p.stroke([[30, 30], [30, 470]], 32, INKC); p.stroke([[30, 34], [30, 466]], 15, "#6e3426"); p.ell(30, 34, 24, 24, "#ffc81a", 9); }, J(dx, dy, 0.13), J(dx + 0.05, 0.02, 0.13));
  const model = (at: V3, w: number, rot = 0, flip = false) => fx2("mdl" + flip, 600, 340, (p) => { if (flip) { p.g.translate(600, 0); p.g.scale(-1, 1); } modelD(p); }, at, w, { rot });
  const hatFly = (x: number, y: number, z: number, t0: number, vx = 0.5) => { const u = t - t0; if (u > 0 && u < 1.1) fx2("hatF", 240, 160, hat1D("#372c52"), O3(x + vx * u, y + 2.6 * u - 2.6 * u * u, z), 0.6, { rot: -u * 9 }); };
  switch (id) {
    case 1: { // stuffed into the machine, whether he likes it or not
      const k = mach(), pu = Math.max(bump(0.1, 0.3), bump(0.5, 0.3), bump(0.93, 0.26)); rider(k, { grip: f > 26 ? "LR" : "L", R: f > 26 ? undefined as never : [500, 340 + 40 * pu], rp: f > 26 ? "fist" : "open", down: 0.07 * pu, ...(f > 26 ? { R: [432, 462] as [number, number] } : {}) });
      veh("crate", "", O3(-1.0, 0, -0.75), 0, { sy: 0.525 }); cay(-1.0, 0.42, -0.75, pu > 0.5 ? "stern" : "grin", [0.5, 1.28 - 0.1 * pu, "open", 0], [0.72, 1.66 - 0.14 * pu, "open", -0.4], { look: 0.8, facing: 1, roll: -0.1 - 0.08 * pu, dn: 0.5 }); groom(0.82, 0.06 * pu, -0.75, "pained", [-0.4, 1.34 - 0.08 * pu, "fist", 3.0], [-0.2, 1.1 - 0.05 * pu, "fist", 3.1], { look: -0.8, facing: -1, roll: 0.12 + 0.05 * pu, dn: 0.4 }); sheep(1, 1.5, 0, -3, { look: -1 }); gulls(2, 0, 3.4, -9, 0.9); break; }
    case 2: { // the machine, whole
      const k = mach(), sw = t - 1.27; rider(k, { lean: 5 * w9 }); cay(-1.7, 0, 1.5, "proud", [-0.42, 1.12, "fist"], go2(1.5, [0.2, 1.1, "fist"], [0.52, 1.5 + 0.03 * w9, "open", -0.5], 0.3), { look: 0.7, facing: 1 }); groom(1.95, 0, 1.75, "nervous", [-0.4, 1.06 + 0.02 * w14, "fist", 3.1], [0.3, 1.5, "fist", -2.4], { look: -0.7, facing: -1, free: "R" }); girl(-0.75, 0.16 * fl(8), -1.9, "laugh", [-0.34, 1.6, "open"], [0.34, 1.6 + 0.05 * w14, "open"], { blob: false }); maid(1.7, 0, -2.4, "shock", [-0.18, 1.42, "open", -1.3], [0.18, 1.42, "open", -1.8], { look: -0.5 }); void sw; sheep(2, 3.4, 0, -4, { flip: true }); gulls(3, 0, 4.6, -12, 1.0); break; }
    case 3: { // off the hill
      const k = mach(), run = Math.min(4.0, k.x - 2.9), on = run < 3.95; rider(k, { grip: k.x > 9 ? "L" : "LR", ...(k.x > 9 ? { R: [500, 330 + 14 * w14] as [number, number], rp: "open" as Pose } : {}) }); cay(run, dale(run, 0) + (on ? 0.12 * fl(15) : 0.2 * fl(7)), -0.3, on ? "grin" : "laugh", on ? [0.1, 1.2, "fist", 0] : [-0.36, 1.7 + 0.05 * w14, "open"], on ? [0.5, 1.15, "fist", 0] : [0.36, 1.75 - 0.05 * w14, "open"], { look: 0.8, facing: 1, roll: on ? -0.22 + 0.06 * w14 : 0 });
      const gx = Math.min(4.9, k.x - 2.4); groom(gx, dale(gx, 0) + (gx > 4.8 ? 0 : 0.1 * fl(15, 1)), 0.75, gx > 4.8 ? "shock" : "pained", [0.1, 1.1, "fist", 0], [0.5, gx > 4.8 ? 1.5 : 1.1, gx > 4.8 ? "open" : "fist", 0], { look: 0.8, facing: 1, roll: gx > 4.8 ? -0.1 : -0.26 }); if (f > 84 && k.x < 9) trail(5, O3(k.x - 1.6, dale(k.x - 1.6, 0), 0.4), -1.8, 0.8, "226,206,180"); for (const i of [0, 1, 2]) { const x = 12 + i * 3.1 + 1.2 * clamp01((f - 100) / 30); sheep(i, x, dale(x, -2.2 - i), -2.2 - i, { wow: f > 92, run: f > 92 ? 2.4 : 0, flip: true, look: -1 }); } gulls(4, k.x + 2, 4.2, -8, 1.0, 1.5); break; }
    case 4: { // the year
      const dn = glide01((t - 5.45) / 0.35), J = but(-5.75, 0, 0, dn > 0.5 ? "shock" : "neutral", [-0.44, 1.24 - 0.4 * dn, "fist", -0.4], [0.44, 1.24 - 0.4 * dn, "fist", -2.7], { look: 0, amp: 0.6 }); card(out, "ppr", 600, 640, paperD, J(0, 1.36 - 0.42 * dn, 0.24), 0.98, 1.05, { rot: 0.02 * Math.sin(t * 5) }); const sw = Math.sin(t * 7); const Jm = maid(-4.45, 0, -1.2, "whistle", [-0.1 + 0.14 * sw, 1.1, "fist", 1.5], [0.14 + 0.14 * sw, 0.92, "fist", 1.5], { look: -0.6, roll: 0.05 * sw }); stick("brm", 100, 600, (p) => { p.stroke([[50, 20], [50, 440]], 28, INKC); p.stroke([[50, 22], [50, 440]], 13, "#c98a5c"); p.poly([[24, 430], [76, 430], [96, 580], [4, 580]], "#ffc81a", 13); }, Jm(-0.13 + 0.14 * sw, 1.3, 0.13), Jm(0.34 + 0.4 * sw, 0.02, 0.13)); const bx = -7.4 + 2.2 * clamp01((t - 5) / 1.6); boy(bx, 0.12 * fl(12), -2.4, "laugh", [-0.3, 1.5, "open"], [0.4, 1.4, "open"], { look: 0.8, roll: -0.12, blob: false }); pigeons(5, -5.4, -2.6, 5.3); gulls(2, -5, 6.0, -20, 1.4); break; }
    case 5: { // an empty chair
      const J = cay(-1.18, 0, -1.2, f > 222 ? "nervous" : "neutral", f > 226 ? go2(7.5, [-0.24, 0.95, "fist"], [-0.46, 1.32, "open"]) : [-0.24, 0.95, "fist"], f > 226 ? go2(7.5, [0.2, 1.56, "fist", -2.4], [0.46, 1.32 + 0.03 * w9, "open"]) : [0.26, 1.62, "fist", -2.3], { look: 0.8, facing: 1, tilt: f > 226 ? 8 : 0 }); void J; veh("chair", "", O3(0, 0, -1.5), 0.12 * Math.sin(t * 2), { s: 1.05 }); wall("sgn", 600, 270, signD("PILOTS"), O3(0, 2.62 + 0.01 * w9, -1.6), 1.35, { rot: 0.03 * Math.sin(t * 3) }); fx2("cob", 400, 400, cobD, O3(-0.2, 1.42, -1.7), 0.55); const cj = clamp01((t - 6.7) / 0.35); cat(lerp(1.0, 0.02, cj), lerp(0, 0.72, cj) + 0.5 * Math.sin(cj * Math.PI), -1.42, 0.72, f > 236); const wg = Math.sin(t * 16); maid(-0.1 + 0.9 * clamp01((t - 6.6) / 0.7), 0, -2.3, "whistle", [-0.3, 1.0], [0.36 + 0.06 * wg, 1.3 + 0.05 * wg, "fist", -0.6], { look: -0.5 }); const Jb = but(1.3, 0, -1.3, f > 226 ? "tired" : "stern", [-0.16, 1.16, "fist", -2.6], [0.24, 1.0, "fist"], { look: -0.7, facing: -1, free: "R" }); card(out, "wtch", 90, 90, (p) => { p.ell(45, 45, 36, 36, "#ffc81a", 9); p.ell(45, 45, 22, 22, "#ffffff", 4); p.stroke([[45, 45], [45, 28]], 5); p.stroke([[45, 45], [58, 45]], 5); }, Jb(-0.18, 1.28, 0.16), 0.17, 0.17); motes(8, O3(0, 0, 0)[0], 1.8, -0.8, 3); break; }
    case 6: { // rich, old, and very pleased with an idea
      const e = f > 322 && f < 334 ? "proud" : f >= 334 ? "nervous" : "smile", wob = f >= 334 ? 0.03 * Math.sin(t * 34) : 0, J = cay(0, 0, -0.6, e, go2(9.55, [-0.3, 0.98, "fist", 1.4], [-0.42, 1.0 + wob, "fist", 1.4]), f < 318 ? [0.38, 1.56 + 0.05 * w9, "open"] : go2(10.7, [0.16, 1.14, "fist", 2.8], [0.44, 1.3, "open", -0.4]), { look: 0.1, roll: wob }); cane(J, -0.3 - 0.12 * clamp01((t - 9.55) * 4), 1.0); if (f > 321 && f < 341) for (let k = 0; k < 7; k++) { const u = t - 10.72 - 0.03 * k; if (u > 0) card(out, "coin", 80, 80, (p) => { p.ell(40, 40, 32, 32, "#ffc81a", 9); p.ell(40, 40, 16, 16, "#fff3de", 0); }, J(0.45 + (hh(k, 1) - 0.2) * 0.7 * u * 2, 1.4 + 2.2 * u - 3.4 * u * u, 0.2), 0.13, 0.13); }
      const Jb = but(-0.86, 0, -1.0, f > 320 ? "shock" : "stern", [-0.3, 1.66 + 0.01 * w9, "open", -1.57], f < 322 ? [0.26, 1.0] : go2(10.75, [0.26, 1.0], [0.3, 1.34 + 0.03 * w14, "open"]), { look: f > 320 ? -0.6 : 0.8, facing: 1, free: f < 322 ? "R" : undefined, roll: 0.05 * w9 }); fx2("tray", 400, 210, trayD, Jb(-0.3, 1.9, 0.14), 0.62, { rot: 0.1 * Math.sin(t * 6) }); const Jm = maid(0.92, 0, -1.1, "smile", [-0.28, 1.5, "fist", -1.57], [0.26, 1.0], { look: -0.7, facing: -1, free: "R" }); fx2("psol", 500, 500, (p) => { p.stroke([[250, 60], [250, 480]], 24, INKC); p.stroke([[250, 60], [250, 476]], 10, "#c98a5c"); p.poly([[20, 210], ...Array.from({ length: 21 }, (_, i): P2 => [250 - 230 * Math.cos((i / 20) * Math.PI), 210 - 180 * Math.sin((i / 20) * Math.PI)]), [480, 210], [404, 186], [327, 210], [250, 186], [173, 210], [96, 186]], "#ffc81a", 15); for (const x of [173, 327]) p.stroke([[250, 34], [x, 206]], 7); }, Jm(-0.34, 1.98, 0.05), 1.15, { rot: 0.08 + 0.03 * w9 });
      veh("coach", "", O3(4.6, 0, -3.4)); mx(5.5, 1.66, -3.3, 1, { mode: "sit", L: [230, 560 + 10 * w9], R: [380, 560 - 10 * w9], k: 6 }); horseAt(8.3, 0, -3.2, 1.1); girl(-3.2 + 1.2 * clamp01((t - 8.7) / 1.4), 0.12 * fl(10), -3.2, "laugh", [-0.34, 1.4, "open"], [0.34, 1.5, "open"], { blob: false, look: 0.7 }); pigeons(6, 1.2, -2.6, 8.9); gulls(2, -2, 8, -30, 1.6); break; }
    case 7: { // the idea, swooping over his head
      const a = t * 4.2, hx = 0.46 + 0.14 * Math.sin(a), hy = 1.74 + 0.1 * Math.cos(a * 1.4), J = cay(0, 0, -0.6, "grin", f < 372 ? [-0.4, 1.3 + 0.06 * w9, "open"] : go2(12.42, [-0.4, 1.3, "open"], [-0.27, 0.9, "fist"]), [hx, hy, "fist", -1.2], { look: q(0.7 + 0.3 * Math.sin(a), 6), roll: -0.1 * Math.sin(a) }); model(J(hx + 0.02, hy + 0.24, 0.2), 1.05, 0.24 * Math.cos(a) + 0.06); const lg = fl(11); but(0.98, 0, -1.55, f > 368 ? "laugh" : "stern", f > 368 ? [-0.1, 1.0 + 0.02 * lg, "fist", 0.2] : [-0.13, 1.0, "fist", 0.1], f > 368 ? go2(12.3, [0.13, 1.02, "fist", 3], [-0.36, 1.5 + 0.02 * w14, "point", 3.4]) : [0.13, 1.02, "fist", 3], { look: -0.7, facing: -1, roll: 0.06 * lg }); girl(-0.92 + 0.12 * Math.sin(a), 0.1 * fl(9), -1.3, "laugh", [-0.55, 1.3 + 0.16 * Math.sin(a), "open", 3.1], [0.55, 1.3 - 0.16 * Math.sin(a), "open", 0], { look: q(hx * 2, 6), roll: 0.2 * Math.sin(a), blob: false }); cat(0.55, 0, -0.95, 0.66); motes(8, 0, 1.8, -0.8, 2.4); break; }
    case 8: { // wings held out: no flapping
      const out1 = f > 424, a = 0.1 * Math.sin(t * 4); cay(0, 0, -0.6, f < 424 ? "stern" : f > 443 ? "proud" : "smile_closed", out1 ? go2(14.13, [-0.13, 1.0, "fist", 0], [-0.72, 1.2 - a, "open", 3.14], 0.24) : [-0.2, 1.0, "fist"], out1 ? go2(14.13, [0.3 + 0.07 * Math.sin(t * 20), 1.5, "open", -1.5], [0.72, 1.2 + a, "open", 0], 0.24) : [0.3 + 0.07 * Math.sin(t * 20), 1.5, "open", -1.5], { look: 0.2, roll: a * 0.8 }); const fp = Math.sin(t * 17); but(0.62, 0.1 * fl(8), -1.75, f > 436 ? "nervous" : "laugh", [-0.5, 1.3 + 0.3 * fp, "open", 3.1 - fp * 0.5], [0.5, 1.3 + 0.3 * fp, "open", fp * -0.5], { look: -0.6, blob: false }); girl(-0.66, 0, -1.8, "grin", [-0.5, 1.3 + 0.03 * w9, "open", 3.1], [0.5, 1.3, "open", 0], { look: 0.5, roll: 0.16 * Math.sin(t * 4) }); feathers(4, 0.6, 2.2, 0.6, -1.5, 1.2); break; }
    case 9: { // three inventors and the bird they copy
      const T = 12.6, b = Math.sin(t * 6), a = (n: number) => 0.1 + 0.24 * Math.sin(t * 6 - 0.6 - n * 1.5) * clamp01((f - 478) / 10); FLY3.forEach(([o, k], n) => flapper(41 + n, o, k, -1.62 + 1.6 * n, T + (n === 1 ? 0.3 * fl(5) : 0.05 * fl(6, n)), -0.5 - 0.5 * (n % 2), n === 1 ? "grin" : n ? "stern" : "smile", a(n), { look: 0.4 - 0.4 * n })); card(out, `gu${b > 0 ? 0 : 2}`, 420, 260, gullD(b > 0 ? 0 : 2), O3(0.72, T + 0.82 + 0.06 * fl(6), 0.68), 0.72, 0.45); pigeons(3, -1.9, 0.2, 15.6); gulls(4, 0, 15, -14, 1.2); sheep(3, -3.4, 0, 1.6); boy(2.2, 0.1 * fl(8), 2.6, "grin", [-0.3, 1.0], [0.36, 1.7 + 0.05 * w9, "point", -1.4], { look: -0.5, blob: false }); break; }
    case 10: { // tied on tight
      const T = 12.6, pl = Math.max(bump(17.72, 0.3), bump(18.2, 0.3)), J = flapper(41, GENT(0), "g0", -0.72, T, -1, pl > 0.4 ? "pained" : "nervous", -0.25 + 0.3 * pl, { look: 0.6, roll: -0.05 * pl }); const Jw = guy(44, DAME(1), "d1", 0.3 + 0.12 * pl, T, -0.75, "stern", [-0.42, 1.08, "fist", 3.1], [-0.26, 1.0, "fist", 3.1], { look: -0.8, facing: -1, roll: -0.12 - 0.16 * pl, sc: 0.96 }); void Jw; span("strp", 600, 90, (p) => { p.stroke([[10, 45], [590, 45]], 54, INKC); p.stroke([[10, 45], [590, 45]], 32, "#a4532c"); p.poly([[60, 14], [120, 14], [120, 76], [60, 76]], "#ffc81a", 10); }, J(-0.18, 1.0, 0.2), J(0.72 + 0.12 * pl, 1.06, 0.2), 10, 590); const wt = f > 541; const J3 = guy(43, GENT(3), "g3", 1.05, T, -1.5, wt ? "whistle" : "smile", [-0.3, 1.0], go2(18.03, [0.12, 1.3, "point", -2.6], [0.24, 1.8, "open", -1.57]), { look: -0.4, free: "L" }); span("wng1r", 600, 420, wingD(false, "#fff3de"), J3(0.12, 1.0, -0.05), J3(0.95, 0.35, -0.05), 24, 570, 0, 75); gulls(3, 0, 15.4, -10, 1.0); feathers(3, 0, 15.6, 13, -2.6, 2.4); break; }
    case 11: { // flapping like crazy
      FLY3.forEach(([o, k], n) => { const u = t - 18.77 - 0.09 * n, x = -1.45 + 1.45 * n, y = u < 0 ? 12.6 : 12.6 + (n === 1 ? 0.7 * clamp01(u * 2) : 0) + 2.0 * u - 1.05 * u * u - (f > 597 ? 0.05 * (f - 597) ** 1.6 * 0.4 : 0), a = u < 0 ? 0.9 : 0.15 + 0.75 * Math.sin(t * 27 + n * 1.3); flapper(41 + n, o, k, x, y, lerp(0, 2, clamp01(u * 3)), f > 590 + 3 * n ? "shock" : n === 1 ? "pained" : "laugh", a, { look: f > 592 ? 0 : 0.4 - 0.4 * n, roll: 0.1 * Math.sin(t * 13 + n * 2), amp: 1.6 }); if (o.hat === "tophat") void 0; }); feathers(12, 0, 14.6, 10.4, 0.7, 4, 1.0); gulls(3, 1, 14.4, -8, 1.1); guy(45, O({ cut: "coat", shirt: "#ffffff", jacket: "#372c52", tie: "#ffffff", pants: "#1e1226", hat: "hair", hair: "#a89fc0", skin: SK[1], build: "stout" }), "vic", 0.9, 12.6, -0.3, "shock", [-0.2, 1.42, "open", -1.3], [0.2, 1.42, "open", -1.8], { look: 0 }); break; }
    case 12: { // like bricks
      FLY3.forEach(([o, k], n) => { const c = [612, 620, 630][n], x = -1.1 + 1.1 * n, n0 = f - c, y = n0 < 0 ? -n0 * 1.1 : -0.52 + 0.1 * Math.exp(-n0 / 4) * Math.cos(n0), a = n0 < 0 ? 1.1 : n0 < 14 ? 0.05 + 0.15 * Math.exp(-n0 / 4) : n === 1 ? 0.02 + 0.12 * Math.sin(t * 9) : 0.05 + 0.07 * Math.sin(t * 4 + n); if (n0 < -9) return; const J = flapper(41 + n, o, k, x, y, n === 1 ? 2.7 : 3, n0 < 0 ? "shock" : n === 2 && f > 647 ? "shock" : n === 0 && f > 634 ? "nervous" : "dazed", a, { look: n === 0 ? 0.9 : 0, roll: n0 < 0 ? 0 : 0.07 * Math.sin(t * 5 + n * 2) }); if (n0 >= 0) for (const sd of [-1, 1]) card(out, "sole" + sd, 200, 240, (p) => { p.poly([[60, 30], [140, 30], [140, 120], [60, 120]], "#372c52", 13); p.ell(100, 140, 62, 78, INKC, 0); p.ell(100, 140, 48, 64, "#6e3426", 0); p.poly([[60, 172], [140, 172], [126, 200], [74, 200]], INKC, 0); }, O3(x + sd * 0.2, 0.2 + 0.03 * Math.sin(t * 6 + n + sd), 3.42), 0.3, 0.36, { rot: -sd * 0.25 + 0.12 * Math.sin(t * 7 + n * 2) }); if (n0 >= 6) stars(J(0, 2.02, 0.1), 0.3); puff("b" + n, O3(x, 0.1, 3.3), c / 30, 1.0); }); if (f >= 638) { const u = Math.min(1, (f - 638) / 8), b = f - 646; card(out, "brk", 240, 160, brickD, O3(1.1 + (b > 0 ? 0.035 * b : 0), b < 0 ? lerp(4.4, 1.75, u * u) : Math.max(0.12, 1.75 + 0.06 * b - 0.012 * b * b), 3.5), 0.5, 0.33, { rot: 0.3 * u - 0.2 * Math.max(0, b) }); smk("bk", O3(1.1, 1.72, 3.55), 646 / 30, 0.7); } boy(-0.55, 0.12 * fl(9), 1.2, "laugh", [-0.1, 1.0, "fist", 0.2], [0.36, 1.45 + 0.03 * w14, "point", 0.4], { look: 0.3, blob: false }); guy(45, O({ cut: "coat", shirt: "#ffffff", jacket: "#372c52", tie: "#ffffff", pants: "#1e1226", hat: "hair", hair: "#a89fc0", skin: SK[1], build: "stout" }), "vic", 0.62, 0, 1.3, "stern", [-0.3, 0.95], go2(21.0, [0.3, 0.95, "fist"], [0.03, 1.56, "open", -2.6]), { look: -0.4 }); feathers(9, 0, 3.4, 0.2, 1.7, 3.4, 1.4); break; }
    case 13: { // lunch, until something goes by
      const st = f >= 684, gx = lerp(-1.6, 0.62, clamp01((f - 670) / 14)) + (st ? 0.09 * (f - 684) : 0), gy = 1.62 + (st ? 0.03 * (f - 684) : 0.4 * (1 - clamp01((f - 670) / 14))); cay(0.35, 0, 0, st ? "shock" : f > 672 ? "neutral" : "smile", [-0.3, 1.02, "fist"], st ? [0.34, 1.3 + 0.02 * w14, "open", -0.6] : [0.24, 1.24 + 0.05 * Math.max(0, w9), "fist", -2.2], { look: st ? 0.9 : -0.6, facing: st ? 1 : 0, free: st ? undefined : "L", tilt: st ? 8 : 0 }); const swd = (at: V3) => fx2("swd", 160, 110, (p) => { p.poly([[14, 40], [130, 20], [146, 50], [30, 70]], "#e0b070", 10); p.poly([[24, 72], [146, 52], [140, 80], [40, 98]], "#c98a5c", 10); }, at, 0.24); if (!st) swd(O3(0.6, 1.36 + 0.05 * Math.max(0, w9), 0.24)); else swd(O3(gx + 0.12, gy - 0.12, 0.3)); if (f > 669) { const m = Math.floor(t * 12) % 4; fx2("gu" + m, 420, 260, gullD(m), O3(gx, gy + 0.08, 0.26), 0.95); } sheep(1, -0.55, 0, -0.9, { wow: st, look: st ? 1 : undefined }); gulls(4, 0, 2.6, -9, 1.1); break; }
    case 14: { // wings that barely move
      const fk = bump(24.72, 0.45), sx = 0.5 * Math.sin(t * 0.9), bk = 0.24 * Math.sin((t - 24.2) * 3.2); fx2(`soar${q(fk, 5)}${q(Math.sin(t * 1.1), 3)}`, 900, 400, soarD(fk, q(Math.sin(t * 1.1), 3)), O3(0.4 + 0.6 * sx, 2.75 + 0.16 * Math.sin(t * 1.7) + 0.1 * fk, -1.9), 3.3, { rot: bk }); for (let k = 0; k < 3; k++) { const m = Math.floor(t * 14 + k) % 4; fx2("gu" + m, 420, 260, gullD(m), O3(-1.6 + 1.7 * k + 0.2 * Math.sin(t * 3 + k), 4.6 + 0.3 * k + 0.14 * Math.sin(t * 9 + k), -5), 0.9); } cay(-0.62, 0, 0.6, f < 724 ? "shock" : "grin", f < 724 ? [-0.3, 0.98] : go2(24.2, [-0.3, 0.98], [-0.66, 1.2 - 2 * bk, "open", 3.14]), f < 724 ? [0.26, 1.58, "open", -2.3] : go2(24.2, [0.26, 1.58, "open", -2.3], [0.66, 1.2 + 2 * bk, "open", 0]), { look: 0.6, roll: bk * 1.1 }); sheep(1, 0.95, 0, 0.3, { flip: true, wow: f > 735, look: -0.8 }); break; }
    case 15: { // a wing that keeps still
      const calm = clamp01((f - 812) / 8), sw = 0.16 * Math.sin(t * 8) * (1 - calm); for (const s1 of [-1, 1]) rope("cl" + s1, O3(s1 * 0.75, 4.6, -0.9), O3(s1 * 0.75 + sw * 0.4, 2.62, -0.9), 0, 0.05); veh("sail", "", O3(sw * 0.4, 2.45, -0.9), Math.PI / 2, { s: 0.42, roll: 0.55, pitch: sw }); cay(-0.95, 0, -0.3, f < 812 ? "pained" : "proud", f < 812 ? [-0.24, 1.0, "fist"] : [-0.3, 1.0, "fist"], f < 812 ? [0.42 + sw, 1.84, "open", -1.2] : go2(27.1, [0.42, 1.84, "open", -1.2], [0.36, 1.44 + 0.02 * w9, "open", -1.4]), { look: 0.7, facing: 1, roll: -0.06 }); const hm = Math.sin(t * 13); const J = guy(8, HAND(1), "crp", 0.95, 0, -0.35, f > 816 ? "smile" : "stern", [-0.3, 1.72 + 0.02 * w9, "fist", -1.8], f > 816 ? [0.24, 1.56, "fist", -2.2] : [0.1, 1.6 + 0.14 * hm, "fist", -1.8], { look: -0.7, facing: -1 }); hammer(J(f > 816 ? 0.24 : 0.1, f > 816 ? 1.56 : 1.6 + 0.14 * hm, 0.14), f > 816 ? 0.7 : 1.9 + 0.4 * hm); girl(0.05, 0.06 * fl(7), -1.7, f > 814 ? "shock" : "grin", f < 814 ? [-0.1 - 0.08 * Math.abs(w14), 1.2, "open", 0] : go2(27.15, [-0.1, 1.2, "open"], [-0.3, 0.9, "fist"]), f < 814 ? [0.1 + 0.08 * Math.abs(w14), 1.2, "open", 3.1] : go2(27.15, [0.1, 1.2, "open"], [0.22, 1.66, "point", -1.5]), { look: 0 }); cat(1.25, 0, 0.35, 0.6); motes(10, 0, 2.0, -0.6, 3); break; }
    case 16: { // a tail to steer
      const s1 = Math.sin((f - 862) / 5.2) * clamp01((f - 858) / 8), J = cay(-0.42, 0, -0.45, f < 862 ? "smile" : "grin", [0.24, 1.18 + 0.02 * s1, "fist", 0.2], [0.5, 1.3 + 0.07 * s1, "fist", 0.2], { look: 0.8, facing: 1, roll: -0.05 * s1 }); fx2(`tl${q(s1, 5)}`, 700, 420, tailD(q(s1, 5)), J(0.76, 1.52 + 0.06 * s1, -0.04), 1.15, { rot: 0.26 * s1 }); girl(0.74 + 0.22 * s1, 0, -1.3, f < 866 ? "shock" : "laugh", f < 878 ? [-0.36, 0.9 - 0.14 * s1, "open", 3.1] : [-0.08 - 0.08 * w14, 1.05, "open", 0], f < 878 ? [0.36, 0.9 + 0.14 * s1, "open", 0] : [0.08 + 0.08 * w14, 1.05, "open", 3.1], { look: q(-0.6 + 0.4 * s1, 4), roll: 0.24 * s1 }); but(-0.95 + 0.1 * s1, -0.3 * Math.max(0, -s1), -1.7, f > 874 ? "nervous" : "stern", [-0.3, 1.0], [0.1, 1.2, "fist", -2.4], { look: 0.8, roll: 0.14 * s1, free: "L" }); motes(8, 0, 1.8, -0.8, 2.4); break; }
    case 17: { // the little one
      const L = (x: number) => TT.lawn(x, 0), u = clamp01((f - 914) / 34), r = f >= 914; const J = cay(-0.45, 0, 0, r ? "laugh" : "stern", [-0.3, 0.9, "fist"], r ? go2(30.46, [0.4, 1.05, "fist", 0], [0.56, 1.5, "open", 0], 0.16) : [lerp(0.5, 0.4, glide01((f - 901) / 9)), lerp(1.5, 1.05, glide01((f - 901) / 9)), "fist", 0], { look: 0.8, facing: 1, roll: r ? -0.14 : 0.1 * glide01((f - 901) / 9) }); model(r ? O3(lerp(0.2, 2.75, u), 1.85 + 0.55 * Math.sin(u * 2.4) - 0.5 * u * u, 0.15) : J(lerp(0.56, 0.46, glide01((f - 901) / 9)), lerp(1.7, 1.25, glide01((f - 901) / 9)), 0.2), 0.95, r ? 0.3 - 0.55 * u : 0.12); girl(1.5 + 0.6 * u, L(1.8) + (r ? 0.34 * fl(6) : 0), -0.7, "laugh", [-0.3, 1.66 + 0.05 * w14, "open"], [0.34, 1.7, "open"], { look: -0.7, blob: false }); but(-1.25, 0, -1.4, r ? "grin" : "nervous", r ? [-0.08 - 0.08 * w14, 1.3, "open", 0] : [-0.13, 1.0, "fist", 0.1], r ? [0.08 + 0.08 * w14, 1.3, "open", 3.1] : [0.13, 1.02, "fist", 3], { look: 0.8, facing: 1 }); pigeons(5, 1.6, -1.6, 30.6); break; }
    case 18: { // the boy
      const s0 = 0.62; veh("glider", "", O3(0, 0.01 * w9, 0), -0.35, { s: s0 }); boy(0, 0.02, 0, f > 975 ? "grin" : "nervous", f > 975 ? go2(32.5, [-0.3, 1.02, "fist"], [-0.42, 1.62 + 0.08 * w14, "open"]) : [-0.3, 1.04, "fist"], [0.3, 1.04, "fist"], { sc: 0.86, cut: 800, blob: false, look: 0.4 }); for (const sd of f > 975 ? [1] : [-1, 1]) card(out, "grp", 200, 160, (p) => { for (const ps of [0, 1]) for (let i = 0; i < 3; i++) p.stroke([[52 + i * 40, 40], [52 + i * 40, 100]], ps ? 28 : 52, ps ? SK[1] : INKC); }, O3(sd * 0.25, RIM * s0 + 0.02, 0.36), 0.2, 0.16); cay(-1.12, 0, 0.75, "proud", [-0.3, 1.0, "fist"], go2(32.0, [0.36, 1.5, "point", -0.8], [0.34, 1.4 + 0.05 * w9, "open"]), { look: 0.7, facing: 1 }); groom(1.32, 0, 0.55, "smile", [-0.34, 0.86 + 0.02 * w9, "fist", 2.9], [0.3, 1.5, "fist", -2.4], { look: -0.8, facing: -1, free: "R" }); maid(0.85, 0, -2.2, "shock", [-0.2, 1.42, "open", -1.3], [0.2, 1.42, "open", -1.8], { look: -0.4 }); girl(-0.85, 0.14 * fl(8), -2.0, "laugh", [-0.34, 1.6, "open"], [0.34, 1.6, "open"], { look: 0.5, blob: false }); pigeons(3, 1.8, -2.4, 32.4); break; }
    case 19: { // off the ground
      const s0 = 0.62, bx = TT.boyX(f), by = TT.boyY(f), L = (x: number) => TT.lawn(x, 0), ra = 0.14 * clamp01(by * 2), nx = 1.12 * Math.cos(ra) - 0.6 * Math.sin(ra), nose = O3(bx + nx * 0.94, by + 0.6 * Math.cos(ra) + 1.12 * Math.sin(ra), nx * 0.34), up1 = by > 0.35; veh("glider", "", O3(bx, by, 0), -0.35, { s: s0, roll: 0.14 * clamp01(by * 2), pitch: 0.07 * Math.sin(t * 6) }); boy(bx, by + 0.02, 0, up1 ? "laugh" : "shock", up1 ? [-0.44, 1.6 + 0.06 * w14, "open"] : [-0.3, 1.04, "fist"], up1 ? [0.44, 1.62 - 0.06 * w14, "open"] : [0.3, 1.04, "fist"], { sc: 0.86, cut: 800, blob: false, look: 0.2, roll: 0.1 }); const gx = bx + 1.85, J = groom(gx, L(gx) + 0.1 * fl(14), 0.35, "pained", [-0.36, 1.1, "fist", 3.1], [-0.18, 1.0, "fist", 3.1], { look: 0.6, facing: 1, roll: -0.24, blob: false }); rope("by", nose, J(-0.36, 1.1, 0.14), 0.12 * fl(5)); const cx = bx - 1.45; cay(cx, L(cx) + 0.12 * fl(14, 1), 0.55, "laugh", [-0.36, 1.66 + 0.05 * w14, "open"], [0.4, 1.5, "open"], { look: 0.7, facing: 1, roll: -0.14, blob: false }); for (let k = 0; k < 2; k++) (k ? maid : girl)(3 + 3.4 * k, L(3 + 3.4 * k) + 0.14 * fl(8, k), -2.4, "laugh", [-0.36, 1.64, "open"], [0.36, 1.66 + 0.05 * w14, "open"], { look: 0, blob: false }); trail(4, O3(gx - 0.4, L(gx), 0.4), -1.2, 0.6, "226,206,180"); gulls(3, bx - 1, 7.2, -12, 1.2); break; }
    case 20: { // anybody?
      const pt = f > 1100, go = (n: number) => glide01((t - 36.85 - 0.09 * n) / 0.5); veh("glider", "", O3(0.3, 0, -4.4), -0.5); cay(-0.3, 0, 0.6, pt ? "grin" : "neutral", [-0.3, 1.0, "fist"], pt ? go2(36.7, [0.1, 1.26, "fist", -2.4], [0.5, 1.42 + 0.02 * w14, "point", -0.4 + 0.5 * Math.sin(t * 4)]) : [0.1, 1.26 + 0.02 * w9, "fist", -2.4], { look: pt ? q(Math.sin(t * 4), 4) : -0.4 });
      but(-1.5 - 0.95 * go(0), 0.1 * fl(12) * bump(36.85, 0.5), -1.2, pt ? "whistle" : "neutral", go2(36.9, [-0.2, 1.0], [0.0, 1.5, "open", -0.6]), [0.24, 1.0], { free: "R", look: pt ? -1 : 0.4 }); maid(0.72, 0, -1.5, pt ? "nervous" : "smile", pt ? [-0.4 + 0.1 * w14, 1.3, "open"] : [-0.14, 1.0, "fist", 0.2], pt ? [0.4 + 0.1 * w14, 1.3, "open"] : [0.14, 1.0, "fist", 3], { look: -0.5, tilt: pt ? 10 * w14 : 0 }); cook(1.55 + 0.9 * go(2), 0.1 * fl(12) * bump(37.03, 0.5), -1.1, pt ? "shock" : "smile", go2(37.0, [-0.3, 1.0], [-0.1, 1.2, "point", 0.2]), [0.3, 1.0], { free: "R", look: pt ? 1 : -0.4 }); groom(-0.85, -0.5 * go(1), -1.6, pt ? "shock" : "yawn", go2(36.95, [-0.3, 1.0], [-0.12, 1.66, "open", -0.8]), go2(36.95, [0.3, 1.0], [0.12, 1.66, "open", -2.4]), { look: 0.4 }); cat(1.0, 0, 0.2, 0.7); pigeons(4, -1.6, -2.8, 36.8); gulls(2, 0, 7, -30, 1.6); break; }
    case 21: { // seventy-nine
      const cr = f >= 1156, J = cay(2.2, cr ? 0 : 0.16 * bump(37.95, 0.4), 0.5, cr ? "pained" : "grin", cr ? go2(38.55, [-0.4, 1.6, "fist"], [-0.26, 0.98, "fist", 0.3]) : [-0.42, 1.62 + 0.03 * w9, "fist"], cr ? go2(38.55, [0.4, 1.6, "fist"], [0.32, 0.86 + 0.02 * w14, "fist", 1.4]) : [0.42, 1.62 - 0.03 * w9, "fist"], { roll: cr ? -0.2 + 0.03 * Math.sin(t * 20) : 0.04 * w9, look: 0.4, tilt: cr ? -10 : 0 }); if (cr) { cane(J, 0.32, 0.86); smk("bk", J(-0.3, 1.0, 0.2), 38.53, 0.6); } but(3.0, 0, 0.0, cr ? "shock" : "stern", cr ? go2(38.7, [-0.3, 1.0], [-0.5, 1.2, "open", 3.1]) : [-0.13, 1.0, "fist", 0.1], cr ? go2(38.7, [0.3, 1.0], [-0.26, 0.96, "open", 3.1]) : [0.13, 1.02, "fist", 3], { look: -0.8, facing: -1, roll: cr ? 0.12 : 0 }); const Jg = girl(1.42 + (cr ? 0 : 0.05 * w9), cr ? 0.2 * bump(38.6, 0.35) : 0.04 * fl(7), 0.35, cr ? "shock" : "smile", [-0.26, 0.56, "open", -0.4], [0.26, 0.56, "open", -2.7], { look: 0.8, roll: cr ? -0.12 : 0.06 * w9 }); fx2("cake" + (Math.floor(t * 9) % 2), 400, 330, cakeD(Math.floor(t * 9) % 2), Jg(0, 0.62, 0.2), 0.6, { rot: cr ? 0.1 * w14 : 0.05 * w9 }); pigeons(3, 2.2, -2.4, 38.5); break; }
    case 22: { // a thought
      const tn = f >= 1200; cay(0, 0, 0, tn ? "grin" : "sad", tn ? [-0.28, 1.0, "fist"] : [-0.24, 1.0, "fist"], tn ? go2(40.0, [0.1, 1.26, "fist", -2.4], [0.24, 1.56, "open", -1.5]) : [0.1, 1.26 + 0.02 * w9, "fist", -2.4], { look: tn ? 1 : -0.7, facing: tn ? 1 : -1, tilt: tn ? 7 : -8 }); const l = (d: number) => (t > 40.1 + d ? 1 : -0.6); but(-0.62, 0, -1.6, l(0) > 0 ? "smile" : "nervous", [-0.3, 1.0], [0.2, 1.2, "fist", -2.4], { look: l(0), facing: l(0) > 0 ? 1 : 0, free: "L" }); maid(0.62, 0, -1.9, l(0.1) > 0 ? "grin" : "sad", [-0.14, 1.0, "fist", 0.2], [0.14, 1.0, "fist", 3], { look: l(0.1), facing: l(0.1) > 0 ? 1 : 0 }); cook(0.05, 0.1, -2.9, l(0.2) > 0 ? "grin" : "nervous", [-0.3, 1.0], [0.3, 1.0], { free: "LR", look: l(0.2) }); break; }
    case 23: { // the man who drove his carriage
      veh("coach", "", O3(6.8, 0, 0)); const sp = f > 1256, ch = Math.max(0, Math.sin(t * 8)); mx(7.72, 1.66, 0.1, 1, { mode: "sit", L: sp ? [216, 540] : [206, 566 + 6 * w9], R: sp ? [430, 480] : [398, 440 - 26 * ch], hr: "sandwich", hop: sp ? 26 * bump(1262 / 30, 0.25) : 0, k: 23 }); horseAt(10.9, 0, 0.1, 1.12, { wow: f > 1266 }); rope("rn", O3(8.02, 2.0, 0.4), O3(11.4, 1.7, 0.4), 0.2, 0.05); const r1 = glide01((f - 1244) / 14), r2 = glide01((f - 1252) / 14); cay(7.12, lerp(0, 0.82, r1), 1.0, "grin", [-0.3, 1.0], [0.36, 1.45, "open", -0.6], { look: 0.8, facing: 1, blob: false, sc: 0.9 }); but(8.36, lerp(0, 0.78, r2), 1.0, "grin", [-0.36, 1.45, "open", -2.6], [0.3, 1.0], { look: -0.8, facing: -1, blob: false, sc: 0.9 }); if (f > 1262) sweat(O3(7.72, 1.05, 0.2)); pigeons(4, 9.4, 1.0, 40.8); gulls(2, 7, 7, -30, 1.6); break; }
    case 24: { // as the story goes
      const k = mach(), tie = 2.4 * Math.sin(t * 9); rider(k, { lean: 4 * w9 }); const Jg = girl(-0.74, 0.05 * fl(6), 1.0, f % 9 < 5 ? "grin" : "laugh", [-0.3 + 0.06 * w9, 1.05, "open"], [0.4 + 0.12 * Math.sin(t * 4), 1.2 + 0.22 * Math.cos(t * 4), "open", -0.4], { look: q(0.6 * Math.sin(t * 2), 3), roll: 0.1 * Math.sin(t * 4) }); void Jg; const Jr = groom(1.12, 0, 1.55, "stern", [0.02 + 0.05 * tie, 0.92, "fist", 0], f > 1312 ? go2(43.75, [0.2, 0.98, "fist"], [0.42, 1.24, "point", -1.0]) : [0.2 - 0.05 * tie, 0.98, "fist", 3.1], { look: -0.4, facing: -1, roll: 0.08 }); rope("kn", O3(...onFly(k, 1.78, 0.95)), Jr(0.05, 0.92, 0.2), 0.1); cay(0.72, 0, -1.0, "grin", [-0.3, 1.0], go2(43.7, [0.3, 1.0], [0.36, 1.5 + 0.03 * w9, "fist", -1.57]), { look: -0.7, facing: -1 }); gulls(2, 0, 3.6, -9, 1.0); sheep(1, -1.7, 0, -2.6); break; }
    case 25: { // the horse
      const x = TT.horseX(f), g0 = dale(x, 0), rt = Math.atan2(dale(x + 0.8, 0) - dale(x - 0.8, 0), 1.6), by = 0.1 * fl(9.4); horseAt(x, g0 + by, 0, 1.12, { rate: 3, a: 0.95, ride: true, rot: rt + 0.05 * Math.sin(t * 18), wow: false }); const J = groom(x - 0.28, g0 + 0.82 + by, 0.12, f > 1362 && f < 1376 ? "shock" : "laugh", [0.3, 1.06 + 0.05 * w14, "fist", 0.2], f < 1356 ? [0.3 + 0.16 * w9, 1.74 - 0.1 * w9, "fist", -1.2] : f < 1374 ? go2(45.2, [0.3, 1.74, "fist"], [-0.52, 1.36, "point", 3.1]) : go2(45.8, [-0.52, 1.36, "point"], [0.38, 1.7 + 0.06 * w14, "open"]), { look: f > 1356 && f < 1374 ? -0.9 : 0.8, facing: f > 1356 && f < 1374 ? 0 : 1, roll: -0.16 + 0.05 * w14, blob: false, cut: 690 }); { const a = rt + 0.05 * Math.sin(t * 18); rope("rein", J(0.34, 1.06, 0.12), O3(x + 1.16 * Math.cos(a) - 0.36 * Math.sin(a), g0 + by + 1.187 + 0.36 * Math.cos(a) + 1.16 * Math.sin(a), 0.14), 0.12, 0.05); } rope("pull", O3(x - 1.0, g0 + 1.0 + by, 0.05), O3(x - 7, dale(x - 7, 0) + 0.4, 0), 0.24); trail(7, O3(x - 1.0, g0, 0.4), -2.4, 1.0, "226,206,180", 0.5, 0.6); [4.2, 8.0, 11.5].forEach((X, n) => { const oo = [MAID, COOK, GIRL][n]; guy([3, 5, 6][n], oo, ["maid", "cook", "girl"][n], X, dale(X, -3) + 0.14 * fl(8, n), -3, "laugh", [-0.36, 1.64, "open"], [0.36, 1.66 + 0.06 * w14, "open"], { look: 0.4, blob: false }); }); gulls(3, x + 2, g0 + 3.6, -9, 1.0, 1.6); break; }
    case 26: { // tight
      const k = mach(), n = f - 1396, A = O3(1.86, 0.98, 0.1), sag = n < 0 ? lerp(0.6, 0.16, clamp01((f - 1389) / 7)) : 0.05 * Math.exp(-n / 6) * Math.cos(n * 1.7); void k; rope("tt", A, O3(7.5, 0.94 + 0.02 * Math.sin(f * 2.3) * Math.exp(-Math.max(0, n) / 8), 0.1), sag, 0.15); card(out, "ring", 160, 160, (p) => { p.arc(70, 80, 46, 52, 0, 360, 36, INKC); p.arc(70, 80, 46, 52, 0, 360, 17, "#ffc81a"); for (const [w0, c0] of [[50, INKC], [26, "#e0b070"]] as const) for (const x of [96, 124]) p.stroke([[x, 44], [x + 8, 80], [x, 116]], w0, c0); }, O3(1.84, 0.98, 0.14), 0.34, 0.34); if (n >= 0) { smk("tg", O3(2.1, 1.0, 0.3), 1396 / 30, 0.42); for (let j = 0; j < 8; j++) { const u = n / 16; if (u < 1) card(out, `fz${j % 2}`, 40, 40, (p) => p.ell(20, 20, 13, 13, j % 2 ? "#e0b070" : "#fff3de", 0), O3(2.0 + 0.24 * j, 1.0 + (hh(j, 1) - 0.3) * u - 0.5 * u * u, 0.2 + 0.4 * u * hh(j, 2)), 0.05, 0.05); } } const nb = n < 0 ? 0.05 * fl(10) : 0; sheep(1, 2.95 + 0.9 * glide01((n - 10) / 16), n < 0 ? 0.04 - nb : 0.24 * bump(1397 / 30, 0.4), -0.9, { w: 1.0, wow: n >= 0, look: -0.6, run: n > 10 ? 2.5 : 0 }); cay(1.95, n > 4 ? 0.16 * fl(9) : 0, -2.0, n < 0 ? "stern" : n < 16 ? "shock" : "laugh", n < 16 ? go2(46.54, [-0.3, 1.0], [-0.27, 1.56, "open", -1.4], 0.12) : go2(47.07, [-0.27, 1.56, "open", -1.4], [-0.36, 1.1, "fist"]), n < 16 ? go2(46.54, [0.34, 1.72, "open"], [0.27, 1.56, "open", -1.7], 0.12) : go2(47.07, [0.27, 1.56, "open", -1.7], [0.44, 1.2, "point", -0.1]), { look: 0.7, facing: 1 }); break; }
    case 27: { // up
      const k = mach(), air = k.y > 0.3; rider(k, { grip: "LR", hop: 0 }); const N = O3(...onFly(k, 1.6, 0.96)); if (f < 1456) rope("up", N, O3(k.x + 7.5, dale(k.x + 7.5, 0) + 1.0, 0.4), 0.02); else rope("dn", N, O3(k.x + 2.3, k.y - 0.6 - 0.03 * (f - 1456), 0.3), 0.4); const cx = Math.min(5.2, k.x - 1.9), gx = Math.min(6.4, k.x - 0.6); cay(cx, dale(cx, 0) + 0.18 * fl(11), 0.9, "laugh", [-0.36, 1.66, "open"], [0.4, 1.7 + 0.05 * w14, "open"], { look: 0.6, blob: false, roll: -0.1 }); if (gx > 1.6) girl(gx, dale(gx, 0) + 0.18 * fl(12, 1), 1.0, "shock", [-0.3, 1.62, "open"], [0.4, 1.66, "point", -1.0], { look: 0.6, blob: false, roll: -0.1 }); if (!air) trail(5, O3(k.x - 1.5, dale(k.x - 1.5, 0), 0.5), -1.6, 0.8, "226,206,180"); sheep(2, 9, dale(9, -2), -2, { wow: true, look: -1, flip: true }); gulls(4, k.x + 1, k.y + 4, -9, 1.1, 1.4); break; }
    case 28: { // right across
      const k = mach(), joy = f > 1500; const J = rider(k, joy ? { grip: "", L: [96, 330 + 16 * w14], R: [508, 330 - 16 * w14], lp: "open", rp: "open", lean: 8 * Math.sin(t * 5) } : { grip: "LR" }); void J; const gl = clamp01((f - 1478) / 16), N = onFly(k, 1.35, RIM + 0.2, 0.2), m = gl < 1 ? Math.floor(t * 12) % 4 : Math.floor(t * 3) % 5 === 0 ? 1 : 3; card(out, "gu" + m, 420, 260, gullD(m), O3(lerp(N[0] + 3, N[0], gl), lerp(N[1] + 2, N[1], gl), N[2] + 0.1), 0.7, 0.43); gulls(3, k.x, k.y + 4.6, -10, 1.2, 1.6); for (let n = 0; n < 6; n++) { const X = [16, 22, 28, 50, 54, 58][n], z = -3 - (n % 3) * 1.6, o = [GENT(1), MAID, KID(1), DAME(2), HAND(0), KID(3)][n]; guy(50 + n, o, "vl" + n, X, dale(X, z) + 0.2 * fl(7, n), z, n % 2 ? "shock" : "laugh", [-0.36, 1.66 + 0.05 * w14, "open"], n % 2 ? [0.36, 1.7, "open", -1.5] : [0.36, 1.66, "open"], { look: q(clamp01((k.x - X) / 6 + 0.5) * 2 - 1, 3), blob: false }); } for (let n = 0; n < 4; n++) { const X = [20, 27, 33, 54][n]; sheep(n, X, dale(X, -7), -7, { wow: Math.abs(k.x - X) < 7, look: k.x > X ? 1 : -1 }); } break; }
    case 29: { // the landing
      const k = mach(), n = f - HIT, a = n >= 0; if (!a || n > 5) rider(a ? { ...k, bank: 0 } : k, a ? { grip: n > 14 ? "L" : "", L: n > 14 ? [168, 462] : [110, 340], R: n > 14 ? [420, 330 + 10 * w14] : [490, 340], lp: n > 14 ? "fist" : "open", rp: "open", down: 0.12 * Math.exp(-(n - 5) / 5) } : { grip: "LR" }); if (a) { for (const [dx, dl, w] of [[-1.2, 0, 1.6], [0.4, 0.03, 2.0], [1.7, 0.06, 1.6]] as const) puff("cr" + dx, O3(WX + dx, Y + 0.3, 0.9), HIT / 30 + dl, w); for (let j = 0; j < 9; j++) { const u = n / 26; if (u < 1) card(out, "spl" + (j % 3), 200, 60, (p) => p.poly([[8, 30], [120, 10], [192, 26], [90, 50]], ["#c98a5c", "#fff3de", "#d9352c"][j % 3], 10), O3(WX + (hh(j, 1) - 0.5) * 5 * u * 1.4, Y + 1.0 + 3.6 * u * (1 - u) * (1 + hh(j, 2)), 0.7 + hh(j, 3)), 0.46, 0.14, { rot: j + n * 0.35 }); } const wx = 1.0 + 0.1 * n; veh("wheel", "0.31", O3(WX + wx, Y + 0.31 + 0.5 * Math.abs(Math.sin(n * 0.2)) * Math.exp(-n / 12), 0.95), -0.3, { roll: -wx / 0.31 }); hatFly(WX, Y + 2.0, 0.5, HIT / 30, 0.3); }
      const sc = a ? clamp01(n / 26) : 0; sheep(1, WX - 1.5 - 1.3 * sc, Y, -1.4, { wow: true, look: a ? 1 : -1, run: a ? 3 : 0, hop: a ? 0.4 * bump(HIT / 30, 0.4) : 0 }); sheep(2, WX + 1.7 + 1.4 * sc, Y, -1.8, { wow: true, look: -1, run: a ? 3 : 0, flip: true, hop: a ? 0.4 * bump(HIT / 30 + 0.05, 0.4) : 0 }); const J = guy(9, HAND(3), "frm", WX + 1.0 + 0.5 * sc, Y, -1.1, "shock", go2(HIT / 30, [-0.3, 1.1, "fist"], [-0.36, 1.66, "open"]), go2(HIT / 30, [0.34, 1.1, "fist"], [0.36, 1.7, "open"]), { look: -0.7, roll: a ? -0.12 : 0 }); stick("frk", 100, 600, forkD, a ? J(0.6 + 0.3 * sc, 1.5 - sc, 0.1) : J(0.34, 1.75, 0.12), a ? J(1.0 + 0.5 * sc, 0.3, 0.1) : J(0.34, 0.05, 0.12)); break; }
    case 30: { // the brothers, fifty years on
      const lf = glide01((f - 1604) / 26), y = 0.16 + 1.15 * lf + 0.08 * Math.sin(t * 5) * lf, z = lerp(-3.4, -2.2, clamp01((f - 1596) / 57)), rl = 0.06 * Math.sin(t * 4) * lf; veh("flyer", "", O3(0, y, z), 0, { roll: rl }); for (const s1 of [-1, 1]) fx2("prop" + (f % 6), 300, 300, propD((f % 6) * 0.52 + 0.3), O3(s1 * 1.25, y + 1.72, z - 1.0), 1.2); const br = (h: string) => O({ cut: "suit", shirt: "#fff3de", tie: "#1e1226", jacket: h === "a" ? "#4e4372" : "#6e3426", pants: "#372c52", hat: "cap", cap: h === "a" ? "#372c52" : "#a4532c", hair: "#6e3426", moustache: h === "a" ? "#6e3426" : undefined, skin: SK[0] }); guy(70, br("a"), "wra", -0.35, y - 0.18, z + 0.7, lf > 0.4 ? "grin" : "stern", [-0.34, 1.12, "fist", -1.57], [0.34, 1.12, "fist", -1.57], { cut: 540, blob: false, look: 0, amp: 0.5 }); guy(71, br("b"), "wrb", 0.3, 0.12 * fl(12), z + 3.1, "laugh", [-0.44, 1.5 + 0.06 * w14, "open"], [0.36, 1.66 + 0.06 * w14, "open"], { look: -0.7, facing: -1, roll: 0.12, blob: false }); const J = guy(72, HAND(2), "lsm", -1.75, 0, -0.9, f > 1632 ? "laugh" : lf > 0.3 ? "shock" : "stern", f > 1632 ? go2(54.4, [0.1, 1.24, "fist"], [-0.36, 1.7 + 0.06 * w14, "fist"]) : [0.1, 1.24, "fist", 0], go2(53.7, [0.3, 1.2, "fist", 0], [0.4, 1.62, "open"]), { look: 0.7, facing: 1 }); fx2("cam", 300, 560, (p) => { for (const x of [60, 150, 240]) { p.stroke([[150, 180], [x, 540]], 22, INKC); p.stroke([[150, 184], [x, 536]], 9, "#c98a5c"); } p.poly([[60, 40], [210, 40], [210, 190], [60, 190]], "#a4532c", 14); p.poly([[210, 70], [270, 56], [270, 172], [210, 160]], "#372c52", 12); }, J(0.55, 0.78, 0.05), 0.8); guy(73, HAND(4), "ls2", -1.35, 0.14 * fl(7), -3.4, "laugh", [-0.36, 1.66, "open"], [0.36, 1.66 + 0.05 * w14, "open"], { look: 0.5, blob: false }); gulls(4, 0, 4.2, -14, 1.3); if (lf < 0.6) trail(4, O3(0, 0, z + 0.4), 1.4, 0.8, "240,220,180"); break; }
    case 31: { // he did it
      const k = mach(), jy = f > 1712, J = rider(k, jy ? { grip: "", L: [110, 320 + 14 * w14], R: [490, 320 - 14 * w14], lp: "fist", rp: "fist" } : { grip: "LR", lean: 10 * Math.sin(t * 5) }); if (!jy) stars(J(300, 40, 0.3), 0.36); const T0 = 1684 / 30; fans([[WX - 1.75, 0.6, GENT(1), "g1"], [WX - 2.3, 0.1, MAID, "maid"], [WX - 2.2, -1.2, COOK, "cook"], [WX + 1.75, 0.4, GENT(3), "g3"], [WX + 2.25, -0.2, DAME(0), "d0"], [WX + 1.35, 1.1, KID(1), "k1", 0.95], [WX + 2.1, -1.4, DAME(3), "d3"]], Y, (tt) => (tt < T0 ? "gasp" : "cheer")); girl(WX - 1.2, Y + 0.18 * fl(8), 1.2, f > 1690 ? "laugh" : "shock", [-0.34, 1.6, "open"], [0.34, 1.62 + 0.05 * w14, "open"], { look: 0.7, blob: false }); sheep(1, WX + 0.35, Y, 1.5, { wow: f < 1690, look: -0.8, flip: true, hop: f > 1690 ? 0.2 * fl(7) : 0 }); tossed(8, WX, Y + 1.7, 0.4, 5.6, T0 + 0.4); gulls(3, WX, Y + 6.4, -12, 1.3); break; }
    case 32: { // well?
      const k = mach(), dst = f < 1762; rider(k, { grip: dst ? "" : "LR", ...(dst ? { L: [230 + 20 * w14, 500], R: [388, 470 + 26 * w14], lp: "open", rp: "open" } : {}) }); if (dst) trail(3, O3(WX, Y + 1.4, 0.5), 0.5, 0.35, "226,206,180", 0.2, 0.6); cay(WX - 0.82, Y, 0.95, f > 1757 ? "shock" : "grin", f > 1752 ? go2(58.4, [-0.1, 1.2, "open"], [-0.42, 1.0, "open"]) : [-0.1 - 0.08 * w14, 1.2, "open", 0], f > 1752 ? go2(58.4, [0.1, 1.2, "open"], [0.3, 1.52, "open", -1.9]) : [0.1 + 0.08 * w14, 1.2, "open", 3.1], { look: 0.9, facing: 1, roll: -0.12 * clamp01((t - 58.4) * 4) }); const Jp = guy(74, GENT(4), "rep", WX + 0.84, Y, 0.85, f > 1760 ? "shock" : "stern", [-0.2, 0.9, "fist", 0], [0.06 + 0.12 * Math.sin(t * 9), 0.98 + 0.03 * Math.sin(t * 26), "fist", 2.6], { look: -0.7, facing: -1 }); card(out, "pad", 160, 200, (p) => { p.poly([[14, 14], [146, 14], [146, 186], [14, 186]], "#ffffff", 11); for (let i = 0; i < 4; i++) p.stroke([[36, 56 + i * 32], [120 - 16 * (i % 2), 56 + i * 32]], 9, "#7a7098"); }, Jp(-0.1, 1.0, 0.16), 0.26, 0.33); maid(WX - 1.45, Y, 0.1, "nervous", [-0.2, 1.42, "open", -1.3], [0.2, 1.42, "open", -1.8], { look: 0.6 }); girl(WX + 1.5, Y, 0.2, "grin", [-0.3, 1.0], [0.34, 1.6, "open"], { free: "L", look: -0.2 }); gulls(2, WX, Y + 4.2, -9, 1.0); break; }
    case 33: { // "Please, Sir George"
      mach(); const nod = 6 * bump(1788 / 30, 0.25) + 6 * bump(1808 / 30, 0.3); mx(WX + 0.02, Y, 0, 1, { L: [196 + 14 * Math.sin(t * 7), 560 + 18 * Math.sin(t * 7)], R: [404 + 22 * Math.sin(t * 7), 640 + nod], lp: "open", ld: 0.4, hr: "hat", hat: false, lean: -3 * nod / 6, k: 33 }); cay(WX - 0.82, Y, -1.0, f > 1808 ? "nervous" : "smile", [-0.07, 1.14 + 0.03 * w9, "fist", 0.2], [0.07, 1.14 + 0.03 * w9, "fist", 3], { look: 0.8, facing: 1, roll: 0.06 * w9 }); cook(WX + 0.5, Y, -1.0, f > 1806 ? "shock" : "neutral", go2(60.2, [-0.13, 1.0, "fist"], [-0.42, 1.14, "open"]), go2(60.2, [0.13, 1.02, "fist"], [0.4, 1.2, "open"]), { look: -0.6 }); break; }
    case 34: { // notice
      mach(); const gv = f >= 1848; const J = cay(WX + 0.92, Y, -0.15, gv ? "shock" : f > 1836 ? "nervous" : "smile", gv ? go2(61.75, [-0.3, 1.0], [-0.36, 1.12, "open", -2.6]) : [-0.3, 1.0], gv ? go2(61.8, [0.3, 1.0], [0.24, 1.5, "open", -2.0]) : [0.2, 1.2, "fist", -2.4], { look: -0.8, facing: -1, roll: gv ? -0.06 : 0.06 }); void J; const [L, R] = hk(f, [[1826, [190, 560], [404, 640]], [1836, [160, 470], [404, 640]], [1847, [180, 570], [512, 540]]]); mx(WX, Y, 0, 1, { L, R: [R[0], R[1] + 4 * w9], lp: f > 1835 && f < 1847 ? "open" : "fist", hr: "hat", hat: false, lean: gv ? 10 : 0, k: 34 }); maid(WX + 0.3, Y, -2.2, gv ? "shock" : "nervous", go2(61.9, [-0.14, 1.0, "fist"], [-0.18, 1.42, "open", -1.3]), go2(61.9, [0.14, 1.0, "fist"], [0.18, 1.42, "open", -1.8]), { look: 0 }); but(WX - 0.7, Y, -2.1, gv ? "shock" : "stern", [-0.3, 1.0], [0.26, 1.2, "fist", -2.4], { look: 0.7, free: "L" }); break; }
    case 35: { // to drive
      mach(); const rn = Math.sin(t * 13); mx(WX - 0.25, Y + 0.1 * fl(6.5), 0, 1, { L: [172, 480 + 26 * rn], R: [428, 480 - 26 * rn], hat: true, lean: 6 * rn, hop: 0, k: 35, ...(f > 1893 ? { hr: "whip" as const, R: [452, 440 - 30 * rn] as [number, number] } : {}) }); cay(WX - 1.02, Y, -0.8, "nervous", [-0.3, 1.0], go2(62.7, [0.3, 1.2, "open"], [0.44, 1.34, "open", -0.6]), { look: 0.8, facing: 1, free: "L" }); horseAt(WX + 1.85, Y, -0.6, 1.1, { dir: -1, wow: f > 1896 }); girl(WX + 0.66, Y + 0.1 * fl(7), 0.2, "laugh", [-0.26, 1.0 + 0.1 * rn, "fist"], f < 1896 ? [0.26, 1.0 - 0.1 * rn, "fist"] : go2(63.3, [0.26, 1.0, "fist"], [0.36, 1.6, "open"]), { look: -0.6, blob: false }); fans([[WX - 2.0, -2.8, GENT(1), "g1"], [WX - 0.9, -3.4, COOK, "cook"], [WX + 1.3, -3.5, DAME(0), "d0"]], Y, () => "watch", { i0: 130 }); gulls(2, WX, Y + 5, -10, 1.1); break; }
    case 36: { // not to fly
      mach(); const wg = Math.sin(t * 15) * (f < 1948 ? 1 : 0), ln = clamp01((f - 1938) / 8); mx(WX, Y, 0, 1, { L: [190, 560], R: f < 1949 ? [436 + 24 * wg, 420] : [412, 560], rp: f < 1949 ? "open" : "fist", rd: f < 1949 ? -1.5 + 0.2 * wg : undefined, lean: 5 * wg, k: 36 }); const m = ln < 1 ? Math.floor(t * 12) % 4 : 3; fx2("gu" + m, 420, 260, gullD(m), O3(WX + lerp(1.3, 0.02, ln), Y + lerp(2.7, 1.93, ln), 0.06), 0.5); const pk = glide01((f - 1932) / 8), J = cay(WX - 0.72 + 0.06 * pk, Y, -0.85, "grin", [-0.36, 1.7 + 0.03 * w9, "fist", -1.57], [0.3, 1.0], { look: 0.9, facing: 1, free: "R" }); model(J(-0.3, 1.94, 0.2), 0.7, 0.1 + 0.06 * w9); maid(WX + 0.78, Y, -1.7, "laugh", f < 1944 ? [-0.3, 0.9, "fist"] : [-0.4, 1.3 + 0.04 * w14, "open"], f < 1944 ? [0.3, 0.9, "fist"] : go2(64.8, [0.3, 0.9, "fist"], [-0.36, 1.5, "point", -2.4]), { look: -0.7, free: "R" }); break; }
  }
  return out;
};
