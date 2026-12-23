// The Eggnog Riot: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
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
  if (LNAME === "day") {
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
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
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
const { Rm, at3, BZ, WX, WY } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#f2cda6", "#e8b88e"];
const GRAY = "#8c95a3";
/** the cadets: grey coats, white crossbelts and linen shirts, every one with his own hair; two in three have lost their boots */
const CAD = (v: number): Outfit => ({ jacket: v % 3 === 2 ? "#f2ecdc" : v % 3 ? "#9aa2ae" : GRAY, pants: v % 3 === 2 ? "#e4dac4" : v % 2 ? "#e8e2d2" : "#7a8290", boots: v % 3 === 0 ? "#2a2430" : SK[v % 4], hat: "hair", hair: ["#5a3422", "#2c2028", "#b8623a", "#8a5a34", "#3a2a24", "#c88a4a"][v % 6], buttons: v % 3 === 2 ? "#c8b890" : "#f0ead8", belt: v % 3 === 1 ? "#f0ead8" : undefined, skin: SK[v % 4] });
const NEAT = (v: number): Outfit => ({ ...CAD(v * 3), jacket: GRAY, pants: "#e8e2d2", boots: "#2a2430", hat: "shako", belt: "#f4f0e4", buttons: "#f0ead8" });
/** Jeff: straw-yellow hair and a red sash in every shot */
const JEFF: Outfit = { jacket: GRAY, pants: "#e8e2d2", boots: "#2a2430", hat: "hair", hair: "#e8b448", sash: "#c8383c", buttons: "#f0ead8", skin: SK[0] };
/** Captain Hitchcock: dark blue, gold epaulets, a dark cap */
const HITCH: Outfit = { jacket: "#2c3e6c", pants: "#d8d4cc", boots: "#241e2a", hat: "cap", cap: "#1e2a4c", hair: "#5a3626", epaulets: "#e8b840", buttons: "#e8b840", skin: SK[2], beard: "#6a4028" };
const NIGHTY: Outfit = { jacket: "#f4eee0", pants: "#f4eee0", boots: SK[2], hat: "hair", hair: "#6a4028", buttons: "#d8ccb0", skin: SK[2], beard: "#6a4028" };
const THAYER: Outfit = { jacket: "#24335c", pants: "#e4dfd2", boots: "#241e2a", hat: "shako_tall", epaulets: "#e8b840", buttons: "#e8b840", sash: "#c0353a", skin: SK[1], build: "stout" };
const DRUMMER: Outfit = { jacket: "#c8413c", pants: "#f0ead8", boots: "#2a2430", hat: "shako", belt: "#f4f0e4", buttons: "#f0e0a0", build: "kid", skin: SK[0] };
const GUNNER = (v: number): Outfit => ({ jacket: "#2c4478", pants: v % 2 ? "#e8e2d2" : "#6a86b4", boots: "#241e2a", hat: "shako_tall", belt: "#f4f0e4", buttons: "#e8b840", moustache: v % 2 ? "#4a3020" : undefined, skin: SK[v % 4] });
const DAVIS: Outfit = { jacket: "#6f7683", pants: "#4a4e5a", boots: "#241e2a", hat: "hair", hair: "#a8a294", beard: "#b8b2a4", buttons: "#d8b860", sash: "#c8383c", skin: SK[0] };
const GENERAL: Outfit = { jacket: "#24386c", pants: "#5a78a8", boots: "#241e2a", hat: "fedora", cap: "#24304e", epaulets: "#f0c040", buttons: "#f0c040", beard: "#eeeae2", moustache: "#eeeae2", hair: "#eeeae2", skin: SK[2] };
const FOLK = (v: number): Outfit => ({ jacket: ["#a85a48", "#5a7a8a", "#c89a50", "#6a7a58", "#9a5a78", "#d8c8a8"][v % 6], pants: ["#4a4a5c", "#6a5040", "#3a3a48"][v % 3], boots: "#2a2220", hat: ["tophat", "long", "fedora", "bonnet"][v % 4], cap: ["#6a4a38", "#3a3440", "#c8a868"][v % 3], hair: ["#6a4028", "#3a2a22", "#c89a50"][v % 3], dress: v % 2 ? ["#a85a48", "#5a7a8a", "#c89a50", "#6a7a58", "#9a5a78", "#d8c8a8"][v % 6] : undefined, skin: SK[v % 4] });

// ---- effect drawings ----
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = (seed: number, a: number, c = "200,196,190") => (p: Pen) => {
  const g = p.g;
  for (let i = 0; i < 7; i++) { const x = 200 + 130 * Math.sin(seed * 3 + i * 1.9), y = 170 + 60 * Math.cos(seed * 2 + i * 2.3), r = 70 + 30 * Math.sin(i * 1.3 + seed);
    g.fillStyle = `rgba(${c},${(a * (0.55 + 0.1 * (i % 3))).toFixed(3)})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 7); g.fill(); }
};
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const moonDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 60, 200, 200, 200); gr.addColorStop(0, "rgba(200,215,255,.55)"); gr.addColorStop(1, "rgba(160,180,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); g.fillStyle = "#f4f2e2"; g.beginPath(); g.arc(200, 200, 68, 0, 7); g.fill(); g.fillStyle = "rgba(180,184,200,.6)"; for (const [x, y, r] of [[180, 180, 14], [222, 206, 18], [190, 228, 9]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
const spark = (p: Pen) => p.ell(16, 16, 11, 11, "#ffb040", 0);
const fire = (ph: number) => (p: Pen) => { const f = (s: number, c: string, o: number) => { const w = (k: number) => 26 * Math.sin(ph * 6.283 + k + o); p.g.fillStyle = c; const g = p.g; g.beginPath(); g.moveTo(200 - 130 * s, 380); g.quadraticCurveTo(200 - 170 * s + w(1), 260, 200 - 80 * s + w(2), 380 - 210 * s); g.quadraticCurveTo(200 - 40 * s, 380 - 170 * s, 200 + w(3), 380 - 350 * s); g.quadraticCurveTo(200 + 50 * s, 380 - 190 * s, 200 + 96 * s + w(4), 380 - 230 * s); g.quadraticCurveTo(200 + 170 * s + w(5), 260, 200 + 130 * s, 380); g.fill(); }; f(1, "#e8502c", 0); f(0.7, "#f8a03c", 1); f(0.42, "#ffe690", 2); };
const blast = (k: number) => (p: Pen) => { const g = p.g; g.globalAlpha = 1 - smooth((k - 0.55) / 0.45); [[1, "#5a3440"], [0.86, "#d8482c"], [0.66, "#f89a34"], [0.4, "#ffe89a"]].forEach(([s, c], j) => { const r = (s as number) * (1 - 0.5 * k * (j / 3)); g.fillStyle = c as string; g.beginPath(); for (let i = 0; i < 13; i++) { const a = i * 0.483 + j, d = 118 * r; g.moveTo(250, 250); g.arc(250 + d * Math.cos(a), 250 + d * Math.sin(a), 88 * r * (0.75 + 0.4 * hh(i, j)), 0, 7); } g.fill(); g.beginPath(); g.arc(250, 250, 130 * r, 0, 7); g.fill(); }); g.globalAlpha = 1; };
const flake = (p: Pen) => p.ell(16, 16, 12, 12, "rgba(255,255,255,0.95)", 0);
const snowBurst = (k: number) => (p: Pen) => { const g = p.g, s = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.6; for (const [dy, c] of [[7, "#bccbe4"], [-3, "#f0f5fd"]] as const) { if (k < 0.5) { g.fillStyle = c; g.beginPath(); g.arc(150, 156 + dy, 52 + 20 * k, 0, 7); g.fill(); } for (let i = 0; i < 8; i++) { const a = 2.4 + i * 0.83, d = 24 + 92 * k, r = (40 + 16 * (i % 3)) * (1 - 0.25 * k) * s; g.fillStyle = c; g.beginPath(); g.arc(150 + d * Math.cos(a), 156 + dy + d * 0.7 * Math.sin(a), Math.max(2, r - (dy < 0 ? 3 : 0)), 0, 7); g.fill(); } } };

// ---- props ----
/** a pewter-free mug of eggnog: cream foam, a drip, nutmeg (200 x 220, handle at the right) */
const mug = (p: Pen) => { p.arc(152, 130, 34, 40, -80, 80, 13, "#8a5232"); p.poly([[36, 62], [150, 62], [142, 204], [46, 204]], "#a8683c", 10); p.stroke([[42, 110], [146, 110]], 8, "#d8a840"); p.stroke([[46, 172], [142, 172]], 8, "#d8a840"); p.poly([[28, 66], [40, 34], [70, 38], [92, 22], [118, 38], [150, 32], [160, 66], [140, 78], [136, 104], [122, 104], [118, 78], [60, 78]], "#fff4d0", 9); for (const [x, y] of [[66, 54], [96, 46], [124, 56]] as const) p.ell(x, y, 4, 4, "#a86a30", 0); };
const jug = (p: Pen) => { p.arc(150, 92, 34, 38, -90, 90, 12, "#8a7a66"); p.poly([[76, 40], [124, 40], [128, 80], [176, 130], [180, 250], [150, 280], [50, 280], [20, 250], [24, 130], [72, 80]], "#d8c4a0", 11); p.clip([[24, 130], [176, 130], [180, 250], [150, 280], [50, 280], [20, 250]], () => { p.g.fillStyle = "#9a6a40"; p.g.fillRect(0, 214, 200, 90); }); p.poly([[82, 14], [118, 14], [122, 42], [78, 42]], "#b8864c", 8); for (const x of [68, 100, 132]) { p.stroke([[x - 12, 150], [x + 12, 180]], 8, INKC); p.stroke([[x + 12, 150], [x - 12, 180]], 8, INKC); } };
/** a sabre pointing up; the grip at (60, 520) (120 x 580) */
const sabre = (p: Pen) => { p.poly([[48, 470], [40, 250], [60, 60], [92, 10], [84, 80], [74, 260], [76, 470]], "#dfe6ee", 9); p.stroke([[60, 440], [58, 250], [72, 90]], 5, "#a8b4c4"); p.poly([[16, 466], [106, 466], [100, 488], [22, 488]], "#d8a840", 8); p.poly([[48, 488], [76, 488], [74, 560], [50, 560]], "#5a3420", 8); p.arc(60, 520, 40, 46, -80, 80, 9, "#d8a840"); };
/** a flintlock pistol pointing right; the grip at (70, 150) (420 x 200) */
const pistol = (p: Pen) => { p.poly([[40, 180], [66, 74], [120, 60], [240, 62], [240, 96], [130, 102], [98, 188]], "#8a5232", 10); p.poly([[118, 40], [396, 40], [396, 70], [118, 74]], "#8d99a8", 10); p.poly([[116, 42], [98, 14], [126, 10], [146, 42]], "#d8a840", 7); p.arc(134, 112, 22, 22, 0, 180, 8, "#d8a840"); };
/** a musket held upright (120 x 900), hand at (60, 620) */
const musket = (p: Pen) => { p.poly([[44, 540], [76, 540], [92, 880], [22, 880]], "#8a5232", 10); p.poly([[46, 180], [74, 180], [78, 560], [42, 560]], "#9a6238", 9); p.poly([[52, 20], [68, 20], [70, 420], [50, 420]], "#a8b4c4", 8); p.poly([[56, 0], [64, 0], [68, 60], [52, 60]], "#e8eef4", 6); };
const pan = (p: Pen) => { p.band([[150, 250], [150, 420]], "#3a3440", 26, 8, "round"); p.ell(150, 140, 124, 124, "#4a4654", 12); p.ell(150, 140, 94, 94, "#5c5868", 6); p.stroke([[96, 100], [130, 70]], 12, "#8a8698"); };
const candle = (ph: number) => (p: Pen) => { p.ell(100, 236, 78, 22, "#d8a840", 9); p.arc(178, 226, 20, 18, -120, 120, 9, "#d8a840"); p.poly([[82, 110], [118, 110], [118, 230], [82, 230]], "#f8f0dc", 8); const w = 6 * Math.sin(ph * 6.283); p.g.fillStyle = "#ff9a30"; p.g.beginPath(); p.g.ellipse(100 + w, 72, 17, 36, 0, 0, 7); p.g.fill(); p.g.fillStyle = "#fff0a0"; p.g.beginPath(); p.g.ellipse(100 + w * 0.6, 82, 9, 20, 0, 0, 7); p.g.fill(); };
const notice = (k: number, strip: number) => (p: Pen) => { p.poly([[20, 16], [580, 22], [584, 700], [16, 706]], "#f6ecd0", 12); label(p, "ORDER", 300, 92, 74, INKC, "serif", 480); p.stroke([[90, 142], [510, 142]], 7, INKC); label(p, "NO", 300, 226, 120, "#b8282e", "serif", 480); label(p, "ALCOHOL", 300, 348, 120, "#b8282e", "serif", 500); for (let i = 0; i < 3; i++) p.stroke([[110, 440 + i * 38], [i === 2 ? 330 : 490, 440 + i * 38]], 8, "#8a7f8c"); p.ell(470, 560, 42, 42, "#c0353a", 9); if (strip > 0) { p.g.save(); p.g.translate(300, 620); p.g.rotate(-0.07); p.g.scale(strip, strip); p.poly([[-286, -56], [286, -56], [286, 56], [-286, 56]], "#fff8e4", 11); p.g.font = "bold 57px serif"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.fillStyle = "#b8282e"; p.g.fillText("not even at Christmas", 0, 4, 530); p.g.restore(); } for (const x of [50, 550]) { if (k > 0 || x > 300) p.ell(x, 50, 13, 13, "#6a6478", 6); } };
const note = (k: number) => (p: Pen) => { const c = ["#ffd870", "#ffffff", "#ff9a70"][k % 3]; p.ell(52, 150, 34, 26, c, 9); p.stroke([[84, 146], [84, 30], [134, 48]], 22, INKC); p.stroke([[84, 146], [84, 30], [134, 48]], 11, c); };
const zed = (p: Pen) => { p.stroke([[30, 34], [120, 34], [36, 126], [128, 126]], 36, INKC); p.stroke([[30, 34], [120, 34], [36, 126], [128, 126]], 19, "#ffffff"); };
const foamLip = (p: Pen) => { p.poly([[14, 46], [40, 20], [80, 32], [100, 24], [120, 32], [160, 20], [188, 46], [158, 62], [120, 54], [100, 60], [80, 54], [42, 62]], "#fff4d0", 7); };
const clockD = (m: number) => (p: Pen) => { p.poly([[150, 6], [294, 90], [294, 420], [6, 420], [6, 90]], "#7a4a2c", 12); p.ell(150, 190, 112, 112, "#f8efd8", 11); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; p.stroke([[150 + 88 * Math.sin(a), 190 - 88 * Math.cos(a)], [150 + 102 * Math.sin(a), 190 - 102 * Math.cos(a)]], i % 3 ? 6 : 11, INKC); } const h = (m / 720) * 6.2832, mm = (m / 60) * 6.2832; p.stroke([[150, 190], [150 + 52 * Math.sin(h), 190 - 52 * Math.cos(h)]], 15, INKC); p.stroke([[150, 190], [150 + 84 * Math.sin(mm), 190 - 84 * Math.cos(mm)]], 9, "#b8282e"); p.ell(150, 190, 9, 9, INKC, 0); p.poly([[70, 326], [230, 326], [230, 402], [70, 402]], "#3a2428", 8); };
const pendulum = (p: Pen) => { p.stroke([[40, 4], [40, 70]], 6, "#d8a840"); p.ell(40, 80, 20, 20, "#e8b840", 7); };
/** a bed seen from its foot: headboard, pillow, the sleeper to the chest, the blanket (900 x 1100; floor at y 1090) */
const bedDraw = (o: Outfit, fo: FrontOpts, cover: string, pull: number, dim: number) => (p: Pen) => {
  const g = p.g; p.poly([[60, 420], [60, 190], [180, 90], [450, 50], [720, 90], [840, 190], [840, 420]], "#8a5232", 14); p.poly([[130, 400], [130, 220], [230, 150], [450, 120], [670, 150], [770, 220], [770, 400]], "#a0643c", 8);
  p.poly([[70, 400], [830, 400], [870, 1000], [30, 1000]], "#e8e0cc", 12); p.poly([[180, 250], [450, 226], [720, 250], [744, 420], [700, 492], [450, 510], [200, 492], [156, 420]], "#fbf6ea", 11);
  g.save(); g.beginPath(); g.rect(120, 0, 660, 780); g.clip(); g.translate(450 - 300 * 1.55, -207); g.scale(1.55, 1.55); bodyFront(p, o, fo); g.restore();
  const y = 560 + 130 * (1 - pull); p.poly([[44, y + 30], [250, y - 14], [450, y + 10], [650, y - 14], [856, y + 30], [886, 1010], [14, 1010]], cover, 13); p.poly([[42, y + 34], [250, y - 12], [450, y + 12], [650, y - 12], [858, y + 34], [862, y + 104], [650, y + 62], [450, y + 82], [250, y + 62], [38, y + 104]], "#f4eee0", 9);
  for (const x of [250, 460, 660]) p.stroke([[x, y + 140], [x + (x - 450) * 0.12, 960]], 7, mix(cover, INKC, 0.35)); p.poly([[10, 990], [890, 990], [890, 1086], [820, 1086], [820, 1050], [80, 1050], [80, 1086], [10, 1086]], "#7a4628", 13);
  if (dim > 0) { g.save(); g.globalCompositeOperation = "source-atop"; g.fillStyle = `rgba(44,22,46,${dim})`; g.fillRect(0, 0, 900, 1100); g.restore(); }
};
const nightcap = (p: Pen) => { p.poly([[30, 210], [60, 90], [150, 20], [270, 40], [350, 150], [330, 180], [270, 120], [280, 210]], "#f4eee0", 11); p.poly([[14, 196], [296, 196], [300, 250], [10, 250]], "#d8606a", 10); p.ell(344, 176, 32, 32, "#d8606a", 9); };
/** a barracks window with a cadet in it (600 x 840): lit room, the sash smashed or whole */
const winDraw = (o: Outfit, fo: FrontOpts, smashed: boolean) => (p: Pen) => {
  const g = p.g; p.poly([[10, 10], [590, 10], [590, 760], [10, 760]], "#e8e2d6", 12); const I: P2[] = [[60, 60], [540, 60], [540, 720], [60, 720]]; const gr = g.createLinearGradient(0, 60, 0, 720); gr.addColorStop(0, "#ffd078"); gr.addColorStop(1, "#d8762e"); g.fillStyle = gr; g.fillRect(60, 60, 480, 660);
  g.save(); g.beginPath(); g.rect(60, 60, 480, 660); g.clip(); g.translate(300 - 300 * 0.95, 110); g.scale(0.95, 0.95); bodyFront(p, o, fo); g.restore();
  if (!smashed) { g.fillStyle = "rgba(150,190,230,.38)"; g.fillRect(60, 60, 480, 660); for (const [a, b] of [[[300, 60], [300, 720]], [[60, 280], [540, 280]], [[60, 500], [540, 500]]] as [P2, P2][]) { p.stroke([a, b], 34, INKC); p.stroke([a, b], 20, "#e8e2d6"); } }
  else { for (const T of [[[60, 60], [190, 60], [60, 210]], [[540, 60], [400, 60], [470, 130], [540, 190]], [[60, 720], [60, 560], [120, 640], [190, 720]], [[540, 720], [420, 720], [540, 600]], [[60, 330], [110, 370], [60, 420]], [[540, 330], [486, 360], [540, 430]]] as P2[][]) p.poly(T, "#cfe4f4", 7); }
  p.poly(I, null, 12); p.poly([[0, 752], [600, 752], [600, 826], [0, 826]], "#d8d0c4", 11); p.poly([[4, 742], [596, 742], [580, 770], [20, 772]], "#f6fafe", 6);
};
const shard = (k: number) => (p: Pen) => p.poly(k % 2 ? [[10, 20], [80, 8], [60, 88]] : [[14, 10], [86, 40], [30, 86]], "#d8ecfa", 7);
/** a dark figure dancing in a lit window (200 x 300) */
const sil = (k: number, ph: number) => (p: Pen) => { const g = p.g, a = Math.sin(ph * 6.283 + k), c = "#4a2a2c"; g.fillStyle = c; g.strokeStyle = c; g.lineWidth = 16; g.lineCap = "round"; g.beginPath(); g.ellipse(100 + 8 * a, 128, 47, 50, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(100 + 5 * a, 240, 48, 84, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(70, 196); g.lineTo(30, 150 + 24 * a); g.moveTo(130, 196); g.lineTo(168, 140 - 24 * a); g.stroke(); if (k % 2) { g.lineWidth = 9; g.beginPath(); g.moveTo(168, 140 - 24 * a); g.lineTo(150 + 26 * a, 34); g.stroke(); } else { g.fillRect(12, 112 + 24 * a, 34, 38); } };
const hole = (p: Pen) => { p.poly([[60, 14], [92, 40], [140, 30], [122, 72], [150, 104], [108, 112], [92, 150], [66, 118], [20, 130], [42, 86], [12, 52], [52, 50]], "#f0c890", 8); p.ell(80, 82, 25, 25, "#1c1216", 6); };
const cat = (ph: number, blink: boolean) => (p: Pen) => { const c = "#e08a3c", d = "#b8642a", w = 26 * Math.sin(ph * 6.283); p.stroke([[230, 330], [300, 320], [330, 260], [320 + w, 190]], 44, INKC); p.stroke([[230, 330], [300, 320], [330, 260], [320 + w, 190]], 26, c); p.poly([[90, 350], [80, 250], [120, 180], [200, 180], [240, 250], [246, 350]], c, 11); p.ell(168, 290, 40, 52, "#f8e0b8", 0); for (const x of [130, 200]) p.ell(x, 350, 26, 14, "#f8e0b8", 8); p.poly([[82, 96], [92, 20], [142, 66]], c, 10); p.poly([[250, 96], [240, 20], [190, 66]], c, 10); p.ell(166, 124, 90, 72, c, 11); for (const x of [146, 166, 186]) p.stroke([[x, 58], [x, 84]], 8, d); for (const x of [128, 204]) { if (blink) p.stroke([[x - 14, 122], [x + 14, 122]], 7, INKC); else { p.ell(x, 118, 18, 20, "#f4f0a0", 6); p.ell(x, 118, 6, 15, INKC, 0); } } p.poly([[158, 142], [174, 142], [166, 154]], "#d8606a", 4); p.stroke([[166, 154], [150, 166]], 5, INKC); p.stroke([[166, 154], [182, 166]], 5, INKC); for (const s of [-1, 1]) for (const y of [-8, 6]) p.stroke([[166 + s * 40, 150], [166 + s * 108, 148 + y]], 4, INKC); };
/** the thought of a gunner and his cannon (640 x 560) */
const gunThought = (ph: number) => (p: Pen) => { const g = p.g; for (const [x, y, r] of [[170, 220, 140], [320, 160, 150], [470, 220, 140], [320, 290, 170]] as const) p.ell(x, y, r, r * 0.8, "#ffffff", 14); for (const [x, y, r] of [[170, 220, 134], [320, 160, 144], [470, 220, 134], [320, 290, 164]] as const) p.ell(x, y, r, r * 0.8, "#ffffff", 0); p.ell(160, 440, 34, 27, "#ffffff", 10); p.ell(110, 510, 20, 16, "#ffffff", 9);
  g.save(); g.translate(300, 230 + 5 * Math.sin(ph * 6.283)); p.poly([[-30, -30], [190, -66], [198, -10], [-20, 40]], "#d8a848", 11); p.ell(196, -38, 14, 30, "#8a6424", 9); p.ell(20, 70, 62, 62, "#8a5232", 11); p.ell(20, 70, 40, 40, "#ffffff", 8); p.stroke([[-22, 70], [62, 70]], 9, "#5a3420"); p.stroke([[20, 28], [20, 112]], 9, "#5a3420"); g.restore(); g.save(); g.translate(70, 40); g.scale(0.32, 0.32); bodyFront(p, GUNNER(1), stand("angry")); g.restore(); };
const bedThought = (p: Pen) => { for (const pass of [14, 0]) for (const [x, y, r] of [[190, 230, 160], [330, 170, 170], [460, 240, 150], [320, 320, 190]] as const) p.ell(x, y, pass ? r : r - 6, (pass ? r : r - 6) * 0.86, "#ffffff", pass); p.ell(180, 510, 34, 26, "#ffffff", 10); p.ell(130, 566, 20, 16, "#ffffff", 9); p.g.save(); p.g.translate(170, 70); p.g.scale(0.35, 0.35); bedDraw(JEFF, stand("sleep"), "#5a7ab0", 0.8, 0)(p); p.g.restore(); };
const stick = (p: Pen) => { p.band([[20, 180], [90, 30]], "#d8a860", 13, 6, "round"); p.ell(92, 26, 13, 13, "#e8c080", 6); };
const cream = (k: number) => (p: Pen) => { const g = p.g; for (const [o, c] of [[10, "#e0b870"], [0, "#fff2cc"]] as const) { g.fillStyle = c; for (let i = 0; i < 16; i++) { const a = -0.3 - 2.5 * hh(i, 1), d = (70 + 150 * hh(i, 2)) * k, r = (46 - 26 * hh(i, 3)) * (1.15 - 0.6 * k); g.beginPath(); g.arc(250 + d * Math.cos(a) * 1.2, 330 + d * Math.sin(a) + 130 * k * k + o, Math.max(4, r), 0, 7); g.fill(); } } };
const bowl = (p: Pen) => { p.poly([[24, 90], [376, 90], [340, 220], [250, 262], [150, 262], [60, 220]], "#f4f0e8", 12); p.stroke([[52, 150], [348, 150]], 12, "#4a78b0"); p.ell(200, 90, 176, 40, "#fff0c4", 11); for (const [x, y] of [[130, 84], [190, 98], [250, 80], [290, 96]] as const) p.ell(x, y, 7, 5, "#a86a30", 0); p.stroke([[250, 90], [330, 10]], 24, INKC); p.stroke([[250, 90], [330, 10]], 12, "#c8d0d8"); };
const pillowD = (p: Pen) => { p.poly([[30, 50], [110, 36], [230, 40], [318, 30], [306, 110], [320, 190], [220, 180], [110, 190], [26, 180], [42, 110]], "#fbf6ea", 11); p.stroke([[60, 80], [96, 100]], 6, "#c8bca8"); p.stroke([[282, 150], [250, 132]], 6, "#c8bca8"); };
const railBit = (p: Pen) => { p.band([[20, 40], [580, 40]], "#5a3420", 30, 9, "round"); for (let i = 0; i < 6; i++) p.band([[60 + i * 96, 54], [60 + i * 96 + (i % 2 ? 14 : -10), 230 - (i % 3) * 40]], "#e8dcc0", 18, 7, "round"); };
void fxStars; void fxPuff; void bodySide; void stampMark; void thought; void BZ; void smooth; void lerp;

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < 1.0) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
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
      card(out, `sm${key}${seed}${a}`, 400, 300, smokeDraw(seed, a, c), [at[0] + dx * u, at[1] + rise * u, at[2] + dz * u], size * (0.5 + u), size * 0.75 * (0.5 + u), { soft: true }); }
  };
  /** a point facing the lens, dz metres nearer to it than the card at `at` (for hand props over a figure) */
  const near = (at: V3, dx: number, dy: number, dn: number): V3 => { const ex2 = cam.pos.x - at[0], ez = cam.pos.z - at[2], l = Math.hypot(ex2, ez) || 1; return [at[0] + cam.right.x * dx + (ex2 / l) * dn, at[1] + dy, at[2] + cam.right.z * dx + (ez / l) * dn]; };
  /** something on a character's head or in his hands: offsets in the card's own plane, dn toward the lens */
  const held = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, dx: number, dy: number, dn: number, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, near(at, dx, dy, dn), w, (w * ch) / cw, extra);
  /** a tool whose pixel (ax, ay) sits in the raised hand of a waving arm */
  const tool = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, wd: number, rot: number, ax: number, ay: number, hx = 0.4, hy = 1.28) => { const k = wd / cw, ox = (cw / 2 - ax) * k, oy = (ay - ch / 2) * k, cs = Math.cos(rot), sn = Math.sin(rot); held(key, cw, ch, draw, at, hx + ox * cs - oy * sn, hy + ox * sn + oy * cs, 0.12, wd, { rot }); };
  const breath = (at: V3, k = 0, sz = 0.3) => { const u = (((t * 0.7 + k) % 1) + 1) % 1, a = q(0.55 * (1 - u) * Math.min(1, u * 5), 8); card(out, `br${a}`, 400, 300, smokeDraw(2, a, "245,250,255"), [at[0] + cam.right.x * 0.22 * u, at[1] + 0.1 * u, at[2] + cam.right.z * 0.22 * u], sz * (0.4 + u), sz * 0.7 * (0.4 + u), { soft: true }); };
  /** quiet snowfall round the lens (fixed columns: each flake falls on its own line) */
  const FW = new THREE.Vector3(-cam.right.z, 0, cam.right.x).negate();
  const snowfall = (n: number) => { for (let k = 0; k < n; k++) { const d = 1.8 + 10 * hh(k, 41), sx = (hh(k, 42) - 0.5) * d * 1.1, y = 3.4 - (((hh(k, 43) * 6 + t * (0.6 + 0.5 * hh(k, 44))) % 6 + 6) % 6), sz = 0.03 + 0.03 * hh(k, 47); card(out, "flk", 32, 32, flake, [cam.pos.x + FW.x * d + cam.right.x * (sx + 0.25 * Math.sin(t * 1.1 + k)), cam.pos.y + y, cam.pos.z + FW.z * d + cam.right.z * (sx + 0.25 * Math.sin(t * 1.1 + k))], sz * (0.6 + 0.16 * d), sz * (0.6 + 0.16 * d), { soft: true }); } };
  const O3 = (x: number, y: number, z: number) => at3(s.set, x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
  const A = (i: number, v: number, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => P(i, CAD(v), `c${v}`, at, fo, extra);
  const mugIn = (at: V3, rot = 0.05, hx = 0.4, hy = 1.28) => tool("mug", 200, 220, mug, at, 0.3, rot, 150, 130, hx, hy);
  const run2 = (i: number, rate = 2.1) => q((((t * rate + hh(i, 3)) % 1) + 1) % 1, 24);
  const wall = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, at, w, (w * ch) / cw, { yaw: 0, ...extra });
  const bed = (key: string, o: Outfit, fo: FrontOpts, cover: string, at: V3, pull = 1, dim = 0.12) => { const f2 = { blink: lidAt(t, key.length + 3), ...fo }, d = q(dim, 50); wall(`bed${key}${fkey(f2)}${q(pull, 10)}${d}`, 900, 1100, bedDraw(o, f2, cover, q(pull, 10), d), [at[0], at[1] + 0.86, at[2]], 1.42); };
  const shards = (at: V3, t0: number, n: number, dir: V3, wd = false) => { const u = t - t0; if (u < 0 || u > 1.4) return; for (let k = 0; k < n; k++) card(out, `shd${k % 2}${wd}`, 96, 96, wd ? (p) => p.poly([[8, 40], [86, 30], [90, 52], [14, 58]], k % 2 ? "#e8dcc0" : "#8a5232", 7) : shard(k), [at[0] + (dir[0] + 2.6 * (hh(k, 61) - 0.5)) * u, at[1] + (dir[1] + 2.4 * hh(k, 62)) * u - 4.9 * u * u, at[2] + (dir[2] + 1.4 * hh(k, 63)) * u], 0.12 + 0.1 * hh(k, 64), 0.12 + 0.1 * hh(k, 64), { rot: k + 7 * u }); };
  const glowAt = (at: V3, w: number) => card(out, "gl", 400, 400, glowDraw, at, w, w, { soft: true });
  const notes = (n: number, at: V3, w: number) => { for (let k = 0; k < n; k++) { const u = (((t * 0.55 + k / n) % 1) + 1) % 1, z = 0.2 * Math.min(1, u * 5, (1 - u) * 4); card(out, `nt${k % 3}`, 150, 190, note(k), [at[0] + (hh(k, 71) - 0.5) * w + 0.12 * Math.sin(u * 7 + k), at[1] + 0.75 * u, at[2]], z * 0.8, z, { rot: 0.25 * Math.sin(u * 6 + k) }); } };
  const zeds = (at: V3) => { for (let k = 0; k < 3; k++) { const u = (((t * 0.45 + k / 3) % 1) + 1) % 1, z = 0.2 * Math.min(1, u * 4, (1 - u) * 5) * (0.5 + 0.6 * u); card(out, "zed", 160, 160, zed, [at[0] + 0.35 * u, at[1] + 0.6 * u, at[2]], z, z, { rot: -0.15 }); } };

  if ([2, 7, 9, 13, 28].includes(id)) { glowAt(Rm(0, 0.55, 0.45, -3.4), 1.6); card(out, `fr${PH(t, 2.4, 6)}`, 400, 400, fire(PH(t, 2.4, 6)), Rm(0, 0.55, 0.42, -3.5), 0.7, 0.7); }

  switch (id) {
    case 1: { // the charge down the corridor: sabre, musket, frying pan, a chair overhead
      const d = 2.0 * t; const z = (z0: number) => z0 + d;
      const a1 = Rm(2, 0.0, 0, z(-4.4)), a2 = Rm(2, -0.95, 0, z(-5.3)), a3 = Rm(2, 0.98, 0, z(-5.6)), a4 = Rm(2, 0.42, 0, z(-7.2)), a5 = Rm(2, -0.5, 0, z(-7.8));
      A(1, 2, a1, { mode: "march", phase: run2(1), expr: "laugh", wave: 0.5 + 0.4 * Math.sin(t * 9), headTilt: hs(1, 3, 8) }); tool("sab", 120, 580, sabre, a1, 0.2, -0.25 + 0.3 * Math.sin(t * 9), 62, 520, 0.42, 1.3);
      A(2, 1, a2, { mode: "march", phase: run2(2), expr: "angry", wave: 0.4 }); tool("mus", 120, 900, musket, a2, 0.18, 0.2 + 0.12 * Math.sin(t * 8), 60, 620, 0.4, 1.28);
      A(3, 3, a3, { mode: "march", phase: run2(3), expr: "grin", wave: 0.5 + 0.4 * Math.sin(t * 10) }); tool("pan", 300, 440, pan, a3, 0.4, 0.3 * Math.sin(t * 10), 150, 390, 0.42, 1.3);
      A(4, 4, a4, { mode: "march", phase: run2(4), expr: "laugh", wave: 0.6 }); mugIn(a4, 0.2 * Math.sin(t * 9)); A(5, 5, a5, { mode: "march", phase: run2(5), expr: "shock", wave: 0.6 }); veh("chair", "", [a5[0] + 0.1, 2.05 + 0.08 * Math.sin(t * 9), a5[2]], 0.6, { roll: 2.7 + 0.2 * Math.sin(t * 8) });
      for (let k = 0; k < 4; k++) { const u = ((t * 0.8 + k / 4) % 1), sd = k % 2 ? 1 : -1; card(out, "mug", 200, 220, mug, Rm(2, sd * (0.2 + 1.0 * u), 1.6 + 2.6 * u - 3.4 * u * u, -3 + 3.6 * u), 0.26, 0.29, { rot: sd * 9 * u }); }
      break;
    }
    case 2: { // the moustache of foam
      const u = clamp01((t - 2.15) / 0.35), at = Rm(0, 0, 0, -1.4); A(1, 3, at, stand(ex<Expr>(t, [0, "neutral"], [2.95, "smile"], [3.45, "proud"]), { wave: 0.3, headTilt: q(3 * Math.sin(t * 5), 4), tilt: q(2 * Math.sin(t * 3), 4) }), { blob: false });
      held("lip", 200, 80, foamLip, at, 0.0, 1.33, 0.05, 0.34); mugIn(at, 0.12 * Math.sin(t * 5), 0.4 - 0.1 * (1 - u), 1.28 + 0.12 * (1 - u)); notes(5, Rm(0, -0.1, 1.2, -2.1), 1.4); A(4, 0, Rm(0, -0.85, 0, -2.6), stand("laugh", { headTilt: hs(4, 5, 7), wave: 0.5 + 0.4 * Math.sin(t * 7) })); A(5, 5, Rm(0, 1.0, 0, -2.8), stand("grin", { headTilt: hs(5, 5, 6) })); break;
    }
    case 3: { // every window dances; then the front door bursts with eggnog
      WX.forEach((x, i) => WY.forEach((y, j) => { if ((i * 7 + j * 5) % 3 !== 0 || (j === 1 && i > 1 && i < 8)) wall(`sil${i * 4 + j & 3}${PH(t + i * 0.13 + j * 0.3, 1.8, 6)}`, 200, 300, sil(i * 4 + j & 3, PH(t + i * 0.13 + j * 0.3, 1.8, 6)), O3(x, y - 0.12, BZ + 0.22), 1.02); }));
      const b0 = TT.T_WAR + 0.02; for (let k = 0; k < 4; k++) { const u = (t - b0 - k * 0.12) / 0.95; if (u > 0 && u < 1) { const kk = q(u, 10); card(out, `crm${kk}`, 500, 500, cream(kk), O3((k % 3 - 1) * 1.1, 2.4 + 0.6 * (k % 2), BZ + 1.2 + 4 * u), 9, 9); } }
      for (const [k, x, y, v] of [[0, -3.5, 5.6, -2.2], [1, 3.5, 9.0, 1.6], [2, -7, 9.0, -1.2], [3, 3.5, 2.6, 2.6]] as const) { const u = (t - b0 + 0.22 - k * 0.1) / 1.5; if (u > 0 && u < 1.2) { const at = O3(x + v * u * 1.4, y + 2.2 * u - 6.4 * u * u, BZ + 0.5 + 5 * u); if (at[1] > 0.3) { if (k % 2) card(out, "plw", 350, 220, pillowD, at, 1.1, 0.7, { rot: 5 * u }); else veh("chair", "", at, 3 * u, { roll: 5 * u, pitch: 4 * u, s: 1.3 }); } } }
      snowfall(60); break;
    }
    case 4: { // hammering up the order
      const T = 0.42, u = ((t - 5.85) / T) % 1, k = u < 0.55 ? 0 : clamp01((u - 0.55) / 0.25), at = O3(1.6, 0, -12.6); P(1, THAYER, "thy", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_BAN, "angry"]), { prop: ["hammer", q(1 - k, 6)], headTilt: q(2 * Math.sin(t * 3), 4) })); wall("ntc0", 600, 720, notice(t > 6.4 ? 1 : 0, 0), O3(2.75, 1.72, BZ + 0.22), 1.12, { rot: 0.02 * Math.exp(-6 * u) }); breath(O3(1.5, 1.45, -12.3), 0.2); snowfall(26); break;
    }
    case 5: { // and one more strip
      const k = q(pop(t, TT.T_EVEN + 0.05), 12); wall(`ntc${k}`, 600, 720, notice(1, k), O3(2.75, 2.12, BZ + 0.22), 1.12); const e = ex<Expr>(t, [0, "nervous"], [TT.T_EVEN + 0.3, "shock"], [9.35, "cry"]);
      P(2, JEFF, "jeff", O3(2.42, -0.35, -11.9), stand(e, { headTilt: hs(1, 4, 3) }), { blob: false }); P(3, NEAT(1), "n1", O3(3.08, -0.32, -12.1), stand(ex<Expr>(t, [0, "neutral"], [TT.T_EVEN + 0.35, "sad"], [9.4, "teary"]), { headTilt: hs(2, 4, 3) }), { blob: false }); snowfall(22); break;
    }
    case 6: { // tiptoe through the snow with the jugs
      const v = 3.4 / ((358 - 301) / 30), x0 = -5.0 + v * (t - 301 / 30); for (const [i, dx, vv] of [[1, 0.72, 1], [2, -0.12, 2], [3, -0.96, 4]] as const) { const at = O3(x0 + dx, 0, -7.6 - 0.25 * (i % 2)); walker(i, { ...CAD(vv), boots: "#2a2430" }, `b${vv}`, at, 1, 0, i === 2 ? "nervous" : "whistle", 1.7); card(out, "jug", 200, 300, jug, [at[0] + 0.34, 0.86 + 0.04 * Math.sin(t * 11 + i), at[2] + 0.12], 0.44, 0.66, { rot: 0.06 * Math.sin(t * 11 + i) }); breath([at[0] + 0.25, 1.5, at[2] + 0.1], i * 0.3); }
      for (let k = 0; k < 9; k++) card(out, "ftp", 60, 40, (p) => p.ell(30, 20, 22, 11, "rgba(120,140,184,.75)", 0), O3(x0 - 1.4 - k * 0.42, 0.05, -7.6 + 0.12 * (k % 2)), 0.24, 0.13, { flat: true, soft: true }); snowfall(46); break;
    }
    case 7: { // jugs into the chest, lid down
      const c = Rm(0, 0.1, 0, -0.55), dn = glide01((t - TT.T_HID - 0.1) / 0.45), cl = glide01((t - 12.85) / 0.25); veh("chest", "", c); veh("lid", "", [c[0], 0.58, c[2] - 0.38], 0, { pitch: -1.75 * (1 - cl) + 0.1 * Math.exp(-10 * Math.max(0, t - 13.1)) * (t > 13.1 ? -1 : 0) });
      A(1, 1, Rm(0, 0.0, 0, -1.35), stand(ex<Expr>(t, [0, "nervous"], [13.0, "grin"]), { prop: "hold", headTilt: q(4 * Math.sin(t * 4), 4), tilt: q(3 * dn, 4) }), { blob: false }); if (cl < 0.95) { card(out, "jug", 200, 300, jug, [c[0] - 0.05, lerp(1.22, 0.36, dn), c[2] - 0.05], 0.44, 0.66); card(out, "jug", 200, 300, jug, [c[0] + 0.32, 0.4, c[2] - 0.12], 0.4, 0.6, { rot: 0.12 }); }
      A(3, 5, Rm(0, 0.72, 0, -2.2), stand(ex<Expr>(t, [0, "nervous"], [12.9, "smile"]), { facing: 1, look: 1, headTilt: hs(1, 7, 5) })); held("cdl" + PH(t, 3, 6), 200, 260, candle(PH(t, 3, 6)), Rm(0, 0.72, 0, -2.2), -0.02, 0.98, 0.14, 0.24); break;
    }
    case 8: { // awake, watching the clock
      const m = 716 + 4 * clamp01((t - 13.4) / 0.9); wall(`clk${q(m, 1)}`, 300, 430, clockD(q(m, 1)), Rm(0, -2.95, 2.35, -3.86), 0.62); card(out, "pnd", 80, 110, pendulum, Rm(0, -2.95 + 0.05 * Math.sin(t * 6.3), 2.0, -3.8), 0.15, 0.2, { yaw: 0, rot: 0.35 * Math.sin(t * 6.3) });
      const g2 = t > TT.T_MID; bed("a", CAD(3), stand(g2 ? "grin" : "neutral", { look: 1, facing: 1, headTilt: q(2 * Math.sin(t * 3), 4) }), "#5a7ab0", Rm(0, -3.72, 0, -3.3), g2 ? 0.55 : 0.95, 0.2); bed("bb", CAD(1), stand(g2 ? "laugh" : "nervous", { look: -1, facing: -1, headTilt: q(-2 * Math.sin(t * 3.4), 4) }), "#a85a50", Rm(0, -2.18, 0, -3.3), g2 ? 0.55 : 0.95, 0.2); break;
    }
    case 9: { // the party
      veh("bowltable", "", Rm(0, 0, 0, -0.9)); card(out, "bowl", 400, 280, bowl, Rm(0, 0.0, 1.05, -0.75), 0.72, 0.5); card(out, "jug", 200, 300, jug, Rm(0, 0.52, 1.04, -0.85), 0.3, 0.45);
      const sw = (k: number) => q(5 * Math.sin(t * 6 + k), 4), W = (k: number) => q(0.5 + 0.45 * Math.sin(t * 6 + k), 10);
      for (const [i, v, x, z] of [[1, 2, -0.5, -1.75], [2, 3, 0.45, -1.85], [3, 1, -0.98, -0.75], [4, 4, 0.98, -1.2]] as const) { const at = Rm(0, x, 0, z); A(i, v, at, stand(i % 2 ? "laugh" : "grin", { headTilt: sw(i), tilt: q(sw(i) * 0.6, 4), wave: W(i) })); mugIn(at, 0.25 * Math.sin(t * 6 + i)); }
      A(5, 5, Rm(0, -1.9, 0, -2.6), { mode: "dance", phase: q((t * 1.6) % 1, 16), expr: "laugh" }); notes(8, Rm(0, 0, 1.75, -2.2), 2.4);  break;
    }
    case 10: { // the singing comes down through the ceiling
      const wk = t > TT.T_WOKE + 0.1, sit = glide01((t - TT.T_WOKE - 0.25) / 0.25), sh2 = 0.02 * Math.sin(t * 24); bed("hitch", NIGHTY, stand(ex<Expr>(t, [0, "sleep"], [TT.T_WOKE + 0.1, "shock"], [17.4, "angry"]), { headTilt: q(wk ? 3 * Math.sin(t * 9) : 4, 4) }), "#4a5a94", Rm(1, 0 + (wk ? 0.004 * Math.sin(t * 30) : 0), 0.05 * sit, -3.3), 1 - 0.7 * sit, 0.08);
      card(out, "ncp", 400, 280, nightcap, Rm(1, 0.07 + sh2, 1.52 + 0.05 * sit + (wk ? 0.12 * Math.exp(-5 * (t - TT.T_WOKE)) : 0), -3.22), 0.66, 0.46, { yaw: 0 }); if (!wk) zeds(Rm(1, 0.35, 1.6, -3.1)); notes(6, Rm(1, 0.0, 1.95, -2.9), 1.5);
      if (wk) for (let k = 0; k < 7; k++) { const u = ((t * 1.1 + hh(k, 81)) % 1); card(out, "dst", 32, 32, (p) => p.ell(16, 16, 9, 9, "rgba(230,214,190,.8)", 0), Rm(1, (hh(k, 82) - 0.5) * 1.6, 3.1 - 2.2 * u * u, -2.8), 0.07, 0.07, { soft: true }); } break;
    }
    case 11: { // up the stairs with a candle
      const u = (t - 18.2) / 1.25, x = -1.1 + 2.3 * u, y = 0.2 * Math.max(0, (x + 2.2) / 0.36 + 0.6), at = Rm(3, x, y, -3.15); walker(1, HITCH, "hit", at, 1, 0, "angry", 1.8); card(out, `cdl${PH(t, 3, 6)}`, 200, 260, candle(PH(t, 3, 6)), [at[0] + 0.42, at[1] + 1.18, at[2] + 0.2], 0.3, 0.39); glowAt([at[0] + 0.42, at[1] + 1.4, at[2] - 0.2], 1.5); veh("rail", "", Rm(3, 0, 0, -2.42)); notes(4, Rm(3, 1.7, 3.0, -2.2), 1.2); break;
    }
    case 12: { // Jeff at full tilt
      const z = -9 + 6.5 * ((t - 583 / 30) / 2.4), at = Rm(2, 0.05, 0.05 * Math.abs(Math.sin(t * 13)), z); P(1, JEFF, "jeff", at, { mode: "march", phase: run2(1, 2.6), wave: q(0.5 + 0.45 * Math.sin(t * 13), 10), expr: ex<Expr>(t, [0, "nervous"], [20.8, "shock"], [21.3, "nervous"]), headTilt: q(4 * Math.sin(t * 13), 4), tilt: q(2 * Math.sin(t * 13), 4) }); for (let k = 0; k < 4; k++) { const u = (t * 2.2 + k / 4) % 1; card(out, `pf${q(1 - u, 5)}`, 400, 300, smokeDraw(k + 1, q(0.22 * (1 - u), 20), "230,214,190"), [at[0] + (k % 2 ? 0.3 : -0.3), 0.15 + 0.2 * u, at[2] - 0.5 - 0.9 * u], 0.5 + 0.4 * u, 0.4 + 0.3 * u, { soft: true }); } break;
    }
    case 13: { // the door flies open; the others are already staring the wrong way
      const o = t > TT.T_BURST, u = t - TT.T_BURST; if (!o) veh("door", "", Rm(0, 2.34, 0, -3.9)); else if (u < 0.1) veh("door", "", Rm(0, 2.34, 0, -3.86), -0.12); const e = glide01((u + 0.02) / 0.3); if (o) P(1, JEFF, "jeff", Rm(0, 2.85, 0, lerp(-3.85, -3.0, e)), { mode: "fall", expr: "shock", headTilt: q(5 * Math.sin(t * 11), 4), tilt: q(4 * Math.exp(-3 * u) * Math.sin(u * 14), 4) });
      for (const [i, v, x, z, l] of [[2, 1, 1.75, -1.3, -0.3], [3, 5, 3.15, -1.0, 0]] as const) { const at = Rm(0, x, 0, z); P(i, { ...CAD(v), back: true }, `cb${v}`, at, stand("neutral", { headTilt: q(2 * Math.sin(t * 3 + i) + l * 10, 4) }), { blob: false }); }
      if (u > 0 && u < 0.6) for (const x of [2.3, 3.4]) card(out, `ds${q(u / 0.6, 8)}`, 400, 300, smokeDraw(2, q(0.7 * (1 - u / 0.6), 10), "230,214,190"), Rm(0, x, 0.5 + u, -3.5), 0.8 + u, 0.7 + u, { soft: true }); break;
    }
    case 14: { // put away the grog
      const at = Rm(0, 2.85, 0, -3.1), sh2 = t > TT.T_PUT && t < 26.3; P(1, JEFF, "jeff", at, { mode: t > TT.T_OLD - 0.05 ? "stand" : "fall", expr: ex<Expr>(t, [0, "shock"], [24.85, "nervous"], [TT.T_OLD, "shock"]), headTilt: q((sh2 ? 5 : 1) * Math.sin(t * 9), 4), wave: t > TT.T_OLD - 0.05 ? 0.5 + 0.4 * Math.sin(t * 12) : undefined }, { blob: false }); break;
    }
    case 15: case 16: { // and there he is
      const turn = t > TT.T_ALR + 0.45, jx = 2.6, hx = 1.9, pt = id === 16; P(1, JEFF, "jeff", Rm(0, jx, 0, -3.1), stand(ex<Expr>(t, [0, "relief"], [TT.T_ALR + 0.45, "shock"], [28.6, "nervous"], [TT.T_BED, "sad"]), { look: turn ? -1 : 0, facing: turn ? -1 : 0, headTilt: q(pt && t > 29.6 ? 6 : 3 * Math.sin(t * (turn ? 12 : 3)), 4) }));
      const e = ex<Expr>(t, [0, "stern"], [TT.T_ORD, "angry"], [TT.T_BED, "stern"]); P(2, HITCH, "hit", Rm(0, hx - 0.06, 0, -3.05), stand(e, pt && t > TT.T_ORD - 0.05 ? { prop: "point", facing: 1, look: 1, headTilt: q(3 * Math.sin(t * 8), 4) } : { prop: pt ? undefined : "hold", facing: id === 15 && t > 27.6 ? 1 : 0, headTilt: q(id === 15 && t > 28.1 ? 4 : 0, 4) })); if (!pt) { held(`cdl${PH(t, 3, 6)}`, 200, 260, candle(PH(t, 3, 6)), Rm(0, hx - 0.06, 0, -3.05), -0.02, 1.0, 0.14, 0.26); } break;
    }
    case 17: { // out like a light
      bed("jeff", JEFF, stand(t < 30.75 ? "smile_closed" : "sleep", { headTilt: q(4 + 1.5 * Math.sin(t * 2.4), 4) }), "#5a7ab0", Rm(0, -3.7, 0.008 * Math.sin(t * 2.4), -3.3), 1, 0.14); if (t > 30.8) zeds(Rm(0, -3.42, 1.75, -3.1)); bed("emp", CAD(1), stand("neutral", { noArms: true }), "#a85a50", Rm(0, -2.18, 0, -3.3), 1, 0.2); break;
    }
    case 18: { // the others
      for (const [i, v, x, z, e, k] of [[1, 2, 0.0, -1.3, "grin", "sab"], [2, 4, -0.9, -2.0, "laugh", "mug"], [3, 1, 0.9, -2.1, "angry", "mus"], [4, 5, -0.35, -3.2, "grin", "pan"], [5, 3, 0.45, -3.6, "laugh", "mug"]] as const) { const at = Rm(2, x, 0, z + 0.8 * (t - 31.7)); A(i, v, at, { mode: "march", phase: run2(i, 1.3), expr: e, wave: q(0.5 + 0.4 * Math.sin(t * 7 + i), 10), headTilt: hs(i, 4, 6) }); const r = 0.18 * Math.sin(t * 7 + i); if (k === "sab") tool("sab", 120, 580, sabre, at, 0.2, r - 0.15, 62, 520, 0.42, 1.3); else if (k === "mus") tool("mus", 120, 900, musket, at, 0.18, r + 0.1, 60, 620, 0.42, 1.28); else if (k === "pan") tool("pan", 300, 440, pan, at, 0.4, r, 150, 390, 0.42, 1.3); else mugIn(at, r); }
      break;
    }
    case 19: { // send for the commandant
      const go2 = t > 34.35, at = Rm(3, -1.85, 0, -0.7); P(1, HITCH, "hit", at, stand(ex<Expr>(t, [0, "angry"], [34.3, "stern"]), { prop: "point", facing: 1, look: 1, headTilt: q(4 * Math.sin(t * 10), 4) })); const x = -0.95 + (go2 ? 1.9 * (t - 34.35) : 0), b2 = Rm(3, x, 0, -0.75); if (go2) walker(2, NEAT(2), "n2", b2, 1, 0, "nervous", 2.4); else P(2, NEAT(2), "n2", b2, stand("nervous", { prop: "salute", facing: -1, look: -1, headTilt: q(2 * Math.sin(t * 14), 4) })); veh("rail", "", Rm(3, 0, 0, -2.42)); notes(3, Rm(3, 0.2, 2.3, -2.2), 1.0); break;
    }
    case 20: { P(1, HITCH, "hit", Rm(3, -1.75, 0, -0.6), stand(ex<Expr>(t, [0, "stern"], [TT.T_COM - 0.05, "shock"], [35.9, "stern"]), { prop: "point", facing: 1, look: 1, headTilt: q(t > TT.T_COM && t < 35.8 ? -5 : 1.5 * Math.sin(t * 4), 4), tilt: q(t > TT.T_COM && t < 35.8 ? 3 : 0, 4) }), { blob: false }); veh("rail", "", Rm(3, 0, 0, -2.42)); break; }
    case 21: { // what did he say?
      const b0 = TT.T_BOMB; for (const [i, v, x, e] of [[1, 2, -0.38, 0], [2, 3, 0.36, 1]] as const) { const at = Rm(2, x, 0, -1.2 - 0.1 * i); A(i, v, at, stand(ex<Expr>(t, [0, e ? "dazed" : "grin"], [37.3, e ? "dazed" : "neutral"], [b0 + 0.05, "shock"]), { headTilt: q((t > b0 ? 2 : 7) * Math.sin(t * (t > b0 ? 16 : 3.2) + i), 4), tilt: q((t > b0 ? 0 : 5) * Math.sin(t * 2.6 + i * 2), 4), wave: 0.2 }), { blob: false }); mugIn(at, 0.2 * Math.sin(t * 3 + i)); }
      const k = pop(t, b0 - 0.02); if (k > 0) { const ph = PH(t, 1.5, 6); card(out, `gth${ph}`, 640, 560, gunThought(ph), Rm(2, 0.02, 2.28, -1.0), 1.05 * k, 0.92 * k); } break;
    }
    case 22: { // cannons in the snow (all in their heads)
      const fz = t - TT.T_ART - 0.1; for (const [i, x, z, d] of [[0, -0.6, -1.8, 0], [1, 2.4, -5.2, 0.18], [2, -3.8, -6.4, 0.34]] as const) { const v = 2.2 * Math.max(0, TT.T_ART - 0.1 - t), rc = fz - d > 0 ? 0.55 * Math.exp(-3 * (fz - d)) * Math.min(1, (fz - d) * 12) : 0; const at = O3(x, 0, z - v - rc); veh("cannon", "", at, -0.12 * (i - 1)); for (const sd of [-1, 1]) P(i * 2 + (sd > 0 ? 1 : 0), GUNNER(i + (sd > 0 ? 1 : 0)), `g${i + (sd > 0 ? 1 : 0)}`, O3(x + sd * 1.05, 0, z - v - 0.4), v > 0.05 ? { mode: "march", phase: run2(i + sd, 1.7), expr: "angry" } : stand("angry", { wave: sd > 0 ? 0.5 : undefined, headTilt: hs(i, 3, 9) }));
        const u = (fz - d) / 0.7; if (u > 0 && u < 1) { const k = q(u, 10); card(out, `bl${k}`, 500, 500, blast(k), O3(x - 0.12 * (i - 1), 1.15, z + 2.1), 2.6, 2.6); } if (fz - d > 0.25) smoke(`g${i}`, O3(x, 1.1, z + 2.0), 4, 1.3, 1.6, 1.3, 0.5, 1.0, "236,226,220", 0.7); }
      snowfall(40); break;
    }
    case 23: { // the barricade
      veh("barricade", "", Rm(2, 0.0, 0, -0.55)); for (const [i, v, x, z, e, k] of [[1, 1, 0.0, -1.35, "stern", "mus"], [2, 2, -0.9, -1.5, "angry", "sab"], [3, 3, 0.95, -1.7, "nervous", "pan"], [4, 4, -0.42, -2.6, "angry", "mus"], [5, 5, 0.5, -2.8, "shock", "sab"]] as const) { const up = glide01((t - 41.0 - i * 0.12) / 0.3), at = Rm(2, x, -0.5 * (1 - up), z); A(i, v, at, stand(e, { wave: q(0.3 + 0.12 * Math.sin(t * 9 + i), 10), look: q(Math.sin(t * 2.2 + i), 2), facing: Math.sin(t * 2.2 + i) > 0.4 ? 1 : Math.sin(t * 2.2 + i) < -0.4 ? -1 : 0, headTilt: hs(i, 3, 5) }), { blob: false }); const r = 0.08 * Math.sin(t * 9 + i); if (k === "sab") tool("sab", 120, 580, sabre, at, 0.2, r - 0.2, 62, 520, 0.42, 1.3); else if (k === "mus") tool("mus", 120, 900, musket, at, 0.18, r, 60, 620, 0.42, 1.28); else tool("pan", 300, 440, pan, at, 0.4, r, 150, 390, 0.42, 1.3); }
      break;
    }
    case 24: { // nobody out there but a cat
      card(out, `cat${PH(t, 0.8, 10)}${t > 43.7 && t < 43.85}`, 360, 370, cat(PH(t, 0.8, 10), t > 43.7 && t < 43.85), O3(0.55, 0.42, -3.6), 0.84, 0.86); blob(out, ...O3(0.5, 0.02, -3.6), 1.1);
      for (const [i, j, v] of [[4, 0, 2], [5, 0, 3], [4, 1, 1], [5, 1, 4]] as const) { const sd = Math.sin(t * 3 + i + j); wall(`w${i}${j}${sd > 0}`, 600, 840, winDraw(CAD(v), stand("nervous", { look: sd > 0 ? 1 : -1, facing: sd > 0 ? 1 : -1 }), false), O3(WX[i], WY[j] - 0.12, BZ + 0.24), 1.5); } snowfall(50); break;
    }
    case 25: { // smash
      const sm = t > TT.T_SMASH, u = t - TT.T_SMASH, fo = stand(sm ? "laugh" : "angry", { wave: q(0.5 + 0.4 * Math.sin(t * 9), 6), headTilt: q(3 * Math.sin(t * 7), 2) }); wall(`wb${sm}${fkey(fo)}`, 600, 840, winDraw(CAD(1), fo, sm), O3(-7, 5.52, BZ + 0.24), 1.62); for (const [i, v] of [[2, 4], [4, 2]] as const) wall(`wc${i}${PH(t + i, 1.5, 4) > 0.5}`, 600, 840, winDraw(CAD(v), stand("laugh", { headTilt: PH(t + i, 1.5, 4) > 0.5 ? 4 : -4, wave: PH(t + i, 1.5, 4) > 0.5 ? 0.9 : 0.1 }), t > 45.0 + 0.2 * i * 0.3), O3(WX[i], 5.48, BZ + 0.24), 1.5);
      if (sm) { const at = O3(-7 + 1.0 * u, 5.7 + 2.0 * u - 4.9 * u * u, BZ + 0.5 + 3.4 * u); if (at[1] > 0.3) veh("chair", "", at, 2 + 3 * u, { roll: 4 * u, pitch: 5 * u }); } shards(O3(-7, 5.7, BZ + 0.6), TT.T_SMASH, 22, [0, 0.4, 2.2]); snowfall(36); break;
    }
    case 26: { // rip
      const r0 = TT.T_RIP + 0.28, u = t - r0, off = u > 0; const pull = off ? 0 : 0.03 * Math.sin(t * 26); const k = clamp01(u / 0.5); veh("rail", "", Rm(3, 0.0 + pull + (off ? -0.25 * k : 0), off ? 0.35 * Math.sin(Math.min(1, u * 1.6) * 3.14) + 0.1 : 0, -2.42 + (off ? 0.95 * k : 0)), 0, { roll: off ? -0.3 * k + 0.02 * Math.sin(t * 10) : pull * 0.4 });
      const e1 = ex<Expr>(t, [0, "angry"], [r0, "shock"], [46.7, "laugh"]); A(1, 2, Rm(3, -0.8 + (off ? -0.08 * k : 0), 0, -1.3 + 0.3 * k), stand(e1, { mode: off ? "dance" : "stand", phase: q((t * 1.5) % 1, 12), wave: off ? 1 : 0.2, tilt: q(off ? 3 * Math.sin(t * 6) : -6 + 3 * Math.sin(t * 24), 4) } as FrontOpts)); A(2, 3, Rm(3, 0.75 + (off ? 0.08 * k : 0), 0, -1.2 + 0.3 * k), stand(e1, { mode: off ? "dance" : "stand", phase: q((t * 1.5 + 0.5) % 1, 12), wave: off ? 1 : 0.2, tilt: q(off ? -3 * Math.sin(t * 6) : 6 - 3 * Math.sin(t * 24), 4) } as FrontOpts));
      const sl = clamp01((t - 45.85) / 1.9), sx = 2.3 - 3.7 * sl; A(3, 5, Rm(3, sx, 0.2 * Math.max(0, (sx + 2.2) / 0.36) + 0.1, -3.2), { mode: "sit", expr: "laugh", headTilt: hs(1, 6, 9) }, { blob: false }); shards(Rm(3, 0.2, 1.4, -2.2), r0, 14, [0, 0.8, 1.2], true); break;
    }
    case 27: { // shoulder to the door
      const p0 = t - TT.T_FORCE, hit = p0 > 0 ? Math.exp(-7 * (p0 % 0.42)) : 0; veh("door", "", Rm(2, -1.77, 0, -2.04), Math.PI / 2 + 0.03 * hit); const x = -0.98 + 0.22 * (1 - hit) * (0.5 + 0.5 * Math.cos((p0 / 0.42) * 6.283)); const at = Rm(2, x, 0, -2.3); if (t < 48.45) P(1, HITCH, "hit", Rm(2, -0.75, 0, -2.3), stand("angry", { facing: -1, look: -1, wave: q(0.3 + 0.3 * Math.sin(t * 16), 8) })); else { out.places.push(person(cam, { i: 1, o: HITCH, okey: "hit" }, at[0], at[1], at[2], { side: true, mirror: true }, {}, { mode: "push", expr: "angry", blink: 0, phase: q((t * 1.4) % 1, 12) }, 1)); blob(out, at[0], 0, at[2]); }
      if (hit > 0.3) for (let k = 0; k < 4; k++) card(out, "dst", 32, 32, (p) => p.ell(16, 16, 9, 9, "rgba(230,214,190,.8)", 0), Rm(2, -1.6 + 0.4 * (1 - hit), 2.4 - 0.5 * k - (1 - hit) * 0.6, -2.1), 0.08, 0.08, { soft: true }); break;
    }
    case 28: { // the shot
      const at = Rm(0, -0.3, 0, -1.2), sh2 = t > TT.T_SHOT + 0.02, u = t - TT.T_SHOT - 0.02, rc = sh2 ? Math.exp(-6 * u) : 0; A(1, 1, at, stand(ex<Expr>(t, [0, "dazed"], [TT.T_SHOT, "shock"]), { prop: "point", facing: 1, look: 1, tilt: q(-7 * rc + 3 * Math.sin(t * 5), 4), headTilt: q(4 * Math.sin(t * 4), 4) }), { blob: false });
      held("pst", 420, 200, pistol, at, 0.7 - 0.12 * rc, 1.2 + 0.1 * rc + 0.02 * Math.sin(t * 9), 0.14, 0.52, { rot: 0.45 * rc + 0.05 * Math.sin(t * 6) }); if (u > 0 && u < 0.35) { const k = q(u / 0.35, 8); held(`bl${k}`, 500, 500, blast(k), at, 1.05, 1.32, 0.2, 0.95); } if (u > 0.1) smoke("ps", near(at, 0.95, 1.32, 0.25), 4, 0.9, 0.6, 0.5, 0.2, 0.1, "226,218,214", 0.7);
      for (const [i, v, x, z] of [[2, 5, -1.05, -2.6]] as const) A(i, v, Rm(0, x, 0, z), { mode: sh2 ? "fall" : "stand", expr: sh2 ? "shock" : "nervous", headTilt: hs(i, 4, sh2 ? 18 : 5) }); break;
    }
    case 29: { // missed
      veh("door", "hole", Rm(2, -1.77, 0, -2.04), Math.PI / 2); const at = Rm(2, -1.0, 0, -2.84); P(1, HITCH, "hit", at, stand(ex<Expr>(t, [0, "shock"], [51.95, "angry"]), { look: -1, facing: -1, headTilt: q(-3 + 3 * Math.sin(t * 15) * Math.exp(-2 * (t - 51.17)), 4), tilt: 4 }), { blob: false }); card(out, "hol", 160, 160, hole, Rm(2, -1.62, 1.62, -2.38), 0.34, 0.34, { yaw: Math.PI / 2 }); smoke("hl", Rm(2, -1.5, 1.68, -2.36), 4, 1.1, 0.42, 0.6, 0.15, 0.1, "226,218,214", 0.8); break;
    }
    case 30: { // reveille
      const at = O3(-1.9, 0, -8), b = Math.max(0, Math.sin(t * 34)); P(1, DRUMMER, "drm", at, stand("proud", { noArms: false, prop: "hold", headTilt: q(3 * Math.sin(t * 8.5), 4), lift: 0 })); held("drum", 260, 240, fxDrum, at, 0, 0.6, 0.12, 0.62); for (const sd of [-1, 1]) { const kk = sd > 0 ? b : 1 - b; held("stk", 110, 200, stick, at, sd * 0.2, 0.8 + 0.07 * kk, 0.2, 0.14, { rot: sd * (0.5 + 0.35 * kk) + (sd > 0 ? 0.3 : 0.6) }); } breath(O3(-1.8, 1.05, -7.8), 0); flyers(O3(0, 0, 0)[0] - 3, 11, O3(0, 0, -20)[2], 3, 8, "#3a3440", 1.4); break;
    }
    case 31: { // out they stumbled
      const w = (i: number, d: number) => clamp01((t - 53.75 - d) / 2.6); for (const [i, v, d, x1, z1, e] of [[1, 2, 0, -0.35, -8.2, "dazed"], [2, 1, 0.45, 0.65, -8.2, "angry"], [3, 5, 0.9, -0.7, -9.9, "tired"], [4, 4, 1.35, 0.5, -11.0, "dazed"]] as const) { const u = w(i, d); if (u <= 0) continue; const z = lerp(-13.5, z1, u), y = z < -13.1 ? 0.32 : z < -12.55 ? 0.16 : 0.03, at = O3(x1 * u + 0.18 * Math.sin(t * 3 + i * 2), y, z); A(i, v, at, { mode: u < 1 ? "stroll" : "stand", phase: run2(i, 0.9), expr: e, tilt: q(7 * Math.sin(t * 2.6 + i * 1.9), 4), headTilt: q(8 * Math.sin(t * 2.1 + i), 4), wave: i === 2 ? q(0.5 + 0.4 * Math.sin(t * 9), 8) : undefined }); if (i === 1) { mugIn(at, 0.3); } if (e === "dazed") for (let k = 0; k < 3; k++) { const a = t * 4 + k * 2.1; card(out, "str", 64, 64, (p) => { const P5: P2[] = []; for (let m = 0; m < 10; m++) { const r = m % 2 ? 12 : 28, b2 = (m * Math.PI) / 5 - 1.57; P5.push([32 + r * Math.cos(b2), 32 + r * Math.sin(b2)]); } p.poly(P5, "#ffd84a", 5); }, near(at, 0.34 * Math.cos(a), 2.02 + 0.05 * Math.sin(a), 0.2 * Math.sin(a)), 0.13, 0.13); } breath([at[0] + 0.15, at[1] + 1.4, at[2] + 0.2], i * 0.3, 0.26); }
      break;
    }
    case 32: { // the court
      const g3 = (t - 57.98) % 0.5; for (const [i, o, k, x] of [[1, THAYER, "thy", 0], [2, HITCH, "hit", -1.0], [3, { ...THAYER, hat: "hair", hair: "#d8d4cc", sash: undefined, moustache: "#d8d4cc" } as Outfit, "jdg", 1.0]] as const) P(i, o, k, Rm(4, x, 0, -2.65), stand(i === 1 ? "angry" : "stern", { prop: i === 1 ? (g3 > 0 && g3 < 0.18 ? "gavelDown" : "gavelUp") : undefined, headTilt: q(2 * Math.sin(t * 3 + i), 4) }), { blob: false });
      for (const [i, v, x, z] of [[4, 1, -0.72, 1.0], [5, 4, 0.0, 0.85], [6, 3, 0.74, 1.05]] as const) P(i, { ...CAD(v), jacket: GRAY, back: true }, `cb${v}g`, Rm(4, x, 0, z), stand("neutral", { headTilt: q(5 + 1.5 * Math.sin(t * 2 + i), 4) })); break;
    }
    case 33: { // out of the gate
      veh("gate", "", O3(12.05, 0, 0), -1.35); veh("gate", "", O3(14.55, 0, 0), Math.PI + 1.35); for (let i = 0; i < 6; i++) { const z = 1.2 - 1.35 * i + 1.5 * (t - 58.9) + 0.9, x = 13.3 + (i % 2 ? 0.48 : -0.45), at = O3(x, 0, z); A(i, [0, 1, 3, 4, 6, 7][i], at, { mode: "march", phase: run2(i, 1.2), expr: (["sad", "cry", "teary", "angry", "sad", "sad"] as Expr[])[i], prop: i % 2 ? "sack" : undefined, headTilt: q(6 + 2 * Math.sin(t * 5 + i), 4) }); if (i < 4) breath([at[0], 1.45, at[2] + 0.2], i * 0.21); } snowfall(30); break;
    }
    case 34: { // well rested
      const at = O3(0.1, 0.03, -9.2), y = t > 61.6; P(1, { ...JEFF, belt: undefined }, "jeff", at, stand(ex<Expr>(t, [0, "yawn"], [61.05, "smile"], [62.3, "proud"]), { mode: !y ? "fall" : "stand", prop: y ? "salute" : undefined, headTilt: q(y ? 2 * Math.sin(t * 3) : 5 * Math.sin(t * 2.5), 4) } as FrontOpts)); if (y) held("plw", 350, 220, pillowD, at, -0.36, 0.82, 0.1, 0.62, { rot: 1.35 }); breath([at[0] + 0.1, 1.5, at[2] + 0.2]); for (const [x, z, r] of [[-1.5, -10.6, 0.4], [1.5, -10.2, -0.5], [-0.95, -8.2, 1.4], [1.15, -8.4, 0.2]] as const) { card(out, "mug", 200, 220, mug, O3(x, 0.14, z), 0.26, 0.29, { rot: 1.5 + r }); } snowfall(26); break;
    }
    case 35: { // a speech from the steps
      P(1, { ...DAVIS, beard: undefined, back: true }, "davb", O3(0.2, 1.2, -4.7), stand("neutral", { wave: q(0.5 + 0.4 * Math.sin(t * 4), 10), headTilt: q(3 * Math.sin(t * 3), 4) })); for (let i = 0; i < 26; i++) { const r = Math.floor(i / 6), x = -3.2 + (i % 6) * 1.25 + (r % 2) * 0.6 + 0.25 * hh(i, 5), z = 0.9 + r * 1.35 + 0.4 * hh(i, 6), up = i % 3 === 0; P(20 + i, FOLK(i % 12), `f${i % 12}`, O3(x, 0.02 + 0.05 * Math.abs(Math.sin(t * 5 + i)), z), stand((["grin", "laugh", "proud", "smile"] as Expr[])[i % 4], { wave: up ? q(0.5 + 0.45 * Math.sin(t * 6 + i), 6) : undefined, headTilt: q(3 * Math.sin(t * 3 + i), 1) })); }
      flyers(O3(0, 0, 0)[0], 11, O3(0, 0, 24)[2], 4, 9, "#4a3a4a", 1.6); break;
    }
    case 36: { // the grown-up Jeff, and what he remembers
      const at = O3(0.0, 1.2, -4); P(1, DAVIS, "dav", at, stand(ex<Expr>(t, [0, "stern"], [68.9, "neutral"], [69.7, "smile_closed"]), { headTilt: q(2 * Math.sin(t * 2), 4) })); const k = pop(t, TT.T_NAME + 0.3) * (1 + 0.02 * Math.sin(t * 3)); if (k > 0) card(out, "bth", 640, 600, bedThought, near(at, 0.3, 2.42, 0.1), 0.86 * k, 0.81 * k); break;
    }
    case 37: { // the general points him to bed again; then he finds the mug
      const at = Rm(5, 0.12, 0, -1.65), pt = t > TT.T_SIDE - 0.05 && t < 74.75, sip = t > 75.0, lk = t > TT.T_HITCH + 0.35; P(1, GENERAL, "gen", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_HITCH + 0.35, "stern"], [TT.T_SIDE, "angry"], [74.75, "neutral"], [75.6, "smile"], [76.2, "proud"]), { prop: pt ? "point" : undefined, wave: sip ? 0.25 : undefined, headTilt: q(lk ? 2.5 * Math.sin(t * 3) : 5, 4) }), { blob: false });
      const raise = glide01((t - 75.0) / 0.3); if (!sip) card(out, "mug", 200, 220, mug, Rm(5, 0.52, 1.0, -0.6), 0.25, 0.275); else mugIn(at, 0.06 * Math.sin(t * 4), 0.4, 1.28 - 0.3 * (1 - raise)); if (t > 75.6) held("lip", 200, 80, foamLip, at, 0.0, 1.33, 0.07, 0.3); glowAt(Rm(5, 0.95, 2.3, -1.8), 1.5); break;
    }
  }
  return out;
};
