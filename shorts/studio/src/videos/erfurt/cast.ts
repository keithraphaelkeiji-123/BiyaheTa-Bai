// The Goat Sweden Can't Stop Burning: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { BODY as KBODY, fistCard, hatCard, puffDraw, splashCard, staged, swap } from "../../restyle/kit";
import { PROP_DRAW, drawTwoHand } from "./toon";
import { talker } from "../../restyle/talk";
import CAPS from "./captions.json";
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
const BODY = KBODY;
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
  dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat); this.mesh.customDepthMaterial = this.dmat;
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
    else { this.mat.map = t; this.soft.map = t; this.dmat.map = t; this.mesh.renderOrder = 0; }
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
  if (KBODY) return swap(cam, who, x, y, z, view, fo, so, scale);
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
  if (LNAME === ("off" as string)) {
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
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra, ...((draw as { hard?: boolean }).hard ? { soft: false } : {}) });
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
const { Rm, at3 } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#c98d62", "#e8b88e"];
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = puffDraw;
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };
const mark = (ch: string, c = "#ffd84a") => (p: Pen) => { const g = p.g; g.font = "bold 190px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 32; g.strokeText(ch, 110, 116); g.fillStyle = c; g.fillText(ch, 110, 116); };
const burst = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 4, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,240,.7)"); gr.addColorStop(1, "rgba(255,255,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const dotB = (p: Pen) => p.ell(50, 50, 38, 36, "#ffffff", 9);

// ---------------- our cast (all original designs) ----------------
const KING: Outfit = { jacket: "#c8343c", pants: "#5a2a48", boots: "#4a2c24", hat: "crown", hair: "#d89a4a", buttons: "#f6d060", sash: "#f6d060", belt: "#5a3420", skin: SK[0] };
const ARCH: Outfit = { jacket: "#f2ead8", dress: "#f2ead8", pants: "#e0d2b4", boots: "#5a4238", hat: "mitre", sash: "#c8343c", buttons: "#d8a43c", beard: "#b7b0c6", moustache: "#b7b0c6", skin: SK[1], build: "stout" };
const LAND: Outfit = { jacket: "#3f7a4a", pants: "#3a3c48", boots: "#3a2a24", hat: "helm", beard: "#a04a28", moustache: "#a04a28", sash: "#f0c84a", buttons: "#f0c84a", belt: "#5a3420", skin: SK[1] };
const HEIN: Outfit = { jacket: "#7a4a9a", pants: "#3a3048", boots: "#3a2a24", hat: "hair", hair: "#3a2a28", moustache: "#3a2a28", buttons: "#f6d060", belt: "#5a3420", skin: SK[0], build: "stout" };
const NOB = (v: number): Outfit => ({ jacket: ["#3f6aa8", "#d08a30", "#a83a58", "#4a8a80", "#8a5a34", "#5a62a8", "#c85a3a"][v % 7], pants: ["#4a4258", "#5a4238", "#3a4450"][v % 3], boots: "#3a2a24", hat: ["beret", "hair", "cap", "long", "hair", "beret", "cap"][v % 7], cap: ["#7a2f3a", "#000000", "#3f5a78", "#000000", "#000000", "#e0b040", "#5a4a78"][v % 7], hair: ["#5a3422", "#c8763a", "#2f2428", "#d8a850", "#8a8488", "#3a2a24", "#7a4a2a"][v % 7],
  beard: [undefined, "#c8763a", undefined, undefined, "#8a8488", "#3a2a24", undefined][v % 7], moustache: ["#5a3422", "#c8763a", undefined, undefined, "#8a8488", "#3a2a24", "#7a4a2a"][v % 7], sash: v % 3 === 0 ? "#f0d070" : undefined, buttons: "#f0d070", belt: "#5a3420", skin: SK[v % 4], build: v % 4 === 2 ? "stout" : undefined });
const FOLK = (v: number): Outfit => ({ jacket: ["#b8764a", "#6a8a5a", "#8a7aa8", "#c89a5a"][v % 4], pants: "#5a4a48", boots: "#3a2a24", hat: ["cap", "long", "hair", "bonnet"][v % 4], cap: "#8a6a4a", hair: ["#5a3422", "#c8763a", "#2f2428", "#d8a850"][v % 4], dress: v % 2 ? ["#6a8a5a", "#c89a5a"][(v >> 1) % 2] : undefined, belt: "#4a3024", skin: SK[(v + 1) % 4] });
const MONK: Outfit = { jacket: "#6a4a38", dress: "#6a4a38", pants: "#6a4a38", boots: "#3a2a24", hat: "hair", hair: "#8a7468", belt: "#e8dcc0", skin: SK[0], build: "stout" };
const MUCKC = "#7a5628";
const FIL = (o: Outfit, k = 0.72): Outfit => { const m = (c?: string | null) => (c ? mix(c, MUCKC, k) : undefined); return { ...o, jacket: m(o.jacket)!, pants: m(o.pants)!, boots: m(o.boots)!, dress: m(o.dress), cap: m(o.cap), hair: m(o.hair), beard: m(o.beard), moustache: m(o.moustache), sash: m(o.sash), buttons: m(o.buttons), belt: m(o.belt), skin: mix(o.skin ?? SK[0], MUCKC, 0.34) }; };
/** Count Heinrich's hat: a big padded roll with a tail */
const HROLL: Outfit = { ...HEIN, hat: "roll", cap: "#ffc81a", sash: "#d9352c" }, hatD = hatCard({ ...HROLL, hatC: "#ffc81a", hatB: "#d9352c" });
const horse = (coat: string, mane: string, ph: number, cloth = "") => (p: Pen) => {
  const dark = mix(coat, INKC, 0.35), w = Math.PI * 2 * ph;
  const leg = (x: number, y: number, a: number, c: string) => { const kx = x + Math.sin(a) * 120, ky = y + Math.cos(a) * 120, b = a > 0 ? a * 0.3 : a * 1.4, fx = kx + Math.sin(b) * 125, fy = ky + Math.cos(b) * 125; p.line([[x, y], [kx, ky], [fx, fy]], c, 34); p.ell(fx + 4, fy + 6, 22, 14, "#2a2420", 4); };
  p.line([[200, 300], [160, 350 + 14 * Math.sin(w)], [150, 450 + 14 * Math.sin(w + 1)]], mane, 40);
  leg(250, 370, 0.5 * Math.sin(w), dark); leg(500, 370, 0.5 * Math.sin(w + Math.PI), dark); p.ell(380, 320, 200, 100, coat, 8); leg(280, 380, 0.5 * Math.sin(w + Math.PI), coat); leg(530, 380, 0.5 * Math.sin(w), coat);
  if (cloth) p.poly([[300, 226], [460, 222], [480, 400], [390, 420], [290, 404]], cloth, 9);
  const hx = 650, hy = 150 + 6 * Math.sin(w * 2); p.poly([[500, 260], [560, 230], [hx - 10, hy + 10], [hx + 40, hy + 60], [600, 330], [540, 350]], coat, 8); p.line([[520, 262], [575, 215], [hx - 14, hy + 4]], mane, 30);
  p.g.save(); p.g.translate(hx + 20, hy + 30); p.g.rotate(0.5 + 0.05 * Math.sin(w * 2)); p.ell(30, 20, 90, 42, coat, 8); p.ell(100, 30, 34, 30, mix(coat, "#ffffff", 0.15), 6); p.poly([[-40, -20], [-22, -78], [-4, -24]], coat, 6); p.ell(10, 2, 13, 13, "#ffffff", 4); p.ell(12, 2, 7, 8, INKC, 0); p.ell(118, 34, 6, 5, INKC, 0); p.line([[-10, 30], [60, 52], [120, 40]], "#3a2a1e", 8); p.g.restore();
};
/** the land, on a parchment: 0 whole, 1 left half, 2 right half */
const mapD = (h: 0 | 1 | 2) => (p: Pen) => { const g = p.g, J: P2[] = [[312, 20], [290, 80], [330, 130], [296, 190], [326, 250], [300, 300], [318, 352]]; const L: P2[] = [[24, 34], [120, 20], [220, 32]], RR: P2[] = [[420, 22], [520, 34], [606, 24], [614, 180], [604, 346], [500, 336], [410, 350]], LB: P2[] = [[216, 340], [116, 352], [30, 342], [18, 190]];
  const sh: P2[] = h === 0 ? [...L, [312, 20], ...RR, [318, 352], ...LB] : h === 1 ? [...L, ...J, ...LB] : [...[...J].reverse(), ...RR]; p.poly(sh, "#f0dcac", 11); g.save(); g.beginPath(); sh.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.clip();
  g.strokeStyle = "#5a96b8"; g.lineWidth = 16; g.beginPath(); g.moveTo(40, 110); g.bezierCurveTo(200, 40, 260, 280, 420, 200); g.bezierCurveTo(500, 160, 540, 250, 610, 230); g.stroke(); g.fillStyle = "#6a9a56"; for (const [x, y] of [[110, 230], [150, 250], [90, 270], [520, 110], [560, 130]]) { g.beginPath(); g.moveTo(x - 20, y + 20); g.lineTo(x, y - 24); g.lineTo(x + 20, y + 20); g.fill(); } g.fillStyle = "#a8443a"; g.strokeStyle = INKC; g.lineWidth = 6;
  for (const [x, y] of [[190, 200], [450, 270], [380, 100]]) { g.fillRect(x - 24, y - 14, 48, 34); g.strokeRect(x - 24, y - 14, 48, 34); g.fillRect(x - 24, y - 32, 14, 20); g.fillRect(x + 10, y - 32, 14, 20); } g.setLineDash([16, 14]); g.strokeStyle = "#a8443a"; g.lineWidth = 7; g.beginPath(); g.moveTo(312, 20); g.lineTo(318, 352); g.stroke(); g.restore(); };
const flagD = (c: string, c2: string, ph: number) => (p: Pen) => { const w = (x: number) => 9 * Math.sin(ph * 6.283 - x * 0.02); p.stroke([[30, 10], [30, 890]], 20, INKC); p.stroke([[30, 14], [30, 886]], 10, "#a8703c"); const T: P2[] = [], B: P2[] = []; for (let i = 0; i <= 8; i++) { const x = 38 + i * 37; T.push([x, 30 + w(x) * (i / 8)]); B.unshift([x, 230 + w(x) * (i / 8)]); } p.poly([...T, ...B], c, 10); p.ell(180, 130 + w(180) * 0.5, 48, 48, c2, 8); };
const splashD = (u: number) => splashCard(u);
const ringD = (p: Pen) => { const g = p.g; g.strokeStyle = "rgba(196,160,92,.85)"; g.lineWidth = 13; g.beginPath(); g.ellipse(200, 200, 150, 150, 0, 0, 7); g.stroke(); g.fillStyle = "rgba(74,50,20,.75)"; g.beginPath(); g.ellipse(200, 200, 118, 118, 0, 0, 7); g.fill(); };
const bubD = (p: Pen) => { p.ell(50, 50, 38, 36, "#96702f", 9); p.ell(38, 36, 11, 8, "#d8b870", 0); };
const flyD = (f: number) => (p: Pen) => { p.ell(38, f ? 24 : 36, 18, 10, "rgba(230,236,240,.9)", 4); p.ell(66, f ? 24 : 36, 18, 10, "rgba(230,236,240,.9)", 4); p.ell(52, 52, 18, 13, INKC, 0); };
const crackD = (k: number) => (p: Pen) => { const g = p.g; g.strokeStyle = "#1c0f0e"; g.lineJoin = "round"; g.lineCap = "round"; const run = (pts: P2[], w: number, a: number) => { const m = clamp01((k - a) / (1 - a)) * (pts.length - 1); if (m <= 0) return; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i <= Math.ceil(m); i++) { const f = Math.min(1, m - i + 1); g.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f); } g.stroke(); };
  run([[300, 300], [250, 250], [262, 190], [190, 130], [205, 70], [150, 20]], 17, 0); run([[300, 300], [352, 340], [336, 410], [410, 470], [396, 530], [450, 585]], 17, 0); run([[262, 190], [330, 160], [360, 90]], 11, 0.4); run([[336, 410], [250, 440], [220, 510]], 11, 0.4); run([[300, 300], [400, 270], [480, 290], [570, 250]], 13, 0.2); run([[300, 300], [200, 330], [130, 310], [30, 350]], 13, 0.2); };
