// "The Ghost Army" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, fxPuff, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, Fd, Cp, Cf, Rh, Of, Hl, tankX, tankY, T_TANK, T_CARRY, T_RUBBER, T_ARTISTS, T_INFL, T_TANKS, T_TRUCKS, T_CANNONS, T_BLAST, T_FIFTEEN, T_RADIO, T_PAINT, T_MARK, T_RUMOR, T_CAFES, T_FLY, T_AMER, T_STRONG, T_RUB, T_NOISE, T_FRADIO, T_GERM, T_WRONG, T_REAL, T_CROSS, T_CONF, T_BIAS, T_EXPECT, T_SECRET, T_FIFTY, T_2024, T_GOLD, T_REALONE, T_NOT, T_NOTRUB } from "./story";
import { NOINK } from "./ink";
import { modern, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
import * as TT from "./story";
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
  d < 3.2 ? [720, 1200, 1.2] : d < 6.5 ? [480, 800, 0.8] : d < 16 ? [240, 400, 0.4] : [150, 250, 0.25];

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

export type Kind = "tank" | "truck" | "cannon" | "sound" | "jeep" | "bike" | "boat" | "drawer";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number; /** world points the hands hold (props stay in the hand) */ grab?: V3[] };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  if (g.grab) fo.reach = g.grab.map((w): [number, number] => {
    const r = cam.right, rl = Math.hypot(r.x, r.z) || 1, rx = r.x / rl, rz = r.z / rl, dep = (px: number, pz: number) => (px - cam.pos.x) * rz - (pz - cam.pos.z) * rx;
    const k = dep(x, z) / (dep(w[0], w[2]) || 1), X = cam.pos.x + (w[0] - cam.pos.x) * k, Y = cam.pos.y + (w[1] - cam.pos.y) * k, Z = cam.pos.z + (w[2] - cam.pos.z) * k;
    return [Math.round((300 + ((X - x) * rx + (Z - z) * rz) / (SU * sc)) / 3) * 3, Math.round((975 - (Y - y) / (SU * sc)) / 3) * 3];
  });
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


// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** our lead: a Ghost Army artist, olive field jacket, garrison cap, a red scarf */
const ART: Outfit = { cut: "uniform", jacket: "#6a7048", pants: "#5a5e44", boots: "#2a2020", hat: "cap", cap: "#4e5638", hatB: "#3a4028", hair: "#a04a28", skin: SK[0], sash: "#c8323a", belt: "#8a7a5a", look: { hk: "crop", capk: undefined } } as Outfit;
const GI = (v: number): Outfit => ({ cut: "uniform", jacket: ["#5a6248", "#626a50", "#566046"][v % 3], pants: "#4e5640", boots: "#1a1a1a", hat: "helm", cap: "#5e6a42", hatB: "#4a5434", skin: SK[(v + 1) % 4], belt: "#8a7a5a", moustache: v % 3 === 1 ? "#3a2a20" : undefined } as Outfit);
const FR1: Outfit = { cut: "vest", jacket: "#6a4a32", pants: "#3a3a46", boots: "#2a2020", hat: "beret", cap: "#1e2a4a", hatB: "#141c34", skin: SK[1], moustache: "#5a3a22" } as Outfit;
const FR2: Outfit = { cut: "shirt", jacket: "#3a5a7a", pants: "#4a3a2a", boots: "#2a2020", hat: "beret", cap: "#3a3a48", hatB: "#22222c", skin: SK[2], moustache: "#9a9a9a", build: "stout" } as Outfit;
const BARMAN: Outfit = { cut: "vest", tie: "#2a2a30", jacket: "#f0ece0", pants: "#2a2a30", boots: "#2a2020", hat: "hair", hair: "#2a2020", skin: SK[1], moustache: "#2a2020", buttons: "#3a3a46", build: "stout" };
const LOCALW: Outfit = { cut: "shirt", jacket: "#a83a4a", dress: "#a83a4a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#5a3a22", skin: SK[0] };
const GER: Outfit = { cut: "uniform", jacket: "#6a6e64", pants: "#5a5e56", boots: "#1a1a1a", hat: "helm", cap: "#6a7078", hatB: "#4a4e58", skin: SK[2], belt: "#2a2a2a" } as Outfit;
const VET: Outfit = { cut: "suit", tie: "#8a2c34", jacket: "#2a3a5a", pants: "#3a3a46", boots: "#1a1a1a", hat: "cap", cap: "#4e5638", hatB: "#c8a040", skin: SK[0], moustache: "#e8e8e8", hair: "#ececec", sash: "#c8323a", buttons: "#c8a040", look: { capk: undefined } } as Outfit;
const VETS: Outfit[] = [
  { cut: "suit", jacket: "#3a3a46", pants: "#2a2a30", boots: "#1a1a1a", hat: "hair", hair: "#e8e8e8", skin: SK[1], buttons: "#c8a040" },
  { cut: "suit", jacket: "#5a4a3a", pants: "#2a2a30", boots: "#1a1a1a", hat: "cap", cap: "#4e5638", hatB: "#c8a040", look: { capk: undefined }, skin: SK[3], hair: "#ececec", moustache: "#e8e8e8" } as Outfit,
];
const GUEST: Outfit[] = [
  { cut: "shirt", jacket: "#2a3a5a", pants: "#2a2a30", boots: "#1a1a1a", hat: "hair", hair: "#5a3a22", skin: SK[0] },
  { cut: "shirt", jacket: "#a83a4a", dress: "#a83a4a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#d8b060", skin: SK[1] },
  { cut: "shirt", jacket: "#3a3a46", pants: "#2a2a30", boots: "#1a1a1a", hat: "hair", hair: "#1e1a18", skin: SK[3] },
];

