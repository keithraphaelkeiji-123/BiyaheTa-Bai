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
import { trousers, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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
const { Rm, at3, HF, PORCH, HB, CZ, STAND } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#f2cda6", "#e8b88e"];
/** Thomas Meacham: straw hat, copper beard, green waistcoat */
const MEA: Outfit = { jacket: "#3f8a5a", pants: "#c8a878", boots: "#5a3a28", hat: "fedora", cap: "#f0d070", hair: "#b8622c", beard: "#b8622c", buttons: "#f4e6c4", skin: SK[1] };
/** Andrew Jackson: a black coat and a tall brush of white hair */
const JACK: Outfit = { jacket: "#33304a", pants: "#4a4660", boots: "#1e1a22", hat: "jackson", hair: "#f6f4f2", buttons: "#f0c040", skin: "#f0cda6" };
/** Martin Van Buren: bald, stout, a cloud of side whiskers, a plum coat */
const VB: Outfit = { jacket: "#7a4a8a", pants: "#e0d0b0", boots: "#2a2230", hat: "vanb", hair: "#f4dcb4", buttons: "#f0c040", skin: "#f7d2b4", build: "stout" };
const MAID = (v: number): Outfit => ({ jacket: ["#5a8ab4", "#6a9a7a", "#b47a9a"][v % 3], pants: "#4a4a5c", boots: "#2a2220", dress: ["#4a78a0", "#588868", "#a06888"][v % 3], hat: "mobcap", cap: "#f4f0e6", hair: ["#8a5a34", "#3a2a22", "#d8a050"][v % 3], buttons: "#fffaf0", skin: SK[v % 4] });
const HAND = (v: number): Outfit => ({ jacket: ["#d8763a", "#4a86b0", "#c8a040", "#9a5a8a", "#5a9a5a"][v % 5], pants: ["#6a5a4a", "#4a4a60"][v % 2], boots: "#2a2220", hat: v % 2 ? "fedora" : "cap", cap: ["#e8c868", "#6a5a4a", "#e0b850"][v % 3], hair: ["#6a4028", "#2c2028", "#c88a4a"][v % 3], beard: v % 3 === 1 ? "#6a4028" : undefined, buttons: "#f0e0b0", skin: SK[v % 4], build: v % 4 === 1 ? "stout" : "adult" });
const FOOT = (v: number): Outfit => ({ jacket: "#3a5a94", pants: "#f0e6d0", boots: "#1e1a22", hat: "hair", hair: ["#4a3020", "#c88a4a", "#2c2028"][v % 3], buttons: "#f0c040", sash: undefined, skin: SK[v % 4] });
const GUN: Outfit = { jacket: "#2c4a88", pants: "#e8e0d0", boots: "#1e1a22", hat: "shako", cap: "#24305a", hair: "#4a3020", moustache: "#4a3020", buttons: "#f0c040", skin: SK[2] };
const FC = ["#d86a4a", "#4a8a9c", "#e0a840", "#6a9a58", "#b05a88", "#7a6ab4", "#c84a4a", "#3f7f6a"];
const FOLK = (v: number): Outfit => v % 3 === 1 ? { jacket: FC[(v * 3) % 8], pants: "#4a4a5c", boots: "#2a2220", dress: FC[(v * 5 + 2) % 8], hat: v % 2 ? "bonnet" : "mobcap", cap: FC[(v + 4) % 8], hair: ["#8a5a34", "#3a2a22", "#d8a050"][v % 3], skin: SK[v % 4] }
  : { jacket: FC[(v * 3 + 1) % 8], pants: ["#d8ccb0", "#4a4a5c", "#7a5a44"][v % 3], boots: "#2a2220", hat: ["tophat", "tophat", "fedora", "cap", "tricorne"][v % 5], cap: ["#4a3a44", "#3a3448", "#7a5a40"][v % 3], hair: ["#6a4028", "#2c2028", "#c88a4a", "#b8a890"][v % 4], moustache: v % 4 === 0 ? "#4a3020" : undefined, beard: v % 5 === 2 ? "#8a5a34" : undefined, buttons: "#f0e0b0", skin: SK[v % 4], build: v % 4 === 3 ? "stout" : "adult" };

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
const chain = (p: Pen) => { for (const [w, c] of [[30, INKC], [16, "#ffd04a"]] as const) p.stroke([[24, 14], [44, 90], [110, 150], [180, 168], [250, 150], [316, 90], [336, 14]], w, c); for (const [x, y] of [[44, 90], [110, 150], [250, 150], [316, 90]] as const) p.ell(x, y, 19, 19, "#ffe28a", 8); p.ell(180, 206, 40, 42, "#ffd04a", 10); p.ell(180, 206, 18, 19, "#d03a3c", 5); };
const barrel = (p: Pen) => { p.poly([[70, 20], [250, 20], [300, 180], [250, 350], [70, 350], [20, 180]], "#b8743c", 13); for (const x of [120, 160, 204]) p.stroke([[x, 26], [160 + (x - 160) * 1.4, 180], [x, 344]], 6, "#7a4424"); for (const y of [80, 286]) { p.stroke([[42, y], [278, y]], 34, INKC); p.stroke([[42, y], [278, y]], 20, "#8a94a4"); } };
const cup = (p: Pen) => { p.arc(196, 84, 34, 32, -90, 90, 24, INKC); p.arc(196, 84, 34, 32, -90, 90, 10, "#fffaf0"); p.poly([[40, 40], [200, 40], [180, 130], [140, 150], [100, 150], [60, 130]], "#fffaf0", 11); p.stroke([[52, 78], [190, 78]], 12, "#4a8ac8"); p.ell(120, 158, 106, 18, "#fffaf0", 10); };
const bar = (p: Pen) => { p.poly([[10, 20], [1190, 20], [1190, 110], [10, 110]], "#fffaf0", 14); p.clip([[10, 20], [1190, 20], [1190, 110], [10, 110]], () => { for (let i = 0; i < 9; i++) p.poly([[i * 150, 0], [i * 150 + 74, 0], [i * 150 + 34, 130], [i * 150 - 40, 130]], "#d03a3c", 0); }); p.poly([[10, 20], [1190, 20], [1190, 110], [10, 110]], null, 14); };
const spark4 = (p: Pen) => p.poly([[80, 8], [96, 64], [152, 80], [96, 96], [80, 152], [64, 96], [8, 80], [64, 64]], "#fff0a0", 7);
const rays = (w: number) => (p: Pen) => { const g = p.g; g.save(); g.translate(300, 300); g.rotate(w * 0.5236 * 2); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = "rgba(255,206,110,.4)"; g.beginPath(); g.moveTo(-6, 0); g.lineTo(-44, -290); g.lineTo(44, -290); g.lineTo(6, 0); g.fill(); } g.restore(); };
const cow = (ph: number, blink: boolean) => (p: Pen) => { const j = 10 * Math.sin(ph * 6.283); for (const x of [380, 470, 760, 850]) { p.poly([[x - 30, 500], [x + 34, 500], [x + 26, 780], [x - 24, 780]], x % 100 ? "#f4efe6" : "#ddd4c8", 12); p.poly([[x - 25, 744], [x + 27, 744], [x + 27, 784], [x - 26, 784]], "#4a3a40", 8); } p.stroke([[912, 260], [962, 330], [950 + j, 470]], 24, INKC); p.stroke([[912, 260], [962, 330], [950 + j, 470]], 11, "#f4efe6"); p.ell(950 + j, 486, 20, 30, "#4a3a40", 8); p.poly([[300, 480], [290, 320], [380, 224], [600, 206], [840, 214], [918, 270], [934, 440], [890, 570], [700, 600], [420, 590]], "#f4efe6", 14); p.poly([[470, 290], [560, 240], [650, 290], [620, 400], [510, 410]], "#4a3a40", 0); p.poly([[740, 380], [830, 330], [890, 400], [850, 520], [760, 500]], "#4a3a40", 0); p.poly([[70, 210], [16, 170], [30, 240], [90, 260]], "#d8a8a0", 11); p.poly([[330, 210], [386, 170], [374, 240], [312, 260]], "#d8a8a0", 11); for (const s of [-1, 1]) p.poly([[200 + s * 66, 150], [200 + s * 104, 84], [200 + s * 100, 160]], "#e8dcc0", 9); p.poly([[96, 170], [140, 120], [260, 120], [304, 170], [310, 330], [270, 420], [130, 420], [90, 330]], "#f4efe6", 14); p.poly([[100, 170], [146, 124], [190, 124], [180, 260], [112, 290]], "#4a3a40", 0); p.ell(200 + j * 0.5, 400 + Math.abs(j) * 0.6, 108, 66, "#f0b8b0", 13); for (const x of [164, 236]) p.ell(x + j * 0.5, 386, 11, 15, "#8a4a50", 0); p.stroke([[160 + j, 432], [200 + j, 440], [240 + j, 432]], 8, INKC); for (const x of [146, 254]) { if (blink) p.stroke([[x - 20, 250], [x + 20, 250]], 10, INKC); else { p.ell(x, 246, 24, 26, "#ffffff", 8); p.ell(x - 7, 256, 10, 11, INKC, 0); } } p.stroke([[270 + j * 1.4, 430], [340 + j * 1.4, 470]], 11, "#5a8a3a"); p.stroke([[280 + j * 1.4, 436], [330 + j * 1.4, 500]], 9, "#6a9c44"); };
/** a hacked-off chunk of cheese, about 200 px across */
const chunk = (v: number) => (p: Pen) => { const S: P2[][] = [[[20, 150], [60, 40], [180, 30], [220, 120], [150, 176]], [[16, 90], [90, 24], [214, 60], [224, 150], [70, 172]], [[30, 160], [34, 60], [130, 20], [220, 90], [190, 168]]]; const a = S[v % 3]; p.poly(a, "#f8cc58", 12); p.poly([a[0], a[1], [(a[1][0] + a[3][0]) / 2, (a[1][1] + a[3][1]) / 2 + 26], a[4]], "#ffe28e", 6); p.stroke([a[2], a[3]], 14, "#d8902c"); for (const [x, y] of [[90, 110], [130, 80], [150, 130]] as const) p.ell(x, y, 8, 5, "#dc9c3a", 0); };
const knife = (p: Pen) => { p.poly([[60, 14], [96, 60], [92, 300], [52, 300]], "#dfe6f0", 11); p.stroke([[80, 70], [78, 280]], 6, "#ffffff"); p.poly([[44, 296], [100, 296], [98, 440], [48, 440]], "#8a4a2c", 11); p.ell(72, 340, 6, 6, "#f0c040", 0); p.ell(72, 396, 6, 6, "#f0c040", 0); };
const fly = (ph: number) => (p: Pen) => { const w = 16 * Math.sin(ph * 6.283); p.ell(38, 26 + w * 0.5, 20, 11, "#dfe8f4", 5); p.ell(66, 26 - w * 0.5, 20, 11, "#dfe8f4", 5); p.ell(52, 48, 24, 16, "#3a3448", 5); p.ell(76, 48, 9, 9, "#c8323a", 3); };
/** a wavy green smell line, 160 x 400, drifting up */
const stink = (ph: number, a: number) => (p: Pen) => { const L: P2[] = []; for (let i = 0; i <= 16; i++) L.push([80 + 34 * Math.sin(i * 0.72 + ph * 6.283) * Math.min(1, i / 4 + 0.3), 380 - i * 22.5]); p.g.globalAlpha = a; p.stroke(L, 30, "#3f6a2a"); p.stroke(L, 17, "#a4d048"); p.g.globalAlpha = 1; };
const peg = (p: Pen) => { p.band([[36, 12], [60, 120]], "#e0a860", 24, 8); p.band([[104, 12], [80, 120]], "#c88a48", 24, 8); p.stroke([[40, 62], [102, 62]], 12, INKC); p.stroke([[44, 62], [98, 62]], 5, "#c8ccd8"); };
const flagS = (ph: number) => (p: Pen) => { const w = (x: number) => 9 * Math.sin(x * 0.03 - ph * 6.283); p.stroke([[20, 10], [20, 290]], 17, INKC); p.stroke([[20, 10], [20, 290]], 8, "#c8a060"); const N = 10, X = (i: number) => 26 + (i * 230) / N; for (let k = 0; k < 7; k++) { const q2: P2[] = []; for (let i = 0; i <= N; i++) q2.push([X(i), 20 + k * 19 + w(X(i))]); for (let i = N; i >= 0; i--) q2.push([X(i), 40 + k * 19 + w(X(i))]); p.poly(q2, k % 2 ? "#fffaf0" : "#d0343c", 0); } const u: P2[] = []; for (let i = 0; i <= 4; i++) u.push([X(i), 20 + w(X(i))]); for (let i = 4; i >= 0; i--) u.push([X(i), 97 + w(X(i))]); p.poly(u, "#2c4a88", 0); for (const [x, y] of [[50, 40], [90, 40], [70, 60], [50, 80], [90, 80]] as const) p.ell(x, y + w(x), 6, 6, "#fffaf0", 0); const o: P2[] = []; for (let i = 0; i <= N; i++) o.push([X(i), 20 + w(X(i))]); for (let i = N; i >= 0; i--) o.push([X(i), 154 + w(X(i))]); p.poly(o, null, 10); };
/** a field gun, side on, muzzle to the right (900 x 520); k = recoil */
const cannon = (p: Pen) => { p.band([[330, 330], [60, 480]], "#8a5a34", 60, 13); p.poly([[250, 150], [780, 190], [796, 176], [812, 176], [816, 280], [800, 282], [780, 268], [250, 316], [214, 232]], "#d8a840", 15); p.ell(204, 232, 24, 24, "#d8a840", 12); for (const x of [330, 520]) p.stroke([[x, 160], [x, 304]], 13, "#a87a28"); wheelD(p, 430, 370, 138, 0.3, "#c8323a", "#f0c040"); };
const boom = (k: number) => (p: Pen) => { const pts: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, r = i % 2 ? 90 : 170 + 26 * Math.sin(i * 5 + k); pts.push([200 + Math.cos(a) * r, 200 + Math.sin(a) * r]); } p.poly(pts, "#ffb030", 12); p.poly(pts.map(([x, y]) => [200 + (x - 200) * 0.6, 200 + (y - 200) * 0.6] as P2), "#fff2a0", 0); };
/** Meacham's sketch: the cow, the cheese, the size of it */
const plan = (k: number) => (p: Pen) => { p.poly([[14, 20], [686, 10], [690, 500], [10, 506]], "#fff6dc", 14); p.ell(330, 200, 210, 62, "#ffe08a", 10); p.poly([[120, 200], [120, 330], [180, 376], [330, 394], [480, 376], [540, 330], [540, 200], [480, 246], [330, 262], [180, 246]], "#f8cc58", 10); p.stroke([[600, 200], [600, 340]], 9, "#c8323a"); p.stroke([[584, 220], [600, 200], [616, 220]], 9, "#c8323a"); p.stroke([[584, 320], [600, 340], [616, 320]], 9, "#c8323a"); p.stroke([[120, 104], [540, 104]], 9, "#c8323a"); p.stroke([[142, 90], [120, 104], [142, 118]], 9, "#c8323a"); p.stroke([[518, 90], [540, 104], [518, 118]], 9, "#c8323a"); if (k) label(p, "BIG!", 330, 456, 76, "#c8323a"); };
/** a cloud of a thought with the cheese in it, growing */
const dream = (k: number) => (p: Pen) => { for (const [x, y, r] of [[170, 300, 130], [330, 190, 160], [520, 190, 160], [650, 310, 130], [500, 400, 150], [300, 400, 150]] as const) p.ell(x, y, r + 10, (r + 10) * 0.86, INKC, 0); for (const [x, y, r] of [[170, 300, 130], [330, 190, 160], [520, 190, 160], [650, 310, 130], [500, 400, 150], [300, 400, 150], [410, 300, 220]] as const) p.ell(x, y, r, r * 0.86, "#fffaf0", 0); p.ell(220, 590, 34, 28, "#fffaf0", 9); p.ell(170, 660, 20, 17, "#fffaf0", 8); const s = 0.35 + 0.65 * k, X = (x: number) => 410 + (x - 410) * s, Y = (y: number) => 330 + (y - 330) * s; p.poly([[X(200), Y(250)], [X(200), Y(370)], [X(280), Y(424)], [X(410), Y(440)], [X(540), Y(424)], [X(620), Y(370)], [X(620), Y(250)]], "#f0b840", 13); p.ell(410, Y(250), 210 * s, 70 * s, "#ffdc78", 13); };
const says = (p: Pen) => { p.poly([[30, 24], [330, 24], [350, 50], [350, 200], [330, 226], [170, 226], [110, 290], [116, 226], [30, 226], [10, 200], [10, 50]], "#fffaf0", 12); p.poly([[80, 110], [80, 160], [180, 190], [280, 160], [280, 110]], "#f0b840", 10); p.ell(180, 104, 100, 32, "#ffdc78", 10); };
const fan = (p: Pen) => { const L: P2[] = [[110, 230]]; for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.08 + 0.84 * (i / 10)); L.push([110 + Math.cos(a) * 104, 210 + Math.sin(a) * 180]); } p.poly(L, "#e88aa0", 11); for (let i = 2; i < 10; i += 2) p.stroke([[110, 226], L[i + 1]], 6, "#b8506c"); };
const beater = (p: Pen) => { p.stroke([[60, 420], [60, 190]], 27, INKC); p.stroke([[60, 420], [60, 190]], 14, "#c89850"); for (const s of [-1, 1]) { p.arc(60 + s * 14, 104, 42, 88, 0, 360, 24, INKC); p.arc(60 + s * 14, 104, 42, 88, 0, 360, 11, "#e0b468"); } };
/** the rug over a washing line (900 x 700); k = how hard it was just hit */
const rug = (k: number) => (p: Pen) => { const b = 60 * k; const o: P2[] = [[30, 20], [870, 20], [870 + b * 0.3, 660], [450 + b, 690 - b * 0.4], [30 + b * 0.5, 660]]; p.poly(o, "#8a2430", 16); p.clip(o, () => { p.poly([[70, 0], [830, 0], [830, 616], [70, 616]], "#e0b040", 0); p.poly([[86, 0], [814, 0], [814, 600], [86, 600]], "#b83440", 0); for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { const X = 170 + x * 140 + b * 0.5, Y = 80 + y * 145; p.poly([[X, Y - 40], [X + 32, Y], [X, Y + 40], [X - 32, Y]], "#e8b850", 0); p.ell(X, Y, 11, 11, "#8a2430", 0); } for (const [x, y] of [[230, 240], [610, 160], [520, 470], [320, 520]] as const) p.ell(x, y, 26, 17, "#f8cc58", 6); }); p.poly(o, null, 16); };
const curtD = (p: Pen) => { p.poly([[20, 40], [160, 10], [420, 30], [560, 60], [580, 420], [470, 480], [250, 460], [80, 490], [8, 380]], "#c23c3c", 15); for (const x of [120, 230, 350, 460]) p.stroke([[x, 60], [x - 14, 250], [x + 6, 440]], 14, "#8a262c"); p.stroke([[30, 60], [570, 78]], 20, "#e8b83c"); };
const brushW = (p: Pen) => { p.band([[60, 420], [60, 170]], "#c89850", 22, 9); p.poly([[12, 90], [108, 90], [104, 180], [16, 180]], "#a8683a", 11); p.poly([[14, 14], [106, 14], [106, 94], [14, 94]], "#fffdf6", 11); for (const x of [38, 60, 82]) p.stroke([[x, 20], [x, 86]], 5, "#c8c4d0"); };
const bucketW = (p: Pen) => { p.arc(110, 60, 88, 60, 180, 360, 20, INKC); p.arc(110, 60, 88, 60, 180, 360, 9, "#b8c0cc"); p.poly([[20, 60], [200, 60], [180, 220], [40, 220]], "#98a4b4", 12); p.ell(110, 60, 90, 22, "#fffdf6", 11); p.stroke([[60, 78], [60, 130]], 16, "#fffdf6"); };
/** fresh whitewash growing across the wall (1000 x 700) */
const paintP = (k: number) => (p: Pen) => { const n = 7; for (let i = 0; i < n; i++) { const u = clamp01(k * n - i); if (u <= 0) continue; const y = 60 + i * 96; const x1 = 40 + 920 * u; p.stroke([[i % 2 ? 960 - 920 * u : 40, y], [i % 2 ? 960 : x1, y + 10 * Math.sin(i)]], 118, "#fffdf6"); } };
const noFood = (p: Pen) => { p.stroke([[250, 470], [250, 760]], 40, INKC); p.stroke([[250, 470], [250, 760]], 24, "#a8703c"); p.poly([[14, 20], [486, 20], [486, 470], [14, 470]], "#fffaf0", 16); p.poly([[34, 40], [466, 40], [466, 450], [34, 450]], null, 6); p.poly([[140, 270], [350, 270], [350, 180]], "#f8cc58", 12); p.poly([[140, 270], [350, 180], [350, 144], [140, 242]], "#ffe28e", 10); p.arc(246, 206, 138, 138, 0, 360, 44, INKC); p.arc(246, 206, 138, 138, 0, 360, 28, "#d8323a"); p.stroke([[150, 110], [342, 302]], 44, INKC); p.stroke([[150, 110], [342, 302]], 28, "#d8323a"); label(p, "NO FOOD", 250, 412, 84, INKC, "sans-serif", 430); };
const tag = (k: number) => (p: Pen) => { p.stroke([[60, 110], [10, 20]], 9, INKC); p.poly([[30, 110], [90, 40], [586, 40], [586, 300], [90, 300], [30, 230]], "#fff0c8", 15); p.ell(84, 170, 20, 20, "#5a4a5c", 6); if (k) { label(p, "700", 346, 128, 150, "#c8323a"); label(p, "POUNDS", 346, 244, 74); } else { label(p, "FOR MR.", 346, 118, 78); label(p, "VAN BUREN", 346, 216, 76); } };
const chairA = (p: Pen) => { p.poly([[60, 40], [150, 8], [450, 8], [540, 40], [540, 520], [60, 520]], "#3f7a6a", 16); p.poly([[110, 80], [490, 80], [490, 440], [110, 440]], "#4f9482", 8); for (const x of [0, 480]) { p.poly([[x + 8, 330], [x + 112, 330], [x + 112, 640], [x + 8, 640]], "#356a5c", 14); p.ell(x + 60, 330, 58, 40, "#4f9482", 13); } p.poly([[100, 500], [500, 500], [500, 640], [100, 640]], "#356a5c", 14); for (const x of [40, 540]) p.stroke([[x, 640], [x, 700]], 30, "#5a3420"); };
const crateD = (p: Pen) => { p.poly([[20, 70], [580, 70], [560, 400], [40, 400]], "#c8965a", 15); for (const y of [150, 236, 320]) p.stroke([[34, y], [566, y]], 8, "#8a5c34"); p.stroke([[60, 76], [76, 396]], 26, "#a8743c"); p.stroke([[540, 76], [524, 396]], 26, "#a8743c"); };
const swordF = (p: Pen) => { p.stroke([[40, 380], [90, 40]], 26, INKC); p.stroke([[40, 380], [90, 40]], 13, "#dfe6f0"); p.stroke([[14, 316], [84, 326]], 22, "#f0c040"); };
const sunD = (ph: number) => (p: Pen) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + ph * 0.52; p.stroke([[300 + 170 * Math.cos(a), 300 + 170 * Math.sin(a)], [300 + 250 * Math.cos(a), 300 + 250 * Math.sin(a)]], 46, INKC); p.stroke([[300 + 170 * Math.cos(a), 300 + 170 * Math.sin(a)], [300 + 250 * Math.cos(a), 300 + 250 * Math.sin(a)]], 27, "#ffc030"); } p.ell(300, 300, 150, 150, "#ffd84a", 16); p.ell(250, 280, 15, 20, INKC, 0); p.ell(350, 280, 15, 20, INKC, 0); p.stroke([[240, 340], [270, 366], [330, 366], [360, 340]], 14, INKC); };
const calendar = (m: string) => (p: Pen) => { p.poly([[12, 12], [388, 12], [388, 388], [12, 388]], "#fff6dc", 14); p.poly([[12, 12], [388, 12], [388, 116], [12, 116]], "#c8323a", 14); label(p, m, 200, 252, 124); for (const x of [100, 300]) p.ell(x, 24, 14, 22, "#8a90a4", 7); };
const mouse = (ph: number) => (p: Pen) => { p.stroke([[30, 110], [4, 80 + 14 * Math.sin(ph * 6.283)], [20, 50]], 11, "#c89aa0"); p.ell(96, 106, 74, 44, "#a8a4b8", 10); p.ell(178, 92, 40, 34, "#a8a4b8", 10); p.ell(164, 58, 22, 22, "#e8b8c0", 9); p.ell(190, 86, 7, 9, INKC, 0); p.ell(218, 98, 9, 8, "#e88aa0", 5); };
const brick = (v: number) => (p: Pen) => { p.ell(60, 44, 50 - 8 * v, 26, "#f8cc58", 10); p.ell(50 + 10 * v, 40, 12, 6, "#ffe9a8", 0); };
const bootS = (p: Pen) => { p.poly([[60, 0], [170, 0], [176, 200], [330, 236], [352, 292], [336, 316], [50, 316]], "#4a3440", 15); p.poly([[44, 306], [350, 306], [350, 340], [44, 340]], "#2a1c28", 11); p.stroke([[74, 60], [162, 60]], 13, "#f0c040"); };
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

  const horseAt = (key: string, at: V3, sc: number, coat: string, mane: string, dir = -1, rate = 1.7, plume = false) => { const ph = rate ? PH(t + (key.length % 3) * 0.2, rate, 8) : 0; card(out, `${key}${ph}`, 800, 640, horse(coat, mane, ph, plume), [at[0], at[1] + 1.04 * sc, at[2]], dir * 2.6 * sc, 2.08 * sc, { yaw: 0 }); blob(out, at[0] - dir * 0.5, at[1], at[2], 1.8 * sc); };
  const notes = (n: number, x: number, y: number, z: number, w: number, rise = 1.3) => { for (let k = 0; k < n; k++) { const u = (((t * 0.7 + k / n) % 1) + 1) % 1; if (u < 0.86) fx2(`nt${k % 3}`, 160, 200, note(k), O3(x + (hh(k, 3) - 0.5) * w + 0.12 * Math.sin(t * 4 + k), y + rise * u, z), 0.26 * Math.min(1, u * 6, (0.86 - u) * 8), { rot: 0.2 * Math.sin(t * 3 + k) }); } };

  const H0 = (x: number, y: number, z: number) => Rm(0, x, y, z), D1 = (x: number, y: number, z: number) => Rm(1, x, y, z), S2 = (x: number, y: number, z: number) => Rm(2, x, y, z), Q3 = (x: number, y: number, z: number) => Rm(3, x, y, z);
  /** the great cheese on its stand in the hall */
  const bigCheese = (kind: Kind = "cheese", shake = 0) => { veh("stand", "", H0(0, 0, CZ)); veh(kind, "", H0(0, STAND, CZ), 0.35, { roll: shake }); };
  /** a guest going at it: a knife in the raised fist, stabbing */
  const hacker = (v: number, at: V3, expr: Expr, extra: Partial<FrontOpts> = {}, sc = 1) => { const k = Math.sin(t * 9 + v * 1.9); P(20 + v, FOLK(v), `fk${v}`, at, stand(expr, { wave: q(0.5 + 0.35 * k, 6), headTilt: q(5 * k, 4), ...extra }), { scale: sc }); tool("knf", 150, 460, knife, at, 0.2 * sc, 0.5 + 0.35 * k, 75, 400, 0.41 * sc, 1.31 * sc); };
  /** somebody making off with a chunk held over the head */
  const carrier = (v: number, at: V3, expr: Expr, extra: Partial<FrontOpts> = {}, big = 0.62) => { const b = 0.05 * Math.abs(Math.sin(t * 7 + v * 1.3)), a: V3 = [at[0], at[1] + b, at[2]]; P(20 + v, FOLK(v), `fk${v}`, a, { mode: "dance", phase: q((((t * 1.1 + v * 0.37) % 1) + 1) % 1, 12), lift: 0, gl: [-big * 0.36, 1.98], gr: [big * 0.36, 1.98], expr, ...extra }); held(`ck${v % 3}`, 240, 200, chunk(v), a, 0, 2.1 + big * 0.3, 0.07, big, { rot: 0.1 * Math.sin(t * 5 + v) }); };
  const cheer = (v: number, at: V3, expr: Expr, flag: boolean) => { const b = 0.07 * Math.abs(Math.sin(t * 6 + v * 1.3)), a: V3 = [at[0], at[1] + b, at[2]], k = Math.sin(t * 7 + v); P(20 + v, FOLK(v), `fk${v}`, a, stand(expr, { wave: q(0.6 + 0.3 * k, 6), headTilt: q(5 * k, 4) })); if (flag) tool(`fl${PH(t + v * 0.1, 1.6, 6)}`, 280, 300, flagS(PH(t + v * 0.1, 1.6, 6)), a, 0.62, 0.16 * k, 20, 270, 0.41, 1.32); };
  const stinks = (n: number, at: V3, w: number, h = 1.1, a = 0.95) => { for (let k = 0; k < n; k++) { const u = (((t * 0.45 + k / n) % 1) + 1) % 1, al = q(a * Math.min(1, u * 5, (1 - u) * 3), 8), ph = PH(t + k * 0.21, 0.8, 6); if (al > 0.05) card(out, `stk${ph}${al}`, 160, 400, stink(ph, al), [at[0] + (((k + 0.5) / n) - 0.5) * w, at[1] + 0.3 + 0.75 * u, at[2] + 0.05 * k], 0.36 * h, 0.9 * h, { soft: true }); } };
  const flies = (n: number, at: V3, r: number) => { for (let k = 0; k < n; k++) { const a = t * (2.2 + 0.7 * hh(k, 3)) + k * 1.9, ph = PH(t + 0.13 * k, 9, 4); card(out, `fly${ph}`, 104, 80, fly(ph), [at[0] + r * Math.cos(a) * (0.7 + 0.4 * hh(k, 4)), at[1] + 0.32 * Math.sin(a * 1.7 + k), at[2] + 0.35 * r * Math.sin(a)], 0.13, 0.1); } };
  const crumbs = (n: number, at: V3, w: number, sp = 1.6) => { for (let k = 0; k < n; k++) { const u = (((t * sp + hh(k, 21)) % 1) + 1) % 1, a = (hh(k, 22) - 0.5) * 2; card(out, `ck${k % 3}`, 240, 200, chunk(k), [at[0] + a * w * (0.2 + u), at[1] + 1.15 * u - 1.6 * u * u, at[2] + 0.2], 0.09 + 0.08 * hh(k, 23), 0.08 + 0.066 * hh(k, 23), { rot: 7 * u + k }); } };
  const wagon = (x: number, z: number) => { veh("wagon", "", O3(x, 0.02 * Math.abs(Math.sin(t * 9)), z)); for (const dx of [-1.1, 1.1]) for (const dz of [-1.12, 1.12]) veh("wheel", "", O3(x + dx, 0.56, z + dz), 0, { roll: -x / 0.55 }); veh("cheese", "", O3(x, 1.03 + 0.02 * Math.abs(Math.sin(t * 9)), z), 0.35); };
  const GREY: [string, string][] = [["#b4b8c4", "#6e7280"], ["#c8ccd6", "#8a8e9c"], ["#a4a8b8", "#5e6272"]];
  /** a holiday hush: a peg on the nose */
  const pegOn = (at: V3, dx = 0.02, dy = 1.4, w = 0.15) => held("peg", 140, 130, peg, at, dx, dy, 0.09, w);
  const COW: [number, number, number][] = [[-3.4, -7.4, 1.5], [0.4, -7.7, 1.55], [4.0, -7.3, 1.5], [-1.8, -10.4, 1.5], [2.2, -10.6, 1.5], [6.0, -10.2, 1.5], [9.4, -8.4, 1.5], [-0.2, -13.6, 1.5], [4.2, -14.0, 1.5], [8.6, -13.2, 1.5], [12.6, -11.2, 1.5], [2.0, -17.4, 1.5], [6.8, -17.8, 1.5], [11.6, -17.0, 1.5], [-2.6, -18.4, 1.5], [0.4, -22.4, 1.5], [4.8, -22.8, 1.5], [9.8, -22.4, 1.5], [14.8, -21.0, 1.5], [17.2, -14.8, 1.5], [-3.6, -24.0, 1.5], [15.6, -27.0, 1.5], [3.0, -29.0, 1.5], [10.4, -30.0, 1.5]];
  const herd = (n = 24) => { for (let k = 0; k < n; k++) { const [x, z, w] = COW[k], ph = PH(t * 0.9 + 0.3 * k, 1.2, 6), bl = ((t + k * 0.61) % 2.7) < 0.12; card(out, `cw${ph}${bl}`, 1000, 800, cow(ph, bl), O3(x, w * 0.4 - 0.02, z), k % 3 === 1 ? -w : w, w * 0.8, { yaw: 0 }); blob(out, ...O3(x + 0.1, 0, z), 1.3); } };

  switch (id) {
    case 1: { // a mob, and one enormous cheese
      bigCheese("cheese", 0.015 * Math.sin(t * 22)); for (const [v, x, z, y] of [[0, -0.95, -2.5, 0], [6, 0.0, -2.75, 0.1], [2, 0.95, -2.55, 0], [4, -1.5, -1.4, 0], [3, 1.5, -1.3, 0], [9, -1.75, -3.4, 0.05], [12, 1.75, -3.5, 0.05], [15, 0.5, -3.7, 0.2], [18, -0.55, -3.75, 0.2]] as const) hacker(v, H0(x, y, z), v % 3 === 0 ? "laugh" : v % 3 === 1 ? "grin" : "angry"); crumbs(14, H0(0, STAND + 0.8, CZ + 0.6), 1.3); for (const [v, x, z] of [[7, -2.9, -4.4], [10, 2.9, -4.5], [13, -2.4, -5.2], [16, 2.3, -5.2], [21, 0, -5.0]] as const) carrier(v, H0(x, 0, z), "laugh"); break;
    }
    case 2: { // ten thousand of them
      for (let k = 0; k < 46; k++) { const row = Math.floor(k / 5), c = k % 5 - 2, z = 9.0 - row * 1.55 - ((t * 1.5) % 1.55), x = c * 1.05 + 0.5 * (hh(k, 4) - 0.5) + (row % 2 ? 0.4 : 0); if (z < -5.2) continue; walker(20 + (k % 24), FOLK((k * 7) % 24), `fk${(k * 7) % 24}`, O3(x, 0, z), 0, -1, "smile", 1.7); } for (let k = 0; k < 16; k++) { const sd = k % 2 ? 1 : -1; cheer((k * 5) % 24, O3(sd * (3.6 + 1.5 * hh(k, 7)), 0, -4.6 + k * 0.75), "laugh", k % 3 === 0); } for (const [v, x] of [[3, -1.5], [8, 0.2], [14, 1.6]] as const) cheer(v, O3(x, PORCH, -9.4), "grin", false); flyers(0, 13, -2, 5, 9, "#4a4a60", 0.9); break;
    }
    case 3: { // one cheese
      bigCheese("cheese", t > TT.T_ONE && t < TT.T_ONE + 0.35 ? 0.03 * Math.sin(t * 50) : 0); for (const [v, x, z, e] of [[5, -1.05, -2.1, "lick"], [11, 1.05, -2.1, "lick"], [8, 0, -2.8, "shock"]] as const) P(20 + v, FOLK(v), `fk${v}`, H0(x, 0, z), stand(e as Expr, { headTilt: q(5 * Math.sin(t * 6 + v), 4), look: x < 0 ? 1 : x > 0 ? -1 : 0 })); for (const s of [0, 1]) fx2("spk", 160, 160, spark4, H0(s ? 0.62 : -0.56, STAND + (s ? 0.92 : 0.66), CZ + 0.95), 0.2 * (0.6 + 0.4 * Math.sin(t * 9 + s * 2)), { rot: t }); break;
    }
    case 4: { // the farm, and a farmer calling his cows
      herd(16); const at = O3(-0.95, 0.04, -4.0); P(1, MEA, "mea", at, stand(ex<Expr>(t, [0, "smile"], [6.3, "laugh"]), { wave: q(0.5 + 0.3 * Math.sin(t * 7), 6), headTilt: q(4 * Math.sin(t * 3), 4) })); held("bkt", 220, 240, bucketW, at, -0.36, 0.72, 0.06, 0.36, { rot: 0.06 * Math.sin(t * 5) }); flyers(-6, 10, -14, 4, 7); break;
    }
    case 5: { // face to face: one lick from a grateful cow
      const at = O3(-0.12, 0.04, -4.1), lk = clamp01(Math.sin((t - 8.35) * 5.2)) * (t > 8.35 && t < 8.96 ? 1 : 0); herd(12); P(1, MEA, "mea", at, stand(ex<Expr>(t, [0, "proud"], [8.45, "shock"], [8.8, "laugh"]), { headTilt: q(-8 * lk + 2 * Math.sin(t * 3), 2), prop: "hold", look: 1 })); const ph = PH(t, 2, 8); card(out, `cw${ph}false`, 1000, 800, cow(ph, false), O3(1.2 - 0.12 * lk, 0.95, -5.0), 2.2, 1.76, { yaw: 0 }); if (lk > 0.1) fx2("spk", 160, 160, spark4, O3(0.35, 1.95, -3.9), 0.2 * lk, { rot: t * 3 }); break;
    }
    case 6: { // cows to the horizon
      herd(); const at = O3(-2.5, 0.04, -4.95); void at; flyers(3, 9, -20, 4, 7); for (const [k, x] of [[0, -0.2], [1, 2.6]] as const) { const u = (((t * 0.5 + k * 0.5) % 1) + 1) % 1; card(out, `mt${k}`, 40, 40, (p) => p.ell(20, 20, 13, 9, "#ffd84a", 5), O3(x + 0.6 * Math.sin(t * 2 + k), 1.4 + 0.3 * Math.sin(u * 6.283), -6.4), 0.14, 0.14); } break;
    }
    case 7: { // a very big idea
      const at = D1(-0.35, 0, -2.45), k = smooth((t - 11.95) / 1.1); P(1, MEA, "mea", at, stand(ex<Expr>(t, [0, "neutral"], [12.0, "smile"], [12.9, "grin"]), { headTilt: q(4 * Math.sin(t * 4), 4), look: 1, wave: t > 12.6 ? 0.7 : undefined })); veh("press", "", D1(-3.4, 0, -2.6)); fx2(`dr${q(k, 8)}`, 820, 700, dream(q(k, 8)), D1(0.42 , 2.44 + 0.03 * Math.sin(t * 3), -2.7), 1.45 * pop(t, 11.75)); held("bkt", 220, 240, bucketW, at, -0.36, 0.72, 0.06, 0.36); break;
    }
    case 8: { // the whole country talks about it
      const X: [number, number, number, Expr][] = [[1, 9.25, -4.1, "shock"], [6, 10.02, -4.45, "laugh"], [10, 10.72, -4.0, "shock"], [3, 8.4, -4.9, "grin"], [14, 11.6, -4.9, "laugh"]]; X.forEach(([v, x, z, e], k) => { P(20 + v, FOLK(v), `fk${v}`, O3(x, 0.04, z), stand(e, { headTilt: q(6 * Math.sin(t * 8 + v), 4), look: k % 2 ? -1 : 1, wave: q(0.4 + 0.3 * Math.sin(t * 7 + v), 6) })); if (k < 3) { const u = pop(t, 13.35 + 0.25 * k); if (u > 0.02) fx2("says", 360, 300, says, O3(x + 0.06 - 0.04 * k, 2.38 + 0.18 * (k % 2) + 0.02 * Math.sin(t * 5 + k), z + 0.12), 0.62 * u); } }); flyers(10, 8, -16, 3, 6); break;
    }
    case 9: { // out of the press: four feet by two
      const up = smooth((t - 15.2) / 0.7); veh("press", "", D1(0, 0, -1.7)); veh("cheese", "", D1(0, 0.42, -1.7), 0.35); veh("ram", "", D1(0, lerp(1.23, 1.62, up), -1.7)); for (const [k, x] of [[0, -1.95], [1, 1.95]] as const) P(30 + k, HAND(k), `hd${k}`, D1(x, 0, -2.2), stand(ex<Expr>(t, [0, "pained"], [15.8, "shock"], [16.5, "laugh"]), { look: k ? -1 : 1, wave: q(0.4 + 0.2 * Math.sin(t * 8 + k), 6), headTilt: q(4 * Math.sin(t * 5 + k), 4) })); if (t > 15.0) dust("ram", D1(0, 1.2, -1.2), 15.25, 1.4, 0.6); const w = clamp01((t - 16.1) / 0.45); if (w > 0) { const s2 = 1.9 * w; fx2(`tp${q(w, 8)}`, 900, 120, (p) => { const L = 870 * q(w, 8); p.poly([[14, 30], [L, 30], [L, 92], [14, 92]], "#fff0a8", 10); for (let i = 1; i * 54 < L - 30; i++) p.stroke([[14 + i * 54, 32], [14 + i * 54, i % 4 ? 54 : 74]], 7, "#5a3a4a"); }, D1(0, 1.17, -0.72), 1.74); void s2; } break;
    }
    case 10: { // fourteen hundred pounds: nine men do not lift it
      const drop2 = smooth((t - 18.55) / 0.35), a = lerp(0.1, -0.16, drop2), cx = -10, z = 0.6, yy = (x: number) => 0.92 + Math.sin(-a) * -x * -1; void yy; const pt = (x: number): V3 => O3(cx + x * Math.cos(a), 0.98 + x * Math.sin(a) + 0.07, z); veh("fulcrum", "", O3(cx, 0, z)); veh("plank", "", O3(cx, 0.99, z), 0, { roll: a }); const c = pt(2.9); veh("cheese", "", c, 0.35, { roll: a, s: 1 }); const W: [number, number, number][] = [[-4.0, -0.2, 0], [-3.5, 0.25, 1], [-3.0, -0.25, 2], [-2.5, 0.2, 3], [-2.0, -0.2, 4], [-1.5, 0.25, 0], [-3.9, 0.42, 3], [-2.95, 0.5, 1], [-2.0, 0.5, 2]]; void c;
      W.forEach(([x, dz, v], k) => { const p0 = pt(x), hop = 0.22 * Math.max(0, Math.sin((t - 18.6) * 9 - k * 0.3)) * Math.max(0, 1 - (t - 18.6) / 0.7) * (t > 18.6 ? 1 : 0); P(30 + k, HAND(v + k), `hd${v + k}`, [p0[0], p0[1] + hop, p0[2] + dz], stand(ex<Expr>(t, [0, "grin"], [18.5, "shock"], [19.3, "nervous"]), { wave: t > 18.5 ? q(0.6 + 0.3 * Math.sin(t * 12 + k), 6) : undefined, headTilt: q(4 * Math.sin(t * 5 + k), 4) }), { blob: false }); }); if (t > 18.8) dust("plk", O3(cx + 3.0, 0.3, z + 0.9), 18.85, 1.4, 0.7); P(1, MEA, "mea", O3(cx - 0.2, 0.02, z - 1.7), stand(ex<Expr>(t, [0, "smile"], [18.7, "proud"]), { look: 1, wave: 0.5 })); break;
    }
    case 11: { // twenty-four grey horses
      const x = TT.teamX(t); for (let k = 0; k < 12; k++) for (const r of [1, 0]) { const [c, m] = GREY[(k + r) % 3], ph = PH(t * 1.0 + 0.13 * k + 0.4 * r, 1.7, 8); card(out, `hg${(k + r) % 3}${ph}`, 800, 640, horse(c, m, ph), O3(x - 4.4 - 2.05 * k + 0.3 * r, 1.04 * 0.9, -1.85 - 1.15 * r), -2.34, 1.87, { yaw: 0 }); if (!r) blob(out, ...O3(x - 4.0 - 2.05 * k, 0.03, -2.0), 1.7); } wagon(x, -2.4); const at = O3(x - 1.35, 0.99, -1.75); P(1, MEA, "mea", at, stand("laugh", { wave: q(0.6 + 0.3 * Math.sin(t * 8), 6) }), B0); for (let k = 0; k < 14; k++) { const u = (((t * 0.9 + k / 14) % 1) + 1) % 1; card(out, `dt${q(u, 6)}${k % 3}`, 400, 300, smokeDraw((k % 3) + 1, q(0.55 * (1 - u), 8), "232,200,150"), O3(x + 1.5 - 2.05 * (k % 14) + u, 0.25 + 0.4 * u, -1.2), 0.9 + 0.7 * u, 0.7 + 0.5 * u, { soft: true }); } for (let k = 0; k < 22; k++) cheer((k * 5) % 24, O3(-19 + 1.55 * k, 0, -5.05 - 0.0 * k), "laugh", k % 2 === 0); break;
    }
    case 12: { // crowds cheered
      for (const [v, x, z, y] of [[0, -1.7, -4.9, 0], [6, -0.75, -4.7, 0], [2, 0.25, -4.85, 0], [4, 1.2, -4.75, 0], [9, 2.1, -4.95, 0], [3, -2.6, -4.9, 0], [12, -1.25, -6.3, 0.5], [15, -0.2, -6.35, 0.55], [8, 0.8, -6.3, 0.5], [18, 1.75, -6.3, 0.55]] as const) cheer(v, O3(x, y + (z < -6 ? 0 : 0), z), v % 3 ? "laugh" : "grin", v % 2 === 0); for (let k = 0; k < 18; k++) { const u = (((t * 0.5 + hh(k, 31)) % 1) + 1) % 1; fx2(`cf${k % 3}`, 40, 40, (p) => p.poly([[6, 10], [34, 6], [30, 32], [10, 30]], ["#c8323a", "#fffaf0", "#2c4a88"][k % 3], 4), O3((hh(k, 32) - 0.5) * 5 + 0.2 * Math.sin(t * 3 + k), 4.2 - 4 * u, -4.2 - hh(k, 33)), 0.12, { rot: t * 4 + k }); } break;
    }
    case 13: { // cannons fired
      for (const [k, x, z, t0] of [[0, 19.6, -2.6, TT.T_FIRE - 0.35], [1, 20.4, -4.2, TT.T_FIRE + 0.12]] as const) { const u = t - t0, rc = u > 0 ? 0.35 * Math.exp(-u * 5) : 0; card(out, "gun", 900, 520, cannon, O3(x - rc, 0.72, z), 2.5, 1.44, { yaw: 0 }); blob(out, ...O3(x, 0.03, z), 1.8); if (u > 0 && u < 0.16) fx2(`bm${k}`, 400, 400, boom(k), O3(x + 1.45, 1.05, z + 0.1), 1.5 + 3 * u); if (u > 0.04) for (let n = 0; n < 6; n++) { const w = clamp01(u / 1.2), al = q(0.95 * (1 - w), 8); if (al > 0.05) card(out, `cs${n % 3}${al}`, 400, 300, smokeDraw((n % 3) + 1, al, "255,244,226"), O3(x + 1.3 + (0.5 + 0.35 * n) * Math.sqrt(w) * 1.6, 1.1 + 0.12 * n * w + (n % 2 ? 0.2 : -0.1), z + 0.12 + 0.02 * n), 0.9 + 1.3 * w, 0.7 + w, { soft: true }); } } P(40, GUN, "gun0", O3(19.0, 0, -3.5), stand(ex<Expr>(t, [0, "stern"], [TT.T_FIRE - 0.3, "pained"], [TT.T_FIRE + 0.5, "proud"]), { prop: t < TT.T_FIRE - 0.3 ? "salute" : undefined })); break;
    }
    case 14: { // for a cheese
      const x = -20; wagon(x, -2.6); held(`fl${PH(t, 1.6, 6)}`, 280, 300, flagS(PH(t, 1.6, 6)), O3(x, 1.83, -2.75), 0.2, 0.5, 0, 0.95); const bp: V3 = O3(x - 0.36, 1.98, -2.1); card(out, "robin", 130, 110, (p) => { p.poly([[14, 60], [40, 44], [36, 78]], "#6a5a4a", 7); p.ell(70, 58, 40, 32, "#8a7460", 8); p.ell(82, 66, 24, 22, "#e0683a", 0); p.ell(92, 40, 21, 19, "#8a7460", 7); p.ell(98, 38, 5, 6, INKC, 0); p.poly([[110, 38], [126, 45], [110, 50]], "#f0c040", 5); }, [bp[0], bp[1] + 0.02 * Math.abs(Math.sin(t * 9)), bp[2]], 0.24, 0.2, { rot: 0.2 * Math.max(0, Math.sin(t * 13)) }); break;
    }
    case 15: { // a present for the president
      const x = lerp(-2.6, -0.45, smooth((t - 25.1) / 0.9)); veh("stand", "", O3(x, PORCH, -10.7)); veh("cheese", "", O3(x, PORCH + STAND, -10.7), 0.35); P(1, MEA, "mea", O3(x - 1.25, PORCH, -10.9), stand("grin", { look: 1, wave: q(0.4 + 0.2 * Math.sin(t * 6), 6) })); P(2, JACK, "jack", O3(1.12, PORCH, -10.6), stand(ex<Expr>(t, [0, "neutral"], [25.9, "shock"], [26.4, "smile"]), { look: -1, headTilt: q(3 * Math.sin(t * 4), 4), prop: "cane" })); for (const [k, dx] of [[0, -0.35], [1, 0.5]] as const) P(30 + k, FOOT(k), `ft${k}`, O3(x + dx, PORCH, -11.9), stand("pained", { headTilt: q(4 * Math.sin(t * 9 + k), 4) })); break;
    }
    case 16: { // Old Hickory himself
      const at = O3(0.72, PORCH, -10.3); P(2, JACK, "jack", at, stand(ex<Expr>(t, [0, "stern"], [27.35, "proud"]), { headTilt: q(2 * Math.sin(t * 2.4), 4), prop: "cane" })); veh("stand", "", O3(-1.2, PORCH, -11.4)); veh("cheese", "", O3(-1.2, PORCH + STAND, -11.4), 0.35); break;
    }
    case 17: { // in it goes, and there it stays
      const u = smooth((t - 28.05) / 1.25), z = lerp(-5.2, CZ, u); veh("stand", "", H0(0, 0, CZ)); veh("cheese", "", H0(0, STAND + 0.12 * Math.sin(Math.PI * u) * (u < 1 ? 1 : 0), z), 0.35); if (t > TT.T_FRONT) dust("prk", H0(0, 0.3, CZ + 0.8), TT.T_FRONT, 1.6, 0.7); for (const [k, x] of [[0, -1.35], [1, 1.35]] as const) P(30 + k, FOOT(k), `ft${k}`, H0(x * 0.86, 0, z - 0.1), stand(ex<Expr>(t, [0, "pained"], [29.4, "tired"]), { ...(k ? { gl: [-0.44, 0.74], gr: [-0.24, 0.9] } : { gl: [0.24, 0.9], gr: [0.44, 0.74] }) as Partial<FrontOpts>, look: k ? -1 : 1, headTilt: q(4 * Math.sin(t * 9 + k), 4) })); P(2, JACK, "jack", H0(1.45, 0, -2.5), stand(ex<Expr>(t, [0, "smile"], [29.4, "proud"]), { look: -1, wave: q(0.45 + 0.2 * Math.sin(t * 5), 6) })); break;
    }
    case 18: { // month after month
      bigCheese(); const M = ["JAN", "MAR", "MAY", "JUL", "SEP", "NOV", "JAN"], k = Math.min(6, Math.max(0, Math.floor((t - 30.75) / 0.19))); held(`cal${M[k]}`, 400, 400, calendar(M[k]), H0(0, 0, CZ), 0, STAND + 1.5, 0.3, 0.72, { rot: 0.06 * Math.sin(t * 25) }); const w = (t - 30.6) * 1.15; for (const [v, dx, d] of [[7, -3.2, 1], [4, 3.2, -1]] as const) { const x = dx + d * w * 2.0; walker(20 + v, FOLK(v), `fk${v}`, H0(x, 0, d > 0 ? -2.75 : -3.3), d, 0, "nervous", 1.9); } P(50, MAID(0), "md0", H0(1.6, 0, -1.6), stand(ex<Expr>(t, [0, "neutral"], [31.2, "stern"]), { look: -1, wave: q(0.4 + 0.3 * Math.sin(t * 9), 6) })); break;
    }
    case 19: { // a whole Washington summer
      fx2(`sn${PH(t, 0.5, 6)}`, 600, 600, sunD(PH(t, 0.5, 6)), O3(-2.6, 13.2, 25), 6.6); const at = O3(0.42, 0.045, 0.7); P(31, FOOT(1), "ft1", at, stand("dazed", { headTilt: q(8 * Math.sin(t * 2.2), 4) })); tool("fan", 220, 250, fan, at, 0.42, 0.45 * Math.sin(t * 13), 110, 236, 0.41, 1.31); sweat(at, 5); const a2 = O3(-0.68, 0.045, 1.5); P(30, FOOT(0), "ft0", a2, stand("tired", { headTilt: q(7 * Math.sin(t * 1.8 + 1), 4), look: -1 })); sweat(a2, 3); flyers(-2, 13, 22, 3, 6); break;
    }
    case 20: { // and nobody had a fridge
      bigCheese(); for (let k = 0; k < 9; k++) { const a = -1.1 + 0.28 * k, u = (((t * 0.5 + hh(k, 5)) % 1) + 1) % 1; fx2("drp", 60, 70, drop, H0(0.92 * Math.sin(a), STAND + 0.72 - 0.62 * u, CZ + 0.92 * Math.cos(a)), 0.09); } stinks(5, H0(0, STAND + 0.9, CZ), 1.5, 1.05); flies(7, H0(0, STAND + 1.05, CZ + 0.4), 0.85); const at = H0(-0.95, 0, -2.45); P(50, MAID(0), "md0", at, stand("dazed", { look: 1, headTilt: q(5 * Math.sin(t * 3), 4) })); pegOn(at, 0.05); const j = H0(0.95, 0, -2.5); P(51, MAID(2), "md2", j, stand(ex<Expr>(t, [0, "nervous"], [34.9, "shock"]), { look: -1, headTilt: q(4 * Math.sin(t * 4), 4), wave: q(0.6 + 0.3 * Math.sin(t * 11), 6) })); tool("fan", 220, 250, fan, j, 0.36, 0.4 * Math.sin(t * 11), 110, 236, 0.41, 1.31); break;
    }
    case 21: { // ten days left
      const at = Q3(-0.62, 0, -2.4); P(2, JACK, "jack", at, stand(ex<Expr>(t, [0, "neutral"], [36.7, "nervous"], [36.95, "smile"]), { look: t > 36.6 ? 1 : -1, wave: t > 36.7 ? 0.7 : 0.3, headTilt: q(4 * Math.sin(t * 5), 4) })); card(out, "crt", 600, 420, crateD, Q3(0.72, 1.18, -1.4), 0.86, 0.6); held("sw", 130, 420, swordF, Q3(0.5, 0, -1.5), 0.1, 1.6, 0, 0.26, { rot: -0.15 }); card(out, "crt", 600, 420, crateD, Q3(-1.75, 0.42, -0.9), 1.2, 0.84); if (t > 36.7) fx2("excl", 200, 260, mark("!"), Q3(-1.05, 2.2, -2.2), 0.4 * pop(t, 36.7), { rot: 0.1 * Math.sin(t * 12) }); break;
    }
    case 22: { // the doors fly open
      const u = clamp01((t - TT.T_THREW + 0.1) / 0.22); if (u > 0.1) { const at = O3(0, PORCH, HF + 0.5 * u); P(2, JACK, "jack", at, { mode: "dance", phase: 0, lift: 0, wave: 1, expr: "laugh", headTilt: q(4 * Math.sin(t * 7), 4) }, B0); stinks(6, O3(0, PORCH + 0.6, HF - 0.4), 2.0, 1.3, 0.75); veh("cheese", "", O3(0.0, PORCH + STAND, HF - 2.3), 0.35, { s: 0.8 }); dust("dr", O3(0, PORCH, HF + 0.6), TT.T_THREW - 0.05, 2.2, 0.7); } if (t < TT.T_THREW - 0.05) for (const s of [-1, 1]) fx2("wv" + s, 200, 200, waveArc(s), O3(s * 1.0, 2.5, HF + 0.5), 0.5 * clamp01((t - 37.6) * 3) + 0.03 * Math.sin(t * 30)); break;
    }
    case 23: { // come one, come all
      const k = Math.sin(t * 6), at = O3(0, PORCH, -9.4); P(2, JACK, "jack", at, { mode: "dance", phase: q((((t * 0.8) % 1) + 1) % 1, 12), lift: 0, wave: 1, expr: t > TT.T_EVB - 0.1 ? "laugh" : "grin", headTilt: q(6 * k, 4) }); if (t > TT.T_EVB - 0.1) for (const s of [-1, 1]) fx2("wv" + s, 200, 200, waveArc(s), O3(s * 0.75, 2.75, -9.2), 0.42 * pop(t, TT.T_EVB - 0.1) + 0.04 * k); for (const [i, x] of [[0, -1.1], [1, 1.15]] as const) P(30 + i, FOOT(i), `ft${i}`, O3(x, PORCH, -11.2), stand(ex<Expr>(t, [0, "neutral"], [TT.T_EVB, "shock"]), { look: i ? -1 : 1, headTilt: q(3 * Math.sin(t * 3 + i), 4) })); break;
    }
    case 24: { // and everybody came
      const run0 = 2.6 * (t - 41.2); for (let k = 0; k < 54; k++) { const row = Math.floor(k / 6), c = (k % 6) - 2.5, z = 3.2 + row * 2.0 - run0 + 0.6 * hh(k, 3), x = c * 1.15 + 0.6 * (hh(k, 4) - 0.5), v = (k * 7) % 24, at = O3(x, 0.09 * Math.abs(Math.sin(t * 9 + k)), z); if (z < -3.6) continue; P(20 + v, FOLK(v), `fk${v}`, at, { mode: "march", phase: q((((t * 2.3 + hh(k, 5)) % 1) + 1) % 1, 12), expr: (["laugh", "grin", "shock", "laugh", "lick"] as Expr[])[k % 5], wave: k % 2 ? 0.9 : undefined }); } for (let k = 0; k < 10; k++) { const u = (((t * 1.1 + k / 10) % 1) + 1) % 1; card(out, `dt${q(u, 6)}${k % 3}`, 400, 300, smokeDraw((k % 3) + 1, q(0.35 * (1 - u), 8), "232,206,160"), O3((k - 4.5) * 0.9, 0.3 + 0.5 * u, 4.5 - run0 + 0.8 * (k % 3)), 1.4 + u, 1.0 + 0.7 * u, { soft: true }); } break;
    }
    case 25: { // knives
      bigCheese("cheese2", 0.012 * Math.sin(t * 26)); for (const [v, x, z, y] of [[0, -1.1, -2.2, 0], [6, 0.0, -2.6, 0.1], [3, 1.1, -2.2, 0], [9, -0.55, -3.3, 0.25], [12, 0.6, -3.3, 0.25]] as const) hacker(v, H0(x, y, z), v % 2 ? "angry" : "laugh"); crumbs(18, H0(0, STAND + 0.7, CZ + 0.7), 1.2, 1.9); break;
    }
    case 26: { // away with it, in chunks
      const u = t - 44.5; for (const [v, x, z, b] of [[1, -0.8, -3.9, 0.55], [6, 0.12, -3.5, 0.7], [11, 0.95, -4.2, 0.55], [4, -0.35, -5.3, 0.5], [9, 0.55, -5.4, 0.5]] as const) carrier(v, O3(x, 0, z + 0.7 * u), v % 2 ? "grin" : "laugh", { mode: "march", phase: q((((t * 2 + v * 0.3) % 1) + 1) % 1, 12) }, b); const at = O3(-1.9, PORCH, -7.9); P(2, JACK, "jack", at, stand("laugh", { look: 1, wave: q(0.6 + 0.3 * Math.sin(t * 7), 6) })); break;
    }
    case 27: { // into the carpet
      for (const [k, x, z, t0] of [[0, -0.42, 0.55, TT.T_TROD], [1, 0.4, 0.35, TT.T_TROD + 0.45], [2, -0.05, 0.75, TT.T_TROD + 0.9]] as const) { const u = t - t0, lift = u < 0 ? 0.5 * clamp01(-u / 0.25) : 0.0, on = u > 0; if (on) { card(out, `spl${k}`, 300, 90, (p) => { p.ell(150, 48, 134, 32, "#f8cc58", 9); for (const [x2, y2, r] of [[34, 26, 13], [262, 22, 14], [22, 70, 10], [280, 68, 11]] as const) p.ell(x2, y2, r, r * 0.7, "#f8cc58", 7); p.ell(120, 38, 46, 9, "#ffe9a8", 0); }, H0(x + 0.05, 0.1, z + 0.05), 0.72, 0.21, { yaw: 0 }); if (u < 0.35) for (let n = 0; n < 6; n++) { const a = (n % 2 ? 1 : -1) * (0.35 + 0.5 * hh(n, 41)), w = u / 0.35 * (0.7 + 0.5 * hh(n, 42)); card(out, `br${n % 2}`, 120, 88, brick(n % 2), H0(x + a * 1.1 * w, 0.12 + 0.7 * w - 0.75 * w * w, z + 0.1), 0.11, 0.08, { rot: 6 * w }); } } if (u > -0.3 && u < 0.62) { const o = u > 0.42 ? 1.6 * (u - 0.42) : 0; card(out, "boot", 370, 360, bootS, H0(x - 0.03, 0.3 + lift + o * 1.4, z), k === 1 ? -0.62 : 0.62, 0.6, { yaw: 0, rot: 0 }); card(out, "leg", 60, 400, (p) => p.band([[30, 0], [30, 400]], "#4a4a5c", 34, 9), H0(x - 0.03 + (k === 1 ? 0.11 : -0.11), 0.96 + lift + o * 1.4, z - 0.02), 0.13, 0.86, { yaw: 0 }); } } for (const [k, x, z] of [[0, -0.95, -0.3], [1, 0.95, -0.2], [2, 0.2, -0.7], [3, -0.4, -1.0]] as const) card(out, `ck${k % 3}`, 240, 200, chunk(k), H0(x, 0.11, z), 0.24, 0.2, { yaw: 0 }); break;
    }
    case 28: { // gone
      veh("stand", "", H0(0, 0, CZ)); const u = clamp01((t - 48.7) / 0.7), mx = lerp(-1.2, -0.2, u); card(out, `br0`, 120, 88, brick(0), H0(0.08, STAND + 0.06, CZ + 0.3), 0.16, 0.12); card(out, `ms${PH(t, u < 1 ? 4 : 1, 4)}`, 240, 160, mouse(PH(t, u < 1 ? 4 : 1, 4)), H0(mx + 0.02 * Math.sin(t * 20) * (u < 1 ? 1 : 0), STAND + 0.09, CZ + 0.3), 0.32, 0.21); for (let k = 0; k < 16; k++) card(out, `br${k % 2}`, 120, 88, brick(k % 2), H0((hh(k, 2) - 0.5) * 4.6, 0.08, -0.6 + 3.2 * hh(k, 3)), 0.13, 0.095); P(50, MAID(0), "md0", H0(0.46, 0, -2.9), stand(ex<Expr>(t, [0, "tired"], [49.0, "shock"]), { look: -1 })); P(2, JACK, "jack", H0(-0.44, 0, -2.9), stand(ex<Expr>(t, [0, "smile"], [49.0, "sad"]), { look: 1, headTilt: q(3 * Math.sin(t * 2), 4) })); break;
    }
    case 29: { // the smell stayed
      veh("stand", "", H0(0, 0, CZ)); stinks(9, H0(0, 0.35, -1.6), 4.4, 1.9, 0.95); for (const [i, o, k, x, z] of [[50, MAID(0), "md0", -0.98, -2.6], [2, JACK, "jack", 0.08, -2.8], [51, MAID(2), "md2", 1.12, -2.6]] as const) { const at = H0(x, 0, z); P(i, o, k, at, stand(i === 2 ? "nervous" : "dazed", { headTilt: q(9 * Math.sin(t * 4 + x), 4), wave: i === 2 ? q(0.6 + 0.3 * Math.sin(t * 13), 6) : undefined })); if (i !== 2) pegOn(at); } flies(6, H0(0, 1.0, CZ + 0.5), 1.1); break;
    }
    case 30: { // in comes the new man
      const u = clamp01((t - 51.3) / 1.5), at = O3(lerp(-2.6, 0.1, u), 0.04, -4.2); if (u < 1) walker(3, VB, "vb", at, 1, 0, "smile", 1.7); else P(3, VB, "vb", at, stand(t > 53.1 ? "grin" : "smile", { wave: q(0.55 + 0.25 * Math.sin(t * 7), 6) })); held("cs", 320, 260, (p) => { p.arc(160, 60, 44, 36, 180, 360, 20, INKC); p.poly([[20, 60], [300, 60], [300, 240], [20, 240]], "#a8643a", 14); for (const x of [80, 240]) p.stroke([[x, 64], [x, 236]], 18, "#e0b040"); }, at, u < 1 ? 0.12 : -0.4, 0.62, 0.05, 0.44, { rot: 0.05 * Math.sin(t * 9) }); for (const [k, x] of [[0, -1.7], [1, 0.62]] as const) { const a = O3(x, PORCH, -7.9); P(30 + k, FOOT(k), `ft${k}`, a, stand("nervous", { look: x < 0 ? 1 : -1, prop: "salute" })); } stinks(4, O3(0, PORCH + 0.5, -10.5), 2.6, 1.5, 0.75); flyers(0, 12, -8, 3, 7); break;
    }
    case 31: { // one deep breath
      const at = H0(0, 0, -3.2); P(3, VB, "vb", at, stand(ex<Expr>(t, [0, "proud"], [54.35, "shock"], [54.85, "dazed"]), { headTilt: q(t > 54.35 ? 8 * Math.sin(t * 9) : -3, 4), wave: t > 54.35 && t < 54.9 ? 0.8 : undefined })); stinks(6, H0(0, 0.9, -3.6), 2.4, 1.5, 0.9); for (const s of [-1, 1]) { const ph = PH(t, 0.8, 6); held(`stk${ph}0.875`, 160, 400, stink(ph, 0.875), at, s * 0.6, 1.4 + 0.05 * Math.sin(t * 4 + s), 0.35, 0.22, { soft: true, rot: s * 0.9 }); } break;
    }
    case 32: { // beating the carpets
      const X = -10, hit = (k: number) => { const w = (((t * 1.9 + k * 0.5) % 1) + 1) % 1; return w < 0.25 ? 1 - w / 0.25 : 0; }, r = Math.max(hit(0), hit(1)); card(out, "pole", 60, 700, (p) => p.band([[30, 0], [30, 700]], "#8a5a34", 26, 9), O3(X - 1.5, 1.4, -2.05), 0.2, 2.8); card(out, "pole", 60, 700, (p) => p.band([[30, 0], [30, 700]], "#8a5a34", 26, 9), O3(X + 1.5, 1.4, -2.05), 0.2, 2.8); card(out, "ln", 900, 40, (p) => p.stroke([[0, 20], [900, 20]], 14, INKC), O3(X, 2.66, -2.03), 3.1, 0.14, { yaw: 0 }); card(out, `rug${q(r, 4)}`, 940, 740, rug(q(r, 4)), O3(X, 1.72, -1.95), 2.5, 1.97, { yaw: 0 }); [[0, -0.92], [2, 0.86]].forEach(([k, x], n) => { const at = O3(X + x, 0, -1.2), h = hit(n); P(50 + k, MAID(k), `md${k}`, at, stand(h > 0.4 ? "angry" : "pained", { look: n ? -1 : 1, wave: q(0.4 + 0.5 * (1 - h), 6), headTilt: q(8 * h, 4) })); pegOn(at, n ? -0.03 : 0.05); tool("bt", 130, 430, beater, at, 0.33, (n ? 0.08 + 0.4 * h : -(0.3 + 0.7 * h)), 60, 390, 0.41, 1.31); }); smoke("rg", O3(X, 1.7, -1.7), 4, 1.1, 1.9, 0.7, 0.5, 0.3, "214,200,178", 0.7); break;
    }
    case 33: { // down come the curtains
      const u = clamp01((t - TT.T_DOWN + 0.05) / 0.5), y = lerp(2.4, 0.45, u * u); fx2("cur", 600, 520, curtD, H0(-3.5, y, HB + 0.9), lerp(2.0, 2.4, u), { rot: 0.25 * u }); for (const [k, x] of [[0, -4.28], [1, -2.66]] as const) P(30 + k, FOOT(k), `ft${k}`, H0(x, 0, -4.5), stand(ex<Expr>(t, [0, "pained"], [TT.T_DOWN + 0.4, "shock"]), { look: k ? -1 : 1, gl: [k ? -0.42 : -0.02, Math.max(0.55, Math.min(1.9, y - 0.6))], gr: [k ? 0.02 : 0.42, Math.max(0.6, Math.min(1.92, y - 0.55))], headTilt: q(5 * Math.sin(t * 9 + k), 4) })); if (u >= 1) dust("cr", H0(-3.5, 0.1, -4.4), TT.T_DOWN + 0.45, 2, 0.7); break;
    }
    case 34: { // whitewash
      const u = clamp01((t - 58.8) / 1.35); card(out, `wp${q(u, 24)}`, 1000, 740, paintP(q(u, 24)), H0(2.13, 2.25, HB + 0.2), 1.16, 2.3, { yaw: 0 }); void u; for (const [k, x, z] of [[0, 1.45, -4.6], [3, 2.75, -4.7]] as const) { const at = H0(x, 0, z), w = Math.sin(t * 9 + k); P(30 + k, HAND(k), `hd${k}`, at, stand(k ? "pained" : "stern", { wave: q(0.6 + 0.35 * w, 6), headTilt: q(5 * w, 4), look: k ? 1 : -1 })); pegOn(at, 0.03); tool("wbr", 120, 440, brushW, at, 0.27, (k ? 0.75 : -0.75) + 0.3 * w, 60, 390, 0.41, 1.31); } fx2("bkt", 220, 240, bucketW, H0(2.1, 0.26, -4.2), 0.46); for (let k = 0; k < 6; k++) { const v = (((t * 1.6 + k / 6) % 1) + 1) % 1; fx2("wdr", 40, 40, (p) => p.ell(20, 20, 13, 13, "#fffdf6", 5), H0(1.6 + 1.1 * hh(k, 5), 2.5 - 2.3 * v, -4.9), 0.07); } break;
    }
    case 35: { // no food
      const at = H0(-0.38, 0, -2.4), k = pop(t, TT.T_BAN - 0.08); P(3, VB, "vb", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_BAN - 0.1, "stern"]), { look: 1, gr: [0.76, 0.86], headTilt: q(t > 61 && t < 62 ? 7 * Math.sin(t * 13) : 2 * Math.sin(t * 2), 4) })); if (k > 0.02) held("nof", 500, 780, noFood, at, 0.78, 1.32, 0.08, 0.84 * k); const g2 = H0(-1.36, 0, -3.3); P(29, FOLK(9), "fk9", g2, stand(ex<Expr>(t, [0, "smile"], [TT.T_BAN, "shock"]), { look: 1 })); held("ck2", 240, 200, chunk(2), g2, 0.05, 1.0, 0.08, 0.3); break;
    }
    case 36: { // peace, and fresh paint
      const at = H0(0, 0.3, -2.2); card(out, "chA", 600, 720, chairA, H0(0, 0.9, -2.34), 1.46, 1.75); P(3, VB, "vb", at, { mode: "sit", expr: ex<Expr>(t, [0, "relief"], [64.0, "smile_closed"]), headTilt: q(3 * Math.sin(t * 1.6), 4) }, B0); held("cup", 240, 190, cup, at, 0.3, 0.86 + 0.02 * Math.sin(t * 3), 0.16, 0.28); motes(8, H0(0, 1.8, -1.6)[0], 1.8, H0(0, 0, -1.6)[2], 2.4); break;
    }
    case 37: { // one eye opens
      const at = H0(0, 0.3, -2.0); card(out, "chA", 600, 720, chairA, H0(0, 0.9, -2.14), 1.46, 1.75); P(3, VB, "vb", at, { mode: "sit", expr: ex<Expr>(t, [0, "smile_closed"], [65.7, "neutral"], [66.1, "nervous"]), look: t > 65.75 ? 1 : 0, headTilt: q(t > 66.1 ? 5 * Math.sin(t * 9) : 1, 4) }, B0); const u = clamp01((t - 65.5) / 0.9), ph = PH(t, 0.8, 6), al = q(0.95 * clamp01((t - 65.5) * 4), 8); if (al > 0.05) card(out, `stk${ph}${al}`, 160, 400, stink(ph, al), H0(lerp(0.95, 0.5, u), 1.42 + 0.03 * Math.sin(t * 5), -1.75), 0.24, 0.6, { soft: true, rot: 1.2 }); break;
    }
    case 38: { // the storeroom: something has been waiting
      const off = clamp01((t - TT.T_ONE2 + 0.05) / 0.35), c = S2(-0.1, 0, -0.9); veh("stand", "", c, 0, { s: 0.8 }); veh("cheese", "plain", S2(-0.1, 0.34, -0.9), 0, { s: 0.92 }); if (off < 0.02) veh("drape", "", S2(-0.1, 0.34, -0.9), 0, { s: 0.92 }); else if (off < 1) fx2("shf", 600, 420, (p) => { p.poly([[20, 60], [200, 20], [420, 50], [580, 30], [560, 300], [400, 260], [240, 390], [120, 280], [30, 330]], "#d8d4e4", 14); for (const x of [150, 300, 450]) p.stroke([[x, 60], [x - 20, 250]], 9, "#a8a2bc"); }, S2(-0.1 - 1.6 * off, 1.35 + 0.9 * off - 1.2 * off * off, -0.4), 1.7, { rot: 0.9 * off });
      card(out, "tag0", 600, 340, tag(0), S2(-0.12, 0.62, 0.13), 0.66, 0.375, { yaw: 0, rot: 0.03 * Math.sin(t * 2) }); if (t > 66.85) { const x = lerp(0, 0.6, smooth((t - 67.3) / 0.6)), z = lerp(-3.7, -1.9, smooth((t - 67.0) / 0.9)), at = S2(x, 0, z); P(3, VB, "vb", at, stand(ex<Expr>(t, [0, "neutral"], [67.4, "nervous"], [TT.T_ONE2, "shock"]), { look: -1, wave: t > TT.T_ONE2 ? 0.8 : 0.4, headTilt: q(4 * Math.sin(t * 6), 4) })); if (t < TT.T_ONE2) { tool(`cnd${PH(t, 3, 4)}`, 200, 280, candle(PH(t, 3, 4)), at, 0.32, 0, 100, 236, 0.4, 1.3); glowAt(near(at, 0.42, 1.7, 0.1), 1.0); } } if (off > 0.3) stinks(4, S2(-0.1, 1.2, -1.0), 1.3, 0.9); break;
    }
    case 39: { // seven hundred pounds
      veh("stand", "", S2(-0.1, 0, -0.9), 0, { s: 0.8 }); veh("cheese", "plain", S2(-0.1, 0.34, -0.9), 0, { s: 0.92 }); const k = pop(t, TT.T_SEVEN - 0.05); card(out, t > TT.T_SEVEN - 0.05 ? "tag1" : "tag0", 600, 340, tag(t > TT.T_SEVEN - 0.05 ? 1 : 0), S2(-0.1, 0.58, 0.13), 0.76 * (k || 0.8), 0.43 * (k || 0.8), { yaw: 0, rot: 0.03 * Math.sin(t * 2) }); const at = S2(-0.05, 0, -2.35); P(3, VB, "vb", at, stand(ex<Expr>(t, [0, "shock"], [TT.T_POUNDS + 0.3, "nervous"], [71.9, "tired"], [72.9, "cry"]), { headTilt: q(4 * Math.sin(t * 3), 4) })); if (t > 72.2) pegOn(at, 0.0, 1.4, 0.15 * pop(t, 72.2)); stinks(5, S2(-0.1, 1.3, -3.2), 3.2, 1.3); flies(6, S2(-0.1, 1.4, -0.7), 0.95); { const u = clamp01((t - 71.2) / 0.8), ph = PH(t, u < 1 ? 4 : 1, 4); if (t > 71.2) card(out, `ms${ph}`, 240, 160, mouse(ph), S2(lerp(-2.4, -1.15, u), 0.12, -0.2), 0.36, 0.24); } break;
    }
  }
  return out;
};
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
