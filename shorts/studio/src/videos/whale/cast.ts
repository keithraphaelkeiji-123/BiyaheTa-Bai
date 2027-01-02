// "The Exploding Whale" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, fxPuff, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, Bc, Rd, Of, Rm, Pk, duneY, T_STINK, T_HWY, T_PLAN, T_BOULDER, T_TINY, T_GULLS, T_ROLL, T_THEN, T_BOOM, T_ALL, T_SNOW, T_CRUSH, T_LOT, T_PAY, T_STILL, T_FIX, T_BIGGER, T_VOTE, T_EXPL, T_END } from "./story";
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

export type Kind = "whale" | "whaleX" | "crates" | "car" | "carX" | "dozer" | "plunger" | "plungerDown" | "boulder";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** our lead: the highway engineer, white shirt, brown slacks, a yellow hard hat */
const THORN: Outfit = { cut: "shirt", jacket: "#f4f0e4", pants: "#5a4a3a", boots: "#2a2020", hat: "cap", cap: "#f4c43a", skin: SK[0], buttons: "#3a3a46", moustache: "#6a4a2e" };
const CREW: Outfit[] = [0, 1, 2].map((k) => ({ cut: "overall", jacket: "#e8742a", pants: ["#3a4a6a", "#4a4a52", "#3a3a46"][k], boots: "#2a2020", hat: "cap", cap: "#f4c43a", skin: SK[k + 1], moustache: k === 1 ? "#3a2a20" : undefined }));
const REPORTER: Outfit = { cut: "suit", tie: "#8a2c34", jacket: "#7a6a4a", pants: "#4a3a2a", boots: "#2a2020", hat: "hair", hair: "#5a3a22", skin: SK[0], buttons: "#c8a040" };
const CAMMAN: Outfit = { cut: "suit", tie: "#c8a040", jacket: "#3a5a4a", pants: "#3a3a46", boots: "#2a2020", hat: "cap", cap: "#2a2a30", skin: SK[2], moustache: "#3a2a20" };
const OWNER: Outfit = { cut: "suit", tie: "#2a3a5a", jacket: "#a83a2a", pants: "#3a3a46", boots: "#2a2020", hat: "hair", hair: "#a8a8a8", skin: SK[1], build: "stout" };
const LOCAL: Outfit[] = [
  { jacket: "#e8a030", pants: "#4a3a2a", boots: "#2a2020", hat: "hair", hair: "#6a3a22", skin: SK[0] },
  { jacket: "#3a8a8a", dress: "#3a8a8a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#d8b060", skin: SK[1] },
  { jacket: "#8a4a2a", pants: "#2a3a5a", boots: "#2a2020", hat: "cap", cap: "#c8323a", skin: SK[2], moustache: "#3a2a20" },
  { jacket: "#c8b040", dress: "#c8b040", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#3a2a20", skin: SK[3] },
  { jacket: "#5a6a8a", pants: "#4a4a52", boots: "#2a2020", hat: "hair", hair: "#1e1a18", skin: SK[3] },
  { jacket: "#d86a5a", pants: "#3a3a46", boots: "#2a2020", hat: "fedora", cap: "#5a4a3a", skin: SK[0], moustache: "#8a8a8a" },
  { jacket: "#6a8a3a", pants: "#4a3a2a", boots: "#2a2020", hat: "hair", hair: "#c8a060", skin: SK[1], build: "kid" },
  { jacket: "#e8e0cc", dress: "#a83a5a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#8a4a22", skin: SK[0] },
];

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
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


const sign = (t1: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, 165, 84, INKC, "sans-serif", 700); };

