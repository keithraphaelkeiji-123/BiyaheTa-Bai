// Half of London at One Front Door: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number; lights?: boolean };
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
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const thought = (draw: (p: Pen) => void) => (p: Pen) => {
  p.ell(250, 160, 220, 140, "#ffffff", 10); p.ell(110, 320, 30, 24, "#ffffff", 8); p.ell(70, 360, 16, 13, "#ffffff", 6);
  p.g.save(); p.g.translate(120, 50); p.g.scale(0.52, 0.52); draw(p); p.g.restore();
};



// ---------------- our cast (all original designs) ----------------
const { Rm, at3, FRONT, STEP, PAVE, FLOOR2, OPP } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#f2cda6", "#e8b88e"];
/** Mrs. Tottenham: a violet dress and a white cap; from shot 9 on she wears the barber's wig */
const MRS: Outfit = { jacket: "#b490d8", pants: "#5a3a6a", boots: "#3a2440", dress: "#7c55a8", hat: "mobcap", cap: "#f8c850", hair: "#8a5a3c", buttons: "#f4e6c4", skin: SK[0] };
const MRSW = { ...MRS, hat: "peruke", hair: "#f4f0e8", look: { cut: "gown", skirt: "#7c55a8", hair: "#f4f0e8" } } as Outfit; // the barber's white wig, on her head from then on
/** Theodore Hook: copper hair, a green coat, a red neckcloth */
const HOOK: Outfit = { jacket: "#2f8a64", pants: "#e8d8b0", boots: "#33241e", hat: "hair", hair: "#d0642a", buttons: "#f4c850", skin: SK[0] };
const OLDH: Outfit = { ...HOOK, hair: "#c8c2b8", build: "stout" };
const FRIEND: Outfit = { jacket: "#4a6aa4", pants: "#d8ccb0", boots: "#2a2430", hat: "tophat", cap: "#3a3448", buttons: "#f0e0b0", moustache: "#4a3020", skin: SK[2] };
const SWEEP = (v: number): Outfit => ({ jacket: ["#4a4450", "#3c3a48", "#54443e"][v % 3], pants: "#33303c", boots: "#1e1a22", hat: "cap", cap: ["#2c2834", "#5a4038", "#3a4458"][v % 3], hair: "#2a2028", buttons: "#8a8494", skin: ["#cda184", "#c49878", "#d4aa8c"][v % 3] });
const COAL: Outfit = { jacket: "#6a5040", pants: "#3a3038", boots: "#1e1a22", hat: "fedora", cap: "#3a3038", hair: "#2a2028", skin: "#cda184", beard: "#3a2a24", build: "stout" };
const BAKER: Outfit = { jacket: "#fbf6ea", pants: "#c8b08a", boots: "#4a3426", hat: "beret", cap: "#fbf6ea", hair: "#a8582c", buttons: "#d8485a", skin: SK[1], build: "stout" };
const BARBER: Outfit = { jacket: "#e88aa0", pants: "#f0e6d0", boots: "#3a2a34", hat: "hair", hair: "#2a2028", moustache: "#2a2028", buttons: "#fbf6ea", skin: SK[2] };
const MOVER = (v: number): Outfit => ({ jacket: ["#d8763a", "#3f7fa8", "#c8a040", "#8a5aa0", "#5a8a4a", "#b84a4a"][v % 6], pants: ["#5a4a44", "#3a3a4c"][v % 2], boots: "#2a2220", hat: v % 3 === 1 ? "cap" : "hair", cap: "#5a4038", hair: ["#6a4028", "#2c2028", "#c88a4a", "#8a5a34"][v % 4], moustache: v % 3 === 2 ? "#4a3020" : undefined, buttons: "#f0e6d0", skin: SK[v % 4], build: v % 2 ? "stout" : "adult" });
const PIANIST: Outfit = { jacket: "#3a3a52", pants: "#e0d4bc", boots: "#1e1a22", hat: "hair", hair: "#e8c868", sash: "#d8485a", buttons: "#f0e6d0", skin: SK[0] };
const UNDER: Outfit = { jacket: "#33303e", pants: "#28262f", boots: "#1a181e", hat: "tophat", cap: "#28262f", hair: "#5a5464", buttons: "#6a6478", skin: "#dcd6c4" };
const MAYOR: Outfit = { jacket: "#d03a3c", pants: "#f0e6d0", boots: "#241e2a", hat: "tricorne", cap: "#f0c040", hair: "#f4f0e8", epaulets: "#fbf6ea", buttons: "#f0c040", skin: SK[1], build: "stout" };
const COP = (v: number): Outfit => ({ jacket: "#2c4a88", pants: "#e0d8c4", boots: "#1e1a22", hat: "tophat", cap: "#24305a", hair: "#4a3020", sash: "#d03a3c", buttons: "#f0c040", moustache: v % 2 ? "#4a3020" : undefined, skin: SK[v % 4], build: v % 2 ? "stout" : "adult" });
const COACHM: Outfit = { jacket: "#2f4f94", pants: "#f0e6d0", boots: "#1e1a22", hat: "tricorne", cap: "#f0c040", hair: "#f4f0e8", epaulets: "#f0c040", buttons: "#f0c040", skin: SK[3] };
const FC = ["#d86a4a", "#4a8a9c", "#e0a840", "#6a9a58", "#b05a88", "#7a6ab4", "#c84a4a", "#3f7f6a"];
const FOLK = (v: number): Outfit => v % 3 === 1 ? { jacket: FC[(v * 3) % 8], pants: "#4a4a5c", boots: "#2a2220", dress: FC[(v * 5 + 2) % 8], hat: v % 2 ? "bonnet" : "mobcap", cap: FC[(v + 4) % 8], hair: ["#8a5a34", "#3a2a22", "#d8a050"][v % 3], skin: SK[v % 4] }
  : { jacket: FC[(v * 3 + 1) % 8], pants: ["#d8ccb0", "#4a4a5c", "#7a5a44"][v % 3], boots: "#2a2220", hat: ["tophat", "tophat", "fedora", "cap", "tricorne"][v % 5], cap: ["#4a3a44", "#3a3448", "#7a5a40"][v % 3], hair: ["#6a4028", "#2c2028", "#c88a4a", "#b8a890"][v % 4], moustache: v % 4 === 0 ? "#4a3020" : undefined, beard: v % 5 === 2 ? "#8a5a34" : undefined, buttons: "#f0e0b0", skin: SK[v % 4], build: v % 4 === 3 ? "stout" : "adult" };
/** the little man in the novel: drawn in book ink */
const INKMAN: Outfit = { jacket: "#8a7258", pants: "#d8c49c", boots: "#4a3a30", hat: "tophat", cap: "#5a483a", hair: "#4a3a30", buttons: "#f0e2c0", sash: undefined, skin: "#f4e6c8" };

