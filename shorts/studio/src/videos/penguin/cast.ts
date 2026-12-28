// The Giant Penguin of Florida: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { talker } from "../../restyle/talk";
import CAPS from "./captions.json";
import { modern, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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
const { Rm, at3, SEA, sandY, FLY, hopX, patrolX, camAt } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#f2cda6", "#e8b88e"];
/** Tony: red shirt, black hair (white in 1988); Al: stout, yellow shirt, brown fedora; the expert: safari jacket, slick hair, thin moustache */
modern();
const says = talker(CAPS);
const TONY: Outfit = { jacket: "#d8402c", pants: "#3c4a6c", boots: "#2a2430", hat: "hair", hair: "#2a2028", buttons: "#fbf4e4", skin: SK[1] };
const TIRON: Outfit = { ...TONY, iron: true };
const TOLD: Outfit = { ...TONY, hair: "#f0ece2" };
const AL: Outfit = { jacket: "#e8b83c", pants: "#5a4636", boots: "#2a2430", hat: "fedora", cap: "#8a5a34", hair: "#5a3422", buttons: "#8a5a20", moustache: "#5a3422", skin: SK[0], build: "stout" };
const SAND: Outfit = { jacket: "#c8a468", pants: "#8a7048", boots: "#4a3428", hat: "hair", hair: "#33282c", moustache: "#33282c", belt: "#6a4428", buttons: "#6a4428", skin: SK[2] };
const COPF = (v = 0): Outfit => ({ jacket: "#5a7aa8", pants: "#3a4a68", boots: "#1c1a26", hat: "cap", cap: "#33466c", hair: v === 2 ? "#d8d4cc" : ["#5a3a28", "#2a2028"][v % 2], buttons: "#f0c84a", belt: "#2a2430", moustache: v === 2 ? "#d8d4cc" : v ? undefined : "#5a3a28", skin: SK[(v + 1) % 4], look: { badge: "#ffc81a", pockets: true, tie: "#2a2036", belt: "#2a2036" } } as Outfit);
const REP: Outfit = { jacket: "#3a9a92", pants: "#4a4658", boots: "#3a2a34", hat: "long", hair: "#8a4a2a", buttons: "#fbf4e4", skin: SK[0] };
const PILOT = (v: number): Outfit => ({ jacket: v ? "#7a5230" : "#5a7a4a", pants: "#4a4658", boots: "#2a2430", hat: "cap", cap: v ? "#5a3420" : "#6a5030", hair: v ? "#e0b050" : "#3a2a22", buttons: "#f0d8a0", skin: SK[v * 2] });
const HAWAII: Outfit = { jacket: "#48a8c0", pants: "#f0d8a0", boots: "#c88a4a", hat: "fedora", cap: "#f0dca0", hair: "#6a4028", buttons: "#fbf4e4", moustache: "#6a4028", skin: SK[2], build: "stout" };
const ROBE: Outfit = { jacket: "#a070b0", pants: "#e8dcc8", boots: "#f0a0b0", hat: "hair", hair: "#c8783a", buttons: "#fbf4e4", belt: "#7a4a8a", skin: SK[0] };
const FOLK = (v: number): Outfit => ({ jacket: ["#e8705c", "#4a9ab0", "#f0b84a", "#5aa87a", "#c86a9a", "#fbf0d8"][v % 6], pants: ["#5a6a8c", "#e8d8b8", "#4a4a58"][v % 3], boots: "#5a4030", hat: ["hair", "long", "fedora", "hair", "ladyhat"][v % 5], cap: ["#f0dca0", "#e8503c", "#f0dca0"][v % 3], hair: ["#6a4028", "#3a2a22", "#d8a850", "#a85a30"][v % 4], buttons: "#fbf4e4", skin: SK[v % 4], ...(v % 5 === 1 || v % 5 === 4 ? { dress: ["#e8705c", "#4a9ab0", "#f0b84a", "#5aa87a", "#c86a9a", "#fbf0d8"][v % 6] } : {}) });

// ---- effect drawings ----
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = puffDraw;
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const moonDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 60, 200, 200, 200); gr.addColorStop(0, "rgba(200,215,255,.55)"); gr.addColorStop(1, "rgba(160,180,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); g.fillStyle = "#f4f2e2"; g.beginPath(); g.arc(200, 200, 68, 0, 7); g.fill(); g.fillStyle = "rgba(180,184,200,.6)"; for (const [x, y, r] of [[180, 180, 14], [222, 206, 18], [190, 228, 9]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };
const cobweb = (p: Pen) => { const g = p.g; g.strokeStyle = "rgba(240,240,250,.85)"; g.lineWidth = 5; for (let i = 0; i < 6; i++) { const a = (i / 5) * (Math.PI / 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(290 * Math.cos(a), 290 * Math.sin(a)); g.stroke(); } for (const r of [90, 160, 230]) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 5) * (Math.PI / 2), x = r * Math.cos(a), y = r * Math.sin(a); if (!i) g.moveTo(x, y); else { const m = a - Math.PI / 20; g.quadraticCurveTo(0.86 * r * Math.cos(m), 0.86 * r * Math.sin(m), x, y); } } g.stroke(); } };
const pool = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 20, 200, 200, 196); gr.addColorStop(0, "rgba(255,240,180,.3)"); gr.addColorStop(0.75, "rgba(255,226,150,.18)"); gr.addColorStop(1, "rgba(255,220,140,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const mark = (ch: string, c = "#ffd84a") => (p: Pen) => { const g = p.g; g.font = "bold 190px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 32; g.strokeText(ch, 110, 116); g.fillStyle = c; g.fillText(ch, 110, 116); };

// ---- the penguin ----
type PO = { wing?: number; wingR?: number; beak?: number; look?: number; mood?: "mad" | "calm" | "happy"; shades?: boolean; shirt?: boolean; sil?: string; blink?: boolean };
/** the giant penguin, 900 x 1200, soles at y 1180 */
const penguinW = (o: PO, a = 1) => (p: Pen) => { p.g.save(); p.g.translate(250, 0); penguin(o)(p); p.g.restore(); if (a < 1) { p.g.save(); p.g.setTransform(1, 0, 0, 1, 0, 0); p.g.globalCompositeOperation = "destination-in"; p.g.fillStyle = `rgba(0,0,0,${a})`; p.g.fillRect(0, 0, p.g.canvas.width, p.g.canvas.height); p.g.restore(); } };
const penguin = (o: PO = {}) => (p: Pen) => {
  const { wing = 0, wingR = wing, beak = 0, look = 0, mood = "mad", shades, shirt, sil, blink } = o, g = p.g, N = sil ?? "#2f3a5e", N2 = sil ?? "#40507c", WH = sil ?? "#fdf8ec", OR = sil ?? "#f59a2c", YE = sil ?? "#ffcf48", ow = sil ? 0 : 14;
  for (const s of [-1, 1]) { const x = 450 + s * 128; for (const dx of [-62, 62, 0]) p.poly([[x + dx * 0.25 - 34, 1086], [x + dx * 0.25 + 34, 1086], [x + dx + 24, 1160], [x + dx, 1184], [x + dx - 24, 1160]], OR, ow * 0.9); }
  p.poly([[330, 1040], [450, 1150], [570, 1040]], N, ow);
  const flip = (s: number, w: number) => { g.save(); g.translate(450 + s * 236, 500); g.rotate(-s * (0.22 + 2.0 * w)); g.scale(s, 1); p.poly([[-40, -30], [40, -36], [92, 60], [112, 200], [86, 330], [50, 372], [10, 300], [-26, 160]], N2, ow); g.restore(); };
  flip(-1, wing); flip(1, wingR);
  p.ell(450, 740, 292, 372, N, ow); p.ell(450, 812, 214, 292, WH, sil ? 0 : 7);
  if (shirt) { const c: P2[] = [[190, 560], [330, 500], [450, 610], [570, 500], [710, 560], [742, 760], [700, 930], [520, 944], [450, 660], [380, 944], [200, 930], [158, 760]]; p.poly(c, "#e8503c", 12); for (const [x, y] of [[250, 640], [300, 820], [620, 620], [660, 800], [240, 740], [590, 880]]) { for (let k = 0; k < 5; k++) p.ell(x + 20 * Math.cos(k * 1.257), y + 20 * Math.sin(k * 1.257), 12, 12, "#fff4d8", 0); p.ell(x, y, 9, 9, "#f8c838", 0); } }
  p.ell(450, 290, 206, 196, N, ow); 
  if (!sil) { for (const s of [-1, 1]) { p.ell(450 + s * 146, 352, 44, 84, YE, 0, 0, 360, s * 14); } p.ell(450, 510, 150, 44, YE, 0); g.save(); g.globalAlpha = 0.5; p.ell(450, 540, 150, 40, WH, 0); g.restore(); }
  // eyes, brows, beak
  if (!sil) {
    if (shades) { p.poly([[262, 214], [638, 214], [622, 312], [500, 316], [474, 250], [426, 250], [400, 316], [278, 312]], "#1d1a26", 10); p.stroke([[300, 236], [340, 236]], 12, "#7a86a8"); p.stroke([[520, 236], [560, 236]], 12, "#7a86a8"); }
    else for (const s of [-1, 1]) { const x = 450 + s * 86, y = 250; if (blink) p.stroke([[x - 40, y], [x, y + 14], [x + 40, y]], 13, "#fdf8ec"); else { p.ell(x, y, 50, mood === "calm" ? 40 : 54, "#ffffff", 9); p.ell(x + 16 * look, y + 4, 17, 19, INKC, 0); p.ell(x + 16 * look + 6, y - 4, 6, 6, "#ffffff", 0); if (mood === "mad") p.poly([[x + s * 66, y - 78], [x + s * 60, y - 44], [x - s * 50, y - 8], [x - s * 56, y - 40]], N, 0); if (mood === "calm") p.poly([[x - 58, y - 52], [x + 58, y - 52], [x + 58, y - 8], [x - 58, y - 8]], N, 0); } }
    const d = 96 * beak; if (beak > 0.05) { p.poly([[372, 344], [528, 344], [500, 370 + d], [450, 398 + d], [400, 370 + d]], "#a83244", 11); p.ell(450, 366 + d * 0.8, 32, 14 + 10 * beak, "#f07a88", 0); }
    p.poly([[362, 340], [450, 300], [538, 340], [490, 376], [450, 400], [410, 376]], OR, 11); p.stroke([[404, 344], [450, 324]], 9, "#ffd070");
  }
};
/** the three-toed track pressed into wet sand (300 x 360, toes up) */
const track = (deep = 0.62) => (p: Pen) => { const g = p.g, sh = (dx: number, dy: number, c: string, lw: number, st?: string) => { g.save(); g.translate(dx, dy); g.beginPath(); g.moveTo(150, 344); g.quadraticCurveTo(104, 330, 108, 262); g.quadraticCurveTo(80, 200, 30, 150); g.quadraticCurveTo(10, 92, 44, 84); g.quadraticCurveTo(90, 110, 122, 168); g.quadraticCurveTo(118, 70, 150, 14); g.quadraticCurveTo(182, 70, 178, 168); g.quadraticCurveTo(210, 110, 256, 84); g.quadraticCurveTo(290, 92, 270, 150); g.quadraticCurveTo(220, 200, 192, 262); g.quadraticCurveTo(196, 330, 150, 344); g.closePath(); g.fillStyle = c; g.fill(); if (st) { g.strokeStyle = st; g.lineWidth = lw; g.stroke(); } g.restore(); }; g.lineJoin = "round"; sh(0, 5, "rgba(255,246,214,.55)", 14, "rgba(255,246,214,.55)"); sh(0, 0, `rgba(104,70,44,${deep})`, 7, "rgba(66,40,34,.8)"); g.save(); g.globalAlpha = 0.45; g.translate(18, 34); g.scale(0.88, 0.88); sh(0, 0, "rgba(70,44,34,.5)", 0); g.restore(); };
const foam = (seed: number, a: number) => (p: Pen) => { const g = p.g; for (const [y, w, al] of [[60, 26, a], [96, 12, a * 0.6]] as const) { g.strokeStyle = `rgba(255,255,255,${al.toFixed(3)})`; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); for (let i = 0; i <= 32; i++) { const x = 16 + i * 31, yy = y + 13 * Math.sin((i / 32) * 6.283 * 3 + seed) + 8 * Math.sin((i / 32) * 6.283 * 5 + seed * 2); i ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); } };
/** water thrown up: u 0..1 (600 x 500) */
const splash = (u: number) => (p: Pen) => { const W = 250 * (0.4 + 0.6 * u), H = 400 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.86 * u)), sh = (k: number, m: number) => { const P: P2[] = [[300 - W * k, 476]]; for (let i = 0; i <= 60; i++) { const x = -1 + i / 30, b = Math.pow(Math.abs(Math.cos(x * 2.5 * Math.PI)), 0.75), env = 1 - 0.72 * x * x; P.push([300 + W * k * x * 1.06, 474 - H * m * env * (0.4 + 0.6 * b)]); } P.push([300 + W * k, 476]); return P; }; p.poly(sh(1, 0.95), "#f2fbff", 9); p.poly(sh(0.72, 0.55), "#bfe6f2", 0); for (let i = 0; i < 5; i++) { const k = (i - 2) / 2, r = 18 * (1 - 0.6 * u); p.ell(300 + k * W * 1.12, 440 - H * (1.06 - 0.42 * k * k), r, r * 1.25, "#f2fbff", 7); } };

