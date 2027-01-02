// The Bank That Came in the Mail: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { trousers, BODY as KBODY, fistCard, puffDraw, staged, swap } from "../../restyle/kit";
import { PROP_DRAW, drawTwoHand } from "./toon";
import { MAPP, SLOPE } from "./world_sets";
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
const RED = "#c8303a";
const BND = (v: number) => ["#2f4a8a", "#c8303a", "#2f2428", "#3f7a5a", "#8a4a3c", "#5a3a6a"][v % 6];
/** William Coltharp: rust coat, straw boater with a green band, a big red moustache */
const COLT: Outfit = { jacket: "#c8692c", pants: "#5a4a5c", boots: "#4a3020", hat: "boater", cap: "#2f7a5a", hair: "#8a3a1c", moustache: "#a8461e", buttons: "#f6e0a0", belt: "#f4ead0", skin: SK[0] };
const CLERK: Outfit = { jacket: "#3a5f94", pants: "#2f4470", boots: "#1f1a24", hat: "copcap", cap: "#2f4f86", hair: "#5a5058", moustache: "#5a5058", buttons: "#f0c850", belt: "#2a2430", skin: SK[1] };
const POST = (v: number): Outfit => ({ ...CLERK, hair: ["#5a3422", "#c8763a", "#2f2428"][v % 3], moustache: v % 2 ? "#c8763a" : undefined, skin: SK[(v + 2) % 4], build: v % 3 === 1 ? "stout" : undefined });
const WASH = (v: number): Outfit => ({ jacket: v ? "#5a4a6a" : "#33384e", pants: v ? "#4a3a58" : "#33384e", boots: "#1c1a22", hat: v ? "hair" : "tophat", cap: "#2f2f3c", hair: "#d8d0c8", moustache: "#d8d0c8", buttons: "#f0c850", belt: "#f4f0e4", skin: SK[v ? 3 : 0], build: "stout" });
const MASON: Outfit = { jacket: "#e4d8c0", pants: "#6a5a44", boots: "#4a3020", hat: "cap", cap: "#7a6a4a", hair: "#2f2428", beard: "#2f2428", buttons: "#8a5a3c", belt: "#8a4a30", skin: SK[2], build: "stout" };
const BRICKM: Outfit = { jacket: "#4a7a8a", pants: "#4a4a58", boots: "#2a2024", hat: "hair", hair: "#3a3038", moustache: "#3a3038", buttons: "#f0c850", belt: "#f4ead0", skin: SK[3] };
const TEAM: Outfit = { jacket: "#8a5a3c", pants: "#4a4a5a", boots: "#3a2a24", hat: "fedora", cap: "#7a5a3c", hair: "#8a8488", moustache: "#8a8488", buttons: "#d8b878", belt: "#3a2a24", skin: SK[1], build: "stout" };
const MODERN: Outfit = { jacket: "#e8b83c", pants: "#4a5a7a", boots: "#f0f0f0", hat: "hair", hair: "#3a2a24", buttons: "#e8b83c", belt: "#d8a02c", skin: SK[2] };
const MAN = (v: number): Outfit => ({ jacket: ["#5a7a9a", "#c8a878", "#7a8a6a", "#b86a54", "#8a7a9a", "#d8c8a4"][v % 6], pants: ["#5a5460", "#8a7a68", "#4a5468"][v % 3], boots: "#3a2a24", hat: v % 2 ? "cap" : "fedora", cap: v % 2 ? ["#6a5a4a", "#4a6a94", "#8a4a3c"][v % 3] : ["#8a6a4a", "#5a5058", "#c8a878"][v % 3], hair: ["#5a3422", "#2f2428", "#c8763a", "#8a8488"][v % 4], moustache: [undefined, "#2f2428", "#c8763a", undefined, "#5a3422"][v % 5], buttons: "#f0e0c0", skin: SK[v % 4], build: v % 4 === 1 ? "stout" : undefined });
const LADY = (v: number): Outfit => { const c = ["#c8584c", "#4a7a9a", "#8a6aa0", "#d89a3c", "#5a8a6a"][v % 5]; return { jacket: c, dress: c, pants: c, boots: "#3a2a24", hat: "ladyhat", cap: ["#f0dfb4", "#7a3a4a", "#e8c8a0", "#4a5a78", "#f4ead0"][v % 5], hair: ["#5a3422", "#c8763a", "#2f2428", "#d8a850"][v % 4], belt: "#f4ead0", buttons: "#f4ead0", skin: SK[v % 4] }; };