const OLIVE = "#5e6a42";

// ---- drawings ----
/** the painting on the easel: a field with a rubber tank, more strokes as k goes 0..1 */
const painting = (k: number) => (p: Pen) => { p.poly([[10, 10], [390, 10], [390, 290], [10, 290]], "#f4ecd8", 9);
  if (k > 0.1) { p.poly([[24, 160], [376, 150], [376, 276], [24, 276]], "#8ab85a", 0); p.poly([[24, 24], [376, 24], [376, 150], [24, 160]], "#a8d0ec", 0); }
  if (k > 0.4) { p.poly([[110, 190], [290, 190], [300, 230], [100, 230]], "#5e6a42", 6); p.ell(200, 180, 50, 26, "#5e6a42", 6); p.stroke([[240, 176], [330, 166]], 10, "#5e6a42"); }
  if (k > 0.7) { p.ell(200, 210, 16, 16, null as unknown as string, 4); p.ell(300, 70, 30, 30, "#f4c43a", 0); p.stroke([[60, 100], [100, 90], [140, 100]], 5, "#ffffff"); } };
/** a hand pump, the handle at h (0 up .. 1 down), 200 x 400 */
const pump = (h: number) => (p: Pen) => { p.poly([[70, 140], [130, 140], [130, 380], [70, 380]], "#3a4a32", 8); p.poly([[40, 370], [160, 370], [160, 395], [40, 395]], "#2a2a26", 6);
  const y = 40 + 90 * h; p.stroke([[100, y], [100, 140]], 10, "#b8bec6"); p.stroke([[30, y], [170, y]], 14, "#6a4a2a"); p.stroke([[130, 340], [196, 360]], 9, "#1e1e22"); };
/** sound rings: three arcs, 400 x 400 */
const rings = (p: Pen) => { for (let i = 0; i < 3; i++) { const r = 60 + i * 60, pts: [number, number][] = []; for (let a = -1.1; a <= 1.1; a += 0.1) pts.push([200 + r * Math.sin(a), 200 - r * Math.cos(a) * 0.9]); p.stroke(pts, 16 - 3 * i, "#f4f0e4"); } };
const ringsDk = (p: Pen) => { for (let i = 0; i < 3; i++) { const r = 60 + i * 60, pts: [number, number][] = []; for (let a = -1.1; a <= 1.1; a += 0.1) pts.push([200 + r * Math.sin(a), 200 - r * Math.cos(a) * 0.9]); p.stroke(pts, 16 - 3 * i, "#ffd87a"); } };
/** radio chatter squiggles, 300 x 200 */
const chatter = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const pts: [number, number][] = []; for (let j = 0; j < 12; j++) pts.push([30 + j * 22, 50 + i * 50 + 14 * Math.sin(j * 1.4 + k * 6 + i)]); p.stroke(pts, 8, i === 1 ? "#ffd87a" : "#f4f0e4"); } };
/** the bumper code being painted on: a fraction k of the characters */
const bumper = (k: number) => (p: Pen) => { const s = "30 △ 119"; const n = Math.round(k * s.length);
  p.g.fillStyle = "#f4f0e4"; p.g.font = "bold 150px sans-serif"; p.g.textAlign = "left"; p.g.textBaseline = "middle"; p.g.fillText(s.slice(0, n), 40, 130); };