// ---- props ----
const glass = (lv: number) => (p: Pen) => { p.stroke([[120, 100], [170, 8]], 15, INKC); p.stroke([[120, 100], [170, 8]], 7, "#e8503c"); p.poly([[34, 40], [146, 40], [130, 220], [50, 220]], "#dff2f6", 9); p.poly([[40, 60 + 120 * (1 - lv)], [140, 60 + 120 * (1 - lv)], [127, 212], [53, 212]], "#f8d850", 0); p.ell(142, 48, 30, 30, "#f8e070", 8); };
const mug = (p: Pen) => { p.arc(150, 84, 26, 30, -80, 80, 11, "#f0ead8"); p.poly([[30, 40], [152, 40], [140, 146], [42, 146]], "#f4eee0", 9); p.stroke([[38, 92], [146, 92]], 14, "#e8503c"); p.ell(91, 42, 58, 12, "#6a3a24", 7); };
const crab = (ph: number) => (p: Pen) => { const w = 8 * Math.sin(ph * 6.283); for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) p.stroke([[150 + s * 50, 130 + 8 * k], [150 + s * (100 + 8 * k), 128 + 20 * k + (k % 2 ? w : -w)], [150 + s * (112 + 10 * k), 168 + 8 * k]], 11, "#a83028"); p.stroke([[150 + s * 56, 110], [150 + s * 104, 74 + w]], 13, "#a83028"); p.poly([[150 + s * 96, 78 + w], [150 + s * 84, 34 + w], [150 + s * 112, 52 + w], [150 + s * 138, 26 + w], [150 + s * 134, 76 + w]], "#f05a40", 8); p.stroke([[150 + s * 22, 100], [150 + s * 24, 66]], 8, INKC); p.ell(150 + s * 24, 60, 14, 15, "#ffffff", 6); p.ell(150 + s * 24 + 3, 62, 5, 6, INKC, 0); } p.ell(150, 134, 76, 46, "#f05a40", 9); p.arc(150, 134, 24, 14, 20, 160, 6); };
const rodD = (p: Pen) => { p.stroke([[40, 860], [60, 460], [190, 30]], 18, INKC); p.stroke([[40, 860], [60, 460], [190, 30]], 9, "#a87038"); p.ell(56, 620, 24, 24, "#c8ccd6", 7); };
const flagN = (n: number) => (p: Pen) => { p.stroke([[30, 290], [30, 20]], 14, INKC); p.poly([[34, 16], [190, 60], [34, 112]], "#ffd84a", 9); label(p, String(n), 80, 66, 74, INKC, "sans-serif", 90); };
const tapeD = (u: number) => (p: Pen) => { const w = 60 + 800 * u; p.g.save(); p.clip([[0, 0], [w, 0], [w, 200], [0, 200]], () => { p.poly([[10, 40], [880, 40], [880, 160], [10, 160]], "#ffd84a", 9); for (let i = 1; i < 15; i++) p.stroke([[10 + i * 58, 44], [10 + i * 58, i % 2 ? 74 : 92]], 6, INKC); }); p.g.restore(); p.poly([[w - 26, 30], [w + 4, 30], [w + 4, 170], [w - 26, 170]], "#c8ccd6", 8); if (u > 0.9) label(p, "14 IN", 640, 126, 74, "#d8323a", "sans-serif", 300); };
const suitcase = (p: Pen) => { p.arc(150, 44, 44, 34, 180, 360, 14, "#5a3420"); p.poly([[14, 48], [286, 48], [290, 236], [10, 236]], "#a86a3a", 11); for (const x of [74, 226]) p.stroke([[x, 52], [x, 232]], 15, "#6a4024"); p.poly([[118, 110], [182, 110], [182, 158], [118, 158]], "#fbf4e4", 6); };
const micD = (p: Pen) => { p.stroke([[100, 400], [100, 210]], 24, INKC); p.stroke([[100, 400], [100, 210]], 12, "#c8ccd6"); p.ell(100, 404, 74, 20, "#6c7488", 9); p.poly([[40, 50], [60, 14], [140, 14], [160, 50], [160, 190], [140, 222], [60, 222], [40, 190]], "#c8ccd6", 11); for (const y of [60, 92, 124, 156]) p.stroke([[58, y], [142, y]], 9, "#6c7488"); };
const waveArc = (s: number) => (p: Pen) => { p.arc(20 + (s < 0 ? 160 : 0), 100, 60, 80, s < 0 ? 130 : -50, s < 0 ? 230 : 50, 15); p.arc(20 + (s < 0 ? 160 : 0), 100, 60, 80, s < 0 ? 132 : -48, s < 0 ? 228 : 48, 7, "#ffe08a"); };
const lensD = (look: number, bl: boolean) => (p: Pen) => { p.stroke([[330, 330], [470, 480]], 52, INKC); p.stroke([[330, 330], [470, 480]], 32, "#8a5a34"); p.ell(200, 200, 176, 176, "#e8c860", 14); p.ell(200, 200, 146, 146, "#f2cda6", 9); if (bl) { p.stroke([[90, 204], [200, 232], [310, 204]], 18, INKC); } else { p.ell(200, 204, 112, 94, "#ffffff", 10); p.ell(200 + 34 * look, 212, 46, 48, "#5a8a4a", 8); p.ell(200 + 36 * look, 212, 24, 26, INKC, 0); p.ell(216 + 36 * look, 196, 11, 11, "#ffffff", 0); } p.stroke([[96, 96], [200, 66], [306, 100]], 22, "#33282c"); p.stroke([[112, 130], [146, 100]], 12, "rgba(255,255,255,.8)"); };
/** the plaster cast of the track with a ruler across it */
const cast3 = (p: Pen) => { p.g.save(); p.g.translate(20, 0); track(1)(p); p.g.restore(); p.poly([[150 + 20, 340], [112 + 20, 262], [36, 140], [62, 92], [142, 172], [170, 16], [198, 172], [278, 92], [304, 140], [208, 262]], "#fbf6ea", 13); p.stroke([[170, 60], [170, 180]], 7, "#d8ccb8"); p.poly([[2, 218], [338, 196], [340, 240], [4, 262]], "#ffd84a", 9); for (let i = 1; i < 9; i++) p.stroke([[4 + i * 37, 218 - 2.4 * i], [4 + i * 37, 236 - 2.4 * i]], 5, INKC); };
const binoc = (p: Pen) => { for (const x of [70, 210]) { p.poly([[x - 40, 30], [x + 40, 30], [x + 56, 150], [x - 56, 150]], "#33303c", 9); p.ell(x, 152, 56, 24, "#7cc4dc", 8); } p.poly([[106, 60], [174, 60], [174, 100], [106, 100]], "#4a4656", 7); };
const binoMask = (p: Pen) => { const g = p.g; g.fillStyle = "#0c0a12"; g.fillRect(0, 0, 720, 1280); g.globalCompositeOperation = "destination-out"; for (const x of [215, 505]) { g.beginPath(); g.ellipse(x, 560, 268, 268, 0, 0, 7); g.fill(); } g.globalCompositeOperation = "source-over"; };
/** something yellowish rolling in the river, not quite a penguin (700 x 420) */
/** what he "saw himself": a big dirty-yellow bird, low in the water */
const lump = (ph: number) => (p: Pen) => { const r = Math.sin(ph * 6.283), Y = "#e0c050", D = "#b8923a"; p.poly([[470, 330], [520, 210 + 14 * r], [610, 176 + 20 * r], [640, 226 + 14 * r], [600, 330]], D, 13); p.poly([[90, 330], [110, 250], [180, 210], [420, 214], [540, 262], [570, 330]], Y, 13); p.poly([[180, 330], [170, 190 - 8 * r], [196, 96 - 8 * r], [270, 62 - 8 * r], [350, 92 - 8 * r], [376, 180 - 8 * r], [360, 330]], Y, 13); p.poly([[196, 118 - 8 * r], [60, 150 - 8 * r], [192, 178 - 8 * r]], "#f08a3c", 12); p.ell(250, 130 - 8 * r, 27, 29, "#fffef8", 8); p.ell(241, 132 - 8 * r, 10, 12, INKC, 0); p.stroke([[214, 92 - 8 * r], [280, 106 - 8 * r]], 13, INKC); };
const podium = (p: Pen) => { for (const [x, y, c, s] of [[250, 70, "#e8503c", "#c8ccd6"], [350, 30, "#33303c", "#c8ccd6"], [450, 74, "#3a9a92", "#c8ccd6"], [180, 130, "#f0b84a", "#c8ccd6"], [520, 136, "#8a5aa0", "#c8ccd6"]] as const) { p.stroke([[350 + (x - 350) * 0.4, 280], [x, y + 60]], 17, INKC); p.stroke([[350 + (x - 350) * 0.4, 280], [x, y + 60]], 8, s); p.ell(x, y + 34, 27, 36, c, 9); p.stroke([[x - 14, y + 30], [x + 14, y + 30]], 6, "#fbf4e4"); } p.poly([[90, 260], [610, 260], [640, 310], [60, 310]], "#a86a3a", 12); p.poly([[110, 310], [590, 310], [570, 800], [130, 800]], "#8a5230", 12); p.poly([[190, 380], [510, 380], [500, 700], [200, 700]], "#a86a3a", 9); };
/** the height chart (1100 x 1500): a = how far the penguin is drawn in, b = the 15 FT mark */
const chart = (a: number, b: number) => (p: Pen) => { const g = p.g; p.poly([[20, 20], [1080, 20], [1080, 1480], [20, 1480]], "#fbf4e0", 16); for (let k = 0; k <= 15; k++) { const y = 1400 - k * 84; p.stroke([[90, y], [k % 5 ? 140 : 190, y]], k % 5 ? 8 : 14, INKC); if (k % 5) { p.stroke([[200, y], [1040, y]], 3, "rgba(80,110,150,.25)"); } } p.stroke([[90, 1400], [90, 140]], 14, INKC); p.stroke([[60, 1400], [1050, 1400]], 12, INKC); label(p, "5", 246, 980, 84, INKC, "sans-serif", 100); label(p, "10", 256, 560, 84, INKC, "sans-serif", 120);
  if (b > 0) { g.save(); g.translate(270, 150); g.scale(b, b); label(p, "15 FT", 30, 76, 120, "#d8323a", "sans-serif", 300); g.restore(); p.stroke([[90, 140], [90 + 960 * Math.min(1, b), 140]], 12, "#d8323a"); }
  { const x = 330, y = 1400; p.ell(x, y - 430, 58, 62, "#fbf4e0", 13); p.ell(x, y - 270, 52, 110, "#6a86b0", 13); for (const s of [-1, 1]) { p.stroke([[x + s * 20, y - 166], [x + s * 26, y - 6]], 14, INKC); p.stroke([[x + s * 46, y - 330], [x + s * 74, y - 220]], 13, INKC); } p.ell(x - 18, y - 436, 7, 9, INKC, 0); p.ell(x + 22, y - 436, 7, 9, INKC, 0); p.ell(x, y - 404, 11, 13, INKC, 0); }
  if (a > 0) { const y0 = 1400 - 1290 * a; p.clip([[408, y0], [1074, y0], [1074, 1420], [408, 1420]], () => { g.save(); g.translate(322, 128); g.scale(0.92, 1.076); penguin({ mood: "mad", wing: 0.06 })(p); g.restore(); }); } };