/** a seagull, side view facing right, 400 x 320 (feet at y 300); fly: 0 standing, 1/2 wings up/down; eye: open | wink | shock */
const gull = (fly = 0, eye = "open", pose = "stand") => (p: Pen) => {
  if (!fly) for (const x of [180, 206]) { p.stroke([[x, 236], [x + 2, 296]], 8, "#e8a030"); p.stroke([[x - 12, 298], [x + 18, 298]], 7, "#e8a030"); }
  p.poly([[100, 190], [30, 176], [36, 206], [110, 214]], "#3a3a42", 8);
  p.ell(180, 196, 96, 56, "#f8f8f4", 10, 0, 360, -6);
  if (fly === 1) p.poly([[120, 180], [210, 40], [280, 60], [220, 186]], "#9aa0aa", 9); else if (fly === 2) p.poly([[120, 200], [210, 300], [270, 290], [220, 206]], "#9aa0aa", 9);
  else { p.ell(162, 186, 74, 34, "#9aa0aa", 8, 0, 360, -6); p.poly([[100, 186], [70, 190], [100, 204]], "#241726", 5); }
  const hx = pose === "peck" ? 296 : 270, hy = pose === "peck" ? 176 : 112;
  p.ell(hx, hy, 40, 36, "#f8f8f4", 10);
  p.poly([[hx + 32, hy + 2], [hx + 78, hy + 10], [hx + 74, hy + 18], [hx + 32, hy + 16]], "#f4c43a", 6); p.ell(hx + 66, hy + 16, 5, 5, "#d8323a", 0);
  const ex2 = hx + 10, ey = hy - 6;
  if (eye === "wink") p.stroke([[ex2 - 10, ey + 2], [ex2 + 10, ey - 4]], 7);
  else { const r = eye === "shock" ? 13 : 9; p.ell(ex2, ey, r, r, "#f4e8a0", 5); p.ell(ex2 + 2, ey, r * 0.45, r * 0.45, "#241726", 0); p.stroke([[ex2 - 16, ey - 14], [ex2 + 14, ey - 10]], 6); }
};
/** a chunk of blubber, 200 x 160, three shapes */
const chunk = (k: number) => (p: Pen) => {
  const pts: [number, number][] = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, rr = 60 + 18 * Math.sin(i * 2.3 + k * 1.7); pts.push([100 + rr * 1.2 * Math.cos(a), 80 + rr * 0.9 * Math.sin(a)]); }
  p.poly(pts, k % 2 ? "#e0b0a0" : "#d8a090", 8); p.ell(100 - 20 * (k % 3), 60, 44, 26, "#5a6070", 0); p.ell(120, 100, 20, 12, "#f4e0d8", 0);
};
/** a billow of blast smoke: sand, grey or fire, 400 x 400 */
const billow = (k: number, c: string) => (p: Pen) => { p.g.save(); p.g.translate(200, 200); p.g.scale(0.74, 0.74); p.g.translate(-200, -215); for (let i = 0; i < 7; i++) { const a = i * 0.9 + k; p.ell(200 + 110 * Math.cos(a) * (i % 2 ? 0.6 : 1), 220 + 90 * Math.sin(a) * 0.8, 80 + 20 * (i % 3), 70 + 15 * (i % 2), c, 8); } p.ell(200, 210, 110, 100, c, 0); p.g.restore(); };
const flash = (k: number) => (p: Pen) => fxBurst(p, k, "#ffe27a", 12, 40, 230);
const stink = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const pts: [number, number][] = []; for (let j = 0; j < 14; j++) pts.push([60 + i * 90 + 18 * Math.sin(j * 0.9 + k + i), 190 - j * 12]); p.stroke(pts, 12, "#8ab83a"); } };
const crateCard = (p: Pen) => { p.poly([[10, 10], [290, 10], [290, 190], [10, 190]], "#c8945a", 9); label(p, "DYNAMITE", 150, 90, 52, "#c8282a", "sans-serif", 260); p.stroke([[10, 150], [290, 150]], 6, "#8a5a32"); };
const stick = (p: Pen) => { p.poly([[10, 20], [250, 20], [250, 70], [10, 70]], "#c8282a", 7); p.stroke([[250, 45], [300, 30], [330, 40]], 5, "#3a2a1a"); };
const rock = (k: number) => (p: Pen) => p.poly([[20, 60 + 10 * k], [70, 10], [150 - 10 * k, 30], [180, 110], [100, 150], [30, 130]], "#8a8478", 7);
const puff = (k: number) => (p: Pen) => fxPuff(p, k);
const tvCam = (p: Pen) => { for (const [x0, x1] of [[150, 60], [150, 240], [150, 160]] as const) p.stroke([[x0, 230], [x1, 490]], 12, "#3a3a42");
  p.poly([[60, 110], [250, 110], [250, 230], [60, 230]], "#2a2a30", 8); p.ell(110, 90, 50, 50, "#3a3a42", 7); p.ell(200, 90, 50, 50, "#3a3a42", 7); p.poly([[250, 140], [300, 130], [300, 210], [250, 200]], "#1e1e22", 7); p.ell(300, 170, 18, 36, "#4a6a8a", 5);
  p.poly([[70, 125], [170, 125], [170, 150], [70, 150]], "#c8a040", 0); label(p, "TV", 120, 138, 24, "#241726", "sans-serif", 90); };
