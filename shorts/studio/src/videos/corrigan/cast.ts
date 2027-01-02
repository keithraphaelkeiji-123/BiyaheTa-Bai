// "Wrong Way" Corrigan: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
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
import { drawMax, drawHead, hk, MaxO, SITY, SOLE } from "./pilot";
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
const { Rm, at3 } = TT;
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
// ---------------- the wardrobe ----------------
const CLERK: Outfit = { cut: "vest", shirt: "#fff3de", tie: "#d9352c", jacket: "#2b3a78", pants: "#7a7098", boots: "#1e1226", hat: "cap", cap: "#a4532c", hair: "#6e3426", moustache: "#6e3426", buttons: "#ffc81a", skin: SK[1] };
const MECH: Outfit = { cut: "overall", jacket: "#4f62a8", pants: "#4f62a8", boots: "#1e1226", hat: "cap", cap: "#d9352c", hair: "#1e1226", buttons: "#ffc81a", skin: SK[2] };
const SELLER: Outfit = { cut: "braces", shirt: "#fff3de", jacket: "#fff3de", tie: "#d9352c", pants: "#a4532c", boots: "#1e1226", hat: "boater", cap: "#d9352c", hair: "#a89fc0", moustache: "#a89fc0", buttons: "#ffc81a", skin: SK[0], build: "stout" };
const GOV: Outfit = { cut: "suit", shirt: "#fff3de", tie: "#1e1226", jacket: "#7a7098", pants: "#4e4372", boots: "#1e1226", hat: "vanb", hair: "#a89fc0", moustache: "#a89fc0", buttons: "#1e1226", skin: SK[0], build: "stout" };
const GARDA: Outfit = { cut: "uniform", jacket: "#2b3a78", pants: "#1b2754", boots: "#1e1226", hat: "copcap", cap: "#1b2754", hair: "#a4532c", buttons: "#ffc81a", belt: "#1e1226", moustache: "#a4532c", skin: SK[0] };
const ARMY: Outfit = { cut: "uniform", jacket: "#5f9e52", pants: "#4a7f45", boots: "#1e1226", hat: "copcap", cap: "#4a7f45", hair: "#1e1226", buttons: "#ffc81a", belt: "#a4532c", skin: SK[3] };
const FARM: Outfit = { cut: "sweater", jacket: "#d9a441", pants: "#6e3426", boots: "#1e1226", hat: "cap", cap: "#a4532c", hair: "#a89fc0", moustache: "#a89fc0", buttons: "#6e3426", skin: SK[1], build: "stout" };
const PRESS: Outfit = { cut: "suit", shirt: "#fff3de", tie: "#d9352c", jacket: "#a4532c", pants: "#6e3426", boots: "#1e1226", hat: "fedora", cap: "#6e3426", hair: "#1e1226", buttons: "#1e1226", skin: SK[2] };
const CAPT: Outfit = { cut: "uniform", jacket: "#fff3de", pants: "#fff3de", boots: "#1e1226", hat: "copcap", cap: "#fff3de", hair: "#a89fc0", moustache: "#a89fc0", buttons: "#ffc81a", skin: SK[1], build: "stout" };
const DRIVER: Outfit = { cut: "uniform", jacket: "#1b2754", pants: "#1b2754", boots: "#1e1226", hat: "copcap", cap: "#1b2754", hair: "#1e1226", buttons: "#ffc81a", skin: SK[2] };
const BOY: Outfit = { cut: "shirt", shirt: "#fff3de", jacket: "#fff3de", tie: "#d9352c", pants: "#a4532c", boots: "#1e1226", hat: "cap", cap: "#4f62a8", hair: "#d9803c", buttons: "#a4532c", skin: SK[0] };
const LADY: Outfit = { jacket: "#d9352c", dress: "#d9352c", pants: "#d9352c", boots: "#1e1226", hat: "ladyhat", cap: "#ffc81a", hair: "#6e3426", belt: "#fff3de", buttons: "#fff3de", skin: SK[2] };
const YOUNG: Outfit = { cut: "shirt", shirt: "#a9d0fa", jacket: "#a9d0fa", pants: "#2b3a78", boots: "#fff3de", hat: "hair", hair: "#1e1226", buttons: "#2b3a78", skin: SK[2] };

