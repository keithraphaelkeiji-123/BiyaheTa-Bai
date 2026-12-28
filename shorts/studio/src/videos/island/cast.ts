// The island ship: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { chartBase, leafPal } from "./world_sets";
import { NOINK } from "./ink";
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
const { D, DK, PH: PHF, SHIP, Rm, at3, JETTY, SAND } = TT;
const SK = ["#f7d9b8", "#efc49c", "#f2cda6", "#c98f62", "#b07a50"];
/** the captain: tropical whites, a white cap, a blond beard */
const CAPT: Outfit = { jacket: "#f4f0e4", pants: "#e8e2d2", boots: "#3a3440", hat: "cap", cap: "#fbf8ee", beard: "#d8a860", moustache: "#d8a860", buttons: "#e8b840", epaulets: "#e8b840", skin: SK[0] };
/** the crew: sun-faded blues and whites, every one with his own hair and cap */
const TAR = (v: number): Outfit => ({ jacket: ["#5a86b4", "#f0ece0", "#7a9ac0", "#e4d8bc", "#4a6a94"][v % 5], pants: ["#2f4468", "#e4dcc8", "#3a4c6c"][v % 3], boots: "#2a2430", hat: v % 3 === 2 ? "hair" : "cap", cap: ["#2f4468", "#f4f0e4"][v % 2], hair: ["#c88a48", "#5a3a26", "#e0b868", "#8a4a28"][v % 4], moustache: v % 4 === 1 ? "#5a3a26" : undefined, beard: v % 5 === 3 ? "#8a4a28" : undefined, belt: "#3a2e2a", skin: SK[v % 3] });
const FISH: Outfit = { jacket: "#d8584a", pants: "#4a4058", boots: "#8a5a3c", hat: "fedora", cap: "#e8c878", hair: "#1c1418", moustache: "#1c1418", skin: SK[4] };
const AUSO: Outfit = { jacket: "#c8a868", pants: "#b89858", boots: "#4a3020", hat: "fedora", cap: "#a88a54", moustache: "#a85a30", belt: "#6a4428", buttons: "#e8c058", skin: SK[1] };
const FOLK = (v: number): Outfit => ({ jacket: ["#e8705a", "#6aa8c8", "#f0c850", "#8ab870", "#d88ab0", "#f0e8d8"][v % 6], pants: ["#4a5a78", "#6a5040", "#3a3a48"][v % 3], boots: "#3a2a24", hat: ["fedora", "long", "hair", "cap"][v % 4], cap: ["#d8b878", "#7a6a58"][v % 2], hair: ["#a86a38", "#3a2a22", "#e0b060"][v % 3], dress: v % 4 === 1 ? ["#e8705a", "#6aa8c8", "#f0c850", "#8ab870", "#d88ab0", "#f0e8d8"][v % 6] : undefined, skin: SK[v % 3] });
const KIDO = (v: number): Outfit => ({ jacket: ["#f0a040", "#58a8b0", "#d86a7a"][v % 3], pants: "#4a5a88", boots: "#f0ece0", hat: v % 2 ? "cap" : "hair", cap: "#d8483c", hair: ["#6a4028", "#d8a858"][v % 2], build: "kid", skin: SK[v % 4] });