// ---------------- props ----------------
const word1 = (p: Pen, s: string, x: number, y: number, px: number, c = INKC, font = "serif") => { const g = p.g; g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px ${font}`; g.fillText(s, x, y); };
const g3 = (p: Pen, f: () => void) => { p.g.save(); f(); p.g.restore(); };
const smack = (p: Pen) => { const P: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10, r = i % 2 ? 108 : 186; P.push([200 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.92]); } p.poly(P, "#ffd84a", 13); const Q: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10 + 0.1, r = i % 2 ? 60 : 112; Q.push([200 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.92]); } p.poly(Q, "#fff6d0", 0); };
/** one brown paper parcel, 420 x 280: string, label, stamp */
const parD = (k = 0, stamp = true) => (p: Pen) => { p.poly([[14, 60], [70, 14], [406, 14], [352, 60]], mix("#d8a870", "#ffffff", 0.12), 11); p.poly([[352, 60], [406, 14], [406, 214], [352, 266]], "#a87444", 11); p.poly([[14, 60], [352, 60], [352, 266], [14, 266]], ["#c8955c", "#bd8a52", "#d2a16a"][k % 3], 13); p.stroke([[182, 62], [182, 264]], 16, INKC); p.stroke([[182, 62], [182, 264]], 9, "#f6e8c4"); p.stroke([[182, 60], [236, 16]], 9, "#f6e8c4"); p.stroke([[18, 104], [350, 104]], 16, INKC); p.stroke([[18, 104], [350, 104]], 9, "#f6e8c4"); p.poly([[36, 128], [166, 128], [166, 240], [36, 240]], "#fbf4e2", 7); word1(p, "VERNAL", 101, 164, 29, "#4a2c34", "sans-serif"); word1(p, "UTAH", 101, 204, 34, "#4a2c34", "sans-serif"); if (stamp) { p.poly([[264, 124], [330, 124], [330, 206], [264, 206]], "#fbf4e2", 6); p.poly([[272, 132], [322, 132], [322, 198], [272, 198]], RED, 0); word1(p, "5¢", 297, 167, 32, "#fff4dc"); } };
/** a leaning tower of parcels: n high, 420 x 1500, the foot at the bottom */
const towD = (n: number, sw: number) => (p: Pen) => { for (let i = 0; i < n; i++) g3(p, () => { const u = i / 7; p.g.translate(sw * 70 * u * u + 14 * Math.sin(i * 2.3), 1212 - i * 204); parD(i, i % 2 === 0)(p); }); };
const stampH = (p: Pen) => { p.ell(120, 60, 44, 50, "#a8482c", 12); p.poly([[102, 100], [138, 100], [146, 190], [94, 190]], "#a8482c", 11); p.poly([[40, 186], [200, 186], [204, 244], [36, 244]], "#5a4a58", 12); p.stroke([[44, 252], [196, 252]], 12, RED); };
/** a brick in the hand, 340 x 200; rough = made in town */
const brkD = (rough = false) => (p: Pen) => { const c = rough ? "#9c6a48" : "#cc5a3a"; p.poly([[16, 66], [76, 18], [324, 18], [272, 66]], mix(c, "#ffffff", 0.22), 11); p.poly([[272, 66], [324, 18], [324, 126], [272, 182]], mix(c, "#2a1420", 0.28), 11); p.poly(rough ? [[14, 72], [90, 62], [180, 70], [272, 64], [276, 120], [268, 182], [170, 176], [80, 186], [18, 178], [10, 120]] : [[16, 66], [272, 66], [272, 182], [16, 182]], c, 12); if (rough) { for (const [x, y] of [[60, 100], [140, 140], [210, 96], [96, 156], [240, 150]] as const) p.ell(x, y, 11, 8, "#7a4c32", 0); } else { p.poly([[106, 32], [264, 32], [238, 54], [80, 54]], mix(c, "#2a1420", 0.2), 5); p.stroke([[34, 84], [180, 84]], 8, "#f0a080"); } };
const starD = (p: Pen) => { p.poly([[80, 6], [94, 64], [154, 80], [94, 96], [80, 154], [66, 96], [6, 80], [66, 64]], "#fff8d8", 0); };
const bagM = (p: Pen) => { p.poly([[112, 66], [188, 66], [216, 20], [150, 36], [86, 18]], "#d8b878", 11); p.poly([[106, 74], [194, 74], [272, 190], [262, 286], [206, 308], [94, 308], [38, 286], [28, 190]], "#e0c088", 13); p.poly([[96, 62], [204, 62], [204, 86], [96, 86]], "#a8643a", 9); word1(p, "$", 150, 210, 150, "#4a7a3a", "serif"); };
/** a balance, 800 x 660: a brick on the left, four bags of money on the right */
const balD = (a: number) => (p: Pen) => { const cx = 400, cy = 150, L = 262, dy = L * Math.sin(a), dx = L * Math.cos(a); p.stroke([[cx, cy], [cx, 620]], 40, INKC); p.stroke([[cx, cy], [cx, 616]], 24, "#d8a040"); p.poly([[270, 600], [530, 600], [560, 650], [240, 650]], "#d8a040", 13); p.stroke([[cx - dx, cy - dy], [cx + dx, cy + dy]], 36, INKC); p.stroke([[cx - dx, cy - dy], [cx + dx, cy + dy]], 21, "#e8b850"); p.ell(cx, cy, 30, 30, "#f8d880", 10);
  const pan = (x: number, y: number, f: () => void) => { p.stroke([[x, y], [x - 104, y + 250]], 7, INKC); p.stroke([[x, y], [x + 104, y + 250]], 7, INKC); f(); p.poly([[x - 130, y + 246], [x + 130, y + 246], [x + 80, y + 300], [x - 80, y + 300]], "#e8b850", 12); };
  pan(cx - dx, cy - dy, () => g3(p, () => { p.g.translate(cx - dx - 76, cy - dy + 160); p.g.scale(0.46, 0.46); brkD()(p); }));
  pan(cx + dx, cy + dy, () => { for (const [ox, oy] of [[-104, 158], [-4, 158], [-56, 158], [-54, 74]] as const) g3(p, () => { p.g.translate(cx + dx + ox, cy + dy + oy); p.g.scale(0.36, 0.3); bagM(p); }); }); };
/** the post office scale, 420 x 640: the plate at y = 130, the needle shows lb of 60 */
const dialD = (lb: number) => (p: Pen) => { p.poly([[40, 104], [380, 104], [360, 140], [60, 140]], "#c8ccd4", 12); p.stroke([[210, 140], [210, 210]], 44, INKC); p.stroke([[210, 140], [210, 210]], 28, "#8a94a4"); p.poly([[70, 560], [350, 560], [390, 624], [30, 624]], "#8a3a34", 13); p.poly([[96, 200], [324, 200], [344, 570], [76, 570]], "#b8483c", 13); p.ell(210, 376, 146, 146, "#e0b048", 12); p.ell(210, 376, 124, 124, "#fbf4e2", 8); for (let i = 0; i <= 6; i++) { const a = ((-220 + i * 260 / 6) * Math.PI) / 180; p.stroke([[210 + 96 * Math.cos(a), 376 + 96 * Math.sin(a)], [210 + 114 * Math.cos(a), 376 + 114 * Math.sin(a)]], i === 5 ? 12 : 7, i === 5 ? RED : INKC); word1(p, `${i * 10}`, 210 + 74 * Math.cos(a), 376 + 74 * Math.sin(a), i === 5 ? 34 : 24, i === 5 ? RED : INKC, "sans-serif"); } const a = ((-220 + (lb * 260) / 60) * Math.PI) / 180; p.stroke([[210 - 22 * Math.cos(a), 376 - 22 * Math.sin(a)], [210 + 104 * Math.cos(a), 376 + 104 * Math.sin(a)]], 13, INKC); p.ell(210, 376, 15, 15, RED, 6); word1(p, "LB", 210, 450, 30, INKC, "sans-serif"); };
const ruleD = (p: Pen) => { p.poly([[14, 14], [486, 14], [486, 386], [14, 386]], "#fbf4e2", 14); p.poly([[32, 32], [468, 32], [468, 368], [32, 368]], null, 6); word1(p, "ONE RULE", 250, 92, 72, "#2f5a8a"); p.stroke([[80, 146], [420, 146]], 7, "#a89a8a"); word1(p, "50 LB", 250, 222, 118, RED, "sans-serif"); word1(p, "AND NOT A BIT MORE", 250, 322, 35, "#5a4a50", "sans-serif"); };
const rule2D = (n: number) => (p: Pen) => { p.poly([[14, 14], [606, 14], [606, 746], [14, 746]], "#fbf4e2", 15); p.poly([[34, 34], [586, 34], [586, 726], [34, 726]], null, 6); word1(p, "NEW RULE", 310, 110, 92, RED); word1(p, "WASHINGTON, 1916", 310, 190, 42, "#5a4a50"); p.stroke([[80, 232], [540, 232]], 8, "#a89a8a"); if (n > 0) { word1(p, "200 LB", 310, 340, 150, "#2f4a7a", "sans-serif"); word1(p, "A DAY", 310, 458, 96, "#2f4a7a", "sans-serif"); } if (n > 1) { p.poly([[70, 540], [550, 540], [550, 680], [70, 680]], "#ffe08a", 11); word1(p, "NO MORE BRICKS", 310, 612, 47, RED, "sans-serif"); } };
const boardD = (n: number) => (p: Pen) => { p.poly([[10, 10], [690, 10], [690, 610], [10, 610]], "#8a5a36", 13); p.poly([[36, 36], [664, 36], [664, 584], [36, 584]], "#3a5a4c", 9); const w = (s: string, x: number, y: number, z: number, c = "#f4f0e0") => word1(p, s, x, y, z, c, "sans-serif"); w("LIMIT: 50 LB", 350, 100, 62, "#ffd890"); if (n > 0) { p.poly([[86, 190], [230, 190], [230, 262], [86, 262]], "#cc5a3a", 7); w("= 5 LB", 400, 228, 74); } if (n > 1) { w("10 × 5 LB", 350, 366, 86); p.stroke([[120, 430], [580, 430]], 9, "#f4f0e0"); } if (n > 2) { w("50 LB!", 350, 508, 106, "#ffd84a"); } };
const crossD = (n: number) => (p: Pen) => { p.stroke([[40, 40], [40 + 320 * Math.min(1, n * 2), 40 + 320 * Math.min(1, n * 2)]], 62, INKC); p.stroke([[40, 40], [40 + 320 * Math.min(1, n * 2), 40 + 320 * Math.min(1, n * 2)]], 40, RED); if (n > 0.5) { const k = n * 2 - 1; p.stroke([[360, 40], [360 - 320 * k, 40 + 320 * k]], 62, INKC); p.stroke([[360, 40], [360 - 320 * k, 40 + 320 * k]], 40, RED); } };
/** a line drawn along the map, 1000 x 886; the points are u, v; n 0..1 */
const routeD = (pts: P2[], n: number, c: string, dash = false) => (p: Pen) => { const P = pts.map(([u, v]) => [u * 1000, v * 886] as P2), L = P.slice(1).map((b, i) => Math.hypot(b[0] - P[i][0], b[1] - P[i][1])); let r = n * L.reduce((a, b) => a + b, 0); const out: P2[] = [P[0]]; for (let i = 0; i < L.length && r > 0; i++) { const k = Math.min(1, r / L[i]); out.push([P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k]); r -= L[i]; } if (out.length < 2) return; const g = p.g; g.lineCap = "round"; g.lineJoin = "round"; if (dash) g.setLineDash([2, 44]); for (const [w, cc] of [[38, INKC], [23, c]] as const) { g.strokeStyle = cc; g.lineWidth = w; g.beginPath(); out.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } g.setLineDash([]); };
const mileD = (s: string, c: string) => (p: Pen) => { p.poly([[10, 10], [450, 10], [450, 130], [10, 130]], "#fbf4e2", 12); word1(p, s, 230, 74, 68, c, "sans-serif"); };
const trowD = (p: Pen) => { p.stroke([[60, 250], [60, 160]], 38, INKC); p.stroke([[60, 248], [60, 162]], 24, "#a8643a"); p.stroke([[60, 164], [60, 120]], 16, INKC); p.poly([[60, 10], [112, 100], [98, 128], [22, 128], [8, 100]], "#b8c0cc", 11); };
const planD = (p: Pen) => { p.poly([[14, 20], [446, 12], [440, 300], [20, 308]], "#4a7ab0", 12); p.g.strokeStyle = "#e8f2fa"; p.g.lineWidth = 7; p.g.strokeRect(100, 80, 260, 170); for (const x of [130, 212, 294]) p.g.strokeRect(x, 104, 36, 46); p.g.strokeRect(208, 180, 44, 70); word1(p, "BANK", 230, 50, 34, "#e8f2fa", "sans-serif"); };
const barrowD = (n: number, r: number) => (p: Pen) => { g3(p, () => { for (let i = 0; i < n; i++) { p.g.save(); p.g.translate(110 + (i % 2) * 150 - (i > 3 ? -40 : 0) * 1, 190 - Math.floor(i / 2) * 106); p.g.scale(0.5, 0.5); parD(i)(p); p.g.restore(); } }); p.stroke([[20, 205], [130, 318], [420, 340]], 24, INKC); p.stroke([[22, 206], [130, 318], [420, 340]], 12, "#a8743f"); p.poly([[96, 312], [454, 312], [404, 396], [150, 396]], "#b8483c", 12); p.ell(440, 416, 50, 50, "#3a3440", 10); p.ell(440, 416, 26, 26, "#d8b878", 6); p.stroke([[440 - 34 * Math.cos(r), 416 - 34 * Math.sin(r)], [440 + 34 * Math.cos(r), 416 + 34 * Math.sin(r)]], 7, INKC); p.stroke([[170, 396], [160, 462]], 16, INKC); };
const phoneD = (p: Pen) => { p.poly([[14, 12], [226, 12], [226, 408], [14, 408]], "#2c2c3a", 13); p.poly([[34, 44], [206, 44], [206, 376], [34, 376]], "#f4f8fa", 0); p.poly([[70, 80], [170, 80], [170, 156], [70, 156]], "#c8955c", 8); p.stroke([[120, 82], [120, 154]], 8, "#f6e8c4"); word1(p, "PARCEL", 120, 206, 36, INKC, "sans-serif"); p.poly([[46, 240], [194, 240], [194, 306], [46, 306]], RED, 7); word1(p, "LATE", 120, 275, 50, "#fff", "sans-serif"); };
const ribD = (l: boolean) => (p: Pen) => { p.poly(l ? [[10, 20], [390, 40], [340, 66], [384, 92], [10, 78]] : [[390, 20], [10, 40], [60, 66], [16, 92], [390, 78]], RED, 11); };
const sciD = (p: Pen) => { p.stroke([[40, 20], [150, 190]], 30, INKC); p.stroke([[160, 20], [50, 190]], 30, INKC); p.stroke([[40, 20], [150, 190]], 17, "#d4d8e0"); p.stroke([[160, 20], [50, 190]], 17, "#d4d8e0"); for (const x of [40, 160]) { p.ell(x, 226, 34, 34, null as unknown as string, 0); p.arc(x, 226, 28, 30, 0, 360, 15, "#c8303a"); } };
const receD = (p: Pen) => { p.poly([[14, 12], [346, 12], [346, 268], [14, 268]], "#fbf4e2", 11); word1(p, "RECEIVED:", 180, 62, 46, "#4a2c34"); word1(p, "1 BANK", 180, 132, 70, RED, "sans-serif"); p.stroke([[50, 226], [310, 226]], 7, INKC); p.stroke([[76, 210], [110, 178], [134, 216], [172, 184], [200, 214], [260, 190]], 8, "#2f4a8a"); };
const tumbD = (p: Pen) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; p.g.save(); p.g.translate(150, 150); p.g.rotate(a); p.arc(0, 0, 118 - i * 5, 70 + i * 6, 0, 300, 9, i % 2 ? "#a87a48" : "#7a5634"); p.g.restore(); } };
const flapD = (k: number) => (p: Pen) => { p.poly([[30, 40 + 20 * k], [180, 14], [300, 70], [380, 40], [360, 250], [230, 288], [120, 250], [16, 270]], ["#c8955c", "#d8a870", "#b07c48"][k % 3], 12); p.stroke([[90, 90], [200, 140], [320, 110]], 7, "#a06c3c"); };
const confD = (c: string) => (p: Pen) => { p.poly([[8, 12], [42, 6], [44, 26], [10, 32]], c, 0); };
const SMK = "214,196,170";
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
  const ROOMK: Record<number, number> = { 2: 0, 5: 1, 8: 2, 9: 0, 10: 0, 11: 0, 12: 2, 13: 0, 14: 0, 15: 0, 16: 0, 17: 0, 18: 2, 22: 2, 23: 0, 24: 0, 25: 3, 26: 0 }, OX = s.set === "rooms" ? TT.ROOM_X[ROOMK[id] ?? 0] : 0, O3 = (x: number, y: number, z: number) => at3(s.set, OX + x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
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
  const COUNT = "3.7,0.8,1.0,#a86a3c,#6a3c2a,front", DESK = "2.5,0.95,0.86,#8a5236,#6a3c2a,front";
  const par = (k: number, at: V3, w = 0.62, rot = 0) => card(out, `par${k % 3}`, 420, 280, parD(k), at, w, (w * 280) / 420, { rot });
  const brick = (at: V3, w: number, rough = false, rot = 0) => card(out, rough ? "brkR" : "brkF", 340, 200, brkD(rough), at, w, (w * 200) / 340, { rot });
  const MP = (u: number, v: number, dz = 0): V3 => O3((u - 0.5) * 3.5 * 0.881, 2.75 + (0.5 - v) * 3.1 * 0.866, -3.3 + dz);
  const mapLine = (key: string, pts: P2[], n: number, c: string, dash = false) => { const m = q(n, 40); if (m > 0) card(out, `rt${key}${m}`, 1000, 886, routeD(pts, m, c, dash), MP(0.5, 0.5, 0.04), 3.5 * 0.881, 3.1 * 0.866, { yaw: 0 }); };
  const trail = (n: number, at: V3, dx: number, w: number, c: string, z = 0.2, life = 0.9) => { for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1; card(out, `dw${c}${k % 3}${q(1 - u, 8)}`, 400, 300, smokeDraw((k % 3) + 1, q(0.6 * (1 - u), 10), c), [at[0] + dx * u, at[1] + 0.15 + 0.5 * w * u, at[2] + z * (k % 2 ? 1 : -1)], w * (0.5 + 1.1 * u), w * 0.75 * (0.5 + 1.1 * u), { soft: true }); } };
  const horse1 = (at: V3, sc: number, coat: string, mane: string, k = 0) => { const ph = PH(t + 0.2 * k, 1.5, 12); card(out, `hrs${coat}${ph}`, 860, 640, (p) => { p.g.translate(10, 10); horse(coat, mane, ph)(p); }, [at[0], at[1] + 1.02 * sc, at[2]], 2.75 * sc, 2.05 * sc); };
  const confetti = (n: number, cx: number, cz: number, w: number, y0: number, t0: number) => { for (let k = 0; k < n; k++) { const v = t - t0 - 0.03 * (k % 9); if (v < 0) continue; const u = ((v * (0.28 + 0.12 * hh(k, 2))) % 1), c = ["#e8443a", "#f0c040", "#4a8ac8", "#5aa860", "#f4f0e4"][k % 5]; card(out, "cf" + c, 50, 40, confD(c), O3(cx + (hh(k, 3) - 0.5) * w + 0.2 * Math.sin(t * 3 + k), y0 * (1 - u), cz + (hh(k, 4) - 0.5) * 2), 0.11, 0.09, { rot: t * 4 + k }); } };
  /** the office stamps, the fist comes down at t0 */
  const stampAt = (at: V3, t0: number, w = 0.26) => { const u = t - t0, y = u < -0.18 ? 0.5 : u < 0 ? lerp(0.5, 0, (u + 0.18) / 0.18) : u < 0.12 ? 0 : Math.min(0.5, (u - 0.12) * 2.4); card(out, "stmp", 240, 270, stampH, [at[0], at[1] + w * 0.55 + y, at[2]], w, (w * 270) / 240); card(out, "stslv", 400, 1200, (p) => { p.stroke([[330, -20], [80, 1140]], 74, INKC); p.stroke([[330, -20], [80, 1140]], 50, "#3f62b8"); p.stroke([[58, 1130], [102, 1140]], 32, INKC); p.stroke([[60, 1131], [100, 1140]], 17, "#ffffff"); }, [at[0] + w * 0.6, at[1] + w * 3.5 + y, at[2] + 0.03], w * 1.8, w * 5.4); card(out, "stfst", 120, 120, fistCard(1), [at[0], at[1] + w * 0.83 + y, at[2] + 0.05], w * 0.66, w * 0.66); };
  switch (id) {
    case 1: { // a bank in the mail
      const u = t / TT.T_DROP, y = t < TT.T_DROP ? 9.5 * (1 - u * u) : 0.32 * Math.abs(Math.sin((t - TT.T_DROP) * 9)) * Math.exp(-(t - TT.T_DROP) * 4), sq = t > TT.T_DROP ? 1 - 0.09 * Math.exp(-(t - TT.T_DROP) * 7) * Math.cos((t - TT.T_DROP) * 20) : 1.03; veh("wrap", "", O3(0, y, -12), 0.03 * Math.sin(t * 2), { s: 0.8, sy: sq }); for (const [k, x] of [[0, -4], [1, 4], [2, 0]] as const) dust(`w${k}`, O3(x, 0, -8.6), TT.T_DROP, 4.2, 1.3);
      const hop = t > TT.T_DROP ? 0.4 * Math.max(0, Math.sin((t - TT.T_DROP) * 7)) * Math.exp(-(t - TT.T_DROP) * 2) : 0; P(1, COLT, "col", O3(1.05, hop, 2.6), stand(ex<Expr>(t, [0, "grin"], [0.9, "laugh"]), { wave: 0.95, facing: -1, headTilt: ht(0, 5, 4) })); P(2, CLERK, "clk", O3(-1.0, hop * 1.4, 2.2), stand(ex<Expr>(t, [0, "nervous"], [0.72, "shock"]), { wave: wv(1, 10), facing: 1, look: 0.6, headTilt: ht(1, 7, 8) })); for (const [k, x, z, o] of [[0, -3.4, -2.5, LADY(0)], [1, 3.3, -3, MAN(2)], [2, 3.9, 0.6, LADY(1)], [3, -3.9, 0.4, MAN(1)]] as const) man(k, o, `hk${k}`, x, z, stand(t > 0.7 ? "shock" : "neutral", { wave: t > 0.7 ? wv(k, 9) : 0.4, headTilt: ht(k) }), hop); break; }
    case 2: { // brick by brick
      table(O3(0, 0, -1.1), COUNT); [2.73, 3.02, 3.32].forEach((t0, k) => { const x = -0.45 + 0.45 * k, u = clamp01((t - t0 + 0.16) / 0.16); if (u > 0) { const y = 1.17 + 0.9 * (1 - u * u) + (u >= 1 ? 0.06 * Math.abs(Math.sin((t - t0) * 16)) * Math.exp(-(t - t0) * 9) : 0); brick(O3(x, y - 0.04, -0.95), 0.42, false, (1 - u) * 0.6); smk("bk" + k, O3(x, 1.1, -0.85), t0, 0.5); } }); P(2, CLERK, "clk", O3(0, 0.08, -2.0), stand("nervous", { wave: 0.5, look: q(0.6 * Math.sin((t - 2.7) * 5), 4), headTilt: ht(1, 5, 6) })); break; }
    case 3: { // the post office had to deliver it
      const x = -0.9 + 0.68 * (t - 3.75), at = O3(x, 0, 0), sw = q(0.75 * Math.sin(t * 3.6), 14); walker(2, POST(0), "pst0", at, 1, 0, "pained", 1.7, { gl: [0.3, 0.9], gr: [0.68, 0.94] }); card(out, `tow${sw}`, 420, 1500, towD(7, sw), O3(x + 0.5, 0.92 + 1.42 + bobY(2, 9, 0.03), 0.16), 0.8, 2.857); sweat(at, 3); man(5, LADY(2), "sh5", 2.5, -2.6, stand("shock", { facing: -1, look: -0.6, wave: 0.8, headTilt: ht(5) })); man(6, MAN(0), "sh6", -2.3, -3.0, stand("nervous", { facing: 1, look: 0.6, headTilt: ht(6) })); trail(3, O3(x - 0.3, 0, 0.1), -0.9, 0.5, "226,200,160"); break; }
    case 4: { // the new bank goes up
      veh("site", "", O3(0, 0, -12)); const at = O3(-0.72, 0, -0.9); P(1, COLT, "col", at, stand(ex<Expr>(t, [0, "smile"], [7.6, "proud"], [8.6, "grin"]), { gl: [-0.2, 0.86], gr: [0.45, 0.88], headTilt: ht(0, 5, 4), look: t > 7.6 ? 0.5 : 0 })); held("pln", 460, 320, planD, at, 0.12, 0.86, 0.16, 0.7, { rot: q(0.04 * Math.sin(t * 3), 30) }); for (const [k, x, y, z] of [[0, 2.4, 2.78, -11.4], [1, -2.6, 2.78, -11.4]] as const) { const a = O3(x, y, z); P(10 + k, k ? MAN(3) : MASON, `ms${k}`, a, stand("smile", { wave: q(0.7 + 0.24 * Math.sin(t * 8 + k * 2), 8), headTilt: ht(k, 5, 6) }), B0); tool("trw", 120, 260, trowD, a, 0.22, q(0.4 * Math.sin(t * 8 + k * 2), 14), 60, 210); } walker(12, MAN(1), "ms2", O3(3.0 - 1.1 * (t - 5.85), 0, -6.5), -1, 0, "pained", 1.6); brick(O3(3.0 - 1.1 * (t - 5.85) - 0.1, 1.42, -6.3), 0.6, true); veh("barrel", "", O3(-3.4, 0, -7)); veh("crate", "", O3(3.8, 0, -8), 0.3); flyers(0, 13, -26, 3, 8); break; }
    case 5: { // the fancy bricks
      const s2 = 0.3 * Math.sin(t * 1.3); veh("ped", "", O3(0, 0, -0.9)); veh("brick", "", O3(0, 1.32, -0.9), 0.35 + s2 * 0.6, { s: 1.25 }); glowAt(O3(0, 1.5, -1.25), 1.7); for (let k = 0; k < 5; k++) { const u = (((t * 0.9 + k * 0.23) % 1) + 1) % 1, a = Math.sin(u * Math.PI) * 0.17; if (a > 0.02) card(out, "star", 160, 160, starD, O3([-0.34, 0.3, 0.05, 0.42, -0.18][k], [1.66, 1.6, 1.78, 1.42, 1.44][k], -0.55), a, a, { rot: u }); } P(1, COLT, "col", O3(-0.8, 0, -1.6), stand(ex<Expr>(t, [0, "neutral"], [TT.T_FANCY, "shock"], [10.7, "grin"]), { facing: 1, look: 0.7, prop: t > 10.6 ? "hug" : undefined, wave: t > 10.6 ? undefined : 0.7, headTilt: ht(0, 6, 4) })); P(8, BRICKM, "brm", O3(0.72, 0, -1.75), stand("proud", { facing: -1, look: -0.6, wave: 0.88, headTilt: ht(3, 5, 4) })); break; }
    case 6: { // no railway
      veh("sign", "", O3(0.1, 0, -3.6)); const at = O3(-0.55, 0, -2.6); P(1, COLT, "col", at, stand(ex<Expr>(t, [0, "neutral"], [13.5, "nervous"], [14.3, "sad"]), { wave: 0.86, look: q(0.8 * Math.sin(t * 2.4), 5), headTilt: ht(0, 5, 3) })); { const u = t - 12.4, x = 3.4 - 2.6 * u, y = 0.42 + 0.35 * Math.abs(Math.sin(u * 4)); card(out, "tmb", 300, 300, tumbD, O3(x, y, -1.4), 0.85, 0.85, { rot: 4 * u }); trail(3, O3(x, 0, -1.4), 1.0, 0.5, "226,196,150", 0.05); } card(out, "cse", 300, 230, (p) => { p.arc(150, 46, 40, 34, 180, 360, 15); p.poly([[16, 48], [284, 48], [288, 218], [12, 218]], "#a8643a", 13); for (const x of [70, 230]) p.poly([[x - 14, 50], [x + 14, 50], [x + 14, 216], [x - 14, 216]], "#7a4426", 6); }, O3(0.55, 0.26, -2.5), 0.66, 0.5); flyers(-4, 11, -30, 4, 8, "#3a3440", 1.4); break; }
    case 7: { // in by wagon
      const x = -1.9 + 0.8 * (t - 15.0), j = 0.03 * Math.abs(Math.sin(t * 9)); veh("wagon", "", O3(x, 0.05 + j, 0), 0, { pitch: 0.012 * Math.sin(t * 7) }); horse1(O3(x + 3.5, 0.05, 0.05), 1.08, "#8a5a3c", "#3a2a24", 0); horse1(O3(x + 3.95, 0.05, -0.65), 1.08, "#c8a078", "#6a4a34", 1); P(9, TEAM, "tem", O3(x + 1.05, 1.5 + j, 0.2), stand("tired", { gl: [0.26, 0.78], gr: [0.34, 0.74 + 0.06 * Math.abs(Math.sin(t * 6))], headTilt: ht(2, 6, 4) }), { blob: false, scale: 0.92 }); card(out, "rein", 700, 200, (p) => { p.stroke([[12, 16], [350, 120], [688, 150]], 11, INKC); p.stroke([[12, 40], [350, 150], [688, 186]], 11, INKC); }, O3(x + 2.75, 1.98 + j, 0.3), 2.9, 0.83); trail(5, O3(x - 1.4, 0, 0.6), -2.2, 0.9, "226,190,140", 0.5); break; }
    case 8: { // four times what they were worth
      table(O3(0, 0, -0.7), DESK); const a = q(lerp(0, 0.3, glide01((t - 17.15) / 0.35)) + 0.05 * Math.sin((t - 17.2) * 9) * Math.exp(-Math.max(0, t - 17.2) * 2), 40); card(out, `bal${a}`, 800, 660, balD(a), O3(0.02, 1.5, -0.45), 1.42, 1.17); P(1, COLT, "col", O3(0.0, 0.78, -1.75), stand(ex<Expr>(t, [0, "neutral"], [17.3, "shock"], [18.4, "pained"]), { wave: 0.94, headTilt: ht(0, 7, 6) })); sweat(O3(0, 0.78, -1.75), 4); break; }
    case 9: { // the post office takes big parcels
      table(O3(0, 0, -1.4), COUNT); const n = [[-1.15, 19.0], [1.1, 19.5], [-0.75, 20.3], [0.78, 20.8]] as const; n.forEach(([x, t0], k) => { const v = pop(t, t0); if (v > 0.02) par(k, O3(x, 1.0 + 0.21 * v + (k > 1 ? 0.36 : 0), -1.2 + 0.05 * k), 0.66 * v); }); const at = O3(0, 0.08, -2.2); P(2, CLERK, "clk", at, stand(ex<Expr>(t, [0, "smile"], [20.3, "grin"], [21.0, "proud"]), { wave: 0.92, headTilt: ht(1, 6, 5) })); par(1, O3(0.0, 1.22, -1.15), 0.86, 0.04 * Math.sin(t * 5)); P(20, LADY(2), "sh5", O3(-1.12, 0, -0.35), stand("smile", { facing: 1, look: 0.7, wave: 0.5, headTilt: ht(4) })); P(21, MAN(0), "sh6", O3(1.15, 0, -0.45), stand("shock", { facing: -1, look: -0.6, wave: 0.7, headTilt: ht(5) })); break; }
    case 10: { // cheap, with one rule
      table(O3(0, 0, -1.0), COUNT); const up = glide01((t - 22.6) / 0.25); P(2, CLERK, "clk", O3(-0.42, 0.14, -1.7), stand(ex<Expr>(t, [0, "grin"], [22.6, "stern"]), { wave: 0.92, headTilt: ht(1, 6, 4), look: t > 22.6 ? 0.5 : 0 })); if (up > 0) card(out, "rul", 500, 400, ruleD, O3(0.3, lerp(0.7, 1.4, up), -0.9), 0.72, 0.576, { rot: 0.05 * Math.sin(t * 5) - 0.05 }); { const v = pop(t, 21.95); if (v > 0.02 && t < 22.62) card(out, "coin", 300, 300, (p) => { p.ell(150, 150, 130, 130, "#f0c040", 14); p.ell(150, 150, 98, 98, "#ffdc6a", 7); word1(p, "¢", 150, 154, 150, "#8a5a1c"); }, O3(0.34, 1.55 + 0.1 * Math.sin(t * 9), -0.95), 0.5 * v, 0.5 * v); } break; }
    case 11: { // nothing over fifty pounds
      table(O3(0, 0, -1.0), COUNT); const lb = q(t < 23.7 ? 0 : 50 * (1 - Math.exp(-(t - 23.7) * 7) * Math.cos((t - 23.7) * 16)), 1); card(out, `dl${lb}`, 420, 640, dialD(lb), O3(0, 1.4, -0.75), 0.56, 0.853); { const u = clamp01((t - 23.5) / 0.2); par(0, O3(0, 1.77 + 0.8 * (1 - u * u), -0.72), 0.5); } P(2, CLERK, "clk", O3(-0.76, 0.14, -1.75), stand(ex<Expr>(t, [0, "stern"], [24.6, "smile_closed"]), { facing: 1, look: 0.7, prop: t > 24.4 ? "point" : undefined, wave: t > 24.4 ? undefined : 0.4, headTilt: ht(1, 5, 4) })); P(1, COLT, "col", O3(0.58, 0.14, -1.75), stand(ex<Expr>(t, [0, "neutral"], [24.5, "smile_closed"], [25.0, "grin"]), { facing: -1, look: -0.7, wave: 0.5, headTilt: ht(0, 5, 4) })); break; }
    case 12: { // the math
      const n = t < 25.9 ? 0 : t < 26.35 ? 1 : t < 26.75 ? 2 : 3; card(out, `brd${n}`, 700, 620, boardD(n), O3(0.24, 2.02, -1.75), 1.22, 1.08); P(1, COLT, "col", O3(-0.45, -0.02, -1.15), stand(ex<Expr>(t, [0, "neutral"], [26.0, "smile"], [26.75, "grin"]), { facing: 1, look: 0.5, wave: q(0.86 + 0.1 * Math.sin(t * 13), 8), headTilt: ht(0, 7, 6) })); if (t > 26.72) { const v = pop(t, 26.75); held("bulb", 200, 260, (p) => { p.ell(100, 96, 70, 74, "#ffe060", 12); p.poly([[70, 164], [130, 164], [124, 226], [76, 226]], "#a8a4b0", 10); p.stroke([[78, 184], [122, 184]], 7, INKC); }, O3(-0.45, 0, -1.15), 0, 2.3, 0.1, 0.24 * v); glowAt(O3(-0.45, 2.34, -1.25), 0.9 * v); } break; }
    case 13: { // ten bricks, wrapped in paper, fifty pounds
      table(O3(0, 0, -1.0), "3.7,1.3,1.0,#a86a3c,#6a3c2a,front"); const w = t > TT.T_WRAP + 0.3; if (!w) { for (let k = 0; k < 10; k++) { const t0 = TT.T_TEN - 0.12 + 0.045 * k, u = clamp01((t - t0) / 0.14); if (u > 0) brick(O3(-0.32 + 0.32 * (k % 3) + (k === 9 ? 0.32 : 0), 1.09 + 0.17 * Math.floor(k / 3) + 0.7 * (1 - u * u), -0.8 - 0.012 * k), 0.36); } } else { const v = pop(t, TT.T_WRAP + 0.3), y = t > TT.T_LB - 0.25 ? lerp(1.24, 1.82, glide01((t - TT.T_LB + 0.25) / 0.2)) : 1.24; par(2, O3(0, y, -0.72), 0.66 * v * (1 - 0.24 * glide01((t - TT.T_LB + 0.3) / 0.2)), 0.03 * Math.sin(t * 14) * Math.exp(-(t - TT.T_WRAP - 0.3) * 3)); for (let k = 0; k < 6; k++) { const u = (t - TT.T_WRAP - 0.28) / 0.5; if (u > 0 && u < 1) card(out, `flp${k % 3}`, 400, 300, flapD(k % 3), O3(Math.cos(k) * 0.9 * u, 1.35 + Math.sin(k * 1.7) * 0.5 * u + 0.2 * u, -0.6), 0.34 * (1 - u), 0.26 * (1 - u), { rot: 5 * u + k }); } } if (t > TT.T_LB - 0.3) { const up = glide01((t - TT.T_LB + 0.3) / 0.22), lb = q(t < TT.T_LB ? 0 : 50 * (1 - Math.exp(-(t - TT.T_LB) * 9) * Math.cos((t - TT.T_LB) * 16)), 1); card(out, `dl${lb}`, 420, 640, dialD(lb), O3(0, lerp(0.6, 1.4, up), -0.76), 0.58, 0.884); } P(1, COLT, "col", O3(0.0, 0.76, -1.9), stand(ex<Expr>(t, [0, "smile"], [28.9, "grin"]), { wave: 0.6, headTilt: ht(0, 5, 5) })); break; }
    case 14: { // stamp, please
      table(O3(0, 0, -1.0), COUNT); par(2, O3(0.0, 1.2, -0.75), 0.56); stampAt(O3(0.05, 1.37, -0.66), TT.T_STAMP + 0.05); smk("st", O3(0.05, 1.4, -0.6), TT.T_STAMP + 0.05, 0.6); P(2, CLERK, "clk", O3(0.52, 0.12, -1.7), stand(ex<Expr>(t, [0, "stern"], [30.4, "neutral"]), { facing: -1, look: -0.4, headTilt: ht(1, 3, 3), wave: 0.5 })); P(1, COLT, "col", O3(-0.52, 0.12, -1.7), stand(ex<Expr>(t, [0, "smile_closed"], [30.0, "grin"]), { say: says(29.7 * FPS, 30.8 * FPS), facing: 1, look: 0.6, wave: 0.9, headTilt: ht(0, 6, 5) })); break; }
    case 15: { // then another, and another
      table(O3(0, 0, -1.0), COUNT); [30.9, 31.2, 31.62, 31.9, 32.15, 32.34, 32.5].forEach((t0, k) => { const u = clamp01((t - t0 + 0.14) / 0.14); if (u > 0) par(k, O3([-0.22, 0.3, 0.8, 0.04, 0.56, 0.3, 0.8][k], [1.17, 1.17, 1.17, 1.49, 1.49, 1.81, 1.81][k] + 0.8 * (1 - u * u), -0.7 - 0.02 * k), 0.5, (1 - u) * 0.3); }); P(2, CLERK, "clk", O3(0.46, 0.16 + 0.5 * glide01((t - 32.2) / 0.3), -1.9), stand(ex<Expr>(t, [0, "neutral"], [31.6, "nervous"], [32.3, "shock"]), { wave: 0.93, headTilt: ht(1, 7, 6) })); P(1, COLT, "col", O3(-0.66, 0, -0.3), stand("grin", { facing: 1, look: 0.7, wave: wv(0, 9), headTilt: ht(0, 6, 6) })); break; }
    case 16: { // fifteen thousand bricks
      const rise = [[-1.6, "5,7,1", -1.9, 32.7], [1.7, "5,8,2", -1.9, 32.85], [0.1, "5,11,3", -2.5, 33.0], [-1.5, "4,4,4", -0.5, 33.25], [1.45, "4,5,5", -0.6, 33.4]] as const; rise.forEach(([x, c, z, t0], k) => { const h2 = Number(c.split(",")[1]) * 0.29, u = clamp01((t - t0 + 0.2) / 0.32), y = -h2 * 1.05 * (1 - u) + (u >= 1 ? 0.05 * Math.abs(Math.sin((t - t0) * 12)) * Math.exp(-(t - t0) * 6) : 0); if (u > 0) { veh("pwall", c, O3(x, y, z)); dust(`pw${k}`, O3(x, 0, z + 0.5), t0, 1.3, 0.8); } }); for (let k = 0; k < 9; k++) { const u = (((t * 1.1 + hh(k, 4)) % 1) + 1) % 1; par(k, O3((hh(k, 5) - 0.5) * 3.6, 5.8 - 5.2 * u * u, -1.3 + 0.5 * hh(k, 6)), 0.5, k + 3 * u); } P(2, CLERK, "clk", O3(0.02, 0.0, -0.9), stand("shock", { wave: wv(1, 12), headTilt: ht(1, 8, 9) })); break; }
    case 17: { // one address
      veh("pwall", "9,8,7", O3(0, 0, -1.7)); const at = O3(0.35, 1.3, -2.35); P(2, CLERK, "clk", at, stand(ex<Expr>(t, [0, "dazed"], [36.4, "tired"]), { headTilt: ht(1, 7, 3), wave: 0.5 }), B0); par(1, O3(-0.42, 2.52, -1.5), 0.58, 0.05 * Math.sin(t * 3)); card(out, "lab", 620, 400, (p) => { p.poly([[14, 14], [606, 14], [606, 386], [14, 386]], "#fbf4e2", 14); word1(p, "TO:", 86, 72, 46, "#8a5a4a", "sans-serif"); word1(p, "W. COLTHARP", 310, 160, 80, "#3a2430"); word1(p, "VERNAL, UTAH", 310, 250, 74, "#3a2430"); p.stroke([[60, 310], [560, 310]], 7, "#c8baa8"); word1(p, "37 TONS", 310, 350, 48, RED, "sans-serif"); }, O3(-0.05, 1.8, -1.3), 0.98 * pop(t, 34.95) + 0.001, 0.632 * pop(t, 34.95) + 0.001, { rot: -0.03 }); break; }
    case 18: { // not the short way
      const V2 = MAPP; mapLine("s", [V2.slc, V2.vern], glide01((t - 37.35) / 0.8), "#4a8ac8", true); { const n = q(clamp01((t - 38.55) / 0.3), 8); if (n > 0) card(out, `crs${n}`, 400, 400, crossD(n), MP(0.375, 0.27, 0.1), 0.62, 0.62, { yaw: 0 }); } P(1, COLT, "col", O3(-0.72, 0.1, -1.5), stand(ex<Expr>(t, [0, "smile"], [38.6, "pained"]), { facing: 1, look: 0.4, wave: 0.92, headTilt: ht(0, 6, 4) })); P(3, POST(0), "pst0", O3(0.78, 0.1, -1.6), stand("stern", { facing: -1, look: -0.4, prop: t > 38.4 ? "hug" : undefined, wave: t > 38.4 ? undefined : 0.5, headTilt: q(8 * Math.sin((t - 38.4) * 10) * Math.exp(-Math.max(0, t - 38.4)) * (t > 38.4 ? 1 : 0), 3) })); break; }
    case 19: { // a train into Colorado
      const x = -4.6 + 6.2 * (t - 39.6) * 0.58, j = 0.02 * Math.sin(t * 30); veh("loco", "", O3(x, 0.66 + j, -8)); veh("gond", "", O3(x - 8.6, 0.66 - j, -8)); veh("gond", "", O3(x - 17.6, 0.66 + j, -8)); veh("coach", "", O3(x - 26.6, 0.66, -8)); smoke("tr", O3(x + 3.4, 5.2, -8), 16, 1.9, 2.4, 3.4, -11, -1, "150,146,156", 0.9); for (const s2 of [-1, 1]) smoke("st" + s2, O3(x + 3.6, 1.1, -6.6), 5, 0.6, 1.0, 0.5, -3.5, 1.2, "244,244,248", 0.8); P(9, TEAM, "eng", O3(x - 1.9, 1.75, -6.62), stand("grin", { wave: wv(0, 7), headTilt: ht(2, 6, 6) }), { blob: false, scale: 0.8 }); card(out, "door", 200, 260, (p) => p.poly([[10, 10], [190, 10], [190, 250], [10, 250]], "#b8302c", 12), O3(x - 1.9, 1.75, -6.5), 1.25, 1.5); break; }
    case 20: { // the tiny railway climbs the mountain
      const K = 0.5, sp = 1.15, s0 = -1.0 + sp * (t - 41.65), Cs = Math.cos(SLOPE), Sn = Math.sin(SLOPE), jj = 0.03 * Math.abs(Math.sin(t * 14)), at2 = (d: number, h2: number, z = 0): V3 => O3(d * Cs - h2 * Sn, d * Sn + h2 * Cs, z); veh("loco", "", at2(s0 + 1.9, 0.66 + jj), 0, { s: K, roll: SLOPE }); veh("gond", "", at2(s0 - 2.5, 0.66), 0, { s: K, roll: SLOPE }); veh("gond", "", at2(s0 - 7.0, 0.66), 0, { s: K, roll: SLOPE }); for (let k = 0; k < 7; k++) { const u = (((t * 2.2 + k / 7) % 1) + 1) % 1, p2 = at2(s0 + 3.6 - 1.4 * u, 2.9 + 2.0 * u); card(out, `sm${"ty"}${(k % 5) + 1}${q(0.9 * (1 - u), 10)}`, 400, 300, smokeDraw((k % 5) + 1, q(0.9 * (1 - u), 10), "170,166,176"), p2, 0.7 + 1.3 * u, 0.55 + 1.0 * u, { soft: true }); } const pz = at2(s0 - 5.0 + 0.0, 0.36, 1.05); void pz; const a = at2(s0 + 0.9, 1.05, 0.72); P(9, TEAM, "eng", a, stand("pained", { wave: 0.7, headTilt: ht(2, 7, 9) }), { blob: false, scale: 0.62 }); { const dr = at2(s0 + 0.9, 1.15, 0.8); card(out, "door", 200, 260, (p) => p.poly([[10, 10], [190, 10], [190, 250], [10, 250]], "#b8302c", 12), dr, 0.68, 0.84, { rot: SLOPE }); } flyers(0, 11, -26, 3, 7); break; }
    case 21: { // bounced across the desert
      const x = -3.6 + 1.9 * (t - 43.85) , h2 = 0.42 * Math.abs(Math.sin(t * 5.6)), r = 0.09 * Math.sin(t * 5.6 + 0.6); veh("truck", "", O3(x, 0.05 + h2, 0), 0, { roll: r }); P(9, TEAM, "eng", O3(x + 0.85, 0.78 + h2 * 1.15, 0.35), stand("shock", { wave: wv(0, 11), headTilt: ht(2, 8, 11) }), { blob: false, scale: 0.78 }); for (let k = 0; k < 3; k++) { const u = (((t * 1.05 + k / 3) % 1) + 1) % 1; par(k, O3(x - 1.4 - 1.0 * u, 2.6 + h2 + 1.6 * u - 2.6 * u * u, 0.4 - 0.3 * k), 0.5, 4 * u + k); } trail(8, O3(x - 1.9, 0, 0.4), -3.2, 1.2, "228,192,140", 0.6); trail(3, O3(x + 1.6, 0, 0.7), -1.4, 0.6, "228,192,140", 0.3); break; }
    case 22: { // four hundred miles
      const V2 = MAPP; mapLine("s", [V2.slc, V2.vern], 1, "#4a8ac8", true); mapLine("l", [V2.slc, V2.provo, V2.price, V2.green, V2.mack, V2.wat, V2.vern], clamp01((t - 46.35) / 1.5), "#e0402e"); const v = pop(t, 47.1), v2 = pop(t, 48.55); if (v > 0.02) card(out, "ml4", 460, 140, mileD("400 MILES", "#d8382e"), MP(0.5, 0.9, 0.12), 1.15 * v, 0.35 * v, { yaw: 0 }); if (v2 > 0.02) card(out, "ml2", 460, 140, mileD("UNDER 200", "#2f6a9a"), MP(0.56, 0.06, 0.12), 0.86 * v2, 0.262 * v2, { yaw: 0 }); P(1, COLT, "col", O3(0.42, 0.0, -1.15), stand(ex<Expr>(t, [0, "neutral"], [47.2, "shock"], [48.9, "dazed"]), { facing: -1, look: q(0.7 * Math.sin((t - 46) * 2.6), 5), wave: 0.86, headTilt: ht(0, 7, 5) })); break; }
    case 23: { // piled up at the post offices
      for (const [x, c, z] of [[-2.05, "5,9,1", -1.2], [2.05, "5,10,2", -1.2], [0, "5,4,3", -1.1], [0.1, "6,12,6", -3.0]] as const) veh("pwall", c, O3(x, 0, z)); const pk = glide01((t - 50.9) / 0.4), at = O3(0.0, lerp(0.0, 0.42, pk), -1.95); P(2, CLERK, "clk", at, stand(ex<Expr>(t, [0, "neutral"], [50.9, "shock"], [52.2, "pained"]), { wave: 0.92, look: q(0.8 * Math.sin(t * 3), 5), headTilt: ht(1, 7, 6) }), B0); par(0, O3(-0.42, 1.36, -1.0), 0.6); par(1, O3(0.4, 1.36, -0.95), 0.6); { const u = clamp01((t - 51.7) / 0.35); if (u > 0) { par(2, O3(0.02 + 0.3 * Math.max(0, t - 52.05), 3.2 - 1.85 * u * u, -0.85), 0.56, 0.6 * (1 - u)); smk("hd", O3(0.0, 1.75, -0.8), 52.05, 0.6); } } break; }
    case 24: { // faster than anyone could move them
      for (const [x, c, z] of [[-1.9, "5,10,2", -2.6], [1.9, "5,11,1", -2.6], [0, "5,8,3", -2.9]] as const) veh("pwall", c, O3(x, 0, z)); for (const [k, x0, sp, z] of [[0, -1.7, 1.35, -0.2], [1, 2.7, -1.3, -2.1]] as const) { const x = x0 + sp * (t - 52.8), at = O3(x, bobY(k, 14, 0.05), z), d = sp > 0 ? 1 : -1, wr = q((t * 8) % 3.14, 10); walker(24 + k, POST(k), `pst${k}`, at, d, 0, k ? "pained" : "shock", 2.7, { gl: [d * 0.36, 0.6 - bobY(k, 14, 0.05)], gr: [d * 0.42, 0.57 - bobY(k, 14, 0.05)] }); card(out, `brw${wr}`, 500, 480, barrowD(5, wr), O3(x + d * 0.85, 0.52, z + 0.12), d * 1.08, 1.037); trail(3, O3(x - d * 0.3, 0, z + 0.1), -d * 0.9, 0.5, "232,214,184", 0.05, 0.6); } for (let k = 0; k < 7; k++) { const u = (((t * 1.4 + hh(k, 4)) % 1) + 1) % 1; par(k, O3((hh(k, 5) - 0.5) * 3.8, 5.0 - 4.2 * u * u, -2.1 + 0.4 * hh(k, 6)), 0.5, k + 3 * u); } break; }
    case 25: { // Washington
      table(O3(0, 0, -1.1), DESK); const at = O3(-0.34, 0.05, -1.95), up = glide01((t - 55.9) / 0.25); P(4, WASH(0), "wsh0", at, stand(ex<Expr>(t, [0, "shock"], [55.4, "angry"]), { wave: 0.93, headTilt: ht(0, 7, 8) })); if (up > 0) card(out, "nr0", 620, 760, rule2D(0), O3(0.34, lerp(0.7, 1.5, up), -0.95), 0.62, 0.76, { rot: 0.05 * Math.sin(t * 7) }); walker(26, WASH(1), "wsh1", O3(1.5 - 0.75 * (t - 54.8), 0, -2.6), -1, 0, "nervous", 2.0); for (let k = 0; k < 6; k++) { const u = t - 55.3 - 0.05 * k; if (u > 0 && u < 1.4) card(out, "shp", 200, 250, (p) => { p.poly([[14, 20], [186, 14], [180, 236], [20, 230]], "#fbf4e2", 10); for (let i = 0; i < 5; i++) p.stroke([[40, 60 + i * 34], [152, 58 + i * 34]], 7, "#a89a8a"); }, O3((k % 2 ? 0.95 : -1.0) + (hh(k, 2) - 0.5) * 0.5 * u, 1.0 + 1.9 * u - 1.6 * u * u, -0.8 + 0.02 * k), 0.24, 0.3, { rot: 4 * u + k }); } par(1, O3(-0.62, 1.05, -0.85), 0.5); break; }
    case 26: { // two hundred pounds a day
      const n = t < TT.T_TWOH - 0.05 ? 0 : t < TT.T_NOT1 ? 1 : 2; table(O3(0, 0, -0.95), COUNT); card(out, `nr${n}`, 620, 760, rule2D(n), O3(-0.24, 1.6, -0.9), 0.82, 1.005, { rot: 0.012 * Math.sin(t * 4) }); smk("nl", O3(-0.24, 1.98, -0.8), 57.0, 0.35); P(4, WASH(0), "wsh0", O3(0.6, 0.1, -1.7), stand(ex<Expr>(t, [0, "stern"], [58.6, "proud"]), { facing: -1, look: -0.7, wave: t > 58.2 && t < 58.7 ? 0.97 : 0.5, headTilt: ht(0, 5, 5) })); { const u = t - 58.38, x = u < 0 ? lerp(-1.3, -0.5, glide01((t - 57.7) / 0.6)) : -0.5 - 2.4 * u; if (t > 57.7) { brick(O3(x, 1.12 + (u > 0 ? 1.4 * u - 1.6 * u * u : 0), -0.5), 0.4, false, u > 0 ? 8 * u : 0); smk("sl", O3(-0.45, 1.2, -0.45), 58.38, 0.5); } } break; }
    case 27: { // the bank was already in the mail
      for (let k = 0; k < 9; k++) { const x = 5.2 - 7.4 * k + 1.5 * (t - 59.7), h2 = 0.07 * Math.abs(Math.sin(t * 7 + k * 1.3)); veh("truck", "", O3(x, 0.05 + h2, -0.2 + 0.25 * (k % 2)), 0, { roll: 0.015 * Math.sin(t * 7 + k) }); if (k < 5) { P(30 + k, k % 2 ? MAN(k) : TEAM, k % 2 ? `dr${k}` : "eng", O3(x + 0.85, 0.72 + h2, 0.3), stand("smile", { wave: k < 2 ? wv(k, 6) : 0.5, headTilt: ht(k, 5, 5) }), { blob: false, scale: 0.78 }); trail(3, O3(x - 2.0, 0, 0.6), -2.0, 0.8, "236,190,130", 0.4); } } break; }
    case 28: { // he only mailed the outside
      veh("bank", "", O3(0, 0, -14)); const at = O3(-0.15, 0, -2.4); P(1, COLT, "col", at, stand(ex<Expr>(t, [0, "smile"], [62.7, "nervous"], [63.5, "grin"]), { gr: [0.36, t > 63.3 ? 1.06 : 0.9], headTilt: ht(0, 7, 4), look: q(0.5 * Math.sin(t * 2.5), 4) })); held("brkF", 340, 200, brkD(), at, 0.36, t > 63.3 ? 1.12 : 0.96, 0.14, 0.42, { rot: 0.06 * Math.sin(t * 5) }); walker(20, LADY(0), "sh1", O3(-3.0 + 0.9 * (t - 62.2), 0, -10), 1, 0, "smile", 1.4); man(21, MAN(2), "sh2", 2.6, -9.6, stand("smile", { facing: -1, look: -0.6, headTilt: ht(4) })); flyers(0, 14, -28, 3, 8); break; }
    case 29: { // made in town
      veh("corner", "", O3(0.1, 0, -0.2)); const a = O3(1.0, 0, 0.45), sl = Math.sin(t * 6); P(6, MASON, "msn", a, stand(ex<Expr>(t, [0, "smile"], [65.8, "proud"]), { facing: -1, look: -0.6, gl: [-0.36, 1.12 + 0.06 * sl], gr: [0.2, 0.8], headTilt: ht(2, 6, 5) })); held("trw", 120, 260, trowD, a, -0.36, 1.18 + 0.06 * sl, 0.14, 0.22, { rot: q(0.9 + 0.3 * sl, 14) }); held("brkR", 340, 200, brkD(true), a, 0.18, 0.86, 0.16, 0.36); P(1, COLT, "col", O3(-0.76, 0, 0.35), stand("smile_closed", { facing: 1, look: 0.7, wave: q(0.6 + 0.2 * Math.sin(t * 9), 8), headTilt: ht(0, 5, 6) })); held("rag", 200, 160, (p) => p.poly([[20, 30], [90, 12], [180, 34], [170, 130], [100, 146], [26, 124]], "#f4f0e4", 10), O3(-0.76, 0, 0.35), 0.38, 1.25 + 0.1 * Math.sin(t * 9), 0.14, 0.26); veh("rough", "", O3(0.95, 0.0, 1.1), 0.4); veh("rough", "", O3(1.35, 0.0, 0.9), -0.3); break; }
    case 30: { // no stamps required
      veh("corner", "", O3(1.35, 0, -1.4)); const a = O3(0.4, 0, 0.1); P(6, MASON, "msn", a, stand(ex<Expr>(t, [0, "neutral"], [TT.T_NOST, "stern"], [67.5, "proud"]), { facing: -1, look: -0.7, prop: t > TT.T_NOST ? "hug" : undefined, wave: t > TT.T_NOST ? undefined : 0.4, headTilt: q(7 * Math.sin((t - TT.T_NOST) * 12) * Math.exp(-Math.max(0, t - TT.T_NOST) * 1.2) * (t > TT.T_NOST ? 1 : 0), 3) })); { const bk = glide01((t - 67.2) / 1.0), a2 = O3(-0.6 - 0.12 * bk, 0, 0.0); P(2, CLERK, "clk", a2, stand(ex<Expr>(t, [0, "smile"], [TT.T_NOST, "sad"]), { facing: 1, look: 0.7, wave: 0.8, headTilt: ht(1, 6, 4) })); held("stmp", 240, 270, stampH, a2, 0.42, 1.34, 0.12, 0.26, { rot: q(0.1 * Math.sin(t * 6), 20) }); } veh("rough", "", O3(-0.1, 0, 0.6), 0.2); veh("rough", "", O3(0.85, 0, 0.55), -0.3); break; }
    case 31: { // the bank opened
      veh("bank", "", O3(0, 0, -14)); const cut = clamp01((t - TT.T_OPEN) / 0.5); for (const s2 of [-1, 1]) card(out, "rib" + s2, 400, 100, ribD(s2 < 0), O3(s2 * (1.35 + 0.5 * cut), 1.05 - 0.75 * cut, -6.55), 2.6, 0.65, { rot: -s2 * 0.5 * cut }); const at = O3(0, 0, -7.0); P(1, COLT, "col", at, stand(ex<Expr>(t, [0, "proud"], [TT.T_OPEN, "laugh"]), { wave: 0.94, headTilt: ht(0, 6, 6) })); tool("sci", 200, 270, sciD, at, 0.34, q(0.3 * Math.sin(t * 6), 14), 100, 220); for (const [k, x, z, o] of [[0, -1.35, -6.9, LADY(0)], [1, 1.35, -6.9, MASON], [2, -2.3, -5.9, MAN(2)], [3, 2.3, -5.8, LADY(3)], [4, -1.9, -8.2, CLERK], [5, 2.0, -8.3, MAN(5)]] as const) { const j = t > TT.T_OPEN ? 0.12 * Math.abs(Math.sin(t * 8 + k)) : 0; man(20 + k, o, `op${k}`, x, z, stand(t > TT.T_OPEN ? (k % 2 ? "laugh" : "grin") : "smile", { wave: t > TT.T_OPEN ? wv(k, 9) : 0.5, headTilt: ht(k) }), j); } confetti(60, 0, -5.8, 7, 7.5, TT.T_OPEN); break; }
    case 32: { // still standing today
      veh("bank", "", O3(0, 0, -14)); veh("mcar", "#4a8ac0", O3(-3.0, 0.02, -10.2), 0); veh("mcar", "#c84a44", O3(-3.6 + 4.2 * (t - 70.7), 0.02, -7.4), 0); P(5, MODERN, "mod", O3(0.0, 0, -2.6), stand("smile", { facing: -1, look: -0.5, gr: [0.36, 1.38], headTilt: ht(0, 5, 4) })); held("phn2", 120, 180, (p) => { p.poly([[14, 12], [106, 12], [106, 168], [14, 168]], "#2c2c3a", 11); p.ell(38, 38, 10, 10, "#8a94a8", 4); }, O3(0.0, 0, -2.6), 0.36, 1.43, 0.16, 0.2); flyers(0, 9.6, -13, 5, 5, "#f4f0ea", 0.9); break; }
    case 33: { // your parcel is late
      const at = O3(-2.2, 0.06, -1.6), tp = Math.sin(t * 9) > 0; P(5, MODERN, "mod", at, stand(ex<Expr>(t, [0, "neutral"], [73.9, "pained"], [74.6, "angry"]), { gr: [0.42, 1.02], look: q(0.7 * Math.sin(t * 2.2), 4), headTilt: ht(0, 6, tp ? 5 : 5) })); held("phn", 240, 420, phoneD, at, 0.38, 1.12, 0.16, 0.34, { rot: 0.08 + 0.03 * Math.sin(t * 7) }); break; }
    case 34: case 35: { // somebody once ordered a bank; and it came
      const LZ = -6.5, t0 = TT.T_ONCE + 0.2, u = clamp01(t / t0), fall = clamp01((t - (t0 - 0.62)) / 0.62), y = t < t0 ? 15 * (1 - fall * fall) : 0.3 * Math.abs(Math.sin((t - t0) * 9)) * Math.exp(-(t - t0) * 4), tb = TT.T_CAME - 0.12, b2 = t > tb; void u; if (!b2 && fall > 0) veh("wrap", "", O3(2.5, y, LZ), 0, { s: 0.72, sy: t > t0 ? 1 - 0.08 * Math.exp(-(t - t0) * 7) * Math.cos((t - t0) * 20) : 1.02 }); if (b2) { veh("bank", "", O3(2.5, 0, LZ + 2.4), 0, { s: 0.72, sy: 1 + 0.12 * Math.exp(-(t - tb) * 6) * Math.cos((t - tb) * 18) }); for (let k = 0; k < 16; k++) { const v = (t - tb) / 1.5; if (v < 1) card(out, `flp${k % 3}`, 400, 300, flapD(k % 3), O3(2.5 + Math.cos(k * 2.4) * 6 * v, 3 + Math.sin(k * 1.9) * 3.5 * v + 3.4 * v - 6.5 * v * v, LZ + 4 + 2 * v), 1.7 * (1 - 0.4 * v), 1.28 * (1 - 0.4 * v), { rot: 5 * v + k }); } confetti(60, 2.0, 1.4, 7, 7.5, tb); } for (const [k, x] of [[0, 0.2], [1, 5.4], [2, 2.8]] as const) dust(`p${k}`, O3(x, 0, LZ + 3.0), t0, 3.6, 1.2);
      const hop = t > t0 ? 0.5 * Math.max(0, Math.sin((t - t0) * 7)) * Math.exp(-(t - t0) * 2.2) : 0, wi = id === 35 ? 0 : 0; P(5, MODERN, "mod", O3(0.8 + wi, hop, 3.9), stand(ex<Expr>(t, [0, "neutral"], [t0, "shock"], [tb + 0.1, "laugh"], [78.2, "dazed"]), { wave: t > 78.15 ? undefined : t > t0 ? wv(0, 9) : 0.5, facing: 1, look: t > 78.15 ? 0 : 0.6, headTilt: ht(0, 7, 7) })); if (t > 76.2) { const x = lerp(4.6, 2.75, glide01((t - 76.2) / 0.7)), a = O3(x, 0, 3.8); P(2, CLERK, "clk", a, stand(ex<Expr>(t, [0, "smile_closed"], [77.3, "grin"], [78.45, "laugh"]), { facing: -1, look: -0.5, prop: t > 77.5 ? "salute" : undefined, wave: t > 77.5 ? undefined : 0.6, headTilt: ht(1, 4, 5) })); held("rcp", 360, 280, receD, a, -0.42, 0.98, 0.14, 0.56, { rot: 0.05 }); } if (b2) P(1, COLT, "col", O3(1.85, 0, 2.6), stand(t > 78.35 ? "shock" : "proud", { wave: t > 78.35 ? undefined : 0.95, headTilt: ht(0, 6, 5) })); { const t9 = 78.15, u = (t9 - t) / 0.45, hd = 1.62; if (t > t9 - 0.45) { const q9 = t < t9 ? 0 : Math.exp(-(t - t9) * 6) * Math.abs(Math.sin((t - t9) * 11)) * 0.22; par(1, O3(0.8, hd + 0.14 + (t < t9 ? 4.4 * u * (2 - u) * 0.6 : q9), 4.0), 0.44, 0.12 * Math.sin((t - t9) * 9) * Math.exp(-Math.max(0, t - t9) * 2)); smk("last", O3(0.8, hd, 4.1), t9, 0.5); } } flyers(0, 10, -22, 3, 8); break; }
  }
  return out;
};
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