/** the wanted notice; k ages the paper 0..1 (620 x 820) */
const poster = (k: number) => (p: Pen) => { const c = mix("#fbf4e0", "#c8a05c", k); p.poly([[14, 14], [606, 14], [600 - 20 * k, 806], [14, 800 - 14 * k]], c, 12); label(p, "WANTED", 310, 92, 124, "#c8302a", "serif", 540); p.poly([[90, 170], [530, 170], [530, 650], [90, 650]], mix("#a8d8e4", "#b8a878", k), 9); p.g.save(); p.clip([[96, 176], [524, 176], [524, 644], [96, 644]], () => { p.g.save(); p.g.translate(66, 178); p.g.scale(0.54, 0.54); penguin({ mood: "mad", wing: 0.05 })(p); p.g.restore(); }); p.g.restore(); label(p, "GIANT PENGUIN", 310, 722, 70, INKC, "serif", 540); if (k > 0) { p.g.save(); p.g.globalAlpha = 0.45 * k; p.g.fillStyle = "#a87838"; p.g.fillRect(20, 20, 580, 780); p.g.restore(); for (const [x, y] of [[470, 60], [60, 700]]) if (k > 0.6) p.ell(x, y, 40, 30, "rgba(120,76,36,.35)", 0); } p.ell(310, 26, 16, 16, "#d8383c", 7); };
const yearD = (y: string) => (p: Pen) => { p.poly([[14, 50], [306, 50], [306, 300], [14, 300]], "#fbf6ea", 11); p.poly([[14, 50], [306, 50], [306, 108], [14, 108]], "#c8302a", 9); for (const x of [90, 230]) p.stroke([[x, 26], [x, 72]], 13, INKC); label(p, y, 160, 206, 122, INKC, "sans-serif", 270); };
/** the monster shoe in close-up (900 x 640): a black high-top on a three-toed iron plate; tie 0..1 pulls the laces */
const shoe = (tie = 1, far = false) => (p: Pen) => { const g = p.g, I = far ? "#747c90" : "#8f98ac", L = far ? "#939cb0" : "#bcc4d4";
  p.poly([[300, 470], [560, 396], [760, 372], [820, 404], [770, 440], [560, 480]], "#6c7488", 13);
  p.poly([[60, 520], [96, 446], [330, 430], [560, 452], [800, 470], [872, 520], [826, 566], [600, 548], [500, 566], [640, 604], [660, 628], [560, 632], [330, 600], [110, 592]], I, 15); p.stroke([[120, 486], [330, 470], [560, 486], [780, 500]], 13, L); p.stroke([[360, 566], [580, 610]], 9, L);
  for (const [x, y] of [[140, 540], [470, 520]] as const) { p.ell(x, y, 20, 16, "#5a6276", 8); p.stroke([[x - 9, y - 4], [x + 9, y + 4]], 6, INKC); }
  p.poly([[150, 60], [330, 40], [348, 210], [470, 282], [560, 330], [576, 412], [548, 446], [150, 446], [134, 330]], far ? "#2c2934" : "#35323f", 15); p.poly([[470, 286], [562, 330], [580, 412], [548, 446], [440, 446], [430, 350]], "#f4f0e6", 11); p.poly([[132, 420], [584, 420], [580, 470], [136, 470]], "#fbf8ee", 11); p.stroke([[150, 446], [566, 446]], 7, "#d8402c"); p.ell(226, 236, 44, 44, "#f4f0e6", 9); { const s: P2[] = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - 1.571, r = i % 2 ? 14 : 32; s.push([226 + r * Math.cos(a), 236 + r * Math.sin(a)]); } p.poly(s, "#d8402c", 0); }
  for (let i = 0; i < 5; i++) { const y = 84 + 44 * i, x = 318 + (i > 2 ? (i - 2) * 30 : 0); p.stroke([[x - 30, y + 8], [x + 24, y - 4]], 17, INKC); p.stroke([[x - 30, y + 8], [x + 24, y - 4]], 9, "#fbf8ee"); }
  for (const s of [-1, 1]) { const q2: P2[] = [[330, 66], [330 + s * (50 + 60 * tie), 30 - 10 * tie], [330 + s * (80 + 130 * tie), 60 - 46 * tie]]; p.stroke(q2, 17, INKC); p.stroke(q2, 9, "#fbf8ee"); } g.globalAlpha = 1; };
