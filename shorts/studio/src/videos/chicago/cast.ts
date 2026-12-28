// The City That Picked Itself Up: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { trousers, BODY as KBODY, hatCard, puffDraw, staged, swap } from "../../restyle/kit";
import { PROP_DRAW, drawTwoHand } from "./toon";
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
const LAB = (v: number): Outfit => ({ jacket: ["#d8c8a8", "#8a9aa8", "#c87a5a", "#b8b088", "#7a8a6a", "#c8a060"][v % 6], pants: ["#4a5a78", "#6a4a3a", "#4a4a52"][v % 3], boots: "#3a2a24", hat: ["cap", "hair", "fedora", "cap", "hair", "cap"][v % 6], cap: ["#6a5040", "#000000", "#8a6a48", "#3f4f68", "#000000", "#7a3a34"][v % 6], hair: ["#5a3422", "#c8763a", "#2f2428", "#8a5a34"][v % 4], beard: [undefined, "#c8763a", undefined, "#5a3422"][v % 4], moustache: ["#5a3422", "#c8763a", "#2f2428", undefined][v % 4], belt: "#4a3024", buttons: "#8a7a5a", skin: SK[v % 4], build: v % 5 === 2 ? "stout" : undefined });
const GENT = (v: number): Outfit => ({ jacket: ["#3f5a78", "#6a4a5a", "#4a6a58", "#7a5a3a", "#54487a"][v % 5], pants: ["#8a8078", "#4a4450", "#6a5a50"][v % 3], boots: "#2a2024", hat: ["tophat", "fedora", "tophat", "hair", "tophat"][v % 5], cap: ["#2e2a38", "#6a4a34", "#4a3a34", "#000000", "#2e2a38"][v % 5], hair: ["#5a3422", "#8a8488", "#c8763a", "#2f2428"][v % 4], moustache: ["#5a3422", "#8a8488", undefined, "#2f2428"][v % 4], beard: v % 4 === 1 ? "#8a8488" : undefined, buttons: "#f0d070", sash: undefined, skin: SK[v % 4], build: v % 3 === 1 ? "stout" : undefined });
const LADY = (v: number): Outfit => { const c = ["#c8584c", "#4a7a9a", "#8a6aa0", "#d89a3c", "#5a8a6a"][v % 5]; return { jacket: c, dress: c, pants: c, boots: "#3a2a24", hat: ["bonnet", "ladyhat", "bonnet", "ladyhat", "bonnet"][v % 5], cap: ["#f0dfb4", "#7a3a4a", "#e8c8a0", "#4a5a78", "#f4ead0"][v % 5], hair: ["#5a3422", "#c8763a", "#2f2428", "#d8a850"][v % 4], belt: "#f4ead0", buttons: "#f4ead0", skin: SK[v % 4] }; };
const ENG: Outfit = { jacket: "#4a5a6e", pants: "#3a3a48", boots: "#2a2024", hat: "hair", hair: "#6a4a38", beard: "#6a4a38", moustache: "#6a4a38", buttons: "#f0d070", skin: SK[0] };
const SEN: Outfit = { jacket: "#3a3648", pants: "#6a6470", boots: "#2a2024", hat: "hair", hair: "#d8d2c8", moustache: "#d8d2c8", buttons: "#f6d060", sash: undefined, skin: SK[0], build: "stout" };
const PULL: Outfit = { jacket: "#2f6a5e", pants: "#4a4450", boots: "#2a2024", hat: "fedora", cap: "#5a3a2c", hair: "#5a3422", beard: "#5a3422", buttons: "#f6d060", skin: SK[0] };
const PULLB = { ...PULL, hat: "hair", look: { cut: "coat", hk: "crop", specs: false } } as Outfit, pullHat = hatCard(PULL);
const FORE: Outfit = { jacket: "#b8443c", pants: "#4a4450", boots: "#2a2024", hat: "fedora", cap: "#3a3040", hair: "#2f2428", moustache: "#2f2428", buttons: "#f6d060", belt: "#3a2a24", skin: SK[1], build: "stout" };
const VISI: Outfit = { jacket: "#8a7a4a", pants: "#5a5248", boots: "#3a2a24", hat: "tophat", cap: "#5a4a34", hair: "#c8763a", beard: "#c8763a", buttons: "#f0d070", skin: SK[0] };
const DOC: Outfit = { jacket: "#4a4450", pants: "#3a3440", boots: "#2a2024", hat: "hair", hair: "#8a8488", moustache: "#8a8488", buttons: "#c8c0b0", skin: SK[1] };
const SICK = (v: number): Outfit => ({ jacket: "#e8e2d0", pants: "#e8e2d0", boots: "#e8e2d0", hat: v % 2 ? "long" : "hair", hair: ["#5a3422", "#8a5a34", "#2f2428", "#c8763a"][v % 4], skin: ["#d8d4b0", "#c8c49a", "#d4c8a4"][v % 3] });
const NIGHTC = (v: number): Outfit => ({ jacket: ["#f0e6d0", "#c8d8e4", "#e8c8c0", "#d8e0c0"][v % 4], pants: "#f0e6d0", boots: "#f0e6d0", hat: ["beanie", "long", "beanie", "hair"][v % 4], cap: ["#c8584c", "#000000", "#4a7a9a", "#000000"][v % 4], hair: ["#5a3422", "#c8763a", "#8a8488", "#2f2428"][v % 4], moustache: v % 2 ? undefined : "#5a3422", skin: SK[v % 4] });
const MUDC = "#7a5438", MUDDY = (o: Outfit): Outfit => ({ ...o, pants: MUDC, boots: MUDC, dress: o.dress ? mix(o.dress, MUDC, 0.35) : undefined });
const ringD = (p: Pen) => { const g = p.g; g.strokeStyle = "rgba(184,140,98,.9)"; g.lineWidth = 13; g.beginPath(); g.ellipse(200, 200, 150, 150, 0, 0, 7); g.stroke(); g.fillStyle = "rgba(76,48,32,.8)"; g.beginPath(); g.ellipse(200, 200, 118, 118, 0, 0, 7); g.fill(); };
const poolD = (p: Pen) => { const P: P2[] = [[40, 150], [120, 60], [260, 40], [380, 66], [520, 40], [580, 130], [560, 240], [430, 280], [300, 262], [170, 288], [70, 240]]; p.poly(P, "#5a3a28", 12); const g = p.g; g.fillStyle = "rgba(196,170,150,.45)"; for (const [x, y, w, h] of [[230, 110, 90, 16], [420, 180, 70, 12], [170, 200, 60, 10]]) { g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill(); } };
const bubD = (p: Pen) => { p.ell(50, 50, 38, 36, "#8a6242", 9); p.ell(38, 36, 11, 8, "#d8b898", 0); };
const hatT = (p: Pen) => { p.ell(150, 170, 130, 28, "#2e2a38", 10); p.poly([[70, 30], [230, 30], [220, 168], [80, 168]], "#3a3648", 11); p.poly([[77, 126], [223, 126], [221, 160], [79, 160]], "#a8443a", 0); p.ell(150, 30, 80, 15, "#4a4660", 9); };
const jackD = (u: number) => (p: Pen) => { p.poly([[40, 330], [200, 330], [176, 250], [64, 250]], "#454a5a", 12); p.poly([[70, 250], [170, 250], [162, 200], [78, 200]], "#5a6070", 11); p.poly([[92, 200], [148, 200], [148, 60], [92, 60]], "#c4ccd6", 10); const g = p.g; g.strokeStyle = "#4c5262"; g.lineWidth = 9; for (let i = 0; i < 6; i++) { const y = 74 + ((i * 24 + u * 24) % 128); g.beginPath(); g.moveTo(97, y); g.lineTo(143, y + 12); g.stroke(); } p.poly([[66, 60], [174, 60], [174, 30], [66, 30]], "#5a6070", 11); p.stroke([[10, 226], [120, 226]], 24, INKC); p.stroke([[12, 226], [118, 226]], 13, "#a8b0bc"); };
const planD = (p: Pen) => { p.poly([[20, 30], [380, 14], [392, 262], [30, 280]], "#e8dcb8", 11); const g = p.g; g.strokeStyle = "#8a7a68"; g.lineWidth = 5; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(40 + i * 56, 40); g.lineTo(40 + i * 56, 256); g.stroke(); } g.strokeStyle = "#c0382e"; g.lineWidth = 11; for (const y of [90, 150, 210]) { g.beginPath(); g.moveTo(50, y); g.lineTo(366, y - 8); g.stroke(); } };
const rollD = (p: Pen) => { p.poly([[20, 60], [240, 20], [252, 66], [32, 108]], "#f0e2bc", 11); p.ell(26, 84, 16, 25, "#d8c48e", 9); p.poly([[120, 42], [150, 36], [160, 84], [130, 90]], "#c0463c", 7); };
const magD = (p: Pen) => { p.stroke([[150, 160], [236, 262]], 34, INKC); p.stroke([[152, 162], [234, 260]], 20, "#8a5434"); const g = p.g; g.fillStyle = "rgba(200,230,244,.55)"; g.beginPath(); g.arc(98, 98, 74, 0, 7); g.fill(); g.strokeStyle = INKC; g.lineWidth = 30; g.beginPath(); g.arc(98, 98, 76, 0, 7); g.stroke(); g.strokeStyle = "#e0b040"; g.lineWidth = 15; g.beginPath(); g.arc(98, 98, 76, 0, 7); g.stroke(); g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 11; g.beginPath(); g.arc(98, 98, 52, 3.5, 4.5); g.stroke(); };
const paperD = (p: Pen) => { p.poly([[14, 24], [200, 8], [386, 24], [390, 300], [200, 286], [10, 300]], "#f4ecd6", 11); const g = p.g; g.fillStyle = "#2a1a20"; g.font = "bold 50px serif"; g.textAlign = "center"; g.fillText("CHICAGO NEWS", 200, 78, 330); g.fillStyle = "#8a7a74"; for (let i = 0; i < 6; i++) for (const x of [40, 220]) g.fillRect(x, 108 + i * 28, 144, 11); g.fillStyle = INKC; g.fillRect(197, 90, 6, 190); };
const cupD = (p: Pen) => { p.stroke([[146, 66], [184, 60], [186, 98], [140, 108]], 26, INKC); p.stroke([[146, 66], [184, 60], [186, 98], [140, 108]], 11, "#fffaf0"); p.poly([[40, 48], [160, 48], [152, 100], [124, 138], [76, 138], [48, 100]], "#fffaf0", 10); p.ell(100, 50, 60, 13, "#a8603c", 8); p.ell(84, 92, 14, 12, "#4f7ac8", 0); p.ell(112, 98, 12, 10, "#4f7ac8", 0); p.ell(98, 78, 9, 8, "#e8574a", 0); p.ell(100, 150, 62, 13, "#fffaf0", 8); };
const cashD = (p: Pen) => { for (let i = 0; i < 3; i++) p.poly([[20 + 12 * i, 60 - 16 * i], [220 + 12 * i, 40 - 16 * i + 10], [228 + 12 * i, 130 - 16 * i], [28 + 12 * i, 150 - 16 * i]], ["#7a9a68", "#8aaa74", "#9cba84"][i], 9); p.ell(150, 78, 30, 24, "#e8f0d4", 6); p.g.fillStyle = "#3a5a3a"; p.g.font = "bold 40px serif"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.fillText("$", 150, 80); };
const noteD = (n: number) => (p: Pen) => { p.poly([[16, 20], [200, 10], [210, 256], [24, 268]], "#fbf4de", 11); const g = p.g; g.strokeStyle = INKC; g.lineWidth = 11; g.lineCap = "round"; for (let i = 0; i < n; i++) { const row = Math.floor(i / 5), k = i % 5, x = 50 + k * 28, y = 60 + row * 96; g.beginPath(); if (k === 4) { g.moveTo(40, y + 62); g.lineTo(150, y + 4); } else { g.moveTo(x, y); g.lineTo(x, y + 66); } g.stroke(); } };
const boltD = (c: string) => (p: Pen) => { p.poly([[30, 40], [270, 20], [284, 96], [44, 120]], c, 11); p.ell(38, 80, 20, 40, mix(c, "#ffffff", 0.35), 9); p.poly([[180, 60], [282, 50], [300, 250], [240, 268], [196, 240]], mix(c, "#ffffff", 0.14), 10); };
const basketD = (p: Pen) => { p.stroke([[40, 100], [70, 20], [150, 8], [220, 30], [240, 100]], 14, INKC); p.poly([[20, 96], [260, 96], [232, 200], [50, 200]], "#c8924c", 11); p.ell(90, 88, 34, 28, "#c0463c", 8); p.ell(160, 86, 38, 26, "#e8d08a", 8); p.ell(214, 90, 24, 24, "#5a8a4a", 8); };
const whisD = (p: Pen) => { p.poly([[10, 20], [70, 14], [74, 44], [40, 66], [16, 52]], "#e0b040", 8); };
const bellL = (p: Pen) => { for (const [x, r] of [[60, 0.5], [110, 0.4]] as const) p.stroke([[x, 30 + r * 10], [x + 26, 80], [x, 130]], 14, "#ffe9a0"); };
const lantD = (p: Pen) => { p.stroke([[60, 10], [60, 40]], 12, INKC); p.poly([[24, 44], [96, 44], [88, 150], [32, 150]], "#ffcf6a", 11); p.poly([[14, 150], [106, 150], [100, 174], [20, 174]], "#4a4450", 9); p.poly([[14, 28], [106, 28], [98, 48], [22, 48]], "#4a4450", 9); };
const zD = (p: Pen) => { const g = p.g; g.font = "bold 100px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 20; g.strokeText("Z", 64, 68); g.fillStyle = "#cfe0ff"; g.fillText("Z", 64, 68); };
const clothD = (p: Pen) => { p.poly([[20, 14], [240, 14], [250, 300], [200, 318], [150, 300], [100, 318], [50, 300], [10, 314]], "#c0463c", 11); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) p.ell(62 + 68 * i + (j % 2 ? 10 : -10), 58 + 64 * j, 14, 14, "#ffe9b0", 0); };
const candD = (p: Pen) => { p.poly([[44, 92], [76, 92], [76, 230], [44, 230]], "#fffaf0", 9); p.stroke([[60, 92], [60, 74]], 7, INKC); p.poly([[60, 8], [80, 52], [60, 78], [40, 52]], "#ffc22e", 8); p.ell(60, 58, 8, 13, "#fff6c8", 0); };
const levelD = (p: Pen) => { p.poly([[10, 20], [490, 20], [490, 90], [10, 90]], "#b87c44", 11); p.poly([[180, 32], [320, 32], [320, 78], [180, 78]], "#cfe88a", 8); p.ell(250, 55, 26, 15, "#f4fce0", 6); p.stroke([[214, 34], [214, 76]], 6, INKC); p.stroke([[286, 34], [286, 76]], 6, INKC); };
const splatD = (k: number) => (p: Pen) => { const a = Math.sin(Math.min(1, k) * Math.PI); for (let i = 0; i < 7; i++) { const th = -1.2 + i * 0.4, r = 60 + 110 * a * (0.7 + 0.3 * Math.sin(i * 2.7)), x = 200 + r * Math.sin(th), y = 230 - r * Math.cos(th); p.ell(x, y, 16, 20, i % 2 ? "#7a5438" : "#94694a", 7); } };
const hammerD = (p: Pen) => { p.stroke([[40, 230], [120, 60]], 30, INKC); p.stroke([[42, 226], [118, 64]], 17, "#b87c44"); p.poly([[60, 20], [176, 66], [156, 112], [42, 66]], "#8a929e", 11); };
const cigD = (p: Pen) => { p.poly([[10, 24], [130, 14], [132, 42], [12, 48]], "#8a5434", 8); p.ell(134, 28, 12, 14, "#ff9a4a", 5); };
const horse = (coat: string, mane: string, ph: number, cloth = "") => (p: Pen) => {
  const dark = mix(coat, INKC, 0.35), w = Math.PI * 2 * ph;
  const leg = (x: number, y: number, a: number, c: string) => { const kx = x + Math.sin(a) * 120, ky = y + Math.cos(a) * 120, b = a > 0 ? a * 0.3 : a * 1.4, fx = kx + Math.sin(b) * 125, fy = ky + Math.cos(b) * 125; p.line([[x, y], [kx, ky], [fx, fy]], c, 34); p.ell(fx + 4, fy + 6, 22, 14, "#2a2420", 4); };
  p.line([[200, 300], [160, 350 + 14 * Math.sin(w)], [150, 450 + 14 * Math.sin(w + 1)]], mane, 40);
  leg(250, 370, 0.5 * Math.sin(w), dark); leg(500, 370, 0.5 * Math.sin(w + Math.PI), dark); p.ell(380, 320, 200, 100, coat, 8); leg(280, 380, 0.5 * Math.sin(w + Math.PI), coat); leg(530, 380, 0.5 * Math.sin(w), coat);
  if (cloth) p.poly([[300, 226], [460, 222], [480, 400], [390, 420], [290, 404]], cloth, 9);
  const hx = 650, hy = 150 + 6 * Math.sin(w * 2); p.poly([[500, 260], [560, 230], [hx - 10, hy + 10], [hx + 40, hy + 60], [600, 330], [540, 350]], coat, 8); p.line([[520, 262], [575, 215], [hx - 14, hy + 4]], mane, 30);
  p.g.save(); p.g.translate(hx + 20, hy + 30); p.g.rotate(0.5 + 0.05 * Math.sin(w * 2)); p.ell(30, 20, 90, 42, coat, 8); p.ell(100, 30, 34, 30, mix(coat, "#ffffff", 0.15), 6); p.poly([[-40, -20], [-22, -78], [-4, -24]], coat, 6); p.ell(10, 2, 13, 13, "#ffffff", 4); p.ell(12, 2, 7, 8, INKC, 0); p.ell(118, 34, 6, 5, INKC, 0); p.line([[-10, 30], [60, 52], [120, 40]], "#3a2a1e", 8); p.g.restore();
};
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
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, fo, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else put(cam, out, t, { i, o, key, at, fo: { mode: "stroll", phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false });
    blob(out, x, y, z, 1);
  };
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, c = "#3a3440", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `b${c}${ph}`, 200, 120, bird(ph, c), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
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
  const ROOMK: Record<number, number> = { 8: 0, 10: 1, 25: 2, 27: 3, 34: 4 }, OX = s.set === "rooms" ? TT.ROOM_X[ROOMK[id] ?? 0] : 0, O3 = (x: number, y: number, z: number) => at3(s.set, OX + x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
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
  const L = TT.liftAt(id, t), { PIT, SIX, NEW } = TT;
  const bub = (n: number, cx: number, cz: number, r: number) => { for (let k = 0; k < n; k++) { const cy = 1.1 + hh(k, 3), n2 = Math.floor(t / cy + hh(k, 4)), u = ((t / cy + hh(k, 4)) % 1 + 1) % 1; if (u < 0.8) { const w = 0.17 * smooth(u / 0.5) + 0.02; card(out, "bub", 100, 100, bubD, O3(cx + r * (hh(k + n2 * 7, 5) - 0.5) * 2, w * 0.3, cz + r * 0.5 * (hh(k + n2 * 5, 6) - 0.5)), w, w); } } };
  /** somebody wading: sunk to the knees or deeper, with the ring round them */
  const wade = (x: number, z: number, dep: number, f: (at: V3) => void) => { card(out, "ring", 400, 400, ringD, O3(x, 0.04, z + 0.05), 1.25, 0.75, { flat: true, yaw: 0 }); f(O3(x, -dep, z)); };
  /** a crew at the screws: one labourer to a bar, bar and body turning together; sp = the spacing of the screws */
  const crew = (n: number, x0: number, sp: number, z = 1.0, o: { zw?: number; vx?: number; big?: Expr; off?: number } = {}) => { for (let k = 0; k < n; k++) { const x = x0 + sp * k, ph = t * 3.4 + k * 0.9, a = 0.75 * Math.sin(ph); veh("crank", "", O3(x, PIT + 0.72, z), 0.5 + a * 0.55); const wx = x + 0.62 + 0.12 * Math.sin(ph); P(100 + k + (o.off ?? 0), LAB(k + (o.off ?? 0)), `lb${(k + (o.off ?? 0)) % 12}`, O3(wx, PIT, z + (o.zw ?? 0.75)), stand(k % 4 === 0 ? "pained" : k % 4 === 2 ? "grin" : o.big ?? "stern", { gl: [1.12 * Math.sin(0.5 + a * 0.55) - 0.7 - 0.12 * Math.sin(ph), 0.74], gr: [1.12 * Math.sin(0.5 + a * 0.55) - 0.52 - 0.12 * Math.sin(ph), 0.74], tilt: q(7 * Math.sin(ph), 1), headTilt: q(5 * Math.sin(ph + 1), 2), facing: -1 }), B0); if (k % 3 === 0) sweat(O3(wx, PIT, z + (o.zw ?? 0.75)), 2); } };
  const shopper = (k: number, x: number, z: number, fo: FrontOpts, y = L) => { const o = k % 2 ? LADY(k >> 1) : GENT(k >> 1); P(40 + k, o, `sh${k}`, O3(x, y, z), fo); if (k % 2) held("bask", 280, 216, basketD, O3(x, y, z), 0.32, 0.82, 0.14, 0.42); };
  const gust = (x: number, w: number, y = PIT + 1.4) => { const c = (t * 1.1) % 1; for (let k = 0; k < 4; k++) { const u = (c + k * 0.25) % 1; card(out, `gu${k}${q(u, 8)}`, 400, 300, smokeDraw(k + 1, q(0.24 * Math.sin(u * Math.PI), 12), "222,196,164"), O3(x + w * (hh(k, 71) - 0.5) * 2, y - 0.9 + 0.6 * u, 1.9), 1.1 + u, 0.8 + 0.7 * u, { soft: true }); } };
  /** a house on its rollers going to screen right */
  const roller = (k: number, x: number, z: number) => { veh("house", String(k), O3(x, 0, z), 0); for (let i = 0; i < 6; i++) { const s0 = 1.35, off = ((-x * 0.5) % s0 + s0) % s0, lx = x - 3.6 + i * s0 + off; veh("log", "7.2", O3(lx, 0.22, z - 3.2), 0, { roll: -x / 0.44 }); } };
  const team = (x: number, z: number, n = 2) => { for (let k = 0; k < n; k++) { const ph = PH(t + k * 0.21, 1.1, 10); card(out, `hrs${k}${ph}`, 800, 640, horse(["#8a5a3c", "#c8b8a4", "#5a4038"][k % 3], ["#3a2420", "#8a7a74", "#2a1e20"][k % 3], ph), O3(x + 1.5 * k, 1.16 - 0.02 * k, z + 0.45 * k), 2.9, 2.32, { yaw: 0 }); } };
  const rope = (x0: number, y0: number, x1: number, y1: number, z: number) => card(out, `rp${Math.round((x1 - x0) * 20)}`, 400, 160, (p) => { const L: [number, number][] = [[8, 128], [110, 122], [230, 84], [392, 22]]; p.stroke(L, 15, INKC); p.stroke(L, 7, "#a87a48"); p.ell(16, 128, 15, 18, "#5a4a48", 7); }, O3((x0 + x1) / 2, (y0 + y1) / 2, z), x1 - x0, y1 - y0 + 0.25, { yaw: 0 });
  const lying = (i: number, o: Outfit, key: string, x: number, y: number, z: number, expr: Expr, dir = 1) => P(i, o, key, O3(x + dir * 1.02, y + 0.42, z), stand(expr, { headTilt: q(3 * Math.sin(t * 1.6 + i), 2) }), { ...B0, roll: (dir * Math.PI) / 2, scale: 0.92 });
  const wagonStuck = (x: number, z: number) => { veh("wagon", "", O3(x, -0.42, z), 0.25, { roll: 0.13 }); card(out, "hrsS", 800, 640, horse("#a8744c", "#4a2c24", 0.25), O3(x + 3.0, 0.72, z + 0.1), 2.9, 2.32, { yaw: 0 }); card(out, "ring", 400, 400, ringD, O3(x, 0.04, z + 0.7), 3.6, 0.9, { flat: true, yaw: 0 }); };
  const gustC = (y: number) => { for (let k = 0; k < 6; k++) { const u = ((t * 0.9 + k / 6) % 1 + 1) % 1; card(out, `gc${k}${q(u, 8)}`, 400, 300, smokeDraw((k % 5) + 1, q(0.6 * Math.sin(u * Math.PI) * (t < 29.4 ? 1 : Math.max(0, 1 - (t - 29.4) * 2)), 10), "214,184,146"), O3(-3 + 1.2 * k, y + 0.2 + 0.6 * u, 0.3), 1.6 + u, 1.2 + 0.8 * u, { soft: true }); } };
  switch (id) {
    case 1: { crew(8, -5.67, 1.62); gust(0, 5); for (const [c, k] of [[1, 0], [2, 1], [4, 2]] as const) { const x = -6.5 + (13 * (c + 0.5)) / 6, at = O3(x + 0.05 * Math.sin(t * 9 + k), 3.96 + L, -0.55); P(10 + k, k === 1 ? LADY(0) : GENT(k), `gu${k}`, at, stand(ex<Expr>(t, [0, "smile"], [0.5 + 0.2 * k, "shock"]), { wave: wv(k, 9), headTilt: ht(k, 6, 8), look: 0 }), B0); }
      P(5, FORE, "fore", O3(-4.5, 0, 3.9), stand("whistle", { wave: q(0.5 + 0.35 * Math.sin(t * 8), 8), facing: 1 })); for (let k = 0; k < 3; k++) P(20 + k, GENT(k + 1), `ow${k}`, O3(4.3 + 0.95 * k, 0, 3.7 - 0.2 * (k % 2)), stand(k ? "shock" : "nervous", { headTilt: ht(k), wave: k === 1 ? wv(1) : undefined })); puff("h1", O3(0, 0.1, 1.9), 0.25, 3); flyers(-3, 17, -8, 3, 9); break; }
    case 2: { for (const [c, k] of [[2, 0], [1, 1]] as const) { const x = -6.5 + (13 * (c + 0.5)) / 6, at = O3(x, 3.96 + L, -0.5); P(10 + k, k ? LADY(0) : GENT(0), `gu${k}`, at, stand(k ? ex<Expr>(t, [0, "shock"], [4.7, "nervous"]) : ex<Expr>(t, [0, "smile"], [TT.T_GUEST - 0.1, "shock"], [5.3, "nervous"]), { wave: k ? wv(1, 9) : undefined, headTilt: ht(k, 5, 7), look: q(0.5 * Math.sin(t * 3 + k), 4), facing: k ? -1 : 1 }), B0); if (!k) held("cup", 200, 180, cupD, at, 0.3, 1.12 + 0.03 * Math.sin(t * 14), 0.14, 0.3, { rot: 0.14 * Math.sin(t * 16) }); }
      veh("pot", "", O3(-0.68, 4.66 + L, 0.14), 0, { s: 0.7 }); veh("pot", "", O3(-3.6, 4.66 + L, 0.14), 0, { s: 0.7 }); break; }
    case 3: { for (const [k, x, z, s] of [[0, -2.4, -4, 1], [1, 2.6, -9, -1], [2, -1.0, -16, 1], [3, 1.4, 1.5, -1]] as const) wade(x + s * 0.4 * (t - 6), z, 0.35, (at) => P(30 + k, MUDDY(k % 2 ? LADY(k) : GENT(k)), `wd${k}`, at, stand(k % 2 ? "nervous" : "tired", { wave: wv(k, 5), tilt: q(6 * Math.sin(t * 4 + k), 1), headTilt: ht(k) }), B0)); wagonStuck(0.6, -5.5); for (let k = 0; k < 4; k++) P(50 + k, k % 2 ? LADY(k) : GENT(k), `bw${k}`, O3((k % 2 ? 1 : -1) * 7.9, 0.24, -1 - 4.5 * k), stand("neutral", { headTilt: ht(k, 5, 3), wave: k === 2 ? wv(2) : undefined })); flyers(0, 12, -22, 4, 9); break; }
    case 4: { bub(7, 0, 0, 1.6); const u = q(Math.sin(t * 3.2), 6); wade(-0.42 + 0.22 * (t - 8.6), -1.0, 0.62, (at) => { P(31, MUDDY(GENT(0)), "wdm", at, stand(ex<Expr>(t, [0, "pained"], [TT.T_SOUP - 0.1, "shock"]), { wave: q(0.6 + 0.3 * u, 8), tilt: 8 * u, headTilt: 5 * u }), B0); }); wade(1.15, -2.2, 0.75, (at) => P(32, MUDDY(LADY(1)), "wdl", at, stand("cry", { wave: wv(3), headTilt: ht(4) }), B0)); wade(-1.9, -3.4, 0.5, (at) => P(33, MUDDY(LAB(1)), "wdb", at, stand("tired", { tilt: 6 * u, headTilt: ht(2) }), B0)); { const k = ((t * 1.1) % 1 + 1) % 1; fx2(`sp${q(k, 8)}`, 400, 300, splatD(q(k, 8)), O3(-0.75 + 0.22 * (t - 8.6), 0.16, -0.72), 0.7); } wagonStuck(-0.4, -9.5); break; }
    case 5: { card(out, "pool", 620, 320, poolD, O3(0.35, 0.05, 0.75), 3.7, 2.9, { flat: true, yaw: 0 }); bub(7, 0.4, 0.7, 1.2); const hit = Math.sin(t * 9), y = -0.5 * (1 - glide01((t - 10.2) / 1.3)); veh("sign", "", O3(0.35, 0.35 - 0.35 * glide01((t - 10.2) / 1.5), 0)); void y; const at = O3(-0.95, 0, -0.1); P(34, MUDDY(LAB(2)), "sgn", at, stand(ex<Expr>(t, [0, "stern"], [11.5, "grin"]), { gr: [0.44, 1.5 + 0.14 * hit], facing: 1, headTilt: q(4 * hit, 2) })); held("ham", 200, 250, hammerD, at, 0.5, 1.75 + 0.14 * hit, 0.13, 0.42, { rot: -0.5 - 0.7 * hit }); P(35, GENT(2), "sg2", O3(1.72, 0, -0.7), stand("nervous", { headTilt: ht(3), facing: -1 })); break; }
    case 6: { card(out, "pool", 620, 320, poolD, O3(0.35, 0.05, 0.75), 3.7, 2.9, { flat: true, yaw: 0 }); bub(8, 0.4, 0.95, 1.1); veh("sign", "", O3(0.35, 0, 0)); { const up = glide01((t - TT.T_CHINA + 0.9) / 0.7); wade(1.02, 0.35, 1.98 - 0.72 * up - 0.03 * Math.sin(t * 3), (at) => P(35, MUDDY({ ...GENT(2), jacket: "#6a4a38" }), "sg3", at, stand(t < TT.T_CHINA - 0.1 ? "neutral" : "nervous", { headTilt: q(4 * Math.sin(t * 3), 2), look: q(0.6 * Math.sin(t * 4), 4) }), B0)); } break; }
    case 7: { const sad = t > TT.T_FUN + 0.12, l = Math.abs(Math.sin(t * 9)); for (const [k, x] of [[0, -6.0], [1, -5.05]] as const) { const at = O3(x, 0.0 + (sad ? 0 : 0.05 * l), -3.6 - 0.2 * k); P(36 + k, MUDDY(k ? GENT(0) : LAB(4)), `ha${k}`, at, stand(sad ? (k ? "sad" : "shock") : "laugh", { headTilt: sad ? (k ? 5 : -6) : q(9 * Math.sin(t * 9 + k), 1), wave: sad ? undefined : k ? wv(1, 9) : undefined, facing: k ? -1 : 1, look: sad ? 0.8 : 0 })); } break; }
    case 8: { for (const [k, x, z, d] of [[0, -2.7, -2.0, 1], [1, 0, -2.0, 1], [2, 2.7, -2.0, 1], [3, -2.7, 0.6, 1], [4, 2.7, 0.6, 1]] as const) { lying(60 + k, SICK(k), `sk${k}`, x - 0.05, 0.62, z - 0.1, k % 2 ? "sleep" : "pained", d); veh("blanket", ["#7a8a9a", "#8a7a6a", "#6a7a78"][k % 3], O3(x + 0.32, 0.6, z + 0.02), 0, { s: 0.98, sy: 1 + 0.06 * Math.sin(t * 2.6 + k) }); }
      const at = O3(0.95, 0, -0.95); P(6, DOC, "doc", at, stand("sad", { headTilt: q(-6 + 2 * Math.sin(t * 2), 2), gr: [0.4, 0.98], facing: -1, look: -0.6 })); held("cndl", 120, 240, candD, at, 0.4, 1.22, 0.12, 0.27, { rot: 0.08 * Math.sin(t * 4) }); glowAt(O3(1.35, 1.42, -0.75), 0.9); P(64, LADY(2), "nur", O3(-0.95, 0, -1.0), stand("teary", { headTilt: q(7 + 2 * Math.sin(t * 2), 2), facing: -1 })); motes(8, O3(0, 0, 0)[0], 1.9, O3(0, 0, 0)[2] - 0.8, 5, "rgba(255,226,170,.7)"); break; }
    case 9: { const x = -0.4 + 0.75 * (t - 18.9), ph = PH(t, 0.9, 10); veh("cart", "", O3(x - 1.6, 0, -2.6)); card(out, `hh${ph}`, 800, 640, horse("#4a3f4a", "#241c26", ph), O3(x + 1.75, 1.14, -2.6), 2.9, 2.32, { yaw: 0 }); walker(7, { ...DOC, hat: "tophat", cap: "#241f2c", jacket: "#2e2a38" }, "und", O3(x + 0.6, 0, -1.5), 1, 0, "sad", 0.9); for (let k = 0; k < 4; k++) P(66 + k, { ...(k % 2 ? LADY(k) : LAB(k * 3 + 1)), jacket: "#3a3444", dress: k % 2 ? "#3a3444" : undefined }, `mo${k}`, O3(-3.4 + 2.2 * k, 0, -4.6 - 0.2 * (k % 2)), stand(k % 2 ? "cry" : "sad", { headTilt: q(6 + 2 * Math.sin(t * 2 + k), 2) })); glowAt(O3(x - 0.2, 2.0, -1.9), 2.6); break; }
    case 10: { const at = O3(-0.55, 0, -1.75), w = q(0.72 + 0.14 * Math.sin(t * 7), 8); P(8, ENG, "eng", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_SEW - 0.15, "proud"]), { wave: w, facing: 1, headTilt: ht(0, 4, 5) })); for (const k of [0, 1]) P(70 + k, GENT(k * 2), `cn${k}`, O3(1.0 + 0.95 * k, 0, -1.95 - 0.1 * k), stand(k ? "nervous" : "neutral", { headTilt: ht(k + 2, 5, 4), look: -0.6, facing: -1 })); motes(10, O3(0, 0, 0)[0], 2.2, O3(0, 0, 0)[2] - 1, 5); break; }
    case 11: { const at = O3(-0.75, 0, -1.6); P(8, ENG, "eng", at, stand(ex<Expr>(t, [0, "stern"], [23.6, "nervous"], [TT.T_DRAIN - 0.1, "pained"]), { gl: [0.3, 0.94], gr: [0.56, 0.96], facing: 1, headTilt: ht(1, 5, 4), look: 0.5 })); fx2("lev", 500, 110, levelD, O3(-0.12, 0.98, -1.45), 0.9, { yaw: 0, rot: 0.02 * Math.sin(t * 5) }); card(out, "pool", 620, 320, poolD, O3(0.55, 0.04, -0.72), 2.6, 1.3, { flat: true, yaw: 0 }); { const a2 = O3(1.35, 0, -1.7); P(71, LAB(5), "bkt", a2, stand(ex<Expr>(t, [0, "neutral"], [23.8, "stern"], [TT.T_DRAIN, "shock"]), { wave: 0.4, facing: -1, headTilt: ht(2, 5, 4) })); } bub(3, 0.75, -0.7, 0.8); for (let k = 0; k < 3; k++) P(72 + k, k % 2 ? LADY(k) : GENT(k), `fl${k}`, O3([-3.6, 9.5, 12][k], 0, -6 - 1.2 * k), stand("tired", { headTilt: ht(k) })); break; }
    case 12: { for (let k = 0; k < 6; k++) { const u = t - (25.55 + 0.2 * k), y = u > 0.3 ? 0.05 * Math.abs(Math.sin((u - 0.3) * 14)) * Math.exp(-(u - 0.3) * 6) : 5 * (1 - (Math.max(0, u + 0.35) / 0.65) ** 2); if (u > -0.35) veh("pipe", "", O3(0, y, 0.12 - 5.6 * k), 0); if (k < 4) puff(`pp${k}`, O3(0, 0.2, 0.3 - 5.6 * k), 25.85 + 0.2 * k, 2.0); } const wx = 1.9; P(74, LAB(0), "pw0", O3(wx, 0, -1.6), stand("grin", { wave: wv(0, 9), headTilt: ht(0), facing: -1 })); P(75, LAB(3), "pw1", O3(-wx, 0, -2.6), stand("stern", { wave: wv(3, 9), headTilt: ht(3), facing: 1 })); P(76, LAB(4), "pw2", O3(-2.0, 0, -8), stand("grin", { wave: wv(2) })); P(8, ENG, "eng", O3(2.6, 0, -4.4), stand("proud", { wave: 0.6, facing: -1, headTilt: ht(5) })); break; }
    case 13: { for (let k = 0; k < 6; k++) veh("pipe", "", O3(0, 0, 0.12 - 5.6 * k), 0); const y = NEW * TT.fillAt(13, t), up = t > TT.T_BURY + 0.2; for (const [k, x, z] of [[0, 1.7, -2.2], [1, -1.8, -3.0], [3, 1.9, -7.5], [4, -1.6, -9]] as const) { P(74 + k, LAB(k), `pw${k}`, O3(x, y + 0.03, z), stand(up ? "grin" : "shock", { wave: wv(k, 9), tilt: q(4 * Math.sin(t * 9 + k), 1), headTilt: ht(k) })); if (k < 2) veh("barrow", "", O3(x * 0.55, y + 0.03, z + 0.5), k ? 0.5 : 2.6); } gustC(y); break; }
    case 14: { for (let k = 0; k < 6; k++) veh("pipe", "", O3(0, 0, 0.12 - 5.6 * k), 0); const sh = 0.05 * Math.sin(t * 16), y = NEW + 0.04; P(8, ENG, "eng", O3(-0.52, y, -3.4 + 0), stand("proud", { gr: [0.5, 1.0 + 2 * sh], facing: 1, headTilt: ht(0, 5, 6) })); P(9, GENT(1), "may", O3(0.55, y, -3.45), stand("laugh", { gl: [-0.52, 1.0 + 2 * sh], facing: -1, headTilt: ht(1, 6, 8) })); for (let k = 0; k < 5; k++) P(80 + k, k % 2 ? LADY(k) : LAB(k), `cl${k}`, O3(-2.3 + 1.15 * k, y, -6 - 0.3 * (k % 2)), stand("smile", { wave: wv(k, 10), headTilt: ht(k) })); break; }
    case 15: { for (let k = 0; k < 6; k++) veh("pipe", "", O3(0, 0, 0.12 - 5.6 * k), 0); const at = O3(-4.05, 0, -9.5); P(85, GENT(3), "hol", at, stand(ex<Expr>(t, [0, "smile"], [TT.T_EXC + 0.1, "shock"], [TT.T_HOLE + 0.05, "sad"]), { wave: t > TT.T_EXC + 0.3 ? wv(0, 7) : undefined, headTilt: ht(0, 6, 5), look: 0.4 })); veh("ladder", "", O3(-3.62, 0, -8.35), Math.PI / 2); P(86, LADY(1), "hl2", O3(-2.5, NEW + 0.05, -11.2), stand("shock", { headTilt: ht(3), facing: -1, wave: 0.5 })); P(87, LAB(0), "hl3", O3(-1.4, NEW + 0.04, -11.8), stand("grin", { headTilt: ht(4), wave: wv(2) })); break; }
    case 16: { const at = O3(0.1, 0, 4.4), th = t < TT.T_SENS - 0.2; P(5, FORE, "fore", at, stand(th ? "stern" : "grin", { wave: th ? undefined : 0.72, headTilt: ht(0, 5, 5), facing: 0 })); { const u = clamp01((t - TT.T_SENS + 0.25) / 0.2), k = u + 0.25 * Math.sin(u * Math.PI); if (u > 0) held("jack", 240, 350, jackD(0), at, 0.46, 1.55 + 0.1 * u, 0.15, 0.52 * k, { rot: 0.08 * Math.sin(t * 6) }); } for (const [k, x, z] of [[0, -1.02, 3.75], [1, 1.2, 3.65]] as const) P(88 + k, GENT(k), `th${k}`, O3(x, 0, z), stand(th ? "neutral" : k % 2 ? "shock" : "grin", { headTilt: th ? q(8 * Math.sin(t * 2.4 + k), 2) : ht(k), wave: th ? (k % 2 ? 0.45 : undefined) : wv(k), facing: x < 0 ? 1 : -1 })); break; }
    case 17: { crew(8, -5.67, 1.62); puff("pk", O3(0, 0.1, 1.9), TT.T_PICK, 3.4); puff("pk2", O3(-4, 0.1, 1.9), TT.T_PICK, 2.4); P(5, FORE, "fore", O3(-2.4, 0, 4.0), stand("laugh", { wave: 0.85, facing: 1 })); for (let k = 0; k < 4; k++) P(88 + k, GENT(k), `th${k}`, O3(1.6 + 1.0 * k, 0, 3.8 - 0.2 * (k % 2)), stand("shock", { wave: wv(k, 9), headTilt: ht(k) })); flyers(-3, 14, -7, 3, 8); break; }
    case 18: { for (let k = 0; k < 8; k++) { const x = -5.67 + 1.62 * k, u = clamp01((t - 38.7 - 0.2 * k) / 0.35), ph = t * 4 + k, at = O3(x + 0.62, PIT, 1.85); const at2: V3 = [at[0], at[1], at[2]]; P(100 + k, LAB(k), `lb${k}`, at2, stand(u < 1 ? "stern" : "grin", { gl: u < 1 ? undefined : [1.12 * Math.sin(0.6 + 0.4 * Math.sin(ph)) - 0.7, 0.74], gr: u < 1 ? undefined : [1.12 * Math.sin(0.6 + 0.4 * Math.sin(ph)) - 0.52, 0.74], facing: -1, tilt: q(5 * Math.sin(ph), 1), headTilt: ht(k) }), B0); veh("crank", "", O3(x, PIT + 0.72, 1.3), 0.6 + 0.4 * Math.sin(ph)); if (u < 1) held("jackS", 240, 350, jackD(0), at2, -0.36, 0.85, 0.2, 0.5); if (u > 0 && u < 1) puff(`js${k}`, O3(x, PIT + 0.2, 1.4), 38.9 + 0.2 * k, 0.7); } P(5, FORE, "fore", O3(4.6, 0, 3.7), stand("stern", { wave: wv(2, 6), facing: -1 })); break; }
    case 19: { crew(8, -5.67, 1.62, 1.0, { big: "pained" }); gust(0, 5); P(5, FORE, "fore", O3(-3.4, 0, 4.0), stand("whistle", { wave: q(0.5 + 0.35 * Math.sin(t * 9), 8), facing: 1 })); for (let k = 0; k < 4; k++) P(40 + k, k % 2 ? LADY(k) : GENT(k), `cr${k}`, O3([-4.4, 2.6, 3.6, 4.6][k], 0, 4.2 - 0.3 * (k % 2)), stand("shock", { wave: wv(k, 9), headTilt: ht(k) })); flyers(3, 13, -7, 3, 8); break; }
    case 20: { const at = O3(0.1, L, 0.62), dx = 0.18 * Math.sin((t - 44.4) * 4); P(9, { ...GENT(2), cap: "#2e2a38" }, "ins", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_SCR - 0.1, "grin"]), { wave: 0.5, facing: 1, headTilt: ht(0, 5, 4), look: 0.5 })); held("mag", 262, 290, magD, at, 0.42 + dx, 1.35, 0.16, 0.42); break; }
    case 21: { crew(21, -21, 2.0, 1.0, { off: 0 }); for (let k = 0; k < 12; k++) shopper(k, -20 + 3.1 * k, 0.72, stand(k % 3 ? "smile" : "shock", { headTilt: ht(k), wave: k % 3 === 0 ? wv(k) : undefined })); for (let k = 0; k < 12; k++) P(20 + k, k % 2 ? LADY(k) : GENT(k), `ow${k}`, O3(-19 + 2.6 * k, 0, 4.3 + 0.7 * (k % 3)), stand("shock", { wave: wv(k, 9), headTilt: ht(k) })); puff("hs", O3(-8, 0.1, 1.9), TT.T_HALF, 4); puff("hs2", O3(0, 0.1, 1.9), TT.T_HALF, 4); flyers(0, 17, -8, 4, 12); break; }
    case 22: { crew(16, -14, 2.0, 1.0, { zw: -0.0 }); for (let k = 0; k < 10; k++) P(130 + k, LAB(k + 3), `lc${k}`, O3(-13 + 2.0 * k + 0.9, PIT, -0.55), stand("stern", { wave: q(0.4 + 0.25 * Math.sin(t * 3.4 + k), 8), tilt: q(6 * Math.sin(t * 3.4 + k), 1) }), { ...B0, scale: 0.9 }); break; }
    case 23: { veh("screw", "", O3(0, PIT + 0.55 + L * 0.5, 1.0), 2.4 * (t - 50.3)); veh("crank", "", O3(0, PIT + 0.92, 1.12), -0.25 + 0.6 * glide01((t - 50.5) / 1.3)); P(100, LAB(1), "lb1", O3(0.6, PIT, 1.1), stand(ex<Expr>(t, [0, "stern"], [TT.T_TURN, "pained"], [51.6, "relief"]), { gl: [1.12 * Math.sin(-0.25 + 0.6 * glide01((t - 50.5) / 1.3)) - 0.84, 0.93], gr: [1.12 * Math.sin(-0.25 + 0.6 * glide01((t - 50.5) / 1.3)) - 0.68, 0.93], facing: -1, tilt: q(-5 + 4 * Math.sin(t * 5), 1), headTilt: ht(0, 5, 5) }), B0); sweat(O3(0.72, PIT, 1.1), 3); P(103, LAB(3), "lb3", O3(-1.2, PIT, 0.7), stand("stern", { wave: wv(3, 5), facing: 1 }), B0); break; }
    case 24: { veh("ramp", "", O3(0, 0, 1.34), 0, { sz: 1.1 }); { const u = clamp01((t - 52.4) / 1.5), y = L * glide01(u * 1.05), z = 3.35 - 2.4 * glide01(u); P(41, LADY(0), "cust", O3(0.05, y + 0.02, z), { mode: "stroll", phase: q((t * 1.6) % 1, 24), expr: "smile" }); held("bask", 280, 216, basketD, O3(0.05, y, z), 0.34, 0.82, 0.14, 0.44); } P(12, { ...GENT(3), belt: "#f4ead0", jacket: "#e8dcc0" }, "keep", O3(1.1, L, 0.55), stand("grin", { wave: wv(0, 6), facing: -1, headTilt: ht(0) })); shopper(2, -2.2, 0.65, stand("smile", { headTilt: ht(2), facing: -1 })); shopper(3, -3.2, 0.7, stand("grin", { headTilt: ht(4), wave: wv(4) })); shopper(6, 3.2, 0.7, stand("smile", { headTilt: ht(5) })); crew(2, -4, 2.0); crew(2, 2, 2.0, 1.0, { off: 4 }); break; }
    case 25: { const j = 0.035 * Math.abs(Math.sin(t * 7)), kp = O3(-0.55, j, -1.95), cu = O3(0.5, j, -0.35); P(12, { ...GENT(3), belt: "#f4ead0", jacket: "#e8dcc0" }, "keep", kp, stand("grin", { wave: wv(0, 5), facing: 1, headTilt: ht(0, 5, 5) })); held("clth", 260, 330, clothD, kp, -0.5, 0.98, 0.14, 0.5, { rot: 0.07 * Math.sin(t * 5) }); P(41, LADY(1), "cust2", cu, stand(ex<Expr>(t, [0, "smile"], [TT.T_SHOP, "laugh"]), { wave: q(0.6 + 0.14 * Math.sin(t * 6), 8), facing: -1, headTilt: ht(1, 6, 5) })); held("bask", 280, 216, basketD, cu, 0.36, 0.78, 0.14, 0.44); P(42, GENT(0), "cust3", O3(-1.75, j, -0.4), stand("proud", { headTilt: ht(3, 5, 4) })); veh("chand", "", O3(0, 4.2, -1.6), 0, { roll: 0.14 * Math.sin(t * 6), pitch: 0.06 * Math.sin(t * 5) }); motes(10, O3(0, 0, 0)[0], 2, O3(0, 0, 0)[2] - 1, 5); break; }
    case 26: { crew(8, -5.67, 1.62); P(13, { ...GENT(4), jacket: "#8a3a34" }, "port", O3(0.55, L, 0.75), stand("smile", { wave: wv(0, 7), headTilt: ht(0) })); shopper(3, -1.4, 0.75, stand("smile", { headTilt: ht(2) })); shopper(4, 2.3, 0.75, stand("proud", { headTilt: ht(3) })); for (const [c, k] of [[1, 0], [2, 1], [4, 2]] as const) P(10 + k, k ? GENT(k) : LADY(0), `gx${k}`, O3(-6.5 + (13 * (c + 0.5)) / 6, 3.96 + L, -0.55), stand("smile", { wave: wv(k, 7), headTilt: ht(k) }), B0); P(5, FORE, "fore", O3(-2.3, 0, 3.2), stand("whistle", { wave: wv(1, 8), facing: 1 })); flyers(2, 16, -8, 3, 9); break; }
    case 27: { const j = 0.03 * Math.abs(Math.sin(t * 6)), at = O3(0, 0.12 + j, -1.55); P(3, SEN, "sen", at, { mode: "sit", expr: ex<Expr>(t, [0, "proud"], [58.3, "nervous"]), headTilt: ht(0, 4, 3), look: t > 58.3 ? 0.7 : 0, gl: [-0.37, 0.36], gr: [0.37, 0.36] }, B0); held("pap", 400, 310, paperD, at, 0.0, 0.33 + 0.012 * Math.sin(t * 12), 0.32, 0.8, { rot: 0.02 * Math.sin(t * 9) }); fx2("cup", 200, 180, cupD, O3(-1.75, 1.05 + j, -1.4), 0.36, { rot: 0.07 * Math.sin(t * 15) }); veh("chand", "", O3(-0.6, 4.3, -1.8), 0, { roll: 0.16 * Math.sin(t * 5), pitch: 0.05 * Math.sin(t * 4) }); break; }
    case 28: { const x = -6.5 + (13 * 2.5) / 6, at = O3(x, 3.96 + L, -0.5); P(3, SEN, "sen", at, stand(ex<Expr>(t, [0, "proud"], [59.6, "shock"]), { headTilt: ht(0, 5, 4), look: t > 59.5 ? 0 : 0.5, wave: 0.45 }), B0); held("cig", 150, 60, cigD, at, 0.42, 1.0, 0.14, 0.2, { rot: 0.4 }); crew(8, -5.67, 1.62, 1.0, { big: "pained" }); gust(0, 4); P(13, { ...GENT(4), jacket: "#8a3a34" }, "port", O3(2.3, L, 0.75), stand("smile", { headTilt: ht(0) })); break; }
    case 29: { const x = TT.HOUSEX(29, t); roller(2, x, -0.8); team(x + 5.1, 0.0); rope(x + 3.3, 0.75, x + 5.95, 1.5, 0.12); P(77, LAB(5), "drv", O3(x + 3.9, 0, 1.6), stand("grin", { wave: wv(0, 7), facing: 1, headTilt: ht(0) })); P(78, LAB(0), "psh", O3(x - 3.2, 0, 0.9), stand("pained", { wave: 0.5, facing: 1, tilt: q(8 + 3 * Math.sin(t * 6), 1) })); sweat(O3(x - 3.2, 0, 0.9), 2); smoke("ch", O3(x + 1.0, 7.1, -3.9), 4, 1.8, 0.8, 1.6, -1.2, 0); break; }
    case 30: { const x = TT.HOUSEX(30, t); roller(2, x, -0.8); team(x + 5.1, 0.0); rope(x + 3.3, 0.75, x + 5.95, 1.5, 0.12); P(43, LADY(3), "hwife", O3(x, 0.8, -0.1 + 0.16), stand("smile", { wave: wv(0, 7), headTilt: ht(0) }), B0); walker(77, LAB(5), "drv", O3(x + 3.2, 0, 1.5), 1, 0, "grin", 1.5); for (let k = 0; k < 4; k++) P(44 + k, k % 2 ? GENT(k) : LADY(k), `lk${k}`, O3(-6 + 3.6 * k, 0, -6.3), stand("shock", { headTilt: ht(k), wave: wv(k) })); smoke("ch", O3(x + 1.0, 7.1, -3.9), 4, 1.8, 0.8, 1.6, -1.6, 0); for (let k = 0; k < 3; k++) { const u = ((t * 1.3 + k / 3) % 1 + 1) % 1; card(out, `rd${q(u, 8)}${k}`, 400, 300, smokeDraw(k + 1, q(0.5 * (1 - u), 10), "214,188,150"), O3(x - 3.4 - 0.8 * u - 0.5 * k, 0.25 + 0.3 * u, 0.7), 0.9 + u, 0.7 + 0.7 * u, { soft: true }); } break; }
    case 31: { const x = TT.HOUSEX(31, t), n = t > 67.9 ? 1 : 0, at = O3(-0.3, 0.16, 4.5); roller(4, x, -1.4); if (x > -9) team(x + 5.1, -0.6); rope(x + 3.3, 0.75, x + 5.95, 1.5, -0.48); P(14, VISI, "vis", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_SAW, "shock"], [68.8, "grin"]), { wave: 0.42, look: q(clamp01((x + 6) / 9) * 2 - 1, 5), headTilt: q(6 * (clamp01((x + 6) / 9) - 0.5), 2) })); held(`nb${n}`, 224, 280, noteD(n), at, 0.36, 1.05, 0.15, 0.34); break; }
    case 32: { const n = Math.min(9, 6 + Math.max(0, Math.floor((t - 69.75) / 0.3))), at = O3(-0.5, 0, 8.6); for (let k = 0; k < 9; k++) { const z = 0.2 - 6.6 * k + 1.1 * (t - 69.7), x = k % 2 ? 3.3 : -3.1; if (z > 4) continue; veh("house", `${(k * 2 + 1) % 5}z`, O3(x, 0, z), 0); for (let i = 0; i < 3; i++) veh("log", "6.2", O3(x, 0.22, z + 0.6 - 1.7 * i), Math.PI / 2, { }); if (k < 4) smoke(`c${k}`, O3(x + 1, 7.1, z - 3.1), 3, 1.8, 0.8, 1.6, -0.8, 0); } P(14, VISI, "vis", at, stand(ex<Expr>(t, [0, "shock"], [TT.T_NINE, "laugh"]), { wave: wv(0, 7), headTilt: ht(0, 5, 6), facing: 1 })); held(`nb${n}`, 224, 280, noteD(n), at, -0.4, 1.05, 0.15, 0.4); P(77, LAB(5), "drv", O3(0.6, 0, 2.6), stand("grin", { wave: wv(2, 7) })); break; }
    case 33: { const at = O3(0.05, 0, 4.2); P(15, PULL, "pull", at, stand(ex<Expr>(t, [0, "proud"], [TT.T_PULL - 0.1, "grin"]), { wave: t > TT.T_PULL - 0.1 ? q(0.72 + 0.06 * Math.sin(t * 6), 12) : 0.45, headTilt: ht(0, 4, 3), facing: 1 })); held("roll", 270, 126, rollD, at, -0.36, 0.95, 0.15, 0.56, { rot: 0.35 }); for (let k = 0; k < 4; k++) P(100 + k, LAB(k), `lb${k}`, O3([-0.74, 0.86, -3.4, 3.6][k], 0, 3.1 - 0.15 * (k % 2)), stand("grin", { wave: wv(k, 9), headTilt: ht(k) })); for (let k = 0; k < 3; k++) shopper(k + 2, [-1.25, 1.15, 3.4][k], 0.7, stand("smile", { wave: wv(k + 3), headTilt: ht(k) })); flyers(0, 13, -7, 3, 8); break; }
    case 34: { const j = 0.03 * Math.sin(t * 8); for (const [k, c, y] of [[0, 0, 0.66], [1, 0, 2.36], [2, 3, 0.66], [3, 3, 2.36], [4, -3, 0.66], [5, -3, 2.36]] as const) { P(90 + k, NIGHTC(k), `nc${k}`, O3(c + 1.22, y + 0.5, -2.36), stand("sleep", { headTilt: q(3 * Math.sin(t * 1.6 + k), 2) }), { ...B0, roll: Math.PI / 2, scale: 0.92 }); veh("blanket", ["#c0463c", "#4a7a9a", "#5a8a6a", "#c89a44"][k % 4], O3(c + 0.42, y - 0.02, -2.5), Math.PI, { s: 0.9, sy: 1.15 + 0.12 * Math.sin(t * 2.4 + k) }); for (let i = 0; i < 2; i++) { const u = ((t * 0.55 + i * 0.5 + k * 0.23) % 1 + 1) % 1, sz = 0.3 * Math.sin(Math.min(1, u * 1.15) * Math.PI); if (sz > 0.03) fx2("zz", 128, 136, zD, O3(c - 0.6 + 0.35 * u, y + 0.72 + 0.6 * u, -1.75), sz, { rot: 0.2 * Math.sin(t * 2 + i) }); } }
      const at = O3(0.62 + j, 0.02, -0.7); P(15, PULL, "pull", at, stand(ex<Expr>(t, [0, "proud"], [TT.T_RICH - 0.1, "grin"]), { wave: 0.5, headTilt: q(4 * Math.sin(t * 2.4), 2), tilt: q(2 * Math.sin(t * 4), 1) })); if (t > TT.T_RICH - 0.2) held("cash", 262, 160, cashD, at, -0.3, 0.98 + 0.02 * Math.sin(t * 9), 0.15, 0.46 * Math.min(1, pop(t, TT.T_RICH - 0.2)), { rot: 0.12 }); glowAt(O3(-1.5, 3.4, -1.4), 1.4); glowAt(O3(1.5, 3.4, -1.4), 1.4); break; }
    case 35: { for (const [n, x] of [[1, 0], [2, 16.4], [2, -16.4]] as const) veh("car", String(n), O3(x, 0.03 * Math.sin(t * 11 + x), 0)); smoke("tr", O3(16, 6.2, -0.5), 9, 1.5, 3.2, 1.6, -30, 0, "150,150,176", 0.55); for (let k = 0; k < 6; k++) { const u = ((t * 1.6 + k / 6) % 1 + 1) % 1; card(out, "spd", 300, 24, (p) => p.stroke([[6, 12], [294, 12]], 9, "rgba(210,220,255,.5)"), O3(12 - 24 * u, 0.6 + 1.0 * hh(k, 41), 2.2), 1.8, 0.1, { yaw: 0, soft: true }); } break; }
    case 36: { // the last gag: one more turn, the house jumps, and he goes up with his hat
      const up = clamp01((t - 82.7) / 0.16), hop = up * (0.5 * Math.abs(Math.sin((t - 82.7) * 5.2)) * Math.exp(-1.5 * Math.max(0, t - 82.7))), at = O3(0.1, hop, 3.9), wk = t > TT.T_PRAC + 0.35, ph = t * 3.4, jq = q(((ph * 0.4) % 1 + 1) % 1, 6);
      P(15, up ? PULLB : PULL, up ? "pullb" : "pull", at, stand(up ? "laugh" : wk ? "grin" : ex<Expr>(t, [0, "proud"], [TT.T_PRAC - 0.1, "grin"]), up ? { gl: [-0.6, 1.72], gr: [0.62, 1.6], facing: 1 } : { gr: [0.38, 0.5 + 0.05 * Math.sin(ph)], headTilt: ht(0, 4, 3), facing: 1 }));
      if (up) held("hatp", 460, 390, pullHat, at, -0.6, 1.95 + 0.05 * Math.sin(t * 15), 0.14, 1.0, { rot: 0.35 + 0.12 * Math.sin(t * 15) });
      card(out, `jk${jq}`, 240, 350, jackD(jq), O3(0.72, 0.44, 4.05), 0.6, 0.875, { yaw: 0 }); blob(out, 0.72, 0, 4.0, 1); crew(21, -21, 2.0); for (let k = 0; k < 12; k++) shopper(k, -16 + 2.9 * k, 0.72, stand("smile", { headTilt: ht(k), wave: wv(k) })); gust(0, 6); flyers(-4, 19, -8, 4, 12, "#4a3a44"); break; }
  }
  return out;
};
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