// ---- effect drawings and props ----
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = puffDraw;
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const note = (k: number) => (p: Pen) => { const c = ["#ffd870", "#ffffff", "#ff9a70"][k % 3]; p.ell(52, 150, 34, 26, c, 9); p.stroke([[84, 146], [84, 30], [134, 48]], 22, INKC); p.stroke([[84, 146], [84, 30], [134, 48]], 11, c); };
const candle = (ph: number) => (p: Pen) => { p.ell(100, 236, 78, 22, "#d8a840", 9); p.arc(178, 226, 20, 18, -120, 120, 9, "#d8a840"); p.poly([[82, 110], [118, 110], [118, 230], [82, 230]], "#f8f0dc", 8); const w = 6 * Math.sin(ph * 6.283); p.g.fillStyle = "#ff9a30"; p.g.beginPath(); p.g.ellipse(100 + w, 72, 17, 36, 0, 0, 7); p.g.fill(); p.g.fillStyle = "#fff0a0"; p.g.beginPath(); p.g.ellipse(100 + w * 0.6, 82, 9, 20, 0, 0, 7); p.g.fill(); };
const winDraw = (o: Outfit, fo: FrontOpts, smashed: boolean) => (p: Pen) => {
  const g = p.g; p.poly([[10, 10], [590, 10], [590, 760], [10, 760]], "#e8e2d6", 12); const I: P2[] = [[60, 60], [540, 60], [540, 720], [60, 720]]; const gr = g.createLinearGradient(0, 60, 0, 720); gr.addColorStop(0, "#ffd078"); gr.addColorStop(1, "#d8762e"); g.fillStyle = gr; g.fillRect(60, 60, 480, 660);
  g.save(); g.beginPath(); g.rect(60, 60, 480, 660); g.clip(); g.translate(300 - 300 * 0.95, 110); g.scale(0.95, 0.95); bodyFront(p, o, fo); g.restore();
  if (!smashed) { g.fillStyle = "rgba(150,190,230,.38)"; g.fillRect(60, 60, 480, 660); for (const [a, b] of [[[300, 60], [300, 720]], [[60, 280], [540, 280]], [[60, 500], [540, 500]]] as [P2, P2][]) { p.stroke([a, b], 34, INKC); p.stroke([a, b], 20, "#e8e2d6"); } }
  else { for (const T of [[[60, 60], [190, 60], [60, 210]], [[540, 60], [400, 60], [470, 130], [540, 190]], [[60, 720], [60, 560], [120, 640], [190, 720]], [[540, 720], [420, 720], [540, 600]], [[60, 330], [110, 370], [60, 420]], [[540, 330], [486, 360], [540, 430]]] as P2[][]) p.poly(T, "#cfe4f4", 7); }
  p.poly(I, null, 12); p.poly([[0, 752], [600, 752], [600, 826], [0, 826]], "#d8d0c4", 11); p.poly([[4, 742], [596, 742], [580, 770], [20, 772]], "#f6fafe", 6);
};
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };
const mark = (ch: string, c = "#ffd84a") => (p: Pen) => { const g = p.g; g.font = "bold 190px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 32; g.strokeText(ch, 110, 116); g.fillStyle = c; g.fillText(ch, 110, 116); };
const burst = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 4, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,240,.7)"); gr.addColorStop(1, "rgba(255,255,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const lensD = (look: number, bl: boolean) => (p: Pen) => { p.stroke([[330, 330], [470, 480]], 52, INKC); p.stroke([[330, 330], [470, 480]], 32, "#8a5a34"); p.ell(200, 200, 176, 176, "#e8c860", 14); p.ell(200, 200, 146, 146, "#f2cda6", 9); if (bl) { p.stroke([[90, 204], [200, 232], [310, 204]], 18, INKC); } else { p.ell(200, 204, 112, 94, "#ffffff", 10); p.ell(200 + 34 * look, 212, 46, 48, "#5a8a4a", 8); p.ell(200 + 36 * look, 212, 24, 26, INKC, 0); p.ell(216 + 36 * look, 196, 11, 11, "#ffffff", 0); } p.stroke([[96, 96], [200, 66], [306, 100]], 22, "#33282c"); p.stroke([[112, 130], [146, 100]], 12, "rgba(255,255,255,.8)"); };
const horse = (coat: string, mane: string, ph: number, plume = false) => (p: Pen) => {
  const dark = mix(coat, INKC, 0.35), w = Math.PI * 2 * ph;
  const leg = (x: number, y: number, a: number, c: string) => {
    const kx = x + Math.sin(a) * 120, ky = y + Math.cos(a) * 120, b = a > 0 ? a * 0.3 : a * 1.4, fx = kx + Math.sin(b) * 125, fy = ky + Math.cos(b) * 125;
    p.line([[x, y], [kx, ky], [fx, fy]], c, 34); p.ell(fx + 4, fy + 6, 22, 14, "#2a2420", 4);
  };
  p.line([[200, 300], [160, 350 + 14 * Math.sin(w)], [150, 450 + 14 * Math.sin(w + 1)]], mane, 40);
  leg(250, 370, 0.35 * Math.sin(w), dark); leg(500, 370, 0.35 * Math.sin(w + Math.PI), dark);
  p.ell(380, 320, 200, 100, coat, 8);
  leg(280, 380, 0.35 * Math.sin(w + Math.PI), coat); leg(530, 380, 0.35 * Math.sin(w), coat);
  const hx = 650, hy = 150 + 6 * Math.sin(w * 2);
  p.poly([[500, 260], [560, 230], [hx - 10, hy + 10], [hx + 40, hy + 60], [600, 330], [540, 350]], coat, 8);
  p.g.save(); p.g.translate(hx + 20, hy + 30); p.g.rotate(0.5 + 0.05 * Math.sin(w * 2));
  p.ell(30, 20, 90, 42, coat, 8); p.ell(100, 30, 34, 30, mix(coat, "#ffffff", 0.15), 6);
  p.poly([[-40, -20], [-22, -78], [-4, -24]], coat, 6);
  p.ell(10, 2, 13, 13, "#ffffff", 4); p.ell(12, 2, 7, 8, INKC, 0); p.ell(118, 34, 6, 5, INKC, 0);
  p.line([[-10, 30], [60, 52], [120, 40]], "#3a2a1e", 8); // bridle
  if (plume) { for (let i = 0; i < 5; i++) p.line([[-20, -40], [-30 - 14 * i + 6 * Math.sin(w + i), -140 - 10 * i]], "#16141a", 22); }
  p.g.restore();
  for (let i = 0; i < 6; i++) { const u = i / 5; p.line([[520 + 120 * u, 250 - 100 * u], [490 + 120 * u, 270 - 100 * u + 8 * Math.sin(w + i)]], mane, 22); }
  p.line([[420, 240], [470, 230], [520, 250]], "#3a2a1e", 16); // harness
};

const waveArc = (sd: number) => (p: Pen) => { for (const [r, w] of [[60, 16], [110, 14], [160, 12]] as const) { p.arc(100 - sd * 90, 100, r, r, sd > 0 ? -38 : 142, sd > 0 ? 38 : 218, w + 9, INKC); p.arc(100 - sd * 90, 100, r, r, sd > 0 ? -38 : 142, sd > 0 ? 38 : 218, w, "#fff4c8"); } };
/** the sweep's brush: hand at (150, 560) of 300 x 760 */
const brush = (p: Pen) => { p.band([[150, 150], [150, 740]], "#a8743c", 17, 8, "round"); for (const [w, c] of [[17, INKC], [8, "#5a5064"]] as const) for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; p.stroke([[150 + 26 * Math.cos(a), 140 + 26 * Math.sin(a)], [150 + 128 * Math.cos(a), 140 + 128 * Math.sin(a)]], w, c); } p.ell(150, 140, 42, 42, "#8a5a34", 10); };
const wheelD = (p: Pen, x: number, y: number, r: number, a: number, c: string, hub = "#f0c040") => { p.ell(x, y, r, r, null, r * 0.3); p.g.lineWidth = r * 0.17; p.g.strokeStyle = c; p.g.beginPath(); p.g.arc(x, y, r, 0, 7); p.g.stroke(); for (const [w, cc] of [[r * 0.19, INKC], [r * 0.09, c]] as const) for (let i = 0; i < 5; i++) { const b = a + (i * Math.PI) / 5; p.stroke([[x + 0.9 * r * Math.cos(b), y + 0.9 * r * Math.sin(b)], [x - 0.9 * r * Math.cos(b), y - 0.9 * r * Math.sin(b)]], w, cc); } p.ell(x, y, r * 0.2, r * 0.2, hub, 9); };
const lumps = (p: Pen, x: number, y: number, w: number, h: number, n: number, seed: number) => { for (let i = 0; i < n; i++) { const u = hh(i, seed), v = hh(i, seed + 1), X = x + (u - 0.5) * w * (1 - 0.65 * v), Y = y - v * h, r = 34 + 24 * hh(i, seed + 2); p.poly([0, 1, 2, 3, 4, 5].map((k) => { const a = k * 1.047 + hh(i, 5); return [X + r * Math.cos(a) * (0.8 + 0.3 * hh(i + k, 7)), Y + r * 0.8 * Math.sin(a)] as P2; }), ["#3c3a4c", "#4a485c", "#322f40"][i % 3], 8); p.stroke([[X - r * 0.3, Y - r * 0.35], [X + r * 0.15, Y - r * 0.45]], 8, "#8a88a4"); } };
/** a coal wagon heading right, 1500 x 900, wheels on y 880 */
const wagon = (a: number, k = 1) => (p: Pen) => { p.stroke([[1240, 600], [1480, 560]], 42, INKC); p.stroke([[1240, 600], [1480, 560]], 24, "#8a5a34"); if (k > 0.05) lumps(p, 680, 340, 1000, 230 * k, 34, 3); p.poly([[110, 320], [1270, 320], [1210, 640], [170, 640]], "#c84a3a", 16); for (const y of [420, 520]) p.stroke([[136, y], [1244, y]], 8, "#7a2a28"); for (const x of [300, 500, 700, 900, 1090]) { p.stroke([[x, 322], [x + (700 - x) * 0.05, 638]], 26, INKC); p.stroke([[x, 322], [x + (700 - x) * 0.05, 638]], 12, "#f0c040"); } p.poly([[90, 296], [1290, 296], [1286, 346], [94, 346]], "#e0a840", 13); wheelD(p, 370, 700, 172, a, "#e0a840", "#c84a3a"); wheelD(p, 1040, 730, 144, a * 1.2, "#e0a840", "#c84a3a"); };
const coalPile = (k: number) => (p: Pen) => lumps(p, 450, 450, 760 * (0.4 + 0.6 * k), 330 * k, Math.round(6 + 34 * k), 21);
const lump1 = (k: number) => (p: Pen) => lumps(p, 70, 70, 1, 1, 1, 30 + k);
/** a wedding cake of four tiers, 520 x 760 */
const cake = (p: Pen) => { p.ell(260, 716, 246, 36, "#dfe6ee", 11); const T = (y: number, w: number, h: number, c: string) => { p.poly([[260 - w, y], [260 + w, y], [260 + w, y + h], [260 - w, y + h]], "#fffaf0", 12); p.g.fillStyle = "rgba(200,150,170,.25)"; p.g.fillRect(260 + w * 0.45, y + 6, w * 0.55 - 6, h - 12); const n = Math.round(w / 26); for (let i = 0; i <= n; i++) p.ell(260 - w + (2 * w * i) / n, y + 8, (w / n) * 0.98, 19, c, 7); for (let i = 1; i < n; i += 1) p.ell(260 - w + (2 * w * i) / n, y + h * 0.62, 11, 11, ["#f0607a", "#f8c850"][i % 2], 5); }; T(560, 214, 150, "#f8a8bc"); T(418, 162, 146, "#fbd0d8"); T(292, 112, 130, "#f8a8bc"); T(188, 68, 108, "#fbd0d8"); for (const [x, c] of [[232, "#33303e"], [290, "#fffaf0"]] as const) { p.poly([[x - 22, 184], [x - 14, 112], [x + 14, 112], [x + 22, 184]], c, 9); p.ell(x, 88, 25, 25, "#f4d0a8", 9); } p.arc(260, 130, 84, 96, 200, 340, 16, INKC); p.arc(260, 130, 84, 96, 200, 340, 7, "#6ab05a"); };
/** a piano on little wheels, 980 x 700; ph hops the keys */
const piano = (ph: number) => (p: Pen) => { for (const x of [130, 850]) { p.band([[x, 430], [x, 640]], "#8a4a2c", 44, 11); p.ell(x, 662, 26, 26, "#f0c040", 10); } p.poly([[40, 60], [940, 60], [940, 270], [40, 270]], "#a85a34", 15); p.poly([[90, 100], [890, 100], [890, 236], [90, 236]], "#c87a48", 8); for (const x of [230, 490, 750]) p.ell(x, 168, 70, 46, "#f0c040", 8); p.poly([[20, 270], [960, 270], [980, 440], [0, 440]], "#a85a34", 15); p.poly([[70, 296], [910, 296], [924, 372], [56, 372]], "#fffaf0", 9); for (let i = 1; i < 18; i++) { const x = 70 + (840 * i) / 18, dn = Math.floor(ph * 6) === i % 6; if (dn) { p.g.fillStyle = "#f8c850"; p.g.fillRect(x + 4, 302, 40, 64); } p.stroke([[x, 300], [x - (490 - x) * 0.016, 368]], 5); if (i % 7 !== 3 && i % 7 !== 0) p.poly([[x - 11, 298], [x + 11, 298], [x + 11, 342], [x - 11, 342]], INKC, 0); } };
/** the barber's best: a powdered wig, 380 x 330 */
const wigD = (p: Pen) => { const C: [number, number, number][] = [[80, 150, 52], [300, 150, 52], [110, 92, 54], [190, 66, 60], [270, 92, 54], [62, 220, 46], [318, 220, 46], [70, 280, 38], [310, 280, 38], [150, 128, 50], [232, 128, 50]]; for (const [x, y, r] of C) p.ell(x, y, r, r * 0.86, "#f8f4ec", 12); for (const [x, y, r] of C) p.arc(x, y + 4, r * 0.5, r * 0.42, 20, 250, 8, "#b8b0c4"); };
const comb = (p: Pen) => { p.poly([[10, 20], [250, 20], [250, 60], [10, 60]], "#f0c040", 9); for (let i = 0; i < 12; i++) p.stroke([[24 + i * 19, 60], [24 + i * 19, 112]], 10, INKC); };
/** a church organ, 1500 x 1140; ph puffs the pipes */
const organ = (ph: number) => (p: Pen) => { p.poly([[60, 330], [1440, 330], [1440, 1110], [60, 1110]], "#8a4a2c", 16); p.poly([[120, 390], [1380, 390], [1380, 760], [120, 760]], "#5a2c22", 9); const n = 15; for (let i = 0; i < n; i++) { const k = Math.abs(i - 7) / 7, x = 150 + i * 80, top = 60 + 200 * (k < 0.5 ? k * 1.4 : 1.1 - k * 0.55) + (Math.floor(ph * 5) === i % 5 ? -16 : 0); p.poly([[x, top], [x + 62, top], [x + 62, 640], [x + 40, 740], [x + 22, 740], [x, 640]], i % 2 ? "#f0c040" : "#ffd868", 11); p.poly([[x + 14, 560], [x + 48, 560], [x + 48, 604], [x + 14, 604]], "#5a2c22", 6); p.stroke([[x + 13, top + 26], [x + 13, 520]], 9, "#fff2b8"); p.ell(x + 31, top, 31, 10, "#8a6420", 8); }
  for (const s of [-1, 1]) { p.poly([[750 + s * 690, 1110], [750 + s * 690, 210], [750 + s * 640, 130], [750 + s * 590, 210], [750 + s * 590, 1110]], "#a85a34", 14); p.ell(750 + s * 640, 110, 44, 44, "#f0c040", 11); }
  p.poly([[330, 800], [1170, 800], [1210, 930], [290, 930]], "#a85a34", 13); p.poly([[360, 818], [1140, 818], [1158, 886], [342, 886]], "#fffaf0", 8); for (let i = 1; i < 18; i++) { const x = 360 + 43.5 * i; p.stroke([[x, 820], [x, 884]], 5); if (i % 7 !== 3 && i % 7 !== 0) p.poly([[x - 11, 818], [x + 11, 818], [x + 11, 858], [x - 11, 858]], INKC, 0); } for (const y of [990, 1050]) p.stroke([[180, y], [1320, y]], 10, "#5a2c22"); };
