// The Rainmaker Who Flooded San Diego: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { trousers, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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
const RED = "#c8303a", MOU = "#4a3428";
const HAT: Outfit = { jacket: "#2f7a80", pants: "#4a4458", boots: "#4a3020", hat: "fedora", cap: "#f0dca8", hair: "#6a4228", buttons: "#f0c850", belt: "#f4ead0", skin: SK[0] };
const MUDH: Outfit = { ...HAT, jacket: "#3f6e6a", pants: "#6e4c32", boots: "#5a3c28", cap: "#d8bc88" };
const MAYOR: Outfit = { jacket: "#7a3a4a", pants: "#4a3440", boots: "#1c1a22", hat: "tophat", cap: "#3a2f3c", hair: "#c8c0b8", moustache: "#d8d0c8", buttons: "#f0c850", belt: "#f4ead0", skin: "#f4c8a8", build: "stout" };
const COUN = (v: number): Outfit => ({ jacket: ["#5a6a4a", "#a8703c", "#4a5a7a", "#6a4a6a"][v % 4], pants: ["#4a4a40", "#5a4434", "#3a4458", "#4a3a4a"][v % 4], boots: "#2a2024", hat: v % 2 ? "hair" : "boater", cap: BND(v), hair: ["#8a8488", "#5a3422", "#c8763a", "#2f2428"][v % 4], moustache: ["#8a8488", undefined, "#c8763a", "#2f2428"][v % 4], beard: v === 3 ? "#2f2428" : undefined, buttons: "#e8d8b0", belt: "#f4ead0", skin: SK[[1, 0, 3, 2][v % 4]], build: v === 1 ? "stout" : undefined });
const LAW = (v: number): Outfit => ({ jacket: v ? "#3a4a6a" : "#33303e", pants: v ? "#3a4458" : "#33303e", boots: "#1c1a22", hat: "hair", hair: v ? "#c8763a" : "#3a3440", moustache: v ? undefined : "#3a3440", buttons: "#d8c8a0", belt: "#f4f0e4", skin: SK[v ? 3 : 0] });
const JUDGE: Outfit = { jacket: "#2f2838", dress: "#2f2838", pants: "#2f2838", boots: "#1f1a24", hat: "hair", hair: "#e4ded4", moustache: "#e4ded4", buttons: "#2f2838", skin: SK[1], build: "stout" };
const WEATH: Outfit = { jacket: "#f0ece0", pants: "#5a6478", boots: "#2a2a34", hat: "hair", hair: "#5a3422", moustache: "#5a3422", belt: "#c8743c", buttons: "#c8743c", skin: SK[2] };
const MAN = (v: number): Outfit => ({ jacket: ["#5a7a9a", "#c8a878", "#7a8a6a", "#b86a54", "#8a7a9a", "#d8c8a4"][v % 6], pants: ["#5a5460", "#8a7a68", "#4a5468"][v % 3], boots: "#3a2a24", hat: v % 2 ? "cap" : "boater", cap: v % 2 ? ["#6a5a4a", "#4a6a94", "#8a4a3c"][v % 3] : BND(v), hair: ["#5a3422", "#2f2428", "#c8763a", "#8a8488"][v % 4], moustache: [undefined, "#2f2428", "#c8763a", undefined, "#5a3422"][v % 5], buttons: "#f0e0c0", skin: SK[v % 4], build: v % 4 === 1 ? "stout" : undefined });
const LADY = (v: number): Outfit => { const c = ["#c8584c", "#4a7a9a", "#8a6aa0", "#d89a3c", "#5a8a6a"][v % 5]; return { jacket: c, dress: c, pants: c, boots: "#3a2a24", hat: "ladyhat", cap: ["#f0dfb4", "#7a3a4a", "#e8c8a0", "#4a5a78", "#f4ead0"][v % 5], hair: ["#5a3422", "#c8763a", "#2f2428", "#d8a850"][v % 4], belt: "#f4ead0", buttons: "#f4ead0", skin: SK[v % 4] }; };
const BOY = (v: number): Outfit => ({ jacket: ["#4a7a6a", "#a8804a", "#4a6a94"][v % 3], pants: "#5a5060", boots: "#3a2a24", hat: "cap", cap: ["#5a6a7a", "#8a5a44", "#7a4a5a"][v % 3], hair: ["#5a3422", "#c8763a"][v % 2], buttons: "#e8d8b0", belt: "#4a3024", skin: SK[v % 4], build: "kid" });
const DRIV: Outfit = { jacket: "#4a6a9a", pants: "#3f5a84", boots: "#1f1a24", hat: "cap", cap: "#3a4a68", hair: "#8a8488", moustache: "#8a8488", buttons: "#f0c850", belt: "#2a2430", skin: SK[1], build: "stout" };
const bare = (o: Outfit): Outfit => ({ ...o, hat: "hair" });