/** a speech bubble with a little tank in it, 360 x 300 */
const bubbleTank = (p: Pen) => { p.ell(180, 130, 165, 115, "#ffffff", 9); p.poly([[90, 220], [60, 290], [140, 236]], "#ffffff", 9);
  p.poly([[100, 140], [260, 140], [270, 175], [90, 175]], OLIVE, 6); p.ell(180, 130, 44, 22, OLIVE, 6); p.stroke([[215, 126], [290, 116]], 9, OLIVE);
  p.stroke([[60, 60], [70, 40]], 6, "#241726"); };
/** binoculars, seen from the front, 300 x 160 */
const binos = (p: Pen) => { p.ell(80, 80, 66, 66, "#2a2a2e", 9); p.ell(220, 80, 66, 66, "#2a2a2e", 9); p.poly([[130, 60], [170, 60], [170, 100], [130, 100]], "#3a3a40", 6); p.ell(80, 80, 34, 34, "#5a7a9a", 4); p.ell(220, 80, 34, 34, "#5a7a9a", 4); };
/** a map arrow (flat), 400 x 140 */
const arrow = (c: string) => (p: Pen) => p.poly([[20, 50], [270, 50], [270, 15], [380, 70], [270, 125], [270, 90], [20, 90]], c, 8);
/** a TOP SECRET folder, 400 x 300 */
const folder = (p: Pen) => { p.poly([[10, 40], [150, 40], [170, 15], [390, 15], [390, 290], [10, 290]], "#d8b878", 9);
  p.g.save(); p.g.translate(200, 160); p.g.rotate(-0.12); p.g.strokeStyle = "#c8282a"; p.g.lineWidth = 10; p.g.strokeRect(-150, -48, 300, 96); p.g.restore();
  p.g.save(); p.g.translate(200, 160); p.g.rotate(-0.12); p.g.fillStyle = "#c8282a"; p.g.font = "bold 46px sans-serif"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.fillText("TOP SECRET", 0, 2); p.g.restore(); };
/** the gold medal on its ribbon, 300 x 420; shine k 0..1 */
const medal = (k: number) => (p: Pen) => { p.poly([[100, 10], [200, 10], [180, 200], [120, 200]], "#2a3a8a", 7); p.poly([[135, 10], [165, 10], [158, 200], [142, 200]], "#c8323a", 0);
  p.ell(150, 290, 110, 110, "#e8b830", 10); p.ell(150, 290, 82, 82, "#f4d060", 6); p.ell(150, 290, 50, 50, "#d8a828", 4);
  if (k > 0) { const s = 40 + 60 * k; p.stroke([[220 - s, 230], [220 + s, 230]], 6, "#fffbe0"); p.stroke([[220, 230 - s], [220, 230 + s]], 6, "#fffbe0"); } };
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f0e4"); };