const coffin = (p: Pen) => { p.poly([[110, 16], [270, 16], [364, 250], [290, 884], [90, 884], [16, 250]], "#6e4430", 15); p.poly([[130, 52], [250, 52], [326, 250], [264, 846], [116, 846], [54, 250]], "#8a5a3c", 7); p.poly([[122, 300], [258, 300], [258, 400], [122, 400]], "#f0c040", 9); p.stroke([[144, 334], [236, 334]], 8, "#7a5418"); p.stroke([[144, 364], [214, 364]], 8, "#7a5418"); for (const [x, y] of [[66, 470], [314, 470], [92, 680], [290, 680]] as const) p.arc(x, y, 24, 26, 0, 360, 11, "#f0c040"); };
const tape = (k: number) => (p: Pen) => { const L = 60 + 780 * k; p.poly([[30, 30], [L, 30], [L, 84], [30, 84]], "#f8d860", 9); for (let i = 1; i * 40 < L - 40; i++) p.stroke([[30 + i * 40, 32], [30 + i * 40, i % 3 ? 52 : 66]], 6, INKC); };
/** a folded letter with a wax seal, 440 x 300 */
const letter = (p: Pen) => { p.poly([[14, 14], [426, 14], [426, 286], [14, 286]], "#fff6dc", 13); p.stroke([[20, 20], [220, 170], [420, 20]], 9, "#a8906c"); p.stroke([[20, 280], [160, 126]], 7, "#c8b48c"); p.stroke([[420, 280], [280, 126]], 7, "#c8b48c"); p.ell(220, 164, 42, 40, "#d03a3c", 10); p.ell(220, 164, 22, 21, "#a8282e", 0); };
/** the open letter, 700 x 820 */
const letterO = (p: Pen) => { p.poly([[18, 22], [684, 12], [690, 806], [12, 800]], "#fff6dc", 14); p.stroke([[24, 400], [682, 396]], 5, "#d8c49c"); const L = (s: string, y: number, px: number, c = INKC) => { p.g.font = `italic bold ${px}px serif`; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.fillStyle = c; p.g.fillText(s, 350, y, 600); }; L("Kindly call today", 130, 82); L("at", 224, 62); L("54 Berners Street", 322, 86, "#a8282e"); L("Yours most politely,", 530, 60); L("Mrs. Tottenham", 622, 80); p.stroke([[120, 700], [230, 680], [350, 706], [490, 682]], 8, INKC); p.ell(600, 730, 42, 40, "#d03a3c", 10); };
/** a drift of letters, 1000 x 620 */
const heap = (k: number, seed: number) => (p: Pen) => { const n = Math.round(12 + 60 * k); for (let i = 0; i < n; i++) { const v = i / n, y = 590 - (1 - v) * 0, x = 500 + (hh(i, seed) - 0.5) * 900 * (1 - 0.7 * hh(i, seed + 1)), Y = y - hh(i, seed + 1) * 480 * k * (1 - Math.abs(x - 500) / 620), a = (hh(i, seed + 2) - 0.5) * 1.1, g = p.g; g.save(); g.translate(x, Y); g.rotate(a); p.poly([[-66, -42], [66, -42], [66, 42], [-66, 42]], ["#fff6dc", "#f4e6c4", "#fffaf0"][i % 3], 9); p.stroke([[-60, -36], [0, 8], [60, -36]], 6, "#b8a07c"); if (i % 3 === 0) p.ell(0, 6, 14, 13, "#d03a3c", 6); g.restore(); } };
const quill = (p: Pen) => { p.poly([[40, 470], [70, 300], [60, 150], [130, 14], [168, 120], [150, 270], [84, 340], [52, 474]], "#fffaf0", 10); p.stroke([[44, 480], [84, 290], [128, 60]], 7, "#a8a0b4"); };
/** the Lord Mayor's coach heading right, 1900 x 1300, wheels on y 1280; he looks out of its window */
const coach = (a: number, fo: FrontOpts, who: Outfit | null) => (p: Pen) => { const g = p.g; p.stroke([[1500, 940], [1880, 900]], 46, INKC); p.stroke([[1500, 940], [1880, 900]], 26, "#a8443a"); p.stroke([[250, 980], [700, 1090], [1300, 1090], [1640, 930]], 58, INKC); p.stroke([[250, 980], [700, 1090], [1300, 1090], [1640, 930]], 36, "#f0c040");
  p.poly([[430, 330], [1370, 330], [1440, 620], [1290, 1000], [1120, 1060], [680, 1060], [510, 1000], [360, 620]], "#d03a3c", 18); p.poly([[480, 660], [1320, 660], [1230, 960], [1080, 1010], [720, 1010], [570, 960]], "#e85a4a", 9); for (const x of [740, 1060]) p.stroke([[x, 340], [x, 1050]], 11, INKC); p.ell(900, 830, 92, 108, "#f0c040", 12); p.poly([[850, 780], [950, 780], [946, 860], [900, 900], [854, 860]], "#fffaf0", 8); p.stroke([[900, 790], [900, 888]], 14, "#d03a3c"); p.stroke([[860, 824], [940, 824]], 14, "#d03a3c");
  const win = (x0: number, x1: number) => { const W: P2[] = [[x0, 400], [x1, 400], [x1, 620], [x0, 620]]; p.poly(W, "#4a3a5a", 12); }; win(500, 700); win(1100, 1300); { const W: P2[] = [[770, 390], [1030, 390], [1030, 636], [770, 636]]; p.poly(W, "#6a4a58", 13); if (who) { g.save(); g.beginPath(); g.rect(776, 396, 248, 234); g.clip(); g.translate(900 - 300 * 0.86, 292); g.scale(0.86, 0.86); bodyFront(p, who, fo); g.restore(); } p.poly(W, null, 13); }
  p.poly([[400, 340], [470, 210], [900, 150], [1330, 210], [1400, 340]], "#a8443a", 16); p.stroke([[390, 342], [1410, 342]], 46, INKC); p.stroke([[390, 342], [1410, 342]], 26, "#f0c040"); for (const x of [470, 900, 1330]) { p.ell(x, x === 900 ? 122 : 188, 38, 38, "#f0c040", 11); p.stroke([[x, x === 900 ? 84 : 150], [x, x === 900 ? 30 : 100]], 22, INKC); p.stroke([[x, x === 900 ? 84 : 150], [x, x === 900 ? 30 : 100]], 10, "#ffd868"); }
  p.stroke([[1600, 740], [1640, 950]], 50, INKC); p.stroke([[1600, 740], [1640, 950]], 28, "#f0c040"); p.stroke([[1400, 730], [1720, 730]], 40, INKC); p.stroke([[1400, 730], [1720, 730]], 22, "#a8443a"); p.poly([[1470, 640], [1720, 640], [1700, 730], [1490, 730]], "#d03a3c", 14); wheelD(p, 380, 1040, 216, a, "#f0c040", "#d03a3c"); wheelD(p, 1500, 1090, 168, a * 1.3, "#f0c040", "#d03a3c"); };