const check = (p: Pen) => { p.poly([[10, 10], [490, 10], [490, 230], [10, 230]], "#d8ecd8", 8); label(p, "STATE OF OREGON", 200, 50, 32, "#2a4a3a", "serif", 340); label(p, "PAY TO THE ORDER OF", 160, 110, 22, "#3a3a42", "sans-serif", 280);
  p.stroke([[40, 150], [460, 150]], 3, "#3a3a42"); label(p, "$", 420, 60, 40, "#2a4a3a", "serif", 60); p.stroke([[300, 200], [460, 190]], 4, "#2a3a8a"); };
const ballot = (p: Pen) => { p.poly([[10, 10], [190, 10], [190, 250], [10, 250]], "#f8f4e8", 7); for (let i = 0; i < 3; i++) { p.poly([[30, 40 + i * 70], [60, 40 + i * 70], [60, 70 + i * 70], [30, 70 + i * 70]], null as unknown as string, 4); p.stroke([[75, 55 + i * 70], [170, 55 + i * 70]], 6, "#8a8a92"); } p.stroke([[34, 54], [44, 66], [62, 36]], 7, "#2a3a8a"); };
const voteSign = (p: Pen) => { p.poly([[10, 10], [390, 10], [390, 150], [10, 150]], "#f4ead0", 8); label(p, "VOTE HERE", 200, 82, 64, "#2a3a6a", "sans-serif", 340); };
const hardHat = (p: Pen) => { p.ell(150, 120, 110, 90, "#f4c43a", 9, 180, 360); p.poly([[20, 118], [280, 118], [280, 140], [20, 140]], "#e8b030", 8); p.stroke([[150, 32], [150, 118]], 10, "#e8b030"); };
const spark = (k: number) => (p: Pen) => { p.stroke([[60, 200], [120, 160], [200, 180]], 8, "#3a2a1a"); fxBurst(p, k, "#ffe27a", 8, 10, 60); };
const oneStick = (p: Pen) => { p.poly([[70, 230], [360, 170], [375, 240], [85, 300]], "#d8281a", 12); p.stroke([[368, 205], [420, 170], [440, 120]], 10, "#3a2a1a"); p.ell(445, 105, 26, 26, "#ffd23a", 8); void spark; };
const bigBoom = (p: Pen) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; p.ell(250 + 140 * Math.cos(a), 260 + 110 * Math.sin(a), 100, 85, i % 2 ? "#ffb040" : "#f86a30", 8); } p.ell(250, 260, 140, 120, "#ffe27a", 0); };
const crack = (p: Pen) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; p.stroke([[150, 150], [150 + 120 * Math.cos(a), 150 + 120 * Math.sin(a) * 0.4]], 8, "#5a4a3a"); } };
const motion = (p: Pen) => { for (let i = 0; i < 5; i++) p.stroke([[20 + 10 * (i % 2), 30 + i * 40], [260 - 30 * (i % 2), 30 + i * 40]], 8, "#f4f0e4"); };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const hsh = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const walk = (ph = 1.6) => q((t * ph) % 1, 30);
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, pitch = 0, roll = 0) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, pitch, roll });
  /** a gull as a lit card: sz = height in metres */
  const bird = (at: V3, sz: number, o: { fly?: number; eye?: string; pose?: string }, mirror = false) => {
    const d = cam.pos.distanceTo(tmp.set(at[0], at[1] + sz / 2, at[2])) / sz, k = d < 5 ? 1.2 : d < 12 ? 0.8 : d < 30 ? 0.4 : 0.25;
    out.places.push({ key: `gl|${fkey(o)}`, x: at[0], y: at[1], z: at[2], scale: sz / (480 * SU), mirror, size: [Math.round(600 * k), Math.round(1000 * k), k],
      draw: (p) => { p.g.save(); p.g.translate(0, 525); p.g.scale(1.5, 1.5); gull(o.fly ?? 0, o.eye ?? "open", o.pose ?? "stand")(p); p.g.restore(); } });
  };
  const flock = (c: V3, n: number, r: number, sz = 0.7) => { for (let i = 0; i < n; i++) { const a = t * (0.5 + 0.2 * hsh(i, 1)) + i * 2.1; bird([c[0] + r * Math.cos(a), c[1] + 1.5 * Math.sin(a * 1.7 + i), c[2] + r * 0.4 * Math.sin(a)], sz, { fly: 1 + (Math.floor(t * 6 + i) % 2) }, Math.sin(a) > 0); } };
  /** someone running along (dx, dz): a side card when seen from the side, a front card otherwise */
  const runner = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 2.8) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: 1.5 * v.fs, expr, blink: lidAt(t, i) }, 1));
    else P({ i, o, key, at, fo: { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), lift: 90, expr }, blob: false });
    blob(out, x, y, z, 1);
  };
  /** the blast at c from t0: a flash, billowing columns of sand and smoke, chunks flung up in arcs */
  const blast = (c: V3, t0: number, sc = 1, nChunks = 30) => {
    const a = t - t0; if (a < 0) return;
    if (a < 0.45) card(out, `fl${Math.floor(a * 20)}`, 500, 500, flash(a / 0.45), [c[0], c[1] + 3 * sc, c[2]], 22 * sc, 22 * sc);
    for (let i = 0; i < 16; i++) { const g2 = a - 0.03 * i; if (g2 < 0) continue; const hgt = (3 + 2.2 * i) * sc * (1 - Math.exp(-g2 * 2.5)), w = 1.35 * (4 + 0.5 * i + 2 * g2) * sc;
      const colr = i < 4 && g2 < 1.5 ? (i % 2 ? "#ffd84a" : "#ff9a2a") : i % 3 === 0 ? "#a8a098" : i % 3 === 1 ? "#e8d0a0" : "#c8b890";
      card(out, `bl${i % 4}${colr}`, 400, 400, billow(i % 4, colr), [c[0] + (hsh(i, 1) - 0.5) * 5 * sc, c[1] + hgt, c[2] + (hsh(i, 2) - 0.5) * 3 * sc], w, w); }
    for (let i = 0; i < 9; i++) { const u = (i - 4) / 4, r = 11 * (1 - Math.exp(-a * 3)) * sc; card(out, `br${i % 3}`, 400, 400, billow(i % 3, "#f0dcae"), [c[0] + u * r, c[1] + 1.1 * sc, c[2] + 5 * (1 - Math.abs(u)) * sc], 4.2 * sc, 3.6 * sc); }
    for (let i = 0; i < nChunks; i++) { const vy = (14 + 18 * hsh(i, 3)) * sc, vx = (hsh(i, 4) - 0.5) * 22 * sc, vz = (hsh(i, 5) - 0.5) * 22 * sc, y = vy * a - 4.9 * a * a;
      if (y < -1) continue; const sz2 = (0.8 + 1.7 * hsh(i, 6)) * sc; card(out, `ck${i % 3}`, 200, 160, chunk(i % 3), [c[0] + vx * a, c[1] + 2 + y, c[2] + vz * a], sz2 * 1.25, sz2, { rot: a * 4 + i }); }
  };
  /** blubber falling around centre c (radius r) from the sky */
  const rain = (c: V3, r: number, n: number, rate = 1.0, big = 1) => { for (let i = 0; i < n; i++) { const ph = (t * rate * (0.6 + 0.4 * hsh(i, 1)) + hsh(i, 2)) % 1, y = 14 * (1 - ph);
      const sz2 = (0.25 + 0.5 * hsh(i, 3)) * big; card(out, `ck${i % 3}`, 200, 160, chunk(i % 3), [c[0] + (hsh(i, 4) - 0.5) * 2 * r, c[1] + y, c[2] + (hsh(i, 5) - 0.5) * 2 * r], sz2 * 1.25, sz2, { rot: t * 5 + i }); } };
  const crowdDune = (n: number, x0: number, x1: number, expr: (k: number) => Expr, extra: (k: number) => Partial<FrontOpts> = () => ({}), dz = 0) => {
    for (let k = 0; k < n; k++) { const x = lerp(x0, x1, n > 1 ? k / (n - 1) : 0) + 0.3 * Math.sin(k * 2.1), z = 21.2 + dz + 1.3 * ((k * 7) % 3) / 2;
      P({ i: 20 + k, o: LOCAL[k % 8], key: `loc${k % 8}`, at: Bc(x, duneY(z) - (dz ? 0.3 : 0.05), z), fo: { mode: "stand", expr: expr(k), ...extra(k) } }); } };

  switch (id) {
    case 1: {
      // hook: the dead whale on the sand, DYNAMITE crates stacked against it, a gull on top, stink rising, a crewman with one more crate
      veh("whale", "#5a6070", Bc(0, 0, 0)); veh("crates", "#c8945a", Bc(1.0, 0, -1.65));
      bird(Bc(-1.4, 2.55, 0.1), 0.55, { pose: ((t * 2) % 1) < 0.3 ? "peck" : "stand" }, true);
      for (let i = 0; i < 3; i++) { const a = ((t * 0.5 + i / 3) % 1); card(out, `st${i}`, 300, 200, stink(i + t), Bc(-3 + 3 * i, 2.8 + 2 * a, 0), 1.2, 0.8); }
      P({ i: 3, o: CREW[0], key: "crew0", at: Bc(-1.0, 0, -2.4), fo: { mode: "stroll", phase: walk(1.2), expr: "nervous", prop: "hold" as never } });
      card(out, "crate", 300, 200, crateCard, Bc(-1.0, 0.8, -2.55), 0.6, 0.4);
      break;
    }
    case 2: {
      // macro: the crate stack; a stick of dynamite slides in on 'dynamite'
      veh("whale", "#5a6070", Bc(0, 0, 0)); veh("crates", "#c8945a", Bc(1.0, 0, -1.65));
      const u = smooth((t - 3.6) / 0.8); card(out, "stick", 340, 90, stick, Bc(1.85 - 0.4 * u, 0.86, -1.9), 0.42, 0.11, { rot: 0.1 });
      break;
    }
    case 3: {
      // wide: the whale on the beach; people wander up, stink rises; on 'stink' everyone recoils
      veh("whale", "#5a6070", Bc(0, 0, 0)); veh("crates", "#c8945a", Bc(1.0, 0, -1.65));
      for (let i = 0; i < 5; i++) { const a = ((t * 0.4 + i / 5) % 1); card(out, `st${i}`, 300, 200, stink(i + t), Bc(-6 + 3 * i, 2.8 + 3 * a, 0), 1.8, 1.2); }
      for (let k = 0; k < 5; k++) { const x = -6 + 2.6 * k, z = -4 - (k % 2) * 1.2;
        P({ i: 20 + k, o: LOCAL[k], key: `loc${k}`, at: Bc(x + (t < 9 ? 0.3 * (t - 9) : 0), 0, z), fo: t < 9 ? { mode: "stroll", phase: walk(1.1), expr: "neutral" } : stand(ex<Expr>(t, [0, "neutral"], [T_STINK, "pained"]), { tilt: t > T_STINK ? 0.1 * Math.sin(k) : 0 }) }); }
      flock(Bc(-2, 7, 2), 5, 6, 0.8);
      break;
    }
    case 4: {
      // the Highway Division: Thornton at his desk takes the call; on 'plan' he jumps up and points
      const up = t > T_PLAN - 0.2;
      P({ i: 1, o: THORN, key: "thorn", at: Of(0, up ? 0 : 0.5, 4.35), blob: false, fo: up ? stand(ex<Expr>(t, [0, "grin"], [T_BOULDER - 0.3, "proud"]), { prop: "point" }) : { mode: "sit", expr: ex<Expr>(t, [0, "neutral"], [T_HWY, "nervous"]), prop: "phoneUp" } });
      card(out, "hh", 300, 160, hardHat, Of(-0.75, 0.97, 3.1), 0.34, 0.18);
      break;
    }
    case 5: {
      // the plan, imagined: a boulder in the road... boom, it's gone
      const tb = T_BOULDER + 0.3;
      if (t < tb) veh("boulder", "#8a8478", Rd(0, 0, 0));
      veh(t < tb ? "plunger" : "plungerDown", "#8a5a32", Rd(-4.6, 0, -2.6));
      P({ i: 3, o: CREW[1], key: "crew1", at: Rd(-4.9, 0, -2.2), fo: stand(ex<Expr>(t, [0, "grin"], [tb, "laugh"]), { prop: "point" }) });
      if (t >= tb) { const a = t - tb; if (a < 0.4) card(out, `fl${Math.floor(a * 20)}`, 500, 500, flash(a / 0.4), Rd(0, 1.5, 0), 6, 6);
        for (let i = 0; i < 12; i++) { const y = (5 + 6 * hsh(i, 1)) * a - 4.9 * a * a; if (y > -0.5) card(out, `rk${i % 3}`, 200, 160, rock(i % 3), Rd((hsh(i, 2) - 0.5) * 9 * a, 0.8 + y, (hsh(i, 3) - 0.5) * 6 * a), 0.6 + 0.35 * (i % 3), 0.5 + 0.3 * (i % 3), { rot: a * 6 + i }); }
        for (let i = 0; i < 6; i++) { const w = (2.2 + 1.6 * a) * Math.max(0, 1 - Math.max(0, a - 0.7) / 0.9); if (w > 0.1) card(out, `bp${i % 3}`, 400, 400, billow(i % 3, i % 2 ? "#d8c8a8" : "#c8b890"), Rd((i - 2.5) * 0.9, 0.5 + a * (0.4 + 0.25 * (i % 3)), 0.1 * i), w, w); } }
      break;
    }
    case 6: {
      // at the whale: Thornton explains; the gulls drop in to wait for lunch
      veh("whale", "#5a6070", Bc(0, 0, 0)); veh("crates", "#c8945a", Bc(1.0, 0, -1.65));
      P({ i: 1, o: THORN, key: "thorn", at: Bc(-2.4, 0, -2.2), fo: t < T_TINY ? stand("grin", { prop: "point" }) : { mode: "dance", phase: walk(1.2), wave: 0.6, expr: "laugh" } });
      for (let k = 0; k < 4; k++) { const t0 = T_GULLS - 0.6 + 0.3 * k, u = clamp01((t - t0) / 0.8), x = -3.2 + 0.5 * k;
        if (u < 1) bird(Bc(x - 3 * (1 - u), 2.6 + 5 * (1 - u), 0.2), 0.55, { fly: 1 + (Math.floor(t * 8) % 2) }, k % 2 === 1); else bird(Bc(x, 2.55, 0.2), 0.55, { eye: k === 2 ? "open" : "open", pose: ((t * 1.5 + k * 0.3) % 1) < 0.2 ? "peck" : "stand" }, k % 2 === 1); }
      break;
    }
    case 7: {
      // the crew carries the crates in along the whale; Thornton waves them on
      veh("whale", "#5a6070", Bc(0, 0, 0)); veh("crates", "#c8945a", Bc(1.0, 0, -1.65));
      const x = -7 + 1.1 * (t - 23.3);
      for (let k = 0; k < 3; k++) { const xx = x + 0.6 + k * 1.25; P({ i: 3 + k, o: CREW[k], key: `crew${k}`, at: Bc(xx, 0, -2.5 - 0.2 * k), fo: { mode: "stroll", phase: walk(1.4), expr: k === 1 ? "nervous" : "stern", prop: "hold" as never } });
        card(out, "crate", 300, 200, crateCard, Bc(xx, 0.8, -2.62 - 0.2 * k), 0.6, 0.4); }
      P({ i: 1, o: THORN, key: "thorn", at: Bc(3.0, 0, -3.2), fo: stand("grin", { prop: "point" }) });
      break;
    }
    case 8: {
      // the crowd gathers on the dunes; the whale lies below
      veh("whale", "#5a6070", Bc(0, 0, 0));
      crowdDune(12, -9, 9, (k) => (k % 3 ? "smile" : "grin"), (k) => (k % 4 === 0 ? { prop: "point" } : {}));
      break;
    }
    case 9: {
      // over the shoulder of the TV camera; the reporter talks to it, the whale far below
      veh("whale", "#5a6070", Bc(0, 0, 0));
      card(out, "tvcam", 320, 500, tvCam, Bc(-3.75, duneY(21.6) + 0.95, 21.6), 0.9, 1.4, { yaw: 0 });
      P({ i: 8, o: CAMMAN, key: "camman", at: Bc(-4.3, duneY(22.4) - 0.05, 22.4), fo: stand("neutral") });
      P({ i: 9, o: REPORTER, key: "rep", at: Bc(-3.15, duneY(18.9) - 0.05, 18.9), fo: stand(ex<Expr>(t, [0, "smile"], [T_ROLL, "grin"]), { gr: [0.2, 1.02] }) });
      card(out, "mic", 100, 260, (p) => { p.poly([[38, 90], [62, 90], [58, 250], [42, 250]], "#3a3a48", 7); p.ell(50, 56, 32, 42, "#c8ccd8", 8); p.stroke([[24, 56], [76, 56]], 5, "#3a3a48"); }, Bc(-2.96, duneY(18.9) + 1.08, 19.2), 0.13, 0.34);
      crowdDune(5, 1, 6, () => "smile");
      break;
    }
    case 10: {
      // the plunger, close. 'Then...' he grips it... 'boom.'
      const down = t > T_BOOM - 0.08;
      veh(down ? "plungerDown" : "plunger", "#8a5a32", Bc(-9, 0, 13.2));
      P({ i: 1, o: THORN, key: "thorn", at: Bc(-9.3, 0, 13.6), fo: stand(ex<Expr>(t, [0, "grin"], [T_THEN, "stern"]), { gl: [-0.19, down ? 0.56 : 1.1], gr: [0.19, down ? 0.56 : 1.1], tilt: down ? 3 : 0 }) });
      break;
    }
    case 11: {
      // THE BLAST: a column of sand, smoke and blubber hundreds of feet up; the crowd tiny in the foreground
      veh("whaleX", "#5a6070", Bc(0, 0, 0));
      blast(Bc(0, 0, 0), T_BOOM, 2.0, 40);
      crowdDune(8, -12, -4, () => "shock");
      break;
    }
    case 12: {
      // the crowd looks up... it's coming down. On everyone.
      crowdDune(5, -1.5, 1.7, (k) => (t > T_ALL ? (k % 2 ? "shock" : "pained") : "shock"), () => ({ headTilt: -0.2 }), 1.7);
      rain(Bc(0, 0, 22.6), 3.4, 16, 0.9, 1.7);
      if (t > T_ALL) icon("splat", 300, 300, crack, Bc(0.6, duneY(20.4) + 0.05, 20.4), T_ALL, 1.2, 0.5, 0, { flat: true });
      break;
    }
    case 13: {
      // running through the blubber snowstorm
      const x = 8 - 2.2 * (t - 35);
      for (let k = 0; k < 4; k++) { const xx = x - 1.0 - 1.3 * k - 0.4 * (k % 2), z = 22 + 1.1 * ((k * 5) % 3) - 1;
        runner(20 + k, LOCAL[k % 8], `loc${k % 8}`, Bc(xx - 0.3 * (t - 35), duneY(z) - 0.05, z), -1, 0, k % 2 ? "shock" : "pained", 3.2); }
      rain(Bc(x - 3, 0, 22), 6, t > T_SNOW ? 26 : 16, 1.3, 0.8);
      break;
    }
    case 14: {
      // the parking lot: a chunk falls... the roof caves in; the owner stares; the state pays
      const crushed = t > T_CRUSH;
      veh(crushed ? "carX" : "car", "#5aa0b8", Bc(1.0, 0, 40.0), 0.3); veh("car", "#c8a040", Bc(-4.0, 0, 40.5), 0.2); veh("car", "#a83a3a", Bc(6.5, 0, 41.0), -0.1);
      if (!crushed) { const u = clamp01((t - 38.3) / 0.47); card(out, "ck0", 200, 160, chunk(0), Bc(1.0, 14 - 12.4 * u * u, 39.8), 1.6, 1.3, { rot: t * 3 }); }
      else if (t < T_CRUSH + 0.4) card(out, `fl${Math.floor((t - T_CRUSH) * 20)}`, 500, 500, flash((t - T_CRUSH) / 0.4), Bc(1.0, 1.6, 39.8), 2.4, 2.4);
      P({ i: 30, o: OWNER, key: "owner", at: Bc(2.1, 0, 38.3), fo: stand(ex<Expr>(t, [0, "smile"], [T_CRUSH, "shock"], [T_LOT + 0.3, "sad"], [T_PAY, "relief_open"]), t > T_PAY ? { gr: [0.5, 1.5] } : {}) });
      if (t > T_PAY) icon("check", 500, 240, check, Bc(1.74, 1.72, 37.75), T_PAY, 0.52, 0.25);
      break;
    }
    case 15: {
      // the smoke clears: most of the whale is still right there. Thornton scratches his hard hat
      veh("whaleX", "#5a6070", Bc(0, 0, 0));
      for (let i = 0; i < 5; i++) card(out, "bls", 400, 400, billow(i, "#c8c0b8"), Bc(-4 + 2 * i + 0.7 * Math.sin(i * 5), 3 + 1.2 * Math.sin(i * 3.1) + 0.8 * (t - 42.6), 1), (5 + 2 * Math.sin(i * 2)) * Math.max(0.2, 1 - (t - 42.6) / 2.4), 5 * Math.max(0.2, 1 - (t - 42.6) / 2.4), { soft: true });
      for (let i = 0; i < 8; i++) card(out, `ck${i % 3}`, 200, 160, chunk(i % 3), Bc(-6 + 1.6 * i, 0.03, -3.5 + (i % 3) * 1.2), 0.7, 0.55, { flat: true, rot: i });
      P({ i: 1, o: THORN, key: "thorn", at: Bc(-3.0, 0, -4.2), fo: stand(ex<Expr>(t, [0, "dazed"], [T_STILL, "nervous"]), { prop: "point", headTilt: 0.15 }) });
      break;
    }
    case 16: {
      // night: Thornton alone at his desk; a little spark... becomes a much bigger boom
      P({ i: 1, o: THORN, key: "thornNight", at: Of(0, 0.5, 4.35), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "sad"], [46.6, "dazed"], [48.2, "sad"], [T_FIX, "nervous"], [T_BIGGER, "shock"]), tilt: 0.04 + 0.03 * Math.sin(t * 1.7), headTilt: 0.07 * Math.sin(t * 1.1) } });
      card(out, "hh", 300, 160, hardHat, Of(-0.75, 0.97, 3.1), 0.34, 0.18);
      if (t > T_FIX - 0.2) icon(t > T_BIGGER - 0.1 ? "th2" : "th1", 500, 400, thought(t > T_BIGGER - 0.1 ? bigBoom : oneStick), Of(-0.25, 2.72, 4.2), T_FIX - 0.2, 1.15, 0.92);
      break;
    }
    case 17: {
      // today: a bulldozer pushes sand over a beached whale
      veh("whale", "#5a6070", Bc(0, -1.0, 0)); const z = -9 + 1.2 * (t - 52.5);
      veh("dozer", "#f0b020", Bc(0.5, 0, z));
      for (let i = 0; i < 3; i++) card(out, "pf", 300, 300, puff(((t * 1.5 + i / 3) % 1)), Bc(0.5 + (i - 1), 0.8, z + 2.3), 2, 2, { soft: true });
      for (let k = 0; k < 4; k++) card(out, "mound", 400, 400, billow(k, "#e0c898"), Bc(-5 + 3 * k, 0.6, -1.4), 3.2, 1.6);
      break;
    }
    case 18: {
      // the town hall: people line up and drop their votes in the box
      card(out, "vote", 400, 160, voteSign, Rm(0, 1.55, 3.35), 0.7, 0.28);
      for (let k = 0; k < 2; k++) {         P({ i: 20 + k, o: LOCAL[(k + 2) % 8], key: `loc${(k + 2) % 8}`, at: Rm(k === 0 ? 0.8 : 0.42 - 0.85 * k + Math.min(0.3, 0.3 * clamp01((t - T_VOTE) / 0.8)), 0, k === 0 ? 2.5 : 2.3), fo: stand(k === 0 ? ex<Expr>(t, [0, "smile"], [T_VOTE, "grin"]) : "smile", { prop: k === 0 && t < T_VOTE + 0.2 ? "paperUp" : "paper" }) }); }
      { const u = clamp01((t - T_VOTE) / 0.35); if (u < 1) card(out, "ballot", 200, 260, ballot, Rm(0.05, 1.75 - 0.4 * u, 3.25 + 0.15 * u), 0.16, 0.2); }
      for (let k = 0; k < 3; k++) P({ i: 40 + k, o: LOCAL[(k + 5) % 8], key: `loc${(k + 5) % 8}`, at: Rm(-2.2 + 2.2 * k, 0.1, 4.6), blob: false, fo: { mode: "sit", expr: "smile" } });
      break;
    }
    case 19: {
      // the park at golden hour: a family walks up to the sign; a gull lands on top of it and winks
      for (let k = 0; k < 3; k++) { const u = clamp01((t - 58.7) / 2.2), x = lerp(-4.5, -1.0, u) + 0.8 * k;
        P({ i: 50 + k, o: LOCAL[[0, 1, 6][k]], key: `loc${[0, 1, 6][k]}`, at: Pk(x, 0, -1.5 - 0.3 * (k % 2)), fo: u < 1 ? { mode: "stroll", phase: walk(1.2), expr: "smile" } : stand(k === 2 ? "laugh" : "grin", { prop: k === 2 ? "point" : null }) }); }
      const t0 = T_EXPL - 0.2, u = clamp01((t - t0) / 0.9);
      if (u < 1) bird(Pk(2.5 * (1 - u), 2.97 + 3 * (1 - u), 0.06 - 1 * (1 - u)), 0.5, { fly: 1 + (Math.floor(t * 8) % 2) }, true);
      else bird(Pk(0.5, 2.97, 0.06), 0.5, { eye: t > T_END + 0.4 && t < T_END + 1.3 ? "wink" : "open" }, true);
      break;
    }
  }
  void bodySide; void CARD_K; void fxStars; void hsh; void sign; void stampMark; void motion; void ST;
  return out;
};
export { FPS };
modern();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