const tagD = (p: Pen) => { p.stroke([[130, 0], [130, 70]], 12, INKC); p.poly([[30, 110], [130, 50], [230, 110], [230, 300], [30, 300]], "#f8e2a0", 11); p.ell(130, 92, 13, 13, "#8a5a34", 6); label(p, "30", 130, 180, 104, "#c8302a", "sans-serif", 180); label(p, "LBS", 130, 262, 56, INKC, "sans-serif", 180); };
const boxD = (k: number) => (p: Pen) => { p.poly([[40, 300 - 210 * k], [560, 300 - 210 * k], [530, 330 - 60 * k], [70, 330 - 60 * k]], "#d8a860", 11); if (k > 0.3) p.poly([[70, 270], [530, 270], [520, 316], [80, 316]], "#6a4224", 9); p.poly([[50, 310], [550, 310], [530, 560], [70, 560]], "#c08a48", 13); p.stroke([[60, 390], [544, 390]], 9, "#8a5a2c"); p.poly([[230, 420], [370, 420], [370, 500], [230, 500]], "#fbf4e4", 7); };
const magSmall = (p: Pen) => { p.poly([[10, 40], [200, 16], [390, 40], [390, 280], [200, 256], [10, 280]], "#e8b83c", 11); p.poly([[34, 64], [186, 44], [186, 236], [34, 256]], "#c8a878", 7); for (const [x, y] of [[80, 200], [120, 160], [90, 110]]) p.poly([[x, y - 22], [x + 16, y + 14], [x - 16, y + 14]], "#5a4030", 0); p.stroke([[200, 20], [200, 254]], 8, INKC); for (let i = 0; i < 5; i++) p.stroke([[226, 84 + 34 * i], [364, 92 + 34 * i]], 7, "#5a4a44"); };
/** the magazine page: dinosaur tracks in old river mud (820 x 1060); k pulses the tracks */
const page = (k: number) => (p: Pen) => { const g = p.g; p.poly([[14, 14], [806, 14], [806, 1046], [14, 1046]], "#fbf4e2", 13); label(p, "DINOSAUR TRACKS", 410, 88, 84, "#8a3a24", "serif", 720); p.clip([[60, 150], [760, 150], [760, 800], [60, 800]], () => { g.fillStyle = "#d8bc88"; g.fillRect(60, 150, 700, 650); g.fillStyle = "#a8d0dc"; g.fillRect(60, 150, 700, 170); g.fillStyle = "#c89a68"; g.beginPath(); g.moveTo(60, 330); g.lineTo(200, 240); g.lineTo(330, 300); g.lineTo(500, 220); g.lineTo(760, 320); g.lineTo(760, 360); g.lineTo(60, 360); g.fill(); g.fillStyle = "rgba(150,110,70,.35)"; for (let i = 0; i < 24; i++) { g.beginPath(); g.ellipse(80 + 680 * hh(i, 1), 380 + 400 * hh(i, 2), 50, 12, 0, 0, 7); g.fill(); } for (const [x, y, s, r] of [[330, 640, 0.92, 0.1], [520, 470, 0.7, 0.14], [340, 370, 0.5, 0.1], [470, 306, 0.36, 0.12]] as const) { g.save(); g.translate(x, y); g.rotate(r); g.scale(s * (1 + 0.1 * k), s * 0.8 * (1 + 0.1 * k)); g.translate(-150, -180); track(0.85)(p); g.restore(); } }); p.poly([[60, 150], [760, 150], [760, 800], [60, 800]], null, 11); for (let i = 0; i < 5; i++) p.stroke([[60, 856 + 36 * i], [i === 4 ? 460 : 750, 856 + 36 * i]], 9, "#8a7a70"); };
const handPt = (p: Pen) => { p.stroke([[330, 376], [226, 250]], 132, INKC); p.stroke([[330, 376], [226, 250]], 106, "#e8b83c"); p.stroke([[262, 206], [176, 278]], 50, INKC); p.stroke([[258, 210], [180, 274]], 26, "#fff3de"); p.stroke([[136, 150], [44, 44]], 60, INKC); p.stroke([[136, 150], [44, 44]], 36, "#fffaf4"); p.ell(172, 184, 68, 62, "#fffaf4", 12, 0, 360, 40); for (const [x, y] of [[196, 120], [226, 152], [232, 190]] as const) { p.stroke([[x - 34, y + 34], [x, y]], 46, INKC); p.stroke([[x - 34, y + 34], [x, y]], 26, "#fffaf4"); } p.stroke([[116, 214], [150, 238]], 48, INKC); p.stroke([[116, 214], [150, 238]], 26, "#fffaf4"); };
const bulbD = (p: Pen) => { for (let i = 0; i < 9; i++) { const a = Math.PI + (i * Math.PI) / 8; p.stroke([[150 + 104 * Math.cos(a), 140 + 104 * Math.sin(a)], [150 + 138 * Math.cos(a), 140 + 138 * Math.sin(a)]], 11, "#ffd84a"); } p.ell(150, 140, 74, 78, "#ffe680", 11); p.poly([[116, 206], [184, 206], [176, 264], [124, 264]], "#c8ccd6", 9); p.stroke([[120, 236], [180, 236]], 7, "#6c7488"); };
const lantern = (p: Pen) => { p.arc(100, 70, 46, 54, 180, 360, 11); p.poly([[56, 70], [144, 70], [136, 96], [64, 96]], "#5a6276", 9); p.poly([[60, 96], [140, 96], [146, 220], [54, 220]], "#ffe28a", 9); p.poly([[100, 124], [124, 180], [100, 206], [76, 180]], "#ff9a3c", 5); p.poly([[44, 220], [156, 220], [150, 254], [50, 254]], "#5a6276", 9); };
const oarD = (p: Pen) => { p.stroke([[40, 20], [40, 620]], 26, INKC); p.stroke([[40, 20], [40, 620]], 14, "#c88a4a"); p.poly([[14, 560], [66, 560], [72, 760], [8, 760]], "#c88a4a", 9); };
const eyesD = (k: number, look: number) => (p: Pen) => { p.g.fillStyle = "#0b0d20"; p.g.fillRect(0, 0, 900, 1600); const RIM = "#6c86d8", B = "#2a3466", H = "#1a2250", rim = (P: P2[], c: string, w: number) => { p.stroke([...P, P[0]], w * 2, RIM); p.poly(P, c, 0); }; rim([[404, 830], [496, 830], [640, 900], [690, 1040], [700, 1600], [200, 1600], [210, 1040], [260, 900]], "#222b58", 9); rim([[372, 856], [450, 960], [528, 856], [500, 830], [400, 830]], "#323e7a", 7); rim([[276, 800], [258, 640], [300, 520], [450, 476], [600, 520], [642, 640], [624, 800]], H, 9); p.ell(450, 712, 156, 150, B, 0); p.poly([[290, 700], [300, 590], [400, 560], [520, 566], [606, 620], [612, 700], [560, 636], [440, 620], [350, 640]], H, 0); for (const s of [-1, 1]) { const x = 450 + s * 70; if (k < 0.1) p.stroke([[x - 48, 716], [x + 48, 716]], 13, "#fdf8ec"); else { p.ell(x, 716, 58, 66 * k, "#ffffff", 0); p.ell(x + 20 * look, 720, 17, 19 * k, "#07060d", 0); } } };
const paperD = (p: Pen) => { p.poly([[14, 20], [586, 14], [590, 450], [10, 456]], "#f4eede", 11); label(p, "GIANT PENGUIN!", 300, 84, 86, INKC, "serif", 530); p.poly([[40, 140], [290, 138], [290, 420], [40, 424]], "#b8c8cc", 8); p.g.save(); p.clip([[44, 144], [286, 142], [286, 416], [44, 420]], () => { p.g.save(); p.g.translate(20, 138); p.g.scale(0.32, 0.32); penguin({ mood: "mad", wing: 0.3 })(p); p.g.restore(); }); p.g.restore(); for (let i = 0; i < 7; i++) p.stroke([[318, 152 + 42 * i], [560, 151 + 42 * i]], 9, "#8a8088"); };
const camD = (p: Pen) => { p.poly([[20, 60], [220, 60], [220, 190], [20, 190]], "#33303c", 11); p.ell(120, 126, 46, 46, "#7cc4dc", 10); p.ell(120, 126, 20, 20, "#2a3a5a", 0); p.ell(196, 30, 34, 30, "#fbf4e4", 9); };
const burst = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 4, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,240,.7)"); gr.addColorStop(1, "rgba(255,255,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const cone = (p: Pen) => { p.poly([[40, 110], [120, 110], [80, 250]], "#d8a050", 9); p.ell(80, 90, 50, 46, "#f8b0c0", 9); };
void fxStars; void fxPuff; void stampMark; void thought; void fxDrum; void glide01; void smooth;

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < 1.0) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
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

  const pg = (o: PO, at: V3, hgt: number, extra: Partial<FxPlace> = {}, al = 1) => { const k: PO = { ...o, wing: q(o.wing ?? 0, 16), wingR: q(o.wingR ?? o.wing ?? 0, 16), beak: q(o.beak ?? 0, 6), look: q(o.look ?? 0, 4) }; fx2("pg" + al + JSON.stringify(k), 1400, 1200, penguinW(k, al), [at[0], at[1] + hgt * 0.485, at[2]], hgt * (14 / 12), { yaw: 0, ...extra }); };
  /** a track on the sand; face = the way the toes point (radians, 0 = away from the lens, PI = toward it) */
  const pr = (x: number, z: number, face: number, w = 0.62, deep = 0.62) => fx2(`tk${deep}`, 300, 360, track(deep), O3(x, sandY(z) + (z < -7 ? 0.07 : 0.035), z), w, { flat: true, rot: face, soft: true });
  const surf = (a = 0.85, n = 3) => { for (let k = -n; k <= n; k++) for (const [m, ph] of [[0, 0], [1, 2.4]] as const) { const z = -8.55 + 0.42 * Math.sin(t * 1.1 + ph + k * 0.7) - 1.6 * m; fx2(`fm${(k + 9) % 3}${m}${a}`, 1024, 140, foam((k + 9) % 3 + 3 * m, a * (m ? 0.6 : 1)), O3(k * 9.6 + 1.5 * m, SEA + 0.05 + 0.012 * m, z), 10, { flat: true, soft: true }); } };
  const spl = (at: V3, t0: number, w = 1.4, life = 0.6) => { const u = (t - t0) / life; if (u >= 0 && u < 1) fx2(`sp${q(u, 10)}`, 600, 500, splash(q(u, 10)), [at[0], at[1] + w * 0.38, at[2]], w); };
  const side = (i: number, o: Outfit, key: string, at: V3, so: SideOpts, mirror = false, bl = true) => { out.places.push(person(cam, { i, o, okey: key }, at[0], at[1], at[2], { side: true, mirror }, {}, { blink: lidAt(t, i), ...so })); if (bl) blob(out, at[0], O3(0, 0, 0)[1], at[2], 1); };
  const moonAt = (x: number, y: number, z: number, w: number) => fx2("moon", 400, 400, moonDraw, O3(x, y, z), w, { soft: true });
  const popF = (key: string, cw: number, ch: number, d: (p: Pen) => void, at: V3, w: number, t0: number, extra: Partial<FxPlace> = {}) => { const k = pop(t, t0); if (k > 0.02) fx2(key, cw, ch, d, at, w * k, extra); };
  const wisps = (n: number, y: number) => { for (let k = 0; k < n; k++) { const u = (((t * (0.35 + 0.1 * (k % 3)) + hh(k, 41)) % 1) + 1) % 1, a = q(0.6 * Math.min(1, u * 5, (1 - u) * 5), 6); fx2(`ws${k % 3}${a}`, 400, 300, smokeDraw((k % 3) + 1, a, "255,255,255"), O3(9 - 18 * u, y + 3.4 * (hh(k, 42) - 0.6), -4 - 7 * hh(k, 43)), 2.6 + 1.6 * hh(k, 44), { soft: true }); } };
  const B0 = { blob: false };
  if (s.set === "beach") surf(s.light === "night" ? 0.45 : 0.85, id === 32 ? 4 : 3);

  switch (id) {
    case 1: { // a quiet drink; behind him, something rises out of the sea
      veh("deck", "#e8503c", O3(0.0, 0, -3.0)); const sh = t > 1.2; P(1, HAWAII, "haw", O3(0, 0.3, -2.86), { mode: "sit", expr: ex<Expr>(t, [0, "smile_closed"], [0.75, "neutral"], [1.2, "shock"]), look: sh ? 1 : 0, headTilt: q(sh ? 5 : 2 * Math.sin(t * 3), 4) }, B0); held("gls", 200, 230, glass(0.7), O3(0, 0.1, -2.86), 0.42, 0.72 + 0.06 * Math.sin(t * 4), 0.12, 0.26, { rot: sh ? 0.5 : 0.05 });
      const u = smooth((t - 0.05) / 1.25); pg({ wing: 0.1 + 0.25 * u, beak: t > 1.1 ? 0.5 : 0, mood: "mad", look: -0.2 }, O3(1.5, lerp(-7.4, -2.1, u), -15), 7.4); for (let k = 0; k < 5; k++) spl(O3(1.5 + (k - 2) * 1.15, SEA, -14.8), 0.05 + 0.24 * ((k * 3) % 5), 2.6, 0.7); break;
    }
    case 2: { // it comes ashore, and everybody leaves
      const u = clamp01((t - 1.67) / 2.05), st = (t - 1.75) / 0.6, n = Math.floor(st), k = st - n; pg({ wing: 0.32 + 0.16 * Math.sin(t * 9), wingR: 0.32 - 0.16 * Math.sin(t * 9), beak: t > 2.0 ? 0.75 + 0.25 * Math.sin(t * 20) : 0.2, mood: "mad" }, O3(0.1, sandY(-10.6 + 2.9 * u) + 0.32 * Math.sin(Math.PI * clamp01(k)), -10.6 + 2.9 * u), 6.4, { rot: 0.055 * (n % 2 ? 1 : -1) * Math.sin(Math.PI * clamp01(k)) }); for (let j = 0; j < 4; j++) for (const sd of [-1, 1]) spl(O3(sd * 1.5, SEA, -9.0 + 0.5 * j), 1.75 + 0.6 * j, 2.2, 0.55);
      for (const [i, x0, vx, z0] of [[1, -0.9, -0.35, -5.6], [2, 1.0, 0.45, -6.2], [3, -1.7, -0.5, -4.2], [4, 1.9, 0.6, -4.4], [0, 0.3, -0.75, -6.6]] as const) { const v = t - 1.67; P(10 + i, FOLK(i), `fk${i}`, O3(x0 + 0.5 * vx * v, 0.06 * Math.abs(Math.sin(t * 10 + i)), z0 + 1.0 * v), { mode: "stroll", phase: run2(i, 2.4), expr: "shock", ...([{ gl: [-0.3, 1.72], gr: [0.3, 1.74] }, { gl: [-0.44 - 0.1 * Math.sin(t * 13), 1.9], gr: [0.46 + 0.1 * Math.sin(t * 12), 1.95] }, { prop: "point" }, { gl: [-0.4, 1.95 + 0.1 * Math.sin(t * 14)] }, { gl: [-0.26, 1.7], gr: [0.44, 1.9 + 0.12 * Math.sin(t * 12)] }][i] as Partial<FrontOpts>), over: false }); } break;
    }
    case 3: { // no penguin: a track, and a crab going about its day
      const u = (t - 3.73) / 0.75, pa = q(0.95 * Math.max(0, 1 - u) ** 2.4, 50); if (pa > 0) for (let k = 0; k < 6; k++) fx2(`pf${k % 3}${pa}`, 400, 300, smokeDraw((k % 3) + 1, pa, "255,252,244"), O3(0.5 * Math.cos(k), 0.25 + 0.3 * u, -2.0 + 0.35 * Math.sin(k)), 0.9 + 0.9 * u, { soft: true }); pr(0, -2.05, 0.12 + Math.PI, 0.95, 0.7); fx2(`crb${PH(t, 3, 6)}`, 300, 200, crab(PH(t, 3, 6)), O3(lerp(-0.85, 0.5, clamp01((t - 3.9) / 1.95)), 0.13, -1.42 + 0.05 * Math.sin(t * 5)), 0.34); break;
    }
    case 4: { // dawn: they walk out of the sea by themselves
      for (let k = 0; k < 12; k++) { const t0 = 6.75 + 0.155 * k; if (t < t0) continue; const z = -8.4 + 0.98 * k, x = -0.15 + (k % 2 ? 0.34 : -0.34) + 0.05 * k; pr(x, z, Math.PI + 0.06 * (k % 2 ? 1 : -1), 0.8, 0.7); if (k < 2) spl(O3(x, SEA, z), t0, 1.0, 0.5); else dust(`p${k}`, O3(x, 0, z), t0, 0.4, 0.45); }
      P(1, FOLK(5), "fish", O3(-2.1, 0, -3.9), stand(ex<Expr>(t, [0, "whistle"], [7.25, "neutral"], [7.8, "shock"]), { look: t > 7.2 ? 1 : 0, headTilt: q(2 * Math.sin(t * 3), 4) })); tool("rod", 230, 880, rodD, O3(-2.1, 0, -3.9), 0.62, 0.1 + 0.04 * Math.sin(t * 2) + (t > 7.8 ? 0.25 : 0), 48, 560, 0.42, 1.05); flyers(-2, 7, -16, 3, 6); break;
    }
    case 5: { // one, two, three toes; fourteen inches
      const w = 0.8, X = 0, Z = -1.75; pr(X, Z, Math.PI, w, 0.7); for (const [n, cx, cy, t0] of [[1, 262, 92, T_3(0)], [2, 150, 14, T_3(1)], [3, 38, 92, T_3(2)]] as const) popF(`fl${n}`, 210, 300, flagN(n), O3(X - ((cx - 150) / 300) * w, 0.2, Z + ((180 - cy) / 300) * w + 0.03), 0.28, t0); const u = clamp01((t - TT.T_14) / 0.5); if (u > 0) fx2(`tp${q(u, 12)}`, 900, 200, tapeD(q(u, 12)), O3(0, 0.05, Z + 0.52), 1.0, { flat: true });
      P(1, COPF(0), "cop0", O3(0.1, 0, -3.35), stand(ex<Expr>(t, [0, "neutral"], [9.75, "nervous"], [10.9, "shock"]), { headTilt: q(4 * Math.sin(t * 2.2), 4), look: t < 10.2 ? -1 : 1, wave: undefined })); if (t > 10.9) sweat(O3(0.1, 0, -3.35)); P(2, COPF(1), "cop1", O3(-0.8, 0, -4.4), stand("shock", { headTilt: q(2 * Math.sin(t * 3 + 1), 4), look: 1 })); break;
    }
    case 6: { // two miles of it. then nothing
      const x = patrolX(t), end = 6.55; for (let k = -6; k < 60; k++) { const px = k * 0.62; if (px > end) break; if (Math.abs(px - x) < 6) pr(px, -1.75 + (k % 2 ? 0.27 : -0.27), -Math.PI / 2, 0.72, 0.7); } const stop = t > 13.95; const at = O3(x, 0, -3.0);
      if (!stop) { walker(1, COPF(0), "cop0", at, 1, 0, "stern", 1.7); walker(2, COPF(1), "cop1", O3(x - 0.92, 0, -3.6), 1, 0, "nervous", 1.6); } else { P(1, COPF(0), "cop0", at, stand("shock", { look: Math.sin(t * 9) > 0 ? 1 : -1, headTilt: q(5 * Math.sin(t * 9), 4) })); P(2, COPF(1), "cop1", O3(x - 0.92, 0, -3.6), stand("nervous", { look: 1 })); } flyers(x + 1, 6.5, -18, 3, 6); break;
    }
    case 7: { // his doorstep, three mornings running
      const f0 = t - TT.T_AG2 - 0.12;
      const at = O3(30, 0, -3.1), n = t >= TT.T_AG2 ? 3 : t >= TT.T_AG1 ? 2 : t >= TT.T_BACK ? 1 : 0; for (let k = 0; k < n * 4; k++) { const c = Math.floor(k / 4), j = k % 4, t0 = [TT.T_BACK, TT.T_AG1, TT.T_AG2][c] + 0.06 * j; if (t > t0) { const x = 30 + [-0.55, 0.62, 0.02][c] + (j % 2 ? 0.17 : -0.17), z = -2.3 + 0.62 * j; pr(x, z, Math.PI, 0.5, 0.7); dust(`h${k}`, O3(x, 0, z), t0, 0.25, 0.35); } }
      P(1, ROBE, "robe", at, stand(ex<Expr>(t, [0, "yawn"], [TT.T_BACK + 0.1, "neutral"], [TT.T_AG1 + 0.05, "nervous"], [TT.T_AG2 + 0.05, "shock"]), { ...(f0 <= 0 ? { gr: [0.46, 1.06] as [number, number] } : {}), headTilt: q(t > TT.T_AG2 ? 4 * Math.sin(t * 14) : 2 * Math.sin(t * 3), 4) })); const f = Math.max(0, t - TT.T_AG2 - 0.12); held("mug", 190, 160, mug, at, 0.52, Math.max(0.08, 1.12 - 4.9 * f * f), 0.12, 0.24, { rot: -Math.min(1.9, 5 * f) }); break;
    }
    case 8: { // the whole beach turns out
      for (let k = 0; k < 5; k++) pr(-1.4 + 0.66 * k, -1.7 + (k % 2 ? 0.22 : -0.22), -Math.PI / 2, 0.66, 0.7); for (const [i, x, z, e] of [[3, 0.98, -4.9, "laugh"], [0, -0.68, -4.7, "nervous"], [1, -1.12, -3.3, "shock"], [2, -0.18, -3.6, "grin"], [4, 1.5, -3.8, "shock"]] as const) { const at = O3(x, 0.05 * Math.abs(Math.sin(t * 5 + i)), z); P(10 + i, FOLK(i), `fk${i}`, at, stand(e, { headTilt: q(4 * Math.sin(t * 4 + i), 4), wave: i === 4 ? q(0.5 + 0.35 * Math.sin(t * 9), 6) : undefined, prop: i === 1 ? "point" : undefined, look: x < 0 ? 1 : -1 })); }
      const pa = O3(0.66, 0, -2.95); P(9, FOLK(9), "phot", pa, stand("smile", { prop: "hold", headTilt: q(3 * Math.sin(t * 3), 4) })); held("cam", 240, 210, camD, pa, 0.02, 1.02, 0.13, 0.36); for (const tf of [17.55, 18.45]) { const u = (t - tf) / 0.22; if (u >= 0 && u < 1) held(`fl${q(u, 4)}`, 400, 400, burst, pa, 0.14, 1.22, 0.2, 1.5 * (1 - 0.5 * u), { soft: true }); } held("icc", 160, 260, cone, O3(-0.18, 0, -3.6), 0.27, 0.84, 0.12, 0.2); flyers(2, 7, -18, 3, 6); break;
    }
    case 9: case 14: { // the little yellow plane
      const by = 0.09 * Math.sin(t * 2.6), rl = 0.05 * Math.sin(t * 1.9), Y = FLY + by, sc = 0.62; out.cars.push({ kind: "cub", color: "", x: O3(0, 0, 0)[0], y: Y, z: O3(0, 0, 0)[2], yaw: Math.PI / 2, roll: rl }); wisps(7, FLY); const F = (i: number, o: Outfit, k: string, x: number, fo: FrontOpts) => P(i, o, k, O3(x, Y + 0.18 - rl * 0.3, 0.05), fo, { scale: sc, blob: false });
      for (let k = 0; k < 7; k++) { const u = ((t * 2.2 + hh(k, 7)) % 1 + 1) % 1; card(out, "spd", 300, 24, (p) => p.stroke([[6, 12], [294, 12]], 9, "rgba(255,255,255,.9)"), O3(4.2 - 8.4 * u, Y - 1.1 + 3.4 * hh(k, 41), -1.6), 1.1, 0.09, { yaw: 0, soft: true }); }
      if (id === 9) { const see = t > 20.0; F(3, PILOT(1), "pl1", -0.45, stand(see ? "shock" : "whistle", { look: see ? 1 : 0, headTilt: q(3 * Math.sin(t * 5), 4) })); F(4, PILOT(0), "pl0", 0.72, stand(ex<Expr>(t, [0, "neutral"], [T9, "shock"]), { look: see ? -1 : 0, headTilt: q(see ? 6 * Math.sin(t * 8) : 2 * Math.sin(t * 3), 4) })); popF("ex1", 220, 230, mark("!"), O3(0.14, Y + 1.24, 0.6), 0.26, 20.1); }
      else { F(3, PILOT(0), "pl0", 0.72, stand("nervous", { look: -1, headTilt: q(2 * Math.sin(t * 3), 4) })); F(5, SAND, "snd", -0.42, stand(ex<Expr>(t, [0, "neutral"], [29.1, "grin"]), { gl: [-0.14, 0.5], gr: [0.14, 0.5], over: false, headTilt: q(4 * Math.sin(t * 2.6), 4) })); fx2("bin", 280, 190, binoc, O3(-0.42 + 0.02 * Math.sin(t * 5), Y + 1.05, 0.34), 0.3, { rot: 0.1 * Math.sin(t * 2.4) }); } break;
    }
    case 10: { // there it goes, minding its own business
      const u = t - 20.87, x = -2.6 + 1.9 * u; pg({ mood: "calm", look: 1, wing: 0.1, blink: u > 0.75 && u < 0.87 }, O3(x, -3.9 + 0.12 * Math.sin(t * 3), -13), 7.0, { rot: 0.04 * Math.sin(t * 3) }); for (let k = 0; k < 7; k++) { const v = (((t * 0.9 + k / 7) % 1) + 1) % 1; fx2(`fw${k % 3}`, 1024, 140, foam(k % 3, 0.8), O3(x - 0.6 - 4.6 * v, 0.06, -12.6 + (k % 2 ? 1.6 : -0.6) * v), 2.6 + 2.2 * v, { flat: true, soft: true }); } fx2("fwf", 1024, 140, foam(1, 0.95), O3(x, 0.1, -12.7), 5.2, { flat: true, soft: true });
      veh("car", "#e8503c", O3(3.4, 4.72, -25.2), Math.PI / 2); for (const [i, px, e] of [[2, 1.0, "shock"], [5, 0.1, "laugh"], [1, 5.8, "shock"]] as const) P(10 + i, FOLK(i), `fk${i}`, O3(px, 5.0 + 0.1 * Math.abs(Math.sin(t * 8 + i)), -23.6), stand(e, { wave: q(0.5 + 0.4 * Math.sin(t * 9 + i), 6) }), B0); flyers(-1, 9, -18, 3, 5); break;
    }
    case 11: { // the expert
      const z = lerp(-5.6, -3.3, clamp01((t - 22.45) / 1.2)), at = O3(0, 0, z), go2 = t < 23.6; P(5, SAND, "snd", at, go2 ? { mode: "march", phase: run2(1, 1.9), expr: "stern" } : stand("proud", { headTilt: q(2 * Math.sin(t * 4), 4) })); held("sui", 300, 250, suitcase, at, 0.47, 0.72, 0.1, 0.46, { rot: 0.08 * Math.sin(t * 8) }); veh("car", "#3f74bc", O3(1.75, 0, -7.3), -0.5); for (const [i, x, zz, e] of [[1, -1.1, -5.4, "smile"]] as const) P(10 + i, FOLK(i), `fk${i}`, O3(x, 0, zz), stand(e, { look: x < 0 ? 1 : -1, headTilt: q(3 * Math.sin(t * 4 + i), 4) })); break;
    }
    case 12: { // on the air
      const at = Rm(0, 0, 0, -2.05); P(5, SAND, "snd", at, stand(ex<Expr>(t, [0, "neutral"], [24.3, "proud"], [25.0, "grin"], [25.7, "laugh"], [26.3, "proud"]), { headTilt: q(5 * Math.sin(t * 5), 4), wave: t > 25.0 ? q(0.35 + 0.25 * Math.sin(t * 7), 6) : undefined }), B0); fx2("mic", 200, 430, micD, Rm(0, -0.38, 1.17, -1.05), 0.22); for (let k = 0; k < 3; k++) { const u = (((t * 1.4 + k / 3) % 1) + 1) % 1; if (t > 23.9) fx2("wvL", 200, 200, waveArc(-1), Rm(0, -0.56 - 0.3 * u, 1.3, -1.06), 0.12 + 0.2 * u); } glowAt(Rm(0, 1.0, 2.3, -2.5), 1.5); motes(10, Rm(0, 0, 0, 0)[0], 1.0, Rm(0, 0, 0, -1.6)[2], 2); break;
    }
    case 13: { // one enormous eye
      const at = O3(0, 0, -2.0); P(5, SAND, "snd", at, stand(ex<Expr>(t, [0, "neutral"], [27.9, "smile"]), { headTilt: q(3 * Math.sin(t * 3), 4), wave: 0.3 }), B0); const lk = t < 27.5 ? -0.8 : t < 27.95 ? 0.8 : 0, bl = Math.abs(t - 27.95) < 0.06; held(`ln${lk}${bl}`, 510, 510, lensD(lk, bl), at, 0.2 + 0.02 * Math.sin(t * 4), 1.47 + 0.015 * Math.sin(t * 5), 0.14, 0.62); held("cst", 345, 360, cast3, at, -0.3, 0.86 + 0.02 * Math.sin(t * 3), 0.16, 0.46, { rot: 0.12 + 0.05 * Math.sin(t * 2.5) }); break;
    }
    case 15: { // whatever that was
      const c = camAt(15, t * FPS), d = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], L = Math.hypot(...d), m = 0.5; fx2("bmask", 720, 1280, binoMask, [c.pos[0] + (d[0] / L) * m, c.pos[1] + (d[1] / L) * m, c.pos[2] + (d[2] / L) * m], 0.2); const ph = PH(t, 0.8, 16), by = -0.25 + 0.12 * Math.sin(t * 5); fx2(`lp${ph}`, 700, 420, lump(ph), O3(0.6, 0.55 + by, -8), 2.6); fx2("fwb", 1024, 140, foam(2, 0.9), O3(0.6, 0.12, -7.6), 3.6, { flat: true, soft: true }); for (let k = 0; k < 3; k++) spl(O3(0.2 + 0.5 * k, 0.05, -7.6), 29.7 + 0.42 * k, 1.1, 0.5); break;
    }
    case 16: { // a verdict
      const at = Rm(3, 0, 0, -2.2); P(5, SAND, "snd", at, stand(ex<Expr>(t, [0, "stern"], [31.4, "proud"], [32.1, "stern"]), { say: says(32.65 * FPS, 34.3 * FPS), headTilt: q(3 * Math.sin(t * 4), 4), wave: t > 31.5 ? 0.75 : undefined }), B0); fx2("pod", 700, 810, podium, Rm(3, 0, 0.62, -1.55), 0.98); for (const [k, tf] of [31.15, 31.5, 31.8, 32.2, 32.45].entries()) { const u = (t - tf) / 0.2; if (u >= 0 && u < 1) fx2(`fb${q(u, 4)}`, 400, 400, burst, Rm(3, [-0.62, 0.6, -0.66, 0.62, -0.6][k], [2.0, 1.85, 1.0, 1.05, 1.9][k], -1.1), 0.85 * (1 - 0.4 * u), { soft: true }); } break;
    }
    case 17: { // fifteen feet of it
      const a = q(smooth((t - 32.62) / 0.35), 14), b = q(Math.min(1.1, pop(t, 33.28)), 10); wall(`ch${a}${b}`, 1100, 1500, chart(a, b), Rm(3, -0.3, 1.62, -3.5), 1.78); const at = Rm(3, 0.6, 0, -2.75); P(5, SAND, "snd", at, stand(ex<Expr>(t, [0, "proud"], [33.3, "grin"]), { say: says(32.65 * FPS, 34.3 * FPS), headTilt: q(3 * Math.sin(t * 4), 4), look: -1, facing: -1 }), B0); break;
    }
    case 18: { // in Florida
      const u = Math.sin(t * 3); fx2("deckb", 40, 40, () => {}, O3(-15, -5, -3), 0.01); veh("deck", "#3fa078", O3(-15, 0, -3.25), 0, { s: 1.25 }); pg({ mood: "calm", shades: true, shirt: true, wing: 0.12, wingR: 0.32 + 0.04 * u }, O3(-15, 0.05, -2.9), 2.15, { rot: 0.02 * u }); fx2("gl8", 200, 230, glass(0.8), O3(-14.24, 1.5 + 0.03 * u, -2.75), 0.32, { rot: 0.04 * u }); blob(out, ...O3(-15, 0, -2.9), 1.7); flyers(-14, 6, -20, 2, 5); break;
    }
    case 19: { // forty years on the board
      const k = q(clamp01((t - 36.1) / 2.5), 10), y = Math.round(lerp(1948, 1988, clamp01((t - 36.2) / 2.3))); wall(`ps${k}`, 620, 820, poster(k), Rm(2, -0.42, 2.0, -3.8), 1.2, { rot: 0.03 + 0.05 * k }); wall(`yr${y}`, 320, 316, yearD(String(y)), Rm(2, 0.58, 2.42, -3.8), 0.66); if (k > 0.45) wall("cw", 300, 300, cobweb, Rm(2, -0.78, 2.32, -3.7), 0.5 * clamp01((k - 0.45) * 3)); const old = t > 37.45, at = Rm(2, 0.62, 0, -2.9); P(old ? 7 : 1, COPF(old ? 2 : 0), old ? "copo" : "cop0", at, stand(ex<Expr>(t, [0, "stern"], [37.1, "tired"], [37.45, "tired"], [38.3, "sleep"]), { look: -1, headTilt: q(t > 38.2 ? 9 : 2 * Math.sin(t * 2), 4), wave: undefined }), B0); held("mug", 190, 160, mug, at, 0.27, 0.78, 0.12, 0.22); dust("ag", Rm(2, 0.62, 0.8, -2.8), 37.4, 0.5, 0.5); break;
    }
    case 20: { // Tony
      const at = Rm(1, 0, 0, -2.5); wall("y88", 320, 316, yearD("1988"), Rm(1, -0.95, 2.3, -3.8), 0.5); P(6, TOLD, "told", at, stand(ex<Expr>(t, [0, "neutral"], [40.7, "smile"], [41.4, "grin"]), { headTilt: q(3 * Math.sin(t * 2.6), 4), look: t < 40.6 ? -1 : 0, wave: t > 41.35 ? q(0.55 + 0.2 * Math.sin(t * 10), 6) : 0.25 }), B0); motes(12, Rm(1, 0, 0, 0)[0], 1.0, Rm(1, 0, 0, -1.8)[2], 2.4); fx2("bxc", 600, 580, boxD(0), Rm(1, 0.68, 1.2, -1.5), 0.55); break;
    }
    case 21: { // the box
      const k = q(smooth((t - 43.0) / 0.35), 8); P(6, TOLD, "told", Rm(1, 0.47, 0, -2.45), stand(ex<Expr>(t, [0, "smile"], [43.0, "grin"]), { look: -1, headTilt: q(3 * Math.sin(t * 4), 4) }), B0); const ra = Rm(1, -0.47, 0, -2.45); P(8, REP, "rep", ra, stand(ex<Expr>(t, [0, "neutral"], [43.3, "shock"]), { look: 1, headTilt: q(t > 43.3 ? -5 : 2 * Math.sin(t * 3), 4) }), B0); fx2(`bx${k}`, 600, 580, boxD(k), Rm(1, 0, 1.2, -1.45), 0.62); if (k > 0) glowAt(Rm(1, 0, 1.45, -1.5), 1.3 * k); break;
    }
    case 22: { // the shoes
      const d1 = clamp01((t - 44.42) / 0.16), d2 = clamp01((t - (TT.T_IRON - 0.18)) / 0.16), yS = 0.96 + 0.265, bnc = (t0: number) => 0.03 * Math.max(0, Math.sin((t - t0) * 24)) * Math.exp(-9 * Math.max(0, t - t0)); if (d2 > 0) fx2("shB", 900, 640, shoe(0.3, true), Rm(1, 0.1, yS + 0.05 + 0.9 * (1 - d2 * d2) + bnc(TT.T_IRON), -1.82), 0.78); if (d1 > 0) fx2("shA", 900, 640, shoe(0.3), Rm(1, -0.06, yS + 0.9 * (1 - d1 * d1) + bnc(44.58), -1.45), 0.78); dust("s1", Rm(1, 0, 0.96, -1.4), 44.58, 0.3, 0.5); dust("s2", Rm(1, 0, 0.96, -1.5), TT.T_IRON, 0.35, 0.5); popF("tag", 260, 310, tagD, Rm(1, 0.3, 1.52, -1.3), 0.3, TT.T_THIRTY, { rot: 0.14 * Math.sin((t - TT.T_THIRTY) * 7) * Math.exp(-0.9 * Math.max(0, t - TT.T_THIRTY)) }); break;
    }
    case 23: { // the boss
      const aa = Rm(1, -0.4, 0, -2.45); P(7, AL, "al", aa, stand(ex<Expr>(t, [0, "neutral"], [48.9, "smile"], [49.4, "shock"]), { headTilt: q(3 * Math.sin(t * 3), 4), prop: "hold" }), B0); held("mgs", 400, 290, magSmall, aa, 0.0, 0.98 + 0.01 * Math.sin(t * 4), 0.16, 0.56); P(6, TONY, "tony", Rm(1, 0.5, 0, -2.55), stand(ex<Expr>(t, [0, "whistle"], [49.2, "neutral"]), { look: t > 49.0 ? -1 : 0, headTilt: q(t > 49.0 ? -6 : 2 * Math.sin(t * 4), 4), wave: 0.3 }), B0); wall("y48", 320, 316, yearD("1948"), Rm(1, 0.24, 2.12, -3.8), 0.4); break;
    }
    case 24: { // the page
      const k = q(t > 51.0 ? 0.5 + 0.5 * Math.sin((t - 51) * 9) : 0, 4); fx2(`pgm${k}`, 820, 1060, page(k), Rm(1, 0, 1.2, -0.95), 0.56, { rot: 0.03 * Math.sin(t * 1.5) }); const u = smooth((t - 50.4) / 0.4); fx2("hnd", 400, 420, handPt, Rm(1, lerp(0.6, 0.2, u) + 0.01 * Math.sin(t * 9), lerp(0.7, 0.98, u), -0.88), 0.27); break;
    }
    case 25: case 26: { // the look
      const al = id === 25, t0 = al ? 52.2 : 53.43, tk = al ? TT.T_ALL + 0.35 : TT.T_TOL + 0.45; P(al ? 7 : 6, al ? AL : TONY, al ? "al" : "tony", Rm(1, 0, 0, -2.2), stand(ex<Expr>(t, [t0, "neutral"], [tk, "smile"], [tk + 0.4, "grin"]), { look: t > t0 + 0.3 ? (al ? 1 : -1) : 0, facing: t > t0 + 0.3 ? (al ? 1 : -1) : 0, headTilt: q(t > tk ? 4 : 1, 4) }), B0); if (!al) popF("blb", 300, 280, bulbD, Rm(1, 0.02, 2.02, -2.15), 0.36, 54.2); break;
    }
    case 27: { // rowing out under the moon
      moonAt(3.4, 15, -70, 17); const x = 0.2 - 0.32 * (t - 54.83) * 1.5, by = 0.04 * Math.sin(t * 2.6), ph = t * 4.2; veh("boat", "", O3(x, SEA - 0.12 + by, -19), Math.PI / 2, { roll: 0.02 * Math.sin(t * 2.6) }); const st = Math.sin(ph); P(7, AL, "al", O3(x + 0.55, SEA + 0.06 + by, -19.05), { mode: "sit", expr: st > 0.3 ? "pained" : "neutral", tilt: q(7 * st, 4), gl: [0.12 + 0.12 * st, 0.5], gr: [0.3 + 0.12 * st, 0.56] }, B0); P(6, TONY, "tony", O3(x - 0.75, SEA + 0.06 + by, -19.05), { mode: "sit", expr: "grin", look: 1, gl: [-0.2, 0.44], gr: [0.24, 0.46], headTilt: q(3 * Math.sin(t * 4), 4) }, B0); { const rr = 0.75 + 0.4 * st, hx = x + 0.55 + 0.21 + 0.12 * st, hy = SEA + 0.06 + 0.58 + by; fx2("oar", 80, 780, oarD, O3(hx + 0.62 * Math.sin(rr), hy - 0.62 * Math.cos(rr), -18.1), 0.17, { rot: rr }); } fx2("shB", 900, 640, shoe(0.3), O3(x - 0.74, SEA + 0.62 + by, -18.8), 0.5, { rot: 0.1 }); for (let k = 0; k < 3; k++) fx2(`fn${k}`, 1024, 140, foam(k, 0.5), O3(x + 1.6 + 1.3 * k, SEA + 0.05, -18.4 - 0.4 * k), 2.4, { flat: true, soft: true }); break;
    }
    case 28: { // lacing up
      const by = 0.03 * Math.sin(t * 2.6), k = q(0.5 + 0.5 * Math.sin((t - 56.5) * 11), 6); moonAt(-4, 13, -70, 15); veh("boat", "", O3(-0.2, SEA - 0.12 + by, -16.2), Math.PI / 2, { roll: 0.02 * Math.sin(t * 2.6) }); P(6, TONY, "tony", O3(0.22, SEA + 0.06 + by, -16.2), { mode: "sit", expr: ex<Expr>(t, [0, "pained"], [57.4, "grin"]), headTilt: q(4 * Math.sin((t - 56.5) * 11), 4), prop: "hold" }, B0); P(7, AL, "al", O3(-0.58, SEA + 0.06 + by, -16.3), { mode: "sit", expr: "laugh", look: 1, headTilt: q(3 * Math.sin(t * 6), 4) }, B0); fx2(`shL${k}`, 900, 640, shoe(0.2 + 0.8 * k), O3(0.2, SEA + 0.62 + by, -15.4), 0.6); held("lan", 200, 270, lantern, O3(-0.58, SEA + by, -16.3), -0.02, 0.66, 0.6, 0.22); glowAt(O3(-0.58, SEA + 0.74 + by, -15.6), 1.5); break;
    }
    case 29: { // over the side
      moonAt(3.2, 9.5, -70, 13); veh("boat", "", O3(-0.5, SEA - 0.12 + 0.03 * Math.sin(t * 2.6), -13.6), Math.PI / 2); P(7, AL, "al", O3(-1.0, SEA + 0.06, -13.6), { mode: "sit", expr: "grin", look: 1 }, B0); const u = clamp01((t - 58.15) / 0.3), z = lerp(-12.6, -9.4, clamp01((t - 58.45) / 1.0)); const y = u < 1 ? lerp(SEA + 0.35, sandY(-12.6), u * u) + 0.25 * Math.sin(Math.PI * u) : sandY(z); P(6, TIRON, "tir", O3(0.12, y, z), u < 1 ? stand("nervous") : { mode: "march", phase: run2(1, 1.7), expr: "nervous", lift: 70 }, B0); spl(O3(0.1, SEA, -12.0), 58.42, 1.9, 0.6); if (u >= 1) for (const k of [0, 1]) fx2(`fr${k}`, 1024, 140, foam(k + 2, 0.95), O3(0.12 + 0.05 * Math.sin(t * 7 + k), SEA + 0.04, z + 0.12 + 0.2 * k), 1.5 + 0.5 * k, { flat: true, soft: true }); for (const k of [0, 1]) spl(O3(0.12, SEA, -10.6 + k), 58.95 + 0.3 * k, 1.1, 0.45); break;
    }
    case 30: { // one leg
      moonAt(4.5, 9, -60, 13); const u = clamp01((t - 60.5) / 0.35), wb = Math.sin((t - 60.6) * 9) * u, at = O3(0, 0, -4.6); pr(-1.7, -4.3, -Math.PI / 2, 0.62); pr(-3.2, -4.75, -Math.PI / 2, 0.62); side(6, TIRON, "tir", at, { mode: "kick", pose: q(0.42 * u + 0.1 * wb, 40), expr: u > 0.5 ? "nervous" : "neutral" }); if (u > 0.5) sweat(at); break;
    }
    case 31: { // swing, swing, jump
      moonAt(4.5, 9, -60, 13); const J = TT.T_JUMP; pr(-1.7, -4.3, -Math.PI / 2, 0.62); const w = t - TT.T_SWING, am = clamp01(w / 0.7), pose = am * Math.sin(w * 6.6); if (t < J) side(6, TIRON, "tir", O3(0, 0, -4.6), { mode: "kick", pose: q(pose, 40), expr: "pained" }); else { const u = clamp01((t - J) / 0.48), x = 2.0 * u; pr(0, -4.6, -Math.PI / 2, 0.62); if (u < 1) side(6, TIRON, "tir", O3(x, 1.0 * Math.sin(Math.PI * u), -4.6), { mode: "march", phase: 0.0, stride: 1.5, expr: "shock" }); else P(6, TIRON, "tir", O3(2.0, 0, -4.6), stand("laugh", { wave: 0.8, headTilt: q(4 * Math.sin(t * 12), 4) })); dust("jp", O3(2.0, 0, -4.4), J + 0.48, 0.8, 0.6); } break;
    }
    case 32: { // all the way down
      moonAt(1.4, 9.5, -60, 24); const h = hopX(t); for (let n = -6; n <= h.n; n++) pr(-3.4 + 1.5 * n, -4.3 + (n % 2 ? 0.2 : -0.2), -Math.PI / 2, 1.05, 0.9); const air = h.k > 0.02 && h.k < 0.98; side(6, TIRON, "tir", O3(h.x, h.y, -4.6), air ? { mode: "march", phase: 0, stride: 1.4, expr: "grin" } : { mode: "kick", pose: 0.4, expr: "grin" }); for (let n = 0; n <= h.n; n++) dust(`hp${n}`, O3(-3.4 + 1.5 * n, 0, -4.4), 64.87 + 0.46 * n - 0.07, 0.4, 0.4); const bx0 = -5.0 + 3.26 * (t - 64.87); veh("boat", "", O3(bx0, SEA - 0.12, -13), Math.PI / 2); P(7, AL, "al", O3(bx0, SEA + 0.06, -13.05), { mode: "sit", expr: "laugh", wave: 0.6 }, B0); break;
    }
    case 33: { // only the eyes
      const bd = Math.min(Math.abs(t - 66.62), Math.abs(t - 66.85)), b = bd < 0.025 ? 0 : bd < 0.06 ? 0.4 : 1, lk = t < 66.5 ? -1 : t < 66.75 ? 1 : 0; fx2(`ey${b}${lk}`, 900, 1600, eyesD(b, lk), O3(0, 1.36, -3.6), 2.6); break;
    }
    case 34: { // perfectly normal, down to here
      moonAt(-4, 9, -60, 13); const at = O3(0, 0, -4.6); P(6, TIRON, "tir", at, stand(ex<Expr>(t, [0, "whistle"], [69.0, "grin"]), { headTilt: q(3 * Math.sin(t * 5), 4), look: t < 67.6 ? -1 : 0 })); break;
    }
    case 35: { // credit where it is due
      const at = Rm(0, 0, 0, -2.05); P(5, SAND, "snd", at, stand(ex<Expr>(t, [0, "sad"], [70.8, "shock"], [71.35, "proud"]), { headTilt: q(t > 71.3 ? 4 * Math.sin(t * 6) : 2 * Math.sin(t * 3), 4), prop: "hold" }), B0); held("npp", 600, 470, paperD, at, 0, 0.97, 0.16, 0.62, { rot: 0.02 * Math.sin(t * 3) }); fx2("mic", 200, 430, micD, Rm(0, 0.62, 1.17, -1.2), 0.2); glowAt(Rm(0, 1.0, 2.3, -2.5), 1.5); break;
    }
    case 36: case 37: { // out of the sea
      const t1 = 74.3, z = id === 36 ? lerp(-9.3, -7.7, clamp01((t - 72.0) / 1.86)) : lerp(-7.7, -6.6, clamp01((t - 73.86) / 1.0)), go2 = t < 75.0, at = O3(0, sandY(z), z); void t1; P(6, TIRON, "tir", at, go2 ? { mode: "march", phase: run2(1, 1.4), expr: "stern", lift: 60 } : stand("proud"), B0); const per = 1 / 2.8; for (let k = 0; k < 9; k++) { const ts = 72.05 + per * k, zz = lerp(-9.3, -7.7, clamp01((ts - 72) / 1.86)); if (zz < -8.4) spl(O3(k % 2 ? 0.28 : -0.28, SEA, zz + 0.3), ts, 0.9, 0.42); }
      if (id === 37) { const a = q(clamp01((t - 74.0) / 0.5) * 0.7, 8); if (a > 0) pg({ sil: "#46285a", wing: 0.18 + 0.1 * Math.sin(t * 4) }, O3(0.6, -1.0, -17), 9.5, { soft: true }, a); } break;
    }
    case 38: { // Tony
      const at = O3(0, 0, -5), hi = t > 77.05; P(6, TIRON, "tir", at, stand(ex<Expr>(t, [0, "neutral"], [T38, "grin"], [77.3, "laugh"], [78.4, "grin"]), { wave: t > T38 ? q(0.6 + 0.3 * Math.sin(t * 9), 6) : undefined, headTilt: q(4 * Math.sin(t * 5), 4), look: t > 77.1 && t < 78.2 ? 1 : 0 })); if (hi) { const u = smooth((t - 77.0) / 0.55), bob2 = 0.08 * Math.abs(Math.sin(t * 5)); pg({ mood: "happy", look: -0.8, wing: 0.7 + 0.22 * Math.sin(t * 9), wingR: 0.1, beak: 0.35 + 0.25 * Math.sin(t * 7), blink: Math.abs(t - 78.7) < 0.07 }, O3(1.75, lerp(-4.6, -0.35, u) + bob2, -9.2), 4.5, { rot: 0.03 * Math.sin(t * 5) }); for (let k = 0; k < 3; k++) spl(O3(0.8 + 0.9 * k, SEA, -9.0), 77.0 + 0.14 * k, 2.0, 0.7); } for (let k = 0; k < 4; k++) pr((k % 2 ? 0.3 : -0.3), -5.9 - 0.8 * k, Math.PI, 0.6); flyers(-2, 6.5, -18, 4, 6); break;
    }
  }
  return out;
};
const T_3 = (k: number) => [9.42, 9.62, 9.82][k];
const T9 = 20.2, T38 = 76.31;
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
