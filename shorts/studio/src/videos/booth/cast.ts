// The first vacuum cleaner: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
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
import { drawMax, MaxO, SITY, SOLE, hatD } from "./boothman";
import { SY } from "./world_sets";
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
  const grab = (at: V3, s: number, dn = 0.05, sz = 0.21) => { const [n] = eye(at); fx2("wrp" + s, 130, 130, (p) => wrap(p, 65, 65, s, 1, SK[0]), [at[0] - n[0] * dn, at[1] - n[1] * dn, at[2] - n[2] * dn], sz); };
  const held2 = (w: number, d: (at: V3) => void, dy = 0) => { d([(HL[0] + HR[0]) / 2, (HL[1] + HR[1]) / 2 + dy, HL[2] + 0.06]); for (const s of [-1, 1]) grab([(HL[0] + HR[0]) / 2 + s * w / 2, (s < 0 ? HL : HR)[1] + dy, HL[2]], s, 0.1); };
  const coinD = (p: Pen) => { p.ell(40, 40, 32, 32, "#ffc81a", 9); p.stroke([[40, 24], [40, 56]], 8, "#e09a1c"); };
  const rope = (key: string, A: V3, B: V3, w = 10) => span("rp" + key + w, 1000, 60, (p) => { p.stroke([[10, 30], [990, 30]], w * 2, INKC); p.stroke([[10, 30], [990, 30]], w, "#e0b070"); }, A, B, 10, 990);
  const horseAt = (x: number, y: number, z: number, sc: number, dir = 1, rate = 0) => { const ph = rate ? PH(t, rate, 16) : q(0.02 * Math.sin(t * 2.5), 60); fx2(`hs${ph}${dir}`, 860, 660, (p) => { if (dir < 0) { p.g.translate(860, 0); p.g.scale(-1, 1); } p.g.translate(10, 6); horse("#c98a5c", "#6e3426", ph)(p); }, O3(x, y + 1.06 * sc, z), 2.8 * sc); blob(out, ...O3(x - 0.3, y, z), 1.9 * sc); };
  const mouse = (x: number, y: number, z: number, d: number, w = 0.4) => fx2("mou" + d + (Math.floor(t * 12) % 2), 260, 150, (p) => { if (d < 0) { p.g.translate(260, 0); p.g.scale(-1, 1); } const k = Math.floor(t * 12) % 2 ? 9 : -9; p.stroke([[60, 100], [10, 80 + k]], 11); p.ell(120, 94, 70, 40, "#a89fc0", 12); p.ell(170, 54, 22, 22, "#d977a8", 10); p.ell(196, 92, 38, 30, "#a89fc0", 11); p.dot(206, 84, 6); p.dot(234, 96, 6); for (const u of [90, 150]) p.stroke([[u, 130], [u + k, 144]], 11); }, O3(x, y + 0.3 * w, z), w);
  const tumble = (x: number, y: number, z: number) => fx2("tmb", 260, 260, (p) => { for (let i = 0; i < 7; i++) { p.g.save(); p.g.translate(130, 130); p.g.rotate(i * 0.9); p.stroke(Array.from({ length: 13 }, (_, k): P2 => [(94 - 4 * i) * Math.cos(k * 0.52), 0.62 * (94 + 3 * i) * Math.sin(k * 0.52)]), 11, i % 2 ? "#a4532c" : INKC); p.g.restore(); } }, O3(x, y + 0.3 + 0.18 * fl(5), z), 0.62, { rot: -x * 3 });
  const nodeP = (p: Pen, c: string) => { p.stroke([[78, 150], [78, 30], [150, 14], [150, 126]], 13); p.stroke([[78, 40], [150, 24]], 20); p.ell(56, 154, 30, 23, c, 11); p.ell(128, 130, 30, 23, c, 11); };
  const notes = (n: number, x: number, y: number, z: number, w: number, h = 1.6) => { for (let k = 0; k < n; k++) { const u = (((t * (0.7 + 0.3 * hh(k, 3)) + k / n) % 1) + 1) % 1, c = k % 3, sz = 0.34 * Math.min(1, u * 6) * (1 - 0.7 * u * u); if (sz > 0.03) fx2("nte" + c, 200, 200, (p) => nodeP(p, ["#ffc81a", "#fff3de", "#d9352c"][c]), O3(x + (hh(k, 1) - 0.5) * w * (0.5 + u) + 0.14 * Math.sin(t * 6 + k), y + h * u, z + 0.05 * k), sz, { rot: 0.3 * Math.sin(t * 5 + k) }); } };
  const bow2 = (a: P2, c: P2, b: P2): P2[] => Array.from({ length: 9 }, (_, i) => { const u = i / 8, v = 1 - u; return [v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]] as P2; });
  const SYY = SY, HIP = (s: number): H2 => [s * 0.3, 0.84, "fist", 1.57];
  const INV0 = W1({ cut: "coat", shirt: "#fff3de", jacket: "#ffc81a", tie: "#d9352c", pants: "#4e4372", hat: "tophat", cap: "#4e4372", hair: "#1e1226", moustache: "#1e1226", skin: SK[1] }), CLN0 = W1({ cut: "vest", shirt: "#fff3de", jacket: "#d9352c", tie: "#ffc81a", pants: "#4e4372", hat: "cap", cap: "#d9352c", hair: "#6e3426", moustache: "#6e3426", skin: SK[3] }), KING0 = W1({ cut: "coat", shirt: "#ffffff", jacket: "#a8242c", tie: "#ffc81a", pants: "#fff3de", hat: "hair", hair: "#a89fc0", beard: "#a89fc0", moustache: "#a89fc0", skin: SK[1], build: "stout", belt: "#ffc81a" }), BISH0 = W1({ cut: "coat", shirt: "#ffffff", jacket: "#ffffff", tie: "#ffc81a", pants: "#ffffff", hat: "mitre", hair: "#e6dcf0", skin: SK[3] }), FOOT0 = W1({ jacket: "#d9352c", pants: "#fff3de", buttons: "#ffc81a", belt: "#fff3de", hat: "peruke", hair: "#ffffff", skin: SK[2] });
  const inv = who(1, INV0, "inv"), cln = (k: number) => who(2 + k, k ? { ...CLN0, moustache: undefined, hair: "#1e1226", skin: SK[2] } : CLN0, "cln" + k), king = who(9, KING0, "king"), king2 = who(9, { ...KING0, hat: "crown" }, "king2"), bish = who(10, BISH0, "bish"), foot = (k: number) => who(11 + k, FOOT0, "foot"), wait1 = who(13, WAIT, "wait"), lady = who(14, MODL, "modl");
  /** the restaurant chair with a red plush back; b = how far the plush is pulled out toward the lips */
  const plush = (x: number, y: number, z: number, b = 0, tilt = 0) => { fx2("psh" + q(b, 6), 640, 1200, (p) => { const W = "#a4532c", R = "#d9352c", D = "#a8242c"; for (const s of [-1, 1]) { p.poly([[320 + s * 190, 760], [320 + s * 250, 760], [320 + s * 236, 1180], [320 + s * 200, 1180]], W, 14); p.poly([[320 + s * 214, 60], [320 + s * 268, 60], [320 + s * 250, 800], [320 + s * 200, 800]], W, 14); p.ell(320 + s * 242, 44, 34, 34, "#ffc81a", 13); } p.poly([[104, 74], ...bow2([104, 74], [320, 10], [536, 74]), [516, 640], [124, 640]], W, 16);
    p.poly([[136, 116], ...bow2([136, 116], [320, 66], [504, 116]), [490, 612], [150, 612], [150, 420], [150 - 70 * b, 350], [146, 280]], R, 13); for (const y of [220, 360, 500]) for (const u of [230, 320, 410]) { p.ell(u, y, 12, 12, "#ffc81a", 6); p.stroke([[u - 40, y + 60], [u - 14, y + 16]], 7, D); } p.poly([[60, 690], ...bow2([60, 690], [320, 640], [580, 690]), [600, 800], [40, 800]], R, 16); p.poly([[40, 786], [600, 786], [590, 840], [50, 840]], W, 13); p.stroke([[110, 730], [530, 730]], 9, "#f06a5c"); }, O3(x, y + 0.75, z - 0.14), 0.84, { rot: tilt }); blob(out, ...O3(x, y, z), 1.1); };
  /** a lump of dust with its own outline */
  const lumpD = (k: number, c: string) => (p: Pen) => { const P: [number, number, number][] = [[90, 120, 56], [150, 84, 62], [212, 122, 54], [150, 142, 66]]; for (const [o, cc] of [[11, INKC], [0, c]] as const) for (const [x, y, r] of P) p.ell(x + 7 * Math.sin(k * 2 + x), y, r + o, r * 0.8 + o, cc, 0); p.stroke([[110, 104], [130, 84]], 9, "#d8d0dc"); p.stroke([[176, 120], [196, 108]], 8, "#d8d0dc"); };
  const lump = (at: V3, w: number, k = 0, rot = 0, c = "#a89fa8") => { if (w > 0.015) fx2("lmp" + (k % 3) + c, 300, 230, lumpD(k % 3, c), at, w, { rot }); };
  /** dust on its way from A to B: n lumps, `sp` trips a second, grown in the middle when `fat` */
  const flow = (n: number, A: V3, B: V3, sp: number, w: number, sw = 0.12, o: { grow?: boolean; from?: number; to?: number; c?: string } = {}) => { for (let k = 0; k < n; k++) { const u = (((t * sp + k / n) % 1) + 1) % 1, born = t - u / sp; if (o.from !== undefined && born < o.from) continue; if (o.to !== undefined && born > o.to) continue; const a = hh(k, 3) * 6.28, s = sw * (o.grow ? 0.3 + u : 1 - u); lump([lerp(A[0], B[0], u) + s * Math.cos(a + 3 * u), lerp(A[1], B[1], u) + s * Math.sin(a + 3 * u), lerp(A[2], B[2], u) + 0.02 * (k % 4)], w * (o.grow ? 0.4 + 0.9 * u : 1 - 0.55 * u) * Math.min(1, 7 * u, 7 * (1 - u)) * (0.7 + 0.5 * hh(k, 8)), k, t * 2 + k, o.c); } };
  /** a thick hose through points of the world, all at the depth of their middle */
  const hose = (key: string, PP: V3[], w = 0.13, c = "#5c5488", dn = 0, o: { /** the card stands at the depth of this point */ ref?: V3; /** only from point a to point b of the path, with flat ends: another piece carries on there */ part?: [number, number] } = {}) => { const m: V3 = o.ref ?? ([0, 1, 2].map((i) => PP.reduce((s0, v) => s0 + v[i], 0) / PP.length) as V3), [n, u3] = eye(m), cp = [cam.pos.x, cam.pos.y, cam.pos.z], far = m.reduce((s0, v, i) => s0 + (v - cp[i]) * n[i], 0), pr = PP.map((v0): P2 => { const z1 = v0.reduce((s0, v, i) => s0 + (v - cp[i]) * n[i], 0), v = v0.map((a, i) => cp[i] + ((a - cp[i]) * far) / z1 - m[i]); return [q(v[0] * cam.right.x + v[1] * cam.right.y + v[2] * cam.right.z, 60), q(v[0] * u3[0] + v[1] * u3[1] + v[2] * u3[2], 60)]; }), R = Math.ceil((Math.max(...pr.map((v) => Math.max(Math.abs(v[0]), Math.abs(v[1])))) + w + 0.35) * 5) / 5, C = 1200, k = C / 2 / R, X = pr.map((v): P2 => [C / 2 + v[0] * k, C / 2 - v[1] * k]), Q: P2[] = []; const at0 = (i: number) => X[Math.max(0, Math.min(X.length - 1, i))];
    for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j < 14; j++) { const u = j / 14, [a, b0, c0, d] = [at0(i - 1), at0(i), at0(i + 1), at0(i + 2)]; Q.push([0, 1].map((z) => 0.5 * (2 * b0[z] + (c0[z] - a[z]) * u + (2 * a[z] - 5 * b0[z] + 4 * c0[z] - d[z]) * u * u + (3 * b0[z] - a[z] - 3 * c0[z] + d[z]) * u ** 3)) as P2); } Q.push(X[X.length - 1]); if (o.part) { Q.splice(o.part[1] * 14 + 2); Q.splice(0, Math.max(0, o.part[0] * 14 - 1)); }
    card(out, `ho${key}${c}${w}${R}${o.part ?? ""}${X.join("|")}`, C, C, (p) => { const tube = (lw: number, col: string) => { p.g.lineCap = o.part ? "butt" : "round"; p.g.lineJoin = "round"; p.path(Q, false); p.g.strokeStyle = col; p.g.lineWidth = lw; p.g.stroke(); }; tube(w * k + 13, INKC); tube(Math.max(3, w * k - 9), c); let L = 0; const st = w * k * 0.75; for (let i = 1; i < Q.length; i++) { const dx = Q[i][0] - Q[i - 1][0], dy = Q[i][1] - Q[i - 1][1], l = Math.hypot(dx, dy) || 1; for (let s1 = st - (L % st); s1 < l; s1 += st) { const x = Q[i - 1][0] + (dx * s1) / l, y = Q[i - 1][1] + (dy * s1) / l, h = w * k * 0.4; p.stroke([[x - (dy / l) * h, y + (dx / l) * h], [x + (dy / l) * h, y - (dx / l) * h]], Math.max(3, w * k * 0.1), mix(c, INKC, 0.35)); } L += l; } }, [m[0] - n[0] * dn, m[1] - n[1] * dn, m[2] - n[2] * dn], 2 * R, 2 * R); };
  /** how much bigger a thing at a must be drawn to look the size it has at b */
  const dR = (a: V3, b: V3) => { const d = (v: V3) => Math.hypot(v[0] - cam.pos.x, v[1] - cam.pos.y, v[2] - cam.pos.z); return d(a) / d(b); };
  /** a hose that comes up outside the parlour window at x, over the sill and into the room */
  const inWin = (key: string, x: number, PP: V3[], ref: V3, w = 0.15, d = 0.42) => { const P: V3[] = [O3(x + d * 0.8, 1.2, -3.45), O3(x + d, 1.55, -3.45), O3(x + d * 0.8, 1.84, -3.45), O3(x, 1.98, -3.4), ...PP]; hose(key, P, w, "#5c5488", 0, { ref, part: [1, P.length - 1] }); };
  /** two gestures taking turns on this person's own clock */
  const alt = (i: number, a: H2, b: H2): H2 => { const { n, u } = beat(i); return n % 2 ? go2(t - u, a, b) : go2(t - u, b, a); };
  /** the cleaning wand: a brass tube from the hand down to a wide mouth on the floor */
  const wand = (A: V3, B: V3, w = 0.42) => { span("wnd", 900, 80, (p) => { p.stroke([[16, 40], [884, 40]], 46, INKC); p.stroke([[16, 40], [884, 40]], 24, "#ffc81a"); }, A, B, 16, 884, 0.04); fx2("wnh", 420, 170, (p) => { p.poly([[150, 14], [270, 14], [404, 110], [404, 156], [16, 156], [16, 110]], "#c8c0da", 15); p.stroke([[30, 140], [390, 140]], 17, INKC); }, [B[0], B[1] + 0.05, B[2] + 0.06], w); };
  /** the American's machine: a green box with a big trumpet that blows. b = how hard */
  const blower = (x: number, y: number, z: number, b: number, dir = 1): V3 => { const j = 0.015 * b * Math.sin(t * 40), a = q(b * 0.5 + 0.5 * b * Math.sin(t * 20), 3); fx2("blw" + a + dir + Math.floor(t * 9 * Math.min(1, b)) % 4, 900, 760, (p) => { if (dir < 0) { p.g.translate(900, 0); p.g.scale(-1, 1); } p.poly([[40, 250 - 20 * a], [430, 250 - 20 * a], [430, 660], [40, 660]], "#3f8f6a", 18); p.poly([[70, 285], [400, 285], [400, 325], [70, 325]], "#ffc81a", 9); for (const u of [110, 350]) { p.ell(u, 690, 56, 56, "#ffc81a", 15); p.ell(u, 690, 18, 18, INKC, 0); } p.ell(235, 480, 118, 118, "#c8c0da", 15); p.g.save(); p.g.translate(235, 480); p.g.rotate(Math.floor(t * 9 * Math.min(1, b)) % 4 * 0.4); for (let i = 0; i < 4; i++) { p.g.rotate(Math.PI / 2); p.poly([[-16, 0], [16, 0], [40, -92], [-22, -98]], "#4e4372", 9); } p.g.restore(); p.poly([[150, 150], [320, 150], [350, 240], [120, 240]], "#a4532c", 13);
    p.stroke([[430, 420], [560, 420], [640, 350]], 96, INKC); p.stroke([[430, 420], [560, 420], [640, 350]], 66, "#5c5488"); p.poly([[600, 300], [820, 130], [890, 330], [680, 400]], "#ffc81a", 17); p.ell(856, 230, 44, 108, "#4e2a50", 14); }, O3(x + j, y + 0.52, z), 1.25); blob(out, ...O3(x - 0.2 * dir, y, z), 1.6); return O3(x + dir * 0.56, y + 0.74, z + 0.1); };
  const throne = (x: number, y: number, z: number, w = 1.5) => { fx2("thn", 900, 1400, (p) => { const G = "#ffc81a", R = "#a8242c"; for (const s of [-1, 1]) { p.poly([[450 + s * 330, 1000], [450 + s * 410, 1000], [450 + s * 400, 1380], [450 + s * 340, 1380]], G, 15); p.poly([[450 + s * 290, 160], [450 + s * 370, 160], [450 + s * 360, 1040], [450 + s * 280, 1040]], G, 15); p.ell(450 + s * 330, 120, 50, 50, "#d9352c", 15); } p.poly([[130, 230], [300, 130], [450, 20], [600, 130], [770, 230], [740, 1000], [160, 1000]], G, 18); p.poly([[210, 270], [450, 130], [690, 270], [670, 960], [230, 960]], R, 13); p.ell(450, 96, 32, 32, "#4f62a8", 11); for (const y0 of [380, 560, 740]) for (const u of [320, 450, 580]) p.ell(u, y0, 14, 14, G, 7);
    p.poly([[90, 960], [810, 960], [830, 1110], [70, 1110]], R, 17); p.poly([[60, 1096], [840, 1096], [840, 1170], [60, 1170]], G, 14); for (const s of [-1, 1]) p.poly([[450 + s * 300, 760], [450 + s * 420, 760], [450 + s * 420, 840], [450 + s * 300, 840]], G, 14); }, O3(x, y + (w * 1400) / 1800, z), w); blob(out, ...O3(x, y, z), 1.7); };
  const crownD = (p: Pen) => { p.poly([[40, 250], [20, 90], [110, 160], [200, 30], [290, 160], [380, 90], [360, 250]], "#ffc81a", 17); p.poly([[36, 236], [364, 236], [364, 292], [36, 292]], "#d9352c", 14); for (const [x, y] of [[20, 80], [200, 24], [380, 80]]) p.ell(x + (x < 100 ? 12 : x > 300 ? -12 : 0), y, 22, 22, "#d9352c", 11); for (const x of [90, 200, 310]) p.ell(x, 264, 15, 15, "#a9d0fa", 8); };
  const cupD = (p: Pen) => { p.ell(130, 196, 118, 22, "#ffffff", 12); p.poly([[50, 70], [210, 70], [190, 160], [150, 188], [110, 188], [70, 160]], "#ffffff", 14); p.stroke([[212, 90], [250, 100], [240, 140], [198, 146]], 14); p.stroke([[66, 112], [196, 112]], 13, "#d977a8"); p.ell(130, 70, 78, 15, "#a4532c", 10); };
  const cup = (at: V3, s = 1) => { fx2("cup", 270, 230, cupD, [at[0], at[1] + 0.08, at[2] + 0.02], 0.27 * s); smoke("cp", [at[0], at[1] + 0.2, at[2] + 0.02], 2, 1.2, 0.12, 0.3, 0.04, 0, "255,250,240", 0.6); };
  const plate = (at: V3, w = 0.44) => fx2("plt", 420, 210, (p) => { p.ell(210, 160, 194, 34, "#ffffff", 13); p.poly([[90, 150], ...bow2([90, 130], [210, 10], [330, 130]), [330, 150]], "#c98a5c", 14); p.stroke([[150, 100], [180, 80]], 10, "#f0c090"); for (const x of [80, 344]) p.ell(x, 146, 26, 20, "#5f9e52", 9); }, at, w);
  const diners = (e: Expr, k = 0, x = 0) => { table(O3(x, 0, -1.75), "2.3,0.7,0.86,#fff3de,#a4532c"); for (const s of [-1, 1]) plate(O3(x + s * 0.62, 0.95, -1.62), 0.4); who(21, { ...GENT(1), hat: "hair" }, "g1b")(x - 0.96, 0, -2.45, e, k ? alt(21, [-0.4, 1.4, "open"], [-0.12, 1.36, "open", -0.5]) : alt(21, [-0.36, 1.05, "fist"], [-0.1, 1.25 + 0.05 * w9, "fist"]), k ? alt(23, [0.4, 1.42, "open"], [0.44, 1.25, "point", 0.2]) : [0.36, 1.05, "fist"], { look: 0.6, blob: false }); dame(3)(x + 0.86, 0.34, -2.45, e, k ? alt(24, [-0.18, 1.42, "open", -1.3], [-0.44, 1.5, "open"]) : [-0.36, 1.05 + 0.05 * w9, "fist"], k ? alt(25, [0.18, 1.42, "open", -1.8], [0.42, 1.2 + 0.05 * w14, "fist"]) : [0.36, 1.05, "fist"], { look: -0.6, blob: false }); };
  /** Booth's lips on the chair: where they touch is about J(478, 352) */
  const kiss = (x: number, z: number, sc: number, s: number, o: Partial<MaxO> = {}) => mx(x, 0, z, sc, { hat: false, L: [196, 566], lp: "fist", R: [548, 470], rp: "fist", lean: 30 + 34 * s, suck: s, k: id, ...o });
  const napkin = (at: V3, w: number, rot: number) => fx2("npk", 300, 240, (p) => { p.poly([[20, 60], [150, 14], [280, 70], [220, 210], [120, 170], [50, 220]], "#ffffff", 13); p.stroke([[110, 70], [130, 140]], 8, "#d8d0dc"); }, at, w, { rot });
  const speed = (n: number, x: number, y: number, z: number, w: number, h: number, dir: number) => { for (let k = 0; k < n; k++) { const u = (((t * 2.2 + hh(k, 2)) % 1) + 1) % 1; fx2("spl", 400, 24, (p) => p.poly([[4, 12], [396, 2], [396, 22]], "#ffffff", 0), O3(x + dir * (u - 0.5) * w, y + (hh(k, 4) - 0.5) * h, z), 0.5 * Math.sin(Math.PI * u) + 0.01, { rot: dir > 0 ? 0 : Math.PI }); } };
  /** the noise of the engine: white rings */
  const noise = (at: V3, w: number) => { for (const k of [0, 1, 2]) { const r = (((t * 1.6 + k / 3) % 1) + 1) % 1; fx2("wvv" + q(1 - r, 5), 700, 700, (p) => { p.g.lineWidth = 6 + 14 * (1 - q(1 - (1 - r), 5)); p.g.strokeStyle = "#ffffff"; p.g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * 6.2832, R = 320 + 14 * Math.sin(a * 14); p.g[i ? "lineTo" : "moveTo"](350 + R * Math.cos(a), 350 + R * Math.sin(a)); } p.g.stroke(); }, at, w * (0.3 + 0.9 * r)); } };
  /** the red machine: shaking engine, black smoke, a spinning wheel in its porthole */
  const van = (x: number, y: number, z: number, run = 1, name = "", yaw = 0) => { const j = run * 0.018 * Math.sin(t * 47), jy = run * 0.022 * Math.abs(Math.sin(t * 39)); veh("van", name, O3(x + j, y + jy, z), yaw); if (run) smoke("vsm", O3(x - 1.45 + j, y + 3.5, z + 0.1), 5, 1.3, 0.5, 1.5, -0.5, 0, "110,100,120", 0.8); fx2("fly" + (Math.floor(t * 14 * (run ? 1 : 0)) % 4), 320, 320, (p) => { p.g.translate(160, 160); p.g.rotate((Math.floor(t * 14 * (run ? 1 : 0)) % 4) * 0.26); for (let i = 0; i < 6; i++) { p.g.rotate(Math.PI / 3); p.stroke([[0, 0], [0, -146]], 34, INKC); p.stroke([[0, 0], [0, -146]], 15, "#c8c0da"); } p.ell(0, 0, 40, 40, "#d9352c", 13); }, O3(x + 1.27 + j, y + 1.61 + jy, z + 0.93), 0.62); return O3(x - 2.02, y + 1.2, z + 0.6); };
  const heart = (at: V3, w: number, rot = 0) => fx2("hrt", 200, 200, (p) => heartP(p, 100, 100, 78), at, w, { rot });
  const hearts = (n: number, x: number, y: number, z: number, w: number) => { for (let k = 0; k < n; k++) { const u = (((t * (0.6 + 0.3 * hh(k, 3)) + k / n) % 1) + 1) % 1; heart(O3(x + (hh(k, 1) - 0.5) * w + 0.08 * Math.sin(t * 5 + k), y + 0.9 * u, z), 0.24 * Math.min(1, 6 * u) * (1 - u * u), 0.3 * Math.sin(t * 4 + k)); } };
  /** the front row, from behind, along the bottom of the picture */
  const backs = (L: [number, number, number][], cheer = false, y0 = -0.5) => L.forEach(([x, z, k], n) => { const o = { ...(k % 3 === 0 ? DAME(k) : k % 3 === 1 ? GENT(k) : HAND(k)), back: true }, up = cheer || beat(70 + k).n % 3 === 0, w = 0.06 * Math.sin(t * 12 + k); guy(70 + k, o, "bk" + k, x, y0 + (cheer ? 0.12 * fl(8, n) : 0), z, "smile", up && k % 2 ? [-0.4, 1.7 + w, "open"] : [-0.34, 0.5], up && !(k % 2) ? [0.4, 1.7 - w, cheer ? "fist" : "open"] : [0.34, 0.5], { blob: false, sc: 0.92 }); });
  const rug = (key: string, x: number, z: number, w: number, h: number, clean: number) => fx2("rug" + key + q(clean, 40), 900, 700, (p) => { p.poly([[12, 12], [888, 12], [888, 688], [12, 688]], "#8a7a88", 18); const pat = (d: string, l: string) => { p.g.strokeStyle = l; p.g.lineWidth = 20; p.g.strokeRect(70, 70, 760, 560); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) p.poly([[170 + i * 140, 160 + j * 190], [210 + i * 140, 210 + j * 190], [170 + i * 140, 260 + j * 190], [130 + i * 140, 210 + j * 190]], d, 0); }; pat("#7a6a7a", "#9a8c96"); const y1 = 20 + 660 * clean; p.g.save(); p.g.beginPath(); p.g.rect(270, 20, 360, y1); p.g.clip(); p.g.fillStyle = "#d9352c"; p.g.fillRect(20, 20, 860, 660); pat("#ffc81a", "#fff3de"); p.g.restore(); if (clean > 0.02) for (const u of [270, 630]) p.stroke([[u, 22], [u, 20 + y1]], 9, "#fff3de"); }, O3(x, 0.045, z), w, { flat: true });

  switch (id) {
    case 1: { // the hook: lips on a restaurant chair
      const u = 0.86 + 0.14 * Math.sin(t * 16); kiss(-0.36, 0, 1.06, u, { hop: 10 * fl(9) }); plush(0.3, 0, -0.12, 0.6 + 0.4 * Math.sin(t * 16), 0.02 * w14); flow(9, O3(0.5, 1.42, 0.14), O3(0.02, 1.27, 0.2), 1.6, 0.17, 0.3); diners("shock", 1, 0.1);
      wait1(0.99, 0.05 * fl(9), -0.95, "shock", seq([0, [-0.4, 1.4 + 0.04 * w14, "open"]], [30, [-0.18, 1.42, "open", -1.3]]), [0.36, 1.5, "fist"], { look: -0.8, facing: -1 }); fx2("try", 400, 200, trayD, [HR[0] - 0.05, HR[1] + 0.14, HR[2]], 0.6, { rot: 0.2 * w14 }); break; }
    case 2: { // with his mouth: close
      const u = 0.9 + 0.1 * Math.sin(t * 20); kiss(-0.36, 0, 1.06, u, { puff: undefined }); plush(0.3, 0, -0.12, 0.7 + 0.3 * Math.sin(t * 20), 0.02 * w14); flow(12, O3(0.62, 1.55, 0.14), O3(0.03, 1.27, 0.2), 1.9, 0.15, 0.34); dame(1)(0.86, 0.3 + 0.04 * fl(8), -1.4, "shock", seq([0, [-0.18, 1.42, "open", -1.3]], [80, [-0.42, 1.5, "open"]]), seq([0, [0.18, 1.42, "open", -1.8]], [80, [0.42, 1.36, "open"]]), { look: -0.8 }); break; }
    case 3: { // he nearly choked
      const c = Math.max(0, Math.sin((f - 104) * 0.42)), J = mx(-0.05, 0, 0, 1.06, { hat: false, dust: 1, puff: f < 112 ? 0.8 : 0, L: f > 128 ? [262, 470 + 10 * w14] : [250, 440], lp: "open", ld: -1.2, R: f > 112 ? [470, 330 - 30 * c] : [360, 420], rp: "open", lean: 16 - 40 * c, hop: 24 * c, k: 3 }); if (f >= 110) flow(12, J(300, 352, 0.2), J(300 + 120, 200, 0.5), 1.5, 0.34, 0.7, { grow: true, from: S(110) }); plush(0.74, 0, -0.6, 0, 0.06 * c); diners(f > 114 ? "shock" : "nervous", 1, 0); wait1(-0.95, 0, -0.9, "nervous", seq([0, [-0.3, 1.0]], [114, [-0.4, 1.3 + 0.08 * w14, "open"]]), seq([0, [0.3, 1.0]], [116, [0.12, 1.28, "open", 2.6]]), { look: 0.8 }); break; }
    case 4: { // London, 1901
      people(120, -1.7, 0.02, 6, 0.09, 8); horseAt(lerp(3.4, 1.05, (f - 160) / 62), 0, -0.6, 0.95, -1, 1.2); mx(lerp(-1.5, -0.5, clamp01((f - 160) / 62)), 0, 1.2, 1, { mode: "walk", phase: PH(t, 1.7, 24), L: [170, 520 + 12 * fl(5)], R: [430, 520 - 12 * fl(5)], k: 4 }); kid(1)(1.15 - 0.1 * w9 * 0.2, 0.1 * fl(8), 1.0, "laugh", [-0.42, 1.5 + 0.05 * w14, "open"], [0.4, 1.1, "fist"], { look: -0.6 }); pigeons(5, 1.2, 1.6, S(178)); clouds(3, 9, 0.02, 4); smoke("chm", O3(-2.2, 7.2, -5.6), 4, 2.6, 1, 2, 0.8, 0, "150,140,160", 0.6); cat(0.78, 0, 1.7, 0.5); break; }
    case 5: { // the machine blows
      const on = f >= 250, b = on ? 1 : 0.15, M = blower(-0.42, SYY, -0.3, b); plush(0.72, SYY, -0.9, 0, on ? 0.05 + 0.04 * w14 : 0); inv(-0.95, SYY + (on ? 0.06 * fl(9) : 0), -0.95, on ? "laugh" : "proud", [-0.42, 1.5 + 0.05 * w14, "open"], on ? [0.36, 1.1, "fist"] : seq([0, [0.3, 1.0]], [238, [0.42, 1.3, "point", -0.2]]), { look: 0.7, facing: 1 }); if (on) { flow(8, M, O3(0.72, SYY + 1.0, -0.3), 2.6, 0.12, 0.1, { grow: true, from: S(250), c: "#ffffff" }); flow(16, O3(0.72, SYY + 0.9, -0.5), O3(0.9, SYY + 2.5, -0.3), 1.1, 0.42, 0.7, { grow: true, from: S(252) }); speed(5, 0.2, SYY + 0.9, 0, 1.0, 0.5, 1); } hand(1)(1.2, SYY + 0.05 * fl(10), -1.3, on ? "shock" : "neutral", on ? [-0.42, 1.4, "open", -1.2] : [-0.3, 1.0], on ? [0.3, 1.5, "fist", -2.2] : [0.3, 1.0], { look: -0.7 }); backs([[-0.8, 1.9, 1], [0.05, 2.1, 9], [0.84, 1.9, 3]], on, -0.72); break; }
    case 6: { // it flew up
      const u = clamp01((f - 294) / 26), M = blower(-0.42, SYY, -0.3, 1); plush(0.72, SYY, -0.9, 0, 0.05 + 0.04 * w14); void M; inv(-0.95, SYY, -0.95, "laugh", [-0.42, 1.5 + 0.05 * w14, "open"], [0.42, 1.6, "point", -1.2], { look: 0.5, facing: 1 }); for (let k = 0; k < 26; k++) { const r = 0.5 + 0.9 * u, a = k * 2.4, rr = r * Math.sqrt((k + 1) / 26); lump(O3(0.4 - 0.3 * u + 1.25 * rr * Math.cos(a + 0.6 * t), SYY + 1.6 + 1.7 * smooth(u) + 0.75 * rr * Math.sin(a + 0.6 * t), 0.1 + 0.03 * (k % 5)), 0.5 + 0.25 * hh(k, 4), k, Math.sin(t * 2 + k) * 0.4); } hand(1)(1.2, SYY + 0.05 * fl(10), -1.3, "shock", [-0.42, 1.5, "open", -1.2], [0.42, 1.56, "open"], { look: -0.7 }); break; }
    case 7: { // and came right back down, on everybody
      const hit = (k: number) => f > 343 + 3 * k, L: [number, number, number, Man][] = [[-0.95, -0.35, 0, gent(1)], [-0.32, -0.3, 1, dame(1)], [0.34, -0.32, 2, gent(3)], [0.98, -0.35, 3, dame(2)], [-0.7, -1.5, 4, hand(1)], [0.02, -1.5, 5, gent(2)], [0.74, -1.5, 6, dame(3)]]; for (const [x, z, k, m] of L) { const h = hit(k); const J = m(x, z < -1 ? 0.16 : 0, z, h ? (k % 3 === 0 ? "cry" : k % 3 === 1 ? "angry" : "dazed") : "grin", h ? [-0.2, 1.36 + 0.05 * Math.sin(t * 16 + k), "open", -1.2] : [-0.12 - 0.07 * Math.abs(w14), 1.14, "open", 0], h ? [0.4, 1.5 + 0.08 * Math.sin(t * 14 + k), k % 2 ? "fist" : "open"] : [0.12 + 0.07 * Math.abs(w14), 1.14, "open", 3.1], { look: 0.3 * (k % 3) - 0.3, fix: true, blob: false, roll: h ? 0.07 * Math.sin(t * 12 + k) : 0 }); if (h) { lump(J(0, 1.9, 0.12), 0.5, k, 0.1 * w9); if (f < 352 + 3 * k) smk("dh" + k, J(0, 1.85, 0.2), S(344 + 3 * k), 0.5); } }
      const v = (f - 324) / 26; for (let k = 0; k < 24; k++) { const y = lerp(3.6 + 1.2 * hh(k, 5), 0.9, clamp01((v - 0.3 * hh(k, 7)) / 0.8)); if (y > 1.0) lump(O3((hh(k, 1) - 0.5) * 2.8, y, 0.1 + 0.4 * hh(k, 2)), 0.42 + 0.3 * hh(k, 3), k, t * 2 + k); } break; }
    case 8: { // the engineer in the third seat
      const id2 = f >= 418; const J = mx(0, -0.05, -0.05, 1.05, { dust: 0.8, hat: true, L: f < 404 ? [210, 250 + 16 * w14] : [160, 470], lp: "open", R: id2 ? [450, 300 - 12 * w9] : [360, 420 + 8 * w9], rp: id2 ? "point" : "fist", rd: id2 ? -1.28 : undefined, hop: 22 * bump(S(418), 0.35), k: 8 }); if (f < 410) lump(J(300 + 3 * w14, 96, 0.14), 0.44 * (1 - glide01((f - 400) / 10)), 1, 0.1 * w14); if (id2) stars(J(300, 60, 0.2), 0.3);
      gent(3)(-0.82, 0, -0.35, "cry", [-0.1, 1.3 + 0.03 * w14, "fist"], [0.4, 1.3, "fist"], { look: 0.5, fix: true, blob: false, roll: 0.09 * fl(9), fo: { say: [0.8 * fl(9), 0.7, false] } }); dame(2)(0.84, 0, -0.35, id2 ? "shock" : "angry", id2 ? [-0.42, 1.4, "point", 2.8] : [-0.36, 1.6 + 0.07 * w14, "open"], [0.4, 1.55 + 0.07 * w14, "open"], { look: -0.7, blob: false }); hand(1)(-0.4, 0.16, -1.5, "nervous", [-0.4, 1.6 + 0.06 * w14, "open"], [0.3, 1.0], { blob: false }); gent(2)(0.42, 0.16, -1.5, "angry", [-0.3, 1.0], [0.42, 1.56 - 0.06 * w14, "fist"], { blob: false }); motes(14, 0, 1.8, 0.3, 2.6, "#a89fa8"); break; }
    case 9: { // he asks the inventor
      const x = lerp(-1.4, -0.52, glide01((f - 446) / 26)), wk = f < 470; mx(x, SYY, 0.1, 1, { mode: wk ? "walk" : "stand", phase: PH(t, 1.9, 24), dust: 0.5, L: [160, 520], R: wk ? [440, 500] : [474, 420 - 12 * w9], rp: "open", k: 9 }); inv(0.5, SYY, -0.1, f > 466 ? "stern" : "proud", f > 466 ? [-0.36, 1.1, "fist", 2.8] : [-0.42, 1.5 + 0.05 * w14, "open"], [0.42, 1.0 + 0.03 * w9, "fist"], { look: f > 466 ? -0.8 : 0.6, facing: f > 466 ? -1 : 0 }); blower(1.2, SYY, -1.5, 0.1, 1); hand(1)(0.02, SYY, -1.5, f > 466 ? "shock" : "grin", alt(91, [-0.3, 0.9, "fist"], [-0.12, 1.36, "open", -0.5]), alt(92, [0.3, 0.86, "fist"], [0.3, 1.64, "fist", -2.2]), { look: -0.4 }); trail(3, O3(0.1, SYY, -1.5), 0.4, 0.3, "170,160,170"); backs([[-0.75, 2.0, 3], [0.75, 1.9, 1]]); break; }
    case 10: { // why not suck it up instead?
      const sk = f >= 506 && f < 526, J = mx(-0.4, SYY, 0, 1, { dust: 0.4, L: sk ? [250 + 40 * Math.sin(t * 10), 430] : [170, 430 - 14 * w9], lp: "open", ld: sk ? 0 : undefined, R: sk ? [470 - 60 * fl(5), 420] : f >= 526 ? [470, 330 - 12 * w14] : [470, 440 + 14 * w9], rp: f >= 526 ? "point" : "open", rd: f >= 526 ? -1.28 : sk ? 3.1 : undefined, lean: 10, k: 10 }); if (sk) flow(6, J(600, 420, 0.2), J(380, 370, 0.2), 1.8, 0.12, 0.16); inv(0.48, SYY, -0.15, f > 520 ? "angry" : "stern", f > 520 ? [-0.34, 1.0, "fist", 2.8] : alt(93, [-0.1, 1.24, "fist"], [-0.34, 1.0, "fist", 2.8]), [0.36, 1.0, "fist", 0.4], { look: -0.8, facing: -1, fix: true }); break; }
    case 11: { // impossible!
      const y = SYY + 0.05 * bump(S(558), 0.3); inv(0, y, 0, "angry", seq([0, [-0.34, 1.0, "fist", 2.8]], [554, [-0.44, 1.5 + 0.03 * w14, "open"]]), seq([0, [0.36, 1.0, "fist", 0.4]], [556, [0.44, 1.5 - 0.03 * w14, "open"]]), { look: -0.4, facing: -1, fix: true, roll: 0.04 * w14, sc: 1.05, fo: { say: f >= 556 && f <= 584 ? sayAt(f, 556, 584) : null } }); hand(1)(0.6, SYY, -1.6, "shock", [-0.4, 1.4, "open"], [0.4, 1.4, "open"], { look: -0.5 }); if (f > 556 && f < 582) for (const s of [-1, 1]) for (const k of [0, 1, 2]) fx2("tpl", 200, 60, (p) => p.poly([[8, 30], [192, 8], [192, 52]], "#ffc81a", 9), O3(s * (0.36 + 0.03 * w14), y + 1.75 + 0.17 * k, 0.1), 0.17, { rot: s > 0 ? 0.2 + 0.3 * k : Math.PI - 0.2 - 0.3 * k }); break; }
    case 12: { // said the inventor: Booth is blown back
      const st = bump(S(598), 0.25); inv(0.62, SYY + 0.1 * st, -0.1, "angry", [-0.46, 1.2 + 0.03 * w14, "point", 3.1], [0.42, 1.4 + 0.04 * w9, "fist"], { look: -0.9, facing: -1, fix: true, roll: 0.06 * w14 }); dust("stp", O3(0.5, SYY, 0.1), S(603), 0.6); mx(-0.62 - 0.08 * glide01((f - 590) / 8), SYY, 0, 1, { hat: f <= 594, L: [150, 400 + 8 * w14], R: [440, 380 + 8 * w14], lp: "open", rp: "open", lean: -26, k: 12 }); if (f > 594) { const u = (f - 594) / 30; fx2("bwl", 420, 300, (p) => { p.g.translate(-90, -20); hatD(p, 0); }, O3(-0.62 - 0.3 * u, SYY + 1.8 + 1.4 * u * (1 - u), 0.12), 0.6, { rot: 2.4 * u }); } hand(1)(-0.1, SYY, -1.6, f > 600 ? "shock" : "nervous", [-0.18, 1.42, "open", -1.3], [0.18, 1.42, "open", -1.8], { look: 0.3 }); break; }
    case 13: { // and he walked away
      const x = 0.4 + 0.034 * Math.max(0, f - 632); if (x < 2.4) guy(1, { ...INV0, back: f > 632 }, "inv" + (f > 632), x, SYY + 0.05 * fl(8), -0.6, "angry", [-0.34, 0.9 + 0.1 * w9, "fist"], [0.34, 0.9 - 0.1 * w9, "fist"], { roll: 0.05 * w9 }); trail(3, O3(x - 0.2, SYY, -0.6), -0.4, 0.3, "214,188,150"); const th = f >= 650; mx(-0.42, SYY, 0.05, 1, { L: th ? [160, 440] : [140, 440 - 30 * bump(S(638), 0.4)], lp: th ? "fist" : "open", R: th ? [476, 306 + 5 * w14] : [460, 440 - 30 * bump(S(638), 0.4)], rp: th ? "point" : "open", rd: th ? 3.3 : undefined, k: 13 }); hand(1)(0.32, SYY, -1.7, "whistle", [-0.4 - 0.14 * w9, 0.6, "fist"], [0.2 - 0.14 * w9, 0.8, "fist"], { look: -0.4 }); kid(2)(-1.05, SYY, -0.9, "laugh", [-0.3, 0.9], [0.42, 1.2 + 0.05 * w14, "point", -0.2], { look: 0.8 }); break; }
    case 14: { // so Booth went to a restaurant
      const x = lerp(-0.2, 0.25, glide01((f - 672) / 34)); diners("grin", 0, 0.1); plush(0.72, 0, 0.25, 0); mx(x - 0.4, 0, 0.1, 1, { mode: f < 706 ? "walk" : "stand", phase: PH(t, 1.7, 24), hat: true, L: [160, 520], R: f < 706 ? [430, 500] : [466, 430], rp: "open", k: 14 }); wait1(-1.0, 0, -0.7, "smile", seq([0, [-0.3, 1.0]], [690, [-0.05, 1.05, "open", 0.2]], [712, [-0.42, 1.4, "open"]]), [0.4, 1.28 + 0.02 * w9, "fist"], { look: 0.8, roll: 0.14 * bump(S(690), 0.7) }); fx2("try", 400, 200, trayD, [HR[0], HR[1] + 0.13, HR[2]], 0.56, { rot: 0.05 * w9 }); cat(1.02, 0, 0.9, 0.5); break; }
    case 15: { // he put his lips on a chair
      const s = glide01((f - 750) / 6), a = f < 748; kiss(-0.4 + 0.04 * (1 - s), 0.24, 1, s, a ? { suck: 0, lean: 0, L: [170, 500], R: [452, 430] } : {}); plush(0.3, 0, -0.12, 0.6 * s); diners(f > 756 ? "shock" : "smile", f > 758 ? 1 : 0, 0.1); wait1(1.0, 0, -0.9, f > 756 ? "shock" : "whistle", f > 758 ? [-0.42, 1.3, "point", 2.9] : [-0.12, 1.1 + 0.05 * w14, "fist"], f > 758 ? [0.4, 1.5, "open"] : [0.1, 1.2 - 0.05 * w14, "fist"], { look: -0.8 }); break; }
    case 16: { // and he breathed in: the whole room
      const k0 = glide01((f - 796) / 8), M = O3(0.02, 1.2, 0.25); kiss(-0.36, 0, 1, 1, { hop: 16 * fl(10) * k0, lean: 64 + 5 * w14 * k0 }); plush(0.3, 0, -0.12, 1, 0.05 * w14 * k0); flow(18, O3(0.75, 1.7, 0.1), M, 2.2, 0.2, 0.6, { from: S(796) }); speed(9, 0.8, 1.3, 0.1, 1.4, 1.6, -1); for (let k = 0; k < 5; k++) { const u = clamp01((f - 798 - 5 * k) / 22), A = O3([-0.6, 0.76, 1.1, 0.2, -1.0][k], [1.9, 1.0, 1.95, 1.0, 1.2][k], -1.5); if (u > 0 && u < 1) { const e = u * u, at: V3 = [lerp(A[0], M[0], e), lerp(A[1], M[1], e) + 0.5 * Math.sin(Math.PI * u), lerp(A[2], M[2], e)]; if (k % 2) napkin(at, 0.4 * (1 - 0.6 * e), t * 8); else fx2("hto", 240, 160, hat1D(["#372c52", "#a4532c", "#3f8f6a"][k >> 1]), at, 0.5 * (1 - 0.6 * e), { rot: t * 7 }); } }
      const ln = -0.16 * k0; table(O3(0.1, 0, -1.75), "2.3,0.7,0.86,#fff3de,#a4532c"); gent(1)(-0.98, 0, -2.45, "shock", [-0.4, 1.3, "open"], [0.4, 1.0, "fist"], { look: 0.4, roll: ln, blob: false }); dame(3)(0.95, 0.34, -2.45, "shock", [-0.4, 1.3 + 0.05 * w14, "open"], [0.2, 1.75, "open", -1.8], { look: -0.6, roll: -ln, blob: false }); wait1(1.2, 0, -0.7, "shock", [-0.5, 1.2, "open"], seq([0, [0.44, 1.1 + 0.08 * w14, "open"]], [806, [0.2, 1.72, "open", -1.8]]), { look: -0.8, roll: 0.06 * k0 }); break; }
    case 17: { // a mouthful of dust
      const pf = f < 872 ? 0.7 + 0.3 * glide01((f - 832) / 14) + 0.06 * w14 : 1; const J = mx(0, 0, 0, 1.05, { hat: false, dust: 1, puff: pf, L: [200, 440 + 8 * w14], lp: "open", ld: -1.2, R: [402, 440 - 8 * w14], rp: "open", rd: -1.9, hop: 6 * fl(12), k: 17 }); flow(5, J(330, 352, 0.2), J(430, 260, 0.2), 1.2, 0.12, 0.2, { grow: true }); wait1(0.62, 0, -1.3, "nervous", seq([0, [-0.4, 1.3, "point", 2.8]], [856, [-0.12, 1.3, "open", -0.5]]), seq([0, [0.3, 1.0]], [856, [0.4, 1.5 + 0.05 * w14, "open"]]), { look: -0.7 }); dame(1)(-0.7, 0, -1.7, "shock", seq([0, [-0.18, 1.42, "open", -1.3]], [858, [-0.4, 1.2, "point", 0.2]]), seq([0, [0.18, 1.42, "open", -1.8]], [866, [0.4, 1.5 + 0.05 * w14, "open"]]), { look: 0.7 }); break; }
    case 18: { // it worked!
      mx(0, 0, 0.05, 1.03, { hat: false, dust: 0.8, L: [130, 330 - 16 * w14], lp: "fist", R: [462, 330], hr: "hanky", hop: 40 * fl(6.5), k: 18 }); confetti(8, 0.6, 2, 4, 3); diners("laugh", 1, 0); const cl = Math.abs(w14); wait1(0.95, 0.1 * fl(8), -0.8, "laugh", [-0.1 - 0.08 * cl, 1.14, "open", 0], [0.1 + 0.08 * cl, 1.14, "open", 3.1], { look: -0.6 }); kid(1)(-0.86, 0.16 * fl(8, 1), -0.5, "laugh", alt(94, [-0.42, 1.5, "open"], [-0.5, 1.0, "fist"]), alt(95, [0.42, 1.5, "open"], [0.5, 1.2, "point", -0.3]), { look: 0.6 }); plush(-0.7, 0, -1.1, 0, 0.1); break; }
    case 19: { // he built a machine
      const st = Math.max(0, Math.sin((f - 926) * 0.45)), J = mx(-0.42, 0, 0, 1, { hat: false, L: [250, 520], R: [470 + 40 * st, 300 + 130 * st], hr: "hammer", lean: 10, hop: 5 * st, k: 19 }); void J; fx2("eng" + (Math.floor(t * 8) % 3), 900, 760, (p) => { const r = (Math.floor(t * 8) % 3) * 0.35; p.poly([[60, 420], [840, 420], [840, 700], [60, 700]], "#d9352c", 18); p.stroke([[90, 660], [810, 660]], 15, "#ffc81a"); p.poly([[120, 180], [380, 180], [380, 424], [120, 424]], "#c8c0da", 16); p.stroke([[150, 240], [350, 240]], 10); p.stroke([[150, 300], [350, 300]], 10); p.poly([[210, 60], [290, 60], [290, 184], [210, 184]], "#7a7098", 14); p.ell(610, 330, 190, 190, "#ffc81a", 17); p.ell(610, 330, 140, 140, "#4e2a50", 12); p.g.save(); p.g.translate(610, 330); p.g.rotate(r); for (let i = 0; i < 6; i++) { p.g.rotate(Math.PI / 3); p.stroke([[0, 0], [0, -136]], 32, INKC); p.stroke([[0, 0], [0, -136]], 13, "#ffc81a"); } p.ell(0, 0, 36, 36, "#d9352c", 12); p.g.restore(); }, O3(0.42, 0.62, -0.55), 1.5); blob(out, ...O3(0.42, 0, -0.55), 2); if (st > 0.85) stars(O3(0.22, 1.12, 0.25), 0.3); for (let k = 0; k < 6; k++) { const v = (((t * 2.2 + k / 6) % 1) + 1) % 1; fx2("spk", 60, 60, (p) => p.ell(30, 30, 16, 16, "#ffc81a", 0), O3(0.18 + 0.5 * v * Math.cos(k * 2), 0.95 + 0.7 * v - 1.1 * v * v, 0.24), 0.07 * (1 - v)); } cln(0)(0.98, 0.05 * (st > 0.7 ? 1 : 0), -0.95, st > 0.7 ? "pained" : "grin", alt(96, [-0.4, 1.1, "fist"], [-0.42, 1.55, "open"]), alt(97, [0.1, 1.05, "fist"], [0.3, 1.62, "fist", -2.2]), { look: -0.6 }); hose("sh", [O3(1.0, 1.1, -0.7), O3(0.75, 0.6, -0.2), O3(0.5, 0.12, 0.2), O3(0.95, 0.1, 0.3)], 0.12); smoke("esm", O3(0.0, 1.2, -0.6), 4, 1.1, 0.3, 0.9, 0.1, 0, "170,160,180", 0.7); mouse(0.1 + 0.5 * Math.sin(t * 1.4), 0, 0.7, Math.cos(t * 1.4) > 0 ? 1 : -1, 0.3); break; }
    case 20: { // as big as a van
      van(0.1, 0, -0.9, f > 984 ? 1 : 0); mx(-0.65, 0, 0.9, 1, { L: [130, 400], lp: "open", R: [470, 250 - 16 * w9], rp: "open", hop: 26 * bump(S(985), 0.35), k: 20 }); fans([[0.35, 0.6, GENT(1), "g1"], [1.05, 0.75, DAME(1), "d1"], [1.7, 0.4, HAND(1), "h1"], [-1.6, 0.4, DAME(3), "d3"]], 0, (tt) => (tt > S(985) ? "cheer" : "watch"), { i0: 130 }); kid(1)(0.66, 0.1 * fl(8), 1.6, "laugh", [-0.42, 1.4, "point", 2.4], [0.42, 1.4 + 0.05 * w14, "open"], { look: -0.4, sc: 0.8 }); pigeons(4, 0.6, 1.6, S(986)); break; }
    case 21: { // horses pulled it
      const x = TT.vanX(f); van(x, 0, -0.6, 1); horseAt(x + 3.75, 0, -1.0, 1.1, 1, 1.7); horseAt(x + 3.45, 0, -0.35, 1.1, 1, 1.7); const J = mx(x + 2.28, 1.16 + 0.03 * fl(9), -0.2, 0.92, { mode: "sit", L: [240, 520 + 8 * w9], R: [400, 510 - 8 * w9], k: 21 }); rope("rn1", J(400, 510, 0.14), O3(x + 4.25, 1.62, -0.3), 5); trail(4, O3(x - 1.4, 0, 0.2), -0.9, 0.5, "226,206,180"); people(140, -2.6, 0.02, 5, 0.06, 9); const kx = x + 1.15 + 0.2 * Math.sin(t); kid(2)(kx, 0.14 * fl(8), 1.4, "laugh", alt(98, [-0.42, 1.4 + 0.06 * w14, "open"], [-0.5, 0.95, "fist"]), alt(99, [0.42, 1.5, "point", -0.4], [0.5, 1.1, "fist"]), { look: 0.6, roll: -0.08 }); break; }
    case 22: { // it stayed in the street
      van(0.55, 0, -1.2, 0.5); horseAt(-1.6, 0, -0.9, 1.0, -1, 0); mx(-0.62, 0, 0.55, 1, { L: [160, 520], R: f > 1062 ? [470, 330 - 10 * w9] : [450, 480], rp: f > 1062 ? "point" : "fist", rd: -0.9, k: 22 }); cln(0)(0.4, 0.03 * fl(8), 0.7, f > 1066 ? "laugh" : "smile", [-0.3, 0.86 + 0.08 * w9, "fist"], [0.3, 0.96 - 0.08 * w9, "fist"], { look: -0.5, fix: false }); hose("cl", [O3(1.7, 1.0, 0.1), O3(1.1, 0.3, 0.7), HR, HL, O3(-0.12, 0.42, 0.8)], 0.12, "#5c5488", 0, { ref: O3(0.4, 0.9, 0.74) }); fx2("nzz", 200, 200, (p) => p.poly([[64, 12], [136, 12], [184, 150], [184, 186], [16, 186], [16, 150]], "#ffc81a", 15), O3(-0.14, 0.36, 0.84), 0.26, { rot: -0.25 }); for (const s of [-1, 1]) grab(s < 0 ? HL : HR, s, 0.08); cop(1.08, 0, -0.1, "stern", [-0.13, 1.0, "fist"], [0.2, 0.95 + 0.06 * w9, "fist"], { look: -0.7 }); cat(0.75, 0, 1.3, 0.5); pigeons(3, -0.8, 1.8, S(1070)); break; }
    case 23: { // long hoses went in
      const u = glide01((f - 1092) / 24), W = O3(-0.1, 3.3, -2.72), A = O3(0.2, 0.9, -0.1), E: V3 = [lerp(A[0], W[0], u), lerp(A[1], W[1], u) + 0.5 * Math.sin(Math.PI * u), lerp(A[2], W[2], u)], F = O3(0.05, 0.16, 0.3); van(2.6, 0, -1.2, 1); cln(1)(-0.1, 2.36, -3.5, f > 1112 ? "laugh" : "whistle", f > 1114 ? [-0.13, 0.98 + 0.03 * w14, "fist", 0] : [-0.42, 1.5 + 0.06 * w14, "open"], f > 1114 ? [0.13, 0.9 + 0.03 * w14, "fist", 3.1] : [0.4, 1.3, "open"], { look: -0.1, blob: false, dn: f > 1114 ? 0.95 : 0.1 }); const M = O3(-0.3, 1.7, -1.6), V0 = [O3(0.75, 1.1, 0.0), O3(0.45, 0.5, 0.1), F, O3(-0.28, lerp(0.4, 0.9, u), -0.3)]; hose("up", [...V0, u < 1 ? [lerp(F[0], E[0], 0.7) - 0.2 * (1 - u), lerp(F[1], E[1], 0.55), lerp(F[2], E[2], 0.7)] : M, E], 0.16, "#5c5488", 0, { ref: O3(0, 1, 0.32) }); if (f > 1114) for (const [h, s] of [[HL, -1], [HR, 1]] as const) { const zz = O3(0, 0, 0.4)[2], kk = (cam.pos.z - zz) / (cam.pos.z - h[2]); grab([cam.pos.x + (W[0] + 0.02 * s - cam.pos.x) * kk, cam.pos.y + (h[1] - cam.pos.y) * kk, zz], s, 0, 0.3 * kk); } dame(1)(-2.5, 2.36, -3.6, "grin", alt(90, [-0.3, 1.1], [-0.12, 1.36, "open", -0.5]), [0.4, 1.5 + 0.06 * w14, "open"], { look: 0.6, blob: false }); dame(2)(2.5, 2.36, -3.6, "smile", [-0.4, 1.5 + 0.06 * w14, "open"], [0.3, 1.1], { look: -0.6, blob: false }); mx(-0.95, 0, -0.1, 1, { L: [150, 330 - 10 * w9], lp: "open", R: [450, 290 + 10 * w9], rp: "point", rd: -1.1, k: 23 }); cln(0)(0.75, 0.04 * fl(9), 0.35, "grin", [-0.4, 1.2 + 0.14 * w9, "fist"], [-0.1, 0.95 + 0.14 * w9, "fist"], { look: -0.6 }); break; }
    case 24: { // through the windows
      const u = TT.noseIn(f), H = O3(lerp(0.0, 0.1, u), lerp(2.0, 1.15, u) + 0.05 * w9 * u, lerp(-3.3, -0.75, u)); if (u > 0.02) inWin("in", 0, u > 0.5 ? [O3(-0.12, 1.75, lerp(-3.3, -2.2, u)), H] : [H], H, 0.17); fx2("noz", 260, 200, (p) => { p.poly([[90, 10], [170, 10], [240, 130], [240, 186], [20, 186], [20, 130]], "#ffc81a", 15); p.ell(130, 172, 96, 20, INKC, 0); }, [H[0], H[1], H[2] + 0.08], 0.34); if (u > 0.3) flow(8, [H[0] - 0.3, 0.3, H[2] + 0.4], H, 1.8, 0.16, 0.4); dame(1)(-0.72, 0.08 * bump(S(1136), 0.3), -0.7, f > 1134 ? "shock" : "smile", seq([0, [-0.3, 1.0]], [1136, [-0.42, 1.5, "open"]], [1158, [-0.18, 1.42, "open", -1.3]]), seq([0, [0.3, 1.0]], [1138, [0.4, 1.4, "open"]], [1154, [0.46, 1.15, "point", 0]]), { look: 0.7 }); dame(3)(0.85, 0.08 * bump(S(1140), 0.3), -0.9, f > 1138 ? "shock" : "whistle", seq([0, [-0.12, 1.1]], [1140, [-0.18, 1.42, "open", -1.3]], [1156, [-0.42, 1.3, "point", 2.9]]), seq([0, [0.12, 1.1]], [1140, [0.18, 1.42, "open", -1.8]], [1156, [0.3, 1.0]]), { look: -0.7 }); cat(0.45, 0.2 * bump(S(1138), 0.4), 0.0, 0.55); break; }
    case 25: { // it was so loud
      const j = 0.03 * Math.sin(t * 44); van(0.1, 0, -1.0, 1.7); { const P: V3[] = [O3(-1.95, 1.1, -0.2), O3(-1.75, 2.0, -1.2), O3(-1.0 + j, 3.0, -2.4), O3(-0.46, 3.46, -2.8), O3(-0.26, 3.42, -3.12), O3(-0.18, 2.7, -3.25)], za = O3(-0.9, 2.5, 0), zb = O3(-0.2, 3, -3.12); hose("up", P, 0.15, "#5c5488", 0, { ref: za, part: [0, 3] }); hose("up3", P, 0.15 * dR(zb, za), "#5c5488", 0, { ref: zb, part: [3, 5] }); } noise(O3(1.3, 1.7, 0.1), 2.4); const EAR = (s1: number): H2 => [s1 * 0.27, 1.5 + 0.02 * w14, "open", -1.57 + s1 * 0.2]; dame(1)(-2.45, 2.36, -3.55, f > 1194 ? "angry" : "pained", EAR(-1), seq([0, EAR(1)], [1194, [0.46, 1.15 + 0.1 * w14, "point", 0]]), { blob: false, fix: true, roll: 0.05 * Math.sin(t * 17) }); gent(1)(0.24, 2.36, -3.55, "angry", alt(81, [-0.3, 1.0, "fist"], [-0.12, 1.3, "open", -0.5]), [0.44, 1.5 + 0.12 * w14, "fist"], { blob: false, look: -0.6 }); dame(2)(2.45, 2.36, -3.55, "shock", seq([0, EAR(-1)], [1196, [-0.44, 1.2, "point", 2.8]]), seq([0, [0.4, 1.0]], [1200, [0.3, 1.66, "fist", -2.2]]), { blob: false });
      mx(-0.95, 0, 0.6, 1, { L: [146, 330], R: f < 1192 ? [454, 330] : [486, 330 - 16 * w14], lp: "open", rp: "open", ld: -1.3, rd: f < 1192 ? -1.8 : undefined, hop: 8 * fl(20), k: 25 }); hand(1)(0.2, 0.05 * fl(14), 0.7, "pained", seq([0, [-0.3, 1.0]], [1180, EAR(-1)]), seq([0, [0.3, 1.0]], [1183, EAR(1)], [1200, [0.44, 1.35 + 0.1 * w14, "open"]]), { fix: true, roll: 0.05 * w14 }); dame(3)(1.2, 0.05 * fl(14, 1), 0.6, "angry", seq([0, [-0.24, 1.76, "fist", -1]], [1200, [-0.5, 1.3, "point", 2.9]]), seq([0, [0.24, 1.76, "fist", -2]], [1204, [0.44, 1.5 + 0.1 * w14, "fist"]]), { look: -0.5, fix: true }); pigeons(6, -0.2, 1.4, S(1178)); break; }
    case 26: { // it scared other horses
      const bx2 = TT.boltX(f), sc = f >= 1230, ph = sc ? q(-0.42 * Math.max(0, Math.sin(((f - 1230) / 18) * Math.PI)) * (f < 1248 ? 1 : 0) + (f < 1244 ? 0 : 0.13 * Math.sin((f - 1244) * 0.8)), 12) : 0; van(3.1, 0, -1.2, 1); noise(O3(1.35, 1.9, -0.2), 1.1); fx2("hsw" + (sc ? 1 : 0) + ph + PH(t, sc ? 3.2 : 0.4, 16), 860, 700, (p) => { p.g.translate(850, 30); p.g.scale(-1, 1); if (ph) { p.g.translate(200, 420); p.g.rotate(ph); p.g.translate(-200, -420); } horse("#a89fc0", "#4e4372", PH(t, sc ? 3.2 : 0.4, 16), sc ? 0.8 : 0.1, sc)(p); }, O3(0.35 + bx2, 1.12, 0.1), 2.7); blob(out, ...O3(0.35 + bx2, 0, 0.1), 3); if (sc) { trail(5, O3(1.3 + bx2, 0, 0.2), 0.9, 0.5, "226,206,180"); sweat(O3(-0.5 + bx2, 0.4, 0.4)); } const run = f > 1238; cop(-1.2 - 0.03 * Math.max(0, f - 1240), 0.12 * (run ? fl(12) : 0), -0.9, sc ? "shock" : "neutral", sc ? [-0.42, 1.5, "open"] : HIP(-1), sc ? [0.42, 1.5 + 0.05 * w14, "open"] : [0.3, 1.0], { look: 0.8 }); hand(2)(0.95, 0.1 * (sc ? fl(10) : 0), -0.7, sc ? "shock" : "whistle", sc ? [-0.5, 1.2, "point", 2.9] : [-0.3, 0.9], sc ? [0.42, 1.6, "fist"] : [0.36, 1.1, "fist"], { look: -0.7 }); dame(2)(1.75, sc ? 0.1 * fl(9) : 0, -1.9, sc ? "shock" : "smile", sc ? [-0.4, 1.5, "open"] : [-0.12, 1.0], sc ? [0.4, 1.5, "open"] : [0.12, 1.02], { look: 0.4 }); break; }
    case 27: { // Booth got fined
      const g = f >= 1284; cop(0.56, 0, 0, "angry", g ? go2(S(1284), [-0.2, 1.2, "fist"], [-0.32, 0.98 + 0.02 * w14, "fist"]) : [-0.13, 1.12, "fist"], g ? [0.32, 0.86, "fist", 1.57] : [0.1 + 0.03 * w14, 1.2, "fist"], { look: -0.8, facing: -1, fix: true }); if (!g) { fx2("nbk", 240, 280, (p) => { p.poly([[14, 14], [226, 14], [226, 266], [14, 266]], "#fff3de", 14); for (const y of [80, 124, 168]) p.stroke([[50, y], [190, y]], 11, "#a89fc0"); p.stroke([[20, 30], [220, 30]], 20, "#d9352c"); }, [HL[0] + 0.02, HL[1] + 0.06, HL[2] - 0.02], 0.27); grab(HL, -1, 0.06); } if (g) { const P: V3 = [HL[0] - 0.17, HL[1] + 0.02, HL[2] + 0.02]; fx2("fin", 300, 360, (p) => { p.poly([[14, 20], [286, 12], [284, 348], [16, 340]], "#fff3de", 15); p.g.font = "900 104px 'Liberation Sans', Arial, sans-serif"; p.g.textAlign = "center"; p.g.fillStyle = "#d9352c"; p.g.fillText("FINE", 150, 130); for (const y of [190, 236, 282]) p.stroke([[54, y], [y > 250 ? 170 : 246, y - 4]], 13, "#a89fc0"); }, P, 0.4, { rot: 0.05 + 0.04 * w9 }); grab([HL[0] + 0.01, HL[1], HL[2] + 0.03], 1, 0.06); }
      mx(-0.58, 0, 0, 1, g ? { L: f < 1298 ? [140, 440 - 10 * w14] : [196, 356], lp: "open", ld: f < 1298 ? undefined : -1.2, R: f < 1298 ? [446, 470] : [440, 560], rp: "open", k: 27 } : { L: [140, 440 - 10 * w14], R: [452, 440 + 10 * w14], lp: "open", rp: "open", k: 27 }); van(1.6, 0, -2.6, 0); dame(2)(-0.02, 0.05 * fl(7), -1.7, g ? "laugh" : "shock", [-0.4, 1.5 + 0.06 * w9, "open"], [0.12, 1.1, "fist"], { look: 0.4 }); kid(1)(0.95, 0.1 * fl(8), -0.7, "laugh", [-0.5, 1.1, "point", 2.9], [0.4, 1.3 + 0.05 * w14, "open"], { look: -0.7 }); break; }
    case 28: { // rich ladies loved it
      const J = mx(0, 0, -0.35, 1, { L: [150, 420 - 10 * w9], lp: "open", R: [420 + 14 * w9, 500], lean: 6 * w9, k: 28 }), G0 = J(424 + 14 * w9, 500, 0.14); wand(G0, O3(0.5 + 0.2 * w9, 0.04, 0.3)); grab(J(424 + 14 * w9, 500, 0.16), 1, 0.05); inWin("lv", -0.42, [O3(-0.6, 1.3, -2.4), O3(-0.42, 0.6, -1.0), J(330, 520, -0.12)], O3(0, 1, -0.55), 0.13, 0.95); flow(7, O3(0.95, 0.12, 0.35), O3(0.55, 0.08, 0.36), 1.7, 0.15, 0.14);
      dame(1)(-0.86, 0.07 * fl(7), -0.5, "laugh", [-0.12, 1.24, "fist"], [0.42, 1.0, "open", 1.2], { look: 0.8 }); for (let k = 0; k < 3; k++) { const u = (((t * 1.3 + k / 3) % 1) + 1) % 1; lump([HR[0] + 0.05 * k, lerp(HR[1], 0.05, u * u), HR[2] + 0.05], 0.09, k, t * 5 + k, "#e0b070"); }
      dame(3)(0.98, 0.05 * fl(7, 1), -0.75, "laugh", alt(82, [-0.46, 1.02, "open", 3.0], [-0.42, 1.5, "open"]), [0.42, 1.4 - 0.05 * w14, "open"], { look: -0.8, facing: -1 }); dame(2)(0.5, 0.05 * fl(8, 2), -1.9, "grin", alt(83, [-0.4, 1.3, "open"], [-0.1, 1.2, "open", 0]), alt(84, [0.3, 1.64, "fist", -2.2], [0.1, 1.2, "open", 3.1]), { look: -0.5 }); hearts(7, 0, 1.8, 0.1, 2.0); break; }
    case 29: { // tea parties
      const tea = (m: Man, x: number, z: number, c: string, k: number) => { const s = (beat(200 + k).n + k) % 2, lift = f > 1402 ? 1 : 0; const J = m(x, 0.16, z, k === 1 && f > 1402 ? "laugh" : s ? "smile" : "grin", [-0.36, 0.98, "fist"], s ? [0.12, 1.26, "fist"] : [0.36, 1.08, "fist"], { cut: 690, blob: false, look: k === 0 ? 0.7 : k === 2 ? -0.7 : 0.2, sc: 0.95 }); cup([HR[0] + 0.02, HR[1] - 0.02, HR[2]], 0.85); grab(HR, 1, 0.07); void J; fx2(`lpd${c}${lift}${q(w9 * lift, 3)}`, 560, 560, (p) => { const ft = (s2: number, x2: number, y2: number) => p.poly([[x2 - 34, y2 - 40], [x2 + 34, y2 - 40], [x2 + s2 * 62, y2 + 26], [x2 - s2 * 40, y2 + 26]], INKC, 9), sk = () => { p.poly([[90, 30], [470, 30], ...bow2([510, 120], [530, 200], [508, 250]), ...bow2([508, 250], [280, 300], [52, 250]), [50, 120]], c, 16); p.poly([[92, 60], [230, 60], [190, 256], [70, 244]], mix(c, INKC, 0.25), 0); for (const s2 of [-1, 1]) p.stroke(bow2([280 + s2 * 200, 170], [280 + s2 * 110, 96], [280 + s2 * 20, 178]), 9); p.stroke([[280, 178], [280, 262]], 9); }; for (const s2 of [-1, 1]) if (!lift) { p.stroke([[280 + s2 * 80, 260], [280 + s2 * 80, 470]], 56, INKC); p.stroke([[280 + s2 * 80, 260], [280 + s2 * 80, 470]], 30, "#fff3de"); ft(s2, 280 + s2 * 80, 510); } sk(); if (lift) for (const s2 of [-1, 1]) { const X = 280 + s2 * 150, Y = 300 - s2 * 34 * w9; p.stroke([[280 + s2 * 80, 230], [X, Y]], 58, INKC); p.stroke([[280 + s2 * 80, 230], [X, Y]], 32, "#fff3de"); p.ell(X + s2 * 10, Y - 26, 40, 56, INKC, 0); p.ell(X + s2 * 10, Y - 26, 27, 42, "#a4532c", 0); } }, O3(x, 0.44, z + 0.16), 0.78); plush(x, -0.02, z - 0.35); };
      tea(dame(1), -0.82, -0.25, DRESS[1], 0); tea(dame(3), 0.06, -0.75, DRESS[3], 1); tea(dame(2), 0.92, -0.25, DRESS[2], 2); const nx = lerp(-1.8, 0.35, glide01((f - 1396) / 26)); if (f > 1396) { wand(O3(-2.4, 0.85, 1.3), O3(nx, 0.05, 0.95), 0.5); flow(6, O3(nx + 0.5, 0.1, 1.0), O3(nx + 0.12, 0.08, 1.0), 1.8, 0.12, 0.12); } table(O3(0.06, 0, 0.1), "0.5,0.4,0.5,#c98a5c,#a4532c"); fx2("cke2", 400, 330, (p) => { p.ell(200, 290, 186, 26, STEEL, 13); p.poly([[60, 150], [340, 150], [340, 290], [60, 290]], "#ffffff", 15); p.poly([[60, 150], [340, 150], [340, 190], [310, 212], [270, 188], [230, 214], [190, 188], [150, 212], [110, 188], [60, 206]], "#d977a8", 9); for (const x of [110, 200, 290]) p.ell(x, 132, 24, 24, "#d9352c", 10); }, O3(0.06, 0.7, 0.2), 0.42); break; }
    case 30: { // watch the carpet get clean
      const u = clamp01((f - 1436) / 40), z = lerp(-1.1, 0.95, u); rug("p", 0, 0, 2.5, 1.95, clamp01((z + 0.9) / 1.95)); const J = cln(0)(0.0, 0.16, z - 0.95, "grin", [-0.06, 1.0, "fist"], [0.06, 0.8 + 0.03 * w9, "fist"], { look: 0, fix: true }); void J; wand([(HL[0] + HR[0]) / 2, HL[1] + 0.12, HL[2]], O3(0, 0.08, z), 0.95); for (const [s, h] of [[-1, HL], [1, HR]] as const) grab([(HL[0] + HR[0]) / 2, h[1], h[2]], s, 0.6, 0.2); flow(9, O3(0, 0.1, z + 0.7), O3(0, 0.1, z + 0.1), 1.9, 0.2, 0.5); for (const [m, x, zz, k] of [[dame(1), -0.98, -1.2, 0], [dame(3), 0.98, -1.25, 1], [gent(1), -0.62, -2.3, 2], [dame(2), 0.62, -2.35, 3]] as [Man, number, number, number][]) m(x, 0.08 * fl(7, k), zz, k % 2 ? "laugh" : "shock", k % 2 ? [-0.12 - 0.07 * Math.abs(w14), 1.14, "open", 0] : [-0.4, 1.3 + 0.05 * w14, "open"], k % 2 ? [0.12 + 0.07 * Math.abs(w14), 1.14, "open", 3.1] : [0.44, 1.2, "point", 0.5], { look: x > 0 ? -0.8 : 0.8 }); break; }
    case 31: { // 1902: the Abbey
      const x = lerp(-0.95, -0.25, glide01((f - 1492) / 44)); mx(x, 0, 0.9, 1, { mode: f < 1534 ? "walk" : "stand", phase: PH(t, 1.7, 24), L: [160, 520], R: [496, 176], hr: "hat", hat: false, k: 31 }); cln(0)(x - 0.7, 0.05 * fl(8), 0.4, "smile", [-0.3, 1.0, "fist"], [0.2, 1.15, "fist"], { look: 0.7 }); wand([HR[0], HR[1] + 0.35, HR[2]], [HR[0] - 0.1, HR[1] - 0.75, HR[2]], 0.4); grab(HR, 1, 0.08); fans([[0.75, 0.2, GENT(3), "g3"], [1.35, 0.5, DAME(1), "d1"], [1.75, -0.6, HAND(3), "h3"], [-2.0, -0.8, DAME(3), "d3"], [0.3, -1.0, GENT(1), "g1"], [1.1, -1.4, DAME(2), "d2"]], 0, () => "cheer", { i0: 150 }); foot(0)(-0.75, 0, -3.2, "proud", HIP(-1), [0.42, 1.5, "fist"], { fix: true }); foot(1)(0.75, 0, -3.2, "proud", [-0.42, 1.5, "fist"], HIP(1), { fix: true }); confetti(12, 0, 6, 7, 7); pigeons(6, 0, -2, S(1500)); clouds(3, 11, 0.02, 4, 0, -24); break; }
    case 32: { // about to be crowned
      const dn2 = glide01((f - 1586) / 18), y = 2.72 - 0.3 * dn2 + 0.02 * w14; throne(0, 0, -0.55, 1.45); king(0, 0.3, 0, f > 1580 ? "nervous" : "proud", f > 1596 ? [-0.36, 1.3 + 0.03 * w14, "open"] : [-0.42, 0.96, "fist", 1.57], f > 1600 ? [0.36, 1.3 - 0.03 * w14, "open"] : [0.42, 0.96, "fist", 1.57], { fix: true, cut: 700, look: 0, blob: false, roll: 0.02 * w9, tilt: 0 } as G); fx2("lpk", 560, 560, (p) => { p.poly([[70, 20], [490, 20], [540, 350], [20, 350]], "#a8242c", 16); p.stroke([[30, 330], [530, 330]], 44, "#ffffff"); for (const s of [-1, 1]) { p.poly([[280 + s * 60 - 36, 356], [280 + s * 60 + 36, 356], [280 + s * 60 + 30, 480], [280 + s * 60 - 30, 480]], "#fff3de", 13); p.poly([[280 + s * 60 - 46, 470], [280 + s * 60 + 46, 470], [280 + s * 65 + 50, 536], [280 + s * 65 - 50, 536]], INKC, 9); } }, O3(0, 0.52, 0.16), 0.92);
      bish(-0.74, 0.12, -0.2, f > 1586 ? "nervous" : "smile", [-0.3, 1.1 + 0.1 * bump(S(1600), 0.4)], [0.54, y - 0.34, "fist"], { look: 0.6, facing: 1, fix: true, roll: 0.05 * w14 }); bish(0.74, 0.12, -0.2, "stern", [-0.54, y - 0.34, "fist"], [0.3, 1.1], { look: -0.6, facing: -1, fix: true }); fx2("crw", 400, 310, crownD, O3(0, y - 0.1, 0.12), 0.6, { rot: 0.04 * w9 }); foot(0)(-1.35, 0, -1.6, "proud", HIP(-1), [0.4, 1.3 + 0.03 * w9, "fist"], { look: 0.6 }); foot(1)(1.35, 0, -1.6, "nervous", [-0.4, 1.3, "fist"], HIP(1), { look: -0.6 }); break; }
    case 33: { // the carpet under the throne
      const lf = f >= 1656 ? 0.34 * glide01((f - 1656) / 8) + 0.02 * w14 : 0; throne(0.42, lf, -1.0, 1.4); foot(0)(-0.36, 0, -1.15, f >= 1656 ? "pained" : "nervous", lf ? [-0.3, 1.0, "fist"] : [-0.4, 1.4, "open"], [0.4, 0.62 + lf, "fist"], { look: 0.7, facing: 1, fix: true, roll: 0.03 * w14 }); foot(1)(1.24, 0, -1.15, f >= 1656 ? "pained" : "shock", [-0.4, 0.62 + lf, "fist"], [0.3, 1.0, "fist"], { look: -0.7, facing: -1, fix: true, roll: -0.03 * w14 }); const go = f >= 1664 ? 0.12 * Math.sin((f - 1664) * 0.35) : -0.1, J = mx(-0.86, 0, 0.35, 1, { hat: true, L: [330, 520], R: [440, 560], lean: 30, k: 33 }); wand(J(330, 520, 0.14), O3(0.1 + go, 0.06, -0.1), 0.6); for (const [X, Y, s] of [[330, 520, -1], [440, 560, 1]] as const) if (s < 0) grab(J(X, Y, 0.16), s, 0.05); hose("ab", [J(300, 500, -0.05), O3(-1.2, 0.5, 0.0), O3(-1.5, 0.14, 0.4), O3(-2.1, 0.12, 0.6)], 0.13, "#5c5488", -0.1); flow(9, O3(0.7, 0.1, -0.2), O3(0.2 + go, 0.1, 0.0), 1.9, 0.2, 0.25, { from: S(1634) }); bish(0.96, 0, -0.3, f > 1664 ? "shock" : "stern", seq([0, [-0.42, 1.2, "point", 2.8]], [1682, [-0.18, 1.42, "open", -1.3]]), seq([0, [0.3, 1.0]], [1666, [0.18, 1.42, "open", -1.8]]), { look: -0.8 }); mouse(lerp(0.4, 2.2, clamp01((f - 1662) / 24)), 0, 0.3, 1, 0.36); break; }
    case 34: { // the palace wanted one, too
      const g = f >= 1736; king2(0.52, 0.1 * (g ? fl(8) : 0), 0, g ? "laugh" : "smile", seq([0, [-0.3, 1.0]], [1736, [-0.5, 1.24 + 0.03 * w14, "point", 2.9]]), seq([0, HIP(1)], [1748, [0.42, 1.6, "point", -1.57]]), { look: -0.8, facing: -1 }); mx(-0.6, 0, 0.1, 1, { R: [430, 520], L: f > 1744 ? [104, 176] : [180, 420], hl: f > 1744 ? "hat" : undefined, hat: f <= 1744, lean: f > 1744 ? 24 * bump(S(1746), 0.8) : 0, k: 34 }); foot(0)(-1.5, 0, -1.7, "proud", HIP(-1), seq([0, [0.3, 1.0]], [1720, [0.36, 1.62, "fist", -2.2]]), { fix: true }); foot(1)(1.3, 0, -1.7, "whistle", seq([0, [-0.3, 1.0]], [1726, [-0.36, 1.62, "fist", -1]]), HIP(1), {}); foot(0)(0.15, 0, -3.0, "smile", [-0.4, 1.3 + 0.07 * w9, "fist"], [0.3, 1.0], {}); pigeons(4, 0.4, 1.6, S(1738)); clouds(3, 10, 0.02, 4, 0, -22); confetti(6, 0, 4, 5, 5); break; }
    case 35: { // the vacuum cleaner
      van(0, 0, -0.9, 1, "name"); const u = clamp01((f - 1800) / 14); if (u < 1) fx2("clt", 1000, 560, (p) => { p.poly([[14, 14], [986, 14], [960, 520], [840, 480], [720, 530], [600, 482], [470, 530], [340, 482], [200, 530], [40, 490]], "#4f62a8", 18); for (const x of [200, 400, 600, 800]) p.stroke([[x, 40], [x - 14, 460]], 13, "#3a4a94"); }, O3(-0.55 + 0.9 * u * u, 1.6 - 1.7 * u * u, 0.12), 2.6 * (1 - 0.4 * u * u), { rot: u ? -0.5 * u : -0.03 * bump(S(1782), 0.3) - 0.04 * bump(S(1792), 0.3) }); mx(1.25, 0, 0.5, 1, { L: u > 0 && u < 1 ? [120, 560] : u > 0 ? [110, 380] : [130, 400], lp: u > 0 ? "open" : "fist", R: f >= 1802 ? [470, 260 - 14 * w14] : [440, 300], rp: "open", hop: f >= 1804 ? 24 * fl(6) : 0, k: 35 }); dame(3)(-1.66, f > 1806 ? 0.1 * fl(8) : 0, 0.1, f > 1806 ? "laugh" : "whistle", f > 1806 ? alt(86, [-0.14, 1.2, "open", 0], [-0.4, 1.3, "open"]) : [-0.36, 1.62, "point", -1.9], f > 1806 ? alt(87, [0.14, 1.2, "open", 3.1], [0.4, 1.2, "point", -0.3]) : [0.3, 1.0], { look: 0.7 }); { const tug = bump(S(1782), 0.3) + bump(S(1792), 0.3); kid(1)(-0.75 - 0.06 * tug, f > 1806 ? 0.16 * fl(8) : 0, 1.5, f > 1800 ? "laugh" : tug > 0.3 ? "pained" : "whistle", f > 1800 ? [-0.42, 1.4 + 0.05 * w14, "open"] : [0.0, 1.62 - 0.25 * tug, "fist", -1.57], f > 1800 ? [0.4, 1.4, "open"] : [0.24, 1.66 - 0.25 * tug, "fist", -1.57], { sc: 0.62, roll: -0.12 * tug }); } if (f > 1806) confetti(14, 1.4, 3, 5, 6); break; }
    case 36: { // today
      const x = -0.35 + 0.42 * Math.sin((f - 1840) * 0.09), J = lady(x, 0.03 * fl(8), -0.2, "grin", alt(85, [0.12, 1.02, "fist"], [-0.4, 1.1, "open"]), [0.38, 0.98, "fist"], { look: 0.6, facing: 1, roll: 0.06 * w9 }); void J; const B = O3(x + 0.85, 0.12, 0.25), H = HR; span("mvp", 900, 80, (p) => { p.stroke([[16, 40], [884, 40]], 44, INKC); p.stroke([[16, 40], [884, 40]], 22, "#c8c0da"); }, H, B, 16, 884, 0.0); fx2("mvb", 420, 520, (p) => { p.poly([[150, 30], [270, 30], [300, 380], [120, 380]], "#d9352c", 17); p.poly([[176, 90], [244, 90], [256, 300], [164, 300]], "#a9d0fa", 11); p.ell(210, 240, 34, 44, "#7a7098", 0); }, O3(x + 0.62, 0.46, 0.22), 0.62, { rot: 0.35 }); fx2("mvf", 420, 170, (p) => { p.poly([[70, 20], [350, 20], [400, 120], [20, 120]], "#ffc81a", 17); for (const u of [90, 330]) p.ell(u, 132, 30, 30, INKC, 0); }, O3(x + 0.84, 0.13, 0.3), 0.62); grab(H, 1, 0.06); hose("cd", [O3(x + 0.52, 0.62, 0.2), O3(x + 0.2, 0.16, 0.5), O3(-0.9, 0.08, 0.7), O3(-2.4, 0.08, 0.6)], 0.1, "#7a7098", 0, { ref: O3(0, 0.3, 0.72) }); flow(7, O3(x + 1.25, 0.1, 0.3), O3(x + 0.9, 0.08, 0.3), 1.8, 0.13, 0.14); cat(0.95, 0.72 + 0.5 * bump(S(1862), 0.45), -2.2, 0.6); guy(56, { ...KID(2), hat: "hair", cut: undefined, tie: undefined, jacket: "#ffc81a", pants: "#4f62a8" } as Outfit, "kmod", 1.0, 0.16 * fl(6), -1.5, "laugh", [-0.42, 1.4, "open"], [0.42, 1.4 + 0.06 * w14, "open"], { sc: 0.85, look: -0.6 }); motes(10, 0, 1.8, 0.2, 3); break; }
    default: { // one man kissed a chair
      const off = glide01((f - 1934) / 5), s = glide01((f - 1908) / 6) * (1 - off), pk = 0.85 + 0.15 * Math.sin((f - 1912) * 0.5), rc = glide01((f - 1935) / 6), tip = f >= 1941 ? 1 - Math.exp(-(f - 1941) / 3) * Math.cos((f - 1941) * 0.45) : 0; kiss(-0.36 + 0.05 * (1 - s), 0, 1.04, s ? s * pk : 0, s > 0 ? { hat: true } : off ? { hat: f < 1941, suck: 0, lean: 4, hop: 14 * bump(S(1941), 0.3), L: [170, 470], R: [lerp(452, 436, rc) + 60 * tip, lerp(440, 226, rc) - (104 - 6 * w9) * tip], hr: f >= 1941 ? "tip" : undefined } : { hat: true, suck: 0, lean: 0, L: [240, 470], R: [440, 420], rp: "open" }); plush(0.3, 0, -0.12, 0.35 * s, 0.02 * w9); if (f >= 1912) { smk("ks", O3(0.06, 1.25, 0.3), S(1912), 0.34); hearts(6, 0.2, 1.5, 0.12, 1.3); } wait1(1.02, 0, -1.0, f > 1914 ? "shock" : "whistle", f > 1914 ? [-0.18, 1.42, "open", -1.3] : [-0.12, 1.1 + 0.04 * w14, "fist"], f > 1914 ? [0.18, 1.42, "open", -1.8] : [0.12, 1.2 - 0.04 * w14, "fist"], { look: -0.8 }); diners(f > 1916 ? "laugh" : "smile", f > 1916 ? 1 : 0, 0.1); cat(-0.9, 0, 0.5, 0.5); }
  }
  return out;
};
