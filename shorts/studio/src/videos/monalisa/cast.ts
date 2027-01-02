// "The Mona Lisa Heist" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as TT from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, Ga, Pr, Rm, Po, Fl, MONA, FW, FH, PARIS, peruX, outP,
  T_STOLE, T_MONA, T_NOTICE, T_DAY, T_FAMOUS, T_CLOSED, T_WORKER, T_LIFTED, T_SMOCK, T_HID, T_WALKED, T_FOUND, T_HOOKS, T_ARRESTED, T_POET, T_PICASSO,
  T_REOPENED, T_STARE, T_TWIST, T_PERUGGIA, T_BUILD, T_GLASS, T_TRUNK, T_YEARS, T_OFFERED, T_FLORENCE, T_ARREST2, T_DISAPP, T_STORY, T_CELEB, T_1914 } from "./story";
import { drawMona, drawFramed } from "./monart";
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

export type Kind = "trunk" | "trunkOpen" | "easel" | "pressCam" | "stanchion" | "ladder";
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



// ---------------- our cast (all original designs) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
// ---------------- our cast (all original designs) ----------------
/** Peruggia: the white museum-worker smock, a dark flat cap, a black moustache (his silhouette in every shot) */
const PERU: Outfit = { cut: "shirt", jacket: "#f6f3ea", pants: "#4a4a5a", boots: "#2a1a10", hat: "cap", cap: "#33343e", moustache: "#1e1410", skin: SK[2], buttons: "#d8d4c8" };
const PERU_T: Outfit = { ...PERU, cut: "coat", jacket: "#5a4a3e", buttons: "#c8a040" }; // 1913, in his travelling coat
const GUARD: Outfit = { cut: "uniform", jacket: "#24305a", pants: "#24305a", boots: "#1a1a1a", hat: "cap", cap: "#24305a", buttons: "#e0b040", moustache: "#6a5a4a", build: "stout", skin: SK[1] };
const BEROUD: Outfit = { cut: "coat", tie: "#c8a040", jacket: "#6a4a6a", pants: "#3a3a44", boots: "#2a1a10", hat: "beret", cap: "#22222c", hair: "#7a5a3a", moustache: "#7a5a3a", skin: SK[0], buttons: "#e8c860" };
const GEND: Outfit = { cut: "uniform", jacket: "#1e2440", pants: "#3a3a52", boots: "#1a1a1a", hat: "cap", cap: "#1e2440", belt: "#f1efe6", buttons: "#d0d4da", moustache: "#3a2a20", skin: SK[1] };
const DETECT: Outfit = { cut: "coat", jacket: "#5a4a3a", pants: "#4a3e32", boots: "#1a1a1a", hat: "fedora", cap: "#3a3028", moustache: "#2a1a10", build: "stout", skin: SK[1] };
const POET: Outfit = { cut: "coat", jacket: "#3e4a3a", pants: "#3a3a3a", boots: "#1a1a1a", hat: "hair", hair: "#5a4030", build: "stout", skin: SK[1], buttons: "#c8a040" };
const PICASSO: Outfit = { cut: "coat", tie: "#3a6a9a", jacket: "#2a2a34", pants: "#4a4a54", boots: "#1a1a1a", hat: "hair", hair: "#121212", skin: SK[3] };
const DEALER: Outfit = { cut: "coat", jacket: "#3a2a2a", pants: "#3a3a3a", boots: "#1a1a1a", hat: "hair", hair: "#3a2a22", moustache: "#3a2a22", buttons: "#e0b040", skin: SK[1] };
const CARAB: Outfit = { cut: "uniform", jacket: "#1a1a2a", pants: "#1a1a2a", boots: "#1a1a1a", hat: "tricorne", cap: "#e8e8ee", belt: "#f1efe6", buttons: "#e8e8ee", moustache: "#2a1a10", skin: SK[2] };
const OFFICIAL: Outfit = { cut: "coat", jacket: "#1e1e26", pants: "#2a2a32", boots: "#1a1a1a", hat: "tophat", buttons: "#e8e8e8", moustache: "#d8d4cc", skin: SK[1], build: "stout" };
const PHOTOG: Outfit = { cut: "coat", jacket: "#4a4a52", pants: "#3a3a42", boots: "#1a1a1a", hat: "fedora", cap: "#6a6a72", skin: SK[0] };
const NEWSBOY: Outfit = { cut: "vest", jacket: "#8a6a4a", pants: "#4a4a5a", boots: "#2a1a10", hat: "cap", cap: "#5a5a6a", build: "kid", skin: SK[1] };
const SWEEP: Outfit = { cut: "overall", jacket: "#4a6a8a", pants: "#3a4a5a", boots: "#2a1a10", hat: "cap", cap: "#4a6a8a", moustache: "#8a7a6a", skin: SK[2] };
/** 1911 Parisians: men in dark suits and hats, women in long dresses and wide hats */
const VIS = (v: number): Outfit => {
  const k = v % 8;
  if (k % 2) return { jacket: ["#f2ecdc", "#c8d4e4", "#e8c8c8", "#d8e4c8"][(k >> 1) % 4], pants: "#2a2a2a", boots: "#1a1a1a", hat: "ladyhat", cap: ["#3a3a5a", "#8a4a5a", "#e8e0cc", "#4a5a3a"][(k >> 1) % 4],
    sash: ["#e85a7a", "#f4f0e8", "#e8b040", "#c84a6a"][(k >> 1) % 4], hair: ["#5a3a22", "#2a1a12", "#c89a5a", "#7a4a2a"][(k >> 1) % 4], dress: ["#5a6a9a", "#8a3a4a", "#4a6a5a", "#6a4a7a"][(k >> 1) % 4], skin: SK[k % 4] };
  return { jacket: ["#2a2a34", "#4a3a2e", "#3a4048", "#5a5048"][(k >> 1) % 4], pants: ["#3a3a40", "#4a4440", "#2a2a30", "#5a5048"][(k >> 1) % 4], boots: "#1a1a1a",
    hat: ["tophat", "fedora", "tophat", "fedora"][(k >> 1) % 4], cap: ["#3a3028", "#5a5048"][k % 2], moustache: k % 3 ? "#3a2a20" : undefined, buttons: "#c8a040", skin: SK[(k + 1) % 4] };
};
/** today's visitors: bright jackets, caps, ponytails */
const MOD = (v: number): Outfit => {
  const k = v % 6;
  return { cut: k % 3 === 2 ? "shirt" : "tee", jacket: ["#e8463a", "#3a8ae8", "#f2c531", "#4ab87a", "#e87aa8", "#8a5ae8"][k], pants: ["#3a4a6a", "#2a2a32", "#5a6a8a", "#c8b890", "#2a2a32", "#4a4a52"][k], boots: ["#f4f2ec", "#2a2a2a"][k % 2],
    hat: ["cap", "long", "hair", "long", "cap", "hair"][k], cap: ["#2a2a34", "#e8463a", "#f4f2ec"][k % 3], hair: ["#3a2a1a", "#e0b860", "#2a1a12", "#8a4a2a", "#1a1a1a", "#c87a3a"][k], skin: SK[(k * 3) % 4], build: k === 4 ? "kid" : "adult" };
};

