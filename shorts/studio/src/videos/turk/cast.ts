// The Mechanical Turk: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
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
import { drawBoxMax, drawPeep, candleTop, SEATY, Mode } from "./maxbox";
import { maxHead } from "../../max";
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
const WOOD = "#f2b27a";
const TURK: Outfit = { cut: "plain", jacket: "#d9352c", pants: "#d9352c", boots: "#1e1226", hat: "turban", cap: "#fff3de", sash: "#ffc81a", moustache: "#1e1226", buttons: "#ffc81a", skin: WOOD };
const NAP: Outfit = { cut: "uniform", jacket: "#2f86ea", pants: "#fff3de", boots: "#1e1226", hat: "hair", hair: "#6e3426", buttons: "#ffc81a", sash: "#d9352c", epaulets: "#ffc81a", skin: SK[0], build: "stout" };
const KEMP: Outfit = { cut: "frock", shirt: "#ffc81a", jacket: "#2b3a78", pants: "#7a7098", boots: "#1e1226", hat: "peruke", buttons: "#ffc81a", skin: SK[1] };
const EMP: Outfit = { jacket: "#d9803c", dress: "#7a7098", pants: "#7a7098", boots: "#372c52", hat: "peruke", buttons: "#ffc81a", belt: "#ffc81a", skin: SK[0] };
const NOBLE = (v: number): Outfit => ({ cut: "frock", shirt: "#fff3de", jacket: ["#d9803c", "#2f86ea", "#7a7098", "#a01f36"][v % 4], pants: ["#6e3426", "#2b3a78", "#4e4372"][v % 3], boots: "#1e1226", hat: "peruke", buttons: "#ffc81a", skin: SK[v % 2], build: v % 3 === 1 ? "stout" : undefined });
const DAME = (v: number): Outfit => { const c = ["#a01f36", "#a9d0fa", "#c98a1c"][v % 3]; return { jacket: c, dress: c, pants: c, boots: "#1e1226", hat: "peruke", belt: "#fff3de", buttons: "#fff3de", skin: SK[(v + 1) % 2] }; };
const BEN: Outfit = { cut: "frock", shirt: "#fff3de", jacket: "#a4532c", pants: "#6e3426", boots: "#1e1226", hat: "vanb", hair: "#a89fc0", buttons: "#ffc81a", skin: SK[1], build: "stout" };
const PLAYER: Outfit = { jacket: "#c98a1c", pants: "#7a7098", boots: "#1e1226", hat: "hair", hair: "#a4532c", buttons: "#6e3426", belt: "#7a7098", skin: SK[0] };
const POE: Outfit = { cut: "coat", tie: "#1e1226", jacket: "#7a7098", pants: "#4e4372", boots: "#1e1226", hat: "hair", hair: "#1e1226", moustache: "#1e1226", buttons: "#a89fc0", skin: SK[0] };
const SHOW: Outfit = { cut: "coat", tie: "#d9352c", jacket: "#2f86ea", pants: "#2b3a78", boots: "#1e1226", hat: "tophat", cap: "#2b3a78", hair: "#6e3426", moustache: "#6e3426", buttons: "#ffc81a", skin: SK[1], build: "stout" };
const SON: Outfit = { cut: "coat", tie: "#d9352c", jacket: "#2f86ea", pants: "#2b3a78", boots: "#1e1226", hat: "hair", hair: "#a4532c", buttons: "#ffc81a", skin: SK[0] };
const GENT = (v: number): Outfit => ({ jacket: ["#7a7098", "#a4532c", "#e6d3b4", "#7a7098"][v % 4], pants: "#372c52", boots: "#1e1226", hat: "tophat", cap: ["#1e1226", "#6e3426"][v % 2], hair: ["#6e3426", "#1e1226", "#d9803c"][v % 3], moustache: v % 2 ? "#6e3426" : undefined, buttons: "#e6d3b4", skin: SK[v % 4] });
const LADY = (v: number): Outfit => { const c = ["#a4532c", "#7a7098", "#7a7098"][v % 3]; return { jacket: c, dress: c, pants: c, boots: "#1e1226", hat: "bonnet", cap: "#fff3de", hair: "#6e3426", belt: "#fff3de", buttons: "#fff3de", skin: SK[v % 4] }; };
const FIREM = (v: number): Outfit => ({ cut: "uniform", jacket: "#d9352c", pants: "#372c52", boots: "#1e1226", hat: "tophat", cap: "#2b3a78", hair: "#6e3426", moustache: v % 2 ? "#6e3426" : undefined, buttons: "#ffc81a", belt: "#ffc81a", skin: SK[v % 2] });