const chain = (p: Pen) => { for (const [w, c] of [[30, INKC], [16, "#ffd04a"]] as const) p.stroke([[24, 14], [44, 90], [110, 150], [180, 168], [250, 150], [316, 90], [336, 14]], w, c); for (const [x, y] of [[44, 90], [110, 150], [250, 150], [316, 90]] as const) p.ell(x, y, 19, 19, "#ffe28a", 8); p.ell(180, 206, 40, 42, "#ffd04a", 10); p.ell(180, 206, 18, 19, "#d03a3c", 5); };
const goose = (ph: number) => (p: Pen) => { const w = 26 * Math.sin(ph * 6.283); p.stroke([[250, 200], [300, 130], [290, 60]], 62, INKC); p.ell(170, 230, 140, 84, "#fffaf0", 12); p.stroke([[250, 200], [300, 130], [290, 60]], 40, "#fffaf0"); p.ell(296, 50, 36, 30, "#fffaf0", 9); p.poly([[326, 38], [388, 52], [326, 66]], "#f59a2c", 9); p.ell(304, 42, 6, 7, INKC, 0); p.poly([[80, 200], [200, 190], [150, 250 + w], [60, 262 + w]], "#e4dccc", 9); };
const fishT = (p: Pen) => { p.poly([[10, 120], [430, 120], [400, 190], [40, 190]], "#c88a4a", 12); for (const [x, y, c] of [[110, 92, "#8ab4cc"], [230, 78, "#a4c8d8"], [330, 98, "#7aa4c0"]] as const) { p.poly([[x + 74, y], [x + 122, y - 36], [x + 122, y + 32]], c, 9); p.ell(x, y, 84, 32, c, 10); p.ell(x - 50, y - 6, 8, 8, "#ffffff", 5); } };
const barrel = (p: Pen) => { p.poly([[70, 20], [250, 20], [300, 180], [250, 350], [70, 350], [20, 180]], "#b8743c", 13); for (const x of [120, 160, 204]) p.stroke([[x, 26], [160 + (x - 160) * 1.4, 180], [x, 344]], 6, "#7a4424"); for (const y of [80, 286]) { p.stroke([[42, y], [278, y]], 34, INKC); p.stroke([[42, y], [278, y]], 20, "#8a94a4"); } };
const chairD = (p: Pen) => { for (const x of [60, 260]) p.band([[x, 20], [x, 420]], "#c8503c", 28, 9); for (const y of [50, 110, 170]) p.band([[60, y], [260, y]], "#c8503c", 22, 8); p.poly([[36, 240], [284, 240], [300, 296], [20, 296]], "#f0c040", 11); };
const hatbox = (c: string) => (p: Pen) => { p.poly([[30, 80], [290, 80], [280, 280], [40, 280]], c, 12); p.poly([[14, 30], [306, 30], [306, 96], [14, 96]], mix(c, "#ffffff", 0.35), 12); p.stroke([[160, 34], [160, 276]], 26, "#fffaf0"); p.ell(130, 22, 32, 17, "#fffaf0", 8); p.ell(190, 22, 32, 17, "#fffaf0", 8); };
const tarts = (p: Pen) => { p.ell(220, 130, 206, 40, "#dfe6ee", 11); for (const [x, y] of [[90, 104], [170, 112], [255, 112], [340, 104], [130, 66], [214, 70], [298, 66], [214, 28]] as const) { p.ell(x, y, 45, 25, "#e0a050", 9); p.ell(x, y - 6, 29, 14, "#d03a5a", 0); } };
const GOODS: [string, number, number, (p: Pen) => void, number][] = [["fish", 440, 210, fishT, 0.72], ["barrel", 320, 370, barrel, 0.56], ["chair", 320, 440, chairD, 0.55], ["hbx", 320, 300, hatbox("#7a9ad0"), 0.5], ["tarts", 440, 180, tarts, 0.7], ["hby", 320, 300, hatbox("#e88aa0"), 0.5], ["letter", 440, 300, letter, 0.42]];
const cup = (p: Pen) => { p.arc(196, 84, 34, 32, -90, 90, 24, INKC); p.arc(196, 84, 34, 32, -90, 90, 10, "#fffaf0"); p.poly([[40, 40], [200, 40], [180, 130], [140, 150], [100, 150], [60, 130]], "#fffaf0", 11); p.stroke([[52, 78], [190, 78]], 12, "#4a8ac8"); p.ell(120, 158, 106, 18, "#fffaf0", 10); };
/** a guinea seen turning: k = 1 face on .. 0 edge on */
const coin = (k: number) => (p: Pen) => { const w = Math.max(16, 112 * k); p.ell(130, 130, w, 112, "#f0b030", 12); if (k > 0.3) { p.ell(130, 130, w * 0.8, 90, "#ffd860", 5); p.poly([[130 - 22 * k, 190], [130 - 30 * k, 120], [130 - 8 * k, 74], [130 + 30 * k, 86], [130 + 40 * k, 124], [130 + 26 * k, 150], [130 + 34 * k, 190]], "#c88a1c", 5); } };
const rodL = (p: Pen) => { p.band([[30, 680], [470, 60]], "#a8743c", 16, 8, "round"); p.stroke([[470, 60], [640, 330]], 7, INKC); };
const book = (p: Pen) => { p.poly([[14, 60], [586, 40], [600, 60], [614, 40], [1186, 60], [1186, 770], [614, 760], [600, 780], [586, 760], [14, 770]], "#8a3a34", 14); p.poly([[40, 50], [300, 24], [586, 50], [600, 70], [614, 50], [900, 24], [1160, 50], [1160, 740], [900, 716], [614, 740], [600, 756], [586, 740], [300, 716], [40, 740]], "#fff4d8", 10); p.stroke([[600, 70], [600, 750]], 10, "#c8a878"); p.g.font = "bold 74px serif"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.fillStyle = INKC; p.g.fillText("BERNERS", 330, 150, 400); for (let y = 2; y < 11; y++) p.stroke([[100, 120 + y * 54], [y % 4 === 3 ? 380 : 530, 122 + y * 54]], 13, "#b8a07c"); for (let y = 0; y < 11; y++) p.stroke([[680, 120 + y * 54], [y % 5 === 2 ? 900 : 1100, 122 + y * 54]], 13, "#b8a07c"); };
const page = (p: Pen) => { p.poly([[14, 20], [286, 10], [290, 370], [10, 380]], "#fff6dc", 10); for (let y = 0; y < 7; y++) p.stroke([[50, 70 + y * 42], [y % 3 === 2 ? 170 : 246, 70 + y * 42]], 10, "#a8906c"); };
const halo = (p: Pen) => { p.arc(200, 60, 160, 38, 0, 360, 34, INKC); p.arc(200, 60, 160, 38, 0, 360, 19, "#ffe26a"); };
const bar = (p: Pen) => { p.poly([[10, 20], [1190, 20], [1190, 110], [10, 110]], "#fffaf0", 14); p.clip([[10, 20], [1190, 20], [1190, 110], [10, 110]], () => { for (let i = 0; i < 9; i++) p.poly([[i * 150, 0], [i * 150 + 74, 0], [i * 150 + 34, 130], [i * 150 - 40, 130]], "#d03a3c", 0); }); p.poly([[10, 20], [1190, 20], [1190, 110], [10, 110]], null, 14); };
const pigeonD = (ph: number) => (p: Pen) => { const w = 36 * Math.sin(ph * 6.283); p.poly([[96, 74], [30, 60 - w], [70, 40 - w], [126, 62]], "#a8a4b8", 8); p.ell(110, 76, 44, 22, "#8a88a0", 8); p.ell(152, 60, 18, 16, "#6a88a0", 7); p.poly([[168, 58], [188, 64], [168, 70]], "#f0a040", 5); p.poly([[70, 78], [20, 92], [60, 96]], "#6a6880", 7); };
/** a figure turned into a dark shape with a lit edge: nobody knows who he is */
const shade2 = (o: Outfit, fo: FrontOpts) => (p: Pen) => { bodyFront(p, o, fo); const g = p.g; g.save(); g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(28,22,48,.93)"; g.fillRect(0, 0, 600, 1000); g.restore(); for (const x of [270, 330]) p.ell(x, 300, 15, 19, "#ffe9a8", 0); };
const spark4 = (p: Pen) => p.poly([[80, 8], [96, 64], [152, 80], [96, 96], [80, 152], [64, 96], [8, 80], [64, 64]], "#fff0a0", 7);
const rays = (w: number) => (p: Pen) => { const g = p.g; g.save(); g.translate(300, 300); g.rotate(w * 0.5236 * 2); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = "rgba(255,206,110,.4)"; g.beginPath(); g.moveTo(-6, 0); g.lineTo(-44, -290); g.lineTo(44, -290); g.lineTo(6, 0); g.fill(); } g.restore(); };
/** Hook in the open window across the road (600 x 840) */
const winH = (o: Outfit, fo: FrontOpts) => (p: Pen) => { winDraw(o, fo, true)(p); const g = p.g; g.save(); g.beginPath(); g.rect(60, 60, 480, 660); g.clip(); g.restore(); for (const s of [-1, 1]) p.poly([[300 + s * 236, 66], [300 + s * 130, 66], [300 + s * 170, 400], [300 + s * 236, 560]], "#c8443c", 9); };
void fxStars; void fxPuff; void bodySide; void stampMark; void thought; void fxDrum; void glide01; void SHOTS; void OPP; void FLOOR2; void drop; void burst;

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < (i === 8 ? 0.5 : 1.0)) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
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

  /** somebody with something for Mrs. Tottenham: goods over the head (up) or in the arms */
  const caller = (v: number, at: V3, expr: Expr, up: boolean, extra: Partial<FrontOpts> = {}, sc = 1) => { const G = GOODS[v % GOODS.length], b = 0.05 * Math.abs(Math.sin(t * 6 + v * 1.3)), a: V3 = [at[0], at[1] + b, at[2]]; if (up && v % 7 !== 6) { P(20 + v, FOLK(v), `fk${v}`, a, { mode: "dance", phase: q((((t * 0.8 + v * 0.37) % 1) + 1) % 1, 12), lift: 0, wave: 1, expr, ...extra }, { scale: sc }); held(G[0], G[1], G[2], G[3], a, 0, 1.98 * sc + (G[4] * G[2]) / G[1] / 2, 0.06, G[4] * 1.12, { rot: 0.07 * Math.sin(t * 4 + v) }); } else if (v % 7 === 6 || !up) { P(20 + v, FOLK(v), `fk${v}`, a, stand(expr, { wave: q(0.4 + 0.2 * Math.sin(t * 5 + v), 6), headTilt: q(4 * Math.sin(t * 3 + v), 4), ...extra }), { scale: sc }); tool("letter", 440, 300, letter, a, 0.4, 0.1 * Math.sin(t * 5 + v), 220, 270, 0.43, 1.3); } };
  const sweepAt = (v: number, at: V3, expr: Expr, extra: Partial<FrontOpts> = {}) => { P(50 + v, SWEEP(v), `sw${v % 3}`, at, stand(expr, { wave: 0.35, headTilt: q(3 * Math.sin(t * 3 + v), 4), ...extra })); tool("brush", 300, 760, brush, at, 0.62, 0.05 * Math.sin(t * 3 + v), 150, 520, 0.41, 1.29); };
  const horseAt = (key: string, at: V3, sc: number, coat: string, mane: string, dir = -1, rate = 1.7, plume = false) => { const ph = rate ? PH(t + (key.length % 3) * 0.2, rate, 8) : 0; card(out, `${key}${ph}`, 800, 640, horse(coat, mane, ph, plume), [at[0], at[1] + 1.04 * sc, at[2]], dir * 2.6 * sc, 2.08 * sc, { yaw: 0 }); blob(out, at[0] - dir * 0.5, at[1], at[2], 1.8 * sc); };
  const notes = (n: number, x: number, y: number, z: number, w: number, rise = 1.3) => { for (let k = 0; k < n; k++) { const u = (((t * 0.7 + k / n) % 1) + 1) % 1; if (u < 0.86) fx2(`nt${k % 3}`, 160, 200, note(k), O3(x + (hh(k, 3) - 0.5) * w + 0.12 * Math.sin(t * 4 + k), y + rise * u, z), 0.26 * Math.min(1, u * 6, (0.86 - u) * 8), { rot: 0.2 * Math.sin(t * 3 + k) }); } };
  const chimneys = (xs: number[], y = 12.9) => { for (const x of xs) smoke(`c${x}`, O3(x, y, FRONT - 2.6), 4, 3.2, 1.5, 3.4, 1.8, 0, "236,226,226", 0.55); };
  const quillEar = (at: V3, big = 1) => held("quE", 200, 500, quill, at, 0.235 * big, 1.665, 0.03, 0.15, { rot: -0.75 });
  const B1 = { blob: false };

  switch (id) {
    case 1: { // the door opens on the worst day of her life
      if (t > 0.1) P(1, MRS, "mrs", O3(0, STEP, FRONT - 0.42), stand(ex<Expr>(t, [0, "smile"], [0.7, "neutral"], [0.92, "shock"]), { headTilt: q(t > 0.9 ? 5 * Math.sin(t * 18) : 2, 4), wave: t > 0.92 ? 0.7 : undefined }), B1); for (const [k, x, y, t0] of [[0, -0.62, 1.2, 0.55], [1, 0.62, 1.28, 0.66], [2, -0.6, 2.38, 0.8], [3, 0.62, 2.45, 0.9]] as const) { const u = smooth((t - t0) / 0.2); if (u > 0) fx2("letter", 440, 300, letter, O3(x * (1.9 - 0.9 * u) * 0.68, y + 0.03 * Math.sin(t * 12 + k), -6.75), 0.31, { rot: 0.2 * (k % 2 ? 1 : -1) + 0.08 * Math.sin(t * 10 + k) }); } break;
    }
    case 2: { // what she sees: half of London, all of it for her
      const R0: [number, number, number][] = [[0, -0.62, -3.6], [6, 0.2, -3.9], [2, 0.95, -3.5], [3, -1.35, -2.6], [4, 0.0, -2.4], [8, 1.5, -2.2], [5, -0.7, -1.3], [9, 0.8, -1.2], [10, -2.1, -1.2], [11, 2.2, -0.9], [12, -1.5, 0.2], [14, 0.1, 0.1], [15, 1.5, 0.3], [16, -2.8, 0.6], [17, 3.0, 0.7], [18, -0.8, 1.6], [19, 0.9, 1.8], [21, -2.2, 2.2], [22, 2.4, 2.3], [23, 0.1, 3.2], [24, -3.7, 2.4], [25, 3.9, 2.6], [26, -1.5, 3.9], [27, 1.7, 4.1]]; for (const [v, x, z] of R0) caller(v, O3(x, 0, z), v % 3 === 0 ? "laugh" : v % 3 === 1 ? "grin" : "angry", true); fx2(`org${PH(t, 2, 5)}`, 1500, 1140, organ(PH(t, 2, 5)), O3(-1.4, 2.6, 5.6), 3.4, { rot: 0.03 * Math.sin(t * 5) }); fx2("cake", 520, 760, cake, O3(1.4, 2.55, 3.1), 0.95, { rot: 0.08 * Math.sin(t * 5) }); flyers(0, 9, 7, 3, 5, "#4a4458", 0.7); break;
    }
    case 3: { // five o'clock, and nobody about but a sweep
      const x = lerp(5.0, 1.2, clamp01((t - 3.6) / 2.2)), at = O3(x, PAVE, -5.6); walker(50, SWEEP(0), "sw0", at, -1, 0, "whistle", 1.7); held("brush", 300, 760, brush, at, -0.02, 1.62, -0.06, 0.62, { rot: 0.5 }); chimneys([-13.6, -7.2, -1, 5.4]); for (let k = 0; k < 3; k++) { const u = t - 3.7 - 0.12 * k; if (u > 0) fx2(`pg${PH(t + k * 0.1, 4, 6)}`, 200, 130, pigeonD(PH(t + k * 0.1, 4, 6)), O3(2.2 - 2.4 * u - 0.5 * k, 0.6 + 1.9 * u + 0.3 * k, -4.0 + 0.6 * k), -0.42); } notes(3, x, 1.7, -5.5, 0.4, 0.8); break;
    }
    case 4: { // rap, rap
      const hit = Math.max(0, 1 - Math.abs(t - TT.T_KNOCK) / 0.09, 1 - Math.abs(t - TT.T_KNOCK - 0.22) / 0.09), at = O3(-0.7, PAVE, -5.75); P(50, SWEEP(0), "sw0", at, stand(ex<Expr>(t, [0, "whistle"], [6.35, "grin"], [7.4, "nervous"]), { prop: t < 6.25 ? "point" : undefined, wave: t < 6.25 ? undefined : 0.3, look: 1, tilt: q(4 * hit, 2), headTilt: q(3 * Math.sin(t * 3), 4) })); held("brush", 300, 760, brush, at, -0.36, 1.32, -0.05, 0.6, { rot: 0.16 }); if (t < 6.25) for (const t0 of [TT.T_KNOCK, TT.T_KNOCK + 0.22]) { const u = (t - t0) / 0.25; if (u > 0 && u < 1) fx2("wvR", 200, 200, waveArc(1), O3(0.36 + 0.15 * u, 1.75, -5.7), 0.24 + 0.14 * u); }
      if (t > 6.28) P(1, MRS, "mrs", O3(0.22, STEP, FRONT - 0.3), stand(ex<Expr>(t, [0, "yawn"], [6.95, "neutral"], [TT.T_NEVER, "stern"]), { headTilt: q(t > TT.T_NEVER && t < 8.3 ? 9 * Math.sin((t - TT.T_NEVER) * 13) : 3 * Math.sin(t * 2), 4), wave: t > TT.T_NEVER ? q(0.35 + 0.2 * Math.sin(t * 9), 6) : undefined }), B1); break;
    }
    case 5: { // another. and another
      const X: [number, number][] = [[0.0, 0], [0.95, TT.T_ANO1 - 0.1], [1.9, TT.T_ANO2 - 0.12], [2.85, TT.T_ANO2 + 0.02], [3.8, TT.T_ANO2 + 0.14], [4.8, TT.T_ANO2 + 0.24]]; X.forEach(([x, t0], k) => { const u = pop(t, t0); if (u > 0.02) sweepAt(k, O3(x, PAVE + 0.5 * Math.max(0, u - 1), -5.5), t > t0 + 0.5 ? "grin" : "smile"); const d = t - t0; if (t0 && d > 0 && d < 0.5) dust(`s${k}`, O3(x, PAVE, -5.4), t0, 0.7, 0.5); }); P(1, MRS, "mrs", O3(0.02, STEP, FRONT + 0.35), stand(ex<Expr>(t, [0, "neutral"], [TT.T_ANO1, "nervous"], [TT.T_ANO2, "shock"]), { look: 1, headTilt: q(3 * Math.sin(t * 5), 4), wave: t > TT.T_ANO2 ? 0.7 : undefined })); chimneys([-1, 5.4, 11.8]); break;
    }
    case 6: { // coal by the ton
      const x = lerp(6.4, 0.35, smooth((t - 10.75) / 1.55)), a = q(x * 1.35, 10), k = clamp01((t - 12.25) / 0.7), jog = 0.03 * Math.sin(t * 16) * (t < 12.3 ? 1 : 0); card(out, `wg${a}${q(1 - 0.6 * k, 6)}`, 1500, 900, wagon(-a, q(1 - 0.6 * k, 6)), O3(x, 1.02 + jog, -3.2), -3.7, 2.22, { yaw: 0 }); blob(out, ...O3(x, 0, -3.1), 2.6); horseAt("hc", O3(x - 3.1, 0, -3.1), 1, "#8a5a3a", "#2a1a12", -1, t < 12.3 ? 1.9 : 0);
      P(30, COAL, "coal", O3(x + 0.15, 1.45 + jog, -3.35), { mode: "dance", phase: q((t * 1.2) % 1, 12), lift: 0, wave: 0.9, expr: t > 12.2 ? "laugh" : "grin" }, B1); if (k > 0) { fx2(`cp${q(k, 8)}`, 900, 500, coalPile(q(k, 8)), O3(-0.05, 0.5, -2.05), 1.9); for (let n = 0; n < 14; n++) { const u = (t - 12.25 - 0.045 * n) / 0.42; if (u > 0 && u < 1) fx2(`l1${n % 4}`, 140, 140, lump1(n % 4), O3(x - 0.9 + 1.5 * hh(n, 4), 1.9 + 0.7 * u - 2.5 * u * u, -2.9 + 0.8 * u), 0.24, { rot: 5 * u + n }); } dust("cl", O3(-0.05, 0.1, -1.95), 12.45, 1.5, 0.7); }
      P(1, MRS, "mrs", O3(-0.5, STEP, FRONT + 0.3), stand("shock", { wave: 0.6 })); break;
    }
    case 7: { // the cake has legs
      const wob = 0.13 * Math.sin(t * 8.5), at = O3(0.1 * Math.sin(t * 3.2), PAVE, -5.2); P(31, BAKER, "bak", [at[0] - 0.34, at[1], at[2] - 0.05], { mode: "stroll", phase: run2(1, 1.8), expr: "nervous", look: 1, tilt: q(-4 * Math.sin(t * 8.5), 2), lift: 50, gl: [0.2 + 0.2 * wob, 0.86], gr: [0.98 + 0.2 * wob, 0.86] }); fx2("cake", 520, 760, cake, [at[0] + 0.28 + 0.35 * wob, at[1] + 1.66, at[2] + 0.2], 1.08, { rot: -wob }); sweat([at[0] - 0.34, at[1], at[2]], 3); P(1, MRS, "mrs", O3(0.68, STEP, FRONT + 0.2), stand("shock", { look: -1, wave: 0.6 })); break;
    }
    case 8: { // the piano arrives, still being played
      const x = -0.85 + 1.7 * (t - 14.0) / 0.7, ph = PH(t, 3, 6); fx2(`pn${ph}`, 980, 700, piano(ph), O3(x, 0.68 + 0.02 * Math.sin(t * 22), -3.9), 1.75, { rot: 0.03 * Math.sin(t * 14) }); P(33, PIANIST, "pia", O3(x + 0.05, 0.12, -4.25), stand("laugh", { headTilt: q(12 * Math.sin(t * 9), 4), prop: "hold" })); side(34, MOVER(0), "mv0", O3(x - 1.12, 0, -3.95), { mode: "push", phase: run2(2, 2.6), expr: "pained" }); notes(5, x, 1.6, -3.7, 1.2, 0.8); break;
    }
    case 9: { // one size fits all
      const on = t > TT.T_WIG, at = O3(-0.32, STEP, FRONT + 0.42); P(1, on ? MRSW : MRS, on ? "mrsw" : "mrs", at, stand(ex<Expr>(t, [0, "angry"], [TT.T_WIG, "dazed"]), { look: on ? 0 : 1, headTilt: q(on ? 6 * Math.sin((t - TT.T_WIG) * 18) * Math.max(0, 1 - (t - TT.T_WIG) * 3) : 2, 4) })); const b = O3(0.46, 0.26, FRONT + 0.75); P(35, BARBER, "brb", b, stand(ex<Expr>(t, [0, "smile"], [TT.T_WIG, "proud"]), { look: -1, ...(on ? { wave: q(0.4 + 0.2 * Math.sin(t * 9), 6) } : (() => { const v = clamp01((t - 14.95) / 0.6), wx = at[0] + 0.32 * (1 - v) - b[0], wy = at[1] + 1.66 + 0.75 * (1 - v * v) - b[1]; return { gl: [wx - 0.02, wy - 0.06], gr: [wx + 0.27, wy - 0.02] } as Partial<FrontOpts>; })()) })); if (on) tool("comb", 260, 120, comb, b, 0.34, 0.5 + 0.2 * Math.sin(t * 9), 30, 40, 0.41, 1.3); if (!on) { const u = clamp01((t - 14.95) / 0.6); fx2("wig", 380, 330, wigD, [at[0] + 0.32 * (1 - u), at[1] + 1.66 + 0.75 * (1 - u * u), at[2] + 0.16], 0.62, { rot: 0.5 * (1 - u) }); } else for (let k = 0; k < 5; k++) { const u = (t - TT.T_WIG) / 0.45; if (u < 1) fx2(`pw${k % 3}${q(1 - u, 6)}`, 400, 300, smokeDraw((k % 3) + 1, q(0.8 * (1 - u), 6), "255,252,250"), [at[0] + 0.45 * u * Math.cos(k * 1.25), at[1] + 1.7 + 0.3 * u * Math.sin(k * 1.25), at[2] + 0.2], 0.4 + 0.4 * u, { soft: true }); } break;
    }
    case 10: { // six strong men
      const x = TT.organX(t), ph = PH(t, 2.2, 5), bob = 0.04 * Math.sin(t * 13); for (const [k, dx, z] of [[0, -0.86, -3.95], [1, 0.42, -4.0], [2, 0.86, -3.9]] as const) P(40 + k, MOVER(k), `mv${k}`, O3(x + dx, 0, z), { mode: "dance", phase: run2(k, 1.1), lift: 34, gl: [-0.4, 1.78], gr: [0.4, 1.78], over: false, expr: k === 1 ? "pained" : "angry" }); fx2(`org${ph}`, 1500, 1140, organ(ph), O3(x, 2.98 + bob, -3.5), 3.5, { rot: 0.035 * Math.sin(t * 6.5) }); for (const [k, dx] of [[3, -1.4], [4, -0.2], [5, 1.4]] as const) { const at = O3(x + dx, 0, -3.05 - 0.1 * (k % 2)); P(40 + k, MOVER(k), `mv${k}`, at, { mode: "dance", phase: run2(k, 1.1), lift: 40, gl: [-0.42, 1.74 + bob], gr: [0.42, 1.74 + bob], expr: k === 4 ? "shock" : "pained" }); if (k !== 4) sweat(at, 2); } notes(6, x, 3.6, -3.3, 2.8, 1.2); break;
    }
    case 11: { // measured already
      const u = t - 19.28, y = u < 0 ? 0.22 : 0.22 * Math.max(0, 1 - u * 9), cf = O3(-0.42, PAVE, -5.55); fx2("cof", 380, 900, coffin, [cf[0], cf[1] + 0.92 + y, cf[2]], 0.78, { rot: 0.04 * Math.sin(t * 2) }); blob(out, cf[0], cf[1], cf[2], 1.4); if (u > 0) dust("cf", cf, 19.36, 1.1, 0.7); const at = O3(0.42, PAVE, -5.7); P(36, UNDER, "und", at, stand(ex<Expr>(t, [0, "sad"], [TT.T_COFF + 0.1, "smile"]), { look: 0, headTilt: q(4 * Math.sin(t * 1.6), 4), prop: "hold" })); const k = clamp01((t - 18.75) / 0.4); fx2(`tp${q(k, 10)}`, 880, 110, tape(q(k, 10)), O3(0.42, 0.98, -5.45), 0.62, { rot: 0.05 * Math.sin(t * 3) }); fx2(`br${PH(t, 2, 6)}`, 200, 120, bird(PH(t, 2, 6), "#241a28"), O3(1.4 - 0.9 * (t - 18), 3.0 + 0.2 * Math.sin(t * 3), -6.2), 0.5); break;
    }
    case 12: { // everyone has the same piece of paper
      for (const [v, x, z, e] of [[0, -0.95, -5.6, "smile"], [3, 0.95, -5.7, "proud"], [2, 0.02, -5.9, "grin"], [6, -0.48, -4.6, "smile"], [9, 0.52, -4.5, "angry"]] as const) { const up = smooth((t - TT.T_LET + 0.35 + 0.05 * v) / 0.2), at = O3(x, z < -4.7 ? PAVE : 0, z); P(20 + v, FOLK(v), `fk${v}`, at, stand(e, { wave: up > 0.5 ? q(0.35 + 0.15 * Math.sin(t * 6 + v), 6) : undefined, headTilt: q(4 * Math.sin(t * 3 + v), 4) })); if (up > 0.5) tool("letter", 440, 300, letter, at, 0.46, 0.12 * Math.sin(t * 6 + v), 220, 262, 0.42, 1.32); else held("letter", 440, 300, letter, at, 0.3, 0.86, 0.12, 0.4); } break;
    }
    case 13: { // very polite
      const at = O3(0, STEP, FRONT + 0.45), k = t > TT.T_FAKE; P(1, MRSW, "mrsw", at, stand(ex<Expr>(t, [0, "neutral"], [22.35, "smile"], [TT.T_FAKE, "shock"]), { prop: "hold", headTilt: q(k ? 5 * Math.sin(t * 16) : 3 * Math.sin(t * 3), 4) })); held("ltO", 700, 820, letterO, at, 0.0, 0.86 + 0.01 * Math.sin(t * 3), 0.2, 0.68, { rot: k ? 0.05 * Math.sin(t * 34) : 0.03 }); break;
    }
    case 14: { // whoever he was
      const at = Rm(0, 0, 0, -2.15), fo = stand("neutral", { prop: "hold", headTilt: q(4 * Math.sin(t * 2.4), 4), tilt: q(2 * Math.sin(t * 5), 2), seed: 3 }); fx2(`som${fkey(fo)}`, 600, 1000, shade2({ ...HOOK, hat: "tophat", cap: "#33303e" }, fo), [at[0], at[1] + (975 - 500) * SU, at[2]], 600 * SU, { yaw: 0 }); const L = (((t * 2.2) % 1) + 1) % 1; fx2("quill", 200, 500, quill, Rm(0, 0.16 + 0.12 * L, 1.18 + 0.03 * Math.sin(t * 30), -1.2), 0.2, { rot: -0.3 }); fx2(`cd${PH(t, 3, 6)}`, 200, 260, candle(PH(t, 3, 6)), Rm(0, -0.62, 1.16, -1.1), 0.3); glowAt(Rm(0, -0.62, 1.36, -1.3), 1.9 + 0.08 * Math.sin(t * 17));
      const k = smooth((t - 23.9) / 1.5); for (const [n, x, z, w, y] of [[0, -1.0, -0.62, 1.25, 0.0], [1, 0.95, -0.6, 1.35, 0.0], [2, 0.66, -1.05, 0.7, 0.93], [3, -1.35, -2.4, 1.7, 0], [4, 1.4, -2.5, 1.8, 0], [5, 0.0, -0.35, 1.5, -0.12]] as const) { const kk = q(clamp01(k * 1.3 - 0.06 * n) * (n === 5 ? clamp01((t - 25.4) / 0.4) : 1), 12); if (kk > 0) fx2(`hp${n}${kk}`, 1000, 620, heap(kk, 11 + n * 5), Rm(0, x, y + w * 0.29, z), w); } if (t > 25.35) for (let n = 0; n < 20; n++) { const u = (t - 25.35 - 0.05 * n) / 0.7; if (u > 0 && u < 1) fx2("letter", 440, 300, letter, Rm(0, -1.3 + 2.6 * hh(n, 2), 3.1 - 2.9 * u * u, -1.6 + 1.3 * hh(n, 3)), 0.3, { rot: 4 * u + n }); } break;
    }
    case 15: { // solid
      for (let n = 0; n < 46; n++) { const row = Math.floor(n / 8), c = n % 8, x = -3.9 + 1.1 * c + 0.5 * (row % 2) + 0.3 * (hh(n, 1) - 0.5), z = -5.6 + 1.35 * row + 0.4 * (hh(n, 2) - 0.5); if ((Math.abs(x + 2.0) < 1.9 && Math.abs(z + 2.2) < 0.5) || (Math.abs(x - 2.1) < 1.6 && Math.abs(z - 0.1) < 0.45)) continue; caller(n % 21, O3(x, z < -4.7 ? PAVE : 0, z), (["angry", "laugh", "shock", "grin"] as const)[n % 4], n % 3 !== 1); } fx2("wgS", 1500, 900, wagon(0.3), O3(-2.0, 0.95, -2.0), 3.3, { yaw: 0 }); P(30, COAL, "coal", O3(-1.9, 1.35, -2.2), { mode: "dance", phase: q((t * 1.4) % 1, 12), lift: 0, wave: 1, expr: "angry" }, B1); fx2(`pn${PH(t, 3, 6)}`, 980, 700, piano(PH(t, 3, 6)), O3(2.1, 1.75 + 0.04 * Math.sin(t * 8), 0.2), 1.7, { rot: 0.07 * Math.sin(t * 5) }); fx2(`org${PH(t, 2, 5)}`, 1500, 1140, organ(PH(t, 2, 5)), O3(1.9, 2.9 + 0.05 * Math.sin(t * 7), -4.2), 2.6, { rot: 0.04 * Math.sin(t * 5) }); P(1, MRSW, "mrsw", O3(0, STEP, FRONT + 0.35), stand("shock", { wave: q(0.6 + 0.3 * Math.sin(t * 12), 6) })); flyers(0, 5.4, -2, 3, 4, "#4a4458", 0.6); break;
    }
    case 16: { // some of them only came to laugh
      const L = (i: number) => 0.05 * Math.abs(Math.sin(t * 9 + i)); for (const [v, x, z] of [[14, -1.3, -5.2], [15, 1.35, -5.4], [12, 0.45, -5.3], [17, -0.55, -5.6]] as const) P(20 + v, FOLK(v), `fk${v}`, O3(x, L(v), z), stand(v % 2 ? "laugh" : "shock", { headTilt: q(5 * Math.sin(t * 7 + v), 4), wave: 0.5 })); for (const [v, x, z, e] of [[3, -0.62, -3.2, "laugh"], [1, 0.68, -3.4, "laugh"], [5, 0.02, -4.0, "laugh"]] as const) P(20 + v, FOLK(v), `fk${v}`, O3(x, L(v), z), stand(e, { headTilt: q(8 * Math.sin(t * 8 + v), 4), tilt: q(5 * Math.sin(t * 8 + v), 4), look: v === 3 ? 1 : v === 1 ? -1 : 0, prop: v === 3 && t > 29.9 ? "point" : undefined, wave: v === 1 ? q(0.4 + 0.3 * Math.sin(t * 9), 6) : undefined })); P(60, { ...FOLK(3), build: "kid", hat: "cap", cap: "#d8485a", jacket: "#4a8a9c" }, "kid", O3(0.02, 1.36 + L(5), -4.05), stand("laugh", { wave: q(0.6 + 0.35 * Math.sin(t * 10), 6) }), { ...B1, scale: 0.8 }); break;
    }
    case 17: { // gold wheels
      const x = TT.coachX(t), a = q(x * 1.0, 10), go2 = t < 33.0, bob = go2 ? 0.03 * Math.sin(t * 12) : 0; for (const [v, dx, z] of [[3, -2.3, -5.3], [10, -1.2, -5.5], [8, -0.2, -5.4], [9, 0.8, -5.5], [17, 1.8, -5.3], [15, 2.8, -5.5]] as const) P(20 + v, FOLK(v), `fk${v}`, O3(dx, PAVE + 0.04 * Math.abs(Math.sin(t * 7 + v)), z), stand(v % 2 ? "shock" : "laugh", { look: x > dx + 0.5 ? 1 : 0, wave: q(0.5 + 0.3 * Math.sin(t * 8 + v), 6) })); card(out, `coa${a}${t > 32.6}`, 1900, 1300, coach(-a, stand(t > 32.6 ? "smile" : "proud", { wave: 0.2 }), MAYOR), O3(x + 0.4, 1.62 + bob, -2.9), -4.7, 3.22, { yaw: 0 }); blob(out, ...O3(x + 0.4, 0, -2.8), 3); P(61, COACHM, "chm", O3(x - 1.55, 1.52 + bob, -2.85), { mode: "sit", expr: "stern", headTilt: q(3 * Math.sin(t * 5), 4) }, B1); horseAt("hwA", O3(x - 3.7, 0, -3.25), 1.02, "#f0eae0", "#b8a890", -1, go2 ? 2 : 0, true); horseAt("hwBB", O3(x - 3.95, 0, -2.6), 1.02, "#fffaf0", "#c8b8a0", -1, go2 ? 2 : 0, true); if (go2) for (let k = 0; k < 4; k++) dust(`w${k}`, O3(x + 1.9 + 0.3 * k, 0, -2.4), 31.4 + 0.35 * k, 0.8, 0.5); break;
    }
    case 18: { // the Lord Mayor
      card(out, "coaS", 1900, 1300, coach(0.2, stand("proud"), null), O3(1.1, 1.62, -4.3), -4.7, 3.22, { yaw: 0 }); const h = Math.max(0, 1 - (t - 33.4) / 0.35), at = O3(0, 0.5 * h * h, -2.95); P(37, MAYOR, "may", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_MAYOR, "proud"]), { headTilt: q(3 * Math.sin(t * 2.6), 4), wave: t > TT.T_MAYOR ? q(0.3 + 0.2 * Math.sin(t * 5), 6) : undefined })); held("chn", 360, 260, chain, at, 0, 1.0, 0.1, 0.52); for (const [v, x, z] of [[6, -0.8, -4.1]] as const) P(20 + v, FOLK(v), `fk${v}`, O3(x, 0, z), stand("shock", { look: x < 0 ? 1 : -1 })); for (let k = 0; k < 8; k++) { const u = (((t * 0.6 + k / 8) % 1) + 1) % 1; fx2("spk", 160, 160, spark4, [at[0] + 0.75 * Math.cos(k * 0.8 + 0.6), at[1] + 1.1 + 0.75 * Math.sin(k * 0.8 + 0.6), at[2] + 0.1], 0.2 * Math.sin(Math.PI * u)); } break;
    }
    case 19: { // he has one as well
      const m = O3(0.4, PAVE, FRONT + 0.95), w = O3(-0.38, STEP - 0.14, FRONT + 0.75); P(1, MRSW, "mrsw", w, stand(ex<Expr>(t, [0, "nervous"], [TT.T_TOO, "dazed"]), { look: 1, headTilt: q(t > TT.T_TOO ? 9 : 3 * Math.sin(t * 4), 4) })); P(37, MAYOR, "may", m, stand(ex<Expr>(t, [0, "stern"], [TT.T_TOO + 0.1, "neutral"]), { look: -1, wave: t > TT.T_GOT - 0.1 ? q(0.25 + 0.1 * Math.sin(t * 6), 6) : undefined, headTilt: q(2 * Math.sin(t * 3), 4) })); held("chn", 360, 260, chain, m, 0, 1.0, 0.1, 0.52); if (t > TT.T_GOT - 0.1) { const u = pop(t, TT.T_GOT - 0.1); fx2("letter", 440, 300, letter, [m[0] - 0.36, m[1] + 1.02, m[2] + 0.2], 0.46 * u, { rot: 0.08 * Math.sin(t * 6) }); } break;
    }
    case 20: { // nobody else gets in
      const sh2 = 0.03 * Math.sin(t * 22); for (const [v, x, z] of [[0, -1.35, -5.2], [2, 0.1, -5.4], [3, 1.4, -5.1], [4, -0.65, -4.6], [5, 0.75, -4.5], [16, -2.2, -5.0]] as const) caller(v, O3(14 + x, 0, z), v % 2 ? "angry" : "shock", true); fx2("bar", 1200, 130, bar, O3(14 + sh2, 0.92, -2.86), 3.3, { rot: 0.02 * Math.sin(t * 9) }); for (const [k, x, z, e] of [[0, -0.95, -3.1, "stern"], [1, 0.05, -3.0, "angry"], [2, 1.05, -3.1, "stern"]] as const) P(38 + k, COP(k), `cop${k}`, O3(14 + x + sh2, 0, z), stand(e, { gl: [-0.3, 0.95], gr: [0.3, 0.95], tilt: q(3 * Math.sin(t * 8 + k), 2), headTilt: q(3 * Math.sin(t * 5 + k), 4) })); break;
    }
    case 21: { // and still
      const u = t - 38.75; fx2("bar", 1200, 130, bar, O3(14.1, 0.92 - 0.7 * smooth((t - TT.T_STILL) / 0.25), -3.0), 3.3, { rot: 0.5 * smooth((t - TT.T_STILL) / 0.25) }); for (const [k, x, z] of [[0, -1.02, -3.6], [2, 1.05, -3.7]] as const) P(38 + k, COP(k), `cop${k}`, O3(14 + x, 0, z), stand(t > TT.T_STILL ? "dazed" : "angry", { ...(t > TT.T_STILL ? {} : { gl: [-0.3, 0.95], gr: [0.3, 0.95] }) as Partial<FrontOpts>, tilt: q((k ? 12 : -12) * smooth((t - TT.T_STILL) / 0.2), 2), headTilt: q(6 * Math.sin(t * 12 + k), 4) })); for (const [v, x, z0, d] of [[2, -0.3, -5.2, 0.0], [4, 0.45, -5.6, 0.12], [0, 0.05, -6.6, 0.3], [5, -0.7, -7.0, 0.45], [8, 0.7, -7.4, 0.55], [3, -0.15, -8.0, 0.7]] as const) { const r2 = Math.max(0, u - d); caller(v, O3(14 + x * (1 + 0.45 * r2), 0.08 * Math.abs(Math.sin(t * 10 + v)), Math.min(-1.9, z0 + 2.1 * r2)), v % 2 ? "laugh" : "angry", true, { phase: run2(v, 2.4), lift: 46 }); } for (let k = 0; k < 3; k++) dust(`r${k}`, O3(13.6 + 0.4 * k, 0, -2.4), 39.1 + 0.25 * k, 1.0, 0.6); fx2(`gs${PH(t, 4, 6)}`, 400, 330, goose(PH(t, 4, 6)), O3(12.9 + 1.7 * u, 2.15 + 0.5 * Math.sin(u * 2.2), -2.6), 0.75, { rot: 0.1 }); break;
    }
    case 22: { // look up
      for (const [v, x, z] of [[14, -1.0, 1.4], [0, 0.0, 1.9], [3, 1.0, 1.5], [6, -1.7, 3.0], [15, 0.7, 3.2], [16, 1.8, 3.4], [9, -0.6, 3.6]] as const) caller(v, O3(x, 0, z), v % 2 ? "laugh" : "angry", v % 2 === 0); const lf = t > 41.6, fo: FrontOpts = stand(lf ? "laugh" : "grin", { headTilt: q(5 * Math.sin(t * 6), 3), prop: "cup", seed: seedOf(5) }); fx2(`win${fkey(fo)}`, 600, 840, winH(HOOK, fo), O3(0, 5.72, OPP - 0.14), 1.62, { yaw: Math.PI }); chimneys([]); break;
    }
    case 23: { // the best seat in London
      const at = O3(-0.06, FLOOR2 + 0.36, 9.55), sip = t > 43.1 && t < 43.7; fx2("armc", 520, 640, (p) => { p.poly([[70, 120], [120, 40], [260, 16], [400, 40], [450, 120], [440, 520], [80, 520]], "#a83a44", 13); p.poly([[124, 130], [160, 86], [260, 70], [360, 86], [396, 130], [390, 420], [130, 420]], "#c8545c", 8); for (const x of [30, 400]) p.poly([[x, 300], [x + 90, 300], [x + 90, 540], [x, 540]], "#8e2e3a", 12); p.poly([[60, 440], [460, 440], [460, 560], [60, 560]], "#a83a44", 12); for (const x of [70, 420]) p.poly([[x, 560], [x + 30, 560], [x + 24, 630], [x + 6, 630]], "#6a4028", 9); }, O3(-0.06, FLOOR2 + 0.68, 9.42), 1.12); P(5, HOOK, "hook", at, stand(ex<Expr>(t, [0, "grin"], [43.1, "smile_closed"], [43.75, "grin"], [TT.T_ENJOY, "laugh"]), { mode: "sit", look: 1, headTilt: q(4 * Math.sin(t * (t > TT.T_ENJOY ? 9 : 3)), 4), tilt: q(t > TT.T_ENJOY ? 3 * Math.sin(t * 9) : 0, 2) }), B1); quillEar(at); held("cup", 240, 190, cup, at, 0.34, sip ? 1.3 : 1.0 + 0.02 * Math.sin(t * 9), 0.16, 0.3, { rot: sip ? 0.35 : 0 });
      for (let n = 0; n < 34; n++) { const row = Math.floor(n / 7), c = n % 7, x = -3.0 + 1.0 * c + 0.45 * (row % 2) + 0.3 * (hh(n, 1) - 0.5), z = -5.7 + 1.4 * row; if (Math.abs(x - 1.5) < 1.5 && Math.abs(z + 3) < 0.6) continue; caller(n % 21, O3(x, z < -4.7 ? PAVE : 0, z), (["angry", "laugh", "shock", "grin"] as const)[n % 4], n % 3 !== 1); } fx2(`org${PH(t, 2, 5)}`, 1500, 1140, organ(PH(t, 2, 5)), O3(1.55, 2.75 + 0.05 * Math.sin(t * 7), -3.0), 2.8, { rot: 0.06 * Math.sin(t * 4) }); P(1, MRSW, "mrsw", O3(0, STEP, FRONT + 0.35), stand("shock", { wave: q(0.6 + 0.3 * Math.sin(t * 12), 6) })); fx2("cake", 520, 760, cake, O3(-1.1 + 0.3 * Math.sin(t * 2), 2.55, -2.4), 0.8, { rot: 0.12 * Math.sin(t * 4) }); break;
    }
    case 24: { // the face to remember
      const at = Rm(1, 0, 0, -2.1); P(5, HOOK, "hook", at, stand(ex<Expr>(t, [0, "smile"], [TT.T_HOOK, "grin"]), { headTilt: q(5 * Math.sin(t * 3), 4), look: t < 46.4 ? -1 : 0, wave: t > TT.T_HOOK ? q(0.3 + 0.2 * Math.sin(t * 7), 6) : undefined }), B1); quillEar(at); glowAt(Rm(1, 1.5, 2.3, -3.2), 2.2); motes(8, Rm(1, 0, 0, 0)[0], 1.2, Rm(1, 0, 0, -1.4)[2], 2); break;
    }
    case 25: { // the writer at work
      const at = Rm(1, -0.62, 0, -2.0), fr = Rm(1, 0.72, 0, -2.0), k = smooth((t - TT.T_PEST + 0.12) / 0.45), up = t > TT.T_PEST - 0.12; P(5, HOOK, "hook", at, stand(ex<Expr>(t, [0, "smile"], [48.6, "whistle"], [TT.T_PEST + 0.1, "laugh"]), { look: t > 48.3 ? 1 : 0, prop: t > 48.3 ? undefined : "hold", wave: t > 48.3 ? 0.35 : undefined, headTilt: q(4 * Math.sin(t * 4), 4) }), B1); quillEar(at); if (t < 48.3) { fx2("quill", 200, 500, quill, Rm(1, -0.5 + 0.08 * Math.sin(t * 14), 1.16, -1.2), 0.2, { rot: -0.3 }); }
      fx2("page", 300, 390, page, Rm(1, -0.55, 0.975, -1.05), 0.42, { flat: true, rot: 0.08 }); P(6, { ...FRIEND, hat: up ? "hair" : "peruke", hair: up ? "#dcb898" : "#f4f0e8" }, up ? "frB" : "frW", fr, stand(ex<Expr>(t, [0, "proud"], [TT.T_PEST + 0.12, "shock"]), { headTilt: q(2 * Math.sin(t * 3), 4), look: up ? -1 : 0, prop: "hold" }), B1); fx2("page2", 300, 390, page, Rm(1, 0.72, 1.05, -1.72), 0.34, { rot: 0.04 }); if (t > 48.3) { const th = 0.5 * k, cs = Math.cos(th), sn = Math.sin(th), bx = 0.36, by = 1.36; held("rodL", 680, 720, rodL, at, bx + 0.447 * cs - 0.461 * sn, by + 0.447 * sn + 0.461 * cs, 0.12, 0.98, { rot: th }); if (up) fx2("wig", 380, 330, wigD, [at[0] + bx + 0.878 * cs - 0.504 * sn, by + 0.878 * sn + 0.504 * cs - 0.2, fr[2] + 0.14], 0.62, { rot: 0.15 * Math.sin(t * 8) }); } break;
    }
    case 26: { // a guinea says I can
      const a = O3(5.6, PAVE, -5.4), b = O3(6.5, PAVE, -5.5); P(5, HOOK, "hook", a, stand(ex<Expr>(t, [0, "grin"], [TT.T_GUIN, "smile"]), { look: 1, wave: t < 50.6 ? q(0.4 + 0.4 * smooth((t - 50.0) / 0.2), 6) : 0.2, headTilt: q(4 * Math.sin(t * 4), 4) })); quillEar(a); P(6, FRIEND, "fri", b, stand(ex<Expr>(t, [0, "neutral"], [50.4, "shock"], [TT.T_GUIN, "grin"]), { look: -1, ...(t > 50.95 ? { gr: [0.04, 1.06], over: true } : { gl: [-0.2, 1.3], gr: [0.2, 1.3], over: false }) as Partial<FrontOpts>, headTilt: q(3 * Math.sin(t * 3), 4) })); const u = clamp01((t - 50.2) / 0.85), cx = lerp(a[0] + 0.42, b[0] + 0.02, u), cy = lerp(1.5, 1.3, u) + 1.35 * Math.sin(Math.PI * u) * (u < 1 ? 1 : 0), kk = q(u < 1 ? Math.abs(Math.cos(t * 17)) : 1, 6); fx2(`coi${kk}`, 260, 260, coin(kk), [cx, cy, a[2] + 0.35], t < 50.2 ? 0.24 : 0.3); chimneys([5.4, 11.8]); break;
    }
    case 27: { // that one
      const a = O3(-0.72, PAVE, -4.95), b = O3(0.78, PAVE, -5.0); P(5, HOOK, "hook", a, stand(ex<Expr>(t, [0, "smile"], [TT.T_ANY, "grin"]), { look: 1, prop: t > TT.T_ANY - 0.05 ? "point" : undefined, headTilt: q(4 * Math.sin(t * 4), 4) })); quillEar(a); P(6, FRIEND, "fri", b, stand(ex<Expr>(t, [0, "neutral"], [TT.T_MOST, "laugh"], [54.3, "nervous"]), { look: -1, headTilt: q(5 * Math.sin(t * (t > TT.T_MOST && t < 54.3 ? 9 : 3)), 4) })); if (t > TT.T_MOST) { for (let n = 0; n < 4; n++) { const u = (((t * 0.9 + n / 4) % 1) + 1) % 1; fx2("spk", 160, 160, spark4, O3(0.6 * Math.cos(n * 1.6 + 0.5), 2.3 + 0.55 * Math.sin(n * 1.6 + 0.5), FRONT + 0.3), 0.26 * Math.sin(Math.PI * u)); } } chimneys([-1, 5.4]); break;
    }
    case 28: { // everybody points the same way
      const at = O3(14, 0, -3.3); P(5, HOOK, "hook", at, stand(ex<Expr>(t, [0, "smile"], [TT.T_SUSP, "whistle"]), { look: Math.sin(t * 5) > 0 ? 1 : -1, headTilt: q(4 * Math.sin(t * 5), 4) })); quillEar(at); for (const [v, x, z, m] of [[3, -1.02, -3.95, 0], [12, -0.62, -4.7, 0], [15, 1.02, -3.95, 1], [2, 0.62, -4.75, 1], [6, -0.22, -5.4, 0], [9, 0.26, -5.6, 1]] as const) { P(20 + v, FOLK(v), `fk${v}`, O3(14 + x, 0, z), stand("angry", { look: 1, prop: Math.abs(x) > 0.9 && t > 55.2 ? "point" : undefined, headTilt: q(4 * Math.sin(t * 6 + v), 4), tilt: q(4 * smooth((t - 55.3) / 0.3), 2) })); if (m && out.places.length) out.places[out.places.length - 1].mirror = true; } break;
    }
    case 29: { // not a scrap of evidence
      const at = O3(14, 0, -3.2); P(5, HOOK, "hook", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_PROVE, "smile_closed"]), { prop: t > TT.T_NOB + 0.1 ? "hug" : undefined, headTilt: q(7 * Math.sin(t * 3), 4) })); quillEar(at); const k = pop(t, TT.T_PROVE - 0.05); if (k > 0) held("halo", 400, 120, halo, at, 0, 1.98 + 0.02 * Math.sin(t * 5), 0.05, 0.62 * k); if (t < TT.T_PROVE) { const lk = t < 57.0 ? -0.8 : 0.8; held(`ln${lk}`, 510, 510, lensD(lk, false), at, 0.62 - 0.35 * smooth((t - 56.6) / 0.6), 1.0, 0.25, 0.56); } break;
    }
    case 30: { // the novelist
      const at = Rm(2, 0, 0, -2.0); P(7, OLDH, "old", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_WROTE, "smile"], [TT.T_NOVEL, "grin"]), { prop: "hold", headTilt: q(4 * Math.sin(t * 2.5), 4), tilt: q(2 * Math.sin(t * 6), 2) }), B1); fx2("quill", 200, 500, quill, Rm(2, 0.2 + 0.07 * Math.sin(t * 9), 1.15, -1.15), 0.16, { rot: -0.45 }); fx2("page", 300, 390, page, Rm(2, 0.02, 0.975, -1.05), 0.46, { flat: true, rot: 0.05 }); for (const [x, n] of [[-0.78, 6], [0.9, 9]] as const) for (let k = 0; k < n; k++) fx2("page", 300, 390, page, Rm(2, x + 0.02 * Math.sin(k * 3), 0.975 + 0.032 * k, -1.08), 0.44, { flat: true, rot: 0.3 * Math.sin(k * 2.1) }); for (let k = 0; k < 4; k++) { const u = (t - 58.9 - 0.55 * k) / 0.7; if (u > 0 && u < 1) fx2("page", 300, 390, page, Rm(2, lerp(0.1, k % 2 ? 0.9 : -0.78, u), 1.15 + 1.1 * Math.sin(Math.PI * u), -1.0), 0.36, { rot: 5 * u }); } fx2(`cd${PH(t, 3, 6)}`, 200, 260, candle(PH(t, 3, 6)), Rm(2, 0.5, 1.15, -1.2), 0.28); glowAt(Rm(2, 0.5, 1.36, -1.3), 1.4); glowAt(Rm(2, 1.9, 0.6, -3.3), 2.2 + 0.1 * Math.sin(t * 13)); break;
    }
    case 31: case 32: { // out of the page steps a man
      const z = -1.12, k = id === 32 ? 1 : pop(t, TT.T_INIT + 0.1), brag = t > TT.T_IAM - 0.05; fx2("book", 1200, 800, book, Rm(2, 0, 0.985, z), 1.0, { flat: true }); if (k > 0.02) { const j = brag ? 0.022 * Math.abs(Math.sin((t - TT.T_IAM) * 9)) * Math.max(0, 1 - (t - TT.T_MAN - 0.3) * 2) : 0; if (id === 32 && t > TT.T_IAM) { const w = PH(t, 0.5, 12); fx2(`ray${w}`, 600, 600, rays(w), Rm(2, 0, 1.5, -2.35), 3.6, { soft: true }); } P(8, INKMAN, "ink", Rm(2, 0.17, 0.99 + j, z + 0.05), stand(ex<Expr>(t, [0, "smile"], [TT.T_BRAG, "grin"], [TT.T_IAM, "laugh"], [TT.T_MAN + 0.1, "proud"]), { wave: brag && t < TT.T_MAN ? undefined : q(0.4 + 0.3 * Math.sin(t * 7), 6), prop: brag && t < TT.T_MAN ? "hold" : t >= TT.T_MAN ? "hug" : undefined, headTilt: q(5 * Math.sin(t * 5), 4) }), { ...B1, scale: 0.27 * k }); } P(7, OLDH, "old", Rm(2, -0.32, 0, -2.0), stand("grin", { look: 1, headTilt: q(3 * Math.sin(t * 3), 4) }), B1); fx2(`cd${PH(t, 3, 6)}`, 200, 260, candle(PH(t, 3, 6)), Rm(2, 0.74, 1.14, -1.36), 0.26); glowAt(Rm(2, 0.74, 1.3, -1.4), 1.2); break;
    }
    case 33: { // of course
      const at = Rm(2, 0, 0, -2.0), wk = t > TT.T_COURSE && t < TT.T_COURSE + 0.42; P(7, OLDH, "old", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_FICT, "proud"], [TT.T_COURSE, "smile_closed"], [TT.T_COURSE + 0.42, "grin"]), { headTilt: q(wk ? 8 : 3 * Math.sin(t * 3), 4), wave: t > TT.T_FICT ? 0.25 : undefined, look: t < 66.1 ? -1 : 0 }), B1); fx2("book2", 300, 390, page, Rm(2, -0.5, 0.975, -1.1), 0.4, { flat: true }); glowAt(Rm(2, 1.9, 0.6, -3.3), 2.4); motes(8, Rm(2, 0, 0, 0)[0], 1.2, Rm(2, 0, 0, -1.4)[2], 2); break;
    }
    case 34: { // one item was never collected
      const toot = t > 70.3 && t < 71.1, ph = toot ? PH(t, 3, 5) : 0.9; fx2(`org${ph}`, 1500, 1140, organ(ph), O3(0, STEP + 0.98 + (toot ? 0.02 * Math.sin(t * 40) : 0), FRONT + 0.62), 2.6, { yaw: 0, rot: 0.05 }); P(1, MRSW, "mrsw", O3(0, PAVE + 0.12, FRONT + 1.35), { mode: "sit", expr: ex<Expr>(t, [0, "tired"], [70.3, "shock"], [71.1, "neutral"], [71.9, "stern"]), headTilt: q(toot ? 6 * Math.sin(t * 20) : 2 * Math.sin(t * 2), 4), look: t > 71.7 ? 1 : 0 }); held("cup", 240, 190, cup, O3(0, PAVE + 0.12, FRONT + 1.35), 0.18, 0.62 + 0.02 * Math.sin(t * 3), 0.16, 0.26); for (const [k, x, e] of [[1, -1.0, "sleep"], [4, 1.02, "sleep"]] as const) P(40 + k, MOVER(k), `mv${k}`, O3(x, PAVE, FRONT + 1.2), { mode: "sit", expr: e, headTilt: q((k === 1 ? -12 : 12) + 2 * Math.sin(t * 1.6 + k), 4) }); if (toot) notes(5, 0, 2.6, FRONT + 0.8, 1.6, 1.1); for (const [x, z, n, w] of [[-0.95, -5.0, 1, 0.8], [1.0, -4.9, 2, 0.9]] as const) fx2(`hp${n}F`, 1000, 620, heap(0.35, 11 + n * 5), O3(x, PAVE + w * 0.27, z), w); chimneys([-1, 5.4, -7.2]);
      { const x = lerp(3.6, 1.62, smooth((t - 70.9) / 0.95)), at = O3(x, 0, -3.9); if (t > 70.9) { if (t < 71.85) { walker(50, SWEEP(0), "sw0", at, -1, 0, "whistle", 1.9); held("brush", 300, 760, brush, at, -0.02, 1.62, -0.06, 0.62, { rot: 0.5 }); } else { P(50, SWEEP(0), "sw0", at, stand("smile", { look: 1, wave: q(0.35 + 0.15 * Math.sin(t * 7), 6) })); if (out.places.length) out.places[out.places.length - 1].mirror = true; tool("letter", 440, 300, letter, at, 0.34, 0.1 * Math.sin(t * 6), 220, 262, -0.42, 1.52); } } } break;
    }
  }
  return out;
};
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