// ---- drawings ----
/** her, framed (gilded) or as the bare poplar panel */
const monaF = (p: Pen) => drawFramed(p.g, 300, 400, 0.16);
const monaP = (p: Pen) => drawMona(p.g, 300, 436);
const emptyFrame = (p: Pen) => { const g = p.g; g.fillStyle = "#c89a38"; g.fillRect(0, 0, 300, 400); g.clearRect(48, 64, 204, 272);
  g.strokeStyle = "#7a5a1a"; g.lineWidth = 8; g.strokeRect(6, 6, 288, 388); g.strokeRect(46, 62, 208, 276); g.strokeStyle = "#f0d070"; g.lineWidth = 5; g.strokeRect(24, 32, 252, 336); };
/** a newspaper with her face and a headline (the only words: on a real object) */
const paperFly = (k: number) => (p: Pen) => {
  const g = p.g; g.save(); g.translate(200, 150); g.transform(1, 0, 0.35 * Math.sin(k * Math.PI * 2), 1, 0, 0); g.translate(-200, -150);
  g.fillStyle = "#f4efe0"; g.fillRect(10, 10, 380, 280); g.strokeStyle = "#241726"; g.lineWidth = 7; g.strokeRect(10, 10, 380, 280);
  label(p, "LA JOCONDE", 200, 52, 46, "#241726", "serif", 340); g.fillStyle = "#241726"; g.fillRect(28, 80, 344, 5);
  g.save(); g.translate(30, 98); drawMona(g, 130, 172); g.restore();
  g.fillStyle = "#9aa4b8"; for (let i = 0; i < 8; i++) g.fillRect(180, 104 + i * 20, 190 - (i % 3) * 20, 7);
  g.restore();
};
const flashBurst = (k: number) => (p: Pen) => fxBurst(p, k, "#fffbe8", 12, 40, 240);
const sparkle = (k: number) => (p: Pen) => { const r = 120 * (0.6 + 0.4 * Math.sin(k * Math.PI)); p.poly([[150, 150 - r], [168, 132], [150 + r, 150], [168, 168], [150, 150 + r], [132, 168], [150 - r, 150], [132, 132]], "#fffbe0", 6); };
const pigeon = (flap: number) => (p: Pen) => { const w = 34 * Math.sin(flap * 2 * Math.PI); p.ell(100, 70, 40, 22, "#8a8e9a", 6); p.ell(140, 58, 16, 15, "#6a6e7a", 5); p.poly([[154, 56], [170, 60], [154, 64]], "#e8a040", 3);
  p.poly([[90, 64], [60, 64 - w], [120, 64]], "#a8acb8", 5); };