// ---------------- props ----------------
const BND = (v: number) => ["#2f4a8a", "#c8303a", "#2f2428", "#3f7a5a", "#8a4a3c", "#5a3a6a"][v % 6];
const word1 = (p: Pen, s: string, x: number, y: number, px: number, c = INKC, font = "serif") => { const g = p.g; g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px ${font}`; g.fillText(s, x, y); };
const g3 = (p: Pen, f: () => void) => { p.g.save(); f(); p.g.restore(); };
const smack = (p: Pen) => { const P: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10, r = i % 2 ? 108 : 186; P.push([200 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.92]); } p.poly(P, "#ffd84a", 13); const Q: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10 + 0.1, r = i % 2 ? 60 : 112; Q.push([200 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.92]); } p.poly(Q, "#fff6d0", 0); };
/** umbrella 360 x 380: the handle ends at (180, 366) */
const umbD = (c: string, c2: string) => (p: Pen) => { p.stroke([[180, 60], [180, 346]], 19, INKC); p.stroke([[180, 60], [180, 346]], 9, "#c8924c"); p.arc(196, 346, 16, 16, 0, 180, 10); const top: P2[] = []; for (let i = 0; i <= 16; i++) { const a = Math.PI + (i * Math.PI) / 16; top.push([180 + 164 * Math.cos(a), 176 + 146 * Math.sin(a)]); } const bot: P2[] = []; for (let i = 0; i < 4; i++) for (let j = 1; j <= 5; j++) { const u = (i + j / 5) / 4; bot.push([344 - 328 * u, 176 - 24 * Math.sin((j / 5) * Math.PI)]); } p.poly([...top, ...bot], c, 13); for (const [x0, x1] of [[98, 152], [262, 208]] as const) p.poly([[180, 32], [x0, 176], [x1, 164], [180, 40]], c2, 0); for (const x of [98, 180, 262]) p.stroke([[180, 32], [x, 174]], 6, INKC); p.stroke([[180, 32], [180, 12]], 11, INKC); };
/** blown inside out */
const umbI = (c: string) => (p: Pen) => { p.stroke([[180, 150], [180, 346]], 19, INKC); p.stroke([[180, 150], [180, 346]], 9, "#c8924c"); p.arc(196, 346, 16, 16, 0, 180, 10); p.poly([[180, 176], [60, 120], [18, 26], [70, 62], [118, 18], [156, 66], [196, 20], [238, 66], [290, 22], [306, 74], [346, 40], [302, 126]], c, 13); for (const [x, y] of [[18, 26], [118, 18], [196, 20], [290, 22], [346, 40]] as const) p.stroke([[180, 172], [x, y]], 6, INKC); };
const caseD = (p: Pen) => { p.arc(150, 46, 40, 34, 180, 360, 15); p.poly([[16, 48], [284, 48], [288, 218], [12, 218]], "#a8643a", 13); for (const x of [70, 230]) p.poly([[x - 14, 50], [x + 14, 50], [x + 14, 216], [x - 14, 216]], "#7a4426", 6); for (const x of [70, 230]) p.poly([[x - 11, 110], [x + 11, 110], [x + 11, 136], [x - 11, 136]], "#f0c850", 5); p.poly([[98, 104], [202, 104], [202, 160], [98, 160]], "#fbf4e2", 6); word1(p, "C. HATFIELD", 150, 133, 15, INKC, "sans-serif"); };
/** a stand of bottles, 420 x 250 */
const botD = (p: Pen) => { const C = ["#7ac07a", "#c87ac0", "#f0a840", "#6ab0e0", "#e86a5a"]; for (let i = 0; i < 5; i++) { const x = 52 + i * 79, h = [120, 150, 104, 138, 118][i], y = 206 - h; p.poly([[x - 11, y], [x + 11, y], [x + 11, y + 32], [x + 29, y + 58], [x + 29, 206], [x - 29, 206], [x - 29, y + 58], [x - 11, y + 32]], "#e4f2f2", 10); p.poly([[x - 23, y + 76], [x + 23, y + 76], [x + 23, 200], [x - 23, 200]], C[i], 0); p.poly([[x - 13, y - 14], [x + 13, y - 14], [x + 12, y + 6], [x - 12, y + 6]], "#a8743f", 6); p.poly([[x - 20, 140], [x + 20, 140], [x + 20, 172], [x - 20, 172]], "#fbf4e2", 5); word1(p, "?", x, 158, 27); } p.poly([[8, 200], [412, 200], [412, 240], [8, 240]], "#8a5636", 11); };
const flaskD = (p: Pen) => { p.poly([[76, 12], [124, 12], [124, 80], [186, 220], [170, 244], [30, 244], [14, 220], [76, 80]], "#e4f2f2", 11); p.poly([[56, 140], [144, 140], [176, 218], [164, 234], [36, 234], [24, 218]], "#c87ac0", 0); p.ell(80, 180, 11, 11, "#f0c8ec", 0); p.ell(118, 204, 8, 8, "#f0c8ec", 0); p.poly([[66, 8], [134, 8], [134, 26], [66, 26]], "#f4faf8", 8); };
/** a small rain cloud, 420 x 380 */
const cloudD = (ph: number, dark = false) => (p: Pen) => { const c = dark ? "#6a7488" : "#c4ccd8"; for (let i = 0; i < 6; i++) { const y = 210 + ((i * 53 + ph * 160) % 160); p.stroke([[86 + i * 50, y], [78 + i * 50, y + 34]], 11, "#5aa8d8"); } const B: [number, number, number][] = [[90, 150, 62], [170, 104, 82], [262, 110, 76], [334, 154, 58], [210, 164, 70]]; for (const [x, y, r] of B) p.ell(x, y, r + 11, r * 0.86 + 11, INKC, 0); for (const [x, y, r] of B) p.ell(x, y, r, r * 0.86, c, 0); p.ell(160, 86, 40, 24, dark ? "#8a94a8" : "#e8eef4", 0); };
const bagD = (p: Pen) => { p.poly([[112, 66], [188, 66], [216, 20], [150, 36], [86, 18]], "#d8b878", 11); p.poly([[106, 74], [194, 74], [272, 190], [262, 286], [206, 308], [94, 308], [38, 286], [28, 190]], "#e0c088", 13); p.poly([[96, 62], [204, 62], [204, 86], [96, 86]], "#a8643a", 9); word1(p, "$10,000", 150, 206, 58, "#4a6a3a", "sans-serif"); };
const offerD = (p: Pen) => { p.poly([[14, 14], [386, 14], [386, 286], [14, 286]], "#fbf4e2", 12); p.poly([[32, 32], [368, 32], [368, 268], [32, 268]], null, 6); word1(p, "MY PRICE", 200, 82, 48, "#5a3a34"); word1(p, "$10,000", 200, 172, 84, RED, "sans-serif"); p.stroke([[90, 236], [310, 236]], 7, "#a89a8a"); };
/** the easel with the plan of the lake: 520 x 700 */
const easelD = (p: Pen) => { for (const [a, c] of [[[120, 470], [70, 690]], [[400, 470], [450, 690]], [[260, 470], [260, 660]]] as [P2, P2][]) { p.stroke([a, c], 28, INKC); p.stroke([a, c], 14, "#a8743f"); } p.poly([[16, 20], [504, 20], [504, 480], [16, 480]], "#f6ecd0", 13); word1(p, "MORENA RESERVOIR", 260, 66, 42, "#5a3a34"); p.poly([[60, 170], [150, 120], [300, 130], [430, 170], [466, 260], [400, 330], [290, 320], [220, 390], [110, 360], [50, 270]], "#d8b478", 10); p.poly([[190, 238], [270, 226], [300, 252], [262, 284], [200, 276]], "#5aa8d8", 8); g3(p, () => { p.g.setLineDash([16, 12]); p.stroke([[88, 186], [158, 146], [296, 154], [410, 188], [436, 256], [388, 306]], 8, "#4a8ab8"); }); word1(p, "FULL", 360, 210, 34, "#3a6a9a", "sans-serif"); p.stroke([[60, 430], [460, 430]], 8, "#a89a8a"); };
const contractD = (web: boolean) => (p: Pen) => { p.poly([[14, 12], [426, 12], [426, 548], [14, 548]], "#fbf4e2", 12); word1(p, "CONTRACT", 220, 66, 56, "#4a2c34"); for (let i = 0; i < 6; i++) p.stroke([[52, 124 + i * 36], [i % 3 === 2 ? 290 : 388, 124 + i * 36]], 8, "#b8aa9a"); for (const [y, s] of [[404, "THE CITY"], [496, "THE RAINMAKER"]] as const) { p.g.fillStyle = "#4a6a9a"; p.g.textAlign = "left"; p.stroke([[52, y], [388, y]], 7, INKC); p.g.font = "bold 24px sans-serif"; p.g.textBaseline = "middle"; p.g.fillText(s, 54, y + 22); if (!web) word1(p, "X", 70, y - 22, 38, RED, "sans-serif"); } if (web) { for (const [a, c] of [[[426, 12], [250, 120]], [[426, 12], [330, 170]], [[426, 12], [414, 190]], [[426, 12], [230, 40]]] as [P2, P2][]) p.stroke([a, c], 5, "#c8c4d0"); for (const k of [0.45, 0.8]) p.stroke([[426 - 196 * k, 12 + 28 * k], [426 - 176 * k, 12 + 108 * k], [426 - 96 * k, 12 + 158 * k], [426 - 12 * k, 12 + 178 * k]], 5, "#c8c4d0"); } };
/** the paper on the desk, seen from above: 560 x 720 */
const releaseD = (p: Pen) => { p.poly([[14, 12], [546, 12], [546, 708], [14, 708]], "#fbf4e2", 13); word1(p, "AGREEMENT", 280, 76, 70, "#4a2c34"); for (let i = 0; i < 8; i++) p.stroke([[60, 150 + i * 44], [i % 4 === 3 ? 360 : 500, 150 + i * 44]], 9, "#b8aa9a"); p.stroke([[60, 610], [500, 610]], 9, INKC); word1(p, "X", 92, 580, 58, RED, "sans-serif"); word1(p, "SIGN HERE", 300, 656, 46, "#4a6a9a", "sans-serif"); };
/** the bill that keeps on unrolling: 460 x 1500, `n` 0..1 shows more */
const longD = (n: number) => (p: Pen) => { const H = 260 + 1210 * n; p.poly([[24, 14], [436, 14], [436, H], [24, H]], "#fbf4e2", 13); word1(p, "DAMAGE", 230, 76, 78, "#4a2c34"); const R = ["ROADS", "BRIDGES", "RAILWAY", "FARMS", "DAM", "HOUSES", "PIPES", "BOATS"]; for (let i = 0; i < 8; i++) { const y = 160 + i * 116; if (y > H - 60) break; g3(p, () => { p.g.fillStyle = "#5a4a50"; p.g.textAlign = "left"; p.g.textBaseline = "middle"; p.g.font = "bold 46px sans-serif"; p.g.fillText(R[i], 62, y); }); word1(p, "$".repeat(1 + (i % 3)), 368, y, 50, RED, "sans-serif"); p.stroke([[60, y + 46], [400, y + 46]], 6, "#c8baa8"); } if (n > 0.93) { p.poly([[50, 1130], [410, 1130], [410, 1400], [50, 1400]], "#ffe08a", 11); word1(p, "TOTAL", 230, 1188, 58, "#4a2c34", "sans-serif"); word1(p, "$3,500,000", 230, 1300, 66, "#c8202a", "sans-serif"); } p.poly([[8, H - 22], [452, H - 22], [452, H + 14], [8, H + 14]], "#e8dcc0", 10); };
/** a balance: the bag on the left, the flooded house on the right; tilt in radians */
const scaleD = (a: number) => (p: Pen) => { const cx = 400, cy = 150, L = 270, dy = L * Math.sin(a), dx = L * Math.cos(a); p.stroke([[cx, cy], [cx, 620]], 40, INKC); p.stroke([[cx, cy], [cx, 616]], 24, "#d8a040"); p.poly([[270, 600], [530, 600], [560, 650], [240, 650]], "#d8a040", 13); p.stroke([[cx - dx, cy - dy], [cx + dx, cy + dy]], 36, INKC); p.stroke([[cx - dx, cy - dy], [cx + dx, cy + dy]], 21, "#e8b850"); p.ell(cx, cy, 30, 30, "#f8d880", 10);
  const pan = (x: number, y: number, f: () => void) => { p.stroke([[x, y], [x - 96, y + 250]], 7, INKC); p.stroke([[x, y], [x + 96, y + 250]], 7, INKC); f(); p.poly([[x - 122, y + 246], [x + 122, y + 246], [x + 76, y + 300], [x - 76, y + 300]], "#e8b850", 12); };
  pan(cx - dx, cy - dy, () => g3(p, () => { p.g.translate(cx - dx - 75, cy - dy + 92); p.g.scale(0.5, 0.5); bagD(p); }));
  pan(cx + dx, cy + dy, () => { const x = cx + dx, y = cy + dy; p.poly([[x - 52, y + 170], [x + 40, y + 160], [x + 48, y + 238], [x - 44, y + 246]], "#e8c088", 9); p.poly([[x - 68, y + 172], [x - 8, y + 116], [x + 54, y + 158]], "#c0603c", 9); p.poly([[x - 112, y + 246], [x - 104, y + 206], [x - 74, y + 222], [x - 50, y + 196], [x - 18, y + 224], [x + 12, y + 200], [x + 44, y + 224], [x + 74, y + 198], [x + 112, y + 246]], "#a87e58", 9); }); };
const bucketD = (p: Pen) => { p.arc(120, 70, 88, 60, 180, 360, 9); p.poly([[24, 66], [216, 66], [186, 226], [54, 226]], "#8a9ab0", 12); p.ell(120, 66, 96, 24, "#5a6a80", 10); p.stroke([[48, 116], [192, 116]], 9, "#6a7a90"); };
const fishD = (p: Pen) => { p.poly([[20, 70], [70, 40], [70, 110]], "#f4ead4", 9); p.stroke([[66, 75], [230, 75]], 13, INKC); p.stroke([[66, 75], [230, 75]], 6, "#f4ead4"); for (let i = 0; i < 5; i++) { p.stroke([[96 + i * 26, 44], [96 + i * 26, 106]], 12, INKC); p.stroke([[96 + i * 26, 46], [96 + i * 26, 104]], 5, "#f4ead4"); } p.poly([[226, 40], [286, 60], [292, 78], [280, 96], [226, 110]], "#f4ead4", 9); p.ell(256, 66, 8, 8, INKC, 0); };
const paddleD = (p: Pen) => { p.stroke([[60, 10], [60, 300]], 30, INKC); p.stroke([[60, 12], [60, 300]], 17, "#c8924c"); p.poly([[24, 280], [96, 280], [100, 392], [20, 392]], "#b07c44", 11); };
const hammerD = (p: Pen) => { p.stroke([[120, 300], [120, 80]], 32, INKC); p.stroke([[120, 298], [120, 82]], 18, "#c8924c"); p.poly([[40, 34], [200, 34], [200, 104], [40, 104]], "#6a7486", 12); };
const penD = (p: Pen) => { p.poly([[20, 180], [36, 150], [150, 16], [172, 34], [60, 168]], "#2f4a7a", 9); p.poly([[20, 180], [36, 150], [58, 168]], "#f0c850", 6); };
const boltD = (p: Pen) => { p.poly([[210, 0], [120, 330], [190, 330], [90, 620], [160, 610], [70, 940], [300, 520], [220, 530], [330, 250], [250, 262], [320, 0]], "#fffbe0", 0); };
const sunD = (r: number) => (p: Pen) => { for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + r; p.poly([[300 + 170 * Math.cos(a - 0.13), 300 + 170 * Math.sin(a - 0.13)], [300 + (i % 2 ? 250 : 286) * Math.cos(a), 300 + (i % 2 ? 250 : 286) * Math.sin(a)], [300 + 170 * Math.cos(a + 0.13), 300 + 170 * Math.sin(a + 0.13)]], "#ffb52e", 11); } p.ell(300, 300, 150, 150, "#ffd84a", 14); p.ell(262, 256, 44, 34, "#fff2b0", 0); };
const splashD = (k: number, a = "#1e1226", c = "#a9d0cc", c2 = "#dff2ec") => (p: Pen) => { const B: [number, number, number][] = []; for (let i = 0; i < 9; i++) { const e = 1 - Math.abs(i - 4) / 4.6; B.push([44 + i * 39, 262 - 150 * e - 26 * hh(i, k), 26 + 15 * hh(i, k + 5)]); } for (const o of [1, 0]) for (const [x, y, r] of B) { p.ell(x, y, r + 7 * o, r + 7 * o, o ? a : c, 0); p.poly([[x - r - 7 * o, y], [x + r + 7 * o, y], [x + r * 0.9 + 7 * o, 300], [x - r * 0.9 - 7 * o, 300]], o ? a : c, 0); } for (const [x, y, r] of B) p.arc(x - 4, y - 2, r * 0.6, r * 0.55, 190, 300, 8, c2); p.poly([[60, 262], [340, 262], [322, 300], [78, 300]], "#86b4b0", 0); for (let i = 0; i < 5; i++) p.ell(50 + i * 76, 40 + 60 * hh(i, k + 8), 9, 11, c, 5); };
const foamD = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 20, 200, 200, 196); gr.addColorStop(0, "rgba(255,246,230,.95)"); gr.addColorStop(0.6, "rgba(250,236,214,.6)"); gr.addColorStop(1, "rgba(244,226,200,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const ringD = (p: Pen) => { p.g.strokeStyle = "rgba(255,255,255,.8)"; p.g.lineWidth = 7; p.g.beginPath(); p.g.arc(60, 60, 48, 0, 7); p.g.stroke(); };
const rainDraw = (ph: number) => (p: Pen) => { const g = p.g; g.strokeStyle = "rgba(226,236,250,0.72)"; g.lineCap = "round"; g.lineWidth = 5; for (let i = 0; i < 5; i++) { const x = 30 + i * 38, y = ((i * 137 + ph * 600) % 600); for (const o of [0, -600]) { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x - 18, y + o + 120); g.stroke(); } } };
const crackD2 = (n: number) => (p: Pen) => { const P: P2[] = [[300, 20], [270, 120], [330, 200], [280, 310], [340, 400], [290, 520], [320, 640]]; p.stroke(P.slice(0, 2 + Math.round(5 * n)), 26, INKC); if (n > 0.4) { p.stroke([[330, 200], [430, 250], [480, 340]], 18, INKC); p.stroke([[280, 310], [170, 350], [130, 450]], 18, INKC); } };
const mudD = (k: number) => (p: Pen) => { for (let i = 0; i < 9; i++) { const x = 40 + 220 * hh(i, k), y = 30 + 230 * hh(i, k + 3), r = 11 + 20 * hh(i, k + 6); p.ell(x, y, r, r * 0.8, "#5f4029", 0); p.ell(x + r, y + r * 0.6, r * 0.4, r * 0.4, "#5f4029", 0); } };
const mothD = (f: number) => (p: Pen) => { const w = f ? 44 : 18; p.ell(70 - w * 0.6, 60, w, 34, "#b89468", 8); p.ell(90 + w * 0.6, 60, w, 34, "#cfae7e", 8); p.ell(80, 66, 11, 30, "#8a6a4a", 7); p.stroke([[76, 38], [62, 16]], 6, INKC); p.stroke([[84, 38], [98, 16]], 6, INKC); };
const pockD = (p: Pen) => { p.poly([[20, 14], [120, 14], [130, 120], [70, 156], [10, 118]], "#f6efe0", 11); p.stroke([[50, 40], [44, 110]], 6, "#c8bcac"); p.stroke([[88, 40], [94, 112]], 6, "#c8bcac"); };
const papersD = (n: number) => (p: Pen) => { for (let i = 0; i < n; i++) { const y = 700 - i * 34, x = 18 * Math.sin(i * 1.9); p.poly([[40 + x, y], [330 + x, y - 5], [332 + x, y + 27], [42 + x, y + 32]], ["#fbf4e2", "#f0dcb0", "#e8ecf0"][i % 3], 8); if (i % 4 === 1) p.poly([[250 + x, y + 3], [290 + x, y + 2], [290 + x, y + 22], [250 + x, y + 24]], RED, 4); } };
const claimD = (p: Pen) => { p.poly([[14, 20], [186, 14], [180, 236], [20, 230]], "#fbf4e2", 10); word1(p, "CLAIM", 100, 56, 40, RED, "sans-serif"); for (let i = 0; i < 4; i++) p.stroke([[40, 98 + i * 32], [152, 96 + i * 32]], 7, "#a89a8a"); };
const billD = (p: Pen) => { p.poly([[16, 14], [404, 14], [404, 520], [362, 498], [320, 520], [278, 498], [236, 520], [194, 498], [152, 520], [110, 498], [68, 520], [16, 500]], "#fffaf0", 14); word1(p, "BILL", 210, 86, 104, "#4a2c34"); p.stroke([[60, 152], [360, 152]], 8, "#b8aa9a"); word1(p, "ONE FLOOD", 210, 206, 52, "#5a4a50", "sans-serif"); p.stroke([[60, 258], [360, 258]], 8, "#b8aa9a"); word1(p, "TO:", 210, 312, 50, "#5a4a50", "sans-serif"); word1(p, "GOD", 210, 410, 124, RED); };
const balloonD = (c: string) => (p: Pen) => { p.stroke([[120, 290], [124, 420], [116, 560]], 7, INKC); p.poly([[106, 274], [134, 274], [142, 296], [98, 296]], c, 9); p.ell(120, 146, 106, 132, c, 13); p.ell(82, 96, 24, 38, "rgba(255,255,255,.55)", 0); };
const rayD = (p: Pen) => { const g = p.g; for (let i = 0; i < 5; i++) { const x = 200 + (i - 2) * 62, gr = g.createLinearGradient(0, 0, 0, 800); gr.addColorStop(0, "rgba(255,244,196,.75)"); gr.addColorStop(1, "rgba(255,232,160,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(200 + (i - 2) * 16 - 14, 0); g.lineTo(200 + (i - 2) * 16 + 14, 0); g.lineTo(x + 46 + (i - 2) * 30, 800); g.lineTo(x - 46 + (i - 2) * 30, 800); g.fill(); } };
const postD = (p: Pen) => { p.stroke([[200, 100], [200, 590]], 46, INKC); p.stroke([[200, 100], [200, 590]], 28, "#a8743f"); p.poly([[14, 40], [330, 40], [392, 110], [330, 180], [14, 180]], "#f0dcb0", 14); word1(p, "SAN DIEGO", 174, 86, 48, "#4a2c34", "sans-serif"); word1(p, "60 MILES", 174, 142, 46, RED, "sans-serif"); };
/** palm, 500 x 900, the foot at the bottom centre; `s` sways the crown */
const palmD = (s: number) => (p: Pen) => { const x = 250 + s * 46; const TR: P2[] = [[250, 890], [246 + s * 4, 640], [250 + s * 22, 400], [x, 210]]; p.stroke(TR, 46, INKC); p.stroke(TR, 29, "#b08458"); for (let i = 0; i < 9; i++) { const u = i / 9; p.stroke([[238 + s * 46 * u * u, 850 - i * 68], [264 + s * 46 * u * u, 844 - i * 68]], 6, "#7a5838"); } for (const [a, l, c] of [[200, 190, "#4a7a3c"], [340, 190, "#4a7a3c"], [170, 200, "#5f9a48"], [10, 200, "#5f9a48"], [225, 180, "#6fae52"], [315, 180, "#6fae52"], [270, 150, "#5f9a48"]] as const) { const r = ((a + s * 7) * Math.PI) / 180, ex2 = x + l * Math.cos(r), ey = 210 + l * 0.72 * Math.sin(r) + 66, mx = x + l * 0.5 * Math.cos(r), my = 210 + l * 0.72 * Math.sin(r) * 0.75 - 26; p.poly([[x, 204], [mx, my - 22], [ex2, ey], [mx, my + 30]], c, 9); } p.ell(x - 12, 222, 15, 15, "#a8643a", 7); p.ell(x + 16, 224, 15, 15, "#a8643a", 7); };
const hvnD = (p: Pen) => { const B: [number, number, number][] = [[110, 270, 92], [220, 190, 120], [360, 160, 132], [500, 200, 116], [600, 280, 84], [350, 290, 118], [230, 300, 100], [470, 310, 96]]; for (const [x, y, r] of B) p.ell(x, y, r + 13, r * 0.86 + 13, INKC, 0); for (const [x, y, r] of B) p.ell(x, y, r, r * 0.86, "#fff4dc", 0); for (const [x, y, r] of B.slice(0, 5)) p.ell(x - 8, y - 18, r * 0.62, r * 0.44, "#ffffff", 0); };
const swirlD = (r: number) => (p: Pen) => { const g = p.g; g.save(); g.translate(200, 200); g.rotate(r); for (const [w, c] of [[52, INKC], [32, "#eef4fa"]] as const) for (const o of [0, Math.PI]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = o + i * 0.17, R = 26 + i * 5.4; const X = R * Math.cos(a), Y = R * Math.sin(a); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke(); } g.restore(); };
const pointD = (p: Pen) => { p.stroke([[20, 40], [560, 40]], 24, INKC); p.stroke([[22, 40], [558, 40]], 12, "#c8924c"); };
const duckD = (p: Pen) => { p.poly([[20, 120], [6, 84], [60, 100], [140, 92], [150, 60], [200, 60], [206, 120], [170, 164], [60, 164]], "#a87c54", 11); p.ell(172, 54, 38, 36, "#2f7a54", 11); p.poly([[204, 50], [250, 62], [204, 74]], "#f0b040", 9); p.ell(180, 46, 7, 8, "#fff", 4); p.poly([[142, 84], [204, 84], [204, 96], [142, 96]], "#fff", 5); p.poly([[60, 116], [130, 112], [110, 142], [70, 144]], "#8a6040", 8); };
const sun = new THREE.Vector3(), EU = new THREE.Euler();
const says = talker(CAPS);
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
  const ROOMK: Record<number, number> = { 6: 4, 7: 4, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 19: 0, 29: 0, 30: 1, 31: 1, 32: 1, 33: 1, 34: 1, 35: 1, 36: 1, 37: 3, 38: 3, 39: 2 }, OX = s.set === "rooms" ? TT.ROOM_X[ROOMK[id] ?? 0] : 0, O3 = (x: number, y: number, z: number) => at3(s.set, OX + x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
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
  const bobY = (i: number, r = 9, a = 0.05) => a * Math.abs(Math.sin(t * r + i * 1.3));
  const man = (k: number, o: Outfit, key: string, x: number, z: number, fo: FrontOpts, y = 0, extra: Partial<Fig> = {}) => P(400 + k, o, key, O3(x, y, z), fo, extra);
  const smk = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.22; if (u > 0 && u < 1) card(out, "smack", 400, 400, smack, at, w * (0.6 + 0.6 * u), w * (0.6 + 0.6 * u), { rot: 0.3 * hh(w * 10, t0) }); };
  // ---- helpers of this story ----
  const table = (at: V3, spec: string, yaw = 0) => veh("table", spec, at, yaw);
  const splash = (k: number, at: V3, t0: number, w: number, life = 1.0, clear = false) => { const u = (t - t0) / life; if (u <= 0 || u >= 1) return; const h2 = Math.sin(Math.min(1, u * 1.15) * Math.PI) * w * 0.85 + 0.01; if (h2 > 0.04) card(out, `spl${clear}${k % 3}`, 400, 300, clear ? splashD(k % 3, "#5f9cc4", "#f4fbff", "#bfe0f2") : splashD(k % 3), [at[0], at[1] + h2 / 2 - 0.05 * w, at[2]], w, h2); };
  /** a splash that keeps on jumping */
  const churn = (k: number, at: V3, w: number, rate = 1.6, y0 = 0.35) => { const u = (((t * rate + hh(k, 31)) % 1) + 1) % 1, h2 = w * (y0 + 0.45 * Math.sin(u * Math.PI)); card(out, `spl${false}${k % 3}`, 400, 300, splashD(k % 3), [at[0], at[1] + h2 / 2 - 0.06 * w, at[2]], w * (0.9 + 0.15 * u), h2); };
  const foam = (n: number, x0: number, x1: number, z0: number, z1: number, y: number, w: number, sp: number) => { for (let k = 0; k < n; k++) { const u = (((t * sp) / Math.abs(z1 - z0) + hh(k, 32)) % 1 + 1) % 1, a = q(Math.min(1, u * 5, (1 - u) * 5), 6); if (a > 0) card(out, "foam", 400, 400, foamD, O3(lerp(x0, x1, hh(k, 33)), y + 0.03 + 0.004 * k, lerp(z0, z1, u)), w * a * (0.6 + 0.8 * hh(k, 34)), w * a * (0.5 + 0.9 * hh(k, 35)), { flat: true, soft: true }); } };
  const drip = (n: number, x0: number, x1: number, y0: number, y1: number, z: number, dw = 0.055) => { for (let k = 0; k < n; k++) { const u = (((t * 1.1 + hh(k, 71)) % 1) + 1) % 1; card(out, "drp", 60, 70, drop, O3(lerp(x0, x1, hh(k, 72)), lerp(y0, y1, u * u), z + 0.1 * hh(k, 73)), dw, dw * 1.17); } };
  const rain = (k: number) => { const fx3 = FW.x, fz3 = FW.z, n = Math.round(54 * k); for (let i = 0; i < n; i++) { const d = 3 + 13 * hh(i, 41), sx = (hh(i, 42) - 0.5) * d * 1.35, ph = PH(t + hh(i, 43), 1.7, 8); card(out, `rain${ph}`, 200, 600, rainDraw(ph), [cam.pos.x + fx3 * d + cam.right.x * sx, cam.pos.y - 1.2 + 4.6 * hh(i, 44) * (0.5 + d / 12), cam.pos.z + fz3 * d + cam.right.z * sx], 0.5 + 0.05 * d, 1.5 + 0.15 * d, { soft: true }); } };
  const rings = (n: number, x: number, z: number, w: number, d: number, y = 0.04) => { for (let k = 0; k < n; k++) { const tt = t * 2.2 + hh(k, 45), u = ((tt % 1) + 1) % 1, c = Math.floor(tt), s2 = 0.1 + 0.3 * u; card(out, "rng", 120, 120, ringD, O3(x + (hh(k + c * 7, 46) - 0.5) * w, y, z + (hh(k + c * 5, 47) - 0.5) * d), s2, s2, { flat: true, soft: true }); } };
  const palms = (list: readonly (readonly [number, number, number])[], wind = 0.35) => list.forEach(([x, z, h2], k) => { const s2 = q(wind * (0.6 + 0.4 * Math.sin(t * (1.3 + wind * 3) + k * 1.7)), 5); card(out, `plm${s2}`, 500, 900, palmD(s2), O3(x, h2 / 2, z), (h2 * 5) / 9, h2); });
  const PALMS = [[-6.6, 1, 7.5], [6.7, -4, 8.2], [-6.6, -11, 8], [6.7, -17, 7.6], [-6.6, -25, 8.4], [6.7, -31, 8]] as const;
  const umb = (k: number, at: V3, inv = false, hx = 0.4, hy = 1.3) => { const C = [["#c8443a", "#f0dca8"], ["#3f6a9a", "#a8c8e0"], ["#e0a83c", "#f8e0a0"], ["#5a8a5a", "#c8dca8"], ["#8a5a94", "#d8bce0"]][k % 5], r = q(0.12 * Math.sin(t * (inv ? 9 : 3) + k), 24); if (inv) tool("umi" + (k % 5), 360, 380, umbI(C[0]), at, 1.05, r, 180, 340, hx, hy); else tool("umb" + (k % 5), 360, 380, umbD(C[0], C[1]), at, 1.25, r, 180, 330, hx, hy); };
  const bolt = (at: V3, w: number, h2: number, t0: number) => { const u = t - t0; if (u > 0 && u < 0.3 && !(u > 0.1 && u < 0.16)) { card(out, "blt", 400, 940, boltD, at, w, h2); } };
  const mud = (at: V3, k: number, y = 0.95) => held(`mud${k}`, 300, 290, mudD(k), at, 0.02, y, 0.05, 0.5);
  const DESK = "2.5,0.95,0.86,#8a5236,#6a3c2a,front", CDESK = "3.9,0.7,1.0,#8a5236,#6a3c2a,front";
  const COUNX = [-1.3, -0.65, 0, 0.65, 1.3];
  const council = (e: (k: number) => Expr, fo: (k: number) => Partial<FrontOpts> = () => ({}), z = -2.6, y = 0.12) => COUNX.forEach((x, k) => { const at = Rm(0, x * 1.02, y + bobY(k, 4, 0.02), z); P(20 + k, k === 2 ? MAYOR : COUN(k > 2 ? k - 1 : k), `cn${k}`, at, stand(e(k), { headTilt: ht(k, 5, 4), ...fo(k) })); });
  const winRain = () => { for (let i = 0; i < 9; i++) { const ph = PH(t + hh(i, 43), 1.7, 8); card(out, `rain${ph}`, 200, 600, rainDraw(ph), Rm(0, 1.5 + 0.24 * i, 2.2 + 1.7 * hh(i, 44), -4.2 - 0.1 * i), 0.7, 2.1, { soft: true }); } };
  const stream = (k: number, x: number, y0: number, z: number) => { for (let j = 0; j < 4; j++) { const u = (((t * 1.6 + j / 4 + hh(k, 5)) % 1) + 1) % 1; card(out, "drp", 60, 70, drop, O3(x, 3.6 - (3.6 - y0) * u * u, z), 0.1, 0.12); } };
  rain(s.rain ?? 0);
  if (s.set === "street") palms(PALMS, (s.storm ?? 0) > 0.6 ? 1.5 : 0.35);
  const wetGround = (s.rain ?? 0) > 0.2;
  switch (id) {
    case 1: { // he makes it rain
      const at = O3(4.45, 5.22, -2.1); P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "proud"], [1.6, "laugh"]), { wave: 0.96, headTilt: ht(0, 5, 3) }), B0); tool("pdl", 120, 400, paddleD, at, 0.24, q(-0.5 + 0.12 * Math.sin(t * 5), 24), 60, 200); veh("pan", "#c87ac0", O3(5.45, 5.2, -1.5)); smoke("a", O3(5.4, 5.9, -1.6), 14, 2.6, 3.1, 9.5, -2.4, -3, "206,160,220", 0.95); smoke("b", O3(5.5, 5.9, -1.7), 10, 3.1, 2.5, 10, 1.6, -4, "170,220,180", 0.9);
      bolt(O3(-12, 34, -70), 13, 42, 0.35); bolt(O3(20, 38, -80), 15, 48, 2.5); if (t > 0.35 && t < 0.6) glowAt(O3(-12, 20, -72), 40); for (const [k, x, z] of [[0, 0.1, 1.2], [1, 1.2, 0.4]] as const) man(k, MAN(k + 2), `mn${k + 2}`, x, z, stand(k ? "shock" : "nervous", { wave: k ? 0.9 : 0.4, headTilt: ht(k) })); veh("barrel", "", O3(2.4, 0, -0.4)); veh("crate", "", O3(6.9, 0, 0.3), 0.3); break; }
    case 2: { // the street is a river
      veh("flood", "fast", O3(0, 1.0, 0)); const z = -2.0 + 1.6 * (t - 3.2), b2 = 0.1 * Math.sin(t * 3.1), r2 = 0.06 * Math.sin(t * 2.6); veh("car", "#3f6a8a", O3(1.0, 0.42 + b2, z), -Math.PI / 2 + 0.35 + 0.1 * Math.sin(t * 1.4), { roll: r2 }); const y = 2.3 + b2; for (const [k, dx, o] of [[0, -0.3, MAN(3)], [1, 0.55, LADY(0)]] as const) P(30 + k, o, `st${k}`, O3(0.8 + dx, y, z - 0.1 * k), stand("shock", { wave: wv(k, 11), headTilt: ht(k, 7, 8) }), B0);
      const z3 = 0.6 + 1.2 * (t - 3.2), at = O3(-1.25, 1.12 + 0.1 * Math.sin(t * 3 + 1), z3); card(out, "door", 460, 130, (p) => { p.poly([[20, 40], [440, 40], [420, 118], [40, 118]], "#a8643a", 12); p.stroke([[50, 62], [410, 62]], 9, "#c88a5a"); }, O3(-1.25, 1.1 + 0.1 * Math.sin(t * 3 + 1), z3 + 0.12), 1.7, 0.48, { rot: 0.05 * Math.sin(t * 3) }); P(34, MAN(4), "st4", at, stand("nervous", { wave: 0.92, headTilt: ht(3, 6, 6) }), B0); umb(0, at);
      for (const [k, kd, x, z0] of [[0, "crate", 2.4, 3.5], [1, "barrel", -3.4, -3], [2, "crate", -2.6, -9], [3, "barrel", 3.3, -7], [4, "log", 2.6, -13]] as const) veh(kd, "", O3(x + 0.3 * Math.sin(t + k), 0.62 + 0.12 * Math.sin(t * 2.7 + k), z0 + 2.4 * (t - 3.2)), t * 0.4 + k, { roll: 0.25 * Math.sin(t * 2 + k), pitch: 0.2 }); foam(34, -7.5, 7.5, -50, 10, 1.0, 2.6, 9); churn(1, O3(1.2, 1.0, z + 1.9), 1.7); churn(2, O3(5.5, 1.0, 6), 1.6); churn(0, O3(-5.5, 1.0, 2), 1.6); rings(26, 0, 4, 9, 12, 1.06); bolt(O3(-14, 40, -120), 14, 50, 3.9); break; }
    case 3: { // a growing city
      for (const [k, x, z, c, t0] of [[0, -4.1, -34, "s6", 5.15], [1, 4.1, -35, "s1", 5.55], [2, 0, -42, "s6", 5.95]] as const) { const v = pop(t, t0); if (v > 0.02) { veh("bldg", c, O3(x, 0, z), 0, { sy: v }); dust(`g${k}`, O3(x, 0, z + 1), t0 + 0.05, 5, 0.9); } } veh("car", "#b8443a", O3(-1.9, 0.02, -14 + 5.5 * (t - 5)), -Math.PI / 2); veh("car", "#e0b048", O3(2.1, 0.02, 2 - 5 * (t - 5)), Math.PI / 2);
      for (const [k, x, z, o, e] of [[0, -0.75, 0.6, MAN(1), "grin"], [1, 0.25, -0.6, LADY(3), "smile"], [2, 1.0, 0.4, BOY(1), "laugh"]] as const) { const at = O3(x, 0, z + 1.4 * (t - 5)); walker(40 + k, o, `gw${k}`, at, 0, 1, e, 1.5); if (k < 2) held("cse2", 300, 230, caseD, at, k ? 0.4 : -0.42, 0.58 + bobY(k, 7, 0.03), 0.1, 0.46); } for (const [k, x, z, d] of [[3, -6.6, -4, 1], [4, 6.6, -7, -1], [5, -6.8, -9, -1], [6, 6.9, 2, 1]] as const) walker(40 + k, k % 2 ? LADY(k) : MAN(k), `gw${k}`, O3(x, 0.19, z + d * 1.2 * (t - 5)), 0, d, "smile", 1.4); flyers(0, 16, -30, 4, 9); break; }
    case 4: { // the reservoirs run low
      const at = O3(0.05, -0.87, -8.4); P(22, MAYOR, "cn2", at, stand(ex<Expr>(t, [0, "nervous"], [TT.T_LOW, "sad"]), { wave: 0.86, headTilt: ht(0, 5, 4) })); held("fsh", 300, 150, fishD, at, 0.42, 1.52, 0.14, 0.46, { rot: q(0.2 * Math.sin(t * 6), 20) }); held("bkt", 240, 240, bucketD, at, -0.5, 0.7, 0.12, 0.42); if (t > 7.4) { const u = clamp01((t - 7.6) / 0.5); if (u > 0 && u < 1) held("drp", 60, 70, drop, at, -0.5, 0.45 - 0.5 * u * u, 0.14, 0.09); } sweat(at, 3); P(23, COUN(1), "cn1", O3(-0.95, -1.5, -9.9), stand("sad", { headTilt: ht(1, 5, 3), wave: 0.4 })); P(24, COUN(0), "cn0", O3(1.0, -1.6, -10.2), stand("pained", { headTilt: ht(2, 5, 3) })); flyers(4, 6, -34, 3, 7, "#3a3440", 1.6); break; }
    case 5: { // along came Hatfield
      const z = -3.4 + 1.9 * (t - 8.6), at = O3(0, 0, z); P(1, HAT, "hat", at, { mode: "stroll", phase: run2(1, 1.2), expr: ex<Expr>(t, [0, "smile_closed"], [9.4, "grin"]), headTilt: ht(0, 4, 3) }); held("cse", 300, 230, caseD, at, -0.42, 0.56 + bobY(1, 7.5, 0.03), 0.12, 0.52); for (let k = 0; k < 4; k++) { const u = (((t * 1.2 + k / 4) % 1) + 1) % 1; card(out, `dw${k % 3}${q(1 - u, 8)}`, 400, 300, smokeDraw(k % 3 + 1, q(0.5 * (1 - u), 10), "236,206,160"), O3(0.3 * (k % 2 ? 1 : -1), 0.12 + 0.3 * u, z - 0.4 - 0.7 * u), 0.5 + 0.9 * u, 0.35 + 0.6 * u, { soft: true }); }
      for (const [k, x, zz, o] of [[0, -1.9, -4.5, MAN(0)], [1, 2.0, -5, LADY(1)], [2, -2.6, -7, LADY(4)], [3, 2.5, -8, MAN(5)]] as const) man(k + 10, o, `lk${k}`, x, zz, stand(k % 2 ? "smile" : "neutral", { look: x < 0 ? 0.8 : -0.8, facing: x < 0 ? 1 : -1, wave: k === 1 ? wv(1, 5) : k === 2 ? 0.45 : undefined, headTilt: ht(k) })); veh("car", "#4a7a5c", O3(3.6, 0.02, -12), -Math.PI / 2); flyers(-2, 11, -30, 3, 7); break; }
    case 6: { // sewing machines
      table(O3(0, 0, -0.55), DESK); veh("sew", "", O3(0.22, 0.86, -0.3), 0, { s: 0.62 }); veh("wheel", "", O3(0.5, 1.13, -0.3), 0, { pitch: t * 9, s: 0.7 }); const j = 0.02 * Math.abs(Math.sin(t * 22)); card(out, "clth", 400, 160, (p) => { p.poly([[10, 40], [130, 22], [250, 40], [390, 26], [380, 120], [260, 140], [120, 122], [20, 140]], "#e86a5a", 11); for (let i = 0; i < 9; i++) p.stroke([[40 + i * 38, 78], [58 + i * 38, 76]], 7, "#fff"); }, O3(-0.34, 0.98 + j, -0.12), 0.7, 0.28); P(1, bare(HAT), "hatb", O3(-0.08, 0.1 + bobY(1, 11, 0.02), -1.3), stand(ex<Expr>(t, [0, "whistle"], [10.95, "smile"]), { wave: 0.5, headTilt: ht(0, 6, 5), look: 0.4 })); man(4, LADY(3), "gw1", 1.1, -1.9, stand("smile", { facing: -1, headTilt: ht(4), wave: 0.42 })); break; }
    case 7: { // rainmaker on the side
      table(O3(0, 0, -0.55), DESK); const at = O3(0.02, 0, -1.3), pr = t > 11.9; P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "proud"], [11.9, "grin"], [12.5, "laugh"]), { wave: 0.9, headTilt: ht(0, 6, 4), look: 0.4 })); held("flk2", 200, 256, flaskD, at, 0.42, 1.46, 0.14, 0.26, { rot: q(0.12 * Math.sin(t * 6), 20) }); card(out, "bot", 420, 250, botD, O3(-0.42, 1.11, -0.32), 0.84, 0.5); held("cse", 300, 230, caseD, O3(0.62, 0, -0.3), 0, 1.05, 0, 0.5); const cv = pop(t, 11.75); if (cv > 0.02) { const ph = PH(t, 2.2, 6); held(`cld${ph}`, 420, 380, cloudD(ph), at, -0.02, 2.36 + 0.03 * Math.sin(t * 3), 0.16, 0.72 * cv); } smoke("fl", near(at, 0.42, 1.66, 0.12), 11, 1.1, 0.3, 0.5, -0.3, 0, "214,170,226", 0.8); glowAt(O3(0.4, 1.6, -1.6), 1.6); void pr; break; }
    case 8: { // the offer
      table(O3(0, 0, -2.0), CDESK); council((k) => (t > 15 && k % 2 ? "shock" : k === 4 ? "stern" : t > 14.4 ? "smile" : "neutral"), (k) => ({ look: k < 2 ? -0.3 : -0.6 })); const at = O3(-0.6, bobY(1, 5, 0.02), -0.6); P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "smile"], [14.4, "grin"], [15.6, "proud"]), { say: says(14.4 * FPS, 16.3 * FPS), prop: t > 14.4 ? "point" : undefined, wave: t > 14.4 ? undefined : 0.6, facing: 1, headTilt: ht(0, 5, 5) })); card(out, "esl", 520, 700, easelD, O3(0.4, 0.93, -0.62), 1.08, 1.454); { const k = clamp01((t - 15.05) / 0.5); if (k > 0) card(out, "rngR", 300, 300, (p) => p.arc(150, 150, 128, 128, 0, 360, 20, RED), O3(0.4, 1.12, -0.56), 0.95 * (1.2 - 0.2 * k), 0.64 * (1.2 - 0.2 * k)); } break; }
    case 9: { // ten thousand dollars
      table(O3(0, 0, -2.0), CDESK); council(() => "shock", (k) => ({ wave: k === 1 ? 0.5 : undefined })); const at = O3(-0.12, 0, -0.55), up = glide01((t - 16.2) / 0.25); P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "smile_closed"], [16.6, "grin"]), { say: says(14.4 * FPS, 17.5 * FPS), gl: [-0.09, lerp(0.6, 0.92, up)], gr: [0.5, lerp(0.6, 0.96, up)], headTilt: ht(0, 5, 4) })); held("off", 400, 300, offerD, at, 0.2, lerp(0.58, 0.9, up), 0.2, 0.62, { rot: 0.06 }); break; }
    case 10: { // no rain, no fee
      table(O3(0, 0, -2.0), CDESK); council((k) => ex<Expr>(t, [0, "nervous"], [17.95, k === 4 ? "stern" : "laugh"]), (k) => ({ wave: t > 18.0 && k === 1 ? 0.9 : undefined, look: -0.4 })); P(1, HAT, "hat", O3(0.5, 0, -0.85), stand(ex<Expr>(t, [0, "neutral"], [18.0, "smile_closed"]), { say: says(17.6 * FPS, 18.9 * FPS), wave: wv(0, 4), facing: -1, look: -0.5, headTilt: ht(0, 6, 4) })); held("pck", 140, 170, pockD, O3(0.5, 0, -0.85), -0.3, 0.72, 0.1, 0.22, { rot: 0.1 * Math.sin(t * 5) }); break; }
    case 11: { // four to one
      table(O3(0, 0, -2.0), CDESK); council((k) => (k === 4 ? "stern" : ex<Expr>(t, [0, "neutral"], [19.4 + 0.2 * k, "grin"])), (k) => (k === 4 ? { prop: "hug", headTilt: q(5 * Math.sin(t * 7), 3) } : { wave: t > 19.35 + 0.2 * k ? 0.97 : 0.3 })); break; }
    case 12: { // what could go wrong
      winRain(); const at = O3(2.12, 0, -2.0); P(22, MAYOR, "cn2", at, stand(ex<Expr>(t, [0, "grin"], [21.75, "nervous"]), { wave: 0.55, headTilt: ht(0, 5, 4), look: t > 21.75 ? 0.9 : 0 })); { const x = lerp(4.2, 2.75, glide01((t - 20.9) / 1.0)), ph = PH(t, 2, 6); wall(`cldk${ph}`, 420, 380, cloudD(ph, true), O3(x, 3.35, -5.2), 2.0); } if ((t > 21.7 && t < 21.8) || (t > 21.88 && t < 21.98)) { card(out, "blt", 400, 940, boltD, O3(2.95, 2.8, -5.0), 0.8, 1.9); glowAt(O3(2.7, 3.0, -4.4), 4); } break; }
    case 13: { // up into the hills
      const x = -2.6 + 1.65 * (t - 22.4), at = O3(x + 1.6, bobY(1, 8, 0.03), 2); out.places.push(person(cam, { i: 1, o: HAT, okey: "hat" }, at[0], at[1], at[2], { side: true, mirror: false }, {}, { mode: "march", phase: run2(1, 1.3), stride: 0.7, expr: "smile", ...({ gl: [-0.2, 0.86], gr: [0.12, 0.92] } as object) }, 1)); blob(out, at[0], 0, at[2], 1); veh("cart", "", O3(x - 0.6, 0, 2)); for (const [k, dx, y] of [[0, -0.55, 0.74], [1, 0.3, 0.74]] as const) veh("barrel", "", O3(x - 0.6 + dx, y, 1.95), 0, { s: 0.95 }); held("cse", 300, 230, caseD, O3(x - 0.2, 0, 2.55), 0, 1.0, 0, 0.42, { rot: 0.05 * Math.sin(t * 8) }); walker(5, MAN(3), "hlp", O3(x - 2.4, 0, 2.1), 1, 0, "pained", 1.3); for (let k = 0; k < 3; k++) { const u = (((t * 1.1 + k / 3) % 1) + 1) % 1; card(out, `dw${k}${q(1 - u, 8)}`, 400, 300, smokeDraw(k + 1, q(0.5 * (1 - u), 10), "230,200,150"), O3(x - 0.9 - 1.2 * u, 0.15 + 0.3 * u, 2.7), 0.5 + 0.7 * u, 0.35 + 0.5 * u, { soft: true }); } flyers(5, 9, -30, 3, 7); break; }
    case 14: { // the tower goes up
      const at = O3(3.55, 0, 0.6 - 0.0); P(1, HAT, "hat", at, stand("smile", { gr: [0.52, 1.28], gl: [-0.36, 0.75], facing: 1, headTilt: ht(0, 5, 7) })); tool("hmr", 240, 310, hammerD, at, 0.42, q(0.7 * Math.sin(t * 7) - 0.4, 16), 120, 260, 0.52, 1.28); if (Math.sin(t * 7) < -0.8) smk("hm", O3(3.95, 1.95, 0.75), t - 0.1, 0.4); const a2 = O3(4.95, 0, 0.7); P(5, MAN(3), "hlp", a2, stand("pained", { wave: 0.94, facing: -1, headTilt: ht(3, 5, 5) })); { const u = glide01((t - 24.2) / 1.3); card(out, "plk", 640, 90, (p) => { p.poly([[10, 16], [630, 10], [628, 74], [12, 80]], "#c8925a", 11); p.stroke([[40, 44], [590, 40]], 6, "#a87440"); }, O3(4.5, lerp(1.86, 1.98, u), 0.5), 2.7, 0.38, { rot: 0.06 * (1 - u) }); } veh("crate", "", O3(6.9, 0, 1.0), 0.2); veh("barrel", "", O3(2.5, 0, -0.6)); break; }
    case 15: { // the secret chemicals
      const at = O3(4.1, 5.22, -2.35), a = Math.sin(t * 4); P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "smile_closed"], [26.5, "grin"], [27.6, "proud"]), { gr: [0.6 + 0.1 * a, 1.3], gl: [0.52 + 0.05 * a, 1.02], headTilt: ht(0, 6, 4), look: 0.5 })); veh("pan", "#c87ac0", O3(4.75, 5.2, -1.45)); card(out, "pdl", 120, 400, paddleD, O3(4.7 + 0.16 * a, 6.25, -1.5), 0.24, 0.8, { rot: q(0.22 * a, 24) }); smoke("a", O3(4.95, 5.9, -1.65), 12, 2.2, 1.2, 3.4, 0.7, -1.2, "214,150,220", 0.85); smoke("b", O3(5.1, 5.9, -1.75), 9, 2.6, 1.05, 3.8, 2.0, -1.4, "160,214,170", 0.75); for (let k = 0; k < 4; k++) { const u = (((t * 1.4 + k / 4) % 1) + 1) % 1; card(out, "bub", 60, 60, (p) => p.ell(30, 30, 22, 22, "#e8b8e4", 6), O3(4.5 + 0.14 * k, 5.88 + 0.35 * u, -1.35), 0.1 * (1 - u * 0.4), 0.1 * (1 - u * 0.4)); } card(out, "bot", 420, 250, botD, O3(3.55, 5.4, -1.15), 0.7, 0.42); break; }
    case 16: { // the first drops
      const at = O3(0.5, 0, 1.2); P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "neutral"], [28.75, "shock"], [29.05, "laugh"]), { wave: 0.6, headTilt: q(-6 + 3 * Math.sin(t * 3), 2) })); for (let k = 0; k < 7; k++) { const u = (((t * 1.5 + hh(k, 91)) % 1) + 1) % 1; card(out, "drp", 60, 70, drop, O3(0.5 + 1.5 * (hh(k, 92) - 0.5), 3.0 - 2.9 * u, 1.5), 0.09, 0.105); } rings(16, 0.5, 2, 5, 5); man(3, MAN(3), "hlp", -0.75, -0.2, stand("grin", { wave: wv(2, 7), headTilt: ht(3) })); break; }
    case 17: case 18: { // lovely; then it poured
      const pour = id === 18, y = pour ? lerp(0.25, 0.42, clamp01((t - 30.8) / 1.0)) : 0; if (pour) { veh("flood", "slow", O3(0, y, 0)); foam(12, -5, 5, -20, 6, y, 1.4, 5); } for (const [k, x, z, o] of [[0, -0.62, 2.7, LADY(0)], [1, 0.45, 2.3, MAN(0)], [2, -1.5, 0.4, MAN(5)], [3, 1.5, 0.2, LADY(1)], [4, 0.1, -1.4, LADY(3)]] as const) { const j = pour ? 0 : 0.12 * Math.abs(Math.sin(t * 7 + k)), at = O3(x + (pour ? 0 : 0.12 * Math.sin(t * 3.5 + k)), j, z); P(50 + k, o, `lv${k}`, at, stand(pour ? (k % 2 ? "shock" : "pained") : k % 2 ? "laugh" : "grin", { wave: 0.94, headTilt: ht(k, 7, pour ? 9 : 6) }), pour ? B0 : {}); umb(k, at, pour && k !== 1); if (pour) churn(k, O3(x, y, z + 0.25), 0.7, 2.4); } if (!pour) { const at = O3(0.85, 0.12 * Math.abs(Math.sin(t * 8)), 3.0); P(56, BOY(1), "lvb", at, stand("laugh", { wave: wv(1, 9), headTilt: ht(5, 7, 7) })); splash(0, O3(0.85, 0, 3.2), Math.floor(t * 2.55) / 2.55, 0.6, 0.35, true); } rings(34, 0, 3, 8, 9, y + 0.05); if (pour) bolt(O3(4, 40, -120), 14, 50, 31.0); break; }
    case 19: { // it kept on pouring (indoors too)
      winRain(); veh("pool", "", O3(0, 0.3 + 0.05 * Math.sin(t * 2), 0)); table(O3(0, 0, -2.0), CDESK); const at = O3(0.0, 0, -0.9); P(22, MAYOR, "cn2", at, stand(ex<Expr>(t, [0, "nervous"], [32.6, "pained"]), { wave: 0.94, headTilt: ht(0, 5, 5) }), B0); umb(2, at); for (const [k, x, z] of [[0, -0.74, -1.7], [1, 0.76, -1.6]] as const) { const a2 = O3(x, 0, z); P(23 + k, COUN(k * 2), `cn${k ? 3 : 0}`, a2, stand("sad", { headTilt: ht(k + 1, 5, 4), wave: 0.8 }), B0); held("bkt", 240, 240, bucketD, a2, k ? -0.1 : 0.1, 1.98 + 0.02 * Math.sin(t * 9), 0.14, 0.46); stream(k, OX * 0 + x + (k ? -0.1 : 0.1), 2.2, z + 0.2); } for (const [k, x, z] of [[2, -0.5, 0.2], [3, 0.55, 0.1], [4, -1.4, -0.4], [5, 1.5, -0.2]] as const) { stream(k, x, 0.35, z); } card(out, "hatf", 200, 120, (p) => { p.poly([[60, 14], [140, 14], [144, 66], [56, 66]], "#f0dfb4", 9); p.poly([[14, 66], [186, 66], [180, 88], [20, 88]], "#f0dfb4", 9); p.poly([[58, 50], [142, 50], [143, 66], [57, 66]], RED, 5); }, O3(0.72 - 0.25 * (t - 31.8), 0.42 + 0.04 * Math.sin(t * 4), 0.2), 0.4, 0.24, { rot: 0.1 * Math.sin(t * 3) }); rings(14, 0, 0, 3.4, 2.5, 0.38); break; }
    case 20: { // rivers swallowed roads
      const y = lerp(0.35, 0.75, clamp01((t - 33.3) / 1.5)); veh("flood", "fast", O3(0, y, 0)); veh("held", "", O3(0, 0, 0)); for (const s2 of [-1, 1]) veh("dam", s2 < 0 ? "L" : "R", O3(0, 0, -74)); veh("car", "#c8883c", O3(0, 0.08, 0), -Math.PI / 2 + 0.5, { roll: 0.05 * Math.sin(t * 3), pitch: 0.05 }); const at = O3(-0.1, 2.02, -0.35); P(60, MAN(4), "rd0", at, stand("shock", { wave: wv(0, 11), headTilt: ht(0, 7, 8) }), B0); P(61, LADY(4), "rd1", O3(0.62, 2.02, -0.75), stand("nervous", { prop: "hug", headTilt: ht(1, 6, 7) }), B0); churn(0, O3(0.3, y, 1.7), 2.6); churn(1, O3(-1.8, y, 0.9), 1.8); foam(34, -14, 14, -45, 9, y, 2.8, 11); for (const [k, x, z0] of [[0, -4, -8], [1, 4.6, -14], [2, 2.6, -24]] as const) veh(k === 1 ? "crate" : "log", "", O3(x, y - 0.1, z0 + 7 * (t - 33.4)), 0.5 + k + 0.3 * t, { roll: 0.15 * Math.sin(t * 3 + k) }); rings(20, 0, 2, 12, 9, y + 0.06); break; }
    case 21: { // the bridge goes
      const u = clamp01((t - TT.T_BRIDGE) / 1.2), e = u * u; for (const s2 of [-1, 1]) veh("bridge", s2 < 0 ? "L" : "R", O3(s2 * 0.4 * e, 0.35 - 2.0 * e + 0.03 * Math.sin(t * 24) * (u > 0 ? 0 : 1), -8 + 6.5 * e), s2 * 0.5 * e, { roll: s2 * 0.42 * e, pitch: 0.2 * e }); 
      const lz = -40 + 24 * (t - 34.0); for (const [k, x, dz] of [[0, -2.4, 0], [1, 2.2, -6], [2, 0.4, -13], [3, -5, -10]] as const) { const z = lz + dz; if (z < 1) veh("log", "", O3(x, -0.72, z), 0.7 + k + 0.2 * t, { s: 1.3, roll: 0.12 * Math.sin(t * 3 + k) }); } if (t > TT.T_BRIDGE - 0.05) { for (const [k, x] of [[0, -4], [1, 0], [2, 4]] as const) splash(k, O3(x, -0.8, -5 + 3 * e), TT.T_BRIDGE + 0.08 * k, 3.3, 1.0); } for (const x of [-7, -3, 1.5, 6]) churn(x + 9, O3(x, -0.8, -6.2 + 3 * e), 2.4); foam(40, -9, 9, -70, 6, -0.8, 3.2, 17); break; }
    case 22: { // the railway is cut
      const x = lerp(-17.6, -16.1, glide01((t - 36.2) / 0.7)); veh("loco", "", O3(x, 1.94, -48)); veh("coach", "", O3(x - 8.4, 1.94, -48)); veh("rails", "", O3(0, 1.3, -48), 0, { roll: 0.04 * Math.sin(t * 2.2), sy: 1 }); smoke("tr", O3(x + 3.4, 6.5, -48), 7, 2.0, 1.6, 4.5, -3, 0, "110,104,116", 0.85); for (const s2 of [-1, 1]) smoke("st" + s2, O3(x + 3.6, 2.6, -46.6), 4, 0.9, 0.8, 0.7, 2.2, 1.2, "240,240,244", 0.8); churn(1, O3(-8.2, -0.8, -45), 3.2); churn(2, O3(5.5, -0.8, -45.6), 3.0); foam(34, -9, 9, -80, -30, -0.8, 3.0, 13); const at = O3(-10.5, 1.62, -45.9); P(64, DRIV, "drv", at, stand(ex<Expr>(t, [0, "shock"], [37.15, "dazed"]), { wave: t > 37 ? 0.86 : wv(0, 10), headTilt: ht(0, 7, 6) }), { scale: 1.25 }); P(65, MAN(3), "drv2", O3(-12.0, 1.62, -45.9), stand("nervous", { wave: 0.5, headTilt: ht(1, 6, 5) }), { scale: 1.2 }); break; }
    case 23: { // the dam breaks
      if (t < 40.4) veh("held", "", O3(0, 0, 0)); const DZ = -74, u = clamp01((t - TT.T_BREAK) / 1.4), e = u * u * (3 - 2 * u), sh = t > 38.9 && t < TT.T_BREAK ? 0.05 * Math.sin(t * 70) : 0; for (const s2 of [-1, 1]) veh("dam", s2 < 0 ? "L" : "R", O3(s2 * 5.5 * e + sh, -1.4 * e, DZ + 5 * e), s2 * 0.42 * e, { pitch: 0.34 * e, roll: -s2 * 0.12 * e }); const cr = q(clamp01((t - 38.2) / 1.1), 5); if (cr > 0 && u === 0) { card(out, `crk${cr}`, 600, 660, crackD2(cr), O3(0 + sh, 8.6, DZ + 4.2), 11, 12.4, { yaw: 0 }); for (let k = 0; k < 3; k++) if (cr > 0.25 * k + 0.1) for (let j = 0; j < 4; j++) { const v = (((t * 1.7 + j / 4 + k * 0.3) % 1) + 1) % 1; card(out, `spl${false}${j % 3}`, 400, 300, splashD(j % 3), O3((k - 1) * 2.4 + 0.4, 10 - 3 * k - 7.5 * v * v + 0.5, DZ + 5.5 + 7 * v), 1.6 + 2 * v, 1.2 + 1.5 * v); } }
      if (u > 0) { const w = 13; for (let k = 0; k < 9; k++) { const v = (((t * 1.2 + k / 9) % 1) + 1) % 1, a = Math.min(1, u * 3); card(out, `spl${false}${k % 3}`, 400, 300, splashD(k % 3), O3((hh(k, 5) - 0.5) * 10 * a, (11 - 9 * v) * a, DZ + 4 + 20 * v * a), w * a * (0.6 + 0.6 * v), w * 0.75 * a * (0.6 + 0.6 * v)); } for (let k = 0; k < 12; k++) { const v = t - TT.T_BREAK - 0.03 * k, x = (hh(k, 8) - 0.5) * 14; if (v > 0) { const y = 11 * hh(k, 9) + 3 + 9 * v - 13 * v * v; if (y > -1) veh("rock", ["#c0b09c", "#a89a88"][k % 2], O3(x * (1 + v), y, DZ + 5 + (12 + 9 * hh(k, 10)) * v), v * 3 + k, { pitch: v * 4 + k, s: 1.5 + 1.2 * hh(k, 11) }); } } veh("flood", "fast", O3(0, lerp(-1.5, 0.5, e), DZ + 22 * e - 60)); foam(26, -13, 13, DZ + 6, DZ + 26 * e + 7, 0.7, 8, 20); }
      const at = O3(0.7, 0, -27 + 3.4 * Math.max(0, t - 39.7)); P(66, MAN(1), "wtc", at, t > 39.7 ? { mode: "stroll", phase: run2(2, 2.6), expr: "shock", wave: 0.95 } : stand("nervous", { wave: 0.9, headTilt: ht(0) }), { scale: 1.3 }); break; }
    case 24: { // a forty-foot wall of water
      const z = lerp(-66, -1, clamp01((t - 40.15) / 2.6)) ** 1; veh("wave", "", O3(0, 0.25 * Math.sin(t * 6), z)); veh("flood", "fast", O3(0, 6.5, z - 66)); for (let k = 0; k < 13; k++) { const x = -21 + 3.5 * k; churn(k, O3(x, 0, z + 9.5 + hh(k, 3)), 5.2, 2.2, 0.4); const v = (((t * 1.5 + hh(k, 12)) % 1) + 1) % 1; card(out, `spl${false}${k % 3}`, 400, 300, splashD(k % 3), O3(x + 1, 11.6 + 1.2 * Math.sin(v * Math.PI), z + 2.4 + 1.5 * v), 5, 3.2); } foam(16, -14, 14, z + 9, z + 26, 0.1, 5, 14);
      for (const [k, x, zz, c] of [[0, -9, -30, "#e8c088"], [1, 9.5, -20, "#d88a5c"], [2, -10.5, -10, "#c8d0a8"]] as const) { const d = z + 6 - zz, w = clamp01(d / 6); if (d < 9) veh("shed", c, O3(x, 5 * w * w, zz + Math.max(0, d) * 0.9), 0.3 * k + 1.2 * w, { pitch: 1.1 * w, roll: 0.7 * w * (k % 2 ? 1 : -1) }); if (d > -1 && d < 7) churn(k, O3(x, 0, zz + 3 + Math.max(0, d)), 8, 2.2, 0.7); }
      const cz = -13 + 10.6 * (t - 40.15), b2 = 0.05 * Math.abs(Math.sin(t * 17)); veh("car", "#b8443a", O3(0.3 * Math.sin(t * 5), 0.05 + b2, cz), -Math.PI / 2 + 0.08 * Math.sin(t * 5)); const at = O3(0.3 * Math.sin(t * 5), 0.95 + b2, cz + 0.05); P(67, MAN(2), "run", at, stand("shock", { wave: wv(0, 13), headTilt: ht(0, 7, 9) }), { blob: false, scale: 0.92 }); for (let k = 0; k < 4; k++) { const v = (((t * 2 + k / 4) % 1) + 1) % 1; card(out, `dw${k % 3}${q(1 - v, 8)}`, 400, 300, smokeDraw(k % 3 + 1, q(0.6 * (1 - v), 10), "190,150,110"), O3(k % 2 ? 0.9 : -0.9, 0.3 + 0.6 * v, cz - 2 - 3 * v), 1 + 1.6 * v, 0.7 + 1.1 * v, { soft: true }); } break; }
    case 25: { // the quiet after
      for (const s2 of [-1, 1]) veh("dam", s2 < 0 ? "L" : "R", O3(s2 * 6.5, -1.6, -69), s2 * 0.42, { pitch: 0.34, roll: -s2 * 0.12 }); veh("flood", "mud", O3(0, 0.1, 0)); for (const [k, x, z, y] of [[0, 4.6, -5, 0.2], [1, -5.4, -9, 0.25], [2, 3.6, -15, 0.15]] as const) veh("log", "", O3(x, y, z), 0.6 + k * 1.1, { s: 1.4 }); veh("shed", "#c8b088", O3(-7.5, -0.7, -17), 0.5, { roll: 0.3, pitch: 0.12 }); veh("crate", "", O3(-2.4, -0.2, -3.5), 0.5, { roll: 0.3 }); for (const [k, x, z, o] of [[0, -0.72, 1.4, MAN(1)], [1, 0.02, 1.0, LADY(2)], [2, 0.78, 1.5, MAN(4)]] as const) { const at = O3(x, 0.06, z); P(70 + k, k === 1 ? { ...o, hat: "bonnet", cap: "#5a4a5a" } : bare(o), `qt${k}`, at, stand(k === 1 ? "cry" : "sad", { prop: k === 1 ? "hug" : undefined, gl: k === 1 ? undefined : [-0.13, 1.0], gr: k === 1 ? undefined : [0.23, 1.0], headTilt: q((k === 0 ? 7 : -7) + 1.5 * Math.sin(t * 1.6 + k), 2) })); if (k !== 1) held("hth" + k, 200, 120, (p) => { p.poly([[60, 14], [140, 14], [144, 66], [56, 66]], k ? "#f0dfb4" : "#6a5a4a", 9); p.poly([[14, 66], [186, 66], [180, 88], [20, 88]], k ? "#f0dfb4" : "#6a5a4a", 9); }, at, 0.05, 0.98, 0.16, 0.42); } break; }
    case 26: { // the full lake
      side(1, HAT, "hat", O3(-0.6, 0, -4.6), { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [45.8, "smile"]) }, false); held("cse", 300, 230, caseD, O3(-1.35, 0, -4.4), 0, 0.26, 0, 0.55); for (let k = 0; k < 10; k++) { const a = q(0.5 + 0.5 * Math.sin(t * 2 + k * 1.7), 6); if (a > 0.1) card(out, "gls", 200, 30, (p) => p.poly([[10, 15], [60, 8], [140, 8], [190, 15], [140, 22], [60, 22]], "#fff2cc", 0), O3(-9 + 20 * hh(k, 81), -0.26, -12 - 30 * hh(k, 82)), 2.2 * a, 0.33 * a, { flat: true }); } card(out, "dck", 264, 176, duckD, O3(3.2 + 0.4 * (t - 45), 0.02 + 0.04 * Math.sin(t * 3), -11), 1.1, 0.73); card(out, "dck", 264, 176, duckD, O3(1.4 + 0.4 * (t - 45), 0.02 + 0.04 * Math.sin(t * 3 + 1), -13.5), 1.1, 0.73); flyers(4, 9, -40, 4, 8); break; }
    case 27: { // full. job done
      const d = t > 47.55, at = O3(0, 0, -4.2); P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "proud"], [47.5, "grin"]), { wave: d ? q(0.62 + 0.08 * Math.sin(t * 16), 16) : 0.4, headTilt: ht(0, 6, 4) })); if (d) dust("jd", near(at, 0.42, 1.15, 0.2), 47.6, 0.22, 0.6); flyers(2, 8, -40, 4, 8); break; }
    case 28: { // sixty miles of mud
      for (const s2 of [-1, 1]) veh("dam", s2 < 0 ? "L" : "R", O3(s2 * 6.5, -1.6, -69), s2 * 0.42, { pitch: 0.34, roll: -s2 * 0.12 }); veh("flood", "mud", O3(0, 0.12, 0)); const x = -2.2 + 1.2 * (t - 48.6), y = -0.2 + bobY(1, 6, 0.05), at = O3(x, y, 0); walker(1, MUDH, "hatm", at, 1, 0, "tired", 1.0); mud(at, 2, 0.85); held("cse", 300, 230, caseD, at, -0.12, 0.72 + bobY(1, 6, 0.04), 0.2, 0.46); card(out, "pst", 400, 600, postD, O3(0.72, 1.1, -0.9), 1.45, 2.175); for (const [k, lx, lz] of [[0, -4, -6], [1, 5, -9]] as const) veh("log", "", O3(lx, 0.2, lz), 0.5 + k); veh("crate", "", O3(-1.6, -0.3, -3), 0.4, { roll: 0.3 }); flyers(0, 12, -40, 3, 9); break; }
    case 29: { // the money, please
      table(O3(0, 0, -2.0), CDESK); council((k) => ex<Expr>(t, [0, "shock"], [51.4, k % 2 ? "nervous" : "shock"]), (k) => ({ wave: k === 1 && t > 51.4 ? 0.5 : undefined })); const at = O3(-0.05, 0, -0.8); P(1, MUDH, "hatm", at, stand(ex<Expr>(t, [0, "tired"], [50.95, "smile"], [51.45, "grin"]), { wave: t > 50.7 ? q(0.6 + 0.05 * Math.sin(t * 9), 20) : 0.35, headTilt: ht(0, 5, 4) })); mud(at, 2, 0.85); card(out, "pud2", 400, 400, (p) => { p.ell(200, 200, 190, 160, "#6a4a30", 0); p.ell(170, 180, 80, 50, "#8a6444", 0); }, O3(-0.05, 0.03, -0.6), 1.7, 1.1, { flat: true }); drip(5, -0.4, 0.35, 0.7, 0.05, -0.55, 0.05); break; }
    case 30: { // a problem
      table(O3(0, 0, -0.7), DESK); const f2 = clamp01((t - 53.15) / 0.8), n = Math.min(16, 5 + Math.floor((t - 52.2) * 12)); for (const [k, x] of [[0, -0.66], [1, 0.68]] as const) card(out, `pps${Math.max(3, n - 2 * k)}`, 380, 760, papersD(Math.max(3, n - 2 * k)), O3(x, 0.86 + 0.6, -0.72), 0.62, 1.24, { rot: (k ? -1 : 1) * 0.05 * Math.sin(t * 6) }); P(30, LAW(0), "lw0", O3(0.02, 0, -1.4), stand(ex<Expr>(t, [0, "nervous"], [TT.T_PROB, "shock"]), { wave: 0.93, headTilt: ht(0, 7, 8) })); P(31, LAW(1), "lw1", O3(0.95, 0, -2.2), stand("pained", { wave: wv(1, 9), headTilt: ht(1, 6, 7), facing: -1 })); for (let k = 0; k < 12; k++) { const u = (((t * 0.75 + hh(k, 21)) % 1) + 1) % 1; card(out, "clm", 200, 250, claimD, O3((hh(k, 22) - 0.5) * 2.8, 3.7 - 3.2 * u, -2.4 - 0.4 * hh(k, 23)), 0.3, 0.375, { rot: 2.6 * Math.sin(u * 3 + k) }); } void f2; break; }
    case 31: { // the scale
      table(O3(0, 0, -0.75), DESK); const a = q(t < 54.6 ? -0.2 * glide01((t - 53.9) / 0.4) : lerp(-0.2, 0.3, glide01((t - 55.6) / 0.35)) + 0.05 * Math.exp(-Math.max(0, t - 55.95) * 4) * Math.sin((t - 55.95) * 16) * (t > 55.95 ? 1 : 0), 60); card(out, `scl${a}`, 800, 670, scaleD(a), O3(0, 1.3, -0.6), 1.1, 0.921); for (const [k, x] of [[0, -0.72], [1, 0.74]] as const) P(30 + k, LAW(k), `lw${k}`, O3(x * 0.85, 0.44, -1.65), stand(ex<Expr>(t, [0, "neutral"], [55.6, "shock"]), { wave: k ? 0.5 : 0.62, facing: k ? -1 : 1, headTilt: ht(k, 5, 5) })); if (t > 55.7) for (let k = 0; k < 6; k++) { const u = (((t * 1.6 + k / 6) % 1) + 1) % 1; card(out, "drp", 60, 70, drop, O3(0.42 + 0.3 * (hh(k, 3) - 0.3) + 0.25 * u, 1.1 + 0.5 * u - 1.0 * u * u, -0.5), 0.08, 0.09); } break; }
    case 32: { // take your money
      table(O3(0, 0, -0.7), DESK); const s2 = glide01((t - 57.9) / 0.5), at = O3(0.42, 0, -1.4); P(30, LAW(0), "lw0", at, stand(ex<Expr>(t, [0, "smile_closed"], [57.4, "grin"]), { say: says(57.3 * FPS, 63 * FPS), wave: 0.6, headTilt: ht(0, 6, 4), look: -0.6 })); held("bag", 300, 320, bagD, O3(lerp(0.35, -0.16, s2), 0, -0.32), 0, 1.11, 0, 0.48); const a2 = O3(-0.6, 0, -1.35); P(1, HAT, "hat", a2, stand(ex<Expr>(t, [0, "neutral"], [58.2, "grin"], [59.0, "smile"]), { wave: t > 58.2 ? 0.6 : 0.3, look: 0.6, facing: 1, headTilt: ht(3, 5, 5) })); if (t > 59.0) { const u = glide01((t - 59.0) / 0.3); held("ctr", 440, 560, contractD(false), O3(lerp(1.2, 0.42, u), 0, -0.25), 0, 1.08, 0, 0.42, { rot: 0.08 }); } P(31, LAW(1), "lw1", O3(1.15, 0, -2.2), stand("smile", { headTilt: ht(1), wave: 0.4 })); break; }
    case 33: { // sign here
      table(O3(0, 0, -0.75), "3.2,1.7,0.86,#8a5236,#6a3c2a,front"); card(out, "rel", 560, 720, releaseD, O3(0, 0.885, -0.75), 0.74, 0.95, { flat: true }); const u = 0.03 * Math.sin(t * 9), k = glide01((t - 59.4) / 0.25); card(out, "hnd", 320, 420, (p) => { p.stroke([[300, 420], [170, 210]], 116, INKC); p.stroke([[300, 420], [172, 214]], 92, "#33303e"); p.stroke([[206, 268], [172, 216]], 92, "#f4f0e4"); p.ell(150, 186, 56, 50, "#fffaf4", 12); p.stroke([[128, 150], [84, 60]], 46, INKC); p.stroke([[130, 154], [86, 62]], 30, "#fffaf4"); for (const [x, y] of [[150, 134], [180, 146], [204, 166]]) { p.ell(x, y, 21, 27, "#fffaf4", 11); } p.stroke([[112, 214], [96, 172]], 40, INKC); p.stroke([[113, 214], [97, 174]], 24, "#fffaf4"); }, O3(lerp(0.75, 0.31, k), 0.96, lerp(0.1, -0.2, k) + u), 0.5, 0.66, { flat: true }); card(out, "pen", 190, 200, penD, O3(-0.46, 0.9, -0.62), 0.28, 0.3, { flat: true }); card(out, "bagf", 300, 320, bagD, O3(-0.52, 0.95, -1.15), 0.34, 0.36, { flat: true, rot: 0.2 }); break; }
    case 34: { // the paper unrolls
      table(O3(0, 0, -1.0), DESK); const n = q(glide01((t - 60.6) / 1.35), 20), H2 = (274 + 1210 * n) / 1500 * 1.92; const at = O3(-0.02, 0.62, -1.75); P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "neutral"], [60.9, "nervous"], [TT.T_THREE + 0.5, "shock"]), { headTilt: ht(0, 7, 7), gl: [-0.28, 1.0], gr: [0.32, 1.0] })); card(out, `lng${n}`, 460, 1500, longD(n), O3(0.02, 1.72 - 0.96, -0.42 + 0.0), 0.589, 1.92); void H2; for (const [k, x] of [[0, -0.85], [1, 0.85]] as const) P(30 + k, LAW(k), `lw${k}`, O3(x, 0, -1.35), stand(k ? "smile" : "grin", { wave: 0.86, facing: k ? -1 : 1, headTilt: ht(k, 5, 5), look: k ? -0.5 : 0.5 })); if (t > 60.9) sweat(at, 4); break; }
    case 35: { // no
      table(O3(0, 0, -0.35), DESK); const at = O3(0, 0, -1); P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "stern"]), { prop: "hug", headTilt: q(9 * Math.sin((t - 63.3) * 11) * Math.exp(-(t - 63.3) * 0.9), 3), look: q(-0.6 * Math.sin((t - 63.3) * 11), 4) })); { const u = clamp01((t - 63.35) / 0.55); if (u > 0 && u < 1) held("pen", 190, 200, penD, at, 0.45 + 0.7 * u, 1.3 + 1.1 * u - 1.9 * u * u, 0.16, 0.26, { rot: 9 * u }); } break; }
    case 36: { // nobody had signed
      table(O3(0, 0, -0.45), DESK); const w = t > TT.T_NOB - 0.1, up = glide01((t - 64.7) / 0.35); held("ctw", 440, 560, contractD(true), O3(0.0, 0, -0.38), 0, lerp(0.5, 1.29, up), 0.1, 0.5, { rot: q(0.03 * Math.sin(t * 4), 40) }); { const v = pop(t, TT.T_NOB + 0.75); if (v > 0.02) held("nst", 420, 150, (p) => { p.poly([[10, 10], [410, 10], [410, 140], [10, 140]], "#fff3de", 12); p.poly([[24, 24], [396, 24], [396, 126], [24, 126]], null, 7); word1(p, "NOT SIGNED", 210, 80, 54, RED, "sans-serif"); }, O3(0.0, 0, -0.38), 0, 1.3, 0.16, 0.44 * v, { rot: -0.2 }); } P(1, HAT, "hat", O3(-0.62, 0.1, -1.25), stand(ex<Expr>(t, [0, "neutral"], [TT.T_NOB, "shock"], [66.7, "dazed"]), { facing: 1, look: 0.7, wave: w ? 0.88 : 0.45, headTilt: ht(0, 7, 5) })); P(30, LAW(0), "lw0", O3(0.54, 0.1, -1.25), stand(ex<Expr>(t, [0, "neutral"], [TT.T_NOB, "nervous"], [66.7, "smile_closed"]), { facing: -1, look: -0.7, gl: [-0.3, 1.15], headTilt: ht(1, 7, 5) })); if (t > 66.9) held("moth" + PH(t, 6, 2), 160, 120, mothD(PH(t, 6, 2) ? 1 : 0), O3(0, 0, -0.3), 0.02 + 0.08 * Math.sin(t * 6), 1.62 + 0.45 * (t - 66.9), 0.2, 0.16); break; }
    case 37: { // the weather experts
      const M = (u: number, v: number): V3 => O3((u - 0.5) * 3.0, 2.5 + (0.5 - v) * 3.6, -3.3); const k = glide01((t - 68.2) / 1.8); wall(`sw${q((t * 1.1) % 3.1416, 14)}`, 400, 400, swirlD(-q((t * 1.1) % 3.1416, 14)), M(lerp(0.12, 0.44, k), lerp(0.36, 0.56, k)), 1.15); for (let j = 0; j < 3; j++) { const ph = PH(t + j * 0.2, 2, 6); if (t > 68.3 + 0.15 * j) wall(`cldk${ph}`, 420, 380, cloudD(ph, true), M(lerp(0.12, 0.44, k) + [0.02, 0.16, -0.12][j], lerp(0.36, 0.56, k) + [0.16, 0.02, 0.05][j]), 0.55 * pop(t, 68.3 + 0.15 * j)); } const at = O3(0.62, 0, -1.7); P(80, WEATH, "wth", at, stand(ex<Expr>(t, [0, "neutral"], [68.6, "smile"], [69.5, "proud"]), { wave: 0.9, facing: -1, headTilt: ht(0, 5, 4), look: -0.6 })); card(out, "pnt", 580, 80, pointD, O3(0.5, 1.72, -1.6), 1.25, 0.17, { rot: 2.55 + 0.05 * Math.sin(t * 4) }); P(81, LAW(1), "lw1", O3(-0.72, 0, -1.9), stand("nervous", { facing: 1, look: 0.7, headTilt: ht(1, 5, 4), wave: 0.45 })); break; }
    case 38: { // the whole coast
      const M = (u: number, v: number): V3 => O3((u - 0.5) * 3.0, 2.5 + (0.5 - v) * 3.6, -3.28); [[0.5, 0.1], [0.42, 0.27], [0.52, 0.4], [0.43, 0.55], [0.55, 0.66], [0.66, 0.74], [0.6, 0.86]].forEach(([u, v], j) => { const p2 = pop(t, 70.1 + 0.13 * j), ph = PH(t + j * 0.17, 2.2, 6); if (p2 > 0.02) wall(`cldk${ph}`, 420, 380, cloudD(ph, true), M(u + 0.012 * Math.sin(t * 2 + j), v), 0.66 * p2); }); break; }
    case 39: { // an act of God
      const at = O3(0, 1.02, -2.95), hit = t > TT.T_GAVEL - 0.05; P(9, JUDGE, "jdg", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_GAVEL, "proud"]), { prop: hit ? "gavelDown" : "gavelUp", headTilt: ht(0, 4, 3), look: t > 74 ? 0 : 0.2 }), B0); smk("gv", O3(0.42, 1.95, -2.3), TT.T_GAVEL - 0.05, 0.6); const g2 = glide01((t - TT.T_GAVEL) / 0.5); if (g2 > 0) card(out, `ray${q(g2, 8)}`, 400, 800, (p) => { p.g.globalAlpha = q(g2, 8); rayD(p); }, O3(0, 3.2, -3.3), 2.6, 4.4, { soft: true }); P(1, HAT, "hat", O3(-0.62, -0.1, -1.6), stand(ex<Expr>(t, [0, "nervous"], [TT.T_GAVEL, "shock"]), { facing: 1, look: 0.7, wave: 0.4, headTilt: ht(3) })); P(30, LAW(0), "lw0", O3(0.64, -0.1, -1.6), stand(ex<Expr>(t, [0, "nervous"], [TT.T_GAVEL + 0.1, "grin"]), { facing: -1, look: -0.7, headTilt: ht(4), wave: 0.4 })); break; }
    case 40: { // not a cent
      const at = O3(0, 0, 3); P(1, HAT, "hat", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_CENT - 0.1, "sad"]), { headTilt: ht(0, 6, 3), wave: 0.36 })); for (const s2 of [-1, 1]) { const v = pop(t, 74.95 + (s2 > 0 ? 0.15 : 0)); if (v > 0.02) held("pck", 140, 170, pockD, at, s2 * 0.3, 0.74, 0.12, s2 * 0.24 * v, { rot: s2 * 0.12 }); } if (t > 75.3) { const u = t - 75.3, f2 = PH(t, 5, 2) ? 1 : 0; held("moth" + f2, 160, 120, mothD(f2), at, -0.62 + 0.1 * Math.sin(u * 5), 0.85 + 0.75 * u, 0.2, 0.26); } for (const [k, x, z, o] of [[0, -6.7, -3, MAN(5)], [1, 6.7, -5, LADY(4)]] as const) walker(90 + k, o, `pc${k}`, O3(x, 0.19, z + (k ? -1 : 1) * 1.1 * (t - 74.5)), 0, k ? -1 : 1, "neutral", 1.4); veh("car", "#4a7a5c", O3(2.6, 0.02, -12 - 3 * (t - 74.5)), Math.PI / 2); flyers(0, 12, -30, 3, 7); break; }
    case 41: { // ordered rain, got a flood
      veh("flood", "slow", O3(0, 0.75, 0)); const b2 = 0.07 * Math.sin(t * 2.6); card(out, "bot2", 640, 200, (p) => { p.poly([[14, 40], [626, 40], [548, 184], [92, 184]], "#b8643c", 14); p.stroke([[40, 74], [600, 74]], 12, "#f0c088"); }, O3(0, 0.98 + b2, 1.75), 3.0, 0.94, { rot: 0.03 * Math.sin(t * 2) }); for (const [k, x, o, e] of [[0, -0.85, COUN(1), "sad"], [1, 0.02, MAYOR, "dazed"], [2, 0.85, COUN(3), "pained"]] as const) { const at = O3(x, 0.72 + b2, 1.5); P(20 + k, o, `bt${k}`, at, stand(e as Expr, { wave: k === 1 ? 0.94 : 0.5, headTilt: ht(k, 5, 4) }), B0); if (k === 1) umb(2, at); } for (const [k, kd, x, z] of [[0, "crate", 3.0, 3], [1, "barrel", -3.1, 4], [2, "crate", -3.3, -7]] as const) veh(kd, "", O3(x, 0.4 + 0.06 * Math.sin(t * 2 + k), z + 0.7 * (t - 76.5)), 0.5 + k + 0.1 * t, { roll: 0.2 }); card(out, "dck", 264, 176, duckD, O3(1.9 - 0.5 * (t - 76.5), 0.92 + b2, 4.4), 0.62, 0.41); foam(10, -5, 5, -20, 8, 0.75, 1.6, 2); rings(6, 0, 4, 6, 5, 0.8); break; }
    default: { // the bill goes up to heaven
      const rel = 78.75, u = Math.max(0, t - rel), y = 2.2 + 2.6 * u * Math.min(1, u * 1.2) * 0.9, sx = 0.22 * Math.sin(u * 2.1), wz = 3.05; const yb = Math.min(y, 7.1 + 0.15 * Math.sin(t * 1.6)); card(out, `ray8`, 400, 800, rayD, O3(0, 12.5, -6), 13, 21, { soft: true }); for (const s2 of [-1, 1]) card(out, "hvn", 700, 420, hvnD, O3(s2 * (4.6 + 1.1 * glide01((t - 79) / 1.6)), 19.4, -9), s2 * 10, 6);
      const gs = lerp(1, 1.42, glide01((t - 79.6) / 1.0)), gd = 1.1 * glide01((t - 79.3) / 0.6); card(out, "bln", 240, 570, balloonD("#d8443a"), O3(sx, yb - gd + 0.3 + 1.45 * gs, wz), 0.86 * gs, 2.04 * gs, { rot: -0.05 * Math.cos(u * 2.1) }); card(out, "bil", 420, 530, billD, O3(sx * 1.05, yb - gd + 0.3, wz + 0.03), 0.86 * gs, 1.085 * gs, { rot: 0.08 * Math.sin(u * 3) }); { const v = pop(t, 81.15); if (v > 0.02) { card(out, "rts", 520, 200, (p) => { p.poly([[10, 10], [510, 10], [510, 190], [10, 190]], "#fff3de", 13); p.poly([[26, 26], [494, 26], [494, 174], [26, 174]], null, 8); word1(p, "RETURN", 260, 72, 72, RED, "sans-serif"); word1(p, "TO SENDER", 260, 138, 58, RED, "sans-serif"); }, O3(sx * 1.05, yb - gd + 0.36, wz + 0.08), 1.15 * gs * v, 0.44 * gs * v, { rot: -0.18 }); smk("rtsm", O3(sx * 1.05, yb - gd + 0.4, wz + 0.06), 81.15, 1.5); } } for (const [k, x, o] of [[0, -0.95, MAYOR], [1, 0.95, LAW(0)], [2, -1.75, COUN(1)], [3, 1.75, COUN(3)]] as const) P(20 + k, o, `gd${k}`, O3(x, 0, 2.7 - 0.5 * (k >> 1)), stand(ex<Expr>(t, [0, "smile_closed"], [rel, "grin"], [79.8, "smile"]), { wave: u > 0 ? wv(k, 6) : k < 2 ? 0.9 : 0.4, headTilt: ht(k, 6, 4), facing: x < 0 ? 1 : -1 })); flyers(0, 12, -16, 4, 6, "#f4f0ea", 1.3); break; }
  }
  void wetGround;
  return out;
};
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