const glide01 = (x: number) => smooth(clamp01(x));
// ---- effect drawings ----
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = puffDraw;
const veilDraw = (seed: number) => (p: Pen) => { const g = p.g; for (let i = 0; i < 9; i++) { const x = 90 + i * 78, y = 100 + 34 * Math.sin(seed * 2 + i * 1.7), r = 80 + 26 * Math.sin(i * 2.1 + seed); const gr = g.createRadialGradient(x, y, 4, x, y, r); gr.addColorStop(0, "rgba(240,246,255,0.42)"); gr.addColorStop(1, "rgba(240,246,255,0)"); g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1.7, 0.7); g.translate(-x, -y); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); } };
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
// ---- drawings ----
const foamDraw = (seed: number) => (p: Pen) => { const g = p.g; g.lineCap = "round"; for (let i = 0; i < 15; i++) { const x = 30 + ((i * 67 + seed * 41) % 340), y = 30 + ((i * 97 + seed * 23) % 340), w = 30 + ((i * 31) % 50), k = 1 - Math.abs(x - 200) / 230; g.fillStyle = `rgba(240,248,255,${(0.75 * k).toFixed(2)})`; g.beginPath(); g.ellipse(x, y, w * 0.7, 10 + (i % 3) * 5, 0.2, 0, 7); g.fill(); } };
const splash = (k: number) => (p: Pen) => { const g = p.g; for (const [dy, c] of [[8, "#a8c4e0"], [-4, "#f4faff"]] as const) for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, d = 50 + 90 * k, r = (34 - 20 * k) * (0.7 + 0.3 * (i % 3)); g.fillStyle = c; g.beginPath(); g.arc(200 + d * 1.2 * Math.cos(a), 220 + d * Math.sin(a) * (0.6 + 0.4 * (i % 2)) + dy, r, 0, 7); g.fill(); } };
const spark = (p: Pen) => p.ell(16, 16, 11, 11, "#ffb040", 0);
const moonDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 60, 200, 200, 200); gr.addColorStop(0, "rgba(200,215,255,.55)"); gr.addColorStop(1, "rgba(160,180,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); g.fillStyle = "#f4f2e2"; g.beginPath(); g.arc(200, 200, 68, 0, 7); g.fill(); g.fillStyle = "rgba(180,184,200,.6)"; for (const [x, y, r] of [[180, 180, 14], [222, 206, 18], [190, 228, 9]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };

// ---- leaves, saws, nets, charts ----
type P2 = [number, number];
const T_LATE1 = 1.4, T_CRUSHT = TT.T_CRUSH + 0.05;
/** a leafy bough: the cut end at (60, 330), the tip at the right (640 x 420); droop 0 fresh .. 1 wilted */
const bough = (brown: boolean, seed = 0, droop = 0) => (p: Pen) => {
  const pal = leafPal(brown)[seed % 3], q2 = (u: number): P2 => [60 + 520 * u, 330 - 190 * u + (120 * u * u + 40 * u) * (0.35 + droop)];
  p.stroke([q2(0), q2(0.33), q2(0.66), q2(1)], 26, INKC); p.stroke([q2(0), q2(0.33), q2(0.66), q2(1)], 14, "#8a5a38");
  for (let i = 0; i < 13; i++) { const u = 0.2 + 0.8 * (i / 12), [x, y] = q2(u), sd = i % 2 ? 1 : -1, a = (sd * (0.95 - 0.35 * u) + 0.12) * (1 - droop) + droop * (1.45 + 0.16 * sd), L = 118 - 42 * u; const ex2 = x + Math.cos(a) * L, ey = y + Math.sin(a) * L, nx = -Math.sin(a) * L * 0.27, ny = Math.cos(a) * L * 0.27, mx = x + Math.cos(a) * L * 0.45, my = y + Math.sin(a) * L * 0.45;
    p.poly([[x, y], [mx + nx, my + ny], [ex2, ey], [mx - nx, my - ny]], pal[(i + seed) % 3], 8); p.stroke([[x, y], [mx, my]], 4, pal[1]); }
};
/** a clump of big leaves for the foreground (600 x 420) */
const clump = (brown: boolean, seed: number) => (p: Pen) => { const pal = leafPal(brown)[seed % 3]; for (let i = 0; i < 15; i++) { const a = Math.PI + (((i * 7) % 15) + 0.5) / 15 * Math.PI, L = 220 + 90 * hh(i, seed), x = 300 + 46 * Math.cos(a), y = 410, tx = 300 + Math.cos(a) * L, ty = 410 + Math.sin(a) * L * 1.1, w = 46; const nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = (x + tx) / 2, my = (y + ty) / 2; p.poly([[x, y], [mx + nx, my + ny], [tx, ty], [mx - nx, my - ny]], pal[i % 3], 10); p.stroke([[x, y], [mx + (tx - mx) * 0.5, my + (ty - my) * 0.5]], 5, pal[1]); } };
const leafOne = (brown: boolean, k: number) => (p: Pen) => { const pal = leafPal(brown)[k % 3]; p.poly([[10, 40], [48, 14], [96, 40], [48, 66]], pal[k % 2 ? 0 : 2], 6); p.stroke([[14, 40], [80, 40]], 4, pal[1]); };
const saw = (p: Pen) => { p.poly([[150, 70], [560, 96], [560, 128], [150, 168]], "#c8d0d8", 9); for (let i = 0; i < 15; i++) p.poly([[156 + i * 27, 168 - i * 2.6], [170 + i * 27, 190 - i * 2.8], [183 + i * 27, 165 - i * 2.6]], "#c8d0d8", 5); p.poly([[30, 60], [160, 52], [166, 178], [60, 196]], "#a8683a", 10); p.ell(104, 124, 26, 32, "#241726", 0); };
const net = (k: number) => (p: Pen) => { const g = p.g, Y = (x: number) => 60 + 150 * Math.sin((x / 1000) * Math.PI) * k, pts: P2[] = []; for (let x = 20; x <= 980; x += 48) pts.push([x, Y(x)]); for (let x = 980; x >= 20; x -= 48) pts.push([x, Y(x) + 270]);
  p.clip(pts, () => { g.fillStyle = "rgba(70,104,62,.42)"; g.fillRect(0, 0, 1000, 600); for (const [w, c] of [[12, INKC], [6, "#a8b070"]] as const) { g.strokeStyle = c; g.lineWidth = w; for (let i = -8; i < 26; i++) { g.beginPath(); g.moveTo(i * 56, -20); g.lineTo(i * 56 + 330, 560); g.stroke(); g.beginPath(); g.moveTo(i * 56 + 330, -20); g.lineTo(i * 56, 560); g.stroke(); } } }); p.poly(pts, null, 13);
  for (let i = 0; i < 16; i++) { const x = 60 + ((i * 173) % 880), y = Y(x) + 34 + ((i * 97) % 200), a = i * 1.9; const pal = leafPal(false)[i % 3]; p.poly([[x, y], [x + 34 * Math.cos(a) - 14 * Math.sin(a), y + 34 * Math.sin(a) + 14 * Math.cos(a)], [x + 74 * Math.cos(a), y + 74 * Math.sin(a)], [x + 34 * Math.cos(a) + 14 * Math.sin(a), y + 34 * Math.sin(a) - 14 * Math.cos(a)]], pal[i % 3], 6); } };
const binoc = (p: Pen) => { for (const x of [40, 160]) { p.poly([[x, 20], [x + 90, 20], [x + 100, 130], [x - 10, 130]], "#3a3a48", 10); p.ell(x + 45, 130, 52, 22, "#8ab8d8", 9); } p.poly([[120, 46], [170, 46], [170, 90], [120, 90]], "#4a4a5c", 8); };
const blobPaint = (seed: number, c: string) => (p: Pen) => { const pts: P2[] = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.2832, r = 1 + 0.2 * Math.sin(a * 3 + seed) + 0.13 * Math.sin(a * 5 + seed * 2); pts.push([200 + 160 * r * Math.cos(a), 150 + 100 * r * Math.sin(a)]); } const g = p.g; g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const brush = (p: Pen) => { p.band([[60, 260], [120, 110]], "#a8724a", 26, 8, "round"); p.poly([[84, 104], [160, 128], [176, 60], [98, 34]], "#d8d0c0", 9); p.poly([[96, 40], [178, 66], [188, 20], [112, 2]], "#4a9a4c", 9); };
const bucket = (p: Pen) => { p.arc(150, 90, 100, 84, 180, 360, 9, "#3a3440"); p.poly([[40, 90], [260, 90], [236, 280], [64, 280]], "#8a94a0", 11); p.ell(150, 90, 110, 30, "#4a9a4c", 10); p.stroke([[96, 104], [98, 170]], 18, "#4a9a4c"); };
/** the route on the chart, drawn as the voice says it: a dashed line and a little ship (800 x 1100, over chartBase) */
const route = (k: number) => (p: Pen) => { const g = p.g, R: P2[] = [[470, 262], [452, 330], [380, 430], [330, 540], [316, 660], [330, 770], [370, 830]], n = 60, C: P2[] = []; for (let i = 0; i <= n; i++) { const u = (i / n) * (R.length - 1), a = Math.min(R.length - 2, Math.floor(u)), f = smooth(u - a); C.push([lerp(R[a][0], R[a + 1][0], u - a), lerp(R[a][1], R[a + 1][1], u - a)]); void f; } const m = Math.max(1, Math.round(k * n)); g.lineCap = "round"; g.strokeStyle = "#d8322c"; g.lineWidth = 15; g.setLineDash([30, 26]); g.beginPath(); C.slice(0, m + 1).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]); const [sx, sy] = C[m]; p.poly([[sx - 50, sy - 6], [sx + 50, sy - 6], [sx + 34, sy + 26], [sx - 36, sy + 26]], "#7a8898", 8); p.poly([[sx - 18, sy - 34], [sx + 16, sy - 34], [sx + 16, sy - 6], [sx - 18, sy - 6]], "#a9b4c0", 7); if (k > 0.96) p.arc(376, 838, 46, 46, 0, 360, 12, "#d8322c"); };
const phones = (p: Pen) => { p.arc(150, 160, 124, 130, 180, 360, 20, "#2a2834"); for (const x of [26, 274]) p.ell(x, 172, 28, 44, "#3a3846", 9); };
const paperD = (p: Pen) => { p.poly([[20, 20], [280, 12], [288, 380], [30, 388]], "#fbf4e0", 10); for (let i = 0; i < 6; i++) p.stroke([[60, 84 + i * 46], [i % 3 === 2 ? 170 : 244, 82 + i * 46]], 9, "#6a6478"); };
const beamD = (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 800, 0); gr.addColorStop(0, "rgba(255,250,214,.85)"); gr.addColorStop(0.5, "rgba(255,248,204,.34)"); gr.addColorStop(1, "rgba(255,246,196,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 92); g.lineTo(800, 0); g.lineTo(800, 200); g.lineTo(0, 108); g.fill(); };
const fire = (ph: number) => (p: Pen) => { const f = (s: number, c: string, o: number) => { const w = (k: number) => 26 * Math.sin(ph * 6.283 + k + o); p.g.fillStyle = c; const g = p.g; g.beginPath(); g.moveTo(200 - 130 * s, 380); g.quadraticCurveTo(200 - 170 * s + w(1), 260, 200 - 80 * s + w(2), 380 - 210 * s); g.quadraticCurveTo(200 - 40 * s, 380 - 170 * s, 200 + w(3), 380 - 350 * s); g.quadraticCurveTo(200 + 50 * s, 380 - 190 * s, 200 + 96 * s + w(4), 380 - 230 * s); g.quadraticCurveTo(200 + 170 * s + w(5), 260, 200 + 130 * s, 380); g.fill(); }; f(1, "#e8502c", 0); f(0.7, "#f8a03c", 1); f(0.42, "#ffe690", 2); };
const blast = (k: number) => (p: Pen) => { const g = p.g; g.globalAlpha = 1 - smooth((k - 0.55) / 0.45); [[1, "#5a3440"], [0.86, "#d8482c"], [0.66, "#f89a34"], [0.4, "#ffe89a"]].forEach(([s, c], j) => { const r = (s as number) * (1 - 0.5 * k * (j / 3)); g.fillStyle = c as string; g.beginPath(); for (let i = 0; i < 13; i++) { const a = i * 0.483 + j, d = 118 * r; g.moveTo(250, 250); g.arc(250 + d * Math.cos(a), 250 + d * Math.sin(a), 88 * r * (0.75 + 0.4 * hh(i, j)), 0, 7); } g.fill(); g.beginPath(); g.arc(250, 250, 130 * r, 0, 7); g.fill(); }); g.globalAlpha = 1; };
const plume = (k: number) => (p: Pen) => { const g = p.g; for (const [o, c] of [[16, "#8ab4d8"], [0, "#f2f9ff"]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(300 - 130 + o, 850); g.quadraticCurveTo(300 - 60 + o, 600, 300 - 95 * k + o, 820 - 660 * k); g.lineTo(300 + 95 * k + o, 820 - 660 * k); g.quadraticCurveTo(300 + 60 + o, 600, 300 + 130 + o, 850); g.fill(); for (let i = 0; i < 60; i++) { const u = hh(i, 1), y = 830 - 720 * k * u + 10 * o * 0.1, w = 70 + 40 * (1 - u) + 150 * k * u * u, x = 300 + (hh(i, 2) - 0.5) * 2 * w; g.beginPath(); g.arc(x + o, y + o, (22 + 36 * hh(i, 3)) * (0.5 + 0.5 * k), 0, 7); g.fill(); } } g.fillStyle = "rgba(150,196,228,.7)"; for (let i = 0; i < 16; i++) { const u = hh(i, 5), x = 300 + (hh(i, 6) - 0.5) * (90 + 150 * u * k), y = 800 - 640 * k * u; g.beginPath(); g.ellipse(x, y, 8, 26 + 26 * hh(i, 7), 0, 0, 7); g.fill(); } };
const dutch = (ph: number) => (p: Pen) => { const g = p.g, W = 560, H = 360, wv = (x: number) => 22 * (x / W) * Math.sin((x / W) * 7 - ph * 6.283), pts: P2[] = []; for (let i = 0; i <= 14; i++) pts.push([14 + (i * W) / 14, 44 + wv((i * W) / 14)]); for (let i = 14; i >= 0; i--) pts.push([14 + (i * W) / 14, 44 + H + wv((i * W) / 14)]); p.clip(pts, () => { ["#c8342c", "#f6f2e6", "#2c4a94"].forEach((c, k) => { g.fillStyle = c; g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(14 + x, 44 + (k * H) / 3 + wv(x)); for (let x = W; x >= 0; x -= 20) g.lineTo(14 + x, 45 + ((k + 1) * H) / 3 + wv(x)); g.fill(); }); }); p.poly(pts, null, 11); };
const paddle = (p: Pen) => { p.band([[40, 40], [330, 330]], "#c89a58", 20, 8, "round"); p.poly([[310, 296], [380, 330], [430, 430], [370, 440], [300, 350]], "#d8a860", 9); };
const shake2 = (p: Pen) => { const S = "#fffaf4", arm = (P: P2[], c: string) => { p.stroke(P, 78, INKC); p.stroke(P, 54, c); }; arm([[-20, 60], [120, 96]], "#f4f0e4"); arm([[420, 60], [280, 96]], "#c8a868"); for (const [x, s] of [[132, 1], [268, -1]] as const) { p.stroke([[x, 66], [x + 4 * s, 130]], 34, INKC); p.stroke([[x, 68], [x + 4 * s, 128]], 15, "#ffffff"); } p.ell(178, 98, 44, 36, S, 11); p.ell(224, 98, 44, 36, S, 11); for (let i = 0; i < 4; i++) { p.stroke([[170 + i * 5, 76 + i * 14], [204 + i * 5, 80 + i * 14]], 22, INKC); p.stroke([[172 + i * 5, 76 + i * 14], [204 + i * 5, 80 + i * 14]], 9, S); } p.stroke([[222, 62], [190, 56]], 28, INKC); p.stroke([[222, 62], [190, 56]], 13, S); };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1], f0 = t * FPS;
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
  const S = (a: number, y: number, w: number): V3 => D(id, f0, a, y, w);
  const def = SHIP[id], night = s.light === "night", O3 = (x: number, y: number, z: number) => at3(s.set, x, y, z);
  const camD = (p: V3) => Math.hypot(cam.pos.x - p[0], cam.pos.y - p[1], cam.pos.z - p[2]);
  // ---- the ship, her dress, smoke, wake and flag
  if (def && !(id === 21)) { const o = S(0, 0, 0); veh("ship", def.dress ? "cam" : "", o, def.yaw); if (def.dress) veh("leaf", def.dress, o, def.yaw); }
  if (id === 21) { const o = S(0, 0, 0); veh("ship", "cam", o, def.yaw); veh("leaf", "green", o, def.yaw); }
  const wake = (sp: number, off = 0) => { // bow waves, side foam and the trail astern
    for (const sd of [-1, 1]) { for (let k = 0; k < 4; k++) { const u = (t * 0.22 * sp + k / 4) % 1; card(out, `fm${k % 3}`, 400, 400, foamDraw(k % 3), S(17.4 - 9 * u, 0.06 + 0.012 * k, sd * (1.2 + 4.6 * u)), 2.2 + 2 * u, 5, { flat: true, soft: true, rot: def.yaw + sd * 0.36 }); } for (let k = 0; k < 3; k++) { const u = (t * 0.16 * sp + k / 3) % 1; card(out, `fm${k % 3}`, 400, 400, foamDraw(k % 3), S(6 - 20 * u, 0.12 + 0.012 * k, sd * (5.3 + 1.6 * u)), 2.4, 7, { flat: true, soft: true, rot: def.yaw }); }
      for (let k = 0; k < 2; k++) { const u = (t * 1.3 + k / 2 + (sd > 0 ? 0.25 : 0)) % 1, kk = q(u, 6); card(out, `sp${kk}`, 400, 260, splash(kk), S(16.9 - u, 0.35 + 0.5 * u, sd * (1.0 + 0.9 * u)), 2.6 + off, 1.6 + off * 0.6); } }
    for (let k = 0; k < 6; k++) { const u = (t * 0.1 * sp + k / 6) % 1; card(out, `fm${k % 3}`, 400, 400, foamDraw(k % 3), S(-18 - 22 * u, 0.05 + 0.012 * k, 0.9 * Math.sin(k * 2.1)), 4.4 + 3.4 * u, 7, { flat: true, soft: true, rot: def.yaw }); }
  };
  const back = (v: number): [number, number] => (def ? [-Math.sin(def.yaw) * v, -Math.cos(def.yaw) * v] : [0, 0]);
  const stack = (n: number, size: number, sp = 3, c = "110,104,112", a = 0.7) => { const [dx, dz] = back(sp); smoke("s", S(-3.4, 10.2, 0), n, 3.6, size, 4.2, dx + 0.6, dz, c, a); };
  const ensign = (w = 1.7) => { const ph = q((t * 1.1) % 1, 10); card(out, `du${ph}`, 588, 450, dutch(ph), S(-18.6, DK + 3.6, 0.2), w, w * 0.76); };
  const moonAt = (dx: number, y: number, sz = 90) => { const l = TT.camAt(id, f0).look, fx2 = l[0] - cam.pos.x, fz2 = l[2] - cam.pos.z, n = Math.hypot(fx2, fz2) || 1; card(out, "moon", 400, 400, moonDraw, [cam.pos.x + (fx2 / n) * 330 + cam.right.x * dx, y, cam.pos.z + (fz2 / n) * 330 + cam.right.z * dx], sz, sz, { soft: true }); };
  /** something on a character's head or in his hands: offsets in the card's own plane, dn toward the lens */
  const held = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, dx: number, dy: number, dn: number, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, near(at, dx, dy, dn), w, (w * ch) / cw, extra);
  /** a tool whose pixel (ax, ay) sits in the raised hand of a waving arm */
  const tool = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, wd: number, rot: number, ax: number, ay: number, hx = 0.4, hy = 1.28) => { const k = wd / cw, ox = (cw / 2 - ax) * k, oy = (ay - ch / 2) * k, cs = Math.cos(rot), sn = Math.sin(rot); held(key, cw, ch, draw, at, hx + ox * cs - oy * sn, hy + ox * sn + oy * cs, 0.12, wd, { rot }); };
  /** a branch with its stem in a fist at (hx, hy) metres from his feet */
  const hb = (key: string, seed: number, droop: number, brown: boolean, p: V3, hx: number, hy: number, w: number, rot: number, dn = 0.16) => { const ox = -0.39 * w, oy = -0.13 * w, cs = Math.cos(rot), sn = Math.sin(rot); held(key, 640, 480, bough(brown, seed, droop), p, hx - (ox * cs - oy * sn), hy - (ox * sn + oy * cs), dn, w, { rot }); };
  const leaves = (n: number, at: V3, spread: number, fall: number, brown: boolean, sz = 0.16) => { for (let k = 0; k < n; k++) { const u = (((t * 0.5 + hh(k, 21)) % 1) + 1) % 1; card(out, `lf${k % 3}${brown}`, 106, 80, leafOne(brown, k), [at[0] + (hh(k, 22) - 0.5) * spread + 0.3 * Math.sin(u * 7 + k), at[1] - fall * u, at[2] + (hh(k, 23) - 0.5) * 1.6], sz, sz * 0.75, { rot: k + 4 * u }); } };
  /** leaves tucked into a sailor's cap */
  const hatLeaf = (at: V3, brown = false, k = 0, dy = 1.87) => held(`cl${k}${brown}`, 600, 420, clump(brown, k), at, 0.02, dy, 0.03, 0.62);
  const M = (i: number, v: number, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => P(i, TAR(v), `t${v % 60}`, at, fo, { blob: false, ...extra });
  const BR = id === 24 || id === 28 || id === 29;

  switch (id) {
    case 1: { // three heads come up out of the leaves; a destroyer slides past behind them
      const x = TT.dest1(t); veh("destroyer", "", O3(x, 0, -34), -Math.PI / 2); for (let k = 0; k < 6; k++) { const u = (t * 0.5 + k / 6) % 1; card(out, `fm${k % 3}`, 400, 400, foamDraw(k % 3), O3(x - 28 + 30 * u, 0.06 + 0.012 * k, -29), 9, 3.6, { flat: true, soft: true }); }
      smoke("d", O3(x + 3, 11, -34), 6, 3, 5, 3, 9, 0, "80,80,92", 0.7);
      const up = (d: number) => -1.0 + 1.0 * smooth((t + 0.16 - d) / 0.35) - 0.42 * smooth((t - 2.15) / 0.3);
      M(1, 0, S(11.15, DK + up(0.05), 1.9), stand(ex<Expr>(t, [0, "nervous"], [T_LATE1, "shock"]), { headTilt: 0.06 * Math.sin(t * 5) }));
      P(2, CAPT, "capt", S(12.2, DK + 0.1 + up(-0.1), 2.0), stand(ex<Expr>(t, [0, "stern"], [1.5, "nervous"]), { headTilt: -0.05 + 0.05 * Math.sin(t * 3) }), { blob: false }); M(3, 2, S(13.3, DK + up(0.3), 1.8), stand(ex<Expr>(t, [0, "shock"], [1.2, "nervous"]), { headTilt: 0.1 }));
      for (const [i, a, d] of [[0, 11.15, 0.05], [1, 12.2, -0.1], [2, 13.3, 0.3]] as const) hatLeaf(S(a, DK + (i === 1 ? 0.1 : 0) + up(d), i === 1 ? 2.0 : i ? 1.8 : 1.9), false, i);
      for (let k = 0; k < 5; k++) card(out, `cf${k % 3}`, 600, 420, clump(false, k % 3), S(9.9 + k * 0.86, 2.82 + 0.1 * Math.sin(t * 2 + k), 2.75 + 0.1 * (k % 2) - 0.1 * k), 1.7, 1.2);
      leaves(5, S(12, 5.6, 2.6), 3, 2.6, false); break;
    }
    case 2: { flyers(O3(2, 0, 0)[0], 15, O3(0, 0, -4)[2], 4, 9, "#fbf6ec", 1.6); break; }
    case 3: { // two ships burn; one is going down by the bow
      const u = clamp01((t - 5.5) / 3); veh("destroyer", "", O3(4, -1.5 - 2.4 * u, -26), 0.9, { roll: -0.2 - 0.16 * u, pitch: 0.12 + 0.12 * u }); veh("destroyer", "", O3(-24, -0.6, -78), 2.0, { roll: 0.12 }); veh("destroyer", "", O3(26, 0, -120), 1.2);
      const F = (x: number, y: number, z: number, w: number, i: number) => { const ph = PH(t + i * 0.37, 1.6, 8); card(out, `fi${ph}`, 400, 400, fire(ph), O3(x, y, z), w, w, { soft: true }); card(out, "glw", 400, 400, glowDraw, O3(x, y, z + 0.5), w * 2.4, w * 2.4, { soft: true }); };
      F(1, 7.6 - 2 * u, -23, 6.5, 0); F(7.6, 7.6 - 2 * u, -23, 5, 1); F(-3.5, 6 - 2 * u, -21.5, 4, 2); F(-24, 8, -73, 10, 3); F(-17, 7, -73, 7, 4); F(26, 9, -114, 12, 5);
      smoke("a", O3(2, 9, -26), 10, 5, 11, 18, 8, -4, "54,44,56", 0.95); smoke("b", O3(-22, 9, -78), 8, 5, 13, 22, 10, 0, "60,48,58", 0.9); smoke("c", O3(26, 9, -120), 7, 5, 16, 26, 12, 0, "66,52,60", 0.85);
      const k = (t - T_CRUSHT) / 0.9; if (k > 0 && k < 1) { card(out, `bu${q(k, 10)}`, 500, 500, blast(q(k, 10)), O3(1.5, 9 + 2 * k, -20), 13 * (0.7 + 0.7 * smooth(k * 2)), 13 * (0.7 + 0.7 * smooth(k * 2)), { soft: true }); }
      for (let i = 0; i < 14; i++) { const v = (t * 0.6 + hh(i, 2)) % 1; card(out, "spk", 32, 32, spark, O3(2 + 7 * (hh(i, 3) - 0.5) + 4 * v, 9 + 12 * v, -20), 0.4 * (1 - v) + 0.1, 0.4 * (1 - v) + 0.1, { soft: true }); } for (let i = 0; i < 5; i++) card(out, `wr${i % 2}`, 300, 90, (p: Pen) => p.poly([[14, 40], [270, 22], [286, 60], [30, 76]], i % 2 ? "#7a5a48" : "#4c5663", 10), O3(-3.6 + i * 1.9, 0.12 + 0.08 * Math.sin(t * 2 + i), 6 - 2.6 * i), 1.5, 0.45, { rot: 0.1 * Math.sin(t * 1.6 + i) }); break;
    }
    case 4: { // the operator listens, writes, and turns to hand the order over
      const a = Rm(0, 0.05, 0.3, -1.5), wr = Math.sin(t * 13), got = t >= TT.T_ORDER - 0.5;
      P(4, TAR(5), "t5", a, stand(ex<Expr>(t, [0, "stern"], [TT.T_ORDER - 0.6, "shock"]), { mode: "sit", prop: got ? "point" : "hold", headTilt: 0.05 * Math.sin(t * 6) }), { blob: false }); held("ph", 300, 220, phones, a, 0, 1.19, 0.06, 0.62);
      P(2, CAPT, "capt", Rm(0, -1.0, 0, -1.7), stand(ex<Expr>(t, [0, "neutral"], [TT.T_ORDER - 0.2, "stern"]), { headTilt: 0.12, prop: "hold" })); held("pap", 300, 400, paperD, a, lerp(0.02, -0.6, smooth((t - TT.T_ORDER + 0.55) / 0.4)), lerp(0.58, 0.95, smooth((t - TT.T_ORDER + 0.55) / 0.4)) + 0.012 * wr, 0.5, 0.36, { rot: 0.06 * wr * (got ? 0 : 1) }); break;
    }
    case 5: { const k = q(clamp01((t - TT.T_RUN + 0.1) / 1.0), 40); card(out, `rt${k}`, 800, 1100, route(k), Rm(1, 0.12, 1.86, -3.83), 1.8, 2.475, { yaw: 0 }); break; }
    case 6: { stack(7, 4, 1.2); ensign(2.0); M(5, 1, S(9.6, DK, 2.2), stand("grin", { wave: 0.7 + 0.25 * Math.sin(t * 9) })); P(2, CAPT, "capt", S(4.0, PHF, 0.8), stand("proud", { headTilt: 0.05 * Math.sin(t * 2) }), { blob: false }); M(6, 3, S(9.2, DK, -1.6), stand("smile", { prop: "hold" })); flyers(O3(0, 0, 0)[0], 14, O3(0, 0, -4)[2], 4, 8, "#fbf6ec", 1.2); break; }
    case 7: { // a fishing boat sails past her; the captain watches it go
      stack(6, 3.4, 2); wake(1.6); P(2, CAPT, "capt", S(4.2, PHF, 1.0), stand("tired", {}), { blob: false }); const z = 6.6, p: V3 = S(12.5 + 8 * (t - 15.47), 0.02, z - 0.6); veh("sailboat", "", p, def.yaw); const m = S(11.0 + 8 * (t - 15.47), 0.5, z - 0.5); P(9, FISH, "fish", m, stand("grin", { wave: 0.7 + 0.25 * Math.sin(t * 10) }), { blob: false }); break;
    }
    case 8: { const a = S(13.75, DK, 1.7), b2 = a; M(1, 0, a, stand("proud", { prop: "hold", tilt: 3 * Math.sin(t * 6) })); held("pat", 120, 120, (p: Pen) => p.ell(60, 60, 40, 34, SK[0], 10), S(11.9, DK + 1.86 + 0.08 * Math.abs(Math.sin(t * 9)), 0.5), 0, 0, 0, 0.001); void b2; M(3, 2, S(12.0, DK, 2.3), stand("grin", { wave: 0.5 + 0.3 * Math.sin(t * 9), headTilt: 0.08 * Math.sin(t * 5) })); wake(2.5); break; }
    case 9: { // the enemy: three warships in line, planes low overhead
      for (let k = 0; k < 3; k++) { const x = -6 + k * 13 - 2.4 * (t - 17.7), z = -34 - k * 34; veh("destroyer", "", O3(x, 0, z), 0.5 - 0.04 * k); smoke(`e${k}`, O3(x, 11, z), 6, 3.4, 6, 7, 5, -4, "72,70,82", 0.8); const sn = Math.sin(0.5), cs = Math.cos(0.5); for (let j = 0; j < 4; j++) { const u = (t * 0.7 + j / 4) % 1; for (const sd of [-1, 1]) card(out, `fm${j % 3}`, 400, 400, foamDraw(j % 3), O3(x + sn * (30 - 14 * u) + sd * cs * (1.5 + 4 * u), 0.06 + 0.012 * j, z + cs * (30 - 14 * u) - sd * sn * (1.5 + 4 * u)), 3.6, 8, { flat: true, soft: true, rot: 0.5 + sd * 0.3 }); } }
      for (const [k, dx, y, dz] of [[0, 0, 12, 0], [1, -9, 14.5, -9], [2, 8, 15.5, -13]] as const) { const u = t - 18.5; veh("plane", "", O3(-3 + dx + 3 * u, y + 1.5 + 0.3 * Math.sin(t * 3 + k), -30 + dz + 15 * u), 0.2, { roll: 0.08 * Math.sin(t * 2 + k), pitch: -0.05, s: 1.35 }); } break;
    }
    case 10: { for (const [k, x, z] of [[0, -7.5, 9], [1, 4.5, 2], [2, -3.5, -6.5], [3, 12, -10.5]] as const) { const kk = k; veh("ship", "", O3(x, 0.06 * Math.sin(t * 1.2 + kk), z), 0.5); smoke(`p${kk}`, O3(x - 3.4 * Math.sin(0.5), 10.2, z - 3.4 * Math.cos(0.5)), 5, 3.6, 3.2, 5, 1.6, -1, "120,100,110", 0.6); } flyers(O3(0, 0, 0)[0], 17, O3(0, 0, 0)[2], 4, 10, "#4a3a4a", 1.5); break; }
    case 11: { moonAt(-34, 66, 60); wake(5); stack(8, 4, 5, "84,88,124", 0.7); break; }
    case 12: { // saws up
      const a = O3(59.5, SAND, 0), b2 = O3(60.6, SAND, -0.4), u = pop(t, 23.95); M(1, 0, a, stand(ex<Expr>(t, [0, "neutral"], [TT.T_GRAB, "grin"]), { wave: 0.5, tilt: 0 })); blob(out, ...a); M(3, 2, b2, stand(ex<Expr>(t, [0, "nervous"], [TT.T_SAW, "proud"]), { wave: 0.5, headTilt: 0.08 * Math.sin(t * 5) })); blob(out, ...b2);
      if (u > 0) { tool("saw", 600, 220, saw, a, 0.8 * Math.min(1.1, u), 1.2 + 0.2 * Math.sin(t * 10), 104, 124); tool("saw", 600, 220, saw, b2, 0.8 * Math.min(1.1, u), 1.1 + 0.2 * Math.sin(t * 9 + 1), 104, 124); } break;
    }
    case 13: { // the bough: sawn on "cut", it drops and thumps down
      const a = O3(84.72, SAND, 0), s0 = Math.sin(t * 22), u = clamp01((t - 26.45) / 0.6), y = 2.45 - 1.95 * u * u; M(1, 0, a, stand(ex<Expr>(t, [0, "pained"], [26.4, "shock"], [27.1, "grin"]), { gr: [0.38, u > 0 ? 1.7 : 1.92 + 0.05 * s0], gl: [-0.36, 1.0], over: false })); blob(out, ...a); tool("saw", 600, 220, saw, a, 0.95, 0.62 + (u > 0 ? 0.3 : 0.05 * s0), 104 - (u > 0 ? 0 : 26 * s0), 124, 0.38, u > 0 ? 1.7 : 1.92 + 0.05 * s0); card(out, "bgh1", 640, 480, bough(false, 1), O3(85.6 - 1.3 - 0.1 * u, y + 0.45, -0.7), -3.2, 2.4, { rot: -0.12 * u, yaw: 0 });
      M(3, 2, O3(84.05, SAND, -0.35), stand(ex<Expr>(t, [0, "nervous"], [26.4, "shock"]), { gl: [-0.36, Math.max(0.9, Math.min(1.95, y + 0.35))], gr: [0.36, Math.max(0.9, Math.min(1.95, y + 0.4))], over: false })); if (u >= 1) { const k = q(clamp01((t - 27.05) / 0.5), 8); card(out, `pf${k}`, 400, 260, (p: Pen) => fxPuff(p, k), O3(84.0, SAND + 0.4, -0.5), 3.2, 1.8, { soft: true }); } leaves(9, O3(84.4, 3.8, 0.7), 2.4, 3.1, false, 0.2); break;
    }
    case 14: { // hauling a net over her deck
      const u = smooth((t - 26.9) / 1.2), pl = Math.sin(t * 7); const a = S(-12.5, DK, 0.2), b2 = S(-10.5, DK, 0.0); M(1, 0, a, stand("pained", { gl: [-0.4, 1.02 + 0.16 * u], gr: [0.26, 0.86 + 0.16 * u], tilt: -5 - 3 * pl })); M(5, 1, b2, stand(ex<Expr>(t, [0, "stern"], [TT.T_NET + 0.6, "grin"]), { gl: [-0.26, 0.86 + 0.16 * u], gr: [0.4, 1.02 + 0.16 * u], tilt: 5 + 3 * pl })); card(out, `net${q(1 - 0.4 * u, 10)}`, 1000, 560, net(q(1 - 0.4 * u, 10)), S(-11.5, DK + 0.34 + 0.16 * u + 0.03 * pl, 0.4), 3.1, 1.74); M(3, 2, S(-8.6, DK, -1.8), stand("grin", { wave: 0.6 + 0.3 * Math.sin(t * 8) })); leaves(4, S(-11.5, 5.4, 1), 4, 3, false); break;
    }
    case 15: { // over the side on a plank: grey turns green
      const n = 3 + 8 * smooth((t - 28.3) / 1.3), cs = ["#4a9a4c", "#7a8a3c", "#2f7a48"]; for (let k = 0; k < 11; k++) { const g2 = clamp01(n - k); if (g2 <= 0) continue; const X = 0.4 + ((k * 2.9) % 7.4), Y = 0.62 + 0.75 * ((k * 0.37) % 1) + (k % 3) * 0.36; card(out, `bp${k}`, 400, 300, blobPaint(k * 1.7, cs[k % 3]), S(X, Y, 4.14 + 0.01 * k), 2.3 * g2, 1.5 * g2, { yaw: 0, soft: true }); }
      veh("plank", "", S(3.0, 0.8, 4.95), Math.PI / 2); const a = S(2.6, 0.8, 5.0), st2 = Math.sin(t * 11); M(3, 2, a, stand("whistle", { gr: [0.5, 1.12 + 0.16 * st2], look: 0.9, facing: 1, headTilt: 0.08 * Math.sin(t * 5) })); tool("bru", 220, 280, brush, a, 0.4, -1.05 + 0.18 * st2, 74, 220, 0.5, 1.12 + 0.16 * st2); held("bkt", 300, 300, bucket, a, 1.15, 0.2, 0.05, 0.4); M(5, 1, S(5.4, DK, 3.1), stand("grin", { headTilt: 0.12 * Math.sin(t * 4) })); break;
    }
    case 16: { // three faces, then what they are looking at
      const u = smooth((t - 29.7) / 0.7); [[0, -0.95, 0.0, 1], [1, 0.12, 0.35, 2], [2, 1.2, -0.05, 3]].forEach(([k, x, z, i]) => { const p = O3(x, SAND, z + 0.8 * u), rev = f0 >= 916; const o: Outfit = k === 1 ? CAPT : TAR(k === 0 ? 0 : 5); if (rev) P(i, { ...o, back: true, beard: undefined, moustache: undefined, buttons: k === 1 ? "#f4f0e4" : "#5a86b4", belt: undefined, skin: k === 1 ? "#d8a860" : "#a87038", hat: k === 1 ? "cap" : o.hat, hair: "#a87038" } as Outfit, `bk${k}`, O3(x * 1.25, SAND, z - 0.6), stand("neutral", { headTilt: 0.06 * Math.sin(t * 2 + k), prop: k === 1 ? "hold" : null })); else P(i, o, k === 1 ? "capt" : `t${k === 0 ? 0 : 5}`, p, stand(ex<Expr>(t, [0, "stern"], [30.0 + 0.1 * k, k === 1 ? "smile" : "shock"]), { headTilt: 0.05 * Math.sin(t * 3 + k) })); }); if (f0 >= 916) { flyers(O3(0, 0, 0)[0], 12, O3(0, 0, -28)[2], 4, 8, "#fbf6ec", 1.4); } break;
    }
    case 17: { P(2, CAPT, "capt", S(12.0, DK, 2.4), stand(ex<Expr>(t, [0, "smile"], [33.0, "nervous"], [TT.T_PROB - 0.05, "stern"]), { wave: t > TT.T_PROB - 0.05 ? 0.35 + 0.15 * Math.sin(t * 10) : 0, headTilt: 0.05 * Math.sin(t * 4), tilt: 2 * Math.sin(t * 3) }), { blob: false }); hatLeaf(S(12, DK, 2.4), false, 1); for (const [k, a] of [[0, 10.9], [2, 13.2]] as const) card(out, `cf${k}`, 600, 420, clump(false, k), S(a, 2.75 + 0.04 * Math.sin(t * 2 + k), 3.1), 1.2, 0.84); leaves(3, S(12, 5, 2.8), 2, 2.4, false, 0.12); break; }
    case 18: { // an island goes by; the fisherman drops his jaw
      wake(6, 0.6); stack(7, 3.6, 7); const p = O3(1.7, 0.02 + 0.05 * Math.sin(t * 2.2), 7.6), k = t >= TT.T_MOVE - 0.55; veh("canoe", "", p, 1.35, { roll: 0.05 * Math.sin(t * 2.2) }); P(9, FISH, "fish", [p[0], p[1] + 0.42, p[2]], stand(ex<Expr>(t, [0, "whistle"], [TT.T_MOVE - 0.55, "shock"]), { ...(k ? { gl: [-0.44, 1.8], gr: [0.44, 1.84], over: false } : { gl: [-0.64, 1.36 + 0.08 * Math.sin(t * 5)] as [number, number], gr: [-0.3, 1.02 + 0.08 * Math.sin(t * 5)] as [number, number] }), headTilt: k ? -0.14 : 0.06 * Math.sin(t * 5) }), { blob: false }); held("pdl", 460, 460, paddle, [p[0], p[1], p[2]], -0.42, k ? 0.86 : 1.1 + 0.08 * Math.sin(t * 5), 0.12, 0.95, { rot: k ? 0.5 : 0.15 * Math.sin(t * 5) }); if (k) for (const x of [0]) card(out, "ex!", 120, 200, (g2: Pen) => { g2.poly([[40, 16], [82, 16], [72, 120], [50, 120]], "#ffe060", 9); g2.ell(61, 160, 17, 17, "#ffe060", 9); }, near(p, x, 2.78, 0.1), 0.26, 0.43, { rot: -x * 0.6 }); break;
    }
    case 19: { // everybody holds a branch and does not breathe; a scout plane goes over
      const u = t - 35.7; veh("plane", "", O3(-30 + 21 * u, 14.5, -24), Math.PI / 2, { roll: 0.12 }); [[1, 0, -13.05, 0.1], [2, -1, -11.9, 0.35], [3, 2, -10.75, 0.0]].forEach(([i, v, a, w]) => { const p = S(a, DK, w), H = ({ gr: [0.36, 0.95] }) as Partial<FrontOpts>, e: Expr = i === 2 ? "stern" : i === 1 ? "nervous" : "pained"; if (v < 0) P(i, CAPT, "capt", p, stand(e, H), { blob: false }); else M(i, v, p, stand(e, H)); hatLeaf(p, false, i % 3); hb(`bh${i}`, i, 0, false, p, 0.36, 0.95, 1.05, i === 1 ? 1.3 : 1.12); }); const k = clamp01((t - 36.1) / 0.7); if (k > 0 && k < 1) held("drp", 60, 90, (p: Pen) => { p.poly([[30, 8], [48, 50], [30, 80], [12, 50]], "#8ad0f0", 6); }, S(-13.05, DK, 0.1), 0.1, 1.9 - 0.5 * k * k, 0.3, 0.07); break;
    }
    case 20: { flyers(O3(0, 0, 0)[0], 14, O3(0, 0, -6)[2], 4, 8, "#fbf6ec", 1.5); break; }
    case 21: { // the captain lifts the glass and blows the lamp out
      const on = t < TT.T_DARK, p = S(4.2, PHF, 0), blow = t > TT.T_DARK - 0.45 && t < TT.T_DARK + 0.35; P(2, CAPT, "capt", p, stand(ex<Expr>(t, [0, "neutral"], [TT.T_DARK - 0.45, "whistle"], [TT.T_DARK + 0.4, "stern"]), { wave: 0.4, headTilt: blow ? 0.16 : 0.03 * Math.sin(t * 2) }), { blob: false }); held("lan" + on, 220, 340, (g2: Pen) => { g2.arc(110, 76, 58, 62, 180, 360, 10, "#c89a3c"); g2.poly([[58, 80], [162, 80], [150, 112], [70, 112]], "#c89a3c", 9); g2.poly([[70, 112], [150, 112], [162, 252], [58, 252]], on ? "#ffe9a0" : "#4a5478", 9); if (on) g2.poly([[110, 150], [130, 206], [110, 234], [90, 206]], "#ff9a3c", 0); g2.poly([[50, 252], [170, 252], [160, 304], [60, 304]], "#c89a3c", 9); }, p, 0.32, 1.15, 0.2, 0.36); if (on) { held("glw", 400, 400, glowDraw, p, 0.32, 1.12, 0.26, 1.3 + 0.08 * Math.sin(t * 13), { soft: true }); out.fx[out.fx.length - 1].h = out.fx[out.fx.length - 1].w; }
      if (!on) { const u = clamp01((t - TT.T_DARK) / 1.1); if (u < 1) held(`sm1${q(0.6 * (1 - u), 8)}`, 400, 300, smokeDraw(2, q(0.6 * (1 - u), 8), "190,196,220"), p, 0.4 + 0.1 * u, 1.3 + 0.7 * u, 0.36, 0.3 + 0.5 * u, { soft: true }); moonAt(20, 90, 66); } M(1, 0, S(2.6, PHF, -1.2), stand(ex<Expr>(t, [0, "tired"], [TT.T_DARK, "nervous"]), { headTilt: 0.1 }));
      break;
    }
    case 22: { moonAt(-16, 108, 86); if (t > TT.T_ENG - 1.1) wake(3.4); stack(8, 4, 4, "96,100,136", 0.75); break; }
    case 23: { // he counts the islands on his fingers, twice
      const p = O3(-1.15, 0.02 + 0.05 * Math.sin(t * 2.2), 8.6), n = Math.floor(clamp01((t - 44.5) / 1.0) * 5), sh = t >= TT.T_EXTRA - 0.1; veh("canoe", "", p, 1.2, { roll: 0.04 * Math.sin(t * 2.2) }); P(9, FISH, "fish", [p[0], p[1] + 0.42, p[2]], stand(ex<Expr>(t, [0, "yawn"], [44.6, "neutral"], [TT.T_EXTRA - 0.1, "shock"]), { prop: sh ? null : "point", wave: sh ? 0.8 : undefined, headTilt: sh ? -0.12 : 0.12 * Math.sin(n * 1.7) }), { blob: false }); flyers(O3(3, 0, 0)[0], 13, O3(0, 0, -16)[2], 3, 8, "#4a3a4a", 1.4); break;
    }
    case 24: { const p = S(-11.9, DK, 0), k = q(smooth((t - 47.2) / 1.0), 8); M(1, 0, p, stand(ex<Expr>(t, [0, "neutral"], [TT.T_WILT - 0.5, "sad"]), { gr: [0.42, 0.98], headTilt: 0.1 })); hb(`wl${k}`, 0, k, k > 0.4, p, 0.42, 0.98, 1.1, 1.0 - 0.35 * k); leaves(9, S(-11.4, 5.3, -1.3), 2.4, 3, true, 0.15); hatLeaf(p, k > 0.4, 0); break; }
    case 25: { [[1, 0, -14.9, 0.9], [3, 2, -13.4, -0.5], [5, 1, -11.9, 0.7], [6, 5, -10.4, -0.6]].forEach(([i, v, a, w]) => { const p = S(a + 1.0 * (t - 48.6), DK, w); walker(i, TAR(v), `t${v}`, p, 1, 0, i === 3 ? "whistle" : "grin", 1.7, { gr: [0.24, 1.0 + 0.03 * Math.sin(t * 21 + i)] }); const bob = 0.03 * Math.sin(t * 21 + i); hb(`bc${i}`, i, 0, false, p, 0.24, 1.0 + bob, 1.75, 2.35, -0.14); }); leaves(4, S(-11.5, 5, 0.5), 4, 2.8, false); break; }
    case 26: { // a destroyer's searchlight sweeps over them
      const x = TT.dest26(t), sw = Math.sin((t - 50.9) * 1.7), hit = Math.exp(-(((t - 52.55) / 0.32) ** 2)); veh("destroyer", "", O3(x, 0, -52), Math.PI / 2); const L0 = O3(x + 12, 12.8, -47.6); card(out, "glw2", 400, 400, (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 6, 200, 200, 200); gr.addColorStop(0, "rgba(255,255,240,1)"); gr.addColorStop(0.16, "rgba(255,250,210,.8)"); gr.addColorStop(1, "rgba(255,250,200,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); }, L0, 6 + 7 * hit, 6 + 7 * hit, { soft: true }); const a = -0.52 + 0.42 * sw, W2 = 44; card(out, "beam", 800, 200, beamD, [L0[0] + (W2 / 2) * Math.cos(a), L0[1] + (W2 / 2) * Math.sin(a), L0[2] + 1], W2, 11, { soft: true, rot: a });
      const duck = -0.34 * smooth((t - 51.7) / 0.25); [[1, 0, -13.1, -1.4], [2, -1, -11.9, -1.1], [3, 2, -10.8, -1.5]].forEach(([i, v, a2, w]) => { const p = S(a2, DK + duck * (i === 2 ? 0.8 : 1), w), e = ex<Expr>(t, [0, i === 2 ? "stern" : "nervous"], [52.2, i === 1 ? "pained" : i === 2 ? "nervous" : "shock"]); if (v < 0) P(i, CAPT, "capt", p, stand(e, { headTilt: 0.05 * Math.sin(t * 8) }), { blob: false }); else M(i, v, p, stand(e, { headTilt: 0.07 * Math.sin(t * 13 + i) })); hatLeaf(p, false, i % 3); });
      for (let k = 0; k < 5; k++) card(out, `cf${k % 3}`, 600, 420, clump(false, k % 3), S(-14.1 + k * 1.05, 2.95 + 0.03 * Math.sin(t * 1.4 + k), 0.1 + 0.12 * (k % 2)), 1.7, 1.2); if (hit > 0.25) held("wsh", 400, 400, glowDraw, S(-11.9, DK, -0.4), 0, 1.5, 0.3, 2.6 * hit, { soft: true }); break;
    }
    case 27: { wake(5, 0.5); stack(7, 4, 6, "150,120,120", 0.55); flyers(S(0, 0, 0)[0], 17, S(0, 0, 0)[2], 3, 11, "#4a3a4a", 1.6); break; }
    case 28: { // the jetty goes wild as a brown, wilted island steams in
      for (let k = 0; k < 17; k++) { const x = -20 + k * 2.35 + 0.5 * hh(k, 5), z = -4.0 - 1.4 * (k % 2), kid = k % 5 === 3, o = kid ? KIDO(k) : FOLK(k), jump = 0.16 * Math.abs(Math.sin(t * 7 + k * 1.3)); P(30 + k, o, `f${k}`, O3(x, JETTY + jump, z), stand((["laugh", "grin", "shock", "relief_open"] as Expr[])[k % 4], { wave: 0.6 + 0.4 * Math.sin(t * 10 + k * 2), headTilt: 0.1 * Math.sin(t * 5 + k) }), { blob: false }); }
      M(1, 0, S(8.7, DK, 2.0), stand("laugh", { wave: 0.7 + 0.3 * Math.sin(t * 9), headTilt: 0.1 * Math.sin(t * 6) })); M(3, 2, S(10.0, DK, 1.7), stand("laugh", { gl: [-0.4, 1.86 + 0.08 * Math.sin(t * 9)], gr: [0.4, 1.86 + 0.08 * Math.cos(t * 8)], over: false })); wake(2.2); leaves(8, S(9.4, 6.4, 1.4), 7, 4, true, 0.2); break;
    }
    case 29: { const p = S(4.35, PHF, 0); P(2, CAPT, "capt", p, stand(ex<Expr>(t, [0, "tired"], [TT.T_LAST - 0.1, "soft"], [59.5, "softTear"]), { prop: "hold", headTilt: 0.05 * Math.sin(t * 1.8) }), { blob: false }); hatLeaf(p, true, 1); M(1, 0, S(2.8, PHF, -1.3), stand("soft", { headTilt: -0.1 })); leaves(8, S(4.4, PHF + 2.8, 0.2), 3, 2.8, true, 0.12); flyers(S(4, 0, 0)[0], 12, O3(0, 0, -24)[2], 3, 7, "#4a3a4a", 1.1); break; }
    case 30: { const a = S(-12.35, DK, 0), b2 = S(-10.95, DK, 0), y = 0.04 * Math.sin(t * 15); P(2, CAPT, "capt", a, stand("smile", { headTilt: 0.06, noArms: true }), { blob: false }); P(12, AUSO, "auso", b2, stand("grin", { headTilt: -0.06, noArms: true }), { blob: false }); card(out, "hs", 400, 170, shake2, near(S(-11.65, DK, 0), 0, 1.02 + y, 0.18), 0.98, 0.42); M(1, 0, S(-9.4, DK, -1.6), stand("proud", { prop: "salute" })); M(3, 2, S(-13.9, DK, -1.6), stand("proud", { prop: "salute" })); ensign(1.8); break; }
    case 31: { // the sea goes up astern
      const k = clamp01((t - TT.T_SUBS - 0.04) / 0.5), p = O3(-9.5, 0, -2); wake(5, 0.4); stack(6, 3.6, 6); ensign(1.8); const c0 = clamp01((t - 62.25) / 0.42); if (c0 < 1) { const cs = S(-18.4, DK + 1 + 1.2 * Math.sin(c0 * 3.14) - 3.4 * c0 * c0, 1.7); veh("charge", "", [lerp(cs[0], p[0], c0 * 0.6), cs[1], lerp(cs[2], p[2], c0 * 0.6)], def.yaw, { pitch: 5 * c0 }); }
      if (k > 0) { const kk = q(smooth(k) * (1 - 0.12 * clamp01((t - 63.3) / 0.6)), 12); card(out, `pl${kk}`, 600, 860, plume(kk), [p[0], 7.4, p[2]], 12, 17.2); for (let j = 0; j < 6; j++) card(out, `fm${j % 3}`, 400, 400, foamDraw(j % 3), [p[0] + 3 * Math.cos(j), 0.07 + 0.012 * j, p[2] + 3 * Math.sin(j)], 9 * k, 9 * k, { flat: true, soft: true, rot: j }); }
      M(1, 0, S(-13.4, DK, 0.8), stand(ex<Expr>(t, [0, "stern"], [TT.T_SUBS, "shock"], [63.2, "laugh"]), { wave: 0.8 + 0.2 * Math.sin(t * 9) })); M(3, 2, S(-12.8, DK, -1.2), stand(ex<Expr>(t, [0, "stern"], [TT.T_SUBS, "pained"]), { prop: "hold" })); break;
    }
    case 32: { // families on the quay; a boy with a branch on his head
      const g0 = (x: number, z: number) => O3(x, 1.6, z); const kd = g0(0.35, 2.2); P(41, KIDO(1), "k1", kd, stand(ex<Expr>(t, [0, "grin"], [64.5, "laugh"]), { wave: 0.7 + 0.3 * Math.sin(t * 9), headTilt: 0.08 * Math.sin(t * 6) })); held("cl0", 600, 420, clump(false, 0), kd, 0, 1.52, 0.03, 0.66); P(42, FOLK(1), "f1", g0(-0.85, 1.6), stand("smile", { prop: "phoneUp", headTilt: 0.06 })); walker(43, FOLK(4), "f4", g0(4.6 - 0.8 * (t - 63.8), -0.4), -1, 0, "smile", 1.5); walker(44, KIDO(2), "k2", g0(5.8 - 0.8 * (t - 63.8), 0.1), -1, 0, "grin", 1.9); ensign(2.0); flyers(O3(2, 0, 0)[0], 13, O3(0, 0, -12)[2], 4, 8, "#fbf6ec", 1.3); P(45, FOLK(3), "f3", S(9.0, DK, 2.0), stand("grin", { wave: 0.6 + 0.3 * Math.sin(t * 8) }), { blob: false }); break;
    }
    case 33: { flyers(O3(2, 0, 0)[0], 16, O3(0, 0, 0)[2], 4, 10, "#4a3a4a", 1.5); P(2, CAPT, "capt", S(4.2, PHF + 0.55, 0.6), stand("proud", { headTilt: 0.04 * Math.sin(t * 2) }), { blob: false }); leaves(6, O3(9, 8, 16), 9, 6, false, 0.24); break; }
    case 34: { const e = ex<Expr>(t, [0, "nervous"], [69.5, "grin"]); moonAt(-12, 118, 100); wake(8, 1.4); stack(12, 5.2, 13, "120,124,160", 0.8); P(2, CAPT, "capt", S(4.4, PHF + 0.5, 0), stand(e, { headTilt: 0.07 * Math.sin(t * 5) }), { blob: false }); for (const [i, v, w] of [[1, 0, 1.4], [3, 2, -1.4]] as const) M(i, v, S(9.0, DK + 0.5, w), stand(e, { headTilt: 0.1 * Math.sin(t * 6 + i), wave: 0.6 + 0.3 * Math.sin(t * 9 + i) })); break; }
  }
  void night; void camD; void BR; void binoc; void thought; void stampMark; void fxStars; void fxDrum; void bodySide; void mix; void veilDraw; void T_LATE1;
  return out;
};
modern();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