// ---------------- props ----------------
/** Napoleon's two-cornered hat, worn sideways */
const bicD = (p: Pen) => { const B: P2[] = [[14, 200], [70, 104], [160, 40], [280, 16], [400, 40], [490, 104], [546, 200], [420, 186], [280, 178], [140, 186]]; p.poly(B, "#2b3a78", 0); p.clip(B, () => p.poly([[0, 0], [170, 0], [120, 230], [0, 230]], "#1b2754", 0)); p.poly(B, null, 17); p.stroke([[52, 180], [120, 104], [280, 52], [440, 104], [508, 180]], 9, "#ffc81a"); p.poly([[380, 60], [420, 60], [410, 150], [390, 150]], "#ffc81a", 6); for (const [r, c] of [[33, "#d9352c"], [22, "#fff3de"], [12, "#2f86ea"]] as const) p.ell(400, 74, r, r, c, r === 33 ? 7 : 0); };
/** wooden cheeks and jaw: hinge lines, two pins; drop = how far the jaw hangs open */
const jawD = (d: number) => (p: Pen) => { if (d > 0) p.poly([[82, 40], [218, 40], [214, 50 + 60 * d], [86, 50 + 60 * d]], "#6a1a30", 8); p.poly([[82, 52 + 60 * d], [218, 52 + 60 * d], [210, 116 + 60 * d], [90, 116 + 60 * d]], WOOD, 8); p.stroke([[78, 34], [80, 60]], 7, "#6e3426"); p.stroke([[222, 34], [220, 60]], 7, "#6e3426"); for (const x of [40, 260]) p.ell(x, 46, 13, 13, "#c98a1c", 6); };
/** glass eyes that roll */
const eyesD = (ax: number, ay: number) => (p: Pen) => { for (const x of [90, 270]) { p.ell(x, 80, 58, 62, "#fff3de", 11); p.ell(x + 26 * ax, 80 + 28 * ay, 25, 27, "#e6d3b4", 0); p.ell(x + 26 * ax, 80 + 28 * ay, 15, 16, INKC, 0); p.ell(x + 26 * ax - 8, 80 + 28 * ay - 9, 6, 6, "#ffffff", 0); } };
const flameD = (k: number) => (p: Pen) => { const j = [0, 18, -14, 8][k % 4], h = [0, 22, 8, 30][k % 4]; p.poly([[120 + j, 10 + h], [158 + j * 0.6, 96], [186, 78 + h], [204, 170], [222, 236], [190, 318], [120, 332], [50, 318], [18, 236], [34, 160], [58, 92 + h * 0.6], [84 + j * 0.4, 120]], "#d9352c", 12); p.poly([[122 + j * 0.7, 104 + h], [160, 178], [184, 240], [160, 306], [120, 318], [80, 306], [54, 244], [82, 176]], "#d9803c", 0); p.poly([[121, 186 + h * 0.6], [148, 246], [140, 300], [120, 310], [98, 300], [92, 244]], "#ffe48a", 0); };
const candD = (k: number, lit: boolean) => (p: Pen) => { p.poly([[34, 268], [166, 268], [150, 296], [50, 296]], "#c98a1c", 10); p.poly([[76, 120], [124, 120], [124, 268], [76, 268]], "#fff3de", 10); p.stroke([[88, 132], [88, 172]], 7, "#e6d3b4"); p.stroke([[100, 120], [100, 102]], 7, INKC); if (lit) { p.poly([[100 + 5 * k, 14], [126, 66], [116, 104], [84, 104], [74, 66]], "#d9803c", 9); p.ell(100, 82, 13, 19, "#ffe48a", 0); } };
const clothD = (p: Pen) => { p.poly([[170, 20], [300, 20], [352, 120], [430, 300], [470, 560], [390, 530], [310, 572], [230, 530], [150, 572], [80, 530], [10, 560], [50, 300], [120, 120]], "#e6d3b4", 15); for (const P of [[[210, 60], [150, 260], [120, 500]], [[260, 80], [250, 300], [270, 520]], [[300, 100], [350, 300], [380, 490]]] as P2[][]) p.stroke(P, 9, "#e6d3b4"); };
const woodArmD = (p: Pen) => { p.poly([[20, 60], [250, 44], [250, 116], [20, 108]], WOOD, 12); p.ell(258, 80, 34, 34, "#f2b27a", 11); p.poly([[276, 48], [400, 54], [400, 106], [276, 112]], WOOD, 12); p.poly([[404, 40], [500, 22], [540, 52], [520, 80], [540, 108], [500, 138], [404, 120]], WOOD, 12); p.stroke([[440, 66], [520, 58]], 7, "#6e3426"); p.stroke([[440, 94], [520, 100]], 7, "#6e3426"); };
const fanD = (p: Pen) => { const P: P2[] = [[150, 230]]; for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.12 + 0.076 * i); P.push([150 + 140 * Math.cos(a), 230 + 190 * Math.sin(a)]); } p.poly(P, "#fff3de", 11); for (let i = 1; i < 10; i += 2) { const a = Math.PI * (1.12 + 0.076 * i); p.stroke([[150, 230], [150 + 132 * Math.cos(a), 230 + 180 * Math.sin(a)]], 6, "#a01f36"); } p.ell(150, 230, 14, 14, "#c98a1c", 8); };
const crownD = (p: Pen) => { p.poly([[20, 150], [10, 40], [62, 92], [100, 14], [138, 92], [190, 40], [180, 150]], "#ffc81a", 12); for (const [x, c] of [[56, "#d9352c"], [100, "#a9d0fa"], [144, "#d9352c"]] as const) p.ell(x, 126, 11, 11, c, 5); };
const specD = (p: Pen) => { for (const x of [66, 214]) { p.ell(x, 60, 50, 44, "rgba(230,244,250,.35)", 0); p.arc(x, 60, 50, 44, 0, 360, 13, "#c98a1c"); } p.stroke([[116, 54], [164, 54]], 12, "#c98a1c"); };
const lensD = (p: Pen) => { p.stroke([[190, 190], [280, 290]], 34, INKC); p.stroke([[192, 192], [278, 288]], 20, "#6e3426"); p.ell(120, 120, 104, 104, "#c98a1c", 12); p.ell(120, 120, 78, 78, "#a9d0fa", 8); p.stroke([[80, 110], [118, 74]], 11, "#ffffff"); };
const quillD = (p: Pen) => { p.poly([[30, 290], [70, 170], [150, 40], [230, 10], [210, 110], [130, 220], [50, 276]], "#fff3de", 11); p.stroke([[24, 300], [200, 50]], 7, "#e6d3b4"); };
/** Poe's drawing: the box (empty) and a man folded into the figure on top; right = where he really was */
const planD = (k: number) => (p: Pen) => { p.poly([[14, 14], [586, 20], [580, 746], [20, 740]], "#fff3de", 15); p.poly([[90, 430], [510, 430], [510, 680], [90, 680]], "#f2b27a", 12); p.poly([[180, 424], [204, 250], [300, 206], [396, 250], [420, 424]], "#d9352c", 12); p.ell(300, 140, 62, 62, WOOD, 11); p.poly([[230, 122], [246, 56], [300, 34], [354, 56], [370, 122]], "#ffffff", 11); p.ell(278, 146, 8, 9, INKC, 0); p.ell(322, 146, 8, 9, INKC, 0); p.stroke([[276, 176], [324, 176]], 8, INKC); const mx = (y: number, s: number, e: "scared" | "happy" | "sad") => g3(p, () => { p.g.translate(300, y); p.g.scale(s, s); p.g.translate(-300, -300); p.poly([[210, 408], [390, 408], [400, 520], [200, 520]], "#2b3a78", 15); maxHead(p as never, "front", e); }); if (k < 2) mx(k ? 316 : 316, 0.58, k ? "sad" : "happy"); if (k === 1) { p.stroke([[190, 214], [410, 420]], 44, INKC); p.stroke([[410, 214], [190, 420]], 44, INKC); p.stroke([[190, 214], [410, 420]], 26, "#d9352c"); p.stroke([[410, 214], [190, 420]], 26, "#d9352c"); } if (k === 2) mx(548, 0.74, "happy"); };
const bellowD = (u: number) => (p: Pen) => { const h = 40 + 70 * u; p.poly([[40, 200 - h], [330, 200 - h * 0.4], [330, 214], [40, 200 + h]], "#6e3426", 12); for (let i = 0; i < 4; i++) p.stroke([[70 + i * 56, 200 - h * (0.86 - i * 0.12)], [70 + i * 56, 200 + h * (0.8 - i * 0.18)]], 8, "#6e3426"); p.poly([[330, 186], [420, 176], [470, 130], [470, 270], [420, 224], [330, 216]], "#c98a1c", 12); p.stroke([[40, 200 - h], [6, 190 - h]], 20, INKC); };
const bubD = (s: string) => (p: Pen) => { starP(p, 330, 200, 250, 318, 14, "#fff3de", 16); p.poly([[210, 330], [180, 432], [300, 350]], "#fff3de", 14); p.ell(330, 205, 230, 130, "#fff3de", 0); word1(p, s, 330, 208, 118, "#d9352c", "sans-serif", 440); };
const queD = (p: Pen) => { p.ell(100, 100, 88, 88, "#fff3de", 12); word1(p, "?", 100, 108, 150, "#d9352c", "sans-serif"); };
const levD = (p: Pen) => { p.stroke([[60, 380], [60, 60]], 34, INKC); p.stroke([[60, 378], [60, 62]], 20, "#a89fc0"); p.ell(60, 44, 34, 34, "#d9352c", 11); p.poly([[14, 360], [106, 360], [106, 396], [14, 396]], "#c98a1c", 9); };
const crumb = (p: Pen) => { p.poly([[90, 6], [170, 40], [176, 130], [110, 176], [24, 150], [10, 60]], "#fff3de", 9); p.stroke([[50, 70], [120, 60]], 7, "#e6d3b4"); p.stroke([[60, 104], [130, 100]], 7, "#e6d3b4"); };
const boardS = (p: Pen) => { p.poly([[60, 20], [540, 20], [590, 180], [10, 180]], "#6e3426", 13); for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { const X = (u: number, v: number): P2 => [300 + (u - 4) * (56 + v * 11), 34 + v * 33]; if ((x + y) % 2 === 0) p.poly([X(x, y), X(x + 1, y), X(x + 1, y + 1), X(x, y + 1)], "#e6d3b4", 0); } for (const [x, y, c] of [[150, 60, "#a01f36"], [250, 90, "#fff3de"], [360, 70, "#a01f36"], [430, 120, "#fff3de"]] as const) { p.poly([[x - 17, y + 30], [x + 17, y + 30], [x + 9, y - 8], [x - 9, y - 8]], c, 8); p.ell(x, y - 18, 14, 14, c, 8); } };

// ---------------- the game ----------------
const SQ = 0.09915;
const sq = (c: number, r: number, y = 1.05): V3 => [-0.3966 + SQ * (c + 0.5), y, -1.6 - 0.3966 + SQ * (r + 0.5)];
const RED = "#a01f36", IVO = "#fff3de";
type Pc = [string, string, number, number];
const PCS: Pc[] = [[RED, "k", 4, 0], [RED, "q", 3, 0], [RED, "r", 0, 0], [RED, "r", 7, 0], [RED, "b", 2, 1], [RED, "p", 0, 1], [RED, "p", 1, 2], [RED, "p", 5, 1], [RED, "p", 6, 1], [RED, "p", 4, 3], [RED, "n", 5, 2],
  [IVO, "k", 4, 7], [IVO, "r", 0, 7], [IVO, "r", 7, 7], [IVO, "n", 2, 5], [IVO, "p", 0, 6], [IVO, "p", 1, 6], [IVO, "p", 5, 6], [IVO, "p", 7, 6], [IVO, "p", 3, 4], [IVO, "q", 3, 6], [IVO, "b", 6, 5]];
