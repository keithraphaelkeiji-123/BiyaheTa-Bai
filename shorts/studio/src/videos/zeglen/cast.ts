// Zeglen: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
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
import { drawMax, MaxO, SITY, SOLE, cloth, VCOL } from "./priest";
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
    const P0: Record<string, [Expr, H2, H2]> = { watch: [alt === 1 ? "grin" : alt === 2 ? "shock" : "smile", alt === 0 ? [-0.36, 1.62 + 0.03 * w, "point", -1.9] : alt === 1 ? [-0.16, 1.2, "fist", -1.4] : HANG(-1), alt === 3 ? [0.42, 1.58 + 0.05 * w, "open"] : alt === 2 ? [0.12, 1.22, "open", 2.6] : alt === 0 ? [0.44, 1.12 + 0.05 * w, "fist"] : [0.3, 1.64, "fist", -2.2]], gasp: i % 4 === 1 ? ["nervous", [-0.07, 1.2 + 0.02 * w, "open", -1.4], [0.07, 1.2 + 0.02 * w, "open", -1.75]] : i % 4 === 2 ? ["shock", [-0.4, 1.5 + 0.03 * w, "open"], [0.4, 1.5 - 0.03 * w, "open"]] : i % 4 === 3 ? ["shock", [-0.3, 0.95], [0.42, 1.36 + 0.02 * w, "point", 0]] : ["shock", [-0.2, 1.42 + 0.02 * w, "open", -1.3], [0.2, 1.42 - 0.02 * w, "open", -1.8]], hide: i % 4 === 1 ? ["shock", [-0.22, 1.36 + 0.02 * w, "open", -1.3], [0.22, 1.36, "open", -1.8]] : i % 4 === 3 ? ["nervous", [-0.27, 1.6 - 0.03 * w, "fist", -1.2], [0.27, 1.6 - 0.03 * w, "fist", -1.9]] : i % 4 === 2 ? ["nervous", [-0.07, 1.16 + 0.03 * w, "open", -1.4], [0.07, 1.16 + 0.03 * w, "open", -1.75]] : [alt % 2 ? "nervous" : "shock", [-0.1, 1.54, "open", -0.5], [0.3, 1.0, "fist"]], peek: i % 4 === 1 ? ["smile", [-0.36, 1.1, "fist"], [0.4, 1.5 + 0.05 * w, "point", -1.4]] : i % 4 === 3 ? ["grin", [-0.3, 0.95], [0.3, 1.66 + 0.04 * w, "fist", -2.2]] : ["nervous", [-0.1, 1.54 - 0.1 * bump(u, 0.5), "open", -0.5], [0.17 + 0.1 * bump(u, 0.6), 1.44, "open", -2.2]], cheer: i % 4 === 1 ? ["laugh", [-0.08 - 0.08 * w, 1.24, "open", 0], [0.08 + 0.08 * w, 1.24, "open", 3.1]] : i % 4 === 2 ? ["grin", [-0.28, 0.92, "fist"], [0.4, 1.7 + 0.08 * w, "fist"]] : [alt % 2 ? "laugh" : "grin", [-0.38 - 0.05 * w, 1.72 + 0.06 * w, alt === 2 ? "fist" : "open"], [0.38 + 0.05 * w, 1.72 - 0.06 * w, alt === 1 ? "fist" : "open"]] }; const [e, L0, R0] = P0[mm];
    const g0 = go2(0, L0, L0), J = guy(i, of, key, x, y + hop, z, e, g0, R0, { look: (x > 0 ? -0.7 : 0.7) * (o.look ?? 1), sc, blob: y < 0.4 && hop < 0.05, roll: mm === "cheer" ? 0.05 * w : mm === "hide" ? 0.06 * (x > 0 ? 1 : -1) : 0 }); if (mm === "cheer" && alt === 1 && i % 4 !== 1) card(out, "hatw", 240, 160, hat1D("#372c52"), J(0.4 + 0.05 * w, 1.95 - 0.06 * w, 0.14), 0.42, 0.28, { rot: 0.4 * w }); if (mm === "cheer" && alt === 3 && i % 4 !== 1) { const fk = q(16 * Math.sin(t * 12 + i), 0.25); card(out, "flg" + fk, 220, 300, flagD(fk), J(0.46 + 0.05 * w, 1.98, 0.13), 0.42, 0.57); } });
  const tossed = (n: number, x: number, y: number, z: number, w: number, t0: number) => { for (let k = 0; k < n; k++) { const u = (t - t0 - 0.05 * k) / 1.5; if (u > 0 && u < 1) fx2("hatT" + (k % 2), 240, 160, hat1D(["#372c52", "#a4532c"][k % 2]), O3(x + (hh(k, 1) - 0.5) * w, y + 4.6 * u * (1 - u) * (1.6 + hh(k, 2)), z - 2 * hh(k, 4)), 0.5, { rot: t * 7 + k }); } };
  const people = (i0: number, z: number, y0: number, n: number, sp: number, w = 12) => { for (let k = 0; k < n; k++) { const d = k % 2 ? 1 : -1, u = (((t * sp * (0.8 + 0.4 * hh(k, i0)) + hh(k, i0 + 1) * w) % w) + w) % w; walker(i0 + k, k % 3 ? GENT(k + i0) : DAME(k + i0), (k % 3 ? "g" : "d") + ((k + i0) % 20), O3(d * (u - w / 2), y0, z - 0.7 * k), d, 0.02, k % 2 ? "whistle" : "smile"); } };
  // ---- the people and things of this story ----
  const BRO = O({ cut: "vest", shirt: "#fff3de", jacket: "#a4532c", tie: "#ffc81a", pants: "#4e4372", hat: "cap", cap: "#3f8f6a", hair: "#d9803c", skin: SK[1], build: "stout" }), SHO = O({ cut: "suit", shirt: "#fff3de", tie: "#1e1226", jacket: "#3f8f6a", pants: "#4e4372", hat: "fedora", cap: "#c98a5c", hair: "#1e1226", moustache: "#1e1226", skin: SK[3] });
  const KEEP = O({ cut: "vest", shirt: "#fff3de", jacket: "#4f62a8", tie: "#d9352c", pants: "#372c52", hat: "hair", hair: "#6e3426", moustache: "#6e3426", skin: SK[2] }), CUST = O({ cut: "suit", shirt: "#ffffff", jacket: "#7a7098", pants: "#4e4372", hat: "hair", hair: "#d9803c", skin: SK[0] });
  const DOC = O({ cut: "coat", shirt: "#fff3de", tie: "#1e1226", jacket: "#4e4372", pants: "#372c52", hat: "hair", hair: "#a89fc0", moustache: "#a89fc0", beard: "#a89fc0", skin: SK[0] }), PAT = O({ cut: "braces", shirt: "#fff3de", jacket: "#fff3de", tie: "#d9352c", pants: "#6e3426", hat: "hair", hair: "#6e3426", moustache: "#6e3426", skin: SK[1] }), NURSE = O({ jacket: "#4f62a8", dress: "#4f62a8", pants: "#fff3de", hat: "mobcap", cap: "#ffffff", hair: "#1e1226", belt: "#fff3de", buttons: "#fff3de", skin: SK[2] });
  const COP = (k: number) => O({ cut: "uniform", jacket: "#4f62a8", shirt: "#a9d0fa", tie: "#1e1226", pants: "#2b3a78", hat: "copcap", cap: "#2b3a78", hair: HAIR[k % HAIR.length], skin: SK[(k * 2 + 1) % 4] }), MAYOR = O({ cut: "coat", shirt: "#ffffff", tie: "#d9352c", jacket: "#372c52", pants: "#4e4372", hat: "tophat", hair: "#a89fc0", beard: "#a89fc0", skin: SK[0], build: "stout" }), BOBBY = O({ cut: "uniform", jacket: "#2b3a78", pants: "#2b3a78", hat: "bobby", cap: "#2b3a78", hair: "#1e1226", moustache: "#1e1226", skin: SK[3] });
  type G = Parameters<typeof guy>[9]; type Man = (x: number, y: number, z: number, e: Expr, L: H2, R: H2, g?: G) => ReturnType<typeof guy>;
  const who = (i: number, o: Outfit, key: string): Man => (x, y, z, e, L, R, g = {}) => guy(i, o, key, x, y, z, e, L, R, g);
  const bro = who(1, BRO, "bro"), sho = who(2, SHO, "sho"), keep = who(3, KEEP, "keep"), cust = who(4, CUST, "cust"), doc = who(5, DOC, "doc"), pat = who(6, PAT, "pat"), nurse = who(7, NURSE, "nur"), gent = (k: number) => who(20 + k, GENT(k), "g" + k), dame = (k: number) => who(30 + k, DAME(k), "d" + k), hand = (k: number) => who(40 + k, HAND(k), "h" + k), kid = (k: number): Man => (x, y, z, e, L, R, g = {}) => guy(50 + k, KID(k), "k" + k, x, y, z, e, L, R, { sc: 0.9, ...g });
  const w9 = Math.sin(t * 9), w14 = Math.sin(t * 14), fl = (r: number, i = 0) => Math.abs(Math.sin(t * r + i)), S = (fr: number) => fr / FPS, IDLE: [H2, H2] = [[-0.3, 0.95], [0.3, 0.95]];
  /** a drawing with the same look as the vest he wears, to hold up, hang or drop */
  const vestD = (k: string, holes = false) => (p: Pen) => { const B: P2[] = [[96, 24], [140, 10], [200, 110], [260, 10], [304, 24], [316, 130], [352, 180], [360, 420], [200, 452], [40, 420], [48, 180], [84, 130]]; p.poly(B, VCOL[k], 0); p.clip(B, () => cloth(p, k, 40, 10, 360, 450)); p.poly(B, null, 17); if (holes) for (const [x, y] of [[130, 230], [230, 300], [280, 200]]) { p.ell(x, y, 28, 28, INKC, 0); p.ell(x, y, 18, 18, "#7a4230", 0); } };
  const gunD = (p: Pen) => { p.poly([[70, 150], [150, 150], [130, 290], [40, 280]], "#a4532c", 15); p.stroke([[160, 160], [170, 215], [215, 205], [222, 150]], 13, INKC); p.poly([[60, 80], [250, 70], [250, 158], [90, 162]], "#7a7098", 15); p.poly([[246, 78], [478, 78], [478, 118], [246, 126]], "#7a7098", 14); p.poly([[136, 62], [226, 62], [226, 166], [136, 166]], "#a89fc0", 13); for (const x of [166, 196]) p.stroke([[x, 72], [x, 156]], 7); p.poly([[60, 80], [30, 50], [64, 46], [92, 78]], "#4e4372", 11); p.poly([[440, 78], [468, 78], [460, 52]], "#4e4372", 9); p.stroke([[262, 90], [440, 88]], 7, "#ffffff"); };
  /** the revolver: `at` = the hand that holds it, rot = where it points (0 = right) */
  const gun = (at: V3, rot: number, w = 0.62, left = false) => { const k = w / 500, ox = 150 * k, oy = 60 * k, sx = left ? -1 : 1, cs = Math.cos(rot), sn = Math.sin(rot); fx2("gun" + left, 500, 300, (p) => { if (left) { p.g.translate(500, 0); p.g.scale(-1, 1); } gunD(p); }, [at[0] + cam.right.x * (sx * ox * cs - oy * sn), at[1] + sx * ox * sn + oy * cs, at[2] + cam.right.z * (sx * ox * cs - oy * sn)], w, { rot }); };
  const slug = (at: V3, w = 0.2, rot = 0, flat = 0) => fx2("slg" + q(flat, 6), 200, 120, (p) => { const a = lerp(190, 96, flat), h = lerp(40, 58, flat); p.poly([[20, 60 - h], [a * 0.6, 60 - h], [a, 60], [a * 0.6, 60 + h], [20, 60 + h]], "#e09a1c", 13); p.stroke([[44, 60 - h + 8], [44, 60 + h - 8]], 7); }, at, w, { rot });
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
  switch (id) {
    case 1: { // the vest goes on; the gun is already up
      const tug = Math.max(bump(0.2, 0.35), bump(0.95, 0.35)); mx(0, 0, 0, 1, { vest: true, L: [214, 520 + 26 * tug], R: [386, 520 + 26 * tug], hop: 14 * tug, k: 1 }); const wob = 0.03 * Math.sin(t * 21), J = sho(0.98, 0, 0.15, "nervous", [-0.36, 0.84 + wob, "fist", 3.1], [0.28, 0.95], { look: -0.9, facing: -1, dn: 0.2, free: "R" }); gun(J(-0.38, 0.85 + wob, 0.32), 0.05 * w14, 0.62, true); yard(() => "gasp", 1.25, -2.0); pigeons(4, 0.4, -3.4, 0.7); break; }
    case 2: { // right here
      const pt = 0.5 + 0.5 * w9; mx(-0.42, 0, 0, 1, { vest: true, L: [262 + 10 * pt, 520], lp: "point", ld: 0.3, R: [470, 470], rp: "open", lean: 3 * w9, k: 2 }); const J = sho(0.6, 0, -0.35, f > 84 ? "shock" : "nervous", f > 84 ? go2(2.85, [-0.24, 1.0], [-0.08, 1.24, "point", 0.1]) : [-0.24, 1.0], [0.34, 0.98 + 0.02 * w14, "fist", -1.2], { look: -0.8, facing: -1, tilt: f > 84 ? 9 : 0 }); gun(J(0.34, 0.99, 0.13), -1.25); fans([[-1.5, -2.6, DAME(1), "d1"], [-0.15, -3.0, GENT(1), "g1"], [1.35, -2.8, HAND(1), "h1"]], 0, (u) => (u < 2.7 ? "watch" : "gasp")); break; }
    case 3: { // a priest
      const a = glide01((f - 122) / 10); mx(0, 0, 0, 1, { vest: true, L: [lerp(180, 282, a), lerp(560, 500, a)], R: [lerp(420, 318, a), lerp(560, 500, a)], lp: a > 0.5 ? "open" : "fist", rp: a > 0.5 ? "open" : "fist", ld: -1.4, rd: -1.7, k: 3 }); glowAt(O3(0, 1.75, -0.5), 2.6); const b = beat(51).n % 4, cr: H2 = ([[0.02, 1.36, "open", -1.6], [0.02, 0.98, "open", 1.5], [-0.12, 1.12, "open", 3], [0.14, 1.12, "open", 0]] as H2[])[b]; kid(1)(-0.82, 0, -1.5, "smile", [-0.26, 0.9], cr, { look: 0.7 }); dame(2)(0.86, 0, -1.7, f > 140 ? "shock" : "neutral", f > 140 ? go2(4.7, [-0.14, 1.0, "fist"], [-0.2, 1.42, "open", -1.3]) : [-0.14, 1.0, "fist"], f > 140 ? go2(4.7, [0.14, 1.0, "fist"], [0.2, 1.42, "open", -1.8]) : [0.14, 1.0, "fist"], { look: -0.6 }); pigeons(6, 0.2, -3.2, 4.1, -1); break; }
    case 4: { // March 1897
      const sw = Math.sin(t * 7); keep(0.1, 0, -3.36, "whistle", [-0.36, 1.16, "fist"], [0.36 + 0.14 * sw, 1.14, "open", 0], { look: 0.3 }); gent(2)(-0.86, 0, -1.7, f > 200 ? "grin" : "neutral", go2(6.7, [-0.3, 1.0], [-0.42, 1.5, "point", -2.2]), [0.24, 1.08, "fist", 1.4], { look: 0.6, facing: 1, free: f < 200 ? "L" : undefined }); dame(1)(0.92, 0, -1.8, "smile", [-0.1, 1.06 + 0.02 * w9, "fist"], [0.32, 1.44 + 0.03 * w9, "open"], { look: -0.5, facing: -1 }); kid(2)(0.4, 0.1 * fl(8), -1.5, "grin", [-0.3, 1.0], [0.3, 1.5, "point", -1.4], { look: 0.2, blob: false }); cat(-0.42, 1.0, -2.85, 0.62); motes(8, O3(0, 0, 0)[0], 2, -1, 3); break; }
    case 5: { // what stops a bullet
      const kn = f >= 262 && f < 276 ? 1 - Math.abs(f - 270) / 8 : 0.4 * Math.max(0, w9), J = gent(1)(-1.62, 0, -1.6, f > 268 ? "grin" : "proud", [-0.36, 0.98, "fist", 0.4], [0.36, 0.98, "fist", 2.7], { look: 0.6, roll: f > 268 ? 0.05 * Math.exp(-(f - 268) / 6) * w14 : 0 }); plateOn(J(0, 1.02, 0.12), 0.62); const J2 = hand(1)(-0.72, 0, -1.5, f > 270 ? "shock" : "stern", [-0.3, 1.08 + 0.05 * kn, "fist", 3], [0.26, 0.98], { look: -0.7, facing: -1, free: "R", roll: 0.1 * kn }); fx2("ham", 640, 320, hammerD, J2(-0.44 - 0.1 * kn, 1.12 + 0.05 * kn + 0.09 * (1 - kn), 0.06), 0.5, { rot: 2.5 + 0.7 * kn }); if (f >= 270) smk("k", J(0.26, 1.08, 0.3), 9.0, 0.55); keep(-2.35, 0, -2.6, f > 270 ? "nervous" : "smile", [-0.2, 1.42 - 0.4 * (f > 270 ? 0 : 1), "open", -1.2], [0.2, 1.42 - 0.4 * (f > 270 ? 0 : 1), "open", -1.9], { look: 0.6 }); motes(6, O3(-1.2, 0, 0)[0], 2, -1, 2.4); break; }
    case 6: { // steel
      const n = f - 292, hitk = Math.max(0, 1 - Math.abs(n) / 5), rg = n > 0 ? Math.exp(-n / 7) * Math.cos(n * 1.6) : 0, J = gent(1)(-1.62, 0, -1.6, n > 0 ? "laugh" : "grin", [-0.38, 0.98 + 0.02 * rg, "fist", 0.4], [0.38, 0.98, "fist", 2.7], { roll: 0.05 * rg, look: 0.4 }); plateOn(J(0.01 * rg, 1.06, 0.12), 0.64); const J2 = hand(1)(-2.2, 0, -2.75, n > 0 ? "pained" : "stern", [-0.26, 1.0], n < 0 ? [0.3 + 0.08 * hitk, 1.2, "fist", 0] : go2(9.77, [0.4, 1.2, "fist", 0], [0.3 + 0.05 * w14, 1.2, "open", -1.2]), { look: 0.8, facing: 1 }); void J2; if (n >= 0) smk("c", J(0.2, 1.12, 0.3), 9.74, 0.6); break; }
    case 7: { // silk is for neckties
      const pu = glide01((f - 356) / 6), J = cust(1.18, 0.05 * pu, -1.4, f > 356 ? "shock" : "smile", f > 358 ? go2(11.95, [-0.3, 0.95], [-0.42, 1.5 + 0.04 * w14, "open"]) : [-0.3, 0.95], f > 358 ? go2(11.95, [0.3, 0.95], [0.4, 1.5 - 0.04 * w14, "open"]) : [0.3, 0.95], { look: 0.4, tilt: -8 * pu }); fx2("tie1", 160, 360, (p) => { p.poly([[52, 50], [108, 50], [136, 290], [80, 346], [24, 290]], "#d9352c", 14); p.poly([[46, 10], [114, 10], [104, 60], [56, 60]], "#a8242c", 12); for (let i = 0; i < 4; i++) p.stroke([[50 - i * 5, 120 + i * 46], [108 + i * 5, 92 + i * 46]], 9, "#ffc81a"); }, J(0, 1.0 + 0.05 * pu, 0.13), 0.24, { rot: 0.05 * w9 }); const Jk = keep(1.92, 0, -1.2, pu > 0.5 ? "proud" : "grin", [-0.6 + 0.02 * w9, 1.16 + 0.12 * pu, "fist", 3], [-0.34, 1.0 - 0.1 * pu, "fist", 2.8], { look: -0.8, facing: -1, roll: 0.08 * pu, dn: 0.25 }); void Jk; dame(1)(2.3, 0, -2.2, pu > 0.5 ? "laugh" : "smile", pu > 0.5 ? [-0.16, 1.18 + 0.04 * w14, "open", -1.4] : [-0.1, 1.0], [0.3, 1.0], { look: -0.7, free: "R" }); cat(0.62, 0, -1.7, 0.66); if (f > 358) sweat(O3(1.18, 0, -1.4)); motes(6, O3(1.4, 0, 0)[0], 2, -1, 2.4); break; }
    case 8: { // the mayor at his own front door
      const wv8 = 0.06 * w9; guy(60, MAYOR, "mayor", 0, 0.51, -6.0, "grin", [-0.34, 1.0, "fist"], [0.42 + wv8, 1.68, "open"], { look: 0.3 }); const bx = 2.4 - 1.5 * clamp01((f - 389) / 61), J = guy(61, BOBBY, "bob", bx, 0, 1.4, "whistle", [-0.36, 1.0 + 0.03 * w9, "fist", 1.5], [0.28, 0.95], { look: -0.4, facing: -1, free: "R" }); fx2("lan", 160, 240, (p) => { p.stroke([[40, 60], [80, 14], [120, 60]], 11); p.poly([[30, 60], [130, 60], [120, 210], [40, 210]], "#ffd36a", 14); p.poly([[24, 50], [136, 50], [124, 76], [36, 76]], "#4e4372", 11); p.poly([[30, 204], [130, 204], [136, 230], [24, 230]], "#4e4372", 11); }, J(-0.36, 0.8, 0.14), 0.26); glowAt(J(-0.36, 0.8, 0.1), 1.7); const x1 = -2.6 + 1.7 * clamp01((f - 389) / 61); walker(24, GENT(4), "g4", O3(x1, 0, -1.4), 1, 0.05, "smile"); walker(31, DAME(1), "d1", O3(x1 - 0.8, 0, -1.7), 1, 0.05, "grin"); cat(1.9, 0, -3.0, 0.7); break; }
    case 9: { // the news
      const rise = 1 - glide01((f - 450) / 9), J = mx(0, 0, 0, 1, { L: [176, 640 + 160 * rise], R: [424, 640 + 160 * rise], hat: true, lean: 1.5 * w9, k: 9 }); paper(J(300, 684 + 160 * rise, 0.2), 0.62, 0.02 * Math.sin(t * 5)); const Jg = gent(2)(-0.98, 0, -1.2, "sad", go2(15.4, [-0.24, 1.6, "fist", -2], [-0.02, 1.12, "fist", 0]), [0.3, 0.95], { look: 0.5, free: "R" }); if (f > 466) hatOver(Jg(0.04, 1.04, 0.15), "#372c52"); const Jd = dame(2)(0.84, 0, -1.3, "sad", [-0.12 + 0.03 * w9, 1.44, "fist", -1.6], [0.3, 0.95], { look: -0.6, free: "R" }); fx2("hky", 120, 120, (p) => p.poly([[16, 20], [100, 12], [108, 96], [50, 80], [22, 108]], "#ffffff", 11), Jd(-0.14 + 0.03 * w9, 1.48, 0.15), 0.18); const Jk = kid(2)(-0.62, 0.1 * fl(9), -2.3, "shock", [-0.16, 1.62, "fist"], [0.16, 1.62, "fist"], { look: 0 }); paper(Jk(0, 1.92, 0.1), 0.42, 0.1 * w14); break; }
    case 10: { // a priest with an idea
      const n = glide01((f - 540) / 9); mx(0, 0, 0, 1, { L: [lerp(250, 206, n), lerp(560, 540, n)], R: [386, 520 - 6 * w9], hr: "candle", lean: 2 * w9, lp: n > 0.5 ? "fist" : "open", hop: 12 * bump(18.05, 0.25), k: 10 }); glowAt(O3(0.2, 1.3, 0.12), 0.7); const Jd = dame(2)(-1.0, 0, -1.4, "sad", [-0.28, 0.95], [0.12, 1.1, "fist", -1.5], { look: 0.6, free: "L" }); candle(Jd(0.12, 1.18, 0.14)); const Jg = gent(4)(1.05, 0, -1.8, "tired", [-0.12, 1.1, "fist", -1.5], [0.3, 0.95], { look: -0.5, free: "R" }); candle(Jg(-0.12, 1.18, 0.14)); const Jh = kid(1)(0.42, 0, -2.6, f > 545 ? "smile" : "sad", [-0.1, 0.98, "fist", -1.5], [0.26, 0.9], { look: -0.3, free: "R" }); candle(Jh(-0.1, 1.08, 0.14)); break; }
    case 11: { // a breastplate does not go under a coat
      const pull = 0.5 + 0.5 * Math.sin(t * 7), popd = f >= 616; mx(0, 0, 0, 1, { steel: true, L: popd ? [130, 420 + 20 * w14] : [226 + 20 * pull, 600], R: popd ? [470, 420 - 20 * w14] : [374 - 20 * pull, 600], lp: popd ? "open" : "fist", rp: popd ? "open" : "fist", hop: popd ? 20 * bump(20.55, 0.25) : 5 * pull, lean: popd ? 0 : 4 * w9, k: 11 }); if (popd) for (let k = 0; k < 4; k++) { const u = t - 20.53 - 0.03 * k; if (u < 0.9) card(out, "btn", 70, 70, (p) => { p.ell(35, 35, 26, 26, "#fff3de", 9); p.ell(28, 35, 4, 4, INKC, 0); p.ell(42, 35, 4, 4, INKC, 0); }, O3((k - 1.5) * 1.1 * u, 1.05 + 0.12 * k + 1.9 * u - 3.4 * u * u, 0.3 + 0.8 * u), 0.12, 0.12, { rot: u * 14 }); } bro(0.98, 0, -0.8, popd ? "laugh" : "nervous", popd ? go2(20.7, [-0.4, 1.2, "open", 3], [-0.1, 0.98 + 0.03 * fl(9), "fist"]) : [-0.42 - 0.05 * pull, 1.12, "open", 3], popd ? go2(20.7, [0.26, 1.2], [0.16, 0.96, "fist"]) : [-0.2, 0.96, "open", 3], { look: -0.7, facing: -1, roll: popd ? 0.07 * fl(9) : 0.05 * pull }); const Jh = hand(0)(-1.0, 0, -1.2, popd ? "shock" : "smile", [-0.3, 0.95], popd ? go2(20.75, [0.1, 1.2, "fist"], [0.14, 1.6, "open", -2.4]) : [0.1, 1.2 + 0.02 * w9, "fist"], { look: 0.7, facing: 1, free: "L" }); void Jh; cat(-0.6, 0, 0.1, 0.62, popd); motes(8, O3(0, 0, 0)[0], 1.8, -0.8, 3); break; }
    case 12: { // steel shavings
      const pr = Math.max(0, Math.sin(t * 13)); mx(0, 0, 0, 1, { vest: true, vk: "shav", L: [150 - 10 * pr, 480], R: [450 + 10 * pr, 480], lp: "open", rp: "open", ld: 2.6, rd: 0.5, hop: 12 * pr, lean: 3 * w14, k: 12 }); const Jb = bro(0.98, 0.05 * fl(9), -0.5, f > 700 ? "nervous" : "grin", [-0.42, 1.64 + 0.04 * w9, "fist", 3], [-0.1, 1.24, "fist", 3], { look: -0.8, facing: -1, roll: 0.13 * w9 }); fx2("can", 200, 210, canD, Jb(-0.5, 1.74 + 0.04 * w9, 0.15), 0.4, { rot: 1.9 + 0.1 * w9 }); for (let k = 0; k < 9; k++) { const u = (((t * 1.6 + hh(k, 3)) % 1) + 1) % 1; card(out, "shv", 90, 60, (p) => p.stroke([[12, 40], [30, 14], [52, 40], [76, 18]], 13, k % 2 ? "#a89fc0" : "#7a7098"), O3(0.28 - 0.34 * u + 0.2 * hh(k, 6), 1.62 - 1.5 * u * u, 0.25 + 0.1 * hh(k, 5)), 0.11, 0.07, { rot: t * 6 + k }); } hand(0)(-1.0, 0, -0.9, "pained", go2(22.8, [-0.3, 0.95], [-0.24, 1.46, "open", -1.2]), go2(22.8, [0.2, 1.1], [0.24, 1.46, "open", -1.9]), { look: 0.7 }); cat(-0.5, 0, 0.5, 0.6, true); motes(6, O3(0, 0, 0)[0], 1.8, -0.8, 3); break; }
    case 13: { // moss
      mx(0, 0, 0, 1, { vest: true, vk: "moss", L: [186, 600], R: [398, 500], hr: "moss", lean: 2 * w9, k: 13 }); const gr = glide01((f - 730) / 12); fx2("flw", 160, 260, (p) => { p.stroke([[80, 250], [80, 100]], 22, INKC); p.stroke([[80, 250], [80, 100]], 10, "#4a8f45"); for (let i = 0; i < 6; i++) { const a = i * 1.047; p.ell(80 + 36 * Math.cos(a), 80 + 36 * Math.sin(a), 24, 24, "#ffffff", 9); } p.ell(80, 80, 24, 24, "#ffc81a", 8); }, O3(-0.25, 1.06 + 0.1 * gr, 0.13), 0.02 + 0.2 * gr, { rot: 0.14 * w9 }); const Jb = bro(0.96, 0.05 * fl(7), -0.5, f > 738 ? "shock" : "whistle", [-0.42, 1.42 + 0.03 * w9, "fist", 3], [-0.16, 1.2, "fist", 3], { look: -0.8, facing: -1, roll: 0.12 * w9 }); fx2("wcan", 340, 220, (p) => { p.stroke([[60, 130], [14, 60]], 34, INKC); p.stroke([[60, 130], [14, 60]], 16, "#4f62a8"); p.poly([[60, 60], [240, 60], [260, 206], [44, 206]], "#4f62a8", 15); p.stroke([[240, 80], [320, 90], [300, 180], [256, 186]], 18, INKC); }, Jb(-0.5, 1.52 + 0.03 * w9, 0.15), 0.52, { rot: 0.5 }); for (let k = 0; k < 6; k++) { const u = (((t * 2 + k / 6) % 1) + 1) % 1; card(out, "drw", 60, 70, dropW, O3(0.2 - 0.12 * u + 0.03 * k, 1.66 - 0.7 * u, 0.2), 0.05, 0.06); } hand(0)(-0.98, 0, -0.9, "shock", [-0.3, 0.95], [0.2, 1.36, "point", -0.3], { look: 0.8, facing: 1, free: "L" }); fx2("bfl" + (Math.floor(t * 12) % 2), 160, 120, (p) => { const k = Math.floor(t * 12) % 2 ? 1 : 0.7; for (const s of [-1, 1]) p.ell(80 + s * 36 * k, 54, 34 * k, 42, "#ffc81a", 10); p.stroke([[80, 24], [80, 96]], 14); }, O3(-0.4 + 0.2 * Math.sin(t * 4), 1.75 + 0.1 * Math.sin(t * 7), 0.2), 0.2); break; }
    case 14: { // hair
      const it = Math.sin(t * 22); mx(0, 0, 0, 1, { vest: true, vk: "hair", L: [250 + 22 * it, 560], R: [350 + 20 * it, 470], ld: 0.4, rd: 2.7, lean: 6 * it, hop: 8 * fl(11), k: 14 }); for (let k = 0; k < 6; k++) { const u = (((t * 1.9 + hh(k, 8)) % 1) + 1) % 1, sd = k % 2 ? 1 : -1; card(out, "fle", 40, 40, (p) => p.ell(20, 20, 13, 13, INKC, 0), O3(sd * (0.2 + 0.5 * u), 0.95 + 0.1 * k * 0.6 + 1.3 * u * (1 - u), 0.25), 0.055, 0.055); } bro(0.9, 0, -0.9, f > 778 ? "laugh" : "nervous", f > 778 ? [-0.36, 1.3, "point", 3] : [0.02, 1.52, "open", -0.5], [0.12 + 0.05 * it, 1.1, "fist"], { look: -0.7, facing: -1, roll: 0.05 * it }); hand(0)(-1.0 - 0.1 * clamp01((f - 776) / 6), 0.06 * fl(11) * (f > 776 ? 1 : 0), -1.0, f > 776 ? "shock" : "pained", go2(25.87, [-0.1 + 0.03 * it, 1.2, "fist", -1.5], [-0.38, 1.6 + 0.05 * it, "open"]), go2(25.87, [0.22 + 0.03 * it, 0.95, "fist"], [0.36, 1.56 - 0.05 * it, "open"]), { look: 0.6 }); const cb = 0.05 * Math.sin(t * 6); cat(-0.38 + cb, 0, 0.55, 0.66); break; }
    case 15: { // nothing was good enough
      rope("ln", O3(-2.1, 2.4, -1.3), O3(2.1, 2.4, -1.3), 9); ["shav", "moss", "hair"].forEach((k, i) => fx2("vh" + k, 400, 460, vestD(k, true), O3(-0.86 + 0.86 * i, 2.02, -1.26), 0.66, { rot: 0.06 * Math.sin(t * 3 + i * 1.4) })); smoke("vs", O3(1.02, 2.2, -1.2), 4, 1.6, 0.4, 0.9, 0.1, 0); table(O3(0, 0, 0.35), "1.7,0.7,0.86,#c98a5c,#6e3426"); const up1 = f > 826 ? 1 : 0, sl = up1 ? 0 : 1; mx(0, -0.1 * sl, -0.3, 1, { mode: "stand", noLegs: false, L: up1 ? [206, 560] : [262, 330], R: up1 ? [394, 560] : [338, 330], lp: up1 ? "fist" : "open", rp: up1 ? "fist" : "open", ld: -1, rd: -2.1, hop: 16 * bump(27.55, 0.2), k: 15 }); if (up1 && f < 836) smk("tb", O3(0.2, 0.95, 0.5), 27.55, 0.5); const Jb = bro(1.02, 0, -0.75, f > 826 ? "shock" : "sad", go2(27.6, [-0.2, 1.05], [-0.42, 1.4, "open", 3]), [0.05, 1.62 + 0.03 * w9, "point", -1.5], { look: f > 826 ? -0.8 : 0.1 }); void Jb; hand(0)(-1.05, 0, -0.75, "tired", [-0.26, 0.95], [0.2, 1.3, "fist", -2.6], { look: 0.6, free: "L", roll: 0.05 }); cat(0.52, 0.88, 0.3, 0.52, false); break; }
    case 16: { // a doctor out west
      const u = clamp01((f - 852) / 62), x = lerp(-1.5, 0.25, u), J = doc(x, 0.07 * fl(8.5), 0.4, f > 896 ? "grin" : "stern", [-0.3, 0.92 + 0.02 * w9, "fist", 1.5], go2(29.9, [0.3, 0.95], [0.28, 1.72, "fist", -2.3]), { look: 0.5, facing: 1, roll: 0.05 * Math.sin(t * 8.5) }); fx2("bag", 300, 240, (p) => { p.stroke([[100, 70], [110, 20], [190, 20], [200, 70]], 20, INKC); p.poly([[24, 70], [276, 70], [290, 226], [10, 226]], "#6e3426", 16); p.ell(150, 140, 40, 40, "#fff3de", 9); p.poly([[142, 112], [158, 112], [158, 168], [142, 168]], "#d9352c", 0); p.poly([[122, 132], [178, 132], [178, 148], [122, 148]], "#d9352c", 0); }, J(-0.32, 0.72, 0.14), 0.44, { rot: 0.1 * Math.sin(t * 8.5) }); if (u < 1) trail(3, O3(x - 0.2, 0, 0.4), -0.9, 0.5, "238,200,150"); horseAt(1.9, 0, -4.7, 1.05, -1); const CB = (k: number) => O({ cut: k % 2 ? "vest" : "braces", shirt: ["#d9352c", "#ffc81a"][k % 2], jacket: "#a4532c", tie: "#1e1226", pants: "#4f62a8", hat: "fedora", cap: "#c98a5c", hair: HAIR[k], moustache: k ? "#6e3426" : undefined, skin: SK[k + 1] }); guy(70, CB(0), "cb0", 1.3, 0, -1.9, "neutral", [-0.16, 1.66, "fist", -0.9], [0.28, 0.92], { look: -0.7, facing: -1, free: "R" }); guy(71, CB(1), "cb1", -1.65, 0, -2.6, "smile", [-0.28, 0.92], [0.24, 1.22 + 0.02 * w9, "fist", -2.4], { look: 0.6, free: "L" }); dame(2)(-0.75, 0, -4.8, "smile", [-0.3, 0.95], [0.4, 1.6 + 0.05 * w9, "open"], { look: -0.6, free: "L" }); const tx = 3.4 - 5.4 * ((t * 0.55) % 1); fx2("tmb", 260, 260, (p) => { for (let i = 0; i < 7; i++) { p.g.save(); p.g.translate(130, 130); p.g.rotate(i * 0.45); p.stroke(Array.from({ length: 21 }, (_, j): P2 => [112 * Math.cos(j * 0.314), 58 * Math.sin(j * 0.314)]), 9, i % 2 ? "#6e3426" : "#a4532c"); p.g.restore(); } }, O3(tx, 0.32 + 0.25 * fl(6), 1.6), 0.6, { rot: t * 7 }); break; }
    case 17: { // the endless handkerchief
      const n = (f - 914) / 94, pu = 0.5 + 0.5 * Math.sin(t * 7), J = pat(-0.62 + 0.1 * pu, 0.05 * bump(32.4, 0.3), -0.8, n < 0.3 ? "pained" : n < 0.7 ? "shock" : "nervous", go2(31.6, [-0.3, 0.95], [-0.42, 1.2, "open", 3]), [0.24, 0.96, "fist"], { look: 0.6, facing: 1, roll: -0.08 - 0.05 * pu }); table(O3(-0.6, 0, -0.35), "1.0,0.5,0.8,#c98a5c,#6e3426"); const tug = bump(32.0, 0.45), Jd = doc(0.62 + 0.16 * tug, 0.06 * bump(32.1, 0.25), -0.55, n < 0.5 ? "stern" : "shock", [-0.42 + 0.2 * pu, 1.24, "fist", 3], [0.1 + 0.2 * (1 - pu), 1.12, "fist", 3], { look: -0.6, facing: -1, roll: -0.06 * pu + 0.16 * tug, dn: 0.2 }); fx2("whl", 120, 120, (p) => { p.ell(60, 60, 50, 50, INKC, 0); p.ell(60, 60, 34, 34, "#7a4230", 0); }, J(0.03, 1.12, 0.14), 0.2); silk("a", J(0.04, 1.12, 0.17), Jd(-0.42 + 0.2 * pu, 1.3, 0.12), "#d9352c", 0.22, 0.12 * (1 - pu)); silk("b", Jd(0.1 + 0.2 * (1 - pu), 1.14, 0.23), O3(0.82, 0.16, 0.0), "#d9352c", 0.24, 0.12); const h = clamp01(0.35 + n); fx2("pil" + q(h, 6), 500, 260, (p) => { for (let i = 0; i < 2 + Math.round(3 * q(h, 6)); i++) p.poly([[40 + 26 * i, 240 - 44 * i], [130, 200 - 44 * i], [250, 226 - 44 * i], [370, 196 - 44 * i], [460 - 26 * i, 240 - 44 * i], [250, 254 - 40 * i]], i % 2 ? "#a8242c" : "#d9352c", 13); }, O3(0.82, 0.2, 0.0), 0.85); nurse(0.16, 0, -2.0, n > 0.4 ? "shock" : "nervous", n > 0.4 ? go2(32.0, [-0.14, 1.0], [-0.2, 1.42, "open", -1.3]) : [-0.14, 1.0, "fist"], n > 0.72 ? go2(32.75, [0.2, 1.42, "open", -1.8], [0.38, 1.3, "point", 0.4]) : n > 0.4 ? go2(32.0, [0.14, 1.0], [0.2, 1.42, "open", -1.8]) : [0.14, 1.0, "fist"], { look: 0 }); motes(8, O3(0, 0, 0)[0], 1.8, -0.8, 3, "rgba(255,220,150,.9)"); break; }
    case 18: { // it went through the man
      const J = pat(0, 0, -1.4, f < 1030 ? "nervous" : "shock", go2(34.35, [-0.3, 0.95], [-0.2, 1.42, "open", -1.3]), go2(34.35, [0.3, 0.95], [0.36, 1.3, "open", -0.4]), { look: 0, facing: 0, tilt: 6 * w9 }); const H = J(0, 1.06, 0.12); fx2("hol" + (f > 1032 ? 1 : 0) + q(Math.sin(t * 3), 2), 200, 200, (p) => { p.ell(100, 100, 88, 88, INKC, 0); p.ell(100, 100, 72, 72, "#ffe08a", 0); if (f > 1032) { p.ell(100, 100, 60, 50, "#ffffff", 9); p.ell(100 + 22 * q(Math.sin(t * 3), 2), 102, 20, 22, INKC, 0); } }, H, 0.32); if (f < 1032) for (let k = 0; k < 6; k++) { const a = k * 1.047 + t * 0.6; card(out, "ray", 200, 40, (p) => p.poly([[4, 20], [196, 4], [196, 36]], "rgba(255,224,138,.8)", 0), [H[0] + 0.36 * Math.cos(a), H[1] + 0.36 * Math.sin(a), H[2] + 0.02], 0.34, 0.09, { rot: a }); } doc(lerp(0.72, 0, glide01((f - 1018) / 12)), 0, -1.9, "stern", f > 1022 ? [-0.06, 0.95] : [-0.36, 1.2, "point", 3], f > 1022 ? [0.06, 0.95] : [0.16, 1.24, "fist", -2.4], { look: -0.8, facing: -1 }); nurse(-0.86, 0, -1.9, f > 1040 ? "nervous" : "shock", go2(34.7, [-0.08, 1.52, "open", -0.5], [-0.3, 1.0]), go2(34.7, [0.1, 1.5, "open", -2.6], [0.36, 1.24, "point", 0.1]), { look: 0.7, roll: 0.07 * w9 }); break; }
    case 19: { // it never went through the silk
      const pk = 0.5 + 0.5 * Math.sin((f - 1061) / 4), J = doc(0.12, 0, -0.2, f > 1088 ? "grin" : "shock", [-0.46, 1.2 + 0.02 * w9, "fist", -1.4], [0.38, 1.2 - 0.02 * w9, "fist", -1.7], { look: 0, dn: 0.18 }), b = q(pk, 6); fx2("skh" + b, 800, 640, (p) => { const T: P2[] = [[30, 30], [250, 66], [400, 74], [550, 66], [770, 30], [740, 560], [560, 520], [400, 600], [240, 520], [60, 560]]; p.poly(T, "#d9352c", 17); p.stroke([[60, 70], [90, 520]], 9, "#ffc81a"); p.stroke([[740, 70], [710, 520]], 9, "#ffc81a"); for (const [x, y] of [[180, 180], [620, 180], [180, 420], [620, 420]]) p.ell(x, y, 26, 26, "#ffc81a", 0); p.ell(400, 230 + 14 * b, 116, 96 + 26 * b, "#a8242c", 11); p.ell(400, 240 + 20 * b, 52, 52, "#e09a1c", 13); p.ell(384, 224 + 20 * b, 13, 13, "#fff3de", 0); }, J(-0.04, 0.9, 0.24), 0.9); pat(-0.7, 0, -1.2, f > 1085 ? "grin" : "nervous", [-0.3, 0.95], [0.2, 1.4, "open", -2.2], { look: 0.8, facing: 1, free: "L" }); nurse(0.82, 0, -1.5, "shock", [-0.2, 1.42, "open", -1.3], [0.2, 1.42, "open", -1.8], { look: -0.7 }); motes(6, O3(0, 0, 0)[0], 1.7, -0.3, 2, "rgba(255,220,150,.9)"); break; }
    case 20: { // sewing
      const st = Math.sin(t * 6), hx = 430 + 46 * Math.max(0, st), hy = 462 - 130 * Math.max(0, st), J = mx(-0.15, 0, -0.35, 1, { L: [222, 470], R: [hx, hy], hr: "needle", lean: 2 * st, hop: 6 * bump(38.8, 0.3), k: 20 }); table(O3(0, 0, 0.3), "2.0,0.8,0.88,#c98a5c,#6e3426"); fx2("vsw", 520, 170, (p) => { const B: P2[] = [[16, 160], [36, 112], [170, 84], [360, 78], [488, 114], [506, 160]]; p.poly(B, "#ffc81a", 0); p.clip(B, () => cloth(p, "silk", 16, 20, 506, 160)); p.poly(B, null, 16); }, O3(0.0, 0.99, 0.34), 0.86); const A = J(hx - 6, hy + 10, 0.4), Bq = O3(0.2, 1.02, 0.5); span("thr", 600, 40, (p) => p.stroke([[6, 20], [594, 20]], 10, "#d9352c"), A, Bq, 6, 594); const Jb = bro(0.98 + 0.04 * st, 0.05 * bump(38.9, 0.25), -0.7, f > 1156 ? "shock" : "smile", [-0.34 - 0.06 * st, 1.1, "fist", 3], f > 1156 ? go2(38.55, [0.24, 1.2, "fist"], [0.2, 1.6, "fist", -2.4]) : [0.24, 1.2, "fist"], { look: -0.7, facing: -1, roll: 0.08 * st }); fx2("rol", 300, 200, (p) => { p.poly([[40, 30], [270, 30], [270, 170], [40, 170]], "#ffc81a", 15); p.ell(44, 100, 34, 70, "#e09a1c", 13); p.ell(44, 100, 12, 26, "#6e3426", 8); }, Jb(-0.06, 1.12, 0.15), 0.62, { rot: 0.1 * st }); const Jh = hand(0)(-1.12, 0, -0.9, f > 1150 ? "tired" : "smile", [-0.2, 1.16, "fist", -1.5], [0.28, 0.95], { look: 0.6, free: "R" }); candle(Jh(-0.2, 1.34, 0.14)); cat(0.68, 0.9, 0.2, 0.56); motes(6, O3(0, 0, 0)[0], 1.8, -0.5, 2.6); break; }
    case 21: { // layer on top of layer
      const nL = Math.min(15, 2 + Math.floor((f - 1186) / 3.4)), top = 0.9 + nL * 0.0576, slap = ((f - 1186) % 3.4) / 3.4; table(O3(0.1, 0, 0), "1.5,0.8,0.88,#c98a5c,#6e3426"); fx2("stk" + nL, 700, 900, (p) => { for (let i = 0; i < nL; i++) { const y = 880 - i * 48, dx = 14 * Math.sin(i * 2.1); p.poly([[60 + dx, y - 50], [640 + dx, y - 50], [654 + dx, y - 4], [46 + dx, y - 4]], i % 2 ? "#ffc81a" : "#fff3de", 13); p.stroke([[80 + dx, y - 20], [620 + dx, y - 20]], 6, i % 2 ? "#e09a1c" : "#e6d3b4"); } }, O3(0.1 + 0.012 * nL * Math.sin(t * 5) * 0.4, 0.9 + (900 / 700) * 0.84 / 2 - 0.024, 0.05), 0.84); cat(0.1 + 0.05 * Math.sin(t * 5), 0.88 + nL * 0.0576 + 0.05 * (1 - slap), 0.1, 0.46); mx(-0.66, 0, -0.55, 1, { L: [214, 560], R: [420 + 30 * slap, 430 - 40 * (top - 1) + 60 * slap], rp: "open", rd: 0.2, lean: 4 * slap, k: 21 }); bro(0.98, 0, -0.6, nL > 9 ? "shock" : "smile", [-0.42, 1.2 + 0.4 * (top - 1) + 0.1 * slap, "open", 3], [-0.1, 1.05, "open", 3], { look: -0.6, facing: -1, tilt: nL > 9 ? -8 : 0 }); motes(6, O3(0, 0, 0)[0], 1.8, -0.5, 2.6); break; }
    case 22: { // half an inch
      const n = glide01((f - 1238) / 9); mx(0.02, 0, -0.2, 1, { L: [206, 590], R: [lerp(470, 384, n), 640], hr: "ruler", lean: 2 * w9, k: 22 }); fx2("slb", 420, 460, (p) => { p.poly([[40, 40], [300, 20], [306, 420], [40, 440]], "#ffc81a", 0); p.clip([[40, 40], [300, 20], [306, 420], [40, 440]], () => cloth(p, "silk", 40, 20, 306, 440)); p.poly([[40, 40], [300, 20], [306, 420], [40, 440]], null, 16); p.poly([[300, 20], [366, 34], [370, 432], [306, 420]], "#fff3de", 14); for (let i = 1; i < 6; i++) p.stroke([[300 + i * 11, 26 + i * 2], [306 + i * 11, 420 + i * 2]], 5, i % 2 ? "#e09a1c" : "#d9352c"); }, O3(-0.08, 0.9 + 0.01 * w9, 0.12), 0.42, { rot: 0.03 * w9 }); bro(0.66, 0, -1.0, f > 1262 ? "grin" : "stern", [-0.3, 1.24, "point", 3], [0.12, 1.42, "fist", -2.5], { look: -0.8, facing: -1 }); hand(0)(-0.66, 0, -1.1, f > 1262 ? "grin" : "neutral", [-0.28, 0.95], go2(41.95, [0.18, 1.24, "fist", -2.4], [0.4, 1.62, "point", -1.2]), { look: 0.8, facing: 1, free: "L" }); break; }
    case 23: { // any volunteers?
      const of = 0.5 + 0.5 * Math.sin(t * 4), J = mx(0, 0, 0, 1, { L: [180 - 20 * of, 470], R: [420 + 20 * of, 470], lean: 6 * Math.sin(t * 3), hop: 8 * bump(43.35, 0.3), k: 23 }); fx2("vhs", 400, 460, vestD("silk"), J(300 + 14 * Math.sin(t * 3), 530, 0.14), 0.64, { rot: 0.05 * Math.sin(t * 3) }); const bk = glide01((f - 1299) / 12); fans([[-1.2 - 0.55 * bk, -1.5, GENT(1), "g1"], [1.2 + 0.55 * bk, -1.5, HAND(1), "h1"], [-0.62 - 0.4 * bk, -2.7, DAME(2), "d2"], [0.66 + 0.4 * bk, -2.7, GENT(4), "g4"], [0.02, -3.6, HAND(3), "h3"]], 0, (u) => (u < 43.3 ? "watch" : "hide")); const J2 = sho(-2.3, 0, -0.9, "grin", [-0.3, 0.95], [0.3, 1.1 + 0.03 * w9, "fist", -1.4], { look: 0.6, facing: 1, free: "L" }); gun(J2(0.3, 1.12, 0.13), 1.3, 0.56); pigeons(5, 1.5, -3.2, 43.4); break; }
    case 24: { // on it goes
      const d = clamp01((f - 1352) / 15), on = f >= 1368, J = mx(0, 0, 0, 1, on ? { vest: true, L: [230, 540 + 16 * bump(45.7, 0.3) + 8 * w9], R: [370, 540 + 16 * bump(45.7, 0.3) + 8 * w9], hop: 16 * bump(45.65, 0.25), k: 24 } : { L: [210, lerp(150, 380, d * d)], R: [390, lerp(150, 380, d * d)], k: 24 }); if (!on) fx2("vhs", 400, 460, vestD("silk"), J(300, lerp(110, 540, d * d), 0.14), 0.5); if (f > 1366) puff("on", O3(0, 0.7, -0.75), 45.6, 0.5); bro(0.95, 0, -0.9, on ? "shock" : "nervous", on ? go2(45.7, [-0.3, 1.0], [-0.2, 1.42, "open", -1.3]) : [-0.1, 1.2, "fist"], on ? go2(45.7, [0.3, 1.0], [0.2, 1.42, "open", -1.8]) : [0.1, 1.2, "fist"], { look: -0.6 }); dame(2)(-0.95, 0, -1.2, on ? "nervous" : "shock", [-0.12, 1.24, "open", -1.3], [0.12, 1.24, "open", -1.8], { look: 0.6, roll: 0.05 * w9 }); fans([[-0.35, -3.0, GENT(1), "g1"], [0.55, -3.1, HAND(3), "h3"]], 0, () => "gasp"); break; }
    case 25: { // eight steps
      const u = TT.walkU(f), x = lerp(-2.3, 2.6, u), done = u >= 1; for (let k = 0; k < 8; k++) { const X = -2.0 + 0.61 * k; if (u * 8 > k + 0.35) card(out, "fp", 160, 90, (p) => { p.ell(60, 45, 44, 26, "#7a6a78", 0); p.ell(126, 45, 22, 20, "#7a6a78", 0); }, O3(X + 0.4, 0.035, 0.12), 0.34, 0.19, { flat: true }); } if (!done) { const ph = q((u * 4) % 1, 24); side(2, SHO, "sho", O3(x, 0, 0), { mode: "march", phase: ph, stride: 0.75, expr: "stern", noNear: true }); const gy = 0.92 + 0.03 * Math.sin(u * 50); gun(O3(x + 0.2, gy, 0.12), -1.3, 0.56); limb(O3(x + 0.03, 1.14, 0.1), O3(x + 0.2, gy, 0.12), "#3f8f6a", 1, 0.12, { pose: "fist", dir: 0, t: -1 }); } else { const J = sho(2.6, 0, 0, "stern", [-0.3, 0.95], [0.3, 0.96, "fist", 1.4], {}); gun(J(0.3, 0.94, 0.06), -1.3, 0.56); } dust("st" + Math.floor(u * 8), O3(x, 0, 0.2), S(1404 + 9 * Math.floor(u * 8)), 0.4, 0.4); [GENT(1), KID(1), DAME(1), HAND(1), GENT(4), DAME(2), KID(2)].forEach((o, k) => { const X = -2.9 + 1.02 * k, near1 = Math.abs(X - x) < 0.7, b = Math.floor(u * 8), kd = o.build === "kid"; guy(80 + k, o, "sp" + k, X, 0.09 * bump(S(1404 + 9 * (k + 1)), 0.25), -1.7 - 0.5 * (k % 2), near1 ? "shock" : k % 3 ? "nervous" : "neutral", kd ? [-0.24, 1.36 + 0.1 * ((b + 1) % 2), "point", -1.5] : near1 ? [-0.2, 1.42, "open", -1.3] : [-0.26, 0.95], kd ? [0.24, 1.36 + 0.1 * (b % 2), "point", -1.5] : near1 ? [0.2, 1.42, "open", -1.8] : [0.26, 0.95], { look: X < x ? 0.8 : -0.8, free: near1 || kd ? undefined : "LR", sc: kd ? 0.9 : 1 }); }); break; }
    case 26: { // the revolver comes up
      const r = glide01((f - 1482) / 12), tr = 0.012 * Math.sin(t * 34) * r, J = sho(-0.3, 0, 0, f > 1512 ? "nervous" : "stern", [-0.28, 0.98 + 0.02 * w9, "fist", 1.4], [lerp(0.3, 0.5, r), lerp(0.96, 1.36, r) + tr, "fist", 0], { look: 0.8, facing: 1, roll: 0.04 * r, dn: 0.2 }); gun(J(lerp(0.3, 0.5, r), lerp(0.96, 1.38, r) + tr, 0.12), lerp(-1.3, 0, r) + tr * 3, 0.66); if (f > 1500) sweat(O3(-0.3, 0, 0)); fans([[-1.25, -1.8, DAME(1), "d1"], [-1.5, -2.6, GENT(4), "g4"], [-0.95, -3.2, HAND(1), "h1"]], 0, (u) => (u < 49.9 ? "watch" : u < 50.4 ? "gasp" : "hide")); cat(1.3, 0.3 * bump(S(1494), 0.3), -0.9, 0.62); pigeons(3, 0.8, -3.0, 50.6); break; }
    case 27: { // bang
      const n = TT.HITS.map((h) => f - h), k = n.reduce((m, v) => (v >= 0 && v < 8 ? Math.max(m, Math.exp(-v / 3)) : m), 0), nb = n.filter((v) => v >= 0).length, J = mx(-0.05 * k * 3, 0.06 * k, -0.35 * clamp01((f - 1536) / 24), 1, { vest: true, bul: nb, L: [130 - 20 * k, 400 + 60 * k], R: [470 + 20 * k, 400 - 60 * k], lp: "open", rp: "open", lean: -14 * k, hop: 30 * k, k: 27 }); n.forEach((v, i) => { const [X, Y] = [[262, 540], [330, 566], [290, 610]][i]; if (v >= -3 && v < 0) slug(O3(lerp(0, 1.5, -v / 3), 1.1 + 0.03 * v, 0.9 * (-v / 3) + 0.2), 0.22, 3.0); if (v >= 0) smk("h" + i, J(X, Y, 0.25), S(TT.HITS[i]), 0.95); if (v >= 0) puff("s" + i, J(X, Y, 0.2), S(TT.HITS[i]), 0.35); }); yard((u) => (u < 51.2 ? "hide" : "gasp"), 1.05, -2.0); for (let i = 0; i < 6; i++) { const u = t - 51.25 - 0.04 * i; if (u > 0) card(out, "sfl", 60, 60, (p) => p.poly([[8, 14], [52, 8], [46, 50], [14, 44]], "#ffc81a", 8), O3((hh(i, 2) - 0.5) * 2.2 * u * 1.6, 1.15 + 1.8 * u - 3 * u * u, 0.4), 0.09, 0.09, { rot: u * 12 + i }); } pigeons(8, 0, -3.0, 51.2); break; }
    case 28: { // the silk stopped every bullet
      const pk = f >= 1597, u = clamp01((f - 1590) / 9); const J = mx(0, 0, 0, 1, { vest: true, bul: f < 1599 ? 3 : f < 1613 ? 2 : 1, L: pk ? [208, 580] : [150, 440 + 12 * w14], lp: pk ? "fist" : "open", R: pk ? [lerp(340, 398, u), lerp(570, 470, u)] : [lerp(460, 340, glide01((f - 1580) / 12)), lerp(450, 566, glide01((f - 1580) / 12))], hr: pk ? "bullet" : undefined, rp: pk ? "fist" : "point", rd: pk ? undefined : 2.6, lean: 2 * w9, k: 28 }); if (f < 1597) smoke("sv", J(290, 590, 0.15), 3, 1.1, 0.2, 0.2, 0.04, 0, "210,204,214", 0.7); [1599, 1613].forEach((a, i) => { const v = t - S(a); if (v > 0) slug(O3([-0.12, 0.1][i] + (i ? 0.25 : -0.3) * Math.min(v, 0.5), Math.max(0.05, 0.95 - 2.6 * v * v), 0.35), 0.13, Math.min(v, 0.6) * 8, 1); }); sho(0.72, 0, -1.6, f > 1600 ? "shock" : "nervous", go2(53.4, [-0.3, 1.0], [-0.12, 1.56, "open", -0.8]), [0.26, 0.95], { look: -0.8, facing: -1 }); bro(-0.72, 0, -1.6, f > 1600 ? "laugh" : "shock", go2(53.5, [-0.2, 1.42, "open", -1.3], [-0.34, 1.66 + 0.04 * w14, "fist"]), go2(53.5, [0.2, 1.42, "open", -1.8], [0.34, 1.66 - 0.04 * w14, "fist"]), { look: 0.7 }); break; }
    case 29: { // fine
      const y = f > 1656; mx(0, y ? 0.2 * fl(6) : 0, 0, 1, { vest: true, L: y ? [120, 300 + 14 * w14] : [230 + 30 * w14, 500], R: y ? [480, 300 - 14 * w14] : [370 + 30 * w14, 600], lp: y ? "fist" : "open", rp: y ? "fist" : "open", lean: y ? 5 * w9 : 0, k: 29 }); fans([[-0.98, -0.7, HAND(1), "h1"], [1.0, -0.8, DAME(1), "d1"], [-1.7, -1.6, GENT(1), "g1"], [1.75, -1.7, GENT(4), "g4"], [-0.6, -2.4, DAME(2), "d2"], [0.6, -2.5, HAND(3), "h3"]], 0, (u) => (u < 54.75 ? "gasp" : "cheer")); tossed(7, 0, 1.9, -1.2, 4, 55.2); if (f > 1656) confetti(22, 0.9, 3, 5, 5); pigeons(6, 0.5, -3.6, 55.2); break; }
    case 30: { // steel blocks
      const h = 1702, n = f - h, sh = n >= 0 ? Math.exp(-n / 6) * Math.cos(n * 1.9) : 0; veh("plate", "", O3(0.3, 0, -0.6), 0.5, { roll: -0.05 * sh, s: 0.84 }); if (n < 0) slug(O3(lerp(0.2, -2.4, clamp01(-n / 8)), 1.4, -0.45), 0.36); else { slug(O3(0.18 - 0.05 * Math.min(8, n) * 0.6, Math.max(0.1, 1.4 - 0.012 * Math.max(0, n - 5) ** 2), -0.35), 0.36, 0.1 * n, 1); smk("pl", O3(0.18, 1.4, -0.3), S(h), 1.0); fx2("dent", 200, 200, (p) => { p.ell(100, 100, 62, 62, "#4e4372", 10); p.ell(108, 106, 34, 34, "#372c52", 0); for (const [a, b] of [[20, 40], [176, 30], [186, 150], [30, 170]]) p.stroke([[100 + (a - 100) * 0.66, 100 + (b - 100) * 0.66], [a, b]], 8); }, O3(0.16, 1.4, -0.42), 0.3, { yaw: 0.5 }); } const J = keep(-0.98, 0, -0.9, n > 0 ? "laugh" : "grin", [-0.28, 0.95], n > 0 ? go2(57.0, [0.36, 1.4, "point", -0.2], [0.4, 1.55, "open", -0.6]) : [0.36, 1.4, "point", -0.2], { look: 0.8, facing: 1, free: "L" }); void J; cust(1.12, n > 0 ? 0.2 * bump(S(h), 0.3) : 0, -1.5, n > 0 && n < 22 ? "shock" : n > 0 ? "grin" : "nervous", n > 0 ? go2(S(h), [-0.12, 1.48, "open", -0.8], [-0.3, 1.1]) : [-0.12, 1.5, "open", -0.5], n > 0 ? go2(S(h), [0.12, 1.48, "open", -2.4], [0.32, 1.62, "open", -1.4]) : [0.12, 1.5, "open", -2.6], { look: -0.5 }); break; }
    case 31: { // silk catches it
      const h = 1768, n = f - h, sag = n < 0 ? 0.03 * Math.sin(t * 6) : 0.3 + 0.5 * Math.exp(-n / 15) * Math.cos(n * 0.42), bx = n < 0 ? lerp(-2.2, 0.0, clamp01((f - 1756) / 12)) : 0; const yk = n < 0 ? 0 : 0.2 * Math.exp(-n / 9), joy = n > 26 ? 0.09 * fl(10) : 0; const JL = cust(-1.0 + yk, joy, -0.75, n > 0 ? "laugh" : "nervous", [0.36, 1.2 - joy, "fist", -0.3], [0.36, 0.66 - joy, "fist", 0.3], { look: 0.7, facing: 1, roll: -yk + (n > 26 ? 0.07 * w9 : 0), dn: 0.2 }), JR = keep(1.02 - yk, n > 26 ? 0.09 * fl(10, 1) : 0, -0.75, n > 0 ? "grin" : "stern", [-0.36, 0.66, "fist", 2.9], [-0.36, 1.2, "fist", 3.4], { look: -0.7, facing: -1, roll: yk - (n > 26 ? 0.07 * w9 : 0), dn: 0.2 }); void JL; void JR; const s1 = q(sag, 16); fx2("net" + s1, 1000, 640, (p) => { const T: P2[] = [], D: P2[] = []; for (let i = 0; i <= 20; i++) { const u = i / 20, b = Math.sin(u * Math.PI) ** 2 * s1; T.push([30 + 940 * u, 40 + 150 * b]); D.unshift([30 + 940 * u, 540 + 80 * b]); } p.poly([...T, ...D], "#ffc81a", 17); for (let i = 1; i < 10; i++) { const u = i / 10, P: P2[] = [], R2: P2[] = []; for (let j = 0; j <= 16; j++) { const v = j / 16, r = Math.exp(-(((u - 0.5) * 3) ** 2 + ((v - 0.5) * 3) ** 2)); P.push([30 + 940 * u + (u - 0.5) * -260 * r * s1, 40 + 520 * v + 60 * r * s1]); R2.push([30 + 940 * v + (v - 0.5) * -260 * r * s1, 40 + 520 * u + 60 * r * s1]); } p.stroke(P, 8, "#e09a1c"); p.stroke(R2, 8, "#e09a1c"); } if (n >= 0) for (const [k, c] of [[1, "#f0b31a"], [0.66, "#e09a1c"], [0.36, "#c98a1c"]] as const) p.ell(500, 310 + 40 * s1, k * (120 + 190 * Math.abs(s1)), k * (100 + 130 * Math.abs(s1)), c, k === 1 ? 11 : 0); }, O3(0.01, 0.93, -0.55), 1.36 - 1.6 * yk); if (n < 0 && f >= 1756) slug(O3(bx, 0.97, -0.2), 0.36); if (n >= 0) slug(O3(0, 0.95 - 0.06 * sag, -0.42), 0.32 - 0.05 * clamp01(sag), 0, 0); cat(0.1 + 0.3 * Math.sin(t * 1.7), 0.22 * bump(S(h) + 0.2, 0.35) + 0.14 * bump(S(h) + 0.75, 0.3), 0.1, 0.58); break; }
    case 32: { // soft vests today
      const kev = (J: ReturnType<typeof guy>, w = 0.62, dy = 1.0) => fx2("kev", 400, 420, (p) => { const B: P2[] = [[70, 20], [130, 20], [160, 90], [240, 90], [270, 20], [330, 20], [340, 130], [380, 170], [372, 400], [28, 400], [20, 170], [60, 130]]; p.poly(B, "#4e4372", 17); p.stroke([[34, 290], [366, 290]], 9); for (const x of [70, 230]) p.poly([[x, 306], [x + 100, 306], [x + 100, 376], [x, 376]], "#7a7098", 9); p.poly([[210, 150], [340, 150], [340, 200], [210, 200]], "#ffc81a", 9); }, J(0, dy, 0.09), w); const tp = Math.max(bump(60.9, 0.3), bump(61.4, 0.3), bump(62.6, 0.3)); const J0 = guy(90, COP(0), "cop0", -0.12, 0, 0, f > 1860 ? "grin" : "proud", [-0.32, 0.95, "fist", 0.5], [0.12, 1.1 + 0.06 * tp, "fist", 2.6], { look: 0.2, dn: 0.2 }); kev(J0); const st = glide01((f - 1836) / 14), J1 = guy(91, COP(1), "cop1", 0.98, 0, -0.8, f > 1850 ? "smile" : "neutral", [-0.34, 1.4 - 0.4 * st, "fist"], [0.34, 1.4 - 0.4 * st, "fist"], { look: -0.4, facing: -1 }); kev(J1, 0.62, 1.0 + 0.5 * (1 - st)); const J2 = guy(92, COP(2), "cop2", -1.12, 0, -1.1, "laugh", [-0.3, 0.95], [0.34, 1.3 + 0.05 * w9, "point", -0.1], { look: 0.6, free: "L" }); kev(J2); const wg = q(Math.sin(t * 16), 2); fx2("dog" + wg, 460, 420, (p) => { p.stroke([[90, 330], [30, 250 - 40 * wg]], 40, INKC); p.stroke([[90, 330], [30, 250 - 40 * wg]], 20, "#c98a5c"); p.ell(180, 320, 120, 88, "#c98a5c", 16); for (const x of [230, 280]) p.poly([[x - 18, 300], [x + 18, 300], [x + 20, 410], [x - 20, 410]], "#c98a5c", 13); p.poly([[110, 250], [262, 236], [276, 372], [120, 380]], "#4e4372", 14); p.poly([[150, 286], [240, 280], [242, 316], [152, 322]], "#ffc81a", 8); p.ell(310, 170, 96, 90, "#c98a5c", 16); for (const [a, b] of [[250, 60], [372, 60]]) p.poly([[a - 36, 110], [a, 14], [a + 36, 110]], "#6e3426", 14); p.ell(280, 156, 27, 31, "#ffffff", 9); p.ell(344, 156, 27, 31, "#ffffff", 9); p.ell(286 + 6 * wg, 158, 12, 14, INKC, 0); p.ell(350 + 6 * wg, 158, 12, 14, INKC, 0); p.ell(312, 208, 40, 28, "#fff3de", 10); p.ell(312, 196, 16, 11, INKC, 0); p.poly([[302, 222], [326, 222], [320, 256], [306, 256]], "#d9352c", 8); }, O3(0.62, 0.42 + 0.05 * fl(8), 0.75), 0.92); blob(out, ...O3(0.6, 0, 0.75), 0.9); pigeons(4, -1.2, -2.4, 61.4); break; }
    case 33: { // he went first
      const y = 0.1 * fl(6); mx(0, y, 0, 1, { vest: true, L: [160, 360 + 12 * w9], R: [440, 360 - 12 * w9], lp: "open", rp: "open", lean: 4 * Math.sin(t * 3), k: 33 }); bro(-0.92, 0.12 * fl(7), -0.4, "laugh", [-0.3, 1.0], [0.42, 1.4 + 0.05 * w14, "point", -0.1], { look: 0.8, facing: 1, blob: false }); const cl = Math.abs(w14); dame(1)(0.95, 0, -0.5, "grin", [-0.08 - 0.1 * cl, 1.24, "open", 0], [0.08 + 0.1 * cl, 1.24, "open", 3.1], { look: -0.7, facing: -1 }); fans([[-1.75, -1.3, GENT(1), "g1"], [1.75, -1.4, HAND(1), "h1"], [-0.65, -2.1, DAME(2), "d2"], [0.62, -2.2, GENT(4), "g4"], [-1.35, -3.0, HAND(3), "h3"], [1.4, -3.1, GENT(3), "g3"]], 0, () => "cheer"); tossed(6, 0, 1.9, -1.4, 4.4, 63.9); confetti(22, 1.0, 3.2, 6, 5); break; }
    case 34: { // a lot of faith
      const pr = f < 1966; mx(-0.1, 0, 0, 1, { vest: true, L: pr ? [282, 500] : [216, 560], R: pr ? [318, 500] : [404, 300 + 14 * w9], lp: "open", rp: "open", ld: -1.4, rd: pr ? -1.7 : 3.4, lean: 2 * w9, k: 34 }); if (!pr) sweat(O3(-0.1, 0, 0)); const fa = glide01((f - 1968) / 11), J = sho(0.66, 0, -1.0, fa > 0.1 ? "dazed" : "nervous", fa > 0 ? [-0.3, 1.0] : [-0.12, 1.56, "open", -0.8], [0.3, 0.95], { look: -0.5, roll: 0.02 - 0.3 * fa }); if (fa > 0.5) stars(J(0, 1.95, 0.1), 0.28); bro(1.56, 0, -1.1, fa > 0.2 ? "pained" : "smile", fa > 0.2 ? [-0.44, 1.36, "open", 3] : [-0.3, 1.0], fa > 0.2 ? [-0.4, 1.0, "open", 3] : [0.3, 1.0], { look: -0.7, facing: -1, free: fa > 0.2 ? undefined : "R", roll: -0.1 * fa }); dame(2)(-0.8, 0, -1.7, "nervous", go2(65.7, [-0.14, 1.0, "fist"], [-0.2, 1.42, "open", -1.3]), go2(65.7, [0.14, 1.0, "fist"], [0.2, 1.42, "open", -1.8]), { look: 0.7 }); pigeons(3, -0.4, -3.0, 65.3); break; }
    case 35: { // a necktie
      const on = f >= 2014, fl2 = 0.5 + 0.5 * w9; mx(0, 0, 0, 1, { vest: true, tie: on, L: on ? [250, 480 + 4 * w9] : [212, 560], R: on ? [352, 470 - 4 * w9] : [424, 440], hr: on ? undefined : "tie", rp: "fist", hop: 14 * bump(67.13, 0.22), k: 35 }); if (on) { const v = t - 67.2, b = Math.floor(v / 0.4); if (v > 0) slug(O3(0.05 + 0.25 * Math.min(1, v), Math.max(0.05, 0.98 - 3 * v * v + (b > 0 ? 0 : 0)), 0.35), 0.15, v * 9, 1); } const J = sho(0.92, 0, -0.9, on ? "laugh" : "grin", on ? go2(67.4, [-0.3, 1.0], [-0.22, 1.66, "fist", -1.0]) : [-0.4, 1.3, "open", 3], [0.3, 0.95 + 0.02 * fl2], { look: -0.7, facing: -1, free: on ? undefined : "R" }); void J; const cl = Math.abs(w14); bro(-0.92, 0.06 * fl(7), -1.0, on ? "laugh" : "nervous", on ? [-0.08 - 0.1 * cl, 1.2, "open", 0] : [-0.2, 1.3, "open", -1.2], on ? [0.08 + 0.1 * cl, 1.2, "open", 3.1] : [0.2, 1.3, "open", -1.9], { look: 0.7 }); fans([[0.1, -2.8, DAME(1), "d1"], [2.2, -3.1, GENT(1), "g1"]], 0, (u) => (u < 67.1 ? "watch" : "cheer")); break; }
  }
  return out;
};
