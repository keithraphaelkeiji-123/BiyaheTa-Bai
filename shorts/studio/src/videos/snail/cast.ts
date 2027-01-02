// Snail telegraph: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { DX, FPS, SHOTS, MA, MB, walkX, walkD, runX, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { drawArm as armPen, elbow, Pose, wrap } from "./hands";
import { drawMax, MaxO, SITY, SOLE, hatD } from "./benoit";
import { snail, SnailO, machineD, zinc, bowlAt, MW, MH } from "./snails";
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
    const P0: Record<string, [Expr, H2, H2]> = { watch: [alt === 1 ? "grin" : alt === 2 ? "shock" : "smile", alt === 0 ? [-0.36, 1.62 + 0.03 * w, "point", -1.9] : alt === 1 ? [-0.16, 1.2, "fist", -1.4] : HANG(-1), alt === 3 ? [0.42, 1.58 + 0.05 * w, "open"] : alt === 2 ? [0.12, 1.22, "open", 2.6] : alt === 0 ? [0.44, 1.12 + 0.05 * w, "fist"] : [0.3, 1.64, "fist", -2.2]], gasp: ["shock", [-0.2, 1.42 + 0.02 * w, "open", -1.3], [0.2, 1.42 - 0.02 * w, "open", -1.8]], hide: i % 4 === 1 ? ["shock", [-0.22, 1.36 + 0.02 * w, "open", -1.3], [0.22, 1.36, "open", -1.8]] : i % 4 === 3 ? ["nervous", [-0.27, 1.6 - 0.03 * w, "fist", -1.2], [0.27, 1.6 - 0.03 * w, "fist", -1.9]] : [alt % 2 ? "nervous" : "shock", [-0.1, 1.54, "open", -0.5], [0.1, 1.54, "open", -2.6]], peek: i % 4 === 1 ? ["smile", [-0.36, 1.1, "fist"], [0.4, 1.5 + 0.05 * w, "point", -1.4]] : i % 4 === 3 ? ["grin", [-0.3, 0.95], [0.3, 1.66 + 0.04 * w, "fist", -2.2]] : ["nervous", [-0.1, 1.54 - 0.1 * bump(u, 0.5), "open", -0.5], [0.17 + 0.1 * bump(u, 0.6), 1.44, "open", -2.2]], cheer: i % 4 === 1 ? ["laugh", [-0.08 - 0.08 * w, 1.24, "open", 0], [0.08 + 0.08 * w, 1.24, "open", 3.1]] : i % 4 === 2 ? ["grin", [-0.28, 0.92, "fist"], [0.4, 1.7 + 0.08 * w, "fist"]] : [alt % 2 ? "laugh" : "grin", [-0.38 - 0.05 * w, 1.72 + 0.06 * w, alt === 2 ? "fist" : "open"], [0.38 + 0.05 * w, 1.72 - 0.06 * w, alt === 1 ? "fist" : "open"]] }; const [e, L0, R0] = P0[mm];
    const g0 = go2(0, L0, L0), J = guy(i, of, key, x, y + hop, z, e, g0, R0, { look: (x > 0 ? -0.7 : 0.7) * (o.look ?? 1), sc, blob: y < 0.4 && hop < 0.05, roll: mm === "cheer" ? 0.05 * w : mm === "hide" ? 0.06 * (x > 0 ? 1 : -1) : 0 }); if (mm === "cheer" && alt === 1 && i % 4 !== 1) card(out, "hatw", 240, 160, hat1D("#372c52"), J(0.4 + 0.05 * w, 1.95 - 0.06 * w, 0.14), 0.42, 0.28, { rot: 0.4 * w }); if (mm === "cheer" && alt === 3 && i % 4 !== 1) { const fk = q(16 * Math.sin(t * 12 + i), 0.25); card(out, "flg" + fk, 220, 300, flagD(fk), J(0.46 + 0.05 * w, 1.98, 0.13), 0.42, 0.57); } });
  const tossed = (n: number, x: number, y: number, z: number, w: number, t0: number) => { for (let k = 0; k < n; k++) { const u = (t - t0 - 0.05 * k) / 1.5; if (u > 0 && u < 1) fx2("hatT" + (k % 2), 240, 160, hat1D(["#372c52", "#a4532c"][k % 2]), O3(x + (hh(k, 1) - 0.5) * w, y + 4.6 * u * (1 - u) * (1.6 + hh(k, 2)), z - 2 * hh(k, 4)), 0.5, { rot: t * 7 + k }); } };
  const people = (i0: number, z: number, y0: number, n: number, sp: number, w = 12) => { for (let k = 0; k < n; k++) { const d = k % 2 ? 1 : -1, u = (((t * sp * (0.8 + 0.4 * hh(k, i0)) + hh(k, i0 + 1) * w) % w) + w) % w; walker(i0 + k, k % 3 ? GENT(k + i0) : DAME(k + i0), (k % 3 ? "g" : "d") + ((k + i0) % 20), O3(d * (u - w / 2), y0, z - 0.7 * k), d, 0.02, k % 2 ? "whistle" : "smile"); } };
  // ---- the people and things of this story ----
  const TRI = O({ cut: "singlet", jacket: "#d9352c", shirt: "#d9352c", pants: "#372c52", hat: "hair", hair: "#1e1226", moustache: "#1e1226", belt: "#ffc81a", skin: SK[3], build: "stout" }), REP = O({ cut: "suit", shirt: "#fff3de", tie: "#3f8f6a", jacket: "#d9803c", pants: "#6e3426", hat: "boater", cap: "#1e1226", hair: "#a4532c", skin: SK[0] }), MAID = O({ jacket: "#4f62a8", dress: "#4f62a8", pants: "#fff3de", hat: "mobcap", cap: "#d9352c", hair: "#6e3426", belt: "#fff3de", buttons: "#fff3de", skin: SK[2] });
  const LAND = O({ jacket: "#a8242c", dress: "#a8242c", pants: "#fff3de", hat: "bonnet", cap: "#ffc81a", hair: "#a89fc0", belt: "#ffc81a", skin: SK[1], build: "stout" }), BAKER = O({ cut: "vest", shirt: "#ffffff", jacket: "#fff3de", tie: "#d9352c", pants: "#4f62a8", hat: "beret", cap: "#4f62a8", hair: "#1e1226", moustache: "#1e1226", skin: SK[1] }), COW = O({ cut: "vest", shirt: "#d9352c", jacket: "#a4532c", tie: "#ffc81a", pants: "#4f62a8", hat: "hair", hair: "#6e3426", moustache: "#6e3426", skin: SK[3] });
  type G = Parameters<typeof guy>[9]; type Man = (x: number, y: number, z: number, e: Expr, L: H2 | null, R: H2, g?: G) => ReturnType<typeof guy>;
  const who = (i: number, o: Outfit, key: string): Man => (x, y, z, e, L, R, g = {}) => guy(i, o, key, x, y, z, e, L, R, g);
  const tri: Man = (x, y, z, e, L, R, g = {}) => guy(1, TRI, "tri", x, y, z, e, L, R, { sc: 1.1, ...g }), rep = who(2, REP, "rep"), maid = who(3, MAID, "maid"), land = who(4, LAND, "land"), baker = who(5, BAKER, "bak"), cow = who(6, COW, "cow"), gent = (k: number) => who(20 + k, GENT(k), "g" + k), dame = (k: number) => who(30 + k, DAME(k), "d" + k), hand = (k: number) => who(40 + k, HAND(k), "h" + k), kid = (k: number): Man => (x, y, z, e, L, R, g = {}) => guy(50 + k, KID(k), "k" + k, x, y, z, e, L, R, { sc: 0.9, ...g });
  const w9 = Math.sin(t * 9), w14 = Math.sin(t * 14), fl = (r: number, i = 0) => Math.abs(Math.sin(t * r + i)), S = (fr: number) => fr / FPS, IDLE: [H2, H2] = [[-0.3, 0.95], [0.3, 0.95]];
  const PH1 = q((t * 0.7) % 1, 16), clampI = (v: number, m: number) => Math.max(0, Math.min(m, Math.floor(v))), cl1 = (v: number) => q(Math.max(-1, Math.min(1, v)), 8), back1 = (u: number) => (u <= 0 ? 0 : 1 - Math.exp(-4.5 * u) * Math.cos(u * 5));
  const heartP = (p: Pen, x: number, y: number, r: number) => { p.g.save(); p.g.translate(x, y); p.g.scale(r / 70, r / 70); p.poly([[0, 74], [-70, 0], [-72, -36], [-40, -62], [-8, -46], [0, -26], [8, -46], [40, -62], [72, -36], [70, 0]], "#d9352c", 13); p.stroke([[-46, -34], [-50, -14]], 11, "#ffffff"); p.g.restore(); };
  /** the machine, standing on the floor at (x, z), w wide, `drop` above it; returns where a letter's bowl is */
  const mach = (x: number, z: number, hot = "", w = 1.9, mood: SnailO["mood"] = "happy", drop = 0) => { const ph = Math.floor(t * 6 + x) % 8, h = (w * MH) / MW; fx2(`mac${ph}${hot}${mood}`, MW, MH, machineD(ph, hot, mood), O3(x, h / 2 + drop, z), w, { yaw: 0 }); if (drop < 0.05) for (const s of [-0.4, 0.4]) blob(out, ...O3(x + s * w, 0, z), 0.9); return (ch: string): V3 => { const [u, v] = bowlAt(ch); return O3(x + (u / MW - 0.5) * w, h * (1 - v / MH) + drop, z + 0.05); }; };
  /** one snail, w metres wide, its foot at height y */
  const sn = (x: number, y: number, z: number, w: number, o: SnailO) => fx2("sn" + JSON.stringify({ ...o, look: o.look?.map((v) => q(v, 6)) }), 620, 560, (p) => snail(p, 295, 540, 1, o), O3(x, y + (w * 260) / 460, z), (w * 620) / 460);
  /** one big zinc bowl with its letter; the snail in it squashes by sq and jumps by up; glue runs down the front */
  const big = (x: number, y: number, z: number, w: number, ch: string, o: (SnailO & { sq?: number; up?: number }) | null, hot = false, glue = false) => { const k = o ? { ...o, sq: q(o.sq ?? 0, 12), up: q(o.up ?? 0, 24), look: o.look?.map((v) => q(v, 6)) as P2 | undefined } : null; fx2(`big${ch}${hot}${JSON.stringify(k)}`, 520, 820, (p) => { zinc(p, 260, 560, 3, hot, () => { if (k) { p.g.save(); p.g.translate(250, 606 - k.up * 400); p.g.scale(1 + 0.16 * k.sq, 1 - 0.2 * k.sq); snail(p, 0, 0, 1.04, k); p.g.restore(); } if (glue) p.poly([[110, 566], ...bow2([110, 566], [250, 520], [410, 566]), [400, 600], [120, 600]], "#fff3de", 9); }); if (glue) for (const [u, v] of [[120, 640], [330, 668], [392, 622]]) { p.stroke([[u, 570], [u, v]], 40, INKC); p.stroke([[u, 566], [u, v]], 22, "#fff3de"); } p.poly([[196, 700], [324, 700], [324, 812], [196, 812]], hot ? "#ffc81a" : "#fff3de", 13); word1(p, ch, 260, 758, 100, INKC); }, O3(x, y + w * 0.35, z), w); };
  const bow2 = (a: P2, c: P2, b: P2): P2[] => Array.from({ length: 9 }, (_, i) => { const u = i / 8, v = 1 - u; return [v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]] as P2; });
  const rays = (at: V3, w: number) => { for (let k = 0; k < 8; k++) { const a = k * 0.785 + t * 0.7, r = w * (0.62 + 0.1 * Math.sin(t * 14 + k)); fx2("ryy", 200, 60, (p) => p.poly([[8, 30], [192, 8], [192, 52]], "#ffc81a", 9), [at[0] + r * Math.cos(a), at[1] + r * Math.sin(a), at[2]], w * 0.42, { rot: a }); } };
  /** a slate with chalk letters */
  const slate = (at: V3, w: number, s: string, rot = 0) => fx2("slt" + s, 900, 420, (p) => { p.poly([[14, 14], [886, 14], [886, 406], [14, 406]], "#c98a5c", 18); p.poly([[58, 58], [842, 58], [842, 362], [58, 362]], "#372c52", 11); s.split("").forEach((c, i) => word1(p, c, 122 + i * 109, 214, 150, i === s.length - 1 ? "#ffc81a" : "#fff3de", "sans-serif", 104)); }, at, w, { rot });
  const pad = (at: V3) => fx2("pad", 200, 250, (p) => { p.poly([[14, 24], [186, 24], [186, 236], [14, 236]], "#fff3de", 14); for (let i = 0; i < 4; i++) p.stroke([[44, 84 + i * 36], [156 - 30 * (i % 2), 84 + i * 36]], 9, "#7a7098"); p.poly([[14, 14], [186, 14], [186, 44], [14, 44]], "#d9352c", 11); }, at, 0.26, { rot: 0.12 });
  const bread = (at: V3, w: number, rot: number) => fx2("brd", 500, 110, (p) => { p.poly([[10, 55], [40, 16], [460, 16], [490, 55], [460, 94], [40, 94]], "#d9a05c", 15); for (let i = 0; i < 5; i++) p.stroke([[80 + i * 84, 30], [110 + i * 84, 74]], 9, "#fff3de"); }, at, w, { rot });
  const bug = (x: number, y: number, z: number, big1 = false) => fx2("mth" + (Math.floor(t * 12) % 2) + big1, 200, 160, (p) => { const k = Math.floor(t * 12) % 2 ? 60 : 24; for (const s of [-1, 1]) p.poly([[100, 80], [100 + s * 74, 80 - k], [100 + s * 86, 90], [100 + s * 44, 124]], big1 ? "#ffc81a" : "#e6d3b4", 11); p.stroke([[100, 54], [100, 116]], 17); }, O3(x, y, z), big1 ? 0.5 : 0.2, { rot: 0.3 * Math.sin(t * 5) });
  const lady = (x: number, y: number, z: number, t1: number) => fx2("ldy" + (Math.floor(t1 * 8) % 2), 220, 170, (p) => { const k = Math.floor(t1 * 8) % 2 ? 7 : -7; for (const u of [70, 110, 150]) p.stroke([[u, 110], [u + k, 154]], 12); p.ell(176, 90, 30, 30, INKC, 0); p.ell(104, 84, 78, 62, "#d9352c", 13); p.stroke([[104, 26], [104, 142]], 8); for (const [u, v] of [[70, 66], [70, 106], [138, 62], [138, 108]]) p.ell(u, v, 11, 11, INKC, 0); p.ell(188, 80, 11, 11, "#ffffff", 0); p.dot(190, 80, 5); }, O3(x, y + 0.14, z), 0.38);
  const shelfB = (x: number, y: number, z: number, w: number) => fx2("shB", 900, 70, (p) => p.poly([[10, 12], [890, 12], [890, 58], [10, 58]], "#a4532c", 14), O3(x, y - 0.02, z), w);
  const coil = (x: number, y: number, z: number, w: number, a: number) => fx2("coi" + (Math.floor(a * 2) % 6), 400, 400, (p) => { const r0 = (Math.floor(a * 2) % 6) * 0.17; p.ell(200, 200, 180, 180, "#a4532c", 16); p.ell(200, 200, 140, 140, "#4e2a30", 8); for (const r of [120, 96, 72]) p.ell(200, 200, r, r, "#d9803c", 8); p.ell(200, 200, 48, 48, "#c98a5c", 13); for (let i = 0; i < 6; i++) p.stroke([[200 + 142 * Math.cos(i * 1.047 + r0), 200 + 142 * Math.sin(i * 1.047 + r0)], [200 + 176 * Math.cos(i * 1.047 + r0), 200 + 176 * Math.sin(i * 1.047 + r0)]], 13); }, O3(x, y, z), w);
  const bar = (at: V3, w: number) => fx2("brb", 1400, 360, (p) => { p.stroke([[120, 180], [1280, 180]], 40, INKC); p.stroke([[120, 180], [1280, 180]], 19, "#c8c0da"); for (const x of [150, 1250]) { p.ell(x, 180, 142, 142, "#5c5488", 18); p.ell(x - 40, 134, 34, 26, "#a89fc0", 0); word1(p, "200", x, 196, 92, "#fff3de", "sans-serif", 190); } }, at, w, { rot: 0.02 * Math.sin(t * 7) });
  const dumb = (x: number, y: number, z: number) => fx2("dmb", 260, 120, (p) => { p.stroke([[50, 60], [210, 60]], 22, INKC); for (const u of [50, 210]) p.ell(u, 60, 42, 42, "#7a7098", 13); }, O3(x, y, z), 0.42);
  const bag = (at: V3, w: number) => fx2("mbg", 360, 400, (p) => { p.poly([[130, 90], [80, 30], [180, 50], [280, 30], [230, 90]], "#c98a5c", 14); p.poly([[130, 90], [230, 90], [320, 220], [330, 340], [270, 388], [90, 388], [30, 340], [40, 220]], "#c98a5c", 16); p.stroke([[122, 96], [238, 96]], 22, "#d9352c"); p.ell(180, 250, 62, 62, "#ffc81a", 13); p.stroke([[180, 214], [180, 286]], 13, "#e09a1c"); }, at, w, { rot: 0.06 * Math.sin(t * 9) });
  const horn2 = (at: V3) => fx2("ert", 300, 200, (p) => p.poly([[14, 60], [90, 40], [280, 110], [280, 186], [90, 86], [14, 90]], "#ffc81a", 14), at, 0.44, { rot: 3.4 });
  const mouse = (x: number, y: number, z: number, d: number) => fx2("mou" + d + (Math.floor(t * 12) % 2), 260, 150, (p) => { if (d < 0) { p.g.translate(260, 0); p.g.scale(-1, 1); } const k = Math.floor(t * 12) % 2 ? 9 : -9; p.stroke([[60, 100], [10, 80 + k]], 11); p.ell(120, 94, 70, 40, "#a89fc0", 12); p.ell(170, 54, 22, 22, "#d977a8", 10); p.ell(196, 92, 38, 30, "#a89fc0", 11); p.dot(206, 84, 6); p.dot(234, 96, 6); for (const u of [90, 150]) p.stroke([[u, 130], [u + k, 144]], 11); }, O3(x, y + 0.12, z), 0.4);
  const tumble = (x: number, z: number, leaf = false) => fx2("tmb" + leaf, 260, 260, (p) => { if (leaf) { p.poly([[30, 130], [110, 60], [230, 110], [130, 190]], "#d9803c", 13); p.stroke([[30, 130], [200, 118]], 7); } else for (let i = 0; i < 7; i++) { p.g.save(); p.g.translate(130, 130); p.g.rotate(i * 0.9); p.stroke(Array.from({ length: 13 }, (_, k): P2 => [(94 - 4 * i) * Math.cos(k * 0.52), 0.62 * (94 + 3 * i) * Math.sin(k * 0.52)]), 11, i % 2 ? "#a4532c" : INKC); p.g.restore(); } }, O3(x, leaf ? 0.5 + 0.25 * Math.sin(t * 4) : 0.3 + 0.18 * fl(5), z), leaf ? 0.24 : 0.7, { rot: -x * 3 });
  const sheepAt = (x: number, z: number, w: number) => { const ph = 0, lk = q(0.5 * Math.sin(t * 2), 4), ch = q(0.5 + 0.5 * Math.sin(t * 10), 3); fx2(`shp${lk}${ch}`, 640, 460, sheepD(ph, lk, ch, false), O3(x, w * 0.36, z), w); blob(out, ...O3(x, 0, z), 0.8); };
  /** a strip of cloth between two hands: sag and wind */
  const silk = (key: string, A: V3, B: V3, c: string, wd = 0.3, sag = 0.2, r = 7) => { const L = Math.max(0.2, Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2])), h = q((wd / L) * 560, 0.2), ph = q((t * r) % 6.283, 4), sg = q(sag, 30); span(`sk${key}${h}${ph}${sg}`, 1000, 700, (p) => { const T: P2[] = [], D: P2[] = []; for (let i = 0; i <= 24; i++) { const u = i / 24, y = 200 + 4 * u * (1 - u) * 320 * sg + 13 * Math.sin(u * 13 - ph); T.push([20 + 960 * u, y]); D.unshift([20 + 960 * u, y + h * (0.9 + 0.1 * Math.sin(u * 9 + ph))]); } p.poly([...T, ...D], c, 15); p.stroke(T.map(([x, y]): P2 => [x, y + h * 0.35]), 7, mix(c, "#ffffff", 0.45)); p.stroke(T.map(([x, y]): P2 => [x, y + h * 0.7]), 7, mix(c, INKC, 0.3)); }, A, B, 20, 980, 0, 200); };
  const rope = (key: string, A: V3, B: V3, w = 10) => span("rp" + key + w, 1000, 60, (p) => { p.stroke([[10, 30], [990, 30]], w * 2, INKC); p.stroke([[10, 30], [990, 30]], w, "#e0b070"); }, A, B, 10, 990);
  const horseAt = (x: number, y: number, z: number, sc: number, dir = 1, rate = 0) => { const ph = rate ? PH(t, rate, 16) : q(0.02 * Math.sin(t * 2.5), 60); fx2(`hs${ph}${dir}`, 860, 660, (p) => { if (dir < 0) { p.g.translate(860, 0); p.g.scale(-1, 1); } p.g.translate(10, 6); horse("#c98a5c", "#6e3426", ph)(p); }, O3(x, y + 1.06 * sc, z), 2.8 * sc); blob(out, ...O3(x - 0.3, y, z), 1.9 * sc); };
  const paper = (at: V3, w: number, rot = 0) => fx2("nws", 600, 640, (p) => { p.poly([[14, 20], [586, 20], [586, 620], [14, 620]], "#fff3de", 16); word1(p, "EXTRA", 300, 84, 74, INKC, "serif"); word1(p, "MAYOR", 300, 190, 150, "#d9352c", "sans-serif", 520); word1(p, "SHOT", 300, 330, 180, "#d9352c", "sans-serif", 520); for (let i = 0; i < 5; i++) { p.stroke([[50, 440 + i * 34], [280, 440 + i * 34]], 9, "#a89fc0"); p.stroke([[320, 440 + i * 34], [550, 440 + i * 34]], 9, "#a89fc0"); } }, at, w, { rot });
  const candle = (at: V3, h = 0.34) => { fx2("cnd" + (Math.floor(t * 11) % 3), 120, 300, (p) => { const k = [0, 8, -7][Math.floor(t * 11) % 3]; p.poly([[34, 130], [86, 130], [86, 290], [34, 290]], "#fff3de", 13); p.poly([[60 + k, 12], [88, 78], [60, 112], [32, 78]], "#ffc81a", 11); }, at, h * 0.4); glowAt([at[0], at[1] + 0.12, at[2] - 0.02], 0.5); };
  const hatOver = (at: V3, c: string) => fx2("hho" + c, 240, 160, hat1D(c), at, 0.4, { rot: 1.4 });
  const plateOn = (at: V3, w = 0.6) => fx2("brs", 400, 420, (p) => { const B: P2[] = [[60, 40], [150, 70], [250, 70], [340, 40], [372, 230], [200, 404], [28, 230]]; p.poly(B, STEEL, 18); p.clip(B, () => { p.poly([[0, 0], [120, 0], [104, 420], [0, 420]], "#8d83a8", 0); p.stroke([[290, 100], [310, 220]], 18, "#ffffff"); p.stroke([[200, 70], [200, 400]], 9); }); for (const x of [92, 308]) p.ell(x, 88, 12, 12, "#8d83a8", 7); }, at, w);
  /** the usual crowd on both sides of the test yard */
  const yard = (m: Parameters<typeof fans>[2], x0 = 1.75, z = -1.9) => { fans([[-x0, z, GENT(1), "g1"], [x0, z, DAME(1), "d1"], [-x0 - 0.85, z - 0.7, DAME(2), "d2"], [x0 + 0.85, z - 0.6, HAND(1), "h1"], [-x0 - 0.1, z - 1.6, HAND(3), "h3"], [x0 + 0.1, z - 1.6, GENT(4), "g4"]], 0, m); };
  /** one gesture after another: [frame, hand] */
  const seq = (...K: [number, H2][]): H2 => { let k = 0; while (k < K.length - 1 && f >= K[k + 1][0]) k++; return k ? go2(S(K[k][0]), K[k - 1][1], K[k][1], 0.24) : K[0][1]; };
  /** a thing with a handle in a fist: g = metres from the grip up to the middle of the drawing */
  const gripT = (key: string, w: number, h: number, d: (p: Pen) => void, at: V3, sz: number, g: number, rot: number) => fx2(key, w, h, d, [at[0] - Math.sin(rot) * g * cam.right.x, at[1] + Math.cos(rot) * g, at[2] - Math.sin(rot) * g * cam.right.z], sz, { rot });
  const dstD = (p: Pen) => { p.stroke([[80, 410], [80, 190]], 26, INKC); p.stroke([[80, 408], [80, 190]], 11, "#c98a5c"); for (const [x, y, c] of [[44, 130, "#d9352c"], [116, 130, "#d9352c"], [80, 96, "#ffc81a"], [52, 64, "#ffc81a"], [108, 64, "#d9352c"]] as const) p.ell(x, y, 36, 54, c, 11); p.ell(80, 190, 20, 14, "#ffc81a", 9); };
  const dst = (at: V3, rot: number) => gripT("dst", 160, 420, dstD, at, 0.22, 0.2, rot);
  const leafA = (at: V3) => gripT("lef", 200, 220, (p) => { p.poly([[100, 210], [30, 150], [12, 80], [52, 30], [100, 10], [148, 30], [188, 80], [170, 150]], "#3f8f6a", 14); p.stroke([[100, 206], [100, 50]], 9, "#c8e0a0"); for (const s of [-1, 1]) p.stroke([[100, 120], [100 + s * 46, 84]], 7, "#c8e0a0"); }, at, 0.26, 0.12, 0.3 * w9);
  const broom = (at: V3, rot: number) => gripT("brm", 200, 900, (p) => { p.stroke([[100, 14], [100, 680]], 30, INKC); p.stroke([[100, 14], [100, 680]], 14, "#c98a5c"); p.poly([[70, 670], [130, 670], [186, 886], [14, 886]], "#ffc81a", 14); for (const x of [60, 100, 140]) p.stroke([[x * 0.5 + 50, 720], [x, 870]], 7, "#e09a1c"); }, at, 0.3, -0.18, rot);
  /** a board held by both ends (their hands are HL and HR): the board in front of the arms, only the fingers over its edges */
  const held2 = (w: number, d: (at: V3) => void, dy = 0) => { d([(HL[0] + HR[0]) / 2, (HL[1] + HR[1]) / 2 + dy, HL[2] + 0.06]); for (const s of [-1, 1]) fx2("wrp" + s, 130, 130, (p) => wrap(p, 65, 65, s, 1, SK[0]), [(HL[0] + HR[0]) / 2 + s * w / 2, (s < 0 ? HL : HR)[1] + dy, HL[2] + 0.1], 0.21); };
  const coinD = (p: Pen) => { p.ell(40, 40, 32, 32, "#ffc81a", 9); p.stroke([[40, 24], [40, 56]], 8, "#e09a1c"); };
  const wire = (A0: V3, B: V3) => { const c = cam.pos, k = (c.z - B[2]) / (c.z - A0[2]), A: V3 = [c.x + (A0[0] - c.x) * k, c.y + (A0[1] - c.y) * k, c.z + (A0[2] - c.z) * k]; span("wir", 1000, 40, (p) => { p.stroke([[8, 20], [992, 20]], 16, INKC); }, A, B, 8, 992); }, line3 = (A: V3, B: V3) => rope("r3", A, B, 9);
  const stick = (A: V3, B: V3) => span("stk", 1000, 60, (p) => { p.stroke([[12, 30], [988, 30]], 30, INKC); p.stroke([[12, 30], [988, 30]], 13, "#c98a5c"); p.ell(976, 30, 18, 18, "#fff3de", 8); }, A, B, 12, 988);
  /** two big boots walking right, seen from the side, a stolen letter stuck to each toe with glue. ph = 0..1 of one full stride */
  const shoeX = (fr: number) => -0.95 + 0.036 * (fr - 1605);
  const far0 = (o: number) => o > 0;
  const shoesD = (ph: number) => (p: Pen) => { p.g.translate(0, 900); for (const [o, ch] of [[0.5, "Y"], [0, "G"]] as const) { const u = (ph + o) % 1, st = u < 0.5, v = st ? u / 0.5 : (u - 0.5) / 0.5, x = st ? lerp(980, 440, v) : lerp(440, 980, smooth(v)), up = st ? 0 : 150 * Math.sin(Math.PI * v), rot = st ? 0 : 0.42 * Math.sin(Math.PI * 2 * v), far = o > 0;
      const hip: P2 = [700 + (far0(o) ? 40 : -20), -900], an: P2 = [x - 60, 880 - up]; p.stroke([hip, [(hip[0] + an[0]) / 2 + 60, 380], an], 190, INKC); p.stroke([hip, [(hip[0] + an[0]) / 2 + 60, 380], an], 158, far ? "#2c2148" : "#43336a");
      p.g.save(); p.g.translate(x, 1000 - up); p.g.rotate(rot); p.poly([[-150, -250], [30, -250], [40, -150], ...bow2([70, -150], [270, -150], [262, -10]), [262, 24], [-160, 24], [-170, -60]], far ? "#2a1a38" : INKC, 16); p.poly([[-172, 16], [270, 16], [270, 58], [-172, 58]], "#fff3de", 13); p.stroke([[-110, -210], [-116, -60]], 13, "#5c5488"); for (const y of [-200, -160]) p.stroke([[-30, y], [44, y + 14]], 12, "#fff3de");
      p.g.translate(200, -118); p.g.rotate(-0.16 - 0.5 * rot); for (const a of [-50, 0, 46]) { p.stroke([[a, 40], [a + 10, 10]], 26, INKC); p.stroke([[a, 44], [a + 10, 6]], 13, "#fff3de"); } p.poly([[-108, -196], [104, -206], [112, 6], [-100, 14]], "#ffc81a", 17); word1(p, ch, 2, -92, 190, INKC); p.g.restore(); }
      p.poly([[430, -960], [960, -960], [1010, -330], [800, -380], [712, -640], [620, -370], [410, -310]], "#3f8f8a", 17); };
  const clockAt = (min: number) => { const h = (min / 720) * 6.283, m = (min / 60) * 6.283, at: V3 = at3(s.set, 0, 3.85, -3.28); fx2(`clk${q(h, 60)}${q(m % 6.2832, 60)}`, 400, 400, (p) => { p.stroke([[200, 200], [200 + 84 * Math.sin(h), 200 - 84 * Math.cos(h)]], 20); p.stroke([[200, 200], [200 + 126 * Math.sin(m), 200 - 126 * Math.cos(m)]], 13); p.ell(200, 200, 12, 12, "#d9352c", 0); }, at, 0.72); };
  if (s.set === "flat") clockAt(id === 16 ? 240 + 9 * (f - 786) : id === 33 ? 660 + 3 * (f - 1776) : id === 34 ? 780 : 190 + id * 7);
  switch (id) {
    case 1: { // he glues a snail into a bowl
      const dn1 = glide01((f - 6) / 9), hit = f >= 15 ? Math.exp(-(f - 15) / 6) * Math.cos((f - 15) * 0.9) : 0; mx(-0.38, 0, -0.2, 1, { L: [150, 470 + 26 * w9 * (f < 20 ? 1 : 0.3)], hl: "brush", R: f < 26 ? [440, 440 + 60 * dn1] : [470, 440 - 20 * w9], rp: f < 26 ? "fist" : "open", lean: 3 * w9, k: 1 }); table(O3(0.62, 0, 0.12), "1.35,0.6,0.78,#c98a5c,#6e3426");
      if (dn1 < 1) sn(0.3, lerp(1.46, 1.02, dn1), 0.45, 0.5, { mood: "wow", shell: "#d9352c", ph: PH1 }); big(0.3, 0.88, 0.48, 0.68, "S", dn1 >= 1 ? { mood: f < 34 ? "wow" : "happy", shell: "#d9352c", ph: PH1, look: [Math.sin(t * 5), -0.3], sq: hit } : null, false, true);
      maid(0.78, 0.1 * bump(S(16), 0.25), -1.1, f > 15 ? "shock" : "nervous", seq([0, [-0.34, 1.2, "open"]], [16, [-0.4, 1.36, "open", -1.2]], [34, [-0.1, 0.98, "fist"]]), seq([0, [0.3, 1.1]], [16, [0.4, 1.36, "open", -1.9]], [34, [0.4, 1.2, "fist"]]), { look: -0.7, facing: -1, blob: false }); if (f > 34) dst(HR, 0.5 + 0.25 * w14); motes(8, 0, 1.8, 0.4, 2); break; }
    case 2: { // the sheet comes off the machine
      const u = clamp01((f - 60) / 11), hot = f > 62; mach(-0.2, -1.4, "", 1.95, hot ? "happy" : "sleep"); mx(0.95, 0, -0.6, 1, { L: u > 0 ? [130, 330 + 10 * w9] : [190, 480], R: [450, 460 + 14 * w9], rp: "open", hop: 16 * bump(2.0, 0.3), k: 2 });
      if (u < 1) fx2("sht" + q(u, 6), 1000, 1100, (p) => { const s = 60 * u, P: P2[] = [[60, 60 + s], [300, 20], [560, 40 + s], [940, 60], [980, 1000 - s], [820, 1080], [640, 1000], [420, 1080 - s], [220, 1000], [40, 1070]]; p.poly(P, "#fff3de", 17); for (const x of [250, 480, 720]) p.stroke([[x, 120], [x + 30, 960]], 9, "#c9b394"); }, O3(-0.2 + 1.2 * u, 1.12 + 2.6 * u, -1.1), 2.1, { rot: -0.9 * u });
      maid(-1.35 + 0.3 * glide01((f - 78) / 14), 0.12 * bump(S(66), 0.25) + 0.05 * bump(S(80), 0.18), -0.8, f > 90 ? "grin" : hot ? "shock" : "smile", seq([0, [-0.2, 1.05, "fist"]], [66, [-0.42, 1.4, "open", -1.2]], [82, [0.02, 1.02, "fist"]]), seq([0, [0.38, 1.3, "fist"]], [66, [0.42, 1.5, "fist"]], [82, [0.48, 1.12, "fist"]]), { look: 0.7, facing: 1, blob: false }); dst(HR, f < 66 ? -0.3 + 0.35 * w14 : f < 82 ? 0.1 : -1.2 + 0.4 * w14); cat(0.2 - 0.5 * glide01((f - 63) / 12), 0.34 * bump(S(63), 0.4), 0.3, 0.62); motes(10, 0, 1.8, 0, 3); break; }
    case 3: { // and called it a telegraph
      const a = 0.5 + 0.5 * w9, cl = Math.abs(w14); mach(0, -1.5, "TELEGRAPH"[clampI((f - 108) / 4, 8)], 2.0); mx(0.1, 0, 0, 1, { L: f > 108 ? [110, 340 - 16 * a] : [220, 540], R: f > 108 ? [490, 340 + 16 * a] : [382, 540], lp: "open", rp: "open", hop: 20 * bump(3.65, 0.34), lean: 4 * w9, k: 3 });
      maid(-0.86, 0, -0.75, f > 124 ? "stern" : "nervous", seq([0, [-0.08, 1.0, "fist"]], [112, [-0.42, 1.2, "open"]], [126, [-0.3, 0.84, "fist", 1.57]]), seq([0, [0.34, 1.02, "fist"]], [112, [0.4, 1.3, "fist"]], [126, [0.46, 1.36, "fist"]]), { look: 0.6 }); dst(HR, f < 112 ? -1.1 + 0.4 * w14 : f < 126 ? -0.2 : 0.5 * w9);
      kid(1)(0.98 - 0.12 * glide01((f - 118) / 10), 0.1 * fl(8), -0.7, "grin", seq([0, [-0.42, 1.42, "point", -2.4]], [122, [-0.12 * cl, 1.14, "open", 0]]), seq([0, [0.3, 1.0]], [122, [0.06 + 0.14 * cl, 1.14, "open", 3.1]]), { look: -0.7, blob: false }); cat(lerp(-0.62, -0.5, clamp01((f - 97) / 49)), 0.2 * bump(S(116), 0.3), 0.4, 0.55); motes(8, 0, 1.8, 0, 3); break; }
    case 4: { // one snail for every letter
      const h = "ABCDEGHIJLMN"[clampI((f - 154) / 4.4, 11)]; mach(0, -1.1, f < 152 ? "" : h, 2.1); mx(1.3, 0, -0.75, 1, { L: [100 + 5 * w9, 470], lp: "point", ld: 3.1, R: [440, 520 + 12 * w9], k: 4 }); kid(2)(-1.28, 0.06 * fl(7), -0.8, "grin", seq([0, [-0.3, 1.0]], [178, [-0.38, 1.4, "fist"]]), seq([0, [0.4, 1.34, "point", -0.4]], [178, [0.36, 1.1 + 0.05 * w14, "fist"]]), { look: 0.8, facing: 1 }); if (f > 178) leafA(HR); break; }
    case 5: { // Paris, 1850
      people(140, -5.0, 0, 5, 1.25, 13); const x = lerp(1.7, 1.05, clamp01((f - 208) / 66)), jg = 0.02 * w14; mx(x, 0, 0.6, 1, { mode: "walk", phase: PH(t, 1.7, 24), L: [192, 560], R: [408, 560], k: 5 }); for (const [k, c] of ["#4f62a8", "#ffc81a"].entries()) sn(x - 0.12 + 0.22 * k, 0.84 + jg, 0.76, 0.26, { shell: c, ph: PH1 + 0.3 * k, look: [Math.sin(t * 3 + k), -0.4], mood: k && f > 240 ? "wow" : "happy" });
      fx2("bx", 420, 260, (p) => { p.poly([[20, 90], [400, 90], [380, 250], [40, 250]], "#c98a5c", 15); p.stroke([[30, 150], [390, 150]], 8); p.stroke([[34, 200], [386, 200]], 8); }, O3(x, 0.72 + jg, 0.84), 0.5); for (const s of [-1, 1]) limb(O3(x + s * 0.28, 0.98, 0.82), O3(x + s * 0.2, 0.76 + jg, 0.86), s < 0 ? "#2c6a72" : "#3f8f8a", 1, 0.02, { dir: s < 0 ? 0.3 : 2.8, t: s });
      const th = bump(S(236), 0.75), c2 = f > 236 && f < 258; baker(-1.05, 0.05 * bump(S(258), 0.2), -0.4, c2 ? "shock" : f > 258 ? "grin" : "whistle", seq([0, [-0.34, 1.0]], [240, [-0.36, 1.5, "open", -1.4]], [258, [-0.3, 0.84, "fist", 1.57]]), seq([0, [0.4, 1.0, "fist"]], [240, [0.44, 1.34, "open", -1.4]], [258, [0.44, 1.2, "fist"]]), { look: 0.6, facing: 1 }); bread([HR[0], HR[1] + 0.22 + 1.1 * th, HR[2]], 0.75, 1.3 + 6.283 * glide01((f - 236) / 22) + 0.1 * w9); pigeons(4, -0.1, 1.3, 99); clouds(5, 12, 0.012, 9, 0, -34); break; }
    case 6: { // a real telegraph needed wires
      const pull = 0.5 + 0.5 * Math.sin((f - 274) * 0.35), y = 1.55 + 0.04 * w9; for (const u of [-0.17, 0.17]) fx2("spk", 160, 50, (p) => p.poly([[8, 12], [152, 12], [152, 38], [8, 38]], "#7a7098", 11), O3(-1.98 + u, y - 0.02, -2.74), 0.3); hand(1)(-1.98, y, -2.68, f > 312 ? "shock" : "stern", seq([0, [-0.24, 1.3, "fist", -1.4]], [312, [-0.4, 1.5, "open"]]), [0.42, 1.36 - 0.12 * pull, "fist", 0.4], { look: 0.6, facing: 1, blob: false, roll: f > 312 ? 0.12 * w9 : 0 }); fx2("blt", 300, 70, (p) => { p.poly([[10, 14], [290, 14], [290, 56], [10, 56]], "#ffc81a", 12); p.poly([[126, 8], [174, 8], [174, 62], [126, 62]], "#fff3de", 9); }, O3(-1.98, y + 0.62, -2.5), 0.5); const top = HR;
      const lean = 0.08 * w9, slip = 0.16 * bump(S(312), 0.5); hand(2)(0.1 - lean - 0.22 * glide01((f - 296) / 8) + 0.3 * glide01((f - 312) / 6), 0.05 * fl(9), -0.7, f > 312 && f < 326 ? "shock" : "pained", [-0.42, 1.18 + 0.1 * pull, "fist", -2.6], [0.4, 0.92 - 0.1 * pull, "fist", 0.6], { look: -0.6, facing: -1, roll: 0.14 + 0.06 * w9 - slip }); const a1 = HL, b1 = HR; wire(top, a1); wire(a1, b1); wire(b1, O3(1.18, 0.86, -0.1)); coil(1.2, 0.42, -0.2, 0.9, t * 3);
      gent(1)(1.5, 0.1 * bump(S(318), 0.25), -1.1, "stern", seq([0, [-0.42, 1.4, "point", -2.2]], [318, [-0.38, 1.5, "fist"]]), seq([0, [0.3, 0.84, "fist", 1.57]], [300, [0.4, 1.2, "fist"]]), { look: -0.7, facing: -1 }); for (let k = 0; k < 2; k++) fx2("pg" + (f > 312 ? Math.floor(t * 12 + k) % 3 : 0), 300, 200, pigD(f > 312 ? Math.floor(t * 12 + k) % 3 : 0), O3(2.35 + 0.55 * k + 0.03 * (f - 312) * (f > 312 ? 1 : 0), 4.92 + 0.03 * fl(6, k) + 0.02 * Math.max(0, f - 312), -4.4), 0.42); sheepAt(lerp(-0.95, -0.6, clamp01((f - 274) / 70)), -1.9, 0.9); clouds(5, 11, 0.012, 9, 0, -40); break; }
    case 7: { // his idea
      fx2("esl" + clampI((f - 352) / 5, 9) + (Math.floor(t * 4) % 2), 900, 1300, (p) => { const n = clampI((f - 352) / 5, 9); for (const x of [200, 700]) p.stroke([[x, 200], [x + (x < 400 ? -90 : 90), 1270]], 34, INKC); for (const x of [200, 700]) p.stroke([[x, 200], [x + (x < 400 ? -90 : 90), 1270]], 14, "#c98a5c"); p.poly([[30, 40], [870, 40], [870, 760], [30, 760]], "#fff3de", 18); snail(p, 240, 420, 0.85, { shell: "#d9352c", mood: "love", ph: 0.2 }); snail(p, 660, 420, 0.85, { shell: "#4f62a8", mood: "love", ph: 0.7, flip: true }); heartP(p, 450, 170 - 10 * (Math.floor(t * 4) % 2), 62); for (let i = 0; i < n; i++) p.ell(250 + i * 50, 590 + 40 * Math.sin(i * 0.8), 13, 13, "#d9352c", 6); }, O3(-0.38, 1.66, -1.3), 1.3);
      mx(0.62, 0, -0.1, 1, { L: [130, 370 + 20 * w9], hl: "pointer", R: [450, 470 - 14 * w9], rp: "open", lean: 4 * w9, k: 7 }); kid(1)(-0.42, 0.1 * bump(S(372), 0.25) + 0.1 * bump(S(392), 0.25), 0.0, f > 372 ? "grin" : "neutral", seq([0, [-0.3, 0.9]], [372, [-0.4, 1.4, "fist"]], [390, [-0.3, 0.84, "fist", 1.57]]), seq([0, [0.4, 0.86, "fist"]], [390, [0.42, 1.3, "point", -1.2]]), { look: 0.7, facing: 1, sc: 0.78 }); if (f < 390) leafA(HR); cat(0.12, 0.2 * bump(S(362), 0.3) + 0.2 * bump(S(378), 0.3), 0.5, 0.5); break; }
    case 8: { // once two snails mate
      const u = glide01((f - 410) / 28), k = 0.03 * w9 * u; sn(lerp(-1.3, -0.6, u) + k, 0, 0, 1.2, { shell: "#d9352c", mood: u > 0.8 ? "love" : "happy", ph: PH(t, 0.9, 24), look: [0.9, 0] }); sn(lerp(1.3, 0.6, u) - k, 0, 0.02, 1.2, { shell: "#4f62a8", mood: u > 0.8 ? "love" : "happy", ph: PH(t, 0.8, 24), flip: true, look: [0.9, 0] }); for (let j = 0; j < 7; j++) { const v = (t - 14.55 - 0.17 * j) / 1.3; if (v > 0 && v < 1) fx2("hrt", 200, 190, (p) => heartP(p, 100, 90, 70), O3(0.35 * Math.sin(j * 2.3), 1.35 + 1.5 * v, 0.1), 0.42 * Math.min(1, 5 * v) * (1 - 0.6 * v * v), { rot: 0.25 * Math.sin(t * 5 + j) }); }
      sn(1.55, 0.0, -1.5, 0.7, { shell: "#ffc81a", mood: u > 0.8 ? "wow" : "sly", ph: PH1, flip: true }); lady(-0.9 + 0.4 * Math.sin(t * 1.7), 0.05, 0.75, t); bug(0.9 * Math.sin(t * 1.9), 2.1 + 0.25 * Math.sin(t * 5), -0.6, true); break; }
    case 9: { // they stay connected
      const u = glide01((f - 470) / 24), xa = lerp(-0.6, -1.0, u), xb = -xa, pu = ((t * 1.6) % 1); sn(xa, 0, 0, 1.2, { shell: "#d9352c", mood: f > 492 ? "wow" : "happy", ph: PH(t, 0.9, 24), look: [0.8, -0.2] }); sn(xb, 0, 0.02, 1.2, { shell: "#4f62a8", mood: f > 492 ? "wow" : "happy", ph: PH(t, 0.8, 24), flip: true, look: [0.8, -0.2] });
      const n = 13; for (let k = 0; k <= n; k++) { const v = k / n, on = Math.abs(v - pu) < 0.04; fx2("lnk" + on, 60, 60, (p) => p.ell(30, 30, on ? 26 : 18, on ? 26 : 18, on ? "#ffffff" : "#ffc81a", 8), O3(lerp(xa + 0.1, xb - 0.1, v), 0.75 + 0.95 * Math.sin(Math.PI * v) + 0.05 * Math.sin(t * 6 + k), 0.2), on ? 0.2 : 0.13); } glowAt(O3(lerp(xa, xb, pu), 0.75 + 0.95 * Math.sin(Math.PI * pu), 0.18), 0.9); sn(0.1, 0, -1.6, 0.7, { shell: "#ffc81a", mood: "wow", ph: PH1, look: [Math.sin(t * 5), -0.6] }); lady(0.3 * Math.sin(t * 2), 0.05, 0.9, t + 1); bug(-0.6 + 0.5 * Math.sin(t * 2.1), 2.7 + 0.2 * Math.sin(t * 5), -0.7, true); break; }
    case 10: { // touch one in Paris
      const po = f < 512 ? glide01((f - 505) / 6) : 0.7 + 0.3 * Math.max(0, Math.sin((f - 512) * 0.5)), hot = f >= 511, hit = hot ? 0.6 * Math.exp(-(f - 511) / 7) * Math.cos((f - 511) * 0.8) : 0, J = mx(-0.52, 0, -0.75, 1, { L: [240, 470], R: [440, 460], noArms: true, lean: 14 + 3 * w9, k: 10 }); big(0.26, 0.92, 0.1, 0.92, "P", { shell: "#d9352c", mood: hot ? "wow" : "sleep", ph: PH1, look: [-0.5, -0.3], sq: hit }, hot, true);
      const sh = O3(-0.04 - 0.16 * (1 - po), 1.3 + 0.06 * (1 - po), 0.3); if (hot) rays(O3(0.2, 1.14, 0.02), 0.44); limb(J(356, 462, 0.12), sh, "#3f8f8a", 1, 0.14, { pose: "point", dir: 0.45, t: -1 }); limb(J(244, 462, 0.06), J(138, 476 + 14 * w9, 0.1), "#2c6a72", 1, 0.06, { pose: "open", dir: -1.9, t: -1 });
      maid(0.86, 0.14 * bump(S(513), 0.28), -1.5, hot ? "shock" : "neutral", seq([0, [-0.3, 1.0]], [513, [-0.42, 1.36, "open", -1.2]], [528, [-0.3, 0.84, "fist", 1.57]]), seq([0, [0.38, 1.16, "fist"]], [513, [0.42, 1.44, "fist"]], [528, [0.4, 1.2, "fist"]]), { look: -0.6, facing: -1, blob: false }); dst(HR, f < 513 ? 0.4 * w14 : f < 528 ? 0.2 : -0.6 + 0.3 * w14); break; }
    case 11: { // its partner feels it, far away
      const h = f >= 560, a = h ? 0.34 * Math.abs(Math.sin((f - 560) * 0.24)) * Math.exp(-(f - 560) / 26) : 0; veh("crate", "1.0,0.8,0.6,#c98a5c", O3(0, 0, 0)); big(0, 0.98, 0.32, 0.95, "P", { shell: "#4f62a8", mood: h ? "wow" : "sleep", ph: PH1, look: [Math.sin(t * 9), -0.3], sq: h ? 0.5 * Math.exp(-(f - 560) / 7) : 0, up: a }, h, true); if (h) rays(O3(0, 1.36, 0.2), 0.7);
      const J = cow(-0.95, h ? 0.14 * fl(9) : 0, -0.4, h ? "shock" : "sleep", h ? go2(18.7, [-0.3, 0.95], [-0.4, 1.6, "open"]) : [-0.26, 0.9], h ? go2(18.7, [0.3, 0.95], [0.4, 1.56, "open"]) : [0.26, 0.9], { look: 0.6, facing: 1, blob: !h }); if (h) hatOver(J(0.05, 2.25 + 0.2 * bump(18.7, 0.5), 0.1), "#a4532c"); dame(3)(0.98, 0, -0.7, h ? "shock" : "smile", h ? [-0.42, 1.38, "open", -1.2] : [-0.12, 1.24, "fist"], h ? [0.42, 1.38, "open", -1.9] : [0.3, 1.0], { look: -0.7, facing: -1, free: h ? undefined : "R" }); horseAt(2.0, 0, -3.4, 0.9, -1); tumble(lerp(2.6, -2.4, clamp01((f - 544) / 56)), 1.3); break; }
    case 12: { // so he needed two machines
      const s2 = f >= 621, k2 = clamp01((f - 621) / 9), dr = 1.6 * (1 - k2) * (1 - k2); mach(-1.15, -1.7, "", 1.5); if (s2) mach(1.15, -1.7, "", 1.5, f < 636 ? "wow" : "happy", dr); if (s2) puff("m2", O3(1.15, 0.1, -1.4), 21.0, 0.8); mx(0, 0, 0, 1, { L: [140, 420 + 10 * w9], lp: s2 ? "open" : "point", ld: s2 ? undefined : 3.1, R: s2 ? [460, 420 - 10 * w9] : [430, 540], rp: s2 ? "open" : "fist", hop: 26 * bump(20.95, 0.3), k: 12 });
      maid(-0.95, 0.24 * bump(S(630), 0.3), -0.5, s2 ? "shock" : "tired", seq([0, [-0.42, 1.24, "fist"]], [630, [-0.42, 1.4, "open", -1.2]], [642, [-0.3, 0.84, "fist", 1.57]]), seq([0, [0.3, 0.84, "fist", 1.57]], [630, [0.4, 1.36, "open", -1.9]], [642, [0.4, 1.0, "open"]]), { look: s2 ? 0.7 : -0.6, facing: s2 ? 1 : -1, blob: false }); if (f < 630) dst(HL, 0.4 + 0.45 * w14); else gripT("dst0", 160, 420, dstD, O3(-1.2, Math.max(0.06, 1.2 - 5 * (t - S(630)) ** 2), -0.4), 0.2, 0, 1.4);
      kid(1)(1.0 - 0.16 * glide01((f - 619) / 8), 0.22 * bump(S(629), 0.3), -0.35, s2 ? "grin" : "neutral", seq([0, [-0.3, 0.9]], [612, [-0.42, 1.5, "open"]], [632, [-0.4, 1.36, "fist"]]), seq([0, [0.38, 1.0, "fist"]], [612, [0.42, 1.5, "open"]], [632, [0.42, 1.56, "fist"]]), { look: s2 ? 0.6 : -0.6, blob: false }); if (f < 612) leafA(HR); cat(0.62 - 0.5 * glide01((f - 629) / 9), 0.3 * bump(S(629), 0.32), 0.6, 0.55); break; }
    case 13: { // and somebody else's money
      const pl = 0.5 + 0.5 * w9, turn = f < 684, J = mx(0, 0, 0, 1, { L: turn ? [186 - 16 * pl, 560] : [150, 500], R: turn ? [414 + 16 * pl, 560] : [470, 400], rp: turn ? "fist" : "point", rd: -1.5, k: 13, pet: "sly" }); if (turn) for (const s of [-1, 1]) fx2("pck" + s, 130, 190, (p) => { const m = (x: number) => (s < 0 ? 130 - x : x); p.poly([[m(34), 10], [m(96), 10], [m(120), 120], [m(84), 176], [m(30), 150], [m(14), 80]], "#fff3de", 13); p.stroke([[m(64), 40], [m(70), 120]], 7, "#c9b394"); }, J(300 + s * (114 + 16 * pl), 640, 0.12), 0.24, { rot: s * (0.2 + 0.12 * w9) });
      bug(0.36 + 0.14 * Math.sin(t * 3), 0.62 + 0.3 * clamp01((f - 656) / 24) + 0.05 * w14, 0.5); { const u = (t - S(664)) * 1.6; if (u > 0) fx2("con", 80, 80, coinD, O3(0.22 + 0.24 * Math.min(1.4, u), 0.09 + Math.abs(0.55 * Math.exp(-1.6 * u) * Math.cos(u * 4.2)), 0.5), 0.15, { rot: -u * 6 }); }
      land(-0.76, 0.05 * fl(6) * (f > 672 ? 1 : 0), -0.6, f > 672 ? "angry" : "stern", seq([0, [-0.3, 0.84, "fist", 1.57]], [672, [-0.42, 1.44, "fist"]]), [0.0, 0.98 + 0.05 * w14, "fist", -0.3], { look: 0.7, facing: 1 }); fx2("bil", 300, 380, (p) => { p.poly([[14, 14], [286, 14], [286, 366], [14, 366]], "#fff3de", 14); word1(p, "RENT", 150, 84, 90, "#d9352c", "sans-serif", 240); for (let i = 0; i < 4; i++) p.stroke([[50, 160 + i * 48], [250 - 40 * (i % 2), 160 + i * 48]], 11, "#7a7098"); }, [HR[0] - 0.06, HR[1] + 0.02, HR[2] + 0.04], 0.36, { rot: 0.1 * w9 });
      maid(0.8, 0, -0.7, f > 676 ? "shock" : "nervous", seq([0, [-0.1, 0.96, "fist"]], [674, [-0.42, 1.1, "open", 2.8]], [690, [-0.12, 1.0, "fist"]]), seq([0, [0.34, 1.0, "fist"]], [674, [0.42, 1.1, "open", 0.3]], [690, [0.38, 1.14, "fist"]]), { look: -0.6, facing: -1 }); if (f < 674 || f > 690) dst(HR, 0.4 * w14); cat(0.62 - 0.12 * glide01((f - 676) / 7), 0.24 * bump(S(674), 0.3), 0.35, 0.55); break; }
    case 14: { // a gym owner named Triat
      const l = glide01((f - 706) / 10), pmp = 0.05 * w9, yb = lerp(1.15, 2.02, l) + pmp, J = tri(0, 0, 0, f < 716 ? "pained" : f < 734 ? "smile" : "grin", [-0.5, yb, "fist", -1.5], [0.5, yb, "fist", -1.5], { look: 0, fix: true }); bar(J(0, yb + 0.02, 0.02), 2.3); for (const s of [-1, 1]) { const kx = s * 0.98, sw = 0.14 * Math.sin(t * 5 + s), lt = s > 0 ? f > 726 && f < 742 : f > 738; kid(s + 2)(kx + sw, yb - 1.17, -0.05, lt ? "shock" : s > 0 ? "laugh" : "grin", [-0.26, 1.74, "fist", -1.5], lt ? [0.46, 1.1 + 0.1 * w14, "open"] : [0.26, 1.74, "fist", -1.5], { sc: 0.8, blob: false, roll: (lt ? 0.24 : 0.16) * Math.sin(t * 5 + s) }); }
      hand(3)(2.6, 1.2 + 0.7 * clamp01((f - 704) / 50) + 0.05 * w9, -2.9, "stern", [-0.3, 1.6 + 0.08 * w9, "fist", -1.5], [0.3, 1.6 - 0.08 * w9, "fist", -1.5], { blob: false }); gent(2)(-0.62, 0, -2.6, "shock", seq([0, [-0.3, 1.0]], [718, [-0.4, 1.5, "open"]]), seq([0, [0.3, 1.0]], [718, [0.4, 1.5, "open"]]), { look: 0.6 }); cat(0.75, 0.24 * bump(S(716), 0.3), 0.5, 0.55); break; }
    case 15: { // believed him
      const gv = glide01((f - 757) / 10); tri(-0.55, 0, 0, "grin", seq([0, [-0.36, 0.98, "fist", 1.57]], [770, [-0.3, 0.84, "fist", 1.57]]), [lerp(0.3, 0.52, gv), lerp(1.0, 1.24, gv) + 0.03 * w9, "fist", -0.2], { look: 0.7, facing: 1, fix: true }); bag([HR[0], HR[1] - 0.16, HR[2] - 0.04], 0.42); mx(0.62, 0, 0, 1, { L: gv > 0.8 ? [170, 530 + 14 * w9] : [200, 580], lp: "open", R: [gv > 0.8 ? 470 : 410, gv > 0.8 ? 370 + 12 * w9 : 540], rp: gv > 0.8 ? "open" : "fist", hop: 26 * bump(25.5, 0.3), k: 15 }); if (f > 768) for (let k = 0; k < 4; k++) { const v = ((t * 1.1 + k / 4) % 1); fx2("con", 80, 80, coinD, [HR[0] + 0.16 * Math.sin(k * 3), HR[1] + 0.7 * v * (1 - v), HR[2] + 0.02], 0.12, { rot: t * 6 }); }
      kid(3)(0.06 + 0.16 * Math.sin(t * 4), 1.2, -2.2, f > 766 ? "shock" : "laugh", [-0.26, 1.74, "fist", -1.5], f > 766 ? [0.44, 1.2 + 0.06 * w14, "point", 1.2] : [0.26, 1.74, "fist", -1.5], { sc: 0.9, blob: false, roll: 0.14 * Math.sin(t * 4) }); for (const s of [-0.24, 0.24]) { fx2("rng", 120, 120, (p) => { p.ell(60, 60, 46, 46, null, 30); p.g.strokeStyle = "#ffc81a"; p.g.lineWidth = 13; p.g.beginPath(); p.g.arc(60, 60, 46, 0, 7); p.g.stroke(); }, O3(0.06 + s + 0.16 * Math.sin(t * 4), 2.55, -2.24), 0.26); line3(O3(0.06 + s + 0.16 * Math.sin(t * 4), 2.66, -2.25), O3(0.06 + s, 5.2, -2.25)); } break; }
    case 16: { // tired of waiting
      const tp = Math.max(0, w9), ck = f > 832; tri(0.1, 0, 0, ck ? "angry" : f > 812 ? "yawn" : "tired", seq([0, [0.12, 1.0, "fist", 0.1]], [812, [-0.42, 1.5, "fist"]], [832, [-0.3, 0.84, "fist", 1.57]]), seq([0, [-0.12, 1.04 + 0.04 * tp, "fist", 3.0]], [812, [0.42, 1.5, "fist"]], [832, [-0.46, 1.26, "point", 3.0]]), { look: -0.8, facing: -1, roll: 0.02 * w9 }); mach(-0.95, -1.5, "", 1.7, "sleep"); mx(-1.05, 0, -0.45, 1, { L: [170, 500 + 20 * w14], R: [450 + 10 * w9, 480], rp: "open", lean: 5 * w9, k: 16 });
      for (let k = 0; k < 7; k++) { const v = ((t * 0.62 + k / 7) % 1); fx2("cal" + (k % 3), 260, 300, (p) => { p.poly([[14, 14], [246, 14], [246, 286], [14, 286]], "#fff3de", 13); p.poly([[14, 14], [246, 14], [246, 80], [14, 80]], "#d9352c", 11); word1(p, ["7", "18", "30"][k % 3], 130, 190, 150, INKC); }, O3(0.62 + 0.7 * v + 0.1 * Math.sin(t * 3 + k), 2.9 - 2.7 * v, -1.8 - 0.1 * k), 0.3, { rot: Math.sin(t * 4 + k * 2) }); }
      const sw = f < 822; maid(0.98, 0, -0.9, sw ? "tired" : f < 834 ? "yawn" : "sleep", seq([0, [-0.1, 1.06, "fist"]], [822, [-0.42, 1.44, "open"]], [834, [-0.06, 1.0, "fist"]]), seq([0, [0.08, 0.86, "fist"]], [834, [0.06, 0.92, "fist"]]), { look: -0.4, roll: sw ? 0.05 * w9 : 0.1 }); broom(HR, sw ? 0.3 * w9 : 0.05); cat(0.62, 0, 0.55, 0.62, true); fx2("zz", 200, 180, zzzD, O3(0.36, 0.5 + 0.05 * w9, 0.6), 0.24); break; }
    case 17: { // show me
      const e: Expr = f < 857 ? "stern" : f < 866 ? "shock" : f < 870 ? "stern" : f < 880 ? "grin" : "angry"; tri(0.02, 0, 0, e, [-0.3, 1.0], f > 868 ? [0.44 + 0.02 * w14, 1.0, "point", -1.6] : [0.3, 0.9], { look: -0.2, tilt: 5 * w9, roll: 0.03 * w14 }); mx(-0.62, 0, -0.9, 1, { L: [140, 440], R: [450, 440], lp: "open", rp: "open", ld: -1.4, rd: -1.7, k: 17, hop: 20 * bump(28.55, 0.3) }); maid(0.62, 0.2 * bump(S(857), 0.25), -1.4, f > 868 ? "grin" : "shock", seq([0, [-0.1, 1.0, "fist"]], [857, [-0.42, 1.4, "open", -1.2]], [869, [-0.3, 0.84, "fist", 1.57]]), seq([0, [0.2, 1.0, "fist"]], [857, [0.3, 1.0, "open"]], [869, [0.34, 1.5, "fist"]]), { look: -0.6, blob: false }); if (f > 868) dst(HR, 0.5 * w14); break; }
    case 18: { // both machines, in one apartment
      mach(-1.5, -1.9, "", 1.55, "happy"); mach(1.5, -1.9, "", 1.55, f > 950 ? "wow" : "happy"); const a = 0.5 + 0.5 * w9, pn = f < 924 ? 0 : f < 956 ? 1 : 2; mx(0, 0, -0.6, 1, { L: pn === 0 ? [110, 400 - 10 * a] : [150, 500], lp: pn === 0 ? "point" : "open", ld: 3.1, R: pn === 1 ? [490, 400 - 10 * a] : [450, 500], rp: pn === 1 ? "point" : "open", rd: 0, lean: 4 * w9, hop: 18 * bump(32.0, 0.3), k: 18 });
      const tx = lerp(-0.92, -1.12, glide01((f - 936) / 16)); tri(tx, 0.04 * fl(9) * (f > 936 && f < 954 ? 1 : 0), 0.7, f > 966 ? "shock" : f > 912 ? "stern" : "neutral", seq([0, [0.12, 1.0, "fist", 0.1]], [908, [-0.42, 1.44, "point", -1.5]], [936, [-0.3, 0.84, "fist", 1.57]], [968, [-0.42, 1.3, "open"]]), seq([0, [-0.12, 1.04, "fist", 3.0]], [908, [0.3, 0.84, "fist", 1.57]], [928, [0.44, 1.44, "point", -1.5]], [954, [0.1, 1.04, "fist"]], [968, [0.42, 1.3, "open"]]), { look: f < 924 ? -0.7 : 0.8, facing: 1 });
      const wr = f < 926 || f > 956; rep(1.0 + 0.2 * glide01((f - 928) / 12), 0.12 * bump(S(928), 0.25), 0.75, f > 940 ? "shock" : "grin", seq([0, [-0.12, 1.04, "fist", 0]], [928, [-0.44, 1.3, "open"]], [956, [-0.12, 1.04, "fist", 0]]), wr ? [0.1 + 0.06 * w14, 1.08, "fist", 3.4] : [0.44, 1.44, "fist"], { look: f < 924 ? -0.8 : 0.6, facing: -1 }); if (wr) pad([HL[0] + 0.05, HL[1] + 0.05, HL[2] - 0.04]);
      maid(lerp(0.52, -0.56, glide01((f - 924) / 26)), 0.05 * fl(8), -1.5, f > 962 ? "grin" : "whistle", seq([0, [-0.3, 0.84, "fist", 1.57]], [952, [-0.42, 1.4, "fist"]]), seq([0, [0.42, 1.36, "fist"]], [930, [0.3, 1.0, "fist"]], [952, [0.42, 1.2, "fist"]]), { look: 0.6, blob: false }); if (f < 952) dst(HR, 0.55 * w14); else dst(HL, 0.4 * w9); kid(1)(1.72 - 0.3 * glide01((f - 955) / 10), 0.24 * bump(S(955), 0.3) + 0.2 * bump(S(968), 0.3), -0.9, "grin", seq([0, [-0.42, 1.2, "fist"]], [955, [-0.42, 1.5, "open"]]), seq([0, [0.3, 0.9]], [920, [0.4, 1.4, "fist"]], [955, [0.42, 1.5, "open"]]), { look: -0.7, blob: false }); if (f < 955) leafA(HL); cat(lerp(-0.7, 0.7, clamp01((f - 884) / 100)), 0.03 * fl(9), 1.3, 0.55); break; }
    case 19: { // they touched the snails: Benoit the G, Triat the Y and the M
      const ch = f < 1000 ? "G" : f < 1013 ? "Y" : "M", hot = (f - 985) % 13 > 4, M = mach(MA, -1.2, hot ? ch : "", 1.9), B = M(ch), d = hot ? 0 : 0.12, g = f < 1000, xM = MA - 1.02, JM = mx(xM, 0, -0.75, 1, { L: [150, 520 + 14 * w14], R: [440, 460], noArms: true, hop: 12 * fl(8) * (g ? 0 : 1), k: 19 }); limb(JM(244, 462, 0.05), JM(150, 540 + 14 * w14, 0.05), "#2c6a72", 1, 0.06, { t: -1 }); limb(JM(356, 462, 0.05), g ? [B[0] - 0.1 - d, B[1] - 0.12, B[2] + 0.36] : JM(470, 420 + 20 * w14, 0.08), "#3f8f8a", 1, 0.06, { pose: g ? "point" : "open", dir: g ? -0.6 : -1.2, t: 1 });
      const yl = ch === "Y", J = tri(MA + 0.94 - (yl ? 0.06 : 0), 0, -0.6, g ? "stern" : f > 1016 ? "shock" : "grin", null, seq([0, [0.12, 1.02, "fist"]], [1000, [0.3, 0.84, "fist", 1.57]], [1016, [0.44, 1.4, "open"]]), { look: -0.8, facing: -1, roll: yl ? 0.1 : 0, fix: true }); limb(J(-0.18, 1.1, 0.02), g ? J(-0.12, 1.0, 0.06) : [B[0] + 0.14 + d, B[1] - (yl ? 0 : 0.1), B[2] + 0.4], TRI.skin!, 1, 0.06, { pose: g ? "fist" : "point", dir: g ? 3 : yl ? 2.9 : -2.7, t: -1 }); if (hot) rays([B[0], B[1], B[2] + 0.03], 0.3); cat(MA + lerp(-0.6, -0.4, clamp01((f - 985) / 40)), 1.99, -1.15, 0.5); break; }
    case 20: { // and spelled the French word for gym
      const n = clampI((f - 1027) / 9, 6), w = "GYMNASE", M = mach(MA, -1.3, w[n], 1.9), B = M(w[n]); rays([B[0], B[1], B[2] + 0.03], 0.3); tri(MA + 1.04, 0, -0.5, n > 5 ? "shock" : "grin", [-0.42, 1.16 + 0.05 * w14, "fist", 3.0], seq([0, [0.3, 0.84, "fist", 1.57]], [1056, [0.42, 1.4, "fist"]], [1082, [0.42, 1.46, "open"]]), { look: -0.7, facing: -1, fix: true }); stick(HL, [B[0], B[1], B[2] + 0.12]);
      const JM = mx(MA - 1.05, 0, -0.35, 1, { L: [74, 452], R: [526, 452], ld: 0, rd: 3.1, k: 20, hop: 12 * fl(9) * (n > 5 ? 1 : 0.4) }); slate(JM(300, 452, 0.06), 0.9, w.slice(0, n + 1), 0.03 * w9); const cx = lerp(MA - 0.7, MA + 0.7, glide01((f - 1030) / 50)); cat(cx, 1.99 + 0.16 * bump(S(1052), 0.25) + 0.16 * bump(S(1072), 0.25), -1.25, 0.5); break; }
    case 21: { // gymnase
      tri(0, 0, 0, f > 1096 ? "grin" : "smile", [-0.46, 0.96, "fist", 0], [0.46, 0.96, "fist", 3.1], { look: 0, roll: 0.03 * w9, fix: true }); held2(1.02, (at) => slate(at, 1.02, "GYMNASE"), 0.07 * bump(36.55, 0.3)); mx(0.7, 0, -0.9, 1, { L: [130, 440], lp: "open", R: [460, 350 + 14 * w14], rp: "open", hop: 14 * fl(8), k: 21 }); kid(1)(-0.72, 0.34 + 0.16 * fl(8), -0.8, "laugh", seq([0, [-0.1 - 0.14 * Math.abs(w14), 0.9, "open", 0]], [1110, [-0.5, 1.54, "fist"]]), seq([0, [0.1 + 0.14 * Math.abs(w14), 0.9, "open", 3.1]], [1110, [0.3, 0.84, "fist", 1.57]]), { blob: false }); if (f > 1110) fx2("hatK", 240, 160, hat1D("#372c52"), [HL[0], HL[1] + 0.12, HL[2]], 0.36, { rot: 0.4 * w14 }); break; }
    case 22: { // out came gymoate
      const w = "GYMOATE", n = f < 1160 ? clampI((f - 1130) / 9, 2) : clampI(3 + (f - 1160) / 5, 6), M = mach(MB, -1.3, w[n], 1.9), B = M(w[n]), bad = f > 1166; rays([B[0], B[1], B[2] + 0.03], 0.3); rep(MB - 0.3, 0, -0.25, bad ? "shock" : "neutral", [-0.5, 0.96, "fist", 0], [0.5, 0.96, "fist", 3.1], { look: 0.2, tilt: bad ? 9 * w9 : 0 }); held2(1.02, (at) => slate(at, 1.02, w.slice(0, n + 1)));
      mx(MB - 1.12, 0, -0.5, 1, { L: f > 1178 ? [140, 440 + 10 * w9] : [190, 520 + 8 * w14], R: f > 1178 ? [460, 440 - 10 * w9] : [410, 520 - 8 * w14], lp: f > 1178 ? "open" : "fist", rp: f > 1178 ? "open" : "fist", k: 22 }); if (f > 1160 && f < 1186) sweat(O3(MB - 1.12, 0, -0.45)); maid(MB + 0.74, 0.14 * bump(S(1166), 0.25), -0.5, bad ? "dazed" : "smile", seq([0, [-0.4, 1.3, "point", -2.6]], [1166, [-0.42, 1.4, "open", -1.2]], [1182, [-0.3, 0.84, "fist", 1.57]]), seq([0, [0.38, 1.1, "fist"]], [1166, [0.42, 1.44, "fist"]], [1182, [0.42, 1.24, "fist"]]), { look: -0.7, blob: false }); dst(HR, bad && f < 1182 ? 0.2 : 0.4 * w14); break; }
    case 23: { // a reporter was amazed
      const j = 0.2 * fl(7); rep(-0.22, j, 0, "laugh", seq([0, [-0.5, 1.12, "fist"]], [1224, [-0.12, 1.06, "fist"]]), f < 1224 ? [0.44, 1.3 + 0.07 * w14, "open"] : [0.1 + 0.06 * w14, 1.1, "fist", 3.4], { look: 0.7, blob: false, fix: true }); pad([HL[0] + (f < 1224 ? 0 : 0.05), HL[1] + (f < 1224 ? 0.1 : 0.05), HL[2] - 0.04]); mx(0.7, 0, 0, 1, { L: [150, 500 + 32 * w14], R: [460, 400 - 14 * w9], rp: "open", hop: 6, k: 23 }); mach(0.1, -1.9, "", 1.7, "wow");
      maid(-1.02, 0.16 * fl(6), -1.2, "grin", seq([0, [-0.42, 1.5, "fist"]], [1220, [-0.1 - 0.1 * Math.abs(w14), 1.1, "open", 0]]), seq([0, [0.42, 1.3, "open"]], [1220, [0.1 + 0.1 * Math.abs(w14), 1.1, "open", 3.1]]), { look: 0.7, blob: false }); if (f < 1220) dst(HL, 0.5 * w14); confetti(12, 0.8, 2, 4, 4); break; }
    case 24: { // he wrote that it worked
      const u = back1((f - 1250) / 9), jm = 0.05 * fl(7); rep(0.36, jm, 0, "laugh", [-0.36, 1.02, "fist", 2.8], seq([0, [0.42, 1.5, "fist"]], [1272, [-0.02, 0.98, "fist", 2.6]]), { look: -0.7, blob: false, fix: true }); fx2("nws", 760, 800, (p) => { p.poly([[14, 20], [746, 20], [746, 780], [14, 780]], "#fff3de", 17); word1(p, "THE SNAILS", 380, 120, 130, INKC, "serif", 660); word1(p, "WORK!", 380, 280, 210, "#d9352c", "sans-serif", 640); snail(p, 200, 620, 0.9, { shell: "#d9352c", mood: "happy", ph: 0.2 }); for (let i = 0; i < 6; i++) p.stroke([[430, 440 + i * 48], [690 - 50 * (i % 2), 440 + i * 48]], 12, "#a89fc0"); }, [HL[0] - 0.3, HL[1] + 0.32, HL[2] - 0.05], 0.84 * Math.max(0.2, u), { rot: 0.03 * w9 });
      const pr = bump(41.6, 0.5) + bump(42.4, 0.5); hand(1)(-1.3, 0, -1.6, "stern", [-0.3, 0.84, "fist", 1.57], [0.4, 1.5 - 0.5 * pr, "fist", -0.4], { look: 0.6, facing: 1, roll: 0.1 * pr }); hand(3)(1.35, 0, -1.4, f > 1268 ? "laugh" : "whistle", seq([0, [-0.3, 1.0]], [1268, [-0.42, 1.5, "fist"]]), seq([0, [0.3, 1.0]], [1268, [0.42, 1.5, "fist"]]), { look: -0.6 }); kid(2)(1.02, 0.2 * fl(8), -0.4, "laugh", seq([0, [-0.42, 1.3, "point", -2.8]], [1270, [-0.42, 1.5, "open"]]), [0.42, 1.5, "fist"], { look: -0.6, blob: false });
      for (let k = 0; k < 8; k++) { const v = ((t * 0.7 + k / 8) % 1); fx2("shp", 260, 320, (p) => { p.poly([[14, 14], [246, 14], [246, 306], [14, 306]], "#fff3de", 13); p.stroke([[50, 70], [210, 70]], 26, "#d9352c"); for (let i = 0; i < 4; i++) p.stroke([[50, 130 + i * 44], [210, 130 + i * 44]], 10, "#a89fc0"); }, O3(2.2 * Math.sin(k * 2.4) + 0.4 * v, 3.4 - 3.2 * v, -1.9 - 0.12 * k), 0.36, { rot: 1.4 * Math.sin(t * 3 + k) }); } break; }
    case 25: { // Triat was not watching the snails
      tri(0, 0, 0, f > 1330 ? "stern" : "neutral", [0.12, 0.98, "fist", 0.1], [-0.12, 1.02, "fist", 3.0], { fo: { look: -0.9 }, facing: 0, tilt: -4 }); mach(1.0, -1.7, "", 1.6, "wow"); { const c3 = Math.abs(w14), up = f > 1334; maid(0.82, 0.14 * fl(up ? 9 : 6), -1.1, "laugh", seq([0, [-0.1 - 0.12 * c3, 1.04, "open", 0]], [1338, [-0.42, 1.3, "fist"]]), seq([0, [0.1 + 0.12 * c3, 1.04, "open", 3.1]], [1338, [0.42, 1.5, "fist"]]), { look: 0.6, blob: false }); if (f > 1338) dst(HR, 0.6 * w14);
      rep(-0.8, up ? 0.16 * fl(8) : 0, -1.2, up ? "laugh" : "shock", seq([0, [-0.12, 1.04, "fist"]], [1334, [-0.42, 1.5, "open"]]), up ? [0.42, 1.44, "open"] : [0.1 + 0.05 * w14, 1.08, "fist", 3.4], { look: 0.6, blob: false }); pad(up ? O3(-1.15 + 0.2 * (t - S(1334)), 1.5 + 2.6 * (t - S(1334)) - 2.6 * (t - S(1334)) ** 2, -1.0) : [HL[0] + 0.05, HL[1] + 0.05, HL[2] - 0.04]);
      kid(1)(0.62, 0.12 * fl(8), -0.45, "laugh", seq([0, [-0.5, 1.3, "fist"]], [1346, [-0.1 - 0.12 * c3, 0.9, "open", 0]]), seq([0, [0.5, 1.4, "fist"]], [1346, [0.1 + 0.12 * c3, 0.9, "open", 3.1]]), { look: 0.6, blob: false, sc: 0.7 }); } mach(-1.4, -1.9, "", 1.4); cat(-0.62, 0, 0.35, 0.55); break; }
    case 26: { // he was watching Benoit
      const x = lerp(0.5, 1.02, clamp01((f - 1372) / 42)); mach(1.7, -1.7, "", 1.7); mx(x, 0.03 * fl(10), -0.9, 1, { mode: "walk", phase: PH(t, 2.4, 24), L: [160, 500], R: [440, 480], lean: 12, k: 26, pet: "sly" }); tri(-0.5, 0, 0.8, f > 1396 ? "angry" : "stern", [-0.3, 0.84, "fist", 1.57], seq([0, [0.12, 1.0, "fist"]], [1396, [0.42, 1.14, "point", -0.4]]), { fo: { look: cl1(0.3 + 0.7 * x) }, facing: 1, tilt: 5, fix: true }); maid(0.16, 0, -2.2, f > 1392 ? "nervous" : "whistle", seq([0, [-0.42, 1.24, "fist"]], [1392, [-0.42, 1.44, "open"]]), seq([0, [0.3, 0.84, "fist", 1.57]], [1392, [0.42, 1.2, "open"]]), { look: -0.8 }); if (f < 1392) dst(HL, 0.5 * w14); break; }
    case 27: { // from one machine to the other
      const K: [number, number][] = [[1416, -0.72], [1446, 0.72], [1455, 0.72], [1469, -0.72], [1475, -0.72], [1488, 0.72], [1499, 0.72]]; let k = 0; while (k < K.length - 2 && f >= K[k + 1][0]) k++; const go = K[k + 1][1] !== K[k][1], x = lerp(K[k][1], K[k + 1][1], smooth(clamp01((f - K[k][0]) / (K[k + 1][0] - K[k][0])))), d = go ? Math.sign(K[k + 1][1] - K[k][1]) : 0, L1 = "GYO"[Math.min(2, k >> 1)], carry = d > 0 || f < 1446;
      mach(-1.5, -1.9, x < -0.6 ? "GYM" : "", 1.55); mach(1.5, -1.9, x > 0.6 ? "GYM" : "", 1.55, x > 0.6 ? "wow" : "happy"); const J = mx(x, go ? 0.05 * fl(11) : 0, 0.1, 1, { mode: go ? "walk" : "stand", phase: q((((x * 1.3 * (d || 1)) % 1) + 1) % 1, 24), L: go ? [170, 520] : [130, 460], lp: go ? "fist" : "open", R: carry ? [470, 440] : go ? [430, 520] : [470, 460], rp: carry || go ? "fist" : "open", lean: 18 * d, k: 27, pet: "sly" }); if (carry) fx2("crd" + L1, 200, 200, (p) => { p.poly([[14, 14], [186, 14], [186, 186], [14, 186]], "#ffc81a", 14); word1(p, L1, 100, 104, 140, INKC); }, J(484, 392, 0.04), 0.32, { rot: 0.1 * w14 });
      const xl = lerp(K[k][1], K[k + 1][1], smooth(clamp01((f - 6 - K[k][0]) / (K[k + 1][0] - K[k][0])))); fx2("bxT", 420, 300, (p) => { p.poly([[14, 14], [406, 14], [406, 286], [14, 286]], "#a4532c", 15); p.stroke([[20, 150], [400, 150]], 9); }, O3(0, 0.44, -1.5), 1.28); tri(0, 0.88, -1.55, f > 1470 ? "angry" : "stern", seq([0, [0.12, 1.02, "fist", 0.1]], [1456, [-0.3, 0.84, "fist", 1.57]]), seq([0, [-0.12, 1.06, "fist", 3.0]], [1456, [0.3, 0.84, "fist", 1.57]], [1478, [0.14, 1.0, "fist"]]), { fo: { look: cl1(xl * 1.2) }, facing: xl > 0.3 ? 1 : xl < -0.3 ? -1 : 0, tilt: 7 * xl, blob: false, fix: true });
      cat(x - 0.75 * (d || 1), 0.05 * fl(9), 0.5, 0.5); const c1 = f > 1446; rep(1.66, 0.12 * bump(S(1450), 0.25) + 0.12 * bump(S(1490), 0.25), -0.7, "grin", c1 ? [-0.42, 1.4, "open"] : [-0.12, 1.04, "fist"], c1 && f < 1470 ? [0.42, 1.4, "fist"] : [0.1 + 0.06 * w14, 1.08, "fist", 3.4], { look: 0.6, blob: false }); if (!c1) pad([HL[0] + 0.05, HL[1] + 0.05, HL[2] - 0.04]); maid(-1.62, 0, -0.8, xl > 0 ? "smile" : "nervous", seq([0, [-0.42, 1.3, "fist"]], [1470, [-0.42, 1.1, "open"]]), seq([0, [0.3, 0.84, "fist", 1.57]], [1462, [0.42, 1.36, "point", -0.4]]), { look: xl > 0 ? 0.8 : 0.2 }); if (f < 1470) dst(HL, 0.5 * w14); break; }
    case 28: { // his theory
      tri(0, 0, 0, f > 1512 ? "grin" : "stern", [-0.3, 0.84, "fist", 1.57], f > 1512 ? go2(50.4, [0.1, 1.08, "fist", -1.57], [0.4, 1.72, "point", -1.5]) : [0.1, 1.08 + 0.02 * w9, "fist", -1.57], { look: 0.5, tilt: 7, fix: true }); mach(-0.9, -1.8, "", 1.5); const JM = mx(0.74, 0, -1.3, 1, { L: [150, 520], R: f > 1514 ? [430, 560] : [470, 440 + 20 * w9], k: 28 }); if (f < 1514) fx2("crdG", 200, 200, (p) => { p.poly([[14, 14], [186, 14], [186, 186], [14, 186]], "#ffc81a", 14); word1(p, "G", 100, 104, 140, INKC); }, JM(484, 392 + 20 * w9, 0.04), 0.32); maid(-0.8, 0.14 * bump(S(1512), 0.25), -1.1, f > 1512 ? "shock" : "smile", seq([0, [-0.42, 1.24, "fist"]], [1512, [-0.42, 1.4, "open"]]), seq([0, [0.3, 0.84, "fist", 1.57]], [1512, [0.42, 1.4, "open", -1.9]], [1521, [0.44, 1.12, "point", 0]]), { look: 0.8, blob: false }); if (f < 1512) dst(HL, 0.5 * w14); break; }
    case 29: { // not by snail
      const pk = f >= 1545 && f < 1566, wk = f >= 1584, rc = f >= 1587; table(O3(0, 0, -0.1), "1.7,0.7,0.98,#c98a5c,#6e3426"); big(0, 1.1, 0.42, 0.62, "G", { shell: "#ffc81a", mood: rc ? "wow" : wk ? "sly" : "sleep", ph: PH1, look: [Math.sin(t * 2), 0], sq: pk ? 0.5 * Math.abs(Math.sin((f - 1545) * 0.45)) : 0 }, false, true); if (!wk) fx2("zz", 200, 180, zzzD, O3(0.14, 1.86 + 0.05 * w9, 0.3), 0.24);
      tri(-0.7 - 0.08 * glide01((f - 1587) / 5), 0.12 * bump(S(1587), 0.25), -0.6, rc ? "shock" : pk ? "neutral" : "stern", seq([0, [-0.3, 0.84, "fist", 1.57]], [1587, [-0.42, 1.44, "open"]]), pk ? [0.5 + 0.05 * Math.sin((f - 1545) * 0.45), 1.06, "point", 0.3] : seq([0, [0.42, 1.3, "point", 0.3]], [1566, [0.12, 1.06, "fist"]], [1587, [0.4, 1.4, "open"]]), { look: 0.8, facing: 1, fix: true });
      const li = glide01((f - 1562) / 9) * (rc ? 1 - glide01((f - 1587) / 4) : 1), J = rep(0.7 + 0.04 * li, 0.12 * bump(S(1589), 0.25), -0.5, rc ? "shock" : "nervous", li > 0.4 ? [-0.46, 1.56, "fist", 2.6] : seq([0, [-0.12, 1.04, "fist"]], [1587, [-0.42, 1.4, "open"]]), f < 1558 ? [0.1 + 0.06 * w14, 1.08, "fist", 3.4] : seq([0, [0.3, 0.84, "fist", 1.57]], [1587, [0.42, 1.44, "open"]]), { look: -0.8, facing: -1, roll: 0.2 * li }); if (f < 1558) pad([HL[0] + 0.05, HL[1] + 0.05, HL[2] - 0.04]); if (li > 0.4) { const E = J(-0.24, 1.46, 0); E[2] = HL[2] - 0.03; span("ert", 600, 300, (p) => { p.poly([[20, 20], [330, 120], [580, 128], [580, 172], [330, 180], [20, 280]], "#ffc81a", 14); p.ell(26, 150, 26, 128, "#e09a1c", 12); }, [E[0] + (HL[0] - E[0]) * 2, E[1] + (HL[1] - E[1]) * 2, E[2]], E, 20, 580); } break; }
    case 30: { // by shoe
      const x = shoeX(f), ph = (((x / 1.08) % 1) + 1) % 1; fx2("shoe" + q(ph, 60), 1500, 2000, shoesD(q(ph, 60)), O3(x, 0.97, 0), 1.5); for (const s of [-0.2, 0.22]) blob(out, ...O3(x + s, 0, 0), 0.8); trail(4, O3(x - 0.45, 0, 0.05), -0.6, 0.3, "226,206,180"); mouse(x + 0.92, 0.02, 0.1, 1);
      maid(-0.7, 0.14 * bump(S(1622), 0.25), -1.6, f > 1622 ? "shock" : "nervous", seq([0, [-0.42, 1.1, "fist"]], [1622, [-0.42, 1.36, "open", -1.2]]), seq([0, [0.36, 0.86, "open", 1.3]], [1622, [0.44, 1.0, "point", 0.9]]), { fo: { look: cl1((x + 0.7) * 1.4) }, blob: false, roll: -0.16 }); if (f < 1622) dst(HL, 0.4 * w14);
      rep(1.0, 0.14 * bump(S(1630), 0.25), -1.6, f > 1630 ? "shock" : "grin", seq([0, [-0.12, 1.04, "fist"]], [1630, [-0.44, 0.96, "point", 2.3]]), seq([0, [0.1 + 0.05 * w14, 1.08, "fist", 3.4]], [1630, [0.42, 1.4, "open"]]), { fo: { look: cl1((x - 1.0) * 1.4) }, blob: false, roll: 0.16 }); if (f < 1630) pad([HL[0] + 0.05, HL[1] + 0.05, HL[2] - 0.04]); break; }
    case 31: { // a stricter test
      const wg = 0.09 * w14, boom = f >= 1704; tri(0.55, 0, 0, "angry", [-0.42 + wg * 0.5, 1.44, "point", -1.57 + wg * 3], [0.3, 0.84, "fist", 1.57], { look: -0.8, facing: -1 }); mx(-0.5, 0, 0.05, 1, { L: boom ? [150, 440] : [190, 540], R: boom ? [450, 440] : [410, 540], lp: boom ? "open" : "fist", rp: boom ? "open" : "fist", lean: -10 + 3 * w9, hop: 22 * bump(S(1704), 0.3), k: 31 }); if (f > 1690) sweat(O3(-0.5, 0, 0.05)); const wl = glide01((f - 1690) / 14); mach(-1.3, -1.9, "", 1.4, boom ? "wow" : "happy"); mach(1.3, -1.9, "", 1.4, boom ? "wow" : "happy"); fx2("wal", 500, 900, (p) => { p.poly([[20, 20], [480, 20], [480, 880], [20, 880]], "#a4532c", 17); for (let j = 0; j < 8; j++) { p.stroke([[24, 126 + j * 108], [476, 126 + j * 108]], 8, INKC); for (let i = 0; i < 3; i++) p.stroke([[80 + i * 160 + (j % 2) * 80, 24 + j * 108], [80 + i * 160 + (j % 2) * 80, 120 + j * 108]], 8, INKC); } }, O3(0, lerp(5.2, 1.25, wl), -1.3), 1.15); if (wl > 0.95) puff("wl", O3(0, 0.1, -1.0), 56.8, 0.7);
      rep(1.5, 0.26 * bump(S(1705), 0.3), -0.7, boom ? "shock" : "nervous", seq([0, [-0.12, 1.04, "fist"]], [1705, [-0.42, 1.44, "open"]]), boom ? [0.42, 1.5, "open"] : [0.1 + 0.06 * w14, 1.08, "fist", 3.4], { look: -0.6, blob: false }); if (!boom) pad([HL[0] + 0.05, HL[1] + 0.05, HL[2] - 0.04]); maid(-1.42, 0.26 * bump(S(1707), 0.3), -0.7, boom ? "shock" : "whistle", seq([0, [-0.3, 0.84, "fist", 1.57]], [1707, [-0.42, 1.4, "open"]]), seq([0, [0.38, 1.2, "fist"]], [1707, [0.42, 1.5, "fist"]]), { look: 0.7, blob: false }); dst(HR, boom ? 0.2 : 0.5 * w14); cat(0.12, 0.3 * bump(S(1704), 0.32), 0.5, 0.5); break; }
    case 32: { // Benoit agreed
      const sk = 0.05 * w14, H = O3(0.03, 0.96 + sk, 0.12); tri(0.6, 0, -0.05, "grin", null, seq([0, [0.3, 0.84, "fist", 1.57]], [1752, [0.42, 1.4, "fist"]]), { look: -0.7, facing: -1, fix: true }); const T: V3 = O3(0.6 - 0.2, 1.21, 0.0), JM = mx(-0.52, 0, 0, 1, { L: [150, 440], R: [440, 440], noArms: true, lean: 3 * w14, hop: 5 * Math.abs(w14), k: 32 }); limb(JM(244, 462, 0.05), JM(130, 440 + 16 * w9, 0.08), "#2c6a72", 1, 0.06, { pose: "open", dir: -1.8, t: -1 }); limb(T, [H[0] + 0.03, H[1], H[2]], TRI.skin!, 1, 0.06, { dir: 3.1, t: -1 }); limb(JM(356, 462, 0.06), [H[0] - 0.03, H[1] - 0.01, H[2] + 0.03], "#3f8f8a", 1, 0.08, { dir: 0, t: 1 }); sweat(O3(-0.52, 0, 0), 4);
      rep(0.06, 0.05 * fl(7), -1.4, "smile", seq([0, [-0.12, 1.04, "fist"]], [1756, [-0.42, 1.44, "fist"]]), f < 1756 ? [0.1 + 0.06 * w14, 1.08, "fist", 3.4] : [0.42, 1.44, "fist"], {}); if (f < 1756) pad([HL[0] + 0.05, HL[1] + 0.05, HL[2] - 0.04]); maid(-1.15, 0, -1.0, "nervous", seq([0, [-0.3, 1.0]], [1752, [-0.42, 1.36, "open"]]), seq([0, [0.4, 1.24, "fist"]], [1752, [0.06, 1.0, "fist"]]), { look: 0.8 }); dst(HR, 0.5 * w14); cat(0.12, 0, 0.6, 0.5); break; }
    case 33: { // the day came: everybody waits
      mach(-1.55, -2.0, "", 1.3, "sleep"); mach(1.55, -2.0, "", 1.3, "sleep"); const tap = 0.05 * Math.max(0, w9); tri(-0.5, tap, 0, f > 1796 ? "angry" : "tired", seq([0, [0.12, 1.0, "fist", 0.1]], [1796, [-0.3, 0.84, "fist", 1.57]]), seq([0, [-0.12, 1.04, "fist", 3.0]], [1796, [0.44, 1.3, "point", -0.9]]), { look: 0.6, tilt: 5 * w9, blob: false }); rep(0.5, 0, 0.1, f > 1788 ? "shock" : "neutral", seq([0, [-0.12, 1.0, "fist"]], [1788, [-0.44, 1.24, "fist"]]), seq([0, [0.3, 0.84, "fist", 1.57]], [1788, [0.42, 1.4, "open"]]), { look: -0.4 }); fx2("pwt", 140, 170, (p) => { p.ell(70, 96, 58, 58, "#ffc81a", 13); p.ell(70, 96, 40, 40, "#fff3de", 7); p.stroke([[70, 70], [70, 96], [90, 106]], 8); p.ell(70, 26, 12, 12, "#ffc81a", 8); }, [HL[0], HL[1] - 0.12, HL[2] - 0.04], 0.24, { rot: 0.3 * w9 });
      const sw = f < 1794; maid(-1.3, 0, -0.75, sw ? "sad" : "yawn", seq([0, [-0.1, 1.06, "fist"]], [1794, [-0.42, 1.44, "open"]]), [0.08, 0.86, "fist"], { look: 0.6, roll: 0.05 * w9 }); broom(HR, sw ? 0.3 * w9 : 0.05); gent(1)(1.32, 0.05 * fl(9) * (f > 1790 ? 1 : 0), -0.8, f > 1790 ? "yawn" : "stern", seq([0, [-0.3, 0.84, "fist", 1.57]], [1790, [-0.42, 1.5, "fist"]]), seq([0, [0.1, 1.0, "fist"]], [1790, [0.42, 1.5, "fist"]]), { look: -0.6, blob: false }); cat(0.0, 0, 0.9, 0.6, true); break; }
    case 34: { // he was gone
      puff("gn", O3(0, 0.15, -2.6), 60.55, 1.1); { const u = t - 60.6, y = u < 0.75 ? 2.6 * (1 - (u / 0.75) ** 2) : 0; fx2("hatB", 420, 320, (p) => { p.g.translate(-90, 20); hatD(p, 0, 0, 0, f, "wow", false); }, O3(0.05, 0.42 + Math.max(0, y), -0.6), 0.72, { rot: u < 0.75 ? 7 * u : 5.25 + 0.06 * Math.sin(t * 9) + 1.03 }); }
      const pe = glide01((f - 1834) / 9); tri(-0.78 + 0.16 * pe, 0.2 * bump(S(1817), 0.25), -0.2 - 0.5 * pe, "shock", seq([0, [-0.42, 1.5, "open", -1.2]], [1834, [-0.3, 0.84, "fist", 1.57]]), seq([0, [0.42, 1.5, "open", -1.9]], [1834, [0.44, 1.5, "open", -1.2]]), { look: 0.8, facing: 1, roll: 0.05 * w14 - 0.16 * pe, blob: false }); rep(0.78, 0.06 * fl(8), -0.2, "shock", seq([0, [-0.42, 1.5, "open"]], [1826, [-0.44, 1.2, "point", 2.9]]), seq([0, [0.42, 1.5, "open"]], [1838, [0.42, 1.36, "fist"]]), { look: -0.8, facing: -1, blob: false }); cat(lerp(-0.5, 0.05, glide01((f - 1838) / 9)), 0.42 * bump(S(1838), 0.32) + (f > 1846 ? 0.5 : 0), 0.2, 0.55); break; }
    case 35: { // nobody has ever moved that fast
      const x = runX(f), ph = PH(t, 3.4, 24); mx(x, 0.12 * fl(10.7), 0, 1, { mode: "walk", phase: ph, stride: 74, L: [110, 440 + 40 * w14], R: [480, 500 + 24 * w14], hr: "case", lean: 26, k: 35, hat: false }, -0.26); trail(8, O3(x - 0.35, 0, 0), -1.7, 0.6, "214,196,170", 0.2, 0.7); for (let k = 0; k < 3; k++) card(out, "spd", 400, 30, (p) => p.poly([[4, 15], [396, 4], [396, 26]], "rgba(255,255,255,.85)", 0), O3(x - 1.2 - 0.3 * k, 0.8 + 0.5 * k, 0.05), 0.9, 0.05);
      const near1 = (px: number) => x > px - 0.8, B = (px: number, tt: number) => (near1(px) ? 0.95 * bump(tt + 0.2, 0.6) : 0), tP = (px: number) => S(1853 + (px - 0.8 + 3.4) / 0.085); const J = baker(-1.3, B(-1.3, tP(-1.3)), -1.0, near1(-1.3) ? "shock" : "whistle", near1(-1.3) ? [-0.4, 1.6, "open"] : [-0.3, 1.0], near1(-1.3) ? [0.4, 1.6, "open"] : [0.3, 1.15, "fist", -1.2], { look: near1(-1.3) ? 0.8 : -0.5, blob: false }); if (!near1(-1.3)) bread(J(0.32, 1.35, 0.12), 0.75, 1.2); else for (let k = 0; k < 3; k++) { const u = t - tP(-1.3); bread(O3(-1.1 + 0.3 * k * u, Math.max(0.1, 1.5 + (2.6 + 0.4 * k) * u - 4 * u * u), -0.8), 0.6, 5 * u + k); } dame(1)(0.6, B(0.6, tP(0.6)), -1.3, near1(0.6) ? "shock" : "smile", near1(0.6) ? [-0.42, 1.38, "open", -1.2] : [-0.3, 1.0], near1(0.6) ? [0.42, 1.38, "open", -1.9] : [0.3, 1.0], { look: near1(0.6) ? 0.7 : -0.7, blob: false }); gent(2)(1.95, B(1.95, tP(1.95)), -1.1, near1(1.95) ? "shock" : "neutral", near1(1.95) ? [-0.4, 1.5, "open"] : [-0.3, 1.0], [0.3, near1(1.95) ? 1.66 : 1.0, "fist", -2.0], { look: -0.7, blob: false }); pigeons(6, 3.4, -1.8, 63.2); clouds(5, 12, 0.012, 9, 0, -34); people(150, -5.2, 0, 3, 1.1, 13); break; }
    case 36: { // because of a snail
      const wk = f > 1950 && f < 1962; sn(lerp(-0.3, -0.06, clamp01((f - 1928) / 62)), 0, 0.4, 1.0, { shell: "#d9352c", mood: wk ? "sly" : "happy", blink: f > 1946 && f < 1951, ph: PH(t, 0.8, 24), look: f < 1946 ? [0.9, 0] : [-0.1, 0.05], hat: true, tip: q(bump(S(1964), 0.6), 12) }); blob(out, ...O3(-0.05, 0, 0.4), 0.9); fx2("slm", 700, 60, (p) => p.poly([[10, 30], [200, 12], [690, 22], [690, 42], [220, 50]], "rgba(255,255,255,.55)", 0), O3(-0.85, 0.03, 0.42), 1.3); people(170, -3.4, 0, 4, 1.2, 9); pigeons(3, 0.9, -1.2, 99); tumble(lerp(1.4, 0.2, clamp01((f - 1930) / 60)), -0.9, true); break; }
  }
  return out;
};