const PH = (hdl: number) => 0.74 + 0.26 * hdl;
const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const hsh = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const walk = (ph = 1.6) => q((t * ph) % 1, 30);
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  /** someone walking along (dx, dz): a side card when seen from the side, a front card otherwise */
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, mode: "march" | "stroll" = "march", fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, fo, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs, expr, blink: lidAt(t, i) }, 1));
    else P({ i, o, key, at, fo: { mode, phase: q(((t * rate + hh(i, 3)) % 1), 24), expr }, blob: false });
    blob(out, x, y, z, 1);
  };
  /** the carried tank and its four bearers (shots 1-3, 11-12) */
  const lift = (y: number) => ({ gl: [-0.36, 0.7 + 0.72 * y], gr: [0.36, 0.7 + 0.72 * y], over: false }) as Partial<FrontOpts>;
  const carried = (x: number, y: number, carry: boolean, wob = 0) => {
    veh("tank", OLIVE, Fd(x, y, 4), Math.PI / 2, { sy: 1 - wob });
    for (let k = 0; k < 4; k++) { const dx = k % 2 ? -2.0 : 2.0, dz = k < 2 ? -1.75 : 1.75, at = Fd(x + dx, 0, 4 + dz);
      if (carry) walker(10 + k, GI(k), `gi${k}`, at, -1, 0, k === 0 ? "grin" : k === 1 ? "whistle" : "neutral", 1.3, "march", lift(y));
      else P({ i: 10 + k, o: GI(k), key: `gi${k}`, at, fo: stand(t > 2.6 ? (k === 1 ? "whistle" : "grin") : "neutral", lift(y)) }); }
  };
  const frenchmen = (expr: Expr, at0 = Fd(-0.3, 0, -0.8), at1 = Fd(-1.6, 0, -0.9)) => {
    veh("bike", "#2a4a8a", Fd(0.75, 0, -0.7), Math.PI / 2); veh("bike", "#8a2a2a", Fd(-2.65, 0, -1.0), Math.PI / 2 + 0.2);
    P({ i: 1, o: FR1, key: "fr1", at: at0, fo: stand(expr, { tilt: expr === "shock" ? -0.06 : 0 }) });
    P({ i: 2, o: FR2, key: "fr2", at: at1, fo: stand(expr === "shock" ? "dazed" : expr, { tilt: expr === "shock" ? 0.06 : 0 }) });
  };
  const campRow = (inflated = true) => { for (let k = 0; k < 5; k++) veh(k === 2 ? "truck" : "tank", OLIVE, Cp(-12 + 6 * k, 0, 8), 0.1 * (k - 2)); if (inflated) { veh("tank", OLIVE, Cp(0, 0, 1), Math.PI / 2); veh("truck", OLIVE, Cp(3.2, 0, 3.6), Math.PI / 2); veh("cannon", OLIVE, Cp(-3.0, 0, 3.2), 0.5); } };
  const rhineRows = () => { for (let r = 0; r < 2; r++) for (let k = -6; k <= 6; k++) { const kind: Kind = (k + r) % 4 === 0 ? "truck" : (k + r) % 5 === 0 ? "cannon" : "tank"; veh(kind, OLIVE, Rh(4.2 * k + 2 * r, 0, 1.5 + 3.8 * r), 0.08 * Math.sin(k * 2 + r)); } };

  switch (id) {
    case 1: {
      // hook: four GIs lift a tank off the lane; the two Frenchmen on their bicycles freeze
      carried(0, tankY(t), false);
      frenchmen(ex<Expr>(t, [0, "neutral"], [T_TANK - 0.4, "shock"]));
      if (t > 2.9 && t < 3.6) card(out, "ml", 300, 200, motionL, Fd(0, 2.6, 2.4), 1.6, 0.9, { rot: Math.PI / 2 });
      break;
    }
    case 2: {
      // they walk it off along the lane
      carried(tankX(t), tankY(t) + 0.04 * Math.sin(t * 9), true);
      for (let k = 0; k < 3; k++) card(out, `dust${k}`, 300, 300, (p) => fxPuff(p, k * 0.3 + 0.3), Fd(tankX(t) + 3 + k, 0.3, 2.4), 1.2, 1.0, { soft: true });
      break;
    }
    case 3: {
      // our artist walks alongside and pokes the flank: it wobbles. Rubber.
      const x = tankX(t), wob = t > T_RUBBER ? 0.07 * Math.exp(-(t - T_RUBBER) * 3) * Math.cos((t - T_RUBBER) * 22) : 0;
      carried(x, tankY(t), true, wob);
      P({ i: 5, o: ART, key: "art", at: Fd(x - 1.4, 0, 1.4), fo: t < T_RUBBER - 0.3 ? { mode: "march", phase: walk(1.3), expr: "grin" } : stand(ex<Expr>(t, [0, "grin"], [T_RUBBER + 0.2, "laugh"]), { gl: [-0.24, 0.6], gr: [0.5, 1.72 + (t > T_RUBBER - 0.05 ? 0.05 * Math.sin((t - T_RUBBER) * 20) * Math.exp(-(t - T_RUBBER) * 2) : 0)], over: false, tilt: -0.08 }) });
      break;
    }
    case 4: {
      // the camp from above: tents, rubber tanks, trucks, GIs at work; the sound truck, the jeep
      campRow(); veh("sound", OLIVE, Cp(7, 0, -2), Math.PI); veh("jeep", OLIVE, Cp(-9.2, 0, -4.6), Math.PI);
      for (let k = 0; k < 6; k++) { const x = -10 + 4 * k + 1.2 * Math.sin(t * 0.5 + k), z = -1 + 2 * (k % 3); walker(30 + k, GI(k), `gi${k % 3}`, Cp(x, 0, z), k % 2 ? 1 : -1, 0, k % 2 ? "whistle" : "neutral", 1.3); }
      P({ i: 5, o: ART, key: "art", at: Cp(-3.0, 0, -3.0), fo: stand("grin", { prop: "brushUp" }) });
      card(out, "paint", 400, 300, painting(clamp01((t - 9) / 6)), Cp(-2.3, 1.3, -2.82), 0.9, 0.68, { yaw: Math.PI });
      break;
    }
    case 5: {
      // close on the artist: he finishes the painting and grins
      campRow();
      P({ i: 5, o: ART, key: "art", at: Cp(-3.05, 0, -3.0), fo: stand(ex<Expr>(t, [0, "neutral"], [T_ARTISTS - 0.3, "proud"]), { prop: "brushUp", headTilt: 0.08 }), grab: [Cp(-2.52 + 0.08 * Math.sin(t * 7), 1.3 + 0.05 * Math.sin(t * 11), -2.95)] });
      card(out, "paint", 400, 300, painting(clamp01(0.5 + (t - 15) / 1.2)), Cp(-2.3, 1.3, -2.82), 0.9, 0.68, { yaw: Math.PI });
      break;
    }
    case 6: {
      // a tank, a truck and a cannon puff up off the grass; a GI works the pump
      for (let k = 0; k < 5; k++) veh(k === 2 ? "truck" : "tank", OLIVE, Cp(-12 + 6 * k, 0, 8), 0.1 * (k - 2));
      const inf = (t0: number) => 0.12 + 0.88 * smooth((t - t0) / 0.7);
      veh("tank", OLIVE, Cp(0, 0, 1), Math.PI / 2 + 0.6, { sy: inf(T_INFL + 0.2) }); veh("truck", OLIVE, Cp(3.6, 0, 5.2), Math.PI / 2 - 0.4, { sy: inf(T_TRUCKS) }); veh("cannon", OLIVE, Cp(-3.5, 0, 4.6), 0.5, { sy: inf(T_CANNONS) });
      const ph = (t * 2.4) % 1, hdl = ph < 0.5 ? ph * 2 : 2 - ph * 2;
      card(out, `pump${Math.round(hdl * 6)}`, 200, 400, pump(hdl), Cp(1.7, 0.55, -1.2), 0.5, 1.0);
      P({ i: 31, o: GI(1), key: "gi1", at: Cp(2.15, 0, -1.15), fo: stand("grin", { gl: [0.3, PH(hdl)], gr: [0.58, PH(hdl)], tilt: 5 * (0.5 - hdl) }) });
      P({ i: 5, o: ART, key: "art", at: Cp(-1.6, 0, -1.8), fo: stand(ex<Expr>(t, [0, "neutral"], [T_TANKS, "grin"], [T_CANNONS, "laugh"]), { prop: "point" }) });
      for (const [t0, at] of [[T_INFL + 0.2, Cp(0, 1.0, 0)], [T_TRUCKS, Cp(3.6, 1.0, 4.0)], [T_CANNONS, Cp(-3.5, 0.8, 4.2)]] as const) { const a = t - t0; if (a > 0 && a < 0.8) card(out, `pf${Math.floor(a * 10)}`, 300, 300, (p) => fxPuff(p, a / 0.8), [at[0], at[1], at[2]], 1.4 + a, 1.4 + a, { soft: true }); }
      break;
    }
    case 7: {
      // the sound truck: the horn blasts rings of engine noise at the lens
      campRow(); veh("sound", OLIVE, Cp(7, 0, -2), Math.PI);
      P({ i: 32, o: GI(2), key: "gi2", at: Cp(8.6, 0, -3.6), fo: stand(ex<Expr>(t, [0, "grin"], [T_BLAST, "shock"]), { prop: "point" }) });
      if (t > T_BLAST - 0.2) for (let i = 0; i < 4; i++) { const ph = ((t - T_BLAST + 0.2) * 0.9 + i * 0.25) % 1, z = -1.9 - 6 * ph, sz = 1.6 + 3.5 * ph;
        card(out, "rings", 400, 400, rings, Cp(7, 2.9 - 0.6 * ph, z), sz, sz); }
      break;
    }
    case 8: {
      // the radio tent: an operator chatters into the handset
      P({ i: 33, o: GI(0), key: "gi0", at: Of(-3.15, 0, 1.75), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "neutral"], [T_RADIO - 0.2, "grin"]), prop: "phoneUp", headTilt: 0.06 * Math.sin(t * 5) }, grab: [Of(-2.86, 0.98, 1.65)] });
      card(out, `ch${Math.floor(t * 8) % 4}`, 300, 200, chatter(Math.floor(t * 8) % 4 / 4), Of(-2.75, 1.75, 1.3), 0.5, 0.33);
      break;
    }
    case 9: {
      // over the painter's shoulder: a fake unit code goes onto the jeep's bumper
      campRow(); veh("jeep", OLIVE, Cp(-9.2, 0, -4.6), Math.PI);
      card(out, `bump${Math.round(clamp01((t - T_PAINT + 0.4) / 1.6) * 8)}`, 900, 260, bumper(clamp01((t - T_PAINT + 0.4) / 1.6)), Cp(-9.22, 0.43, -6.36), 1.1, 0.32, { yaw: Math.PI });
      const wr = lerp(-8.85, -9.6, clamp01((t - T_PAINT + 0.4) / 1.6)), back = smooth((t - T_PAINT - 1.4) / 0.7); // he moves along with the letters, then steps back
      P({ i: 5, o: ART, key: "art", at: Cp(lerp(wr + 0.52, -8.0, back), 0, -6.9), fo: stand(ex<Expr>(t, [0, "neutral"], [T_MARK, "grin"]), { prop: t < T_PAINT + 1.4 ? null : "brushUp", tilt: -0.06 }), grab: t < T_PAINT + 1.4 ? [Cp(wr, 0.5 + 0.03 * Math.sin(t * 16), -6.4)] : undefined });
      if (t < T_PAINT + 1.4) card(out, "brsh", 120, 300, (p) => { p.poly([[48, 90], [72, 90], [70, 290], [50, 290]], "#c98a4a", 8); p.poly([[42, 60], [78, 60], [76, 96], [44, 96]], "#c8ccd8", 7); p.poly([[44, 62], [60, 4], [76, 62]], "#f8f4e8", 8); }, Cp(wr + 0.05, 0.56, -6.52), 0.12, 0.3, { rot: 0.7 });
      walker(34, GI(1), "gi1", Cp(-12 + 1.3 * (t - 26.5), 0, -3.0), 1, 0, "whistle", 1.3);
      break;
    }
    case 10: {
      // the cafe: our artist leans on the bar and whispers; the barman's eyes go wide
      P({ i: 5, o: ART, key: "art", at: Cf(-0.55, 0, 2.15), fo: stand(ex<Expr>(t, [0, "grin"], [T_RUMOR, "whistle"], [T_CAFES, "grin"]), { prop: "cup", tilt: -0.08 }) });
      P({ i: 40, o: BARMAN, key: "bar", at: Cf(0.4, 0, 3.95), blob: false, fo: stand(ex<Expr>(t, [0, "neutral"], [T_RUMOR + 0.3, "shock"]), { tilt: 0.1 }) });
      P({ i: 41, o: LOCALW, key: "locw", at: Cf(-4.3, 0.1, -0.2), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile"], [T_CAFES, "shock"]) } });
      if (t > T_RUMOR - 0.1) { const k = pop(t, T_RUMOR - 0.1); card(out, "bub", 360, 300, bubbleTank, Cf(-0.1, 2.35, 2.4), 0.8 * k, 0.66 * k); }
      break;
    }
    case 11: {
      // close: the Frenchmen gape as the tank sails up behind them
      const a = Math.max(0, t - T_FLY + 0.3);
      veh("tank", OLIVE, Fd(-2.5 - 1.5 * a, 1.2 + 3.2 * a - 1.4 * a * a, 4), Math.PI / 2, { roll: 0.3 * a });
      frenchmen(ex<Expr>(t, [0, "neutral"], [T_FLY - 0.2, "shock"]), Fd(-0.62, 0, -0.8), Fd(-1.38, 0, -0.95));
      break;
    }
    case 12: {
      // low hero: a GI holds the tank over his head with one hand: "The Americans are very strong."
      const bob = 0.05 * Math.sin(t * 6);
      veh("tank", OLIVE, Fd(-5.6, 2.25 + bob, 4.2), Math.PI / 2 + 0.2, { roll: 0.05 });
      P({ i: 10, o: GI(0), key: "gi0", at: Fd(-5.6, 0, 2.9), fo: stand(ex<Expr>(t, [0, "grin"], [T_STRONG - 0.2, "proud"]), { gr: [0.26, 1.98 + bob], over: false }) });
      P({ i: 11, o: GI(1), key: "gi1", at: Fd(-3.9, 0, 3.0), fo: stand(ex<Expr>(t, [0, "whistle"], [T_AMER, "laugh"]), { prop: "point" }) });
      break;
    }
    case 13: {
      // the Rhine at dusk: two whole divisions of rubber on the west bank
      rhineRows(); veh("sound", OLIVE, Rh(-6, 0, -2), 0);
      for (let k = 0; k < 6; k++) walker(30 + k, GI(k), `gi${k % 3}`, Rh(-14 + 5 * k + 1.0 * (t - 37), 0, -1.5 - (k % 2) * 1.5), -1, 0, "neutral", 1.3);
      break;
    }
    case 14: {
      // tracking along the rows: GIs pumping, the artist waves the line on
      rhineRows();
      const x = 10 - 2.0 * (t - 41.5);
      for (let k = 0; k < 4; k++) { const xx = 8 - 4.2 * k; const ph = (t * 2.4 + k * 0.3) % 1, hdl = ph < 0.5 ? ph * 2 : 2 - ph * 2;
        card(out, `pump${Math.round(hdl * 6)}`, 200, 400, pump(hdl), Rh(xx - 0.6, 0.55, -0.9), 0.5, 1.0); P({ i: 30 + k, o: GI(k), key: `gi${k % 3}`, at: Rh(xx - 0.15, 0, -0.95), fo: stand(k % 2 ? "grin" : "neutral", { gl: [0.3, PH(hdl)], gr: [0.58, PH(hdl)], tilt: 5 * (0.5 - hdl) }) }); }
      P({ i: 5, o: ART, key: "art", at: Rh(x - 2.0, 0, -2.6), fo: stand(ex<Expr>(t, [0, "grin"], [T_RUB, "laugh"]), { prop: "point" }) });
      break;
    }
    case 15: {
      // night: the horn roars toward the river, the radio chatters
      rhineRows(); veh("sound", OLIVE, Rh(-6, 0, -2), 0);
      if (t > T_NOISE - 0.3) for (let i = 0; i < 4; i++) { const ph = ((t - T_NOISE + 0.3) * 0.9 + i * 0.25) % 1, sz = 1.6 + 4 * ph; card(out, "ringsDk", 400, 400, ringsDk, Rh(-6, 2.9, 0.4 + 7 * ph), sz, sz); }
      P({ i: 33, o: GI(0), key: "gi0", at: Rh(-3.7, 0, -3.0), fo: stand(ex<Expr>(t, [0, "neutral"], [T_FRADIO - 0.2, "grin"]), { prop: "phoneUp" }) });
      if (t > T_FRADIO - 0.2) card(out, `ch${Math.floor(t * 8) % 4}`, 300, 200, chatter(Math.floor(t * 8) % 4 / 4), Rh(-3.3, 1.95, -2.9), 0.55, 0.36);
      break;
    }
    case 16: {
      // the east bank: a German officer and a sentry stare through binoculars at the wrong spot
      P({ i: 50, o: GER, key: "ger", at: Rh(1.2, 0, 64.6), fo: stand(ex<Expr>(t, [0, "stern"], [T_WRONG - 0.2, "nervous"]), { gl: [-0.15, 1.36], gr: [0.15, 1.36] }) });
      card(out, "binos", 300, 160, binos, Rh(1.2, 1.42, 64.4), 0.36, 0.19, { yaw: Math.PI });
      P({ i: 51, o: GER, key: "ger2", at: Rh(-0.6, 0, 65.6), fo: stand(ex<Expr>(t, [0, "stern"], [T_WRONG, "shock"]), { prop: "point" }) });
      rhineRows();
      break;
    }
    case 17: {
      // far up the river at dawn: the real army crosses in boats
      for (let k = 0; k < 7; k++) { const x = -160 + 3.4 * k, z = 12 + 5 * (k % 3) + 2.4 * (t - 49.8) * (0.8 + 0.2 * hsh(k, 1));
        veh("boat", "#7a7a5a", Rh(x, -0.12, z), 0.05 * Math.sin(k)); for (let j = 0; j < 3; j++) P({ i: 60 + 3 * k + j, o: GI(j + k), key: `gi${(j + k) % 3}`, at: Rh(x + 0.35 * (j - 1), -0.05, z - 0.9 + 0.9 * j), blob: false, fo: stand(j === 1 ? "stern" : "neutral", { prop: j === 0 ? "point" : null }) }); }
      break;
    }
    case 18: {
      // the map table at night: our artist shows the trick; a red arrow (the fake crossing) and the blue one (the real)
      P({ i: 5, o: ART, key: "art", at: Of(0.4, 0, 1.25), blob: false, fo: stand(ex<Expr>(t, [0, "grin"], [T_CONF, "proud"]), { tilt: -0.12 }), grab: [Of(0.02, 1.12, 0.95)] });
      P({ i: 34, o: GI(2), key: "gi2", at: Of(-0.62, 0, 1.2), blob: false, fo: stand(ex<Expr>(t, [0, "neutral"], [T_EXPECT, "laugh"])) });
      { const k = smooth((t - T_CONF + 0.4) / 0.5); if (k > 0) card(out, "arR", 400, 140, arrow("#c8323a"), Of(-0.2, 0.89, -0.35), 0.7 * k, 0.25 * k, { flat: true, rot: 0.2 + Math.PI }); }
      { const k = smooth((t - T_EXPECT + 0.3) / 0.5); if (k > 0) card(out, "arB", 400, 140, arrow("#2a5aa8"), Of(-0.25, 0.895, 0.45), 0.7 * k, 0.25 * k, { flat: true, rot: 0.1 + Math.PI }); }
      break;
    }
    case 19: {
      // binocular POV at night: a rubber division that looks completely real
      rhineRows(); veh("sound", OLIVE, Rh(-6, 0, -2), 0);
      walker(35, GI(1), "gi1", Rh(-2 + 0.8 * (t - 56.7), 0, -0.4), 1, 0, "neutral", 1.2);
      break;
    }
    case 20: {
      // the TOP SECRET folder drops into the drawer, and the drawer slides shut: fifty years
      const sh = smooth((t - T_FIFTY + 0.6) / 0.6), pull = 0.55 * (1 - sh);
      veh("drawer", "#6a705a", Of(3.5, 1.25, 3.17 - pull), 0);
      const d = smooth((t - T_SECRET + 0.6) / 0.6);
      if (sh < 0.98) card(out, "folder", 400, 300, folder, Of(3.5, 1.75 - 0.4 * d, 3.17 - pull + 0.18), 0.6, 0.45, { yaw: Math.PI, rot: 0.05 });
      if (t > T_FIFTY) { const a = t - T_FIFTY; if (a < 1.0) for (let i = 0; i < 3; i++) card(out, `ds${i}`, 300, 300, (p) => fxPuff(p, a + 0.2 * i), Of(3.2 + 0.3 * i, 1.35, 3.05), 0.4 + 0.4 * a, 0.4 + 0.4 * a, { soft: true }); }
      break;
    }
    case 21: {
      // 2024: the veteran holds up the gold medal; on 'not rubber' the little toy tank on the table sighs flat
      P({ i: 70, o: VET, key: "vet", at: Hl(-0.25, 0, 4.05), blob: false, fo: stand(ex<Expr>(t, [0, "smile"], [T_GOLD, "proud"], [T_NOTRUB, "laugh"]), { gl: [-0.34, 1.34] }) });
      for (let k = 0; k < 2; k++) P({ i: 71 + k, o: VETS[k], key: `vets${k}`, at: Hl(k ? 1.15 : -1.75, 0, 4.3), blob: false, fo: stand(ex<Expr>(t, [0, "smile"], [T_NOTRUB + 0.1, "laugh"]), { prop: k ? null : "point" }) });
      for (let k = 0; k < 3; k++) P({ i: 75 + k, o: GUEST[k], key: `gu${k}`, at: Hl([-4.3, -3.2, 1.6][k], 0.1, -2.8), blob: false, fo: { mode: "sit", expr: "smile" } });
      { const k = t > T_GOLD - 0.3 ? smooth((t - T_GOLD + 0.3) / 0.4) : 0; card(out, `med${Math.round(k * 4)}`, 300, 420, medal(t > T_GOLD && t < T_GOLD + 0.8 ? Math.sin(Math.PI * (t - T_GOLD) / 0.8) : 0), Hl(0.1, 1.16, 3.7), 0.36, 0.5); }
      const fl = smooth((t - T_NOTRUB) / 0.8);
      veh("tank", OLIVE, Hl(0.38, 1.0, 3.25), Math.PI / 2 + 0.6, { s: 0.075, sy: 1 - 0.7 * fl });
      if (t > T_NOTRUB && t < T_NOTRUB + 0.9) card(out, `tp${Math.floor((t - T_NOTRUB) * 10)}`, 300, 300, (p) => fxPuff(p, (t - T_NOTRUB) / 0.9), Hl(0.45, 1.12, 3.15), 0.16, 0.16, { soft: true });
      break;
    }
  }
  void bodySide; void CARD_K; void fxStars; void hsh; void fxBurst; void walk; void lerp; void T_TANK; void T_CARRY; void T_INFL; void T_FIFTEEN; void T_GERM; void T_REAL; void T_CROSS; void T_BIAS; void T_2024; void T_REALONE; void T_NOT; void ST;
  return out;
};
export { FPS };
modern(1943);
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