const bootsD = (c: string) => (p: Pen) => { for (const x of [120, 280]) { p.poly([[x - 50, -400], [x + 50, -400], [x + 38, 230], [x - 38, 230]], c, 12); p.poly([[x - 42, 220], [x + 42, 220], [x + 46, 320], [x + 84, 352], [x + 80, 384], [x - 46, 384]], "#5a3424", 12); p.stroke([[x - 40, 246], [x + 40, 246]], 12, "#8a5a38"); } };
const holeD = (p: Pen) => { const O: P2[] = [[70, 60], [150, 20], [170, 70], [260, 12], [330, 56], [420, 10], [452, 80], [540, 50], [520, 150], [588, 210], [510, 270], [560, 350], [440, 340], [380, 392], [320, 340], [220, 388], [200, 330], [80, 360], [104, 260], [16, 210], [90, 150]]; p.poly(O, "#e0ae74", 12); p.clip(O, () => p.poly(O.map(([x, y]) => [300 + (x - 300) * 0.93, 214 + (y - 200) * 0.9] as P2), "#1d1114", 7)); };
const wormD = (f: number) => (p: Pen) => { for (let i = 0; i < 6; i++) p.ell(40 + i * 26, 60 - (i % 2 === f ? 12 : 0), 20, 19, "#f0d8a8", 7); p.ell(178, 52, 24, 23, "#e8b878", 7); p.ell(186, 46, 6, 7, INKC, 0); };
const bookD = (n: number) => (p: Pen) => { p.poly([[20, 40], [300, 16], [580, 40], [590, 300], [300, 280], [10, 300]], "#7a3a34", 11); p.poly([[36, 34], [298, 22], [298, 270], [28, 286]], "#fbf0d2", 7); p.poly([[302, 22], [564, 34], [572, 286], [302, 270]], "#f6e8c4", 7); const g = p.g; g.strokeStyle = "#6a4a48"; g.lineWidth = 7; for (let i = 0; i < 7; i++) { const y = 66 + i * 28; g.beginPath(); g.moveTo(66, y); g.lineTo(262 - (i % 3) * 26, y - 4); g.stroke(); if (i < n) { g.beginPath(); g.moveTo(334, y - 4); g.lineTo(i === n - 1 ? 430 : 530 - (i % 3) * 24, y); g.stroke(); } } p.ell(60, 62, 16, 18, "#c03a48", 0); };
const quill = (p: Pen) => { p.poly([[24, 250], [40, 150], [90, 40], [150, 10], [130, 90], [70, 180]], "#fbf6ea", 9); p.stroke([[24, 256], [120, 50]], 6, "#8a7a68"); };
const cupD = (p: Pen) => { p.poly([[30, 20], [150, 20], [130, 120], [104, 140], [104, 180], [140, 200], [40, 200], [76, 180], [76, 140], [50, 120]], "#e8b83c", 11); p.ell(90, 24, 58, 13, "#8a2438", 7); };
const spearD = (p: Pen) => { p.stroke([[40, 60], [40, 890]], 20, INKC); p.stroke([[40, 60], [40, 886]], 10, "#a8703c"); p.poly([[40, 4], [66, 66], [40, 100], [14, 66]], "#dfe4ea", 9); };
const speed = (p: Pen) => p.stroke([[12, 6], [12, 294]], 9, "rgba(255,250,235,.8)");
const angry = (p: Pen) => { for (const a of [0.4, 1.97, 3.54, 5.11]) p.stroke([[100 + 24 * Math.cos(a - 0.5), 100 + 24 * Math.sin(a - 0.5)], [100 + 46 * Math.cos(a), 100 + 46 * Math.sin(a)], [100 + 24 * Math.cos(a + 0.5), 100 + 24 * Math.sin(a + 0.5)]].map(([x, y]) => [100 + (x - 100) * 1.7, 100 + (y - 100) * 1.7] as P2), 17, "#e0343c"); };
const rat = (f: number) => (p: Pen) => { p.stroke([[60, 90], [20, 70 + 14 * f], [8, 100]], 9, "#c88a80"); p.ell(110, 84, 62, 32, "#6a5a5c", 9); p.ell(182, 76, 34, 25, "#7a686a", 8); p.ell(168, 52, 13, 14, "#c88a80", 6); p.ell(192, 70, 6, 6, INKC, 0); p.ell(215, 80, 6, 5, INKC, 0); };
/** the crowd on the hall's floor: x, z */
const CR: P2[] = [[-0.5, -1.2], [0.85, -1.0], [-1.75, -1.4], [2.05, -1.5], [-3.1, -1.1], [3.4, -1.2], [0.2, -2.6], [-1.2, -2.8], [1.5, -2.7], [2.9, -2.9], [-4.1, -2.3], [4.3, -2.6], [0.8, -4.0], [2.2, -4.2], [3.7, -4.1], [-0.6, -4.1]];
const says = talker(CAPS);
const sun = new THREE.Vector3(), EU = new THREE.Euler();
const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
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
      card(out, `sm${key}${seed}${a}`, 400, 300, smokeDraw(seed, a, c), [at[0] + dx * u + 0.22 * rise * 0.4 * Math.sin(u * 8 + k * 1.3 + t), at[1] + rise * u, at[2] + dz * u], size * (0.5 + u), size * 0.75 * (0.5 + u), { soft: true }); }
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



  const R0 = (x: number, y: number, z: number) => Rm(0, x, y, z), R1 = (x: number, y: number, z: number) => Rm(1, x, y, z), R2 = (x: number, y: number, z: number) => Rm(2, x, y, z), R3 = (x: number, y: number, z: number) => Rm(3, x, y, z), R4 = (x: number, y: number, z: number) => Rm(4, x, y, z), R5 = (x: number, y: number, z: number) => Rm(5, x, y, z);
  const FW = { x: cam.right.z, z: -cam.right.x };
  const puff = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.9; if (u > 0 && u < 1) for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.62; card(out, `pf${key}${q(u, 8)}${k}`, 400, 300, smokeDraw((k % 5) + 1, q(0.7 * (1 - u), 10), "214,188,150"), [at[0] + w * Math.sin(a) * (0.4 + u), at[1] + w * 0.25 * (0.3 + u), at[2] + 0.2 + 0.1 * k], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); } };
  const wv = (k: number, r = 8) => q(0.72 + 0.22 * Math.sin(t * r + k * 1.7), 6), ht = (k: number, a = 5, r = 5) => q(a * Math.sin(t * r + k * 1.3), 4);
  const { MUCK, UP, SEAT } = TT, FM = MUCK + 0.05;
  const king = (at: V3, fo: FrontOpts, ex3: Partial<Fig> = {}) => P(1, KING, "king", at, fo, ex3), arch = (at: V3, fo: FrontOpts, ex3: Partial<Fig> = {}) => P(2, ARCH, "arch", at, fo, ex3), land = (at: V3, fo: FrontOpts, ex3: Partial<Fig> = {}, f = false) => P(3, f ? FIL(LAND) : LAND, f ? "landf" : "land", at, fo, ex3);
  const nob = (v: number, at: V3, fo: FrontOpts, ex3: Partial<Fig> = {}, f = false) => P(20 + v, f ? FIL(NOB(v)) : NOB(v), `nb${v % 28}${f ? "f" : ""}`, at, fo, ex3);
  const HAT: [number, number, number] = [0, 1.86, 1.14];
  const hein = (at: V3, fo: FrontOpts, ex3: Partial<Fig> = {}, hat = true) => { P(4, hat ? HROLL : HEIN, hat ? "heinh" : "hein", at, fo, ex3); };
  const splash = (x: number, z: number, t0: number, w = 2.2) => { const u = (t - t0) / 0.5; if (u > 0 && u < 1) { const k = q(u, 12); fx2(`spl${k}`, 600, 420, splashD(k), O3(x, MUCK + w * 0.33 - (u > 0.6 ? (u - 0.6) * w * 0.5 : 0), z + 0.12), w); } };
  const ring = (x: number, z: number, w = 1.3) => { const k = 1 + 0.07 * Math.sin(t * 4 + x * 3); card(out, "ring", 400, 400, ringD, O3(x, FM, z), w * k, w * 0.6 * k, { flat: true, yaw: 0 }); };
  /** someone up to the waist (or the neck) in it */
  const mud = (x: number, z: number, dep: number, f: (at: V3) => void) => { ring(x, z + 0.08); f(O3(x, MUCK - dep + 0.05 * Math.sin(t * 3 + x * 2), z)); };
  const bubbles = (n: number, x0: number, x1: number, z0: number, z1: number) => { for (let k = 0; k < n; k++) { const cy = 1.1 + hh(k, 3), n2 = Math.floor(t / cy + hh(k, 4)), u = ((t / cy + hh(k, 4)) % 1 + 1) % 1, x = lerp(x0, x1, hh(k + n2 * 7, 5)), z = lerp(z0, z1, hh(k + n2 * 5, 6)); if (u < 0.8) { const w = 0.2 * smooth(u / 0.5) + 0.02; card(out, "bub", 100, 100, bubD, O3(x, MUCK + w * 0.3, z), w, w); } } };
  const flies = (n: number, x: number, y: number, z: number, r = 0.8) => { for (let k = 0; k < n; k++) card(out, `fly${Math.floor(t * 15 + k) % 2}`, 104, 80, flyD(Math.floor(t * 15 + k) % 2), O3(x + r * Math.sin(t * (1.9 + 0.4 * k) + k * 2), y + 0.35 * r * Math.sin(t * (2.7 + 0.3 * k) + k), z + 0.3 * Math.cos(t * 2.1 + k)), 0.12, 0.092); };
  const seat = (k: FrontOpts, a: FrontOpts) => { king(O3(SEAT[0] - 0.52, SEAT[1], -5.35), { mode: "sit", ...k }, B0); arch(O3(SEAT[0] + 0.52, SEAT[1], -5.4), { mode: "sit", ...a }, B0); };
  /** a floor in pieces: rests at y0 until t0, lands on `stop`, goes again at t1 */
  const boards = (y0: number, t0: number, stop = -99, t1 = 1e9, sp = 1) => { for (let k = 0; k < 20; k++) { const x = -4.5 + (k % 10), z = k < 10 ? -3.5 : -0.5, d = 0.05 * Math.abs(x) + 0.12 * hh(k, 21), u = Math.max(0, t - t0 - d); let y = y0 - 0.09 - 4.4 * sp * u * u, roll = (hh(k, 22) - 0.5) * 3.4 * u, pitch = (hh(k, 23) - 0.5) * 4 * u; const st = stop + 0.14 + 0.1 * (k % 3);
      if (y < st) { const ul = Math.sqrt(Math.max(0, y0 - 0.09 - st) / (4.4 * sp)); roll = (hh(k, 22) - 0.5) * 3.4 * ul * 0.12; pitch = (hh(k, 23) - 0.5) * 4 * ul * 0.08; y = st; const v = Math.max(0, t - t1 - d); y -= 4.4 * v * v; roll += (hh(k, 24) - 0.5) * 3 * v; pitch += (hh(k, 25) - 0.5) * 3 * v; }
      if (y > MUCK - 1) veh("board", String(k % 6), O3(x + 0.6 * u * (hh(k, 26) - 0.5), y, z), 0, { roll, pitch }); if (k % 4 === 0 && y0 < 1) splash(x * 0.8, z, t0 + d + Math.sqrt((y0 - MUCK) / 4.4), 1.5); }
    for (let k = 0; k < 4; k++) { const u = Math.max(0, t - t0 - 0.05 * k), y = y0 - 0.35 - 4.4 * sp * u * u, sg = k % 2 ? 1 : -1; if (u > 0 && y > Math.max(MUCK - 1, stop)) for (const s2 of [-1, 1]) veh("beam", "", O3(s2 * 2.0, y - 0.3 * u, -4.25 + 1.6 * k), s2 > 0 ? 0 : Math.PI, { roll: s2 * sg * 0.9 * u }); } };
  /** floating junk in the pit */
  const junk = () => { for (const [k, x, z, y, r] of [[1, -3.4, -2.2, 0.0, 0.25], [2, 3.1, -3.0, 0.05, -0.3], [4, 1.2, -4.0, 0.0, 0.2], [5, -1.4, -4.2, 0.1, -0.4], [3, 4.2, -0.8, 0.0, 0.5]] as const) veh("board", String(k), O3(x, MUCK + y + 0.04 * Math.sin(t * 2 + k), z), 0.6 * k, { roll: r, pitch: 0.25 }); veh("beam", "", O3(-4.2, MUCK + 0.9, -3.2), 0.4, { roll: 0.8 }); };
  const holeDust = (t0: number, y: number) => { for (let k = 0; k < 6; k++) puff(`hd${k}${y}`, O3(-4 + 1.6 * k, y, -1.5), t0 + 0.05 * k, 1.8); };
  const sift = (n: number, y: number, w = 7) => { for (let k = 0; k < n; k++) { const u = ((t * (0.5 + 0.3 * hh(k, 31)) + hh(k, 32)) % 1 + 1) % 1; card(out, "sift", 32, 32, (p) => p.ell(16, 16, 10, 10, "#e0c090", 0), O3((hh(k, 33) - 0.5) * w, y - 2.6 * u * u - 0.1, -3.6 + 3.6 * hh(k, 34)), 0.05, 0.05, { soft: true }); } };
  const cup = (at: V3, w = 0.3, hx = 0.4, hy = 1.24) => tool("cup", 180, 215, cupD, at, w, 0.1 * Math.sin(t * 5), 90, 160, hx, hy);
  const crowd = (n: number, ys: (k: number) => number, f: (k: number) => FrontOpts, skip: number[] = []) => { for (let k = 0; k < n; k++) { if (skip.includes(k)) continue; const [x, z] = CR[k], at = O3(x + 0.05 * Math.sin(t * 3 + k * 2), ys(k), z); if (k === 0) land(at, f(k), B0); else if (k === 1) hein(at, f(k), B0); else nob(k, at, f(k), B0); if (Math.abs(ys(k) - UP) < 0.01) blob(out, at[0], at[1] + 0.03, at[2], 1); } };
  switch (id) {
    case 1: { // hook: it rains nobles
      junk(); for (let k = 0; k < 16; k++) { const x = [0.3, -1.6, 1.9, -0.6, 2.8, -2.7, 0.9, -1.2, 2.2, -0.1, -2.2, 1.4, 0.5, -0.75, 0.95, -0.1][k], z = k > 12 ? [0.9, 0.7, 1.3][k - 13] : 0.3 - 2.9 * hh(k, 51), t0 = k > 12 ? [-1.2, -1.06, -0.92][k - 13] : -0.75 + 0.18 * k, u = t - t0, yy = 9 - 2 * u - 4.6 * u * u, tl = t0 + 1.42; if (u < 0) continue; const fo: FrontOpts = { mode: "fall", expr: "shock", headTilt: ht(k, 8, 9) }, roll = (hh(k, 52) - 0.5) * 1.6 * Math.sin(u * 3), G = (at: V3, f: FrontOpts, e: Partial<Fig>, fil = false) => (k === 0 ? land(at, f, e, fil) : k === 3 && !fil ? hein(at, f, { ...e, roll: 0 }) : nob(k, at, f, e, fil));
        if (t < tl) G(O3(x, yy, z), fo, { ...B0, roll }); else { splash(x, z, tl, 2.6); if (t > tl + 0.15) mud(x, z, 1.05, (at) => G(at, stand("pained", { wave: wv(k), headTilt: ht(k) }), B0, true)); } }
      for (let k = 0; k < 10; k++) { const u = t - (-0.4 + 0.24 * k), y = 9.5 - 5 * u * u; if (u > 0 && y > MUCK - 1) veh("board", String(k % 6), O3(-3.6 + 7.4 * hh(k, 61), y, -1 - 3 * hh(k, 62)), 0.4 * k, { roll: 3 * u, pitch: 2 * u * (hh(k, 63) - 0.5) }); } bubbles(8, -4, 4, -3, 0.5); break; }
    case 2: { junk(); mud(-0.95, -2.0, 1.0, (at) => nob(5, at, stand("pained", { wave: wv(1), headTilt: ht(1) }), B0, true)); mud(0.08, -1.3, 1.08, (at) => land(at, stand(t > TT.T_TOILET ? "shock" : "dazed", { headTilt: ht(2, 7) }), B0, true)); mud(1.15, -2.3, 1.05, (at) => nob(2, at, stand("shock", { wave: wv(2) }), B0, true)); mud(-2.0, -2.8, 1.05, (at) => nob(3, at, stand("cry", { wave: wv(3) }), B0, true)); mud(0.75, -3.7, 1.0, (at) => nob(6, at, stand("shock", { wave: wv(4) }), B0, true));
      splash(-0.7, -3.1, 3.05, 1.7); bubbles(9, -2, 2, -2.5, 0.6); flies(5, 0.1, -1.5, -0.6, 1.0); break; }
    case 3: { // nobles, one by one
      const B: [number, number, FrontOpts, boolean][] = [[8, -2.9, stand("proud", { headTilt: ht(1, 3, 2), wave: 0.62 }), true], [7, -1.35, stand("laugh", { headTilt: ht(2) }), false], [99, 0.15, stand(ex<Expr>(t, [0, "proud"], [5.2, "grin"]), { wave: q(0.6 + 0.08 * Math.sin(t * 5), 12), headTilt: ht(3, 4, 3) }), true], [12, 1.65, stand("stern", { prop: "hold", headTilt: ht(4, 3, 3) }), false], [98, 3.1, stand(ex<Expr>(t, [0, "stern"], [TT.T_NOB, "proud"]), { headTilt: ht(5, 3, 2), wave: t > TT.T_NOB ? 0.7 : undefined }), false]];
      for (const [k, x, fo, c2] of B) { const at = O3(x, UP + 0.03, -2.0 - 0.15 * (k % 2)); if (k === 99) hein(at, fo); else if (k === 98) land(at, fo); else nob(k, at, fo); if (c2) cup(at); } for (let k = 0; k < 7; k++) nob(k + 1, O3(-4.0 + 1.35 * k, UP + 0.03, -3.9), stand(k % 2 ? "smile" : "neutral", { headTilt: ht(k, 5, 3), wave: k % 3 === 0 ? wv(k, 4) : undefined })); motes(12, O3(0, 0, 0)[0], 6, -1.5, 7); break; }
    case 4: case 5: case 6: case 7: { // the feud
      const rip = t > TT.T_LAND, tug = id === 5 && !rip ? 0.16 * Math.sin(t * 9) : 0, ap = id === 4 ? 1.0 : id === 5 ? 0.86 + (rip ? 0.12 : 0) : 1.0, an = id === 7 || (id === 6 && t > 12.7), la = O3(ap + tug, 0, 0), aa = O3(-ap + tug, 0, 0);
      if (id !== 7) { arch(aa, stand(an ? "shock" : ex<Expr>(t, [0, "angry"], [TT.T_FEUD, "stern"]), { gr: [id === 4 ? 0.4 : 0.36, 1.12], facing: 1, tilt: id === 5 && !rip ? q(-5 + 4 * Math.sin(t * 9), 2) : 0, headTilt: ht(1, 5, 9) })); land(la, stand(an ? "shock" : "angry", { gl: [id === 4 ? -0.4 : -0.36, 1.12], facing: -1, tilt: id === 5 && !rip ? q(5 + 4 * Math.sin(t * 9), 2) : 0, headTilt: ht(2, 5, 9) })); if (!an) { popF("angA", 200, 200, angry, near(aa, -0.36, 1.75, 0.1), 0.26, id === 4 ? 7.3 : 8.9); popF("angL", 200, 200, angry, near(la, 0.34, 1.95, 0.1), 0.26, id === 4 ? 7.5 : 9.9); } }
      if (id === 4 || (id === 5 && !rip)) fx2("map0", 632, 372, mapD(0), O3(tug, id === 4 ? 0.95 + 0.04 * Math.sin(t * 9) : 0.98, 0.14), id === 4 ? 1.3 : 1.15, { rot: 0.05 * Math.sin(t * 11) }); else if (id < 7) { const u = id === 5 ? t - TT.T_LAND : 1; for (const [h, sg] of [[1, -1], [2, 1]] as const) fx2(`map${h}`, 632, 372, mapD(h), O3(sg * (0.06 + (id === 5 ? 0.35 * smooth(u * 5) : 0.42)), 0.98 + (id === 5 ? 0.1 * Math.sin(Math.min(1, u * 5) * 3.14) : -0.12), 0.16), 1.15, { rot: sg * -0.3 * Math.min(1, u * 5) }); if (id === 5 && u > 0 && u < 0.7) for (let k = 0; k < 8; k++) fx2("scr", 40, 40, (p) => p.poly([[6, 10], [32, 6], [28, 32]], "#f0dcac", 6), O3((hh(k, 3) - 0.5) * 1.6 * (0.3 + u), 1.1 + 1.6 * hh(k, 4) * u - 2.6 * u * u, 0.3), 0.09, { rot: 8 * u + k }); }
      if (id >= 6) king(O3(0, 0, id === 7 ? 0 : 0.3 + 0.0), stand(id === 6 ? ex<Expr>(t, [0, "stern"], [13.3, "smile"]) : ex<Expr>(t, [0, "proud"], [TT.T_18, "nervous"], [14.7, "smile"]), { wave: id === 6 ? q(0.78 + 0.1 * Math.sin(t * 7), 8) : undefined, headTilt: id === 7 ? q(4 * Math.sin(t * 4), 4) : ht(0, 4, 4), look: id === 7 ? q(0.5 * Math.sin(t * 3), 4) : 0 })); if (id === 7) sweat(O3(0, 0, 0), 2);
      for (const sg of [-1, 1]) for (let k = 0; k < 6; k++) { const at = O3(sg * (2.7 + 1.0 * k), 0, -1.6 - 1.1 * (k % 2) - 0.2 * k), fo = stand(k % 2 ? "angry" : "stern", { wave: wv(k + (sg > 0 ? 9 : 0), 9), headTilt: ht(k) }), o = sg < 0 ? { ...NOB(k), hat: "helm", jacket: "#a8443a", sash: undefined } : { ...NOB(k), hat: "helm", jacket: "#3f7a4a", sash: undefined }; P(60 + k + (sg > 0 ? 10 : 0), o, `sol${k}${sg}`, at, fo); if (k % 3 === 1) { const ph = PH(t + k * 0.2, 1.1, 8); held(`fl${sg}${ph}`, 360, 900, flagD(sg < 0 ? "#c03a40" : "#3f8a54", "#f6d060", ph), at, 0.95, 2.0, -0.05, 1.5); } else held("spr", 80, 900, spearD, at, 0.43, 1.55, 0.06, 0.24, { rot: 0.08 * Math.sin(t * 6 + k) }); } flyers(O3(0, 0, 0)[0], 9, -14, 4, 9); break; }
    case 8: case 9: { // Erfurt; everybody comes
      const f9 = id === 9; for (let k = 0; k < (f9 ? 9 : 7); k++) { const u = ((t - 15) * 1.25 + k * 2.2) % 18, z = f9 ? 0.4 - u * 0.9 : -2 - u * 0.7, x = (k % 2 ? 1.1 : -1.15) + 0.5 * Math.sin(k * 2.2); walker(70 + k, NOB(k + 1), `wn${k}`, O3(x + (f9 ? -1.0 : 0), 0, z), 0, -1, "smile", 1.8, { headTilt: ht(k) }); }
      if (f9) { for (let k = 0; k < 2; k++) { const x = -2.7 + 2.5 * (t - 17.0) - 3.0 * k, ph = PH(t + k * 0.3, 1.7, 8), z = -0.3 - 1.0 * k, [c, m, cl] = [["#8a5a3c", "#3a2420", "#3f6aa8"], ["#d8d0c8", "#8a8488", "#a83a58"]][k]; side(80 + k, k ? NOB(2) : LAND, k ? "rd2" : "rd1", O3(x - 0.1, 0.72 + 0.04 * Math.sin(ph * 12.6), z - 0.06), { mode: "stand", expr: "proud" }, false, false); card(out, `hs${k}${ph}`, 800, 640, horse(c, m, ph, cl), O3(x, 1.04, z), 2.6, 2.08, { yaw: 0 }); blob(out, O3(x, 0, z)[0], 0, z, 1.8); }
        for (let k = 0; k < 5; k++) P(90 + k, FOLK(k), `fk${k}`, O3([-4.6, -3.7, 3.9, 4.8, 5.7][k], 0, -4.6 - 0.3 * (k % 2)), stand("smile", { wave: wv(k), headTilt: ht(k) })); }
      else { for (let k = 0; k < 6; k++) walker(90 + k, FOLK(k), `fk${k}`, O3(-9 + 3.4 * k + 1.1 * (t - 15), 0, 1.2 + (k % 3) * 0.8), 1, 0, "smile", 1.7); } flyers(O3(3, 0, 0)[0], f9 ? 9 : 14, -20, 5, 12); break; }
    case 10: { // squeezed in
      const sq = (k: number) => 0.09 * Math.sin(t * 6 + k * 1.9); CR.forEach(([x, z], k) => { const at = O3(x + sq(k), UP + 0.03, z), fo = stand(["nervous", "pained", "stern", "smile", "shock"][k % 5] as Expr, { headTilt: ht(k, 8, 5), wave: k % 4 === 2 ? wv(k) : undefined }); k === 0 ? land(at, stand("stern", { headTilt: ht(k) })) : k === 1 ? hein(at, stand("grin", { wave: wv(3, 5), headTilt: ht(k) })) : nob(k, at, fo); });
      for (let k = 0; k < 4; k++) { const x = 5.6 - 1.0 * glide01((t - 19.2 - 0.35 * k) / 0.8); nob(17 + k, O3(x - 0.4 * k, UP + 0.03, -0.2 - 0.25 * k + (k % 2)), stand("pained", { headTilt: ht(k, 8, 9) })); } king(O3(-1.0, UP + 0.03, -0.3), stand("nervous", { wave: 0.6, headTilt: ht(2) })); arch(O3(0.35, UP + 0.03, -0.1), stand("stern", { headTilt: ht(4) })); break; }
    case 11: { sift(26, UP - 0.5); veh("stool", "", O3(0.9, 0, -2.2)); P(95, FOLK(0), "svA", O3(0.9, 0.9, -2.2), stand(ex<Expr>(t, [0, "neutral"], [TT.T_OLD, "nervous"]), { wave: 0.95, headTilt: ht(1, 5, 6), look: 0 })); P(96, FOLK(2), "svB", O3(-0.75, 0.35, -1.6), stand("shock", { headTilt: ht(2, 6, 6) }), B0); veh("stool", "", O3(-0.75, -0.55, -1.6)); crowd(8, () => UP + 0.03, () => stand("smile"), []); break; }
    case 12: { const s2 = t > 22.62 ? Math.max(0, 1 - (t - 22.62) * 3) : 1, k = q(clamp01((t - 22.62) / 1.0), 14), up = t < 22.62 ? 0.42 * Math.sin(clamp01((t - 22.4) / 0.22) * 3.14) * 1 : 0; void s2; if (k > 0) card(out, `crk${k}`, 600, 600, crackD(k), O3(0.05, UP + 0.07, -0.55), 1.7, 1.5, { flat: true, yaw: 0 });
      for (const [c, x, z, y] of [["#5a4258", 0.05, -0.95, up], ["#3a4450", -0.95, -1.9, 0], ["#5a4238", 1.15, -1.8, 0.06 * Math.abs(Math.sin(t * 9))], ["#4a4258", 0.1, -2.7, 0]] as const) card(out, `bt${c}`, 400, 800, (p) => { p.g.save(); p.g.translate(0, 400); bootsD(c)(p); p.g.restore(); }, O3(x, UP + 0.03 + 0.86 + y, z), 0.88, 1.76); if (k > 0.05) puff("st", O3(0.05, UP + 0.1, -0.5), 22.62, 0.7); { const f = Math.floor(t * 6) % 2, x = 0.5 - 0.12 * (t - 22.4); fx2(`wm${f}`, 220, 90, wormD(f), O3(x, UP + 0.12, -0.2), 0.26); } break; }
    case 13: { crowd(16, () => UP + 0.03, (k) => stand(k % 2 ? "smile" : "neutral", { headTilt: ht(k, 5, 3), wave: k % 4 === 1 ? wv(k, 5) : undefined })); P(95, FOLK(0), "svA", O3(-1.6 + 0.4 * (t - 24), 0.03, -2.0), stand("whistle", { prop: "sack", headTilt: ht(1) })); P(96, FOLK(3), "svB", O3(1.9, 0.03, -2.4), stand("smile", { wave: wv(2, 4) })); bubbles(12, -4.5, 4.5, -4, 0.7); flies(8, 0, -1.8, -1.0, 1.5); smoke("stk", O3(-1.0, MUCK + 0.2, -2.6), 5, 2.6, 1.3, 2.0, 0.4, 0, "150,170,90", 0.4); smoke("stk2", O3(1.3, MUCK + 0.2, -3.0), 5, 3.1, 1.3, 2.0, -0.3, 0, "150,170,90", 0.4); { const x = -1.5 + 0.9 * (t - 25.6), f = Math.floor(t * 8) % 2; fx2(`rat${f}`, 230, 120, rat(f), O3(x, MUCK + 0.4, -1.4), 0.75); veh("board", "2", O3(-0.9, MUCK + 0.08, -1.6), Math.PI / 2 + 0.06, { s: 1 }); veh("board", "4", O3(1.9, MUCK + 0.03, -1.5), Math.PI / 2 - 0.08, { s: 1 }); } break; }
    case 14: { // to the window seat
      const u = glide01((t - 28.0) / 1.7), sit = t > 30.05; for (const k of [3, 5, 8, 9, 11, 13, 14]) { const [x, z] = CR[k]; nob(k, O3(x + 0.4, UP + 0.03, z), stand(k % 2 ? "stern" : "smile", { headTilt: ht(k, 5, 3), wave: k % 3 === 0 ? wv(k, 4) : undefined })); } land(O3(1.0, UP + 0.03, -3.2), stand("stern", { headTilt: ht(1) }));
      if (sit) { const h = 0.22 * Math.sin(clamp01((t - 30.05) / 0.25) * 3.14); king(O3(SEAT[0] - 0.52, SEAT[1] + h, -5.35), { mode: "sit", expr: ex<Expr>(t, [0, "smile"], [31.6, "grin"]), headTilt: q(6 * smooth((t - 30.5) * 2) + 2 * Math.sin(t * 5), 4), look: 1 }, B0); arch(O3(SEAT[0] + 0.52, SEAT[1] + h, -5.4), { mode: "sit", expr: ex<Expr>(t, [0, "relief"], [31.4, "nervous"]), headTilt: q(-6 * smooth((t - 30.5) * 2), 4), look: -1 }, B0); }
      else for (const [f, x0, z0, x1] of [[king, -0.9, -2.7, SEAT[0] - 0.5], [arch, 0.1, -2.9, SEAT[0] + 0.55]] as const) { const at = O3(lerp(x0, x1, u), UP + 0.03, lerp(z0, -4.4, u)); f(at, u > 0.02 && u < 0.98 ? { mode: "stroll", phase: run2(1), expr: "smile", facing: -1 } : stand("smile", { facing: f === king ? 1 : -1, wave: f === king ? 0.6 : undefined })); } motes(10, O3(-2, 0, 0)[0], 6.2, -3, 4); break; }
    case 15: seat({ expr: ex<Expr>(t, [0, "grin"], [33.0, "laugh"]), headTilt: q(5 + 4 * Math.sin(t * 7), 3), look: 1, prop: "cup" }, { expr: ex<Expr>(t, [0, "smile"], [32.9, "laugh"]), headTilt: q(-5 + 4 * Math.sin(t * 7 + 1), 3), look: -1 }); motes(8, O3(-2.8, 0, 0)[0], 6.1, -3.6, 3); break;
    case 16: { const g2 = t > 34.0; crowd(14, () => UP + 0.03, (k) => stand(g2 ? "shock" : k % 3 ? "nervous" : "smile", { headTilt: g2 ? q((k % 2 ? 6 : -6), 1) : ht(k), wave: !g2 && k % 4 === 0 ? wv(k, 6) : undefined })); const k = q(clamp01((t - 33.95) / 0.5), 14); if (k > 0) { card(out, `crk${k}`, 600, 600, crackD(k), O3(0.2, UP + 0.07, 0.25), 3.2, 1.35, { flat: true, yaw: 0 }); sift(10, UP + 0.6, 6); } if (g2) { sweat(O3(...([CR[0][0], UP, CR[0][1]] as V3)), 3); sweat(O3(...([CR[1][0], UP, CR[1][1]] as V3)), 3); } break; }
    case 17: { const go2 = t >= TT.T_UP; if (go2) { boards(UP, TT.T_UP, 0, TT.T_LO); holeDust(TT.T_UP, UP); } crowd(16, (k) => { const u = Math.max(0, t - TT.T_UP - 0.3 - 0.25 * hh(k, 71)); return UP + 0.03 - 4.4 * u * u; }, (k) => (go2 ? { mode: t > TT.T_UP + 0.25 ? "fall" : "stand", expr: "shock", headTilt: ht(k, 8, 14) } : stand("shock"))); seat({ expr: go2 ? "shock" : "grin", wave: go2 ? 0.8 : undefined, headTilt: 4 }, { expr: go2 ? "shock" : "smile", headTilt: -4 }); break; }
    case 18: { const y = TT.DROPY(t); [[-0.35, 0.0, -1.2, 0], [1.05, 0.55, -1.6, 1], [-1.45, 0.7, -2.0, 2], [0.4, 1.45, -2.6, 3], [2.0, -0.6, -2.4, 5], [-2.4, -0.4, -2.8, 6], [-1.7, -1.5, -2.6, 8], [1.7, 1.7, -3.2, 9]].forEach(([x, dy, z, k]) => { const at = O3(x + 0.08 * Math.sin(t * 7 + k), y - 0.75 + dy + 0.12 * Math.sin(t * 5 + k * 2), z), fo: FrontOpts = { mode: "fall", expr: k % 3 === 2 ? "cry" : "shock", headTilt: ht(k, 9, 12) }, roll = 0.35 * Math.sin(t * 4 + k * 2); k === 0 ? land(at, fo, { ...B0, roll }) : k === 1 ? hein(at, fo, B0) : nob(k, at, fo, { ...B0, roll }); });
      for (let k = 0; k < 9; k++) veh("board", String(k % 6), O3(-3.8 + 7.6 * hh(k, 81), y - 1.6 + 4 * hh(k, 82), -3.7 - 0.9 * hh(k, 83)), 0, { roll: 3 * (t - 36) * (hh(k, 84) - 0.5) + k, pitch: 2.4 * (t - 36) + k }); for (let k = 0; k < 16; k++) { const u = ((t * 2.6 + hh(k, 91)) % 1 + 1) % 1; fx2("spd", 24, 300, speed, O3((hh(k, 92) - 0.5) * 6, y - 2.6 + 5.2 * u, -0.6 - 1.6 * hh(k, 93)), 0.07); } break; }
    case 19: case 20: { // the floor below, then not
      const P5: [number, number, number, number][] = [[0, -0.55, -0.9, 0], [1, 0.95, -1.1, 0.05], [2, -1.9, -1.4, 0], [3, 2.3, -1.6, 0], [6, 0.25, -2.0, 0.55], [7, -1.1, -2.4, 0.5], [8, 1.6, -2.6, 0.6], [9, -2.9, -2.6, 0], [10, 3.4, -2.8, 0], [12, 0.6, -3.4, 0.3], [13, -0.5, -1.6, 1.15]], lo = TT.T_LO;
      if (t < lo) boards(UP, TT.T_UP, 0, TT.T_LO); else { boards(0, lo); holeDust(lo, 0); }
      P5.forEach(([k, x, z, dy], n) => { const tl = TT.T_HIT - 0.04 + 0.05 * n * (n > 4 ? 1.6 : 0.6), hit = t >= tl, u = Math.max(0, tl - t), v = Math.max(0, t - lo - 0.22 - 0.2 * hh(k, 72)), sq = hit ? 0.1 * Math.exp(-(t - tl) * 7) * Math.cos((t - tl) * 28) : 0, y = 0.12 + dy + 13 * u - sq - 4.4 * v * v - 0.3 * v; if (y < MUCK - 0.6) return; const fly = !hit || t > lo + 0.12, fo: FrontOpts = fly ? { mode: "fall", expr: "shock", headTilt: ht(k, 8, 13) } : { mode: "sit", expr: t > 38.3 ? "shock" : k % 2 ? "dazed" : "pained", headTilt: ht(k, 8, 5) }, at = O3(x, y, z); k === 0 ? land(at, fo, B0) : k === 1 ? hein(at, fo, B0) : nob(k, at, fo, B0); if (y < MUCK + 0.6) splash(x, z, t - 0.1); });
      if (id === 19) { for (let k = 0; k < 7; k++) puff(`lh${k}`, O3(-3 + k, 0.25, -0.4), TT.T_HIT + 0.03 * k, 1.5); for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; fx2("star", 100, 100, (p) => p.poly(Array.from({ length: 10 }, (_, i) => [50 + (i % 2 ? 18 : 42) * Math.sin(i * 0.628), 50 - (i % 2 ? 18 : 42) * Math.cos(i * 0.628)] as P2), "#ffd84a", 8), O3(-0.55 + 0.42 * Math.cos(a), 1.75, -0.8 + 0.2 * Math.sin(a)), 0.16); } } else { const k = q(clamp01((t - 38.2) / 0.35), 12); if (k > 0 && t < lo + 0.05) card(out, `crk${k}`, 600, 600, crackD(k), O3(0.2, 0.08, 0.4), 3.6, 1.0, { flat: true, yaw: 0 }); } break; }
    case 21: { junk(); for (let k = 0; k < 10; k++) { const [x0, z0] = CR[k], x = x0 * 0.9, tl = 39.5 + 0.13 * k, u = Math.max(0, tl - t), z = z0 * 0.8 - 0.4; const G = (at: V3, f: FrontOpts, fil: boolean) => (k === 0 ? land(at, f, B0, fil) : k === 1 ? (fil ? P(4, FIL({ ...HEIN }), "heinf", at, f, B0) : hein(at, f, B0)) : nob(k, at, f, B0, fil)); if (t < tl) G(O3(x, MUCK + 9 * u, z), { mode: "fall", expr: "shock", headTilt: ht(k, 8, 12) }, false); else { splash(x, z, tl, 2.4); const sink = k % 3 === 1 ? 0.55 * smooth((t - 40.4) / 0.9) : 0; if (t > tl + 0.12) mud(x, z, 1.02 + sink, (at) => G(at, stand(k % 2 ? "shock" : "pained", { wave: wv(k, 11), headTilt: ht(k, 8, 8) }), true)); } }
      for (let k = 0; k < 6; k++) { const tl = 39.9 + 0.22 * k, x = -3.6 + 1.45 * k, z = -1.0 - 0.5 * (k % 3), y = Math.max(MUCK + 0.05, MUCK + 8 * (tl - t)); if (t > tl - 0.7) veh("board", String(k), O3(x, y, z - 0.6), 0.5 * k, { roll: t < tl ? 5 * (tl - t) : 0.25, pitch: 0.2 }); splash(x, z - 0.6, tl, 1.6); } bubbles(12, -4, 4, -3, 0.8); break; }
    case 22: { const w = t > 42.7; mud(0.05, -1.0, 1.12, (at) => land(at, stand(ex<Expr>(t, [0, "dazed"], [41.95, "pained"], [42.7, "sad"]), { headTilt: ht(1, 5, 3), look: w ? 0 : q(Math.sin(t * 4), 3) }), B0, true)); mud(-1.35, -2.1, 1.1, (at) => nob(5, at, stand("pained", { wave: wv(2, 6) }), B0, true)); mud(1.4, -2.3, 1.1, (at) => nob(2, at, stand("cry", { headTilt: ht(3) }), B0, true)); junk(); bubbles(10, -1.4, 1.4, -1.6, 0.6); flies(6, 0.05, -1.75, -0.6, 0.6); break; }
    case 23: case 24: case 25: { const gulp = t > 44.4; if (id > 23) { junk(); for (const [k, x, z] of [[0, -0.8, -1.4], [5, 1.0, -1.0], [2, 2.6, -2.2], [3, -2.4, -2.6], [6, 0.3, -3.0]] as const) mud(x, z, 1.05, (at) => (k === 0 ? land(at, stand("angry", { wave: wv(k, 9) }), B0, true) : nob(k, at, stand("shock", { wave: wv(k, 9), headTilt: ht(k) }), B0, true))); bubbles(8, -4, 4, -3, 0.6); }
      const lad = id === 25 ? smooth((t - 48.1) / 0.45) : 0; seat({ expr: ex<Expr>(t, [0, "shock"], [44.6, "nervous"], [46.45, "shock"], [48.55, "relief"]), headTilt: q(id === 24 ? 6 * Math.sin(t * 5) : 5 * Math.sin(t * 3), 3), look: gulp ? q(Math.sin(t * 4), 2) : 1, wave: id === 25 && t < 48.5 ? wv(1, 9) : undefined }, { expr: ex<Expr>(t, [0, "shock"], [45.0, "nervous"], [46.45, "shock"], [48.6, "relief"]), headTilt: q(-5 * Math.sin(t * 3.4), 3), look: -1 }); if (id === 23) { sweat(O3(SEAT[0] - 0.52, SEAT[1] - 0.5, -5.3), 3); sweat(O3(SEAT[0] + 0.52, SEAT[1] - 0.5, -5.3), 3); } 
      if (id === 25) { veh("ladder", "", O3(-4.95, -3.2 * (1 - lad), -3.75), 0, { roll: lerp(0.0, -0.31, lad), pitch: -0.17 * lad, sy: 0.88 }); P(95, FOLK(0), "svA", O3(-5.15, 0.03, -2.9), stand(lad > 0.9 ? "relief" : "stern", { gr: [0.36 + 0.12 * lad, 1.3 + 0.1 * Math.sin(t * 14) * (lad < 0.1 ? 1 : 0)], gl: [0.16, 0.98 + 0.06 * Math.sin(t * 14 + 1) * (lad < 0.1 ? 1 : 0)], headTilt: ht(1, 5, 7) }), B0); } motes(12, O3(0, 0, 0)[0], 4, -2, 7, "rgba(226,206,180,.7)"); break; }
    case 26: { const y = TT.LFALL(t), hit = 51.06; junk(); if (t < hit) { land(O3(0.2, y, -1.5), { mode: "fall", expr: "shock", headTilt: ht(1, 9, 12) }, { ...B0, roll: 0.3 * Math.sin(t * 5) }); for (const [k, x, dy, z] of [[2, -1.7, 1.0, -3.0], [6, 1.9, 0.4, -3.2]] as const) if (y + dy > MUCK + 0.3) nob(k, O3(x, y + dy, z), { mode: "fall", expr: "shock" }, { ...B0, roll: 0.3 * Math.sin(t * 5 + k) }); for (let k = 0; k < 14; k++) { const u = ((t * 2.4 + hh(k, 91)) % 1 + 1) % 1; fx2("spd", 24, 300, speed, O3((hh(k, 92) - 0.5) * 5, y - 2.0 + 5 * u, -0.8 - 1.6 * hh(k, 93)), 0.07); } for (let k = 0; k < 6; k++) { const by = y + 1.4 * hh(k, 82) + 1.6; if (by > MUCK) veh("board", String(k), O3(-2.6 + 5.4 * hh(k, 81), by, -2.6 - hh(k, 83)), 0, { roll: 3 * (t - 49) + k, pitch: 2 * (t - 49) }); } } else { splash(0.2, -1.5, hit, 2.3); if (t > hit + 0.12) mud(0.2, -1.5, lerp(1.9, 1.0, smooth((t - hit - 0.12) / 0.3)), (at) => land(at, stand("dazed", { headTilt: ht(1, 9, 5) }), B0, true)); }
      for (const [k, x, z] of [[5, -1.5, -2.4], [2, 1.9, -2.6]] as const) mud(x, z, 1.05, (at) => nob(k, at, stand("shock", { wave: wv(k, 9) }), B0, true)); bubbles(8, -3, 3, -3, 0.6); break; }
    case 27: { junk(); veh("ladder", "", O3(4.62, MUCK - 0.2, -0.6), 0, { sy: 0.86 }); const u = smooth((t - 51.95) / 1.55), top = t > TT.T_CLIMB; if (!top) P(3, { ...FIL(LAND), back: true, hair: "#8a4424" }, "landb", O3(4.6, lerp(-2.6, -0.1, u) + 0.05 * Math.sin(t * 12), -0.42), { mode: "stroll", phase: q((t * 1.9) % 1, 24), expr: "pained", gl: [-0.28, 1.62 + 0.18 * Math.sin(t * 12)], gr: [0.28, 1.62 - 0.18 * Math.sin(t * 12)], headTilt: ht(1, 6, 8) }, B0); else { const h = Math.min(1, (t - TT.T_CLIMB) / 0.25), at = O3(lerp(4.6, 5.42, h), 0.04 + 0.35 * Math.sin(h * 3.14), -0.7); land(at, stand(ex<Expr>(t, [0, "relief"], [54.1, "tired"]), { headTilt: ht(1, 7, 6), tilt: q(3 * Math.sin(t * 16) * clamp01((54.6 - t) * 2), 2) }), {}, true); for (let k = 0; k < 8; k++) { const v = ((t * 1.4 + hh(k, 3)) % 1 + 1) % 1; held("mdr", 60, 70, (p) => p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#8a6430", 7), at, (hh(k, 4) - 0.5) * 0.9, 1.4 * (1 - v * v), 0.1, 0.08); } flies(4, 5.42, 1.9, -0.6, 0.45); } mud(2.6, -2.2, 1.05, (at) => nob(5, at, stand("shock", { wave: wv(5, 9) }), B0, true)); mud(1.0, -1.4, 1.05, (at) => nob(3, at, stand("pained", { wave: wv(3, 9) }), B0, true)); bubbles(7, 0, 4.4, -2, 0.6); break; }
    case 28: { const no = t > TT.T_NO - 0.05; arch(O3(-0.74, 0, 0), stand(no ? "angry" : "stern", { facing: no ? -1 : 1, headTilt: q(no ? -9 : 0 + 3 * Math.sin(t * 6), 3), tilt: no ? -4 : 0, wave: no ? undefined : wv(1, 8) })); land(O3(0.76, 0, 0), stand(no ? "angry" : "stern", { facing: no ? 1 : -1, headTilt: q(no ? 9 : 0 + 3 * Math.sin(t * 6), 3), tilt: no ? 4 : 0, wave: no ? undefined : wv(2, 8) }), {}, true); popF("angA", 200, 200, angry, O3(-1.3, 2.05, 0.1), 0.3, TT.T_NO); popF("angL", 200, 200, angry, O3(1.3, 2.05, 0.1), 0.3, TT.T_NO + 0.1); flies(4, 0.9, 1.95, 0.3, 0.4); king(O3(0.03, 0, -0.7), stand(no ? "sad" : "nervous", { wave: no ? undefined : 0.75, headTilt: ht(3, 5, 4) })); for (let k = 0; k < 4; k++) P(90 + k, FOLK(k), `fk${k}`, O3([-4.4, -3.6, 3.5, 4.4][k], 0, -3.6), stand("nervous", { headTilt: ht(k) })); break; }
    case 29: { const x = TT.KINGX(t), ph = PH(t, 2.6, 8), b2 = 0.09 * Math.abs(Math.sin(ph * 6.283)); side(1, KING, "king", O3(x - 0.1, 0.74 + b2, -0.06), { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [57.3, "relief"]) }, false, false); card(out, `hk${ph}`, 800, 640, horse("#e8e0d8", "#b8a898", ph, "#c8343c"), O3(x, 1.04 + b2, 0), 2.6, 2.08, { yaw: 0 }); blob(out, O3(x, 0, 0)[0], 0, 0, 1.8); for (let k = 0; k < 7; k++) { const u = ((t * 1.8 + k / 7) % 1 + 1) % 1; card(out, `kd${q(u, 8)}${k % 3}`, 400, 300, smokeDraw((k % 3) + 1, q(0.7 * (1 - u), 10), "226,206,170"), O3(x - 1.1 - 2.6 * u, 0.2 + 0.4 * u, 0.1), 0.6 + 0.9 * u, 0.45 + 0.6 * u, { soft: true }); }
      arch(O3(-1.6, 0, -3.0), stand("shock", { wave: wv(1), facing: 1 })); land(O3(0.4, 0, -3.1), stand("shock", { wave: wv(2), facing: 1 }), {}, true); for (let k = 0; k < 4; k++) P(90 + k, FOLK(k), `fk${k}`, O3([3.6, 4.7, 6.6, 7.6][k], 0, -3.9), stand("shock", { wave: wv(k), headTilt: ht(k) })); break; }
    case 30: { const at = R0(0, 0.05, -3.55), n = Math.min(7, 2 + Math.floor((t - 58.2) * 2.4)); P(97, MONK, "monk", at, stand(ex<Expr>(t, [0, "neutral"], [59.4, "smile"], [TT.T_HEIN, "nervous"]), { gr: [0.34, 0.95], over: false, headTilt: ht(1, 4, 2), look: q(0.4 * Math.sin(t * 3), 3) })); fx2(`bk${n}`, 600, 320, bookD(n), R0(0, 1.19, -2.5), 0.98); fx2("ql", 170, 270, quill, R0(0.27 + 0.1 * Math.sin(t * 9), 1.26 + 0.03 * Math.sin(t * 17), -2.42), 0.2, { rot: 0.15 * Math.sin(t * 9) }); fx2("qfist", 120, 120, fistCard(1), R0(0.24 + 0.1 * Math.sin(t * 9), 1.2 + 0.03 * Math.sin(t * 17), -2.4), 0.17); glowAt(R0(-1.35, 1.42, -2.15), 0.9); glowAt(R0(1.35, 1.42, -2.15), 0.9); motes(12, R0(0, 0, 0)[0], 2, R0(0, 0, -1.6)[2], 3.4, "rgba(255,214,140,.8)"); break; }
    case 31: { junk(); const u = clamp01((t - 60.5) / 1.3); if (u < 1) mud(0.1, -1.5, lerp(1.35, 2.35, u * u), (at) => P(4, FIL(HEIN, 0.5), "heing", at, stand("shock", { wave: wv(1, 12) }), B0)); ring(0.1, -1.2, 1.3); fx2("hhat", 460, 390, hatD, O3(-0.05 + 0.05 * Math.sin(t * 2), MUCK + 0.22 + 0.03 * Math.sin(t * 3.2), -0.9), 1.0, { rot: 0.1 * Math.sin(t * 2.2) }); bubbles(5, -1.5, -0.6, -2.2, -0.6); bubbles(5, 0.7, 1.4, -2.2, -0.6); flies(3, 0.1, -2.1, -0.7, 0.7); break; }
    case 32: case 33: { // the oath, then the bill
      const cr = t >= TT.T_CRK, fa = t >= TT.T_FALL, v = Math.max(0, t - TT.T_FALL), hv = Math.max(0, t - TT.T_HAT), c = id === 33; const E = ex<Expr>(t, [0, "grin"], [63.3, "proud"], [TT.T_IF, "proud"], [65.2, "laugh"], [66.3, "grin"], [TT.T_CRK, "shock"], [67.5, "nervous"], [TT.T_FALL, "shock"]), at = O3(0, UP + 0.03 - 6 * v * v, -2);
      if (UP - 6 * v * v > 0) hein(at, fa ? { mode: "fall", expr: "shock" } : stand(E, { say: says(TT.T_IF * FPS, 67 * FPS), wave: cr ? undefined : q(t > TT.T_IF ? 0.9 + 0.05 * Math.sin(t * 9) : 0.65 + 0.1 * Math.sin(t * 5), 12), headTilt: cr ? 0 : ht(1, 5, 4) }), B0, !fa); if (!fa) { blob(out, at[0], at[1], at[2], 1); if (!cr) cup(at, 0.28); }
      if (fa && hv * hv * 6 < 5) held("hhat", 460, 390, hatD, O3(0, UP + 0.03 - 6 * hv * hv, -2), HAT[0], HAT[1] + (hv ? 0 : 0.05 * Math.sin(t * 6)), 0.05, HAT[2], { rot: hv ? 1.5 * hv : 0.05 * Math.sin(t * 5) });
      if (fa) card(out, "hole", 600, 400, holeD, O3(0, UP + 0.07, -1.85), 1.5, 1.1, { flat: true, yaw: 0 }); { const u = (t - 69.25) / 0.7; if (u > 0 && u < 1) { const k = q(u, 14); fx2(`spl${k}`, 600, 420, splashD(k), O3(0, UP + 0.3, -1.9), 1.25); } for (let k = 0; k < 3; k++) { const v = (t - 68.9 - 0.18 * k) / 1.1; if (v > 0 && v < 1) fx2(`stk${k}${q(v, 10)}`, 400, 300, smokeDraw(k + 1, 1 - v, "150,180,90"), O3(-0.35 + 0.35 * k + 0.1 * Math.sin(v * 7 + k), UP + 0.35 + 1.0 * v, -1.75), 0.42); } }
      for (const [k, x, z] of [[5, c ? -2.7 : -1.25, c ? -4.3 : -2.7], [12, c ? 2.7 : 1.25, c ? -4.4 : -2.75], [3, -2.5, -3.3], [6, 2.55, -3.3], [8, c ? 0.96 : 0.65, c ? -3.5 : -4.1], [2, c ? -0.88 : -0.7, c ? -3.5 : -4.1]] as const) if (!c || Math.abs(x) < 2.8) nob(k, O3(x, UP + 0.03, z), stand(fa ? "shock" : cr ? "nervous" : t > 65.7 ? "laugh" : "smile", { headTilt: fa ? (x < 0 ? 8 : -8) : ht(k, 6, cr ? 2 : 7), look: x < 0 ? 1 : -1, wave: !cr && k % 3 === 0 ? wv(k, 5) : undefined }));
      if (c && cr && t < TT.T_FALL + 0.2) sweat(O3(0, UP, -2), 3); if (fa) puff("hf", O3(0, UP + 0.5, -1.6), TT.T_FALL + 0.05, 1.3); motes(10, O3(0, 0, 0)[0], 6, -1.4, 5); break; }
  }
  return out;
};
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