const tapRing = (k: number) => (p: Pen) => { p.g.globalAlpha = 1 - k; p.ell(100, 100, 30 + 60 * k, 30 + 60 * k, null, 10); p.g.globalAlpha = 1; };
const sweat = (p: Pen) => { p.poly([[60, 10], [88, 70], [60, 96], [32, 70]], "#9fd4ff", 6); };
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f2ee"); };
const smokeBall = (p: Pen) => { p.ell(150, 160, 120, 110, "#e8e6e2", 0); p.ell(110, 130, 70, 60, "#f6f4f0", 0); p.ell(200, 190, 70, 60, "#d4d2ce", 0); };
const broom = (p: Pen) => { p.stroke([[60, 10], [60, 300]], 12, "#8a5a32"); p.poly([[20, 290], [100, 290], [116, 380], [4, 380]], "#c8a060", 6); };
const cheer = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) { const a = -2.4 + i * 0.4; p.stroke([[150 + 40 * Math.cos(a), 150 + 40 * Math.sin(a)], [150 + (80 + 30 * k) * Math.cos(a), 150 + (80 + 30 * k) * Math.sin(a)]], 10, "#fff6c8"); } };

const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, mode: "march" | "stroll" = "stroll", fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, fo, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else P({ i, o, key, at, fo: { mode, phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false });
    blob(out, x, y, z, 1);
  };
  const profile = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "stand", expr, blink: lidAt(t, i) }, 1));
    blob(out, x, y, z, 1);
  };
  const near = (at: V3, up: number, side: number, fwd = 0.08): V3 => {
    const dx = cam.pos.x - at[0], dz = cam.pos.z - at[2], n = Math.hypot(dx, dz) || 1;
    return [at[0] + (dx / n) * fwd + cam.right.x * side, at[1] + up, at[2] + (dz / n) * fwd + cam.right.z * side];
  };
  const sit = (expr: Expr, extra: Partial<FrontOpts> = {}): FrontOpts => ({ mode: "sit", expr, ...extra });
  const puff = (key: string, at: V3, age: number, life: number, size: number) => { if (age < 0 || age > life) return; if (Math.hypot(cam.pos.x - at[0], cam.pos.y - at[1], cam.pos.z - at[2]) < size * 1.6) return; const k = age / life; card(out, `${key}${Math.round(k * 10)}`, 300, 300, smokeBall, [at[0], at[1] + 0.8 * k, at[2]], size * (0.4 + 0.8 * k), size * (0.4 + 0.8 * k), { soft: true }); };
  /** her on the wall (fixed plane facing the room), framed */
  const onWall = (lift = 0, out2 = 0) => card(out, "monaF", 300, 400, monaF, [MONA[0], MONA[1] + lift, 6.8 - out2], FW, FH, { yaw: Math.PI });
  /** her held in front of someone's chest (billboard, a touch in front of the card) */
  const held = (at: V3, framed: boolean, up = 1.25, side = 0, sc = 1, rot = 0) => framed
    ? card(out, "monaF", 300, 400, monaF, near(at, up, side, 0.12), FW * 0.62 * sc, FH * 0.62 * sc, { rot })
    : card(out, "monaP", 300, 436, monaP, near(at, up, side, 0.12), 0.53 * sc, 0.77 * sc, { rot });
  const flash = (at: V3, t0: number, size = 1.2) => { if (t > t0 - 0.02 && t < t0 + 0.2) card(out, `fl${Math.round((t - t0) * 30)}`, 500, 500, flashBurst(clamp01((t - t0) / 0.2)), at, size, size); };
  const pigeons = (cx: number, cy: number, cz: number, n = 3, r = 6) => { for (let k = 0; k < n; k++) { const a = t * 0.4 + k * 2.1, ph = PH(t + k * 0.3, 2.6, 6);
    card(out, `pg${ph}`, 200, 120, pigeon(ph), [cx + r * Math.cos(a), cy + 0.8 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], 0.5, 0.3); } };
  const bob = (k: number, amp = 0.03, rate = 5) => amp * Math.abs(Math.sin(t * rate + k));

  switch (id) {
    case 1: {
      // hook, by lamplight: the white smock lifts her off her four hooks and carries her into the dark
      const at: V3 = Ga(-0.5, 0, 6.15), u = smooth((t - T_STOLE + 0.15) / 0.5), v2 = smooth((t - 1.5) / 0.9);
      P({ i: 1, o: PERU, key: "peru", at, fo: stand(ex<Expr>(t, [0, "nervous"], [T_STOLE, "grin"], [T_MONA, "whistle"]), { headTilt: -0.05 }), grab: v2 < 0.35 ? [[MONA[0] - 0.12, MONA[1] - 0.35, 6.62], [MONA[0] - 0.3, MONA[1] - 0.1, 6.62]] : [near(at, 0.98, 0.25, 0.2), near(at, 0.98, -0.25, 0.2)] });
      if (v2 < 0.02) onWall(0.1 * u, 0.12 * u);
      else card(out, "monaF", 300, 400, monaF, ((n) => [lerp(MONA[0], n[0], v2), lerp(MONA[1] + 0.1, n[1], v2), lerp(6.6, n[2], clamp01(v2 * 3))] as V3)(near(at, 0.96, 0, 0.2)), FW * lerp(1, 0.55, v2), FH * lerp(1, 0.55, v2), { rot: -0.08 * v2 });
      if (t > T_STOLE - 0.05 && t < T_STOLE + 0.4) card(out, `sp${PH(t, 4, 4)}`, 300, 300, sparkle(PH(t, 4, 4)), [MONA[0] + 0.45, MONA[1] + 0.62, 6.7], 0.3, 0.3);
      break;
    }
    case 2: {
      // daylight: the empty patch and the four hooks; a guard strolls past yawning and doesn't look up
      const x = lerp(-3.2, 1.6, clamp01((t - 2.4) / 3.0));
      walker(2, GUARD, "guard", Ga(x, 0, 5.4), 1, 0, ex<Expr>(t, [0, "tired"], [T_NOTICE - 0.3, "yawn"], [T_DAY + 0.2, "tired"]), 1.2);
      card(out, "hookSp", 300, 300, sparkle(0.5), [MONA[0] - 0.32, MONA[1] + 0.48, 6.72], 0.16 * (0.6 + 0.4 * Math.sin(t * 6)), 0.16 * (0.6 + 0.4 * Math.sin(t * 6)));
      break;
    }
    case 3: {
      // high and wide: the crowd packs round the big history painting; nobody at hers; a guard naps on a bench
      for (let k = 0; k < 9; k++) {
        const at: V3 = Ga(-6.0 + (k % 5) * 0.65 + (k > 4 ? 0.3 : 0), 0, 4.4 + (k > 4 ? -0.8 : 0) + 0.15 * (k % 2));
        if (k === 2 || k === 6) P({ i: 10 + k, o: VIS(k), key: `vis${k % 8}`, at, fo: stand(ex<Expr>(t, [0, "smile"], [T_FAMOUS, "grin"]), { prop: "point", tilt: -0.04 }) });
        else profile(10 + k, VIS(k), `vis${k % 8}`, at, k % 3 ? 0 : 1, 1, k % 2 ? "smile" : "grin");
      }
      walker(20, VIS(3), "vis3", Ga(lerp(4.0, -1.2, clamp01((t - 5.5) / 3.6)), 0, 4.8), -1, 0, "smile", 1.3);
      P({ i: 21, o: GUARD, key: "guard", at: Ga(3.0, 0, -0.45), fo: sit("sleep") });
      break;
    }
    case 4: {
      // tracking along the packed wall: visitors stroll by; she is one of thousands
      for (let k = 0; k < 3; k++) walker(30 + k, VIS(k + 4), `vis${(k + 4) % 8}`, Ga(-7.4 + 3.4 * k - 0.9 * (t - 9.0), 0, 4.9 - 0.3 * k), -1, 0, k === 1 ? "grin" : "smile", 1.3);
      break;
    }
    case 5: {
      // Monday, the gates shut: a sweeper outside, a couple reads the sign and turns away, pigeons
      const sx = lerp(-4.2, -1.8, clamp01((t - 11.9) / 2.4));
      walker(40, SWEEP, "sweep", Pr(sx, 0, 14.6), 1, 0, "whistle", 1.1);
      card(out, "broom", 140, 400, broom, near(Pr(sx, 0, 14.6), 0.55, 0.28, 0.15), 0.2, 0.55, { rot: 0.3 * Math.sin(t * 6) });
      profile(41, VIS(1), "vis1", Pr(0.7, 0, 16.6), 0, 1, ex<Expr>(t, [0, "neutral"], [T_CLOSED, "sad"]));
      profile(42, VIS(2), "vis2", Pr(1.35, 0, 16.4), 0, 1, ex<Expr>(t, [0, "neutral"], [T_CLOSED + 0.1, "stern"]));
      pigeons(-1, 3.2, 12, 3, 3.5);
      break;
    }
    case 6: {
      // the man in the white smock walks the empty, closed gallery to her and lifts her down
      const x = peruX(t), at: V3 = Ga(x, 0, 6.15), arrived = t > T_LIFTED - 0.25;
      if (!arrived) walker(1, PERU, "peru", at, 1, 0, ex<Expr>(t, [0, "nervous"], [T_WORKER - 0.4, "grin"]), 1.5);
      else P({ i: 1, o: PERU, key: "peru", at, fo: stand("grin"), grab: t < T_LIFTED + 0.64 ? [[MONA[0] - 0.12, MONA[1] - 0.3, 6.6], [MONA[0] - 0.3, MONA[1] - 0.1, 6.6]] : [near(at, 0.98, 0.24, 0.2), near(at, 0.98, -0.24, 0.2)] });
      const u = smooth((t - T_LIFTED) / 0.5), v2 = smooth((t - T_LIFTED - 0.4) / 0.5);
      if (v2 < 0.02) onWall(0.1 * u, 0.15 * u);
      else card(out, "monaF", 300, 400, monaF, ((n) => [lerp(MONA[0], n[0], v2), lerp(MONA[1] + 0.1, n[1], v2), lerp(6.6, n[2], clamp01(v2 * 3))] as V3)(near(at, 0.96, 0, 0.2)), FW * lerp(1, 0.52, v2), FH * lerp(1, 0.52, v2), { rot: -0.06 * v2 });
      break;
    }
    case 7: {
      // the stairwell trick: the frame is left behind; the bare panel goes under the smock; he strolls out of the door
      const out1 = t > T_WALKED - 0.1, p0: V3 = Ga(-0.75, 0, 6.1);
      card(out, "frameE", 300, 400, emptyFrame, Ga(-1.55, 0.62, 6.62), FW * 0.9, FH * 0.9, { yaw: Math.PI + 0.25, rot: 0.08 });
      if (!out1) {
        const k = smooth((t - T_SMOCK + 0.25) / 0.3);
        P({ i: 1, o: PERU, key: "peru", at: p0, fo: stand(ex<Expr>(t, [0, "grin"], [T_HID - 0.1, "nervous"], [T_SMOCK - 0.2, "whistle"]), { headTilt: 0.07 * Math.sin(t * 5.5), tilt: 0.03 * Math.sin(t * 3.1) }), grab: [near(p0, lerp(0.98, 0.8, k) - 0.05, 0.2 * lerp(1, 0.5, k), 0.1), near(p0, lerp(0.98, 0.8, k) - 0.05, -0.2 * lerp(1, 0.5, k), 0.1)] });
        if (k < 0.98) held(p0, false, lerp(0.98, 0.8, k), 0, lerp(0.62, 0.3, k));
        if (t > T_SMOCK - 0.1 && t < T_SMOCK + 0.3) card(out, "ml", 300, 200, motionL, near(p0, 1.0, 0.35, 0.2), 0.4, 0.26);
      } else {
        const p = outP(t);
        walker(1, PERU, "peru", p, -1, -0.6, "whistle", 1.5);
      }
      break;
    }
    case 8: {
      // the next morning: Louis Béroud the copyist strolls in with his easel under his arm, whistling
      const k = clamp01((t - 19.85) / 1.9), at: V3 = Ga(lerp(-4.4, -1.4, k), 0, lerp(3.4, 4.7, k)), walking = k < 1;
      if (walking) walker(50, BEROUD, "beroud", at, 1, 0.4, "whistle", 1.4);
      else P({ i: 50, o: BEROUD, key: "beroud", at, fo: stand("smile", { prop: "brushUp" }) });
      veh("easel", "#8a5a32", walking ? [at[0] + 0.8, 0.2 + bob(0, 0.04, 9), at[2] + 0.25] : [at[0] - 0.6, 0, at[2] + 0.4], walking ? Math.PI / 2 : 0.3, walking ? { roll: -0.35, s: 0.8 } : { s: 0.85 });
      walker(51, GUARD, "guard", Ga(lerp(1.0, 3.6, clamp01((t - 19.8) / 2.3)), 0, 2.6), 1, 0, "tired", 1.1);
      break;
    }
    case 9: {
      // his face (from the wall), then four iron hooks
      const at: V3 = Ga(-0.62, 0, 4.72);
      P({ i: 50, o: BEROUD, key: "beroud", at, fo: stand(ex<Expr>(t, [0, "smile"], [21.9, "neutral"], [T_FOUND, "shock"]), { prop: t < T_FOUND ? "brushUp" : null, headTilt: t > T_FOUND ? -0.06 : 0.03 }) });
      veh("easel", "#8a5a32", Ga(-1.35, 0, 4.4), 0.4, { s: 0.85 });
      if (t > T_HOOKS - 0.1) for (const [dx, dy] of [[-0.32, -0.48], [0.32, -0.48], [-0.32, 0.48], [0.32, 0.48]] as const) {
        const k = pop(t, T_HOOKS - 0.1 + 0.08 * (dx > 0 ? 1 : 0) + 0.16 * (dy > 0 ? 1 : 0)); if (k > 0) card(out, "hookSp", 300, 300, sparkle(0.5), [MONA[0] + dx, MONA[1] + dy, 6.72], 0.14 * k, 0.14 * k); }
      break;
    }
    case 10: {
      // the prefecture: two gendarmes march the poet in; the press camera flashes
      const k = clamp01((t - 24.2) / 1.2), x = lerp(-1.6, 0.2, k);
      walker(60, GEND, "gend", Po(x - 0.7, 0, 0.75), 1, 0, "stern", 1.5, "march");
      if (k < 1) walker(61, POET, "poet", Po(x, 0, 0.6), 1, 0, ex<Expr>(t, [0, "nervous"], [T_ARRESTED, "shock"]), 1.5);
      else P({ i: 61, o: POET, key: "poet", at: Po(x, 0, 0.6), fo: stand(ex<Expr>(t, [0, "shock"], [T_POET, "sad"]), { tilt: -0.04 }) });
      walker(62, GEND, "gend", Po(x + 0.7, 0, 0.45), 1, 0, "stern", 1.5, "march");
      veh("pressCam", "#2a2a2a", Po(1.9, 0, -1.2), -0.76);
      P({ i: 63, o: PHOTOG, key: "photog", at: Po(2.3, 0, -1.5), fo: stand("grin", { prop: "point", tilt: -0.05 }) });
      flash(Po(1.72, 1.72, -1.1), T_ARRESTED - 0.05, 1.4);
      P({ i: 64, o: DETECT, key: "det", at: Po(-0.6, 0, 1.95), fo: stand(ex<Expr>(t, [0, "stern"], [T_ARRESTED + 0.3, "proud"]), { prop: "paper" }) });
      break;
    }
    case 11: {
      // Picasso on the chair under the lamp; the detective jabs a finger at him
      P({ i: 70, o: PICASSO, key: "pic", at: Po(0, 0.4, -0.45), fo: sit(ex<Expr>(t, [0, "nervous"], [27.6, "shock"], [28.4, "nervous"], [T_PICASSO, "shock"])) });
      if (t > 27.4) card(out, `sw${PH(t, 1.5, 3)}`, 120, 120, sweat, near(Po(0, 0.4, -0.45), 1.78 - 0.1 * PH(t, 1.5, 3), 0.18, 0.15), 0.07, 0.07);
      P({ i: 64, o: DETECT, key: "det", at: Po(0.68, 0, 0.1), fo: stand(ex<Expr>(t, [0, "stern"], [27.4, "angry"]), { prop: "point", tilt: -0.06 - 0.04 * Math.abs(Math.sin(t * 5)), facing: -1 }) });
      P({ i: 60, o: GEND, key: "gend", at: Po(-0.95, 0, 0.6), fo: stand("stern") });
      break;
    }
    case 12: {
      // reopened: the gates swing open and Paris pours in from both sides along the railings
      const go = t > T_REOPENED - 0.2;
      for (let k = 0; k < 18; k++) {
        const sd = k % 2 ? 1 : -1, j = k >> 1, dist = 2.2 + j * 0.95 - (go ? (t - T_REOPENED + 0.2) * 1.4 : 0);
        let at: V3, dx = -sd, dz = 0;
        if (dist > 0) at = Pr(sd * (1.6 + dist), 0, 15.6 - 0.25 * (j % 2));
        else { at = Pr(sd * 1.6 * Math.max(0, 1 + dist), 0, 15.6 - dist * 1.5); dx = 0; dz = 1; }
        if (at[2] - PARIS[2] > 19.5) continue;
        if (go) walker(80 + k, VIS(k), `vis${k % 8}`, at, dx, dz, k % 3 ? "grin" : "smile", 1.6);
        else profile(80 + k, VIS(k), `vis${k % 8}`, at, -sd, 0, k % 4 ? "tired" : "neutral");
      }
      P({ i: 99, o: GUARD, key: "guard", at: Pr(2.7, 0, 17.0), fo: stand(ex<Expr>(t, [0, "neutral"], [T_REOPENED, "grin"]), { wave: 0.7 }) });
      pigeons(0, 6, 22, 4, 5);
      break;
    }
    case 13: {
      // they came to stare at the empty wall: faces from the wall, then the crowd in profile staring at it
      const pov = t < T_STARE + 0.1;
      const spots: [number, number][] = [[-1.6, 3.6], [-0.7, 3.2], [0.2, 3.4], [1.1, 3.1], [1.9, 3.7], [-1.2, 2.4], [0.6, 2.3], [-0.2, 1.6], [1.5, 2.2]];
      spots.forEach(([x, z], k) => {
        const e: Expr = (["shock", "sad", "neutral", "teary", "shock", "nervous", "sad", "neutral", "shock"] as Expr[])[k];
        if (pov) P({ i: 100 + k, o: VIS(k + 2), key: `vis${(k + 2) % 8}`, at: Ga(x, 0, z), fo: stand(e, k === 3 ? { prop: "paper" } : {}) });
        else profile(100 + k, VIS(k + 2), `vis${(k + 2) % 8}`, Ga(x, 0, z), 0, 1, e);
      });
      veh("stanchion", "#c8a040", Ga(-1.0, 0, 5.9));
      break;
    }
    case 14: {
      // the twist, in his attic by lamplight: the thief, and his trunk
      P({ i: 1, o: PERU, key: "peru", at: Rm(-0.35, 0, 0.6), fo: stand(ex<Expr>(t, [0, "neutral"], [T_TWIST, "grin"], [36.3, "proud"]), { headTilt: t > T_TWIST ? -0.06 : 0 }) });
      veh("trunk", "#6a4428", Rm(0.75, 0, 1.4), 0.2);
      break;
    }
    case 15: {
      // flashback (golden): the handyman fits the glass case over her; a foreman checks it off
      P({ i: 1, o: PERU, key: "peru", at: Ga(0.82, 0, 6.05), fo: stand(ex<Expr>(t, [0, "smile"], [T_PERUGGIA, "proud"], [T_BUILD, "grin"]), { prop: "wrenchUp", tilt: 0.04 * Math.sin(t * 6) }) });
      veh("ladder", "#a87a4a", Ga(-0.95, 0, 6.35), 0.2);
      profile(110, GUARD, "guard", Ga(-0.6, 0, 5.6), 1, 0, ex<Expr>(t, [0, "neutral"], [T_GLASS - 0.2, "smile"]));
      break;
    }
    case 16: {
      // macro: he taps the glass with a knuckle and grins beside her
      const at: V3 = Ga(0.66, 0, 6.3);
      P({ i: 1, o: PERU, key: "peru", at, fo: stand(ex<Expr>(t, [0, "smile"], [T_GLASS - 0.3, "grin"]), { prop: "point", tilt: 0.02 * Math.sin(t * 14), facing: -1 }) });
      for (const t0 of [T_GLASS - 0.1, T_GLASS + 0.3]) { const k = clamp01((t - t0) / 0.35); if (k > 0 && k < 1) card(out, `tap${Math.round(k * 8)}`, 200, 200, tapRing(k), [MONA[0] + 0.34, MONA[1] + 0.05, 6.64], 0.22, 0.22, { yaw: Math.PI }); }
      if (t > T_GLASS && t < T_GLASS + 0.7) card(out, `gs${PH(t, 3, 4)}`, 300, 300, sparkle(PH(t, 3, 4)), [MONA[0] - 0.3, MONA[1] + 0.4, 6.62], 0.22, 0.22);
      break;
    }
    case 17: {
      // top-down in the attic: the trunk lid flies open, the false bottom lifts: there she is
      const open = t > T_TRUNK + 0.15;
      veh(open ? "trunkOpen" : "trunk", "#6a4428", Rm(0.8, 0, 1.45), 0);
      if (open) card(out, "monaFlat", 300, 436, monaP, Rm(0.8, 0.235, 1.39), 0.34 * smooth((t - T_TRUNK - 0.15) / 0.25) + 0.01, 0.48 * smooth((t - T_TRUNK - 0.15) / 0.25) + 0.01, { flat: true, rot: Math.PI });
      P({ i: 1, o: PERU, key: "peru", at: Rm(0.85, 0, 2.0), fo: stand(ex<Expr>(t, [0, "nervous"], [T_TRUNK + 0.2, "grin"], [T_YEARS, "proud"])) });
      break;
    }
    case 18: {
      // Florence, December 1913: he props her on the dealer's counter; the dealer's eyes go wide
      P({ i: 1, o: PERU_T, key: "perut", at: Fl(-0.9, 0, 0.75), fo: stand(ex<Expr>(t, [0, "grin"], [T_OFFERED, "proud"]), { tilt: 0.05 }), grab: [Fl(-0.4, 1.2, 1.2)] });
      card(out, "monaUp", 300, 436, monaP, Fl(-0.15, 1.42, 1.22), 0.53, 0.77);
      P({ i: 120, o: DEALER, key: "dealer", at: Fl(0.5, 0, 2.0), fo: stand(ex<Expr>(t, [0, "neutral"], [T_OFFERED + 0.3, "shock"], [T_FLORENCE, "nervous"])) });
      break;
    }
    case 19: {
      // and got arrested: the carabinieri burst in; hands up
      P({ i: 1, o: PERU_T, key: "perut", at: Rm(-0.3, 0, 0.75), fo: t < T_ARREST2 - 0.1 ? stand("grin") : { mode: "fall", expr: "shock" } });
      veh("trunk", "#6a4428", Rm(-1.1, 0, 1.6), 0.4);
      const k = smooth((t - 46.9) / 0.5);
      P({ i: 130, o: CARAB, key: "carab", at: Rm(lerp(1.3, 0.45, k), 0, lerp(-0.3, 0.2, k)), fo: stand("stern", { prop: "point", tilt: -0.04, facing: -1 }) });
      P({ i: 131, o: CARAB, key: "carab", at: Rm(lerp(-1.8, -1.0, k), 0, lerp(-0.2, 0.35, k)), fo: stand("stern", { facing: 1 }) });
      if (t > T_ARREST2 - 0.05 && t < T_ARREST2 + 0.4) card(out, `ch${PH(t, 3, 3)}`, 300, 300, cheer(PH(t, 3, 3)), near(Rm(-0.3, 0, 0.75), 2.2, 0, 0.1), 0.6, 0.6);
      break;
    }
    case 20: {
      // her face on every poster: a newsboy shouts the news; a passer-by stops to read
      P({ i: 140, o: NEWSBOY, key: "newsboy", at: Pr(-8.4, 0, 4.6), fo: stand(ex<Expr>(t, [0, "laugh"], [49.6, "grin"], [T_DISAPP, "laugh"]), { prop: "paperUp", headTilt: -0.04 + 0.03 * Math.sin(t * 6) }) });
      profile(141, VIS(1), "vis1", Pr(-9.5, 0, 5.7), 1, 1, "shock");
      walker(142, VIS(4), "vis4", Pr(lerp(-12.5, -9.4, clamp01((t - 48.3) / 2.8)), 0, 3.6), 1, 0, "smile", 1.4);
      pigeons(-8, 5.5, 6, 2, 2.5);
      break;
    }
    case 21: {
      // the bench by the kiosk: Paris reads about her
      P({ i: 150, o: VIS(0), key: "vis0", at: Pr(5.95, 0, 2.55), fo: sit(ex<Expr>(t, [0, "neutral"], [T_STORY - 0.2, "shock"]), { prop: "paper" }) });
      P({ i: 151, o: VIS(3), key: "vis3", at: Pr(7.05, 0, 2.55), fo: sit(ex<Expr>(t, [0, "smile"], [T_STORY, "laugh"]), { prop: "paper" }) });
      P({ i: 152, o: VIS(6), key: "vis6", at: Pr(8.4, 0, 2.0), fo: stand(ex<Expr>(t, [0, "neutral"], [52.3, "shock"])) });
      P({ i: 153, o: NEWSBOY, key: "newsboy", at: Pr(4.6, 0, 4.3), fo: stand("grin", { prop: "paperUp" }) });
      break;
    }
    case 22: {
      // sunset aerial: her face on front pages, flying off over the roofs and out to the world
      for (let k = 0; k < 14; k++) {
        const age = t - 53.5 - k * 0.22; if (age < 0) continue;
        const a = k * 2.39, sp = 6 + (k % 4) * 1.5, ph = PH(t + k * 0.21, 1.3, 8);
        const at = Pr(4 + Math.cos(a) * sp * age, 8 + 2.2 * age + 1.5 * Math.sin(age * 2 + k), 14 + Math.sin(a) * sp * age * 0.8 + 3 * age);
        card(out, `pp${ph}`, 400, 300, paperFly(ph), at, 4.0, 3.0, { rot: 0.4 * Math.sin(age * 3 + k) });
      }
      break;
    }
    case 23: {
      // a painting... then a celebrity: the press crowds the rope, flashbulbs pop
      if (t > T_CELEB - 0.8) {
        const cams: V3[] = [Ga(-2.2, 0, 4.6), Ga(-0.3, 0, 3.9), Ga(1.3, 0, 4.3)];
        cams.forEach((c, k) => { veh("pressCam", "#2a2a2a", c, 0.25 * (1 - k)); P({ i: 160 + k, o: k === 1 ? VIS(2) : PHOTOG, key: k === 1 ? "vis2" : "photog", at: [c[0] + 0.4, 0, c[2] - 0.45], fo: stand(k % 2 ? "grin" : "laugh", { prop: "point", tilt: -0.04 }) });
          for (let j = 0; j < 3; j++) flash([c[0] + 0.18, 1.72, c[2] + 0.12], T_CELEB + 0.05 + j * 0.42 + k * 0.17, 1.3); });
        veh("stanchion", "#c8a040", Ga(-1.0, 0, 5.4));
      }
      break;
    }
    case 24: {
      // 1914: she comes home: two officials carry her to the gate between cheering crowds
      const z = lerp(11.6, 9.6, clamp01((t - 60.8) / 2.9));
      P({ i: 170, o: OFFICIAL, key: "official", at: Pr(-0.42, 0, z), fo: stand(ex<Expr>(t, [0, "proud"], [T_1914, "smile"])), grab: [Pr(-0.24, 0.86, z - 0.15)] });
      P({ i: 171, o: OFFICIAL, key: "official", at: Pr(0.42, 0, z - 0.05), fo: stand("proud"), grab: [Pr(0.24, 0.86, z - 0.15)] });
      card(out, "monaF", 300, 400, monaF, Pr(0, 1.02 + bob(0, 0.02, 6), z - 0.13), FW * 0.7, FH * 0.7);
      for (let k = 0; k < 14; k++) {
        const sd = k % 2 ? 1 : -1, j = k >> 1, at = Pr(sd * (2.2 + 0.55 * (j % 3)), 0, 5.0 + j * 1.25);
        P({ i: 180 + k, o: VIS(k), key: `vis${k % 8}`, at, fo: stand(k % 3 ? "laugh" : "grin", { wave: q(0.5 + 0.5 * Math.sin(t * 7 + k), 4) }) });
      }
      break;
    }
    case 25: {
      // today: the crowd and its phones; selfies with her; the camera rises back over them all
      for (let k = 0; k < 16; k++) {
        const x = -2.6 + (k % 6) * 1.0 + (k > 5 ? 0.5 : 0) - (k > 11 ? 0.4 : 0), z = 4.9 - Math.floor(k / 6) * 0.95 + 0.12 * (k % 2);
        P({ i: 200 + k, o: MOD(k), key: `mod${k % 6}`, at: Ga(x, 0, z), fo: stand(k % 4 === 1 ? "laugh" : k % 3 ? "grin" : "smile", { prop: k % 5 === 3 ? null : "phoneUp", headTilt: 0.04 * Math.sin(t * 2 + k) }) });
      }
      veh("stanchion", "#c8a040", Ga(-1.0, 0, 5.7)); veh("stanchion", "#c8a040", Ga(1.0, 0, 5.7));
      P({ i: 220, o: GUARD, key: "guardM", at: Ga(2.6, 0, 6.0), fo: stand("tired") });
      break;
    }
  }
  return out;
};
export { FPS };
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