// ---------------- props ----------------
const clipD = (p: Pen) => { p.poly([[20, 30], [480, 30], [480, 640], [20, 640]], "#a4532c", 16); p.poly([[52, 74], [448, 74], [448, 612], [52, 612]], "#fff3de", 9); p.poly([[180, 6], [320, 6], [320, 74], [180, 74]], "#a89fc0", 12); word1(p, "FLIGHT PLAN", 250, 138, 58, INKC, "sans-serif", 350); word1(p, "NEW YORK", 250, 240, 58, "#2b3a78", "sans-serif", 330); p.stroke([[250, 290], [250, 372]], 20, "#d9352c"); p.poly([[210, 364], [290, 364], [250, 420]], "#d9352c", 0); word1(p, "CALIFORNIA", 250, 478, 66, "#d9352c", "sans-serif", 356); p.stroke([[90, 556], [410, 556]], 7, "#7a7098"); };
const formD = (no: boolean, k: number) => (p: Pen) => { p.poly([[16, 16], [484, 16], [484, 624], [16, 624]], "#fff3de", 16); word1(p, "NEW YORK", 250, 92, 58, "#2b3a78", "sans-serif", 380); word1(p, "TO IRELAND", 250, 162, 58, "#2b3a78", "sans-serif", 380); for (let i = 0; i < 6; i++) p.stroke([[70, 260 + i * 56], [i % 3 === 2 ? 300 : 430, 260 + i * 56]], 9, "#a89fc0"); if (no) g3(p, () => { p.g.translate(250, 390); p.g.rotate(k ? 0.14 : -0.16); p.stroke([[-190, -104], [190, -104], [190, 104], [-190, 104], [-190, -104], [-150, -104]], 30, "#d9352c"); word1(p, "NO", 0, 8, 210, "#d9352c", "sans-serif", 330); }); };
const stampD = (p: Pen) => { p.poly([[60, 190], [240, 190], [250, 250], [50, 250]], "#d9352c", 14); p.poly([[120, 90], [180, 90], [192, 190], [108, 190]], "#a4532c", 13); p.ell(150, 62, 50, 46, "#a4532c", 13); };
const cupD = (p: Pen) => { p.stroke([[150, 60], [196, 70], [186, 118], [148, 116]], 26, INKC); p.stroke([[150, 60], [196, 70], [186, 118], [148, 116]], 10, "#fff3de"); p.poly([[30, 30], [156, 30], [140, 152], [48, 152]], "#fff3de", 13); p.ell(93, 32, 58, 12, "#6e3426", 8); };
const tagD = (p: Pen) => { p.poly([[14, 110], [100, 16], [486, 16], [486, 204], [100, 204]], "#ffc81a", 16); p.ell(92, 110, 18, 18, "#fff3de", 9); word1(p, "$310", 300, 116, 140, "#d9352c", "sans-serif", 330); };
const calD = (y: string) => (p: Pen) => { p.poly([[14, 14], [386, 14], [386, 456], [14, 456]], "#fff3de", 15); p.poly([[14, 14], [386, 14], [386, 118], [14, 118]], "#d9352c", 13); word1(p, y, 200, 290, 150, INKC, "sans-serif", 320); };
/** a sheep: walk phase, look -1..1, chewing */
const sheepD = (ph: number, lk: number, chew: number, wow: boolean) => (p: Pen) => { for (const [x, d] of [[190, 0], [250, 0.5], [380, 0.5], [440, 0]] as const) { const s = 24 * Math.sin((ph + d) * Math.PI * 2); p.stroke([[x, 330], [x + s, 440]], 34, INKC); p.stroke([[x, 330], [x + s, 420]], 14, "#4e4372"); } const B: P2[] = [[150, 250], [200, 176], [290, 150], [390, 168], [470, 230], [480, 300], [420, 352], [320, 366], [220, 354], [156, 314]]; for (const [x, y] of B) p.ell(x, y, 66, 58, "#fff3de", 15); for (const [x, y] of B) p.ell(x, y, 58, 50, "#fff3de", 0); p.ell(315, 260, 150, 90, "#fff3de", 0); p.stroke([[330, 300], [360, 320], [400, 308]], 8, "#c8c0da"); const hx = 110 + lk * 16, hy = 216 + 4 * chew; for (const s of [-1, 1]) p.ell(hx + s * 72, hy - 20, 34, 17, "#4e4372", 11); p.ell(hx, hy, 62, 78, "#4e4372", 14); p.ell(hx, hy - 66, 54, 34, "#fff3de", 11); for (const s of [-1, 1]) { p.ell(hx + s * 24, hy - 12, wow ? 22 : 17, wow ? 24 : 18, "#ffffff", 6); p.dot(hx + s * 24 + lk * 8, hy - 10, wow ? 5 : 8); } if (wow) p.ell(hx, hy + 44, 14, 18, "#6a1a30", 6); else p.stroke([[hx - 18, hy + 38 + 5 * chew], [hx + 6, hy + 44 - 5 * chew], [hx + 20, hy + 36]], 7, "#fff3de"); };
const gullD = (w: number) => (p: Pen) => { const y = [-74, -20, 46, -20][w]; p.poly([[200, 120], [120, 104 + y], [20, 96 + y * 1.1], [110, 138 + y * 0.6], [190, 160]], "#c8c0da", 12); p.poly([[220, 120], [300, 104 + y], [390, 96 + y * 1.1], [300, 138 + y * 0.6], [230, 160]], "#ffffff", 12); p.ell(210, 146, 62, 27, "#ffffff", 12); p.poly([[268, 138], [306, 150], [266, 158]], "#ffc81a", 8); p.dot(254, 140, 5); };
const chickD = (w: number, wow: boolean) => (p: Pen) => { p.stroke([[130, 230], [126, 286]], 13); p.stroke([[170, 230], [174, 286]], 13); p.poly([[60, 130], [20, 70], [70, 90], [80, 60], [110, 120]], "#a4532c", 12); p.ell(150, 170, 88, 72, "#fff3de", 14); p.poly([[110, 160], [150 - w * 6, 130 - 60 * w], [190, 170], [150, 200]], "#d9a441", 11); p.ell(214, 98, 42, 42, "#fff3de", 13); p.poly([[196, 62], [204, 30], [218, 52], [232, 30], [238, 64]], "#d9352c", 9); p.poly([[248, 90], [286, 102], [248, 114]], "#ffc81a", 8); p.ell(222, 92, wow ? 14 : 9, wow ? 14 : 9, "#ffffff", 5); p.dot(224, 92, 4); };
/** the front page: printed the wrong way round, or read in a mirror */
const pageG = (p: Pen, ok: boolean) => { const g = p.g; g.save(); if (!ok) { g.translate(600, 0); g.scale(-1, 1); } word1(p, "HAIL TO", 300, 190, 104, INKC, "sans-serif", 500); word1(p, "WRONG WAY", 300, 300, 104, "#d9352c", "sans-serif", 510); word1(p, "CORRIGAN!", 300, 410, 104, INKC, "sans-serif", 510); g.restore(); };
const newsD = (p: Pen) => { p.poly([[14, 22], [300, 34], [586, 22], [580, 770], [300, 782], [20, 770]], "#fff3de", 17); word1(p, "NEW YORK POST", 300, 92, 48, "#2b3a78", "serif", 480); p.stroke([[44, 126], [556, 126]], 7); pageG(p, false); p.poly([[60, 490], [290, 490], [290, 730], [60, 730]], "#a9d0fa", 9); p.poly([[80, 640], [150, 600], [270, 600], [270, 640], [150, 650]], "#7a7098", 9); p.poly([[130, 570], [240, 570], [240, 588], [130, 588]], "#2b3a78", 7); for (let i = 0; i < 7; i++) p.stroke([[326, 510 + i * 34], [i === 6 ? 440 : 544, 510 + i * 34]], 9, "#a89fc0"); p.stroke([[300, 40], [300, 126]], 4, "#a89fc0"); };
const mirrorD = (sh: number) => (p: Pen) => { p.stroke([[300, 640], [300, 900]], 74, INKC); p.stroke([[300, 640], [300, 896]], 46, "#ffc81a"); p.ell(300, 330, 288, 316, "#ffc81a", 18); p.ell(300, 330, 244, 270, "#fff3de", 11); const g = p.g; g.save(); g.beginPath(); g.ellipse(300, 330, 238, 264, 0, 0, 7); g.clip(); g.translate(60, 88); g.scale(0.8, 0.8); pageG(p, true); g.restore(); g.save(); g.globalAlpha = 0.55; const x = -200 + 900 * sh; g.beginPath(); g.ellipse(300, 330, 238, 264, 0, 0, 7); g.clip(); p.poly([[x, 60], [x + 70, 60], [x - 60, 620], [x - 130, 620]], "#ffffff", 0); g.restore(); };
/** a row of people cheering: every head bobs on its own beat, some arms wave little flags */
const crowdD = (k: number, s: number) => (p: Pen) => { const CO = ["#d9352c", "#2b3a78", "#ffc81a", "#a9d0fa", "#5f9e52", "#fff3de", "#a4532c"], HT = ["#6e3426", "#1e1226", "#a4532c", "#fff3de", "#4e4372"]; for (let i = 0; i < 9; i++) { const x = 90 + i * 128 + 16 * Math.sin(i * 7 + s * 3), y = 250 + 22 * Math.sin(i * 5.1 + s) - 26 * Math.abs(Math.sin((k / 8 + i * 0.37) * Math.PI)), c = CO[(i * 3 + s) % 7], up = (i + s) % 2 === 0, w = 26 * Math.sin((k / 8 + i * 0.31) * Math.PI * 2); if (up) { const h: P2 = [x + 62 + w, y - 130]; p.stroke([[x + 34, y + 96], [x + 66, y + 10], h], 46, INKC); p.stroke([[x + 34, y + 96], [x + 66, y + 10], h], 24, c); p.ell(h[0], h[1], 22, 22, SK[i % 4], 9); if (i % 4 === 0) { p.stroke([h, [h[0] + 8, h[1] - 96]], 9); p.poly([[h[0] + 8, h[1] - 96], [h[0] + 82, h[1] - 84 + w * 0.4], [h[0] + 8, h[1] - 48]], "#d9352c", 9); } } p.poly([[x - 66, 470], [x - 58, y + 104], [x - 30, y + 72], [x + 30, y + 72], [x + 58, y + 104], [x + 66, 470]], c, 14); p.ell(x, y + 12, 52, 56, SK[(i * 5 + s) % 4], 13); if (i % 3) { p.poly([[x - 74, y - 18], [x + 74, y - 18], [x + 66, y - 4], [x - 66, y - 4]], HT[(i + s) % 5], 10); p.poly([[x - 44, y - 18], [x - 38, y - 62], [x + 38, y - 62], [x + 44, y - 18]], HT[(i + s) % 5], 11); } else p.poly([[x - 54, y + 6], [x - 50, y - 40], [x, y - 58], [x + 50, y - 40], [x + 54, y + 6], [x + 30, y - 18], [x - 30, y - 18]], HT[(i + s) % 5], 10); for (const q2 of [-1, 1]) p.dot(x + q2 * 18, y + 10, 6); if ((i + (k >> 1)) % 3) { p.ell(x, y + 36, 14, 12, "#6a1a30", 6); } else p.stroke([[x - 14, y + 32], [x, y + 40], [x + 14, y + 32]], 7); } };
const puddleD = (k: number) => (p: Pen) => { const P: P2[] = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, r = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5 + k); P.push([300 + 250 * r * Math.cos(a), 200 + 150 * r * Math.sin(a)]); } p.poly(P, "#f2b340", 12); p.stroke([[170, 150], [250, 112], [350, 108]], 13, "#fff3de"); { const R: P2[] = [], w = (k % 4) / 4; for (let i = 0; i <= 24; i++) R.push([330 + (60 + 26 * w) * Math.cos(i * 0.2618), 230 + (26 + 12 * w) * Math.sin(i * 0.2618)]); p.stroke(R, 7, "#c98a1c"); } };
const gasD = (p: Pen) => { for (const [o, c] of [[5, INKC], [0, "#ffb81a"]] as const) { p.poly([[30, 6 - o], [47 + o, 40], [13 - o, 40]], c, 0); p.ell(30, 45, 18 + o, 17 + o, c, 0); } p.ell(24, 46, 5, 6, "#fff3de", 0); };
const charmD = (p: Pen) => { p.stroke([[60, 0], [60, 70]], 8); p.poly([[60, 60], [104, 92], [112, 150], [92, 196], [70, 190], [84, 146], [78, 112], [60, 98], [42, 112], [36, 146], [50, 190], [28, 196], [8, 150], [16, 92]], "#ffc81a", 11); };
const bladeD = (p: Pen) => { p.poly([[40, 0], [80, 0], [76, 190], [44, 190]], "#c8c0da", 12); p.poly([[30, 186], [90, 186], [78, 232], [42, 232]], "#c8c0da", 12); };
const flameD = (k: number) => (p: Pen) => { const j = [0, 18, -14, 8][k % 4], h = [0, 22, 8, 30][k % 4]; p.poly([[120 + j, 10 + h], [158 + j * 0.6, 96], [186, 78 + h], [204, 170], [222, 236], [190, 318], [120, 332], [50, 318], [18, 236], [34, 160], [58, 92 + h * 0.6], [84 + j * 0.4, 120]], "#d9352c", 12); p.poly([[122 + j * 0.7, 104 + h], [160, 178], [184, 240], [160, 306], [120, 318], [80, 306], [54, 244], [82, 176]], "#ffc81a", 0); };
const cloudD = (s: number) => (p: Pen) => { for (const [o, c] of [[0, "#ffffff"]] as const) for (const [x, y, r] of [[120, 150, 74], [220, 110, 96], [330, 120, 88], [430, 156, 70], [280, 164, 100]]) p.ell(x + 8 * Math.sin(s * 2 + x), y, r + o, r * 0.72 + o, c, 0); };
const lipD = (p: Pen) => { p.ell(60, 60, 54, 54, "#ffc81a", 0); };
const padD = (p: Pen) => { p.poly([[14, 14], [206, 14], [206, 286], [14, 286]], "#fff3de", 13); for (let i = 0; i < 6; i++) p.stroke([[44, 70 + i * 34], [i % 2 ? 140 : 176, 70 + i * 34]], 7, "#2b3a78"); p.stroke([[14, 34], [206, 34]], 20, "#d9352c"); };
void smack; void drop; void lipD; void label; void starP;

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
  const RK: Record<number, number> = { 5: 0, 6: 0, 7: 3, 10: 1, 12: 1, 14: 1, 15: 1, 36: 1 }, OX = s.set === "rooms" ? TT.ROOM_X[RK[id] ?? 2] : s.set === "sky" && id === 37 ? -300 : 0, O3 = (x: number, y: number, z: number) => at3(s.set, OX + x, y + (s.set === "field" ? 0.095 : 0), z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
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
    const a = pr(A), b = pr(B), L = Math.max(o.L ?? 0.56, 1.004 * Math.hypot(a[0] - b[0], a[1] - b[1])), e1 = elbow(a, b, L, 1), e2 = elbow(a, b, L, -1), el = o.bend ? (o.bend > 0 ? e1 : e2) : e1[1] < e2[1] ? e1 : e2, SZ = Math.ceil((L + 0.5) * 20) / 20, W = 1000, k = W / SZ, X = (v: P2): P2 => [W / 2 + v[0] * k, W / 2 - v[1] * k], pose = o.pose ?? "fist", dir = o.dir === undefined ? undefined : q(o.dir, 30);
    card(out, `ar${o.coat}${pose}${a}${b}${SZ}${dir}${o.t ?? 1}${o.bend ?? 0}${L.toFixed(3)}`, W, W, (p) => armPen(p, X(a), X(el), X(b), { w: (o.w ?? 0.062) * k, lit: o.coat, skin: o.skin ?? SK[0], cuff: o.cuff, pose, dir, t: o.t }), [m[0] - n[0] * (o.dn ?? 0.1), m[1] - n[1] * (o.dn ?? 0.1), m[2] - n[2] * (o.dn ?? 0.1)], SZ, SZ);
  };
  const limb = (A: V3, B: V3, coat: string, _bend = 1, dn = 0.1, o: { pose?: Pose; dir?: number; bend?: number; t?: number } = {}) => arm2(A, B, { coat, dn, ...o });
  const f = Math.round(t * FPS);
  /** everybody is alive: chest and shoulders breathe, the weight goes from foot to foot, the head never holds still, and both hands always do
   *  something. L and R are the hands (left and right in the picture), in metres from the feet; arms are two straight pieces */
  type H2 = [number, number, Pose?, number?];
  /** one swing out and back; and a hand on its way between two places */
  const bump = (t0: number, d: number) => Math.sin(clamp01((t - t0) / d) * Math.PI), go2 = (t0: number, a: H2, b: H2, d = 0.28): H2 => { const u = (t - t0) / d; if (u <= 0) return a; const k = 1 - Math.exp(-4.5 * u) * Math.cos(u * 5); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), u > 0.4 ? b[2] : a[2], u > 0.4 ? b[3] : a[3]]; };
  const guy = (i: number, o: Outfit, key: string, x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: { sc?: number; look?: number; facing?: -1 | 0 | 1; tilt?: number; roll?: number; fo?: Partial<FrontOpts>; blob?: boolean; dn?: number; amp?: number; front?: boolean } = {}) => {
    const sc = g.sc ?? 1, at = O3(x, y, z), am = g.amp ?? 1, roll = (g.roll ?? 0) + am * (0.016 * Math.sin(t * 1.35 + i * 2.1) + 0.007 * Math.sin(t * 3.1 + i)), sy = 1 + 0.013 * Math.sin(t * 2.5 + i * 1.7);
    const wander = q(0.55 * Math.sin(Math.floor(t * 0.9 + i * 0.61) * 2.7 + i), 8);
    P(500 + i, o, key, at, { mode: "stand", expr: e, noArms: true, look: g.look ?? wander, facing: g.facing ?? 0, headTilt: q((g.tilt ?? 0) + 3.2 * am * Math.sin(t * 1.9 + i * 1.3), 3), ...g.fo }, { scale: sc, roll, sy, blob: g.blob ?? y < 0.4 });
    const J = (dx: number, dy: number, dn = 0): V3 => { const X = (dx * Math.cos(-roll) - dy * Math.sin(roll)) * sc, Y = (dy * Math.cos(roll) + dx * Math.sin(roll)) * sy * sc; return near(at, X, Y, dn); }, w = o.build === "stout" ? 0.2 : 0.17, coat = o.cut === "vest" || o.cut === "braces" ? o.shirt ?? o.jacket : o.jacket;
    [L, R].forEach((h, k) => { const sd = k ? 1 : -1; limb(J(sd * w, 1.1), J(h[0] + 0.012 * Math.sin(t * 2.1 + i + k * 2), h[1] + 0.014 * Math.sin(t * 1.7 + i * 2 + k)), coat, 1, g.dn ?? 0.1, { pose: h[2] ?? "fist", dir: h[3], t: sd }); });
    return J;
  };
  const HANG = (sd: number): H2 => [sd * 0.3, 0.72, "fist", 1.57], CROSS: [H2, H2] = [[0.13, 0.95, "fist", 0.1], [-0.13, 1.0, "fist", 3.0]];
  /** Max: feet at (x, y, z); the hands are given in his own drawing (see pilot.ts) */
  const mx = (x: number, y: number, z: number, sc: number, o: MaxO, roll = 0) => { const S = o.mode === "sit" || o.mode === "rock" ? SITY : SOLE, k = SU * sc; out.places.push({ key: `mx${f}|${id}|${o.k ?? 0}`, draw: (p) => drawMax(p, f, o), x: O3(x, 0, 0)[0], y: O3(0, y, 0)[1] - (975 - S) * k, z: O3(0, 0, z)[2], scale: sc, roll, size: [1200, 2000, 2] }); if (y < 0.4 && S === SOLE) blob(out, ...O3(x, y, z), 1.05); return (X: number, Y: number, dn = 0.05): V3 => near(O3(x, y, z), (X - 300) * k, (S - Y) * k, dn); };
  /** the plane: body, propeller, exhaust smoke; returns a function from its own metres to the world */
  const fly = (x: number, y: number, z: number, yaw: number, o: { pitch?: number; roll?: number; spin?: boolean; wreck?: boolean; noProp?: boolean; s?: number; sy?: number; head?: 1 | -1; wave?: boolean; gog?: boolean | "on"; hs?: number; front?: boolean } = {}) => {
    const sc = o.s ?? 1, at = O3(x, y, z), E = new THREE.Euler(o.pitch ?? 0, yaw, o.roll ?? 0, "YXZ"), W = (a: number, b: number, c2: number): V3 => { const v = new THREE.Vector3(a * sc, b * sc * (o.sy ?? 1), c2 * sc).applyEuler(E); return [at[0] + v.x, at[1] + v.y, at[2] + v.z]; }, e2 = { pitch: o.pitch, s: sc };
    veh(o.wreck ? "wreck" : "plane", "", at, yaw, { ...e2, roll: o.roll, sy: o.sy }); if (!o.noProp) veh(o.spin === false ? "prop" : "disc", "", W(0, 1.28, 2.58), yaw, { ...e2, roll: (o.roll ?? 0) + (o.spin === false ? 0.5 + 0.03 * Math.sin(t * 3) : t * 23) });
    if (o.head) { const hw = o.hs ?? 1.05, wv2 = !!o.wave; if (o.front) card(out, `hf${f}${wv2}${o.gog}`, 600, 486, (p) => drawHead(p, f, o.gog ?? true, wv2, true), W(o.head * 0.72, 1.13 + hw * 0.405, 0.75), hw * sc, hw * 0.81 * sc); else card(out, `hd${f}${wv2}${o.gog}`, 600, 430, (p) => drawHead(p, f, o.gog ?? true, wv2), W(o.head * 0.62, 1.44 + (hw * 0.717) / 2, 0.75), hw * sc, hw * 0.717 * sc); }
    return W;
  };
  const gulls = (n: number, x: number, y: number, z: number, w = 0.7, sp = 0.9) => { for (let k = 0; k < n; k++) { const u = t * sp * (0.7 + 0.5 * hh(k, 1)) + k * 2.1, X = x + (((u + hh(k, 2) * 9) % 9) - 4.5) * 1.1; card(out, `gu${Math.floor(t * 9 + k * 1.3) % 4}`, 420, 260, gullD(Math.floor(t * 9 + k * 1.3) % 4), O3(X, y + 0.9 * (hh(k, 3) - 0.5) + 0.2 * Math.sin(u * 2), z - 1.4 * k), w, w * 0.62); } };
  const sheep = (i: number, x: number, z: number, o: { y?: number; w?: number; run?: number; wow?: boolean; look?: number; flip?: boolean } = {}) => { const w = o.w ?? 1.15, ph = o.run ? q((t * o.run) % 1, 12) : 0, lk = q(o.look ?? 0.8 * Math.sin(Math.floor(t * 1.1 + i) * 2.2), 4), ch = q(Math.sin(t * 9 + i), 2), y = o.y ?? 0; const key = `shp${ph}${lk}${ch}${!!o.wow}${!!o.flip}`; fx2(key, 560, 460, (p) => { if (o.flip) { p.g.translate(560, 0); p.g.scale(-1, 1); } sheepD(ph, lk, ch, !!o.wow)(p); }, O3(x, y + w * 0.4 * (1 + 0.02 * Math.sin(t * 3 + i)), z), w); blob(out, ...O3(x, 0, z), 0.95); };
  const clouds = (n: number, y0: number, sp: number, w: number, x = 0, z = -14, c = 1) => { for (let k = 0; k < n; k++) { const u = (((t * sp * (0.7 + 0.5 * hh(k, 4)) + hh(k, 5)) % 1) + 1) % 1; card(out, `cl${k % 3}`, 560, 260, cloudD(k % 3), O3(x + (0.5 - u) * 34 * c, y0 + 7 * (hh(k, 6) - 0.5), z - 5 * hh(k, 7)), w * (0.6 + 0.8 * hh(k, 8)), w * 0.464 * (0.6 + 0.8 * hh(k, 8)), { soft: true }); } };
  const prints = (at: V3, w: number) => dust("pr", at, t, w);
  void prints; void hs; void run2; void trail; void sweat; void walker; void arm2; void puff; void smk; void motes; void side; void popF; void wv; void ht; void man; void bobY; void PH; void span; void tool; void ex; void FW; void glowAt; void table; void bend0; void kf; void up; void wall;
  switch (id) {
    case 1: { // a plane roars down the runway and over our heads
      const h = TT.hookAt(t); const W = fly(h[0], h[1], h[2], 0, { pitch: -0.14 * glide01((t - 0.75) / 0.5), roll: 0.05 * Math.sin(t * 5), head: 1, wave: true, hs: 1.02, front: true }); if (h[1] < 0.4) for (const x of [-1, 1]) trail(5, W(x, 0, 0.2), x * 0.4, 1.1, "230,222,236", -1.2, 0.6);
      const a = clamp01((t - 1.7) / 0.5); const J = guy(1, MECH, "mech", -1.75, 0, -1.2, t > 1.75 ? "shock" : "grin", [-0.42, 1.55 + 0.12 * Math.sin(t * 11), "open"], [0.4 - 0.05 * a, 1.5 + 0.12 * Math.sin(t * 11 + 1), "open"], { roll: 0.1 * a, look: 0.8, facing: 1 }); void J; for (let k = 0; k < 9; k++) { const u = ((t * 1.7 + k / 9) % 1 + 1) % 1; if (t > 1.2) card(out, "gb", 60, 60, (p) => p.poly([[28, 56], [22, 26], [30, 8], [36, 54]], "#5f9e52", 3), O3(-3 + 6 * hh(k, 1) + u, 0.1 + 1.2 * u * hh(k, 2), 1 + 2 * u), 0.14, 0.14, { rot: u * 7 }); } break; }
    case 2: { // the flight plan says California
      const s2 = 0.015 * Math.sin(t * 5); const J = guy(2, CLERK, "clerk", 0.4, 0, -2.35, "smile", [-0.36, 1.02 + s2, "fist", 3.0], [-0.02, 1.2 + 0.05 * Math.sin(t * 9), "point", 3.0], { look: -0.7, facing: -1, tilt: 4 }); fx2("clip", 500, 660, clipD, J(-0.68, 1.36 + s2, 0.05), 0.6, { rot: 0.03 * Math.sin(t * 4) }); const u = (t - 2.8) / 1.3; fly(-3.5 + 9 * u, 4.2 + 2.6 * u, -22, 1.7, { pitch: -0.2 }); break; }
    case 3: { // the next day: Ireland
      const u = t - 4.07, x = -6.4 + 6.9 * (1 - Math.exp(-u * 1.05)), b1 = clamp01((t - 4.75) / 0.5), y = t < 4.75 ? 2.4 * (1 - glide01(u / 0.68)) : 0.55 * Math.sin(b1 * Math.PI) + 0.2 * Math.sin(clamp01((t - 5.25) / 0.36) * Math.PI); const W = fly(x, y, -6.2, Math.PI / 2, { pitch: 0.08 * Math.cos(u * 6) * Math.exp(-u), head: -1, wave: true, hs: 1.3 }); if (y < 0.08) trail(6, W(0, 0, 0.6), -1.6, 0.9, "214,236,190", 0.5, 0.6);
      [[-2.3, 0.6, 1], [0.2, 1.8, 0], [2.0, 0.2, 1]].forEach(([sx, sz, fl], i) => { const j = clamp01((t - 4.72 - i * 0.12) / 0.45); sheep(i, sx + (fl ? 0.9 : -0.7) * glide01((t - 4.9) / 1.2), sz, { y: 0.75 * Math.sin(j * Math.PI), run: t > 4.8 ? 3 : 0, wow: t > 4.7, w: 1.5, flip: !!fl }); });
      guy(3, FARM, "farm", 0.75, 0, -2.4, t > 4.7 ? "shock" : "neutral", t > 4.75 ? [-0.32, 1.52, "open"] : [-0.24, 1.0], t > 4.75 ? [0.34, 1.5, "open"] : HANG(1), { look: -0.7, facing: -1, roll: t > 4.75 ? 0.07 : 0 }); break; }
    case 4: { // and he swore it was an accident
      const [L, R] = hk(f, [[186, [180, 560], [420, 560]], [194, [138, 400], [462, 400]], [218, [120, 440], [430, 520]], [230, [150, 420], [450, 420]]]); mx(0.05, 0, -2, 1.12, { L, R, lp: "open", rp: "open", goggles: true, k: 1, lean: 4 * Math.sin(t * 9) });
      const bn = ex<Expr>(t, [0, "neutral"], [6.75, "stern"], [7.6, "angry"]); guy(4, GARDA, "garda", -0.78, 0, -3.1, bn, ...CROSS, { look: 0.7, facing: 1, tilt: t > 7 ? 8 : 0 }); guy(5, ARMY, "army", 0.86, 0, -3.3, t > 7.3 ? "stern" : "neutral", [-0.06, 1.33 + 0.02 * Math.sin(t * 6), "fist", -1.4], HANG(1), { look: -0.7, facing: -1, tilt: -4 }); sheep(1, -0.2, -5.2, { w: 1.1 }); clouds(3, 9, 0.02, 7, 0, -60); break; }
    case 5: { // a mechanic
      veh("engine", "", O3(0.52, 0, -1.75), -0.25); const k = Math.sin(t * 7.5), w = t > 9.85 && t < 11; const [L, R] = w ? hk(f, [[290, [430, 520], [380, 470]], [297, [196, 256], [440, 540]], [312, [236, 236], [440, 540]], [320, [190, 262], [440, 540]], [330, [430, 500], [390, 470]]]) : [[424, 520 - 8 * k] as P2, [396 + 26 * k, 452 - 20 * k] as P2]; mx(-0.36, 0, -1.7, 1.08, { L, R, hl: "rag", hr: "wrench", k: 2, lean: w ? 0 : 9 * k }); for (let i = 0; i < 4; i++) { const u = ((t * 2.4 + i / 4) % 1 + 1) % 1; if (!w && k > 0) card(out, "star", 160, 160, starD, O3(0.42 + 0.3 * u * Math.cos(i * 2), 1.3 + 0.3 * u, -1.3), 0.11 * (1 - u), 0.11 * (1 - u), { rot: i }); }
      veh("crate", "0.7", O3(-1.4, 0, -2.5), 0.3); veh("oil", "#ffc81a", O3(1.45, 0, -2.6)); guy(6, MECH, "mech", -1.35, 0.7, -2.5, "whistle", [-0.05, 1.3 + 0.02 * Math.sin(t * 8), "fist", -1.2], [0.3, 0.85 + 0.05 * Math.sin(t * 8)], { look: 0.7, facing: 1, sc: 0.95 }); motes(9, O3(0, 1.8, -1)[0], 1.8, -1, 2.6); break; }
    case 6: { // he helped build Lindbergh's plane
      veh("spirit", "", O3(0.05, 2.42, -2.95)); veh("table", "2.6,0.5,1.42,#a4532c,#6e3426", O3(0.75, 0, -2.95)); const k = t * 6.5, [L, R] = [[190, 540] as P2, [430 + 34 * Math.cos(k), 330 + 26 * Math.sin(k)] as P2]; mx(-0.45, 0, -1.75, 1.08, { L, R, hl: "wrench", hr: "rag", k: 3, lean: 6 * Math.cos(k) }); for (let i = 0; i < 3; i++) { const u = ((t * 1.1 + i / 3) % 1 + 1) % 1; card(out, "star", 160, 160, starD, O3([-0.75, 1.15, -0.5][i], [2.75, 2.45, 2.2][i], -2.8), 0.3 * Math.sin(u * Math.PI), 0.3 * Math.sin(u * Math.PI), { rot: u }); }
      guy(7, MECH, "mech", 0.86, 0, -1.9, t > 12.6 ? "grin" : "proud", go2(12.5, [-0.24, 0.92, "fist", 0.6], [-0.42, 1.5 + 0.09 * Math.abs(Math.sin(t * 8)), "open", -1.9]), go2(12.1, [0.3, 1.5 + 0.03 * Math.sin(t * 5), "fist", -1.5], [0.24, 0.9, "fist", 2.2]), { look: t > 12.4 && t < 13 ? 0.2 : -0.6, facing: -1, tilt: 9 * bump(11.7, 0.5) - 8 * bump(12.4, 0.6), roll: -0.05 * bump(12.5, 1) }); motes(9, O3(0, 2, -1)[0], 2, -1, 2.8); break; }
    case 7: { // he wanted to cross the Atlantic himself
      const u = glide01((t - 14.3) / 1.25), A: V3 = O3(0.38 + (0.255 - 0.5) * 2.0, 2.3 + (0.5 - 0.42) * 1.35, -3.4), B: V3 = O3(0.38 + (0.835 - 0.5) * 2.0, 2.3 + (0.5 - 0.245) * 1.35, -3.4), arc = (v: number): V3 => [lerp(A[0], B[0], v), lerp(A[1], B[1], v) + 0.24 * Math.sin(v * Math.PI), A[2]]; const n = Math.floor(18 * u); for (let i = 0; i <= n; i++) if (u > 0) wall("dsh", 60, 60, (p) => p.ell(30, 30, 24, 24, "#d9352c", 8), arc(i / 18), 0.045);
      { const p2 = arc(u); fx2("mpl", 220, 160, (p) => { p.poly([[20, 78], [150, 60], [196, 80], [150, 100]], "#fff3de", 12); p.poly([[84, 74], [70, 14], [104, 14], [128, 72]], "#2b3a78", 10); p.poly([[20, 78], [6, 40], [36, 60]], "#d9352c", 9); }, [p2[0], p2[1] + 0.05, p2[2] + 0.1], 0.28, { rot: 0.35 * Math.cos(u * Math.PI) }); }
      const [L, R] = hk(f, [[408, [206, 610], [404, 330]], [424, [206, 610], [420, 300]], [452, [150, 470], [470, 250]], [468, [120, 330], [484, 240]]]); mx(-0.55, 0, -2.25, 1.08, { L, R, rp: "point", rd: -1.0, lp: t > 15 ? "open" : "fist", k: 4 }); fx2("cup", 220, 170, cupD, O3(1.25, 0.95, -2.85), 0.2); smoke("cp", O3(1.23, 1.06, -2.85), 3, 1.5, 0.22, 0.4, 0.05, 0, "255,243,222", 0.7); glowAt(O3(1.65, 3.4, -2.2), 2.6); motes(8, O3(0.4, 2, -1.6)[0], 2, -1.6, 2.4); break; }
    case 8: { // a used plane for 310 dollars
      const T0 = 18.35, fall = clamp01((t - T0) / 0.38), W = fly(1.45, 0, -7, -0.62, { wreck: true, noProp: true, pitch: -0.07, roll: 0.012 * Math.sin(t * 2.4) + (t > T0 ? 0.05 * Math.exp(-(t - T0) * 4) * Math.sin(t * 24) : 0) }), hb = W(0, 1.28, 2.6), y = lerp(hb[1], 0.14, fall * fall) + (t > T0 + 0.38 ? 0.25 * Math.abs(Math.sin((t - T0 - 0.38) * 8)) * Math.exp(-(t - T0 - 0.38) * 5) : 0); veh("prop", "", [hb[0], y, hb[2] + 0.35 * fall], -0.62, { roll: t < T0 ? 0.35 * Math.sin(t * 4) + 0.4 : lerp(0.4, 1.5, fall) }); dust("pp", O3(hb[0] - O3(0, 0, 0)[0], 0, hb[2]), T0 + 0.36, 1.3);
      fx2("tag", 500, 220, tagD, W(-2.5, 1.62 - 0.02 * Math.sin(t * 3), 1.4), 1.0, { rot: 0.07 * Math.sin(t * 2.8) }); fx2(`chk${Math.floor(t * 8) % 2}${t > T0}`, 300, 300, chickD(t > T0 ? (Math.floor(t * 12) % 2) * 1.2 : 0.1 * (Math.floor(t * 8) % 2), t > T0), up(W(1.8, 2.27, 0.4), 0.22 + (t > T0 ? 0.35 * Math.sin(clamp01((t - T0) / 0.7) * Math.PI) : 0)), 0.46);
      const [L, R] = hk(f, [[493, [190, 600], [446, 460]], [520, [170, 480], [470, 440]], [551, [140, 380], [460, 400]], [568, [190, 580], [430, 560]]]); mx(-0.72, 0, -2.6, 1.05, { L, R, hr: t < 17.9 ? "cash" : undefined, rp: "open", lp: t > 18.3 ? "open" : "fist", k: 5 }); guy(8, SELLER, "sell", 0.76, 0, -2.6, ex<Expr>(t, [0, "grin"], [18.4, "nervous"], [18.9, "grin"]), t < 17.9 ? [-0.4, 1.12, "open", 3.1] : [-0.16, 1.05 + 0.06 * Math.abs(Math.sin(t * 9)), "fist", 2.4], t > 18.35 ? [0.36, 1.42, "open"] : [0.12, 1.02, "fist", 2.6], { look: -0.6, facing: -1, sc: 0.98 }); if (t >= 17.9) fx2("csh", 160, 130, (p) => { for (let i = 0; i < 3; i++) { p.poly([[20 + i * 10, 100 - i * 12], [130 + i * 6, 84 - i * 14], [136 + i * 4, 34 - i * 8], [26 + i * 8, 50 - i * 10]], "#5f9e52", 9); } }, O3(0.62, 1.12, -2.35), 0.26, { rot: hs(1, 0.1, 9) }); break; }
    case 9: { // stuffed with extra gas tanks
      const T2 = [19.72, 20.38], push = (T0: number) => glide01((t - T0) / 0.4), b0 = T2.map((T0) => (t > T0 + 0.22 ? 0.09 * Math.exp(-(t - T0 - 0.22) * 6) * Math.cos((t - T0 - 0.22) * 22) : 0)).reduce((a, c2) => a + c2, 0), W = fly(-0.9, 0, -5.4, Math.PI / 2, { wreck: true, spin: false, sy: 1 + b0, pitch: -0.05 }); void W; veh("table", "1.0,0.5,0.62,#a4532c,#6e3426", O3(0.02, 0, -4.0));
      T2.forEach((T0, i) => { const u = push(T0), nx = i === 0 || t > T2[0] + 0.45 ? 1 : 0; if (nx && u < 1) veh("tank", i ? "#ffc81a" : "#d9352c", O3(lerp(0.1, 0.0, u), 1.18 - 0.02 * i, lerp(-3.75, -5.35, u)), 0.1, { s: 1 - 0.12 * u }); }); veh("tank", "#a89fc0", O3(1.15, 0.33, -3.6), 0.5); veh("tank", "#ffc81a", O3(1.05, 0.33, -4.35), 0.2);
      const k = Math.max(...T2.map((T0) => Math.sin(clamp01((t - T0 + 0.1) / 0.5) * Math.PI))), R: P2 = [436 + 40 * k, 436 - 6 * k], L: P2 = [392 + 40 * k, 500]; mx(-0.62, 0, -3.35, 1.05, { L, R, lp: "open", rp: "open", ld: 0, rd: 0, k: 6, lean: 26 * k }, -0.07 * k); if (k > 0.5) sweat(O3(-0.6, 0.0, -3.2), 3); fx2(`chk${Math.floor(t * 8) % 2}f`, 300, 300, chickD(k > 0.4 ? 1 : 0, k > 0.4), O3(1.15, 0.86 + 0.12 * k, -3.6), 0.42); break; }
    case 10: { // can I fly to Ireland?
      veh("table", "1.35,0.62,0.8,#a4532c,#6e3426,x", O3(0.42, 0, -1.55)); const sip = glide01((t - 21.5) / 0.3) * (1 - glide01((t - 22.6) / 0.3)); const J = guy(9, GOV, "gov", 0.45, 0, -2.15, ex<Expr>(t, [0, "neutral"], [22.9, "shock"], [23.6, "stern"]), [lerp(-0.34, -0.12, sip), lerp(1.0, 1.24, sip), "fist", -1.2], [0.36, 0.92 + 0.03 * Math.abs(Math.sin(t * 7)), "fist", 2.0], { look: -0.6, facing: -1, tilt: t > 23.4 ? -6 : 0 }); fx2("cup", 220, 170, cupD, J(lerp(-0.36, -0.14, sip), lerp(1.08, 1.31, sip), 0.16), 0.17); fx2("form0", 500, 640, formD(false, 0), O3(0.72, 0.98, -1.4), 0.26, { rot: -0.1 });
      const [L, R] = hk(f, [[628, [190, 560], [420, 560]], [650, [196, 520], [410, 520]], [682, [180, 400], [470, 392]], [700, [176, 440], [462, 432]], [712, [180, 404], [470, 396]]]); mx(-0.58, 0, -1.75, 1.08, { L, R, both: "map", goggles: true, k: 7, hop: 12 * Math.abs(Math.sin(t * 5)) * (t > 22.8 ? 1 : 0) }); motes(6, O3(-0.6, 2, -1.8)[0], 2, -1.8, 1.6, "rgba(255,243,222,.8)"); break; }
    case 11: { // one look at the plane
      veh("frame", "", O3(0, 1.6, -1.1)); guy(9, GOV, "gov", -0.55, 0.06, -0.75, t > 25.3 ? "shock" : "stern", t > 25.3 ? [-0.3, 1.42, "open"] : [-0.05, 1.31 + 0.02 * Math.sin(t * 9), "fist", -1.4], [0.3, 0.92, "fist", 1.4], { sc: 0.92, look: 0.9, facing: 1, tilt: t > 25.3 ? -6 : 5, blob: false }); const T0 = 25.2, u = clamp01((t - T0) / 0.6), W = fly(1.5, 0, -8.6, -0.5, { wreck: true, spin: false, pitch: -0.07 + 0.02 * Math.sin(t * 3), roll: 0.13 * glide01((t - T0) / 0.22) * (1 - 0.25 * Math.exp(-(t - T0) * 3) * Math.cos(t * 18)) }); veh("wheel", "", O3(0.2 - 0.9 * u * u, 0.42 + 0.35 * Math.abs(Math.sin(u * 8)) * (1 - u), -6.4 + 3.2 * u), 1.15 + 0.3 * u, { pitch: u * 9 }); smoke("wr", W(0, 1.7, 2.3), 6, 1.2, 0.8, 1.7, -0.6, 0.2, "110,98,140", 0.75); dust("wd", O3(0.4, 0, -6.4), T0 + 0.1, 1.5);
      fx2(`chk${Math.floor(t * 9) % 2}g`, 300, 300, chickD(t > T0 ? Math.floor(t * 12) % 2 : 0, t > T0), O3(1.15, 0.42 + (t > T0 ? 0.3 * Math.abs(Math.sin(t * 8)) : 0), -5.4), 0.6); guy(10, MECH, "mech", 1.3, 0, -6.0, t > T0 ? "shock" : "whistle", t > T0 ? [-0.36, 1.5, "open"] : [-0.3, 0.9], t > T0 ? [0.34, 1.52, "open"] : [0.3, 1.2 + 0.1 * Math.sin(t * 8)], { look: -0.6, facing: -1 }); gulls(3, 0, 5.2, -14, 0.9); break; }
    case 12: case 14: { // the stamp comes down: no
      const two = id === 14, T0 = two ? TT.T_NO2 : TT.T_NO; veh("table", "1.35,0.62,0.8,#a4532c,#6e3426,x", O3(0.42, 0, -1.55)); const up2 = smooth((t - T0 + 0.42) / 0.26) * (1 - clamp01((t - T0 + 0.08) / 0.08)), hit = t >= T0, lift = glide01((t - T0 - 0.32) / 0.3), pa: V3 = O3(0.18, 1.02 + 0.2 * lift, -1.42);
      const sy2: P2 = [0.18 + 0.12 * up2 + 0.22 * lift, 1.18 + 0.42 * up2 + 0.1 * lift]; const J = guy(9, GOV, "gov", 0.45, 0, -2.15, two ? (hit ? "smile_closed" : "neutral") : ex<Expr>(t, [0, "stern"], [26.25, "angry"]), [two ? -0.42 : -0.4, 1.0 + 0.2 * lift, "fist", 0.4], [sy2[0] - 0.16, sy2[1], "fist", 2.4], { look: two ? 0.8 : -0.35, facing: two ? 1 : 0, tilt: hit ? -5 : 4 }); void J; fx2(`form${hit}${two}`, 500, 640, formD(hit, two ? 1 : 0), pa, 0.42, { rot: 0.05 * Math.sin(t * 5) * lift }); const st = near(O3(0.45, 0, -2.15), sy2[0] - 0.19, sy2[1] - 0.05, 0.83); if (lift < 0.98) fx2("stmp", 300, 270, stampD, st, 0.3 * (1 - 0.3 * lift), { rot: 0.2 * up2 }); if (hit && t < T0 + 0.25) for (let i = 0; i < 7; i++) { const a = i * 0.9, u = (t - T0) / 0.25; card(out, "star", 160, 160, starD, [pa[0] + 0.42 * u * Math.cos(a), pa[1] + 0.4 * u * Math.sin(a), pa[2] + 0.06], 0.16 * (1 - u), 0.16 * (1 - u)); }
      if (two) { const [L, R] = hk(f, [[861, [186, 420], [466, 420]], [890, [186, 440], [466, 440]], [900, [200, 620], [440, 610]]]); mx(-0.6, 0, -1.75, 1.08, { L, R, both: "map", goggles: true, k: 8 }); } else mx(-0.62, 0, -2.3, 1.0, { L: [150, 420], R: [440, 420], lp: "open", rp: "open", goggles: true, k: 8 }); break; }
    case 13: { // two more years of work
      fly(1.35, 0, -7.4, -0.55, { wreck: true, spin: false, pitch: -0.06 + 0.012 * Math.sin(t * 13) }); veh("crate", "0.62", O3(-0.1, 0, -4.1), 0.2); const st = ((t * 2.6) % 1 + 1) % 1, k = st < 0.55 ? smooth(st / 0.55) : 1 - ((st - 0.55) / 0.45) ** 2, R: P2 = [430 + 20 * k, 470 - 230 * k]; mx(-0.1, 0.62, -4.0, 1.05, { L: [196, 560], R, hl: "rag", hr: "wrench", k: 9, lean: 10 - 16 * k }); if (st < 0.25 || st > 0.96) for (let i = 0; i < 6; i++) { const u = (st % 0.96) / 0.25; card(out, "star", 160, 160, starD, O3(0.42 + 0.5 * u * Math.cos(i * 1.05), 1.75 + 0.5 * u * Math.sin(i * 1.05), -3.6), 0.2 * (1 - u), 0.2 * (1 - u)); }
      [["1936", 27.3], ["1937", 27.95]].forEach(([y, t0], i) => { const u = (t - (t0 as number)) / 0.85; if (u > 0 && u < 1) fx2("cal" + y, 400, 470, calD(y as string), O3(lerp(1.15, 0.65, u), lerp(1.1, 3.3, u * u), -2.6), 0.6, { rot: lerp(0.12, -0.35, u) }); }); veh("oil", "#ffc81a", O3(0.95, 0, -4.3)); break; }
    case 15: { // fine. then he'd just fly home to California
      const [L, R] = hk(f, [[928, [214, 600], [400, 600]], [946, [230, 560], [392, 560]], [972, [186, 430], [420, 430]], [1000, [190, 416], [424, 416]]]); mx(-0.55, 0, -1.8, 1.1, { L, R, both: t > 32.3 ? "plan" : undefined, lp: "fist", rp: "fist", goggles: true, k: 10 }); if (t > 32.5 && t < 33.1) { const u = (t - 32.5) / 0.6; fx2("star", 160, 160, starD, O3(-0.38, 1.62, -1.5), 0.24 * Math.sin(u * Math.PI), { rot: u * 1.5 }); } motes(7, O3(-0.8, 1.8, -1.9)[0], 1.8, -1.9, 1.4, "rgba(255,243,222,.8)"); guy(9, GOV, "gov", 0.5, 0, -3.0, "neutral", [-0.2, 1.0 + 0.03 * Math.sin(t * 8), "fist", 0.5], [0.12, 1.02, "fist", 2.6], { look: 0.8, facing: 1 }); break; }
    case 16: { // one July morning he took off from Brooklyn
      const u = t - 33.8, x = -7.4 + 4.9 * u + 0.5 * u * u, y = 0.75 * Math.max(0, u - 0.95) ** 2; const W = fly(x, y, -6.4, Math.PI / 2 - 0.2, { pitch: -0.15 * glide01((u - 0.8) / 0.4), head: -1, wave: true, hs: 1.4, roll: 0.03 * Math.sin(t * 6) }); if (y < 0.3) trail(6, W(0, 0, 0.2), -2.0, 1.1, "240,214,196", 0.6, 0.6); const J = guy(1, MECH, "mech", -1.4, 0, 1.6, "grin", [-0.3, 0.92, "fist", 1], [0.42, 1.62 + 0.03 * Math.sin(t * 9), "fist", -1.4], { look: q(lerp(-0.8, 0.6, clamp01(u / 2)), 6), facing: u < 1 ? -1 : 1 }); fx2("rgw", 200, 170, (p) => p.poly([[20, 20], [120, 6], [190, 60], [170, 120], [100, 96], [60, 150], [16, 110]], "#d9352c", 13), J(0.52 + 0.05 * Math.sin(t * 9), 1.74, 0.12), 0.34, { rot: 0.5 * Math.sin(t * 9) }); gulls(3, -1, 6, -16, 1.0); break; }
    case 17: case 18: { // California was west. Corrigan flew east
      veh("signpost", "", O3(0, 0, -2.6)); const T0 = 38.42, gone = id === 18 && t > T0 - 0.15, u = clamp01((t - T0) / 0.5), pt = id === 17 ? 1 : 1 - glide01((t - 38.15) / 0.2);
      const J = guy(11, CLERK, "clerk", -0.6, 0, -2.15, id === 17 ? ex<Expr>(t, [0, "grin"], [37.3, "proud"]) : gone ? "shock" : "nervous", id === 17 ? [-0.38 - 0.2 * bump(36.25, 0.45) - 0.22 * bump(36.85, 0.45) - 0.22 * bump(37.4, 0.5), 1.18 + 0.16 * bump(36.25, 0.45) + 0.22 * bump(36.85, 0.45) + 0.2 * bump(37.4, 0.5), "point", 3.1] : pt > 0.5 ? [-0.52 + 0.04 * Math.sin(t * 8), 1.28 + 0.03 * Math.sin(t * 8), "point", 3.1] : [-0.3, 0.86, "open"], gone ? [0.42, 1.5 + 0.02 * Math.sin(t * 14), "point", -0.7] : [0.24, 0.95, "fist", 2.2], { look: id === 17 ? (t > 36.65 && t < 36.85 ? 0.5 : -0.8) : gone ? 0.9 : 0, facing: id === 17 ? -1 : gone ? 1 : 0, roll: gone ? 0.07 : -0.02 - 0.06 * bump(36.85, 0.45) - 0.06 * bump(37.4, 0.5) }); void J;
      guy(12, MECH, "mech", 0.66, 0, -2.35, id === 17 ? (t > 37.1 ? "smile" : "neutral") : gone ? "shock" : "neutral", gone ? [-0.3, 1.48, "open"] : id === 17 ? go2(36.9, [-0.24, 0.96, "fist", 0.8], [-0.38, 1.42, "point", -2.2]) : [-0.24, 0.96, "fist", 0.8], gone ? [0.34, 1.5, "open"] : id === 17 ? go2(36.6, [0.17 + 0.03 * Math.sin(t * 16), 1.62, "fist", -2.0], [0.28, 0.92, "fist", 1.9]) : [0.28, 1.38 + 0.04 * Math.sin(t * 7), "fist", -1.7], { look: id === 17 ? (t < 36.7 ? 0.7 : -0.8) : gone ? 0.9 : -0.8, facing: id === 17 && t > 36.7 ? -1 : 1, tilt: id === 17 ? 8 * bump(37.2, 0.3) + 8 * bump(37.5, 0.3) : 0, sc: 0.94 });
      if (id === 18) { const x = -9 + 12.5 * (t - 37.8); fly(x, 3.0, -8.5, Math.PI / 2, { pitch: -0.05, roll: 0.05 * Math.sin(t * 7), head: -1, wave: true, hs: 1.4 }); if (u > 0) for (let k = 0; k < 7; k++) card(out, "gb", 60, 60, (p) => p.poly([[28, 56], [22, 26], [30, 8], [36, 54]], "#5f9e52", 3), O3(-1 + 2.4 * hh(k, 1) + 2.6 * u, 0.2 + 1.8 * u * hh(k, 2) + 0.3, -1.6), 0.13, 0.13, { rot: u * 9 + k }); } else gulls(3, 0, 5, -14, 0.9); break; }
    case 19: { // straight out over the ocean
      const W = fly(0.15 * Math.sin(t * 1.7), TT.FLY + 0.18 * Math.sin(t * 2.3), 0, Math.PI - 0.42, { roll: 0.07 * Math.sin(t * 1.9), pitch: 0.02 * Math.sin(t * 2.7) }); void W; card(out, "sunb", 500, 500, (p) => { p.ell(250, 250, 240, 240, "rgba(255,226,150,.35)", 0); p.ell(250, 250, 176, 176, "#ffe48a", 0); }, O3(48, TT.FLY - 6, -170), 46, 46, { soft: true }); for (let k = 0; k < 7; k++) { const u = (((t * 0.35 + hh(k, 5)) % 1) + 1) % 1, a = Math.sin(u * Math.PI); card(out, `cl${k % 3}`, 560, 260, cloudD(k % 3), O3(-26 + 52 * hh(k, 7), TT.FLY - 11 - 7 * hh(k, 6), lerp(-90, 2, u)), 11 * a, 5.1 * a, { soft: true }); } gulls(3, 0, TT.FLY - 1.8, -5, 0.8); break; }
    case 20: case 21: case 22: case 23: case 24: case 25: case 26: case 29: { // the cockpit
      const drift = O3(0, 0, 0); void drift; for (let k = 0; k < 6; k++) { const u = (((t * 0.5 * (0.7 + 0.4 * hh(k, 4)) + hh(k, 5)) % 1) + 1) % 1; card(out, `cl${k % 3}`, 560, 260, cloudD(k % 3), O3((k % 2 ? 1 : -1) * lerp(0.9, 4.6, u), 0.9 + 0.7 * hh(k, 6), -5.5 + 2.0 * u), 1.3 + 1.2 * u, 0.6 + 0.56 * u, { soft: true }); } for (const s2 of [-1, 1]) for (let k = 0; k < 3; k++) { const u = (((t * 0.7 + k / 3) % 1) + 1) % 1; card(out, `cl${k}`, 560, 260, cloudD(k), O3(s2 * 2.6, 1.0 + 0.4 * hh(k, 6), lerp(3, -2.4, u)), 1.6, 0.74, { soft: true, yaw: (-s2 * Math.PI) / 2 }); }
      const sw = 0.22 * Math.sin(t * 2.6) + 0.06 * Math.sin(t * 7); fx2("chm", 120, 210, charmD, O3(-0.44 + 0.1 * sw, 1.71, -0.95), 0.2, { rot: sw }); const buz = 0.004 * Math.sin(t * 41), leak = id >= 22 && id <= 26, S = 1.06, Y = 0.16, stick: Partial<MaxO> = { mode: "sit", goggles: true };
      if (id === 20) { const [L] = hk(f, [[1227, [180, 500], [0, 0]], [1240, [186, 420], [0, 0]], [1262, [180, 440], [0, 0]], [1269, [150, 500], [0, 0]], [1284, [142, 480], [0, 0]], [1298, [152, 496], [0, 0]]]), it = t < 42.3 ? "choc" as const : "fig" as const; mx(0, Y + buz, -0.3, S, { ...stick, L, R: [354 + 6 * Math.sin(t * 2.1), 590], hl: it, hr: "stick", k: 11, lean: 3 * Math.sin(t * 2.1) }); fx2("fg2", 260, 170, (p) => { p.poly([[14, 30], [236, 18], [246, 150], [22, 158]], "#ffc81a", 14); p.stroke([[24, 92], [240, 84]], 22, "#d9352c"); }, O3(0.62, 0.86, -0.72), 0.36, { rot: 0.03 * Math.sin(t * 9) }); fx2("cc2", 220, 120, (p) => { p.poly([[12, 14], [206, 14], [206, 104], [12, 104]], "#d9352c", 13); p.stroke([[60, 14], [60, 104]], 9, "#ffc81a"); }, O3(-0.62, 0.84, -0.72), 0.3, { rot: 0.05 * Math.sin(t * 8 + 1) }); if (t > 41.2 && t < 42.3) for (let k = 0; k < 4; k++) { const u = ((t * 1.8 + k / 4) % 1 + 1) % 1; card(out, "crmb", 40, 40, (p) => p.ell(20, 20, 13, 11, "#6e3426", 5), O3(-0.1 + 0.05 * k, 1.05 - 0.6 * u, 0.0), 0.035, 0.035); } }
      if (id === 21) { const [L] = hk(f, [[1310, [186, 500], [0, 0]], [1320, [190, 440], [0, 0]], [1332, [176, 470], [0, 0]]]); mx(0, Y + buz, -0.3, S, { ...stick, L, R: [354 + 6 * Math.sin(t * 2.1), 590], hl: "wire", hr: "stick", k: 12 }); }
      const pud = q(glide01((t - 44.6) / 5) * 1, 40); if (leak) { const k = Math.floor(t * 8) % 8; if (pud > 0.02) card(out, `pud${k}`, 600, 400, puddleD(k), O3(-0.05, 0.03, 0.25), (0.35 + 0.95 * pud), (0.24 + 0.62 * pud), { flat: true }); for (let i = 0; i < 5; i++) { const n = id === 22 ? 1.4 : 2.4, u = ((t * n + i / 5) % 1 + 1) % 1; card(out, "gas", 60, 70, gasD, O3(i % 2 ? -0.3 : 0.27, 0.66 - 0.6 * u * u, 0.06 + 0.02 * i), 0.055, 0.066); if (u > 0.9) card(out, "spl", 120, 50, (p) => { p.stroke([[10, 40], [30, 12]], 8, "#ffc81a"); p.stroke([[60, 40], [60, 4]], 8, "#ffc81a"); p.stroke([[110, 40], [90, 12]], 8, "#ffc81a"); }, O3(i % 2 ? -0.3 : 0.27, 0.08, 0.1), 0.12, 0.05); } for (const [x, u0] of [[-0.3, 0], [0.27, 0.4]]) card(out, "pipe", 100, 60, (p) => { p.stroke([[8, 20], [60, 20], [60, 56]], 30, INKC); p.stroke([[8, 20], [60, 20], [60, 56]], 14, "#a89fc0"); }, O3(x - 0.03 + 0 * u0, 0.68, 0.04), 0.13, 0.08); }
      const cold = id === 22 ? 1 : id === 23 ? 0.4 : 0; if (id >= 22 && id <= 24) { const [L, R] = id === 24 ? hk(f, [[1445, [200, 560], [354, 590]], [1456, [140, 400], [460, 400]], [1476, [226, 356], [374, 356]], [1494, [130, 470], [470, 470]], [1504, [150, 380], [450, 380]]]) : [[214, 560] as P2, [354, 590] as P2]; mx(0, Y + buz, -0.3, S, { ...stick, L, R, lp: id === 24 ? "open" : "fist", rp: id === 24 ? "open" : "fist", hr: id === 24 ? undefined : "stick", cold, k: 13, hop: id === 24 ? 10 * Math.abs(Math.sin(t * 9)) : 0 }); if (id === 23) fx2("gas", 60, 70, gasD, O3(0.2, 0.62, 0.2), 0.05); }
      if (id === 25) { const [L, R] = hk(f, [[1514, [220, 560], [430, 620]], [1523, [200, 540], [466, 640]], [1532, [190, 560], [452, 300]]]); mx(0, Y + buz, -0.3, S, { ...stick, L, R, hl: "stick", hr: "driver", k: 14, lean: -6 }); const u = clamp01((t - 51.25) / 0.5); if (u > 0 && u < 1) fx2("star", 160, 160, starD, O3(0.4, 1.5, 0.0), 0.36 * Math.sin(u * Math.PI), { rot: u * 1.6 }); }
      if (id === 26) { const st = ((t - TT.T_PUNCH) * 2.1), k = t < TT.T_PUNCH - 0.25 ? 1 : 0.5 + 0.5 * Math.cos(Math.max(0, st + 0.5) * Math.PI * 2 + Math.PI), hit = k < 0.12; mx(0, Y + buz, -0.3, S, { ...stick, L: [272, 562 - 92 * k], R: [326, 584 - 104 * k], hr: "driver", k: 15, lean: 4, rp: "fist", hop: 6 * k, mode: "sit", stab: true } as MaxO); if (hit) for (let i = 0; i < 6; i++) card(out, "star", 160, 160, starD, O3(0.06 + 0.22 * Math.cos(i * 1.05 + t * 3), 0.24 + 0.2 * Math.abs(Math.sin(i * 1.05)), 0.04), 0.1, 0.1); }
      if (id === 29) { const T0 = TT.T_BANG, bang = t > T0 && t < T0 + 0.5, k = Math.floor(t * 14) % 4, w = bang ? 0.74 * (1 - 0.6 * clamp01((t - T0) / 0.5)) : 0.32 + 0.05 * Math.sin(t * 20); card(out, `fl${k}`, 240, 340, flameD(k), O3(0.8, 0.94 + w * 0.6, -1.95), w, w * 1.42); const [L] = hk(f, [[1695, [206, 560], [0, 0]], [1713, [158, 380], [0, 0]], [1734, [214, 262], [0, 0]], [1742, [236, 246], [0, 0]]]); mx(-0.07, Y + buz, -0.3, S, { ...stick, L, R: [354, 590], lp: "open", ld: t > 57.8 ? 0 : undefined, hr: "stick", k: 16, lean: bang ? -8 : 2 }); if (t > 56.6) sweat(O3(0, -0.35, -0.2), 3); }
      break; }
    case 27: { // through the belly of his own plane
      const W = fly(0, TT.FLY + 0.04 * Math.sin(t * 5), 0, 0, { roll: 0.04 * Math.sin(t * 2.3) }), T0 = TT.T_POKE, k = t < T0 ? 0 : glide01((t - T0) / 0.07) * (0.65 + 0.35 * Math.cos((t - T0) * 9)), P0 = W(-0.22, 0.62, 0.75); if (k > 0.05) { card(out, "bld", 120, 240, bladeD, [P0[0], P0[1] - 0.24 * k, P0[2]], 0.26, 0.52); for (let i = 0; i < 6; i++) { const u = clamp01((t - T0) / 0.3), a = -Math.PI * (0.1 + 0.16 * i); if (u < 1) card(out, "star", 160, 160, starD, [P0[0] + 0.7 * u * Math.cos(a), P0[1] + 0.7 * u * Math.sin(a), P0[2] + 0.2], 0.24 * (1 - u), 0.24 * (1 - u)); } }
      if (t > T0 + 0.12) for (let i = 0; i < 34; i++) { const u = ((t * 1.5 + i / 34) % 1 + 1) % 1; if (u > (t - T0 - 0.12) * 1.6) continue; card(out, "gas", 60, 70, gasD, W(-0.22 + 1.1 * u * (hh(i, 1) - 0.55), 0.5 - 1.3 * u * u * (0.6 + 0.7 * hh(i, 3)) - 0.15 * u, 0.75 - 2.8 * u), 0.08 + 0.14 * hh(i, 2), 0.1 + 0.16 * hh(i, 2), { rot: 0.7 * (hh(i, 1) - 0.4) }); } clouds(6, TT.FLY + 14, 0.09, 12, 0, -40); break; }
    case 28: { // fuel on one side, fire on the other
      const W = fly(0, TT.FLY + 0.08 * Math.sin(t * 3), 0, 0.06, { roll: 0.05 * Math.sin(t * 1.9), head: -1, hs: 1.02, gog: true, wave: false, front: true }); for (let i = 0; i < 32; i++) { const u = ((t * 1.5 + i / 32) % 1 + 1) % 1; card(out, "gas", 60, 70, gasD, W(-0.34 - 1.3 * u * (0.5 + 0.8 * hh(i, 1)), 0.62 - 1.5 * u * u * (0.6 + 0.7 * hh(i, 3)), 0.9 - 2.4 * u), 0.11 + 0.16 * hh(i, 2), 0.14 + 0.18 * hh(i, 2)); } for (let i = 0; i < 6; i++) { const u = i / 6, k = (Math.floor(t * 12) + i) % 4, w = (1.05 - 0.6 * u) * (1 + 0.16 * Math.sin(t * 22 + i)); card(out, `fl${k}`, 240, 340, flameD(k), W(0.8 + 1.15 * u, 0.8 + 0.1 * u, 1.35 - 0.8 * u), w, w * 1.3, { rot: -1.15 }); } clouds(6, TT.FLY + 7, 0.08, 10, 0, -40); gulls(2, 0, TT.FLY + 3.2, -9, 0.8); break; }
    case 30: { // landed near Dublin
      const u = clamp01((t - 58.3) / (TT.T_LAND - 58.3)), v = Math.max(0, t - TT.T_LAND), z = lerp(-28, -13.5, u) + 7.5 * (1 - Math.exp(-v * 1.9)), y = lerp(5.4, 0, smooth(u)) + 0.35 * Math.abs(Math.sin(v * 6)) * Math.exp(-v * 3); const W = fly(0.25, y, z, 0.12, { roll: 0.1 * Math.sin(t * 3.2) * (1 - 0.6 * u) + 0.03 * Math.sin(t * 9), pitch: -0.05, head: 1, wave: true, hs: 1.02, front: true }); if (v > 0) for (const x of [-1, 1]) trail(5, W(x, 0, 0.4), x * 0.8, 1.2, "214,236,190", -0.8, 0.6);
      const sh2 = t > 59.3; const J = guy(4, GARDA, "garda", -1.5, 0, -0.6, sh2 ? "shock" : "yawn", sh2 ? [-0.34, 1.5, "open"] : [-0.05, 1.3, "open", -1.3], sh2 ? [0.32, 1.35, "open"] : HANG(1), { look: 0.7, facing: 1, roll: sh2 ? -0.07 : 0 }); void J; { const cu = clamp01((t - 59.3) / 0.55); guy(5, ARMY, "army", 1.35, 0, -1.6, sh2 ? "shock" : "smile_closed", sh2 ? [-0.38, 1.4, "open"] : [-0.12, 1.24, "fist", -1], [0.3, 0.95 + 0.4 * glide01(cu * 2), "open"], { look: -0.5, facing: -1 }); fx2("cup", 220, 170, cupD, O3(1.23 - 0.3 * cu, 1.3 + 0.5 * cu - 1.65 * cu * cu, -1.4), 0.22, { rot: -4 * cu }); } sheep(2, lerp(-0.6, 1.9, clamp01((t - 58.3) / 2.4)), 0.9, { run: 2.6, wow: true, w: 1.25, flip: true, y: 0.12 * Math.abs(Math.sin(t * 9)) }); break; }
    case 31: { // climbed out
      const T0 = 61.08, u = clamp01((t - T0) / 0.42), fall = clamp01((t - 60.98) / 0.3); fly(-0.75, 0, -5.6, Math.PI / 2, { spin: false, pitch: -0.05, roll: t > T0 ? 0.03 * Math.exp(-(t - T0) * 4) * Math.sin(t * 24) : 0 }); veh("door", "", O3(0.0, 0.76 - 0.72 * fall * fall, -4.98 + 0.35 * fall), 0, { pitch: 1.45 * fall * fall }); dust("dr", O3(0, 0, -4.4), 61.28, 1.2); const [L, R] = hk(f, [[1832, [170, 420], [430, 420]], [1840, [110, 330], [490, 330]], [1848, [190, 580], [410, 580]], [1856, [150, 480], [450, 480]]]); if (t > 60.98) mx(0.3, lerp(0.62, 0, u * u) + 0.3 * Math.sin(u * Math.PI), lerp(-4.55, -3.4, u), 1.05, { L, R, lp: "open", rp: "open", goggles: true, k: 17 }, 0.12 * Math.sin(u * 6) * (1 - u)); guy(4, GARDA, "garda", -0.92, 0, -3.3, "shock", [-0.32, 1.35, "open"], [0.36, 1.2, "point", -0.1], { look: 0.8, facing: 1 }); sheep(3, 1.15, -3.0, { w: 0.95, wow: true }); break; }
    case 32: { // just got in from New York. Where am I?
      const [L, R] = hk(f, [[1862, [196, 590], [420, 560]], [1872, [196, 580], [480, 340]], [1896, [170, 470], [474, 360]], [1914, [140, 420], [462, 420]], [1926, [122, 390], [480, 390]], [1942, [130, 410], [470, 410]]]); mx(0.02, 0, -2, 1.12, { L, R, lp: t > 63 ? "open" : "fist", rp: t < 63.6 ? "point" : "open", rd: t < 63.6 ? -1.0 : undefined, goggles: true, k: 18 });
      guy(4, GARDA, "garda", -0.72, 0, -2.95, ex<Expr>(t, [0, "neutral"], [62.95, "shock"], [64.4, "dazed"]), t > 64.3 ? [0.04, 1.52, "fist", -1.2] : [-0.26, 0.92, "fist", 0.8], HANG(1), { look: 0.7, facing: 1, tilt: t > 64.3 ? 7 : 0 }); guy(5, ARMY, "army", 0.76, 0, -3.05, ex<Expr>(t, [0, "smile"], [63.3, "shock"]), t > 63.3 ? [-0.2, 1.34, "open", -1.3] : [-0.2, 0.96, "fist", 0.6], [0.3, 0.9, "fist", 1.8], { look: -0.7, facing: -1 }); sheep(4, 0.1, -5.5, { w: 1.2 }); gulls(2, 0, 4.4, -14, 0.9); break; }
    case 33: { // he blamed the clouds
      const [L, R] = hk(f, [[1952, [190, 480], [420, 560]], [1960, [150, 160], [430, 540]], [1974, [140, 176], [430, 530]]]); mx(0, 0, -2, 1.1, { L, R, lp: "point", ld: -1.75, goggles: true, k: 19 }); const w = 0.62; fx2("cl1", 560, 260, cloudD(1), O3(-0.72 + 0.05 * Math.sin(t * 2), 3.05, -3.4), w); guy(5, ARMY, "army", 0.62, 0, -2.9, "neutral", ...CROSS, { look: -0.9, facing: -1, tilt: 6 }); break; }
    case 34: { // and his compass
      const [L, R] = hk(f, [[1982, [214, 560], [352, 500]], [1990, [232, 520], [340, 474]], [2002, [222, 500], [342, 470]]]); mx(0, 0, -2, 1.1, { L, R, lp: "point", ld: -0.4, hr: "compass", goggles: true, k: 20 }); guy(5, ARMY, "army", 1.5, 0, -3.0, "stern", ...CROSS, { look: -0.8, facing: -1 }); break; }
    case 35: { // almost nobody believed him
      const sk = (i: number, t0: number) => (t > t0 && t < t0 + 0.8 ? 9 * Math.sin((t - t0) * 13) : 0); guy(4, GARDA, "garda", -0.62, 0, -2.4, t > 68.5 ? "smile_closed" : t > 67.5 ? "stern" : "neutral", go2(68.35, CROSS[0], [-0.33, 0.9, "fist", 1.6]), go2(68.35, CROSS[1], [0.12, 1.5, "fist", -2.4]), { look: t > 68.3 ? 0.8 : q(0.5 * Math.sin((t - 67.4) * 6), 4), facing: t > 68.3 ? 1 : 0, tilt: sk(0, 67.45), roll: 0.05 * bump(68.3, 0.9) }); guy(13, FARM, "farm", 0.0, 0, -2.05, t > 67.9 ? "stern" : "neutral", go2(68.6, [-0.24, 0.94, "fist", 0.6], [-0.3, 0.88, "fist", 1.6]), go2(67.95, [0.09, 1.31 + 0.02 * Math.sin(t * 9), "fist", -1.9], [0.3, 1.04 + 0.1 * Math.abs(Math.sin((t - 68) * 7)) * (t < 68.8 ? 1 : 0), "open", -0.8]), { look: t < 67.7 ? -0.7 : t > 68.6 ? 0.7 : 0, tilt: sk(1, 67.75), roll: -0.05 * bump(67.95, 0.8) }); const J = guy(14, PRESS, "press", 0.68, 0, -2.4, t > 68.3 ? "laugh" : "neutral", [-0.14, 1.08, "fist", 0.2], go2(68.25, [0.06 + 0.03 * Math.sin(t * 15), 1.12, "fist", 2.6], [0.26, 1.62, "fist", -2.0]), { look: t > 67.9 ? -0.8 : 0.2, tilt: sk(2, 68.0), roll: t > 68.3 ? 0.03 * Math.sin(t * 16) : 0 }); fx2("pad", 220, 300, padD, J(-0.05, 1.02, 0.2), 0.2, { rot: 0.1 }); sheep(5, 0.36, -1.1, { w: 0.62, y: 0.05 * bump(68.4, 0.3) + 0.05 * bump(68.7, 0.3), wow: t > 68.3 && t < 68.9, look: q(Math.sin(t * 11), 4) }); break; }
    case 36: { // they took away his licence
      veh("table", "1.35,0.62,0.8,#a4532c,#6e3426,x", O3(0.95, 0, -2.6)); const T0 = TT.T_TOOK + 0.05, u = glide01((t - T0) / 0.22), away = glide01((t - 70.9) / 0.4), hp: P2 = [lerp(-0.62, -0.3, u) + 0.22 * away, lerp(1.24, 1.34, u) - 0.3 * away]; const J = guy(9, GOV, "gov", 0.58, 0, -1.8, ex<Expr>(t, [0, "stern"], [70.2, "proud"]), [t < T0 - 0.25 ? -0.36 : hp[0], t < T0 - 0.25 ? 1.0 : hp[1], "fist", 3.0], t > 71.2 ? [0.06, 1.12, "point", -1.9] : [0.34, 0.88, "fist", 2.0], { look: -0.7, facing: -1, tilt: t > 71.2 ? -5 : 0 }); const [L, R] = hk(f, [[2078, [196, 580], [424, 410]], [2092, [196, 580], [450, 396]], [2098, [160, 460], [476, 420]], [2112, [208, 620], [396, 616]], [2132, [208, 620], [366, 372]], [2150, [170, 520], [430, 520]]]); mx(-0.48, 0, -1.8, 1.08, { L, R, hr: t < T0 ? "licence" : undefined, rp: "open", lp: t > 69.9 && t < 70.4 ? "open" : "fist", goggles: true, k: 21 }); if (t >= T0 && away < 0.95) fx2("lic", 240, 220, (p) => { p.poly([[12, 12], [228, 12], [228, 208], [12, 208]], "#fff3de", 15); p.ell(70, 84, 34, 38, "#f2b27a", 9); for (const v of [60, 92, 124]) p.stroke([[128, v], [200, v]], 11, "#2b3a78"); p.stroke([[34, 170], [204, 170]], 13, "#d9352c"); }, J(hp[0] - 0.05, hp[1] + 0.08, 0.18), 0.26, { rot: 0.3 * (1 - u) + 0.1 * Math.sin(t * 6) }); motes(5, O3(-0.6, 1.9, -2)[0], 1.9, -2, 1.6, "rgba(255,243,222,.8)"); break; }
    case 37: { // it ran out the day his ship got home
      const give = glide01((t - 73.05) / 0.35), J = guy(15, CAPT, "capt", 0.72, 10, -2.0, ex<Expr>(t, [0, "smile"], [73.6, "grin"]), [lerp(-0.2, -0.5, give), lerp(0.95, 1.22, give), "fist", 3.0], t > 73.8 ? [0.12, 1.5, "open", -2.4] : [0.32, 0.86, "fist", 1.8], { look: -0.7, facing: -1, blob: false }); const got = t > 73.55; const [L, R] = hk(f, [[2167, [120, 280], [420, 560]], [2198, [150, 420], [430, 480]], [2206, [170, 540], [440, 430]], [2220, [120, 300], [452, 330]]]); mx(-0.42, 10, -2.0, 1.08, { L: [L[0] + (t < 73.2 || t > 74 ? 26 * Math.sin(t * 10) : 0), L[1]], R, lp: "open", hr: got ? "licence" : undefined, rp: "open", goggles: true, k: 22, hop: got ? 16 * Math.abs(Math.sin((t - 73.55) * 7)) : 0 }); if (!got && give > 0.02) fx2("lic", 240, 220, (p) => { p.poly([[12, 12], [228, 12], [228, 208], [12, 208]], "#fff3de", 15); p.ell(70, 84, 34, 38, "#f2b27a", 9); for (const v of [60, 92, 124]) p.stroke([[128, v], [200, v]], 11, "#2b3a78"); }, J(lerp(-0.24, -0.54, give), lerp(1.02, 1.3, give), 0.18), 0.24); gulls(5, 0, 13.6, -9, 1.0); for (let k = 0; k < 3; k++) { const x = -5 + 5 * k + 0.6 * (t - 72); fx2("tug", 300, 200, (p) => { p.poly([[10, 110], [290, 100], [250, 180], [50, 180]], "#d9352c", 13); p.poly([[90, 50], [190, 50], [190, 108], [90, 110]], "#fff3de", 12); p.poly([[130, 10], [162, 10], [162, 50], [130, 50]], "#1e1226", 10); }, O3(x * 3, 2.0, -58 - 6 * k), 7); } break; }
    case 38: { // a million people were waiting
      const z = -10 + 1.35 * (t - 74.9); veh("car", "", O3(0, 0.02 * Math.sin(t * 9), z)); const w = 30 * Math.sin(t * 8); mx(0, 0.72, z - 1.55, 1.25, { L: [110 + w, 250], R: [486, 286 - w * 0.6], lp: "open", hr: "hat", k: 23, hop: 8 * Math.abs(Math.sin(t * 4)), goggles: false }); guy(16, DRIVER, "drv", 0.42, 0.28, z - 0.1, "proud", [-0.16, 0.98, "fist", 0], [0.18, 0.98, "fist", 3.1], { sc: 0.92, blob: false, look: q(0.5 * Math.sin(t * 2), 4) });
      for (const s2 of [-1, 1]) for (let i = 0; i < 6; i++) { const k = Math.floor(t * 10 + i * 3 + (s2 > 0 ? 4 : 0)) % 8, zz = 3.2 - i * 4.4 - (i > 3 ? (i - 3) * 5 : 0), sc2 = 4.4; card(out, `crd${k}${i % 3}${s2}`, 1200, 470, crowdD(k, i * 2 + (s2 > 0 ? 1 : 0)), O3(s2 * (4.7 + (i === 0 ? 0.6 : 0)), 0.18 + sc2 * 0.196, zz), sc2, sc2 * 0.392, { yaw: -s2 * 0.35 }); } for (const s2 of [-1, 1]) guy(17 + s2, GARDA, "nyc" + s2, s2 * 1.95, 0.04 * Math.abs(Math.sin(t * 7 + s2)), z + 1.0, "smile", [-0.3, 0.8 + 0.12 * Math.sin(t * 7 + s2), "fist", 1.5], [0.3, 0.8 - 0.12 * Math.sin(t * 7 + s2), "fist", 1.5], { look: -s2 * 0.4 });
      for (let k = 0; k < 90; k++) { const u = (((t * (0.13 + 0.1 * hh(k, 1)) + hh(k, 2)) % 1) + 1) % 1, c = k % 5, d = 9 * hh(k, 4); card(out, `cf${c}`, 40, 40, (p) => p.poly([[6, 12], [32, 6], [34, 28], [8, 34]], ["#fff3de", "#d9352c", "#ffc81a", "#a9d0fa", "#ffffff"][c], 0), O3((hh(k, 3) - 0.5) * 9 + 0.4 * Math.sin(t * 3 + k), 8.5 * (1 - u) + 0.1, 5.5 - d * 1.8), 0.11 + 0.05 * hh(k, 5), (0.11 + 0.05 * hh(k, 5)) * Math.abs(Math.cos(t * 6 + k)) + 0.01, { rot: t * 3 + k }); } for (let k = 0; k < 6; k++) { const u = (((t * 0.16 + hh(k, 9)) % 1) + 1) % 1, X = (k % 2 ? 1 : -1) * (2.3 + 1.8 * hh(k, 10)); card(out, `stm${k % 3}`, 60, 500, (p) => { const P: P2[] = []; for (let i = 0; i <= 24; i++) P.push([30 + 18 * Math.sin(i * 0.8 + k), 10 + i * 20]); p.stroke(P, 15, ["#fff3de", "#ffc81a", "#a9d0fa"][k % 3]); }, O3(X, 9 * (1 - u), -3 - 3 * hh(k, 11)), 0.36, 3.0, { rot: 0.35 * Math.sin(t * 2 + k) }); } break; }
    case 39: { // the headline, printed backwards
      const mir = glide01((t - 79.35) / 0.4), wv2 = 0.02 * Math.sin(t * 6); const J = guy(18, BOY, "boy", 5.62, 0.18, 1.9, ex<Expr>(t, [0, "laugh"], [78.4, "grin"], [79.7, "laugh"]), [-0.42, 1.04 + wv2, "fist", 0.2], [0.42, 1.04 - wv2, "fist", 3.0], { sc: 0.86, look: t > 78.5 && t < 79.3 ? -0.2 : 0.7, facing: t > 78.5 && t < 79.3 ? 0 : 1, tilt: 7 * Math.sin(t * 9) * (t < 78.4 || t > 79.7 ? 1 : 0.2), roll: 0.035 * Math.sin(t * 6.5) }); fx2("news", 600, 800, newsD, J(0.02, 0.84 + 0.02 * Math.abs(Math.sin(t * 9)), 0.22), 0.68, { rot: wv2 * 1.4 + 0.035 * Math.sin(t * 6.5) }); const K = guy(19, LADY, "lady", 6.52, 0.18, 1.75, ex<Expr>(t, [0, "neutral"], [78.2, "dazed"], [79.75, "laugh"]), [lerp(-0.2, 0.0, mir), lerp(0.8, 0.62, mir), "fist", -1.3], [0.24, t < 79 ? 1.44 : 0.8, "fist", t < 79 ? -2.2 : 2.4], { look: -0.8, facing: -1, tilt: t < 77.9 ? 4 : t < 78.5 ? 14 : t < 79.3 ? -13 : 4 * Math.sin(t * 13), roll: t < 77.8 ? 0 : t < 78.5 ? -0.08 * glide01((t - 77.8) / 0.3) : t < 79.3 ? lerp(-0.08, 0.05, glide01((t - 78.5) / 0.3)) : 0.02 * Math.sin(t * 13) }); fx2(`mir${q(clamp01((t - 79.7) / 0.6), 10)}`, 600, 920, mirrorD(q(clamp01((t - 79.7) / 0.6), 10)), K(lerp(-0.2, 0.0, mir), lerp(0.7, 0.9, mir), 0.25), 0.5 * (0.4 + 0.6 * mir), { rot: lerp(1.0, 0.03 * Math.sin(t * 3), mir) }); for (let k = 0; k < 26; k++) { const u = (((t * (0.16 + 0.1 * hh(k, 1)) + hh(k, 2)) % 1) + 1) % 1, c = k % 5; card(out, `cf${c}`, 40, 40, (p) => p.poly([[6, 12], [32, 6], [34, 28], [8, 34]], ["#fff3de", "#d9352c", "#ffc81a", "#a9d0fa", "#ffffff"][c], 0), O3(6 + (hh(k, 3) - 0.5) * 4, 3.6 * (1 - u), 1.0 - 4 * hh(k, 4)), 0.07, 0.07 * Math.abs(Math.cos(t * 6 + k)) + 0.008, { rot: t * 3 + k }); } for (let i = 0; i < 2; i++) { const k = Math.floor(t * 10 + i * 3) % 8; card(out, `crd${k}${i}n`, 1200, 470, crowdD(k, i * 2), O3(4.9 + 4.2 * i - 1, 1.05, -3.4 - 1.5 * i), 4.4, 1.72, { yaw: 0 }); } break; }
    case 40: { // eighty-eight, and he never changed his story
      const rk = Math.sin(t * 2.3); veh("chair", "", O3(-0.05, 0.03 * Math.abs(rk), -2.05), 0, { pitch: 0.07 * rk, s: 1.12 }); const [L, R] = hk(f, [[2421, [196, 560], [410, 560]], [2436, [206, 440], [410, 560]], [2456, [196, 540], [420, 540]], [2476, [180, 520], [452, 420]], [2494, [140, 470], [470, 400]], [2510, [196, 520], [446, 480]]]); mx(-0.05, 0.3 + 0.012 * rk, -1.62, 1.08, { L, R, hl: "mug", rp: "open", mode: "rock", old: true, k: 24, lean: 5 * rk }, 0.015 * rk); const J = guy(20, YOUNG, "yng", 0.86, 0, -2.15, ex<Expr>(t, [0, "smile"], [82.9, "nervous"], [83.4, "laugh"]), [-0.22, 1.02, "fist", 0.2], [0.02 + 0.03 * Math.sin(t * 15) * (t < 83.2 ? 1 : 0), 1.08, "fist", 2.7], { look: -0.7, facing: -1, tilt: -5 }); fx2("pad", 220, 300, padD, J(-0.12, 1.0, 0.2), 0.2, { rot: 0.1 });
      fly(5.3, 0, -14.7, 0, { s: 0.72, spin: false }); fx2(`chk${Math.floor(t * 5) % 2}h`, 300, 300, chickD(0.15 * (Math.floor(t * 5) % 2), false), O3(-0.82 + 0.12 * Math.sin(t * 0.9), 0.2 + 0.05 * Math.abs(Math.sin(t * 6)), -1.3), 0.42); gulls(2, -1, 5.6, -16, 0.8, 0.6); motes(8, O3(0, 1.4, -1)[0], 1.4, -1, 3); break; }
    case 41: { // one wrong turn, three thousand miles long
      const T0 = 86.1, u = clamp01((t - T0) / 2.9), g2 = u * u, W = fly(6.5 * g2 + 0.1 * Math.sin(t * 1.7), 6 + 0.16 * Math.sin(t * 2.2) + 1.2 * g2, -34 * g2, lerp(0, 2.35, glide01(u * 1.7)), { roll: 0.05 * Math.sin(t * 2) - 0.42 * Math.sin(clamp01(u * 1.5) * Math.PI), head: u < 0.3 ? 1 : undefined, wave: t > 85.6, hs: 1.12 }); void W; veh("buoy", "", O3(-0.75, 0.1 * Math.sin(t * 1.8) - 0.1, 4.4), 0, { roll: 0.05 * Math.sin(t * 1.5) }); fx2(`gu${1 + 0 * f}s`, 420, 260, gullD(1), O3(0.35, 2.98 + 0.1 * Math.sin(t * 1.8), 4.5), 0.5); card(out, "sunb", 500, 500, (p) => { p.ell(250, 250, 240, 240, "rgba(255,226,150,.35)", 0); p.ell(250, 250, 176, 176, "#ffe48a", 0); }, O3(44, 14, -230), 52, 52, { soft: true }); clouds(5, 26, 0.02, 16, 0, -120, 2); gulls(3, 1, 6.5, -8, 0.8); break; }
  }
  return out;
};
const bend0 = 0;