const KNIGHT = 10, QUEEN = 20, BISHOP = 21, KING = 11;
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
  const ROOMK: Record<number, number> = { 1: 1, 2: 1, 5: 2, 14: 3, 15: 1, 16: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 7, 23: 7, 24: 7, 25: 7, 26: 1, 27: 3, 28: 4, 29: 4, 30: 4, 31: 5, 32: 5, 34: 6, 35: 6, 36: 6, 37: 6 }, OX = s.set === "rooms" ? TT.ROOM_X[ROOMK[id] ?? 0] : 0, O3 = (x: number, y: number, z: number) => at3(s.set, OX + x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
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
  /** Max on his seat: x, floor height of his shoes, z, size */
  const max = (x: number, y: number, z: number, sc: number, mode: Mode, lit = true) => { const f = Math.round(t * FPS), k = SU * sc; out.places.push({ key: `maxb${f}${mode}${lit}`, draw: (p) => drawBoxMax(p, f, mode, lit), x: O3(x, 0, 0)[0], y: y - (975 - SEATY) * k, z: O3(0, 0, z)[2], scale: sc, size: [1200, 2000, 2] }); return (X: number, Y: number): V3 => [O3(x, 0, 0)[0] + (X - 300) * k, y + (SEATY - Y) * k, z + 0.03]; };
  /** the peephole in the cabinet front */
  const peep = (open: number, lx: number, ly = 0, hot = false) => { const op = q(clamp01(open), 8), lid = lidAt(t, 71); if (op > 0.05) card(out, `pp${op}${q(lx, 8)}${q(ly, 6)}${lid}${hot}`, 400, 200, drawPeep(op, q(lx, 8), q(ly, 6), lid, hot), O3(0.056, 0.66, -1.03), 0.4, 0.2, { yaw: 0 }); };
  const cab = (dA = 0, dB = 0, dC = 0, kind: Kind = "cab") => { veh(kind, "", O3(0, 0, -1.6)); if (kind === "cab") { veh("doorA", "", O3(-0.7, 0.28, -1.095), -dA); veh("doorB", "", O3(-0.16, 0.28, -1.095), -dB); veh("doorC", "", O3(0.7, 0.28, -1.095), dC); } };
  const gears = (sp = 1, x = -0.48, k = 1) => { for (const [i, dx, y, z, r, n, c] of [[0, -0.06, 0.5, -1.72, 0.15, 14, "#c98a1c"], [1, 0.12, 0.7, -1.76, 0.115, 12, "#a89fc0"], [2, -0.12, 0.8, -1.84, 0.1, 10, "#d9803c"]] as const) veh("gear", `${r},${n},${c}`, O3(x + dx * k, y, z), 0, { roll: sp * t * [2.0, -2.6, 3.0][i] }); };
  /** the wooden player: body, jaw, rolling glass eyes, resting right arm, playing left arm. hand = where the grip is */
  const turk = (o: { hand?: V3; look?: [number, number]; jaw?: number; y?: number; bare?: boolean; noRest?: boolean; tilt?: number; headTilt?: number; dir?: number; bend?: number; pose?: Pose } = {}) => { const TA = { coat: "#d9352c", skin: WOOD, w: 0.1, L: 0.74 } as const; const at = O3(0, o.y ?? 0.36, -2.32), hT = o.headTilt ?? 0; P(2, o.bare ? { ...TURK, hat: null } : TURK, o.bare ? "tkb" : "tk", at, stand("neutral", { noArms: true, blink: 0, headTilt: hT }), { blob: false }); const [ex2, ey2] = o.look ?? [0, 0.1], hx = -Math.sin((hT * Math.PI) / 180) * -1; held(`eyT${q(ex2, 6)},${q(ey2, 6)}`, 360, 160, eyesD(q(ex2, 6), q(ey2, 6)), at, 0.27 * hx, 1.475, 0.03, 0.3, { rot: (-hT * Math.PI) / 180 }); const j = q(o.jaw ?? 0, 5); held(`jw${j}`, 300, 190, jawD(j), at, 0.1 * hx, 1.262, 0.025, 0.24, { rot: (-hT * Math.PI) / 180 }); if (!o.noRest) arm2(O3(-0.17, (o.y ?? 0.36) + 1.1, -2.28), O3(-0.56, 1.15, -1.9), { ...TA, dn: 0.04, dir: 1.9, t: -1 }); if (o.hand) arm2(O3(0.17, (o.y ?? 0.36) + 1.1, -2.28), up(o.hand, 0.05), { ...TA, dn: 0.05, dir: o.dir ?? 1.45, bend: o.bend, pose: o.pose ?? "wood", t: 1 }); };
  const REST: V3 = [0.5, 1.13, -1.95];
  const pcs = (skip: number[] = [], move: Record<number, V3> = {}) => PCS.forEach(([c, k, x, r], i) => { if (skip.includes(i)) return; const a = move[i] ?? sq(x, r); veh("pc", `${c},${k}`, O3(...a), k === "n" ? (c === RED ? 0.6 : -2.4) : 0); });
  /** Napoleon beside the board: hat, one hand in the coat, the other on the game */
  const nap = (hand: V3 | null, expr: Expr, fo: Partial<FrontOpts> = {}, x = 0.98, z = -1.55, y = 0.12, hat = true) => { const at = O3(x, y, z), d = x > 0 ? -1 : 1; P(1, NAP, "nap", at, stand(expr, { noArms: true, facing: d as -1 | 1, look: 0.5 * d, ...fo }), { blob: y < 0.2 }); if (hat) held("bic", 560, 230, bicD, at, 0, 1.755, 0.05, 0.74, { rot: q((-(fo.headTilt ?? 0) * Math.PI) / 180, 60) }); limb(O3(x - 0.2 * d, y + 1.1, z), O3(x + 0.02 * d, y + 0.9, z), NAP.jacket, 1, 0.1); if (hand) limb(O3(x + 0.19 * d, y + 1.1, z), hand, NAP.jacket, 1, 0.12, { dir: hand[1] < 1.6 ? 1.75 : -1.7, pose: hand[1] < 1.6 ? "fist" : "open" }); else limb(O3(x + 0.19 * d, y + 1.12, z), O3(x + 0.36 * d, y + 0.72, z), NAP.jacket, 1, 0.12); return at; };
  const HB = sq(6, 5), IL = sq(3, 2), QH = sq(3, 6), QI = sq(5, 3), NREST: V3 = [0.7, 1.16, -1.4];
  const flames = (L2: [number, number, number, number][], y0 = 0) => L2.forEach(([x, y, z, w], k) => { const n = (Math.floor(t * 9 + k * 1.7) % 4 + 4) % 4, h = w * 1.42 * (1 + 0.12 * Math.sin(t * 9 + k * 2.1)); card(out, `fl${n}`, 240, 340, flameD(n), O3(x, y0 + y + h / 2 - 0.02, z), w, h, { yaw: Math.atan2(cam.pos.x - O3(x, y, z)[0], cam.pos.z - z) }); });
  const sparks = (n: number, x: number, y: number, z: number, w: number, h: number) => { for (let k = 0; k < n; k++) { const u = (((t * (0.35 + 0.3 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; card(out, "spk", 32, 32, (p) => p.ell(16, 16, 12, 12, "#ffc81a", 0), O3(x + (hh(k, 7) - 0.5) * w + 0.2 * Math.sin(t * 2 + k), y + h * u, z + (hh(k, 8) - 0.5) * 1.2), 0.045 * (1 - 0.6 * u), 0.045 * (1 - 0.6 * u), { soft: true }); } };
  const cndl = (at: V3, w: number, lit = true) => { const k = Math.round(1.4 * Math.sin(t * 13)); fx2(`cd${lit ? k : "off"}`, 200, 310, candD(k, lit), at, w); if (lit) glowAt([at[0], at[1] + w * 0.6, at[2] + 0.05], w * 5.5); };
  const player = (x: number, y: number, z: number, sc: number, expr: Expr, fo: Partial<FrontOpts> = {}) => { P(3, PLAYER, "pl", O3(x, y, z), { mode: "sit", expr, ...fo }, { scale: sc, blob: false }); };
  switch (id) {
    case 1: { // Napoleon against the robot
      cab(); const mv = kf(t, [[0, [0.42, 1.62, -1.5]], [1.25, [0.42, 1.66, -1.5]], [1.5, HB]]), kn = kf(t, [[2.0, sq(5, 2)], [2.6, sq(3, 3)]], 0.22), th = kf(t, [[0, [0.12, 1.42, -1.85]], [1.6, REST], [1.95, up(sq(5, 2), 0.14)], [2.0, up(sq(5, 2), 0.14)], [2.6, up(sq(3, 3), 0.14)], [2.9, up(sq(3, 3), 0.3)]], t > 1.95 && t < 2.6 ? 0.22 : 0); pcs([], { [BISHOP]: mv, [KNIGHT]: kn }); turk({ hand: O3(...th), look: [0.55 * Math.sin(t * 2.4), 0.5], headTilt: q(4 * Math.sin(t * 2.2), 4) }); nap(O3(...up(t < 1.7 ? mv : kf(t, [[1.7, HB], [2.2, NREST]]), 0.17)), ex<Expr>(t, [0, "stern"], [1.5, "proud"], [2.6, "shock"]), { headTilt: ht(0, 5, 4) }); motes(8, O3(0.4, 1.9, -1.0)[0], 1.9, -1.0, 2.4); break; }
    case 2: { // he cheated
      cab(); const mv = kf(t, [[4.25, HB], [4.95, IL]], 0.03); pcs([], { [BISHOP]: mv, [KNIGHT]: sq(3, 3) }); turk({ hand: O3(...REST), look: [-0.8, 0] }); nap(O3(...up(kf(t, [[3.9, NREST], [4.2, HB], [4.25, HB], [4.95, IL], [5.3, IL]]), 0.17)), ex<Expr>(t, [0, "neutral"], [4.05, "smile"]), { look: q(0.9 * Math.sin(t * 6), 5), facing: 0, headTilt: q(9 * Math.sin(t * 6), 3) }); break; }
    case 3: { // the robot was called the Turk
      cab(); pcs(); turk({ hand: O3(...kf(t, [[5.4, REST], [5.75, [0.42, 1.62, -1.95]], [7.1, [0.42, 1.6, -1.95]]])), dir: t > 5.6 ? -1.4 + 0.25 * Math.sin(t * 9) : 1.45, pose: t > 5.6 ? "open" : "wood", bend: t > 5.6 ? -1 : undefined, look: [q(Math.sin(t * 3), 6), -0.1], headTilt: q(6 * Math.sin(t * 2.6), 4) }); motes(10, 0, 1.9, -1.2, 2.0); break; }
    case 4: { // a wooden man behind a big box
      cab(); pcs(); turk({ hand: O3(...REST), look: [q(0.8 * Math.sin(t * 2), 6), 0.2] }); peep(glide01((t - 9.25) / 0.14) * (1 - glide01((t - 10.36) / 0.08)), t < 9.65 ? 0.9 : t < 10.05 ? -0.9 : 0); P(20, NOBLE(0), "nb0", O3(-1.02, 0, -1.7), stand(ex<Expr>(t, [0, "neutral"], [8.6, "shock"]), { facing: 1, look: 0.6, wave: t > 8.6 ? wv(1, 9) : undefined, headTilt: ht(1) })); P(21, DAME(0), "dm0", O3(1.02, 0, -1.7), stand(ex<Expr>(t, [0, "smile"], [9.0, "shock"]), { facing: -1, look: -0.6, wave: wv(2, 5), headTilt: ht(2) })); break; }
    case 5: { // Kempelen builds it
      table(O3(0, 0, -1.25), "2.3,0.86,0.86,#a4532c,#6e3426"); P(2, { ...TURK, hat: null, sash: undefined, jacket: "#f2b27a", pants: "#f2b27a" }, "tkw", O3(0.62, 0.16, -2.1), stand("neutral", { noArms: true, blink: 0 }), { blob: false }); { const a = O3(0.62, 0.16, -2.1); held("eyT0,0", 360, 160, eyesD(0, 0), a, 0, 1.475, 0.03, 0.3); held("jw0", 300, 190, jawD(0), a, 0, 1.262, 0.025, 0.24); } const st = (((t - 10.6) * 2.1) % 1 + 1) % 1, k = st < 0.72 ? 1 - smooth(st / 0.72) : smooth((st - 0.72) / 0.28); P(4, KEMP, "kmp", O3(-0.46, 0.1, -1.95), stand(ex<Expr>(t, [0, "stern"], [12.4, "grin"]), { prop: ["hammer", q(k, 10)], headTilt: ht(0, 4, 6), look: 0.3 })); card(out, "wda", 560, 160, woodArmD, O3(0.12, 0.98 + (st > 0.96 || st < 0.06 ? 0.02 : 0), -1.0), 0.92, 0.263, { rot: 0.04 }); { const u = st < 0.4 ? st / 0.4 : 2; if (u < 1) for (let i = 0; i < 5; i++) { const a = 0.4 + i * 0.55; card(out, "star", 160, 160, starD, O3(0.06 + 0.34 * u * Math.cos(a), 1.08 + 0.34 * u * Math.sin(a), -0.92), 0.13 * (1 - u), 0.13 * (1 - u), { rot: a }); } } veh("gear", "0.2,14,#c98a1c", O3(-0.86, 1.06, -1.1), 0.3, { roll: 0.2 }); cndl(O3(0.86, 1.05, -1.05), 0.2); motes(8, O3(0, 1.8, -1)[0], 1.8, -1, 2.4); break; }
    case 6: { // to amaze the empress
      cab(); pcs(); const u = clamp01((t - 13.75) / 0.6); turk({ hand: O3(...REST), look: [u >= 1 ? 0.7 : 0, 0] }); if (u < 1) { const s3 = 1 - 0.35 * u; card(out, "clo", 480, 590, clothD, O3(-1.5 * u * u, 1.5 + 1.3 * Math.sin(u * 2.0), -1.95 + 0.5 * u), 1.35 * s3, 1.66 * s3, { rot: 1.0 * u }); } const ka = O3(-0.92, 0, -1.3); P(4, KEMP, "kmp", ka, stand("grin", { facing: 1, look: 0.4, noArms: true, headTilt: ht(0, 6, 5) })); limb(up(ka, 1.12).map((v, i) => v + (i === 0 ? 0.17 : 0)) as V3, u < 1 ? O3(lerp(-0.5, -1.0, u), lerp(1.35, 1.75, u), -1.3) : O3(-0.45, 1.5 + 0.06 * Math.sin(t * 7), -1.3), KEMP.jacket, 1); limb(up(ka, 1.12).map((v, i) => v - (i === 0 ? 0.17 : 0)) as V3, O3(-1.16, 0.72, -1.3), KEMP.jacket, 1); const ea = O3(0.84, 0.1, -1.3); P(5, EMP, "emp", ea, stand(ex<Expr>(t, [0, "neutral"], [13.95, "shock"], [14.6, "grin"]), { facing: -1, look: -0.5, wave: q(0.35 + 0.05 * Math.sin(t * 9), 20), headTilt: ht(3, 5, 5) })); held("crn", 200, 164, crownD, ea, 0, 1.83, 0.06, 0.26); tool("fan", 300, 250, fanD, ea, 0.34, q(0.3 * Math.sin(t * 10), 10), 150, 230, 0.36, 1.18); break; }
    case 7: case 8: case 9: { // the doors, one by one; gears, cogs; nobody inside
      const op = (t0: number) => { const u = clamp01((t - t0) / 0.32); return 2.0 * (u < 1 ? 1.12 * smooth(u) : 1 + 0.12 * Math.exp(-(t - t0 - 0.32) * 7)); }, D = TT.T_DOORS; const a = id === 7 ? op(D[0]) : 2.0, b2 = id === 7 ? op(D[1]) : 2.0, c2 = id === 7 ? op(D[2]) : 2.0; cab(a, b2, c2); gears(id === 8 ? 1.5 : 1); glowAt(O3(-0.48, 0.62, -2.0), id === 8 ? 1.1 : 0.8); pcs(); turk({ hand: O3(...REST), look: [0, 0.7] });
      if (id === 7) { const ka = O3(-1.02, 0, -1.35); P(4, KEMP, "kmp", ka, stand("grin", { facing: 1, look: 0.7, wave: wv(0, 7), headTilt: ht(0, 6, 5) }));  }
      if (id === 9) { cndl(O3(0.27, 0.45, -1.75), 0.16); const lean = q(5 + 3 * Math.sin(t * 4), 3); P(20, NOBLE(1), "nb1", O3(-0.72, -0.3, -0.8), stand(ex<Expr>(t, [0, "neutral"], [19.8, "shock"]), { facing: 1, look: 0.8, headTilt: lean, prop: "hug" }));  }
      break; }
    case 10: { // the key
      cab(); pcs(); turk({ hand: O3(...REST), look: [0.8, 0.2], headTilt: q(3 * Math.sin(t * 16), 3) }); const an = -t * 7; veh("key", "", O3(0.79, 0.66, -1.42), 0, { pitch: an, s: 1.5 }); const ka = O3(1.62, 0.02, -2.0), hx = O3(1.36, 0.66 + 0.13 * Math.cos(an), -1.4 + 0.13 * Math.sin(an)); P(4, KEMP, "kmp", ka, stand(ex<Expr>(t, [0, "smile"], [22.0, "grin"]), { facing: -1, look: -0.6, noArms: true, tilt: q(-3 + 3 * Math.cos(an), 3), headTilt: ht(0, 5, 14) })); limb([ka[0] - 0.17, ka[1] + 1.1, ka[2]], hx, KEMP.jacket, 1, 0.42, { dir: -2.6 }); limb([ka[0] + 0.17, ka[1] + 1.1, ka[2]], [ka[0] + 0.28, ka[1] + 0.72, ka[2]], KEMP.jacket, 1); gears(1); break; }
    case 11: { // it rolled its eyes
      cab(); pcs(); const a = (t - 23.0) * 9; turk({ hand: O3(...REST), look: t < 23.1 ? [0, 0] : [q(Math.sin(a), 6), q(-Math.cos(a), 6)], headTilt: q(4 * Math.sin(t * 3), 4) }); break; }
    case 12: { // reached out and moved
      cab(); const a = sq(5, 2), b2 = sq(3, 3), kn = kf(t, [[24.75, a], [25.2, b2]], 0.24), th = kf(t, [[24.05, REST], [24.6, up(a, 0.14)], [24.75, up(a, 0.14)], [25.2, up(b2, 0.14)], [25.4, up(b2, 0.14)], [25.95, up(b2, 0.4)]], t > 24.75 && t < 25.2 ? 0.24 : 0); pcs([], { [KNIGHT]: kn }); turk({ hand: O3(...th), look: [0, 0.8], headTilt: q(5 * Math.sin(t * 2), 3) }); if (t > 25.2 && t < 25.5) { const u = (t - 25.2) / 0.3; for (let i = 0; i < 5; i++) { const g2 = i * 1.25; card(out, "star", 160, 160, starD, O3(b2[0] + 0.16 * u * Math.cos(g2), 1.1 + 0.12 * u * Math.abs(Math.sin(g2)), b2[2] + 0.12), 0.07 * (1 - u), 0.07 * (1 - u)); } } break; }
    case 13: { // and it won, almost every time
      cab(); const L3: [number, Outfit, string][] = [[25.9, NOBLE(0), "nb0"], [26.85, DAME(2), "dm2"], [27.35, NOBLE(3), "nb3"]], i = t < 26.85 ? 0 : t < 27.35 ? 1 : 2, [t0, o, k] = L3[i], hit = i === 0 ? 26.38 : t0 + 0.16, u = i === 0 ? 1 : glide01((t - t0) / 0.16); const kg = sq(4, 7), fall = clamp01((t - hit) / 0.16); pcs([KING], { [KNIGHT]: sq(3, 3) }); veh("pc", `${IVO},k`, O3(kg[0], kg[1] + 0.03 * fall, kg[2]), 0, { roll: -1.5 * fall * fall }); const th = kf(t, [[hit - 0.2, up(kg, 0.32)], [hit, up(kg, 0.2)], [hit + 0.4, up(kg, 0.36)]]); turk({ hand: O3(...th), look: [0.8, 0.1] }); const x = lerp(1.9, 1.06, u); P(20 + i, o, k, O3(x, 0.02 + bobY(i, 12, 0.03), -1.5), stand(t > hit ? (i === 1 ? "cry" : "shock") : "nervous", { facing: -1, look: -0.5, wave: t > hit ? wv(i, 14) : undefined, headTilt: ht(i, 9, 12) })); if (i > 0) P(20, NOBLE(0), "nb0", O3(-1.05, 0, -1.7), stand("sad", { facing: 1, headTilt: ht(5, 4, 3) })); break; }
    case 14: { // Benjamin Franklin
      cab(); const kg = sq(4, 7), hit = 28.55, fall = clamp01((t - hit) / 0.16); pcs([KING], { [KNIGHT]: sq(3, 3) }); veh("pc", `${IVO},k`, O3(kg[0], kg[1] + 0.03 * fall, kg[2]), 0, { roll: -1.5 * fall * fall }); turk({ hand: O3(...kf(t, [[28.2, REST], [28.5, up(kg, 0.2)], [28.75, up(kg, 0.18)], [29.2, up(kg, 0.4)]])), look: [0.8, t > 28.7 ? -0.3 : 0.3], headTilt: t > 28.9 ? 5 : 0 }); const a = O3(1.02, 0.02, -1.5); P(6, BEN, "ben", a, stand(ex<Expr>(t, [0, "smile"], [28.6, "shock"], [29.5, "nervous"]), { facing: -1, look: -0.4, wave: t > 28.6 ? wv(2, 13) : 0.5, headTilt: ht(1, 7, 7) })); held("spc", 280, 120, specD, a, -0.015, 1.415, 0.05, 0.31); if (t > 29.3) sweat(a, 3); break; }
    case 15: { // an illegal move
      cab(); const mv = kf(t, [[TT.T_ILL1, HB], [TT.T_ILL1 + 0.8, IL]], 0.2); pcs([], { [BISHOP]: mv }); turk({ hand: O3(...REST), look: [t > 32.4 ? 0.2 : 0.8, t > 32.4 ? 0.9 : 0] }); const h = kf(t, [[30.6, NREST], [31.3, up(HB, 0.17)], [TT.T_ILL1, up(HB, 0.17)], [TT.T_ILL1 + 0.8, up(IL, 0.17)], [33.0, NREST]], t > TT.T_ILL1 && t < TT.T_ILL1 + 0.8 ? 0.2 : 0); nap(O3(...h), ex<Expr>(t, [0, "proud"], [31.6, "smile"], [32.5, "grin"]), { headTilt: ht(0, 5, 5) }, lerp(1.3, 0.98, glide01((t - 30.05) / 0.5))); break; }
    case 16: { // politely put it back
      cab(); const mv = kf(t, [[34.0, IL], [34.75, HB]], 0.24); pcs([], { [BISHOP]: mv }); const th = kf(t, [[33.3, REST], [33.85, up(IL, 0.15)], [34.0, up(IL, 0.15)], [34.75, up(HB, 0.15)], [34.95, up(HB, 0.15)], [35.4, REST]], t > 34 && t < 34.75 ? 0.24 : 0); turk({ hand: O3(...th), look: [t > 34.8 ? 0.9 : 0.4, t > 34.8 ? -0.1 : 0.8], headTilt: t > 34.8 ? 6 : 0 }); nap(O3(...NREST), ex<Expr>(t, [0, "grin"], [34.1, "shock"], [34.9, "nervous"]), { headTilt: ht(0, 5, 6) }); break; }
    case 17: { // again; it took the piece away
      cab(); const away: V3 = [-0.62, 1.52, -1.75]; const mv = t < 36.8 ? kf(t, [[TT.T_ILL2, HB], [TT.T_ILL2 + 0.55, IL]], 0.2) : kf(t, [[TT.T_TAKE, IL], [TT.T_TAKE + 0.65, away]], 0.16); pcs([], { [BISHOP]: mv }); const h = kf(t, [[35.5, up(HB, 0.17)], [TT.T_ILL2, up(HB, 0.17)], [TT.T_ILL2 + 0.55, up(IL, 0.17)], [36.6, NREST]], t > TT.T_ILL2 && t < TT.T_ILL2 + 0.55 ? 0.2 : 0); nap(O3(...h), ex<Expr>(t, [0, "grin"], [37.15, "shock"], [37.9, "stern"]), { headTilt: ht(0, 6, 8) }); const th = kf(t, [[36.3, REST], [36.9, up(IL, 0.15)], [TT.T_TAKE, up(IL, 0.15)], [TT.T_TAKE + 0.65, up(away, 0.15)]], t > TT.T_TAKE && t < TT.T_TAKE + 0.65 ? 0.16 : 0); turk({ hand: O3(...th), noRest: true, look: [t > 37.5 ? 0.9 : 0.3, t > 37.5 ? 0 : 0.8], headTilt: t > 37.6 ? -5 : 0 }); break; }
    case 18: { // a third time
      cab(); const mv = kf(t, [[TT.T_ILL3, QH], [TT.T_ILL3 + 0.62, QI]], 0.26); pcs([BISHOP], { [QUEEN]: mv }); turk({ hand: O3(...REST), look: [0.9, 0] }); const h = kf(t, [[38.6, NREST], [38.9, up(QH, 0.2)], [TT.T_ILL3, up(QH, 0.2)], [TT.T_ILL3 + 0.62, up(QI, 0.2)], [40.2, up(QI, 0.2)]], t > TT.T_ILL3 && t < TT.T_ILL3 + 0.62 ? 0.26 : 0); nap(O3(...h), ex<Expr>(t, [0, "angry"], [39.6, "proud"]), { facing: 0, look: q(-0.4 + 0.2 * Math.sin(t * 5), 5), headTilt: ht(0, 4, 7) }); break; }
    case 19: { // swept onto the floor
      cab(); const T0 = TT.T_SWEEP, hx = (tt: number) => lerp(-0.62, 0.74, smooth((tt - T0) / 0.36)); PCS.forEach(([c, k, cx, r], i) => { if (i === BISHOP) return; const a = i === QUEEN ? QI : sq(cx, r), t0 = T0 + 0.36 * (0.18 + 0.64 * clamp01((a[0] + 0.45) / 0.95)), u = t - t0; if (u <= 0) { veh("pc", `${c},${k}`, O3(...a), 0); return; } const vx = 0.5 + 1.3 * hh(i, 1), vy = 1.5 + 1.9 * hh(i, 2), vz = 0.7 + 1.5 * hh(i, 3), G2 = 5.2, tf = (vy + Math.sqrt(vy * vy + 2 * G2 * (a[1] - 0.05))) / G2, w = Math.min(u, tf), after = Math.max(0, u - tf), hop = after > 0 && after < 0.4 ? 0.14 * Math.sin((after / 0.4) * Math.PI) : 0, slide = 0.22 * (1 - Math.exp(-after * 4)); const sp = 5 + 6 * hh(i, 4), lie = 1.57 + 3.1416 * Math.round((w * sp - 1.57) / 3.1416); veh("pc", `${c},${k}`, O3(a[0] + vx * w + slide, Math.max(0.05, a[1] + vy * w - (G2 / 2) * w * w) + hop, a[2] + vz * w + slide * 0.6), hh(i, 5) * 6, { pitch: after > 0 ? lie : w * sp }); }); const th: V3 = t < T0 ? kf(t, [[40.15, REST], [40.6, [-0.5, 1.22, -1.6]], [T0, [-0.62, 1.17, -1.55]]], 0.2) : [hx(t), 1.17 + 0.1 * smooth((t - T0 - 0.3) / 0.4), -1.55]; turk({ hand: O3(...th), look: [t < T0 ? -0.6 : 0.9, t < T0 ? 0.5 : -0.1], headTilt: q(lerp(-7, 8, smooth((t - T0) / 0.36)), 2), noRest: true }); for (let i = 0; i < 3; i++) if (t > T0 + 0.04 * i && t < T0 + 0.42) card(out, "swp", 400, 60, (p) => p.poly([[6, 30], [330, 8], [394, 30], [330, 52]], "#fff3de", 0), O3(hx(t) - 0.5, 1.2 + 0.1 * i, -1.4 + 0.06 * i), 0.62, 0.05); const hu = Math.max(0, t - T0 - 0.35); nap(t < T0 + 0.25 ? O3(...up(QI, 0.2)) : O3(0.62, 1.75 + 0.06 * Math.sin(t * 15), -1.5), ex<Expr>(t, [0, "proud"], [T0 + 0.15, "shock"]), { headTilt: ht(0, 7, 10), tilt: t > T0 + 0.3 ? 5 : 0 }, lerp(0.98, 1.1, smooth((t - T0 - 0.2) / 0.3)), -1.55, 0.12, hu <= 0); if (hu > 0) { const v = Math.min(hu, 1.25); card(out, "bic", 560, 230, bicD, O3(1.1 + 0.05 * v, Math.max(0.15, 1.87 + 2.3 * v - 3.0 * v * v), -1.5 + 0.55 * v), 0.74, 0.304, { rot: -4.2 * v }); } break; }
    case 20: { // how could a machine know?
      cab(); PCS.forEach(([c, k], i) => { if (i === BISHOP) return; const s2 = hh(i, 1), z = -0.9 + 1.3 * hh(i, 3); veh("pc", `${c},${k}`, O3(-0.9 + 2.3 * s2, 0.045, z), hh(i, 5) * 6, { pitch: 1.57 }); }); turk({ hand: O3(...REST), look: [t > 46.6 ? 0 : q(-0.9 * Math.cos((t - 43.2) * 1.2), 6), t > 46.6 ? 0 : 0.7] }); peep(glide01((t - 43.5) / 0.15) * (1 - glide01((t - 45.75) / 0.07)), t < 44.3 ? -0.7 : 0.95, t < 44.3 ? 0.3 : -0.35, t > 45.2); const u = glide01((t - 43.3) / 2.6), x = lerp(1.12, 0.86, u), dip = -0.32 * glide01((t - 44.1) / 0.6); const at = nap(O3(x - 0.42, 0.98 + dip * 0.6 + 0.04 * Math.sin(t * 6), -0.8), ex<Expr>(t, [0, "stern"], [44.2, "neutral"], [45.7, "angry"]), { headTilt: q(-7 + 4 * Math.sin(t * 3), 3), look: -0.8 }, x, -0.85, dip); void at; card(out, "lens", 300, 310, lensD, O3(x - 0.5, 1.07 + dip * 0.6 + 0.04 * Math.sin(t * 6), -0.72), 0.36, 0.372); break; }
    case 21: { // the man inside could
      const op = (t0: number) => { const u = clamp01((t - t0) / 0.24); return 2.1 * (u < 1 ? 1.15 * smooth(u) : 1 + 0.15 * Math.exp(-(t - t0 - 0.24) * 7)); }; cab(0, op(TT.T_MAN), op(TT.T_MAN + 0.04)); turk({ hand: O3(...REST), look: [0, 0.9] }); if (t > 47.2) max(0.27, 0.3, -1.74, 0.47, "bare"); if (t > TT.T_MAN) { cndl(O3(0.52, 0.4, -1.62), 0.1); glowAt(O3(0.27, 0.6, -1.95), 1.0); } break; }
    case 22: case 23: case 24: case 25: { // inside the box
      const op = (t0: number, t1: number) => 1.75 * glide01((t - t0) / 0.3) * (1 - glide01((t - t1) / 0.25)), oL = id === 23 ? op(52.25, 53.85) : 0, oR = id === 23 ? op(54.0, 54.95) : 0; veh("idoor", "L", O3(-1.55, 0.32, -2.42), oL); veh("idoor", "R", O3(0.45 + 1.1, 0.32, -2.42), -oR);
      const x = id === 23 ? TT.slideX(t) : 0, sx = id === 23 ? TT.slideDir(t) : 0, lit = id !== 24 || t > TT.T_LIT, f0 = Math.round(t * FPS);
      veh("seat", "", O3(x, 0, -0.65), 0, { s: 1.4 }); if (id !== 23) for (const [i, gx, y, r, n, c] of [[0, -1.12, 0.62, 0.4, 14, "#ffc81a"], [1, -1.3, 1.33, 0.3, 12, "#a89fc0"], [2, 1.2, 0.72, 0.36, 14, "#d9803c"], [3, 1.24, 1.42, 0.3, 12, "#ffc81a"]] as const) veh("gear", `${r},${n},${c}`, O3(gx, y, -2.2), 0, { roll: t * [1.2, -1.8, 1.4, -1.8][i] });
      const pt = max(x, 0.42, -0.6, 1.42, "sit", lit), ct = candleTop(f0); const bk = (v: V3): V3 => [v[0], v[1], v[2] - 0.12]; if (lit) glowAt(bk(pt(ct[0], ct[1] - 20)), 1.7); else if (t > 56.13) glowAt(bk(pt(414, 402)), 0.7);
      if (id === 23) { for (const [o2, sd] of [[oL, -1], [oR, 1]] as const) if (o2 > 0.15) { const a = q(0.5 * clamp01(o2 / 1.4), 8); card(out, `shf${a}`, 200, 300, (p) => { const gr = p.g.createLinearGradient(0, 0, 0, 300); gr.addColorStop(0, `rgba(255,236,180,${a})`); gr.addColorStop(1, "rgba(255,226,160,0)"); p.g.fillStyle = gr; p.g.beginPath(); p.g.moveTo(40, 0); p.g.lineTo(160, 0); p.g.lineTo(200, 300); p.g.lineTo(0, 300); p.g.fill(); }, O3(sd * 1.0, 0.95, -1.9), 1.2, 1.9, { soft: true }); P(20 + (sd > 0 ? 1 : 0), sd > 0 ? DAME(1) : NOBLE(1), sd > 0 ? "dm1" : "nb1", O3(sd * 1.0, -0.22, -3.1), stand("neutral", { facing: (-sd) as -1 | 1, look: q(0.8 * Math.sin(t * 7), 3), headTilt: ht(3, 7, 7) }), { blob: false }); } if (sx) trail(4, O3(x - sx * 0.4, 0.05, -0.5), -0.5 * sx, 0.35, "226,196,160", 0.1, 0.4); }
      // magnets on threads under every man on the board; three of them move when a piece moves
      if (id !== 23) { const M: [number, number, number][] = [[-1.2, -1.9, 0], [-0.8, -1.3, 0], [-0.4, -1.8, 0], [0.0, -1.35, 1], [0.4, -1.85, 0], [0.82, -1.4, 2], [1.2, -1.9, 0], [-1.2, -0.7, 0], [-0.62, -0.5, 3], [0.7, -0.55, 0], [1.22, -0.8, 0]]; M.forEach(([mx, mz, k], i) => { const ts = [0, 58.15, 58.75, 59.3][k], u = k ? t - ts : -1, dx = k ? 0.4 * glide01(u / 0.3) * (k === 2 ? -1 : 1) : 0, sw = 0.012 * Math.sin(t * 5 + i), dr = k && u > 0 ? 0.16 * Math.abs(Math.sin(u * 9)) * Math.exp(-u * 4) : 0, y = 2.2 - dr - (i % 3 === 0 ? 0.0 : 0.02); veh("magnet", k ? "#d9352c" : "", O3(mx + dx + sw, y, mz)); if (k && u > 0 && u < 0.35) card(out, "star", 160, 160, starD, O3(mx + dx, 2.12, mz + 0.05), 0.22 * (1 - u / 0.35), 0.22 * (1 - u / 0.35), { rot: u * 4 }); }); }
      if (id === 24 && t < TT.T_LIT + 0.15) { const a = q(0.5 * (1 - clamp01((t - TT.T_LIT) / 0.15)) * clamp01((t - 55.0) / 0.2), 20); if (a > 0) { const [n] = eye(O3(0.02, 1.15, -0.9)); card(out, `drk${a}`, 16, 16, (p) => { p.g.fillStyle = `rgba(14,8,20,${a})`; p.g.fillRect(0, 0, 16, 16); }, [cam.pos.x + n[0] * 0.75, cam.pos.y + n[1] * 0.75, cam.pos.z + n[2] * 0.75], 1.6, 1.8, { soft: true }); } } break; }
    case 26: { // levers worked the wooden arm
      cab(0, 0, 0, "cut"); const sw = 0.5 - 0.5 * Math.cos((t - 59.8) * 5.2), a = sq(5, 2), b2 = sq(2, 4), th = kf(t, [[59.8, REST], [60.2, up(a, 0.15)], [60.45, up(a, 0.15)], [61.0, up(b2, 0.15)], [61.3, up(b2, 0.15)], [61.9, up(b2, 0.45)]], t > 60.45 && t < 61 ? 0.22 : 0); pcs([], { [KNIGHT]: kf(t, [[60.45, a], [61.0, b2]], 0.22) }); turk({ hand: O3(...th), look: [0, 0.8], headTilt: q(4 * Math.sin(t * 3), 3) }); gears(1.6, -0.52); glowAt(O3(0.1, 0.6, -1.98), 1.4); max(0.16, 0.29, -1.42, 0.44, "lever"); cndl(O3(0.56, 0.4, -1.6), 0.1); break; }
    case 27: { // people guessed for decades
      cab(2.0, 0, 0); gears(); pcs(); turk({ hand: O3(...REST), look: [q(0.9 * Math.sin(t * 5), 6), 0] }); peep(glide01((t - 61.9) / 0.12), t < 62.35 ? -0.95 : t < 62.8 ? 0.95 : 0); P(30, GENT(0), "gt0", O3(-0.96, 0, -1.5), stand(ex<Expr>(t, [0, "stern"], [62.5, "shock"]), { facing: 1, look: 0.7, wave: wv(0, 9), headTilt: ht(0, 7, 6) })); P(31, LADY(1), "ld1", O3(0.9, 0, -1.6), stand("nervous", { facing: -1, look: -0.7, wave: wv(2, 8), headTilt: ht(1, 7, 6) })); popF("que", 200, 200, queD, O3(-0.8, 2.42, -1.4), 0.36, 62.1, { rot: 0.1 * Math.sin(t * 5) }); popF("que", 200, 200, queD, O3(0.82, 2.46, -1.4), 0.4, 62.45, { rot: -0.1 * Math.sin(t * 5) }); break; }
    case 28: { // Poe wrote a whole essay
      table(O3(0, 0, -1.15), "2.2,0.8,0.84,#6e3426,#6e3426,front"); const w = t * 7, hx = -0.16 + 0.12 * Math.sin(w) + 0.05 * Math.sin(w * 2.7), at = O3(0, 0.16, -1.85); P(7, POE, "poe", at, stand(ex<Expr>(t, [0, "stern"], [64.9, "proud"]), { noArms: true, look: -0.1, headTilt: ht(0, 5, 3) })); for (const [i, x, r] of [[0, -0.2, 0.06], [1, 0.42, -0.1]] as const) card(out, "pap" + i, 320, 120, (p) => { p.poly([[40, 10], [290, 10], [314, 110], [8, 110]], "#fff3de", 9); for (let k = 0; k < 4; k++) p.stroke([[50 - k * 6, 30 + k * 19], [250 + k * 6 - (k === 3 ? 90 : 0), 30 + k * 19]], 6, "#a89fc0"); }, O3(x, 0.9, -0.85), 0.5, 0.19, { rot: r }); const h = O3(hx, 0.98 + 0.02 * Math.sin(w * 3), -0.8); limb([at[0] - 0.17, at[1] + 1.1, at[2]], h, POE.jacket, 1); limb([at[0] + 0.17, at[1] + 1.1, at[2]], O3(0.42, 0.96, -0.9), POE.jacket, 1); card(out, "qul", 250, 310, quillD, [h[0] + 0.12, h[1] + 0.13, h[2] + 0.04], 0.27, 0.335, { rot: q(0.16 * Math.sin(w), 12) }); cndl(O3(0.78, 1.08, -0.95), 0.22); for (let k = 0; k < 4; k++) { const t0 = 63.6 + 0.42 * k, u = clamp01((t - t0) / 0.6); if (u > 0) card(out, "crm", 186, 184, crumb, O3(lerp(k % 2 ? 0.45 : -0.45, [-0.78, 0.66, -0.62, 0.86][k], u), Math.max(0.9, lerp(1.0, 0.9, u) + 0.25 * Math.sin(Math.PI * u)) - 0, -0.8 + 0.02 * k), 0.17, 0.168, { rot: u * 6 }); } break; }
    case 29: { // he was sure there was a man inside
      const at = O3(-0.12, 0.16, -1.6); P(7, POE, "poe", at, stand(ex<Expr>(t, [0, "proud"], [66.5, "grin"]), { noArms: true, headTilt: ht(0, 6, 4), look: 0.4 })); const px = 0.38, py = 1.2 + 0.02 * Math.sin(t * 5); card(out, "pln0", 600, 760, planD(0), O3(px, py + 0.12, -1.3), 0.5, 0.633, { rot: 0.05 * Math.sin(t * 3) - 0.05 }); limb([at[0] + 0.17, at[1] + 1.1, at[2]], O3(px - 0.2, py - 0.1, -1.26), POE.jacket, 1); limb([at[0] - 0.17, at[1] + 1.1, at[2]], O3(lerp(-0.35, 0.22, glide01((t - 66.0) / 0.5)), lerp(0.95, py + 0.1 + 0.03 * Math.sin(t * 14), glide01((t - 66.0) / 0.5)), -1.2), POE.jacket, 1); break; }
    case 30: { // the wrong place
      const k = t < TT.T_WRONG - 0.03 ? 0 : t < 68.55 ? 1 : 2, v = t > TT.T_WRONG ? 1 + 0.08 * Math.max(0, 1 - (t - TT.T_WRONG) / 0.15) : 1; card(out, `pln${k}`, 600, 760, planD(k), O3(0.28, 2.05, -3.1), 1.5 * v, 1.9 * v); P(7, POE, "poe", O3(-0.55, 0.1, -2.3), stand(ex<Expr>(t, [0, "proud"], [68.05, "shock"], [68.5, "sad"]), { facing: 1, look: 0.6, wave: t < 68 ? 0.93 : undefined, headTilt: ht(0, 5, 5) })); break; }
    case 31: { // a voice
      cab(0, 0, 0, "cut"); pcs(); const u = 0.5 + 0.5 * Math.sin(t * 8); turk({ hand: O3(...REST), look: [q(0.7 * Math.sin(t * 3), 6), 0.4], jaw: t > 70.7 ? 0.7 * clamp01(Math.sin(t * 8)) : 0, headTilt: q(4 * Math.sin(t * 4), 3) }); const a = O3(1.02, 0.02, -1.45); P(8, SHOW, "shw", a, stand(ex<Expr>(t, [0, "smile"], [70.7, "grin"]), { noArms: true, facing: -1, look: -0.5, headTilt: ht(0, 6, 6) })); void u; max(0.16, 0.29, -1.42, 0.44, "bellows"); gears(1.2, -0.52); glowAt(O3(0.1, 0.6, -1.98), 1.4); cndl(O3(0.58, 0.4, -1.6), 0.1); limb([a[0] - 0.19, a[1] + 1.1, a[2]], O3(0.62, 1.62 + 0.07 * Math.sin(t * 8), -1.25), SHOW.jacket, 1, 0.12, { pose: "open", dir: -2.2 }); limb([a[0] + 0.19, a[1] + 1.1, a[2]], [a[0] + 0.24, a[1] + 0.72, a[2]], SHOW.jacket, 1); break; }
    case 32: { // Echec. Check.
      cab(); pcs(); const j = (t0: number) => (t > t0 && t < t0 + 0.55 ? Math.abs(Math.sin((t - t0) * 9)) : 0), jw = Math.max(j(TT.T_ECHEC), j(73.58)); turk({ hand: O3(...kf(t, [[72.6, REST], [72.85, [0.42, 1.62, -1.95]], [74.4, [0.42, 1.6, -1.95]]])), dir: t > 72.7 ? -1.4 : 1.45, pose: t > 72.7 ? "open" : "wood", bend: t > 72.7 ? -1 : undefined, look: [0, t > 73.5 ? -0.3 : 0.1], jaw: jw, headTilt: q(6 * Math.sin(t * 6), 3) }); if (t < 73.52) popF("bub0", 660, 440, bubD("ÉCHEC!"), O3(0.06, 2.56, -2.1), 0.8, TT.T_ECHEC, { rot: 0.05 * Math.sin(t * 9) }); else popF("bub1", 660, 440, bubD("CHECK!"), O3(0.06, 2.56, -2.1), 0.8, 73.55, { rot: -0.05 * Math.sin(t * 9) }); break; }
    case 33: { // fire at the museum
      flames([[-4.4, 8.2, -9.6, 1.7], [-1.5, 8.4, -9.6, 1.9], [1.5, 8.2, -9.6, 1.8], [4.4, 8.5, -9.6, 1.8], [-4.4, 4.9, -9.6, 1.4], [1.5, 4.9, -9.6, 1.5], [4.4, 4.8, -9.6, 1.3]]); flames([[-5, 10.6, -11, 3.4], [-2.8, 10.7, -12, 4.4], [-0.4, 10.6, -11.4, 5.0], [2.2, 10.6, -12, 4.6], [4.6, 10.6, -11, 3.6]]); smoke("mus", O3(-2.4, 14.5, -13), 12, 3.2, 5.5, 12, 6, 0, "92,74,86", 0.85); smoke("mus2", O3(2.6, 14.2, -13), 12, 3.0, 5.0, 12, 7, 0, "120,84,84", 0.8); sparks(26, 0, 9, -9, 14, 11); const px = 1.7; veh("pump", "", O3(px, 0, -3.2)); [[-0.9, 0], [0.9, 1]].forEach(([dx, k]) => P(40 + k, FIREM(k), `fm${k}`, O3(px + dx, 0.75 + 0.18 * Math.sin(t * 7 + k * 3.14), -3.75), stand("stern", { wave: wv(k, 7), headTilt: ht(k, 6, 7) }), { blob: false })); for (let k = 0; k < 9; k++) { const u = (((t * 1.6 + k / 9) % 1) + 1) % 1; card(out, "wtr", 60, 60, (p) => p.ell(30, 30, 22, 22, "#a9d0fa", 7), O3(lerp(px, 0.2, u), 2.2 + 4.2 * Math.sin(u * 1.7), lerp(-3.2, -9.4, u)), 0.3 + 0.3 * u, 0.3 + 0.3 * u); } for (const [k, x0, sp, z] of [[0, -4.4, 1.9, -1.0], [1, 3.6, -2.1, 0.2], [2, -5.8, 2.1, -2.0]] as const) walker(50 + k, k === 1 ? LADY(0) : GENT(k), `rn${k}`, O3(x0 + sp * (t - 74.4), 0, z), Math.sign(sp), 0, "shock", 2.6); break; }
    case 34: case 35: case 36: case 37: { // the Turk in the fire
      const crash = id === 37, od = crash ? 2.0 * glide01((t - 86.35) / 0.55) : 0; cab(0, od, od * 0.96); if (crash) { veh("seat", "", O3(0.27, 0.28, -1.72), 0, { s: 0.52 }); cndl(O3(0.56, 0.42, -1.6), 0.13); glowAt(O3(0.27, 0.6, -1.95), 1.1); }  const kg = sq(4, 7), fall = crash ? clamp01((t - 86.5) / 0.25) : 0; pcs([KING], { [KNIGHT]: sq(3, 3) }); veh("pc", `${IVO},k`, O3(kg[0], kg[1] + 0.03 * fall, kg[2]), 0, { roll: -1.5 * fall * fall }); const jw = crash && t > TT.T_LAST && t < TT.T_LAST + 0.6 ? Math.abs(Math.sin((t - TT.T_LAST) * 8)) : 0; turk({ hand: O3(...(crash ? kf(t, [[85.4, REST], [85.62, [0.42, 1.62, -1.95]], [86.6, [0.42, 1.6, -1.95]], [87.2, REST]]) : REST)), dir: crash && t > 85.5 && t < 87 ? -1.4 : 1.45, pose: crash && t > 85.5 && t < 87 ? "open" : "wood", bend: crash && t > 85.5 && t < 87 ? -1 : undefined, look: id === 35 ? [-0.9, 0] : [q(id === 34 ? 0.8 * Math.sin(t * 2.4) : 0, 6), id === 36 ? 0 : 0.1], jaw: jw, headTilt: crash ? 5 : 0 });
      flames(([[-1.75, 0, -2.9, 1.1], [-1.15, 0, -3.1, 1.4], [-0.55, 0, -3.2, 1.2], [0.55, 0, -3.2, 1.3], [1.2, 0, -3.1, 1.6], [1.85, 0, -2.8, 1.2]] as [number, number, number, number][]).filter((f2) => id !== 36 || f2[0] > 0)); if (id !== 35) flames([[-1.35, 0, -1.6, 0.6], [1.32, 0, -1.5, 0.66]]); if (id === 36) { flames([[0.75, 0, -0.3, 0.6], [-1.25, 0, -0.5, 0.7]]); const a = O3(-0.58, -0.1, 0.2), hear = glide01((t - 83.3) / 0.4); P(9, SON, "son", a, stand(ex<Expr>(t, [0, "sad"], [83.75, "shock"]), { noArms: true, facing: 1, look: 0.9, headTilt: q(8 * hear + 3 * Math.sin(t * 3), 4) })); limb([a[0] + 0.17, a[1] + 1.1, a[2]], O3(lerp(-0.2, -0.22, hear), lerp(0.75, 1.5, hear), 0.3), SON.jacket, 1, 0.14, hear > 0.4 ? { pose: "open", dir: -1.9 } : {}); limb([a[0] - 0.17, a[1] + 1.1, a[2]], [a[0] - 0.24, a[1] + 0.72, a[2]], SON.jacket, 1); } if (id === 37) flames([[-0.62, 0, -0.9, 0.5], [0.66, 0, -0.9, 0.55]]);
      smoke("fr", O3(-1.0, 2.6, -3.0), 9, 2.2, 1.6, 2.2, 0.8, 0.3, "70,48,56", 0.6); smoke("fr2", O3(1.1, 2.6, -3.0), 9, 2.4, 1.6, 2.2, -0.6, 0.3, "84,52,54", 0.6); sparks(16, 0, 0.3, -1.4, 3.2, 3.0); glowAt(O3(-1.2, 0.9, -3.3), 3.4); glowAt(O3(1.3, 0.9, -3.3), 3.4);
      if (id === 35) { const u = glide01((t - 79.7) / 0.9), a = O3(lerp(-2.65, -2.05, u), 0, lerp(-2.4, -1.5, u)); P(9, SON, "son", a, { mode: t < 80.6 ? "stroll" : "stand", phase: run2(1, 2.6), expr: ex<Expr>(t, [0, "shock"], [81.4, "sad"]), noArms: true, facing: 1, look: 0.6, headTilt: ht(0, 5, 6) }); limb([a[0] + 0.17, a[1] + 1.12, a[2]], [a[0] + 0.34, a[1] + 1.5 + 0.03 * Math.sin(t * 9), a[2] + 0.1], SON.jacket, 1); limb([a[0] - 0.17, a[1] + 1.12, a[2]], [a[0] - 0.4, a[1] + 1.2, a[2]], SON.jacket, 1); flames([[-1.35, 0, -1.0, 0.7], [-2.75, 0, -0.9, 0.55], [-2.95, 0, -2.9, 0.9]]); }
      break; }
  }
  return out;
};
