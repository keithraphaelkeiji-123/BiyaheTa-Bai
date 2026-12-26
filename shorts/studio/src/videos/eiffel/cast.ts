// "The Man Who Sold the Eiffel Tower" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as TT from "./story";
const { T_1889,T_AGAIN,T_AMERICA,T_ASK,T_BADLY,T_BUT,T_CALLED,T_CAMEBACK,T_COMING,T_CON,T_DEALERS,T_DEPUTY,T_DIDNT,T_DOUBTS,T_DOWN,T_EMBAR,T_ESCAPED,T_FAKE,T_FINEST,T_FORGED,T_FORTUNE,T_GIFT,T_GOV,T_HELP,T_MINISTRY,T_OFFICIAL,T_OWN,T_PAID,T_POISSON,T_POLICE1,T_POLICE2,T_POSTS,T_PRINTING,T_REAL,T_REAL2,T_SALE,T_SEALED,T_SECRET,T_SIGHED,T_SOLD,T_STANDING,T_TELEG,T_TERRIBLE,T_TRAIN,T_UPKEEP,T_VIENNA,T_WANTED,T_WHISPER } = TT;
import { FPS, SHOTS, V3, clamp01, smooth, lerp, Pa, Ho, Rm, St, Se, Al, TOWER, runX, trainX, chaseX } from "./story";
import { towerW } from "./world";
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

export type Kind = "car" | "suitcase" | "suitcaseOpen" | "loco" | "coach" | "sign" | "cafeTable";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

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
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"];
/** Lustig: charcoal frock coat, a tall top hat, a thin moustache (his silhouette in every shot); as the deputy director a red sash */
const LUSTIG: Outfit = { jacket: "#2a2a36", pants: "#3a3a46", boots: "#141414", hat: "tophat", buttons: "#e0c060", moustache: "#1e1410", skin: SK[0] };
const LUSTIG_D: Outfit = { ...LUSTIG, sash: "#c8202a" };
/** Poisson: the stout scrap dealer, brown suit, a brown fedora, a big moustache */
const POISSON: Outfit = { jacket: "#7a5a36", pants: "#4a3a2e", boots: "#2a1a10", hat: "fedora", cap: "#5a4028", moustache: "#5a3a22", build: "stout", skin: "#f0bc94", buttons: "#d8c8a0" };
const DEAL = (k: number): Outfit => ({ jacket: ["#4a5a6a", "#5a4a3a", "#3a4a3a", "#6a5a4a", "#4a3a4a", "#5a5a5a"][k % 6], pants: ["#3a3a40", "#4a4440", "#2a2a30"][k % 3], boots: "#1a1a1a",
  hat: k % 3 === 2 ? "fedora" : "cap", cap: ["#3a3a44", "#5a4a3a", "#2a3a2a"][k % 3], moustache: k % 2 ? "#3a2a20" : undefined, build: k % 4 === 1 ? "stout" : "adult", skin: SK[(k + 1) % 4] });
const GEND: Outfit = { jacket: "#1e2440", pants: "#3a3a52", boots: "#1a1a1a", hat: "cap", cap: "#1e2440", belt: "#f1efe6", buttons: "#d0d4da", moustache: "#3a2a20", skin: SK[1] };
const PAINTER: Outfit = { jacket: "#f2eee4", pants: "#e8e2d4", boots: "#4a3a2a", hat: "cap", cap: "#f2eee4", skin: SK[2] };
const DOORMAN: Outfit = { jacket: "#8a1e2a", pants: "#2a2a32", boots: "#1a1a1a", hat: "tophat", buttons: "#e8c860", moustache: "#d8d4cc", skin: SK[1], build: "stout" };
const WAITER: Outfit = { jacket: "#1e1e24", pants: "#1e1e24", boots: "#1a1a1a", hat: "hair", hair: "#2a1a12", buttons: "#f4f2ec", moustache: "#2a1a12", skin: SK[2] };
const CONDUCT: Outfit = { jacket: "#2a3a5a", pants: "#2a3a5a", boots: "#1a1a1a", hat: "cap", cap: "#2a3a5a", buttons: "#e0b040", moustache: "#6a5a4a", skin: SK[1], build: "stout" };
/** 1920s and 1889 Parisians: men in dark suits and hats, women in long dresses and wide hats */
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
  return { jacket: ["#e8463a", "#3a8ae8", "#f2c531", "#4ab87a", "#e87aa8", "#8a5ae8"][k], pants: ["#3a4a6a", "#2a2a32", "#5a6a8a", "#c8b890", "#2a2a32", "#4a4a52"][k], boots: ["#f4f2ec", "#2a2a2a"][k % 2],
    hat: ["cap", "long", "hair", "long", "cap", "hair"][k], cap: ["#2a2a34", "#e8463a", "#f4f2ec"][k % 3], hair: ["#3a2a1a", "#e0b860", "#2a1a12", "#8a4a2a", "#1a1a1a", "#c87a3a"][k], skin: SK[(k * 3) % 4], build: k === 4 ? "kid" : "adult" };
};

// ---- drawings (the only words live on real objects: a card, a newspaper, a letterhead, a contract) ----
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const paperBase = (p: Pen, w: number, h: number, c = "#f4efe0") => { p.g.fillStyle = c; p.g.fillRect(8, 8, w - 16, h - 16); p.g.strokeStyle = INKC; p.g.lineWidth = 6; p.g.strokeRect(8, 8, w - 16, h - 16); };
/** a little tower engraving */
const towerSketch = (g: CanvasRenderingContext2D, cx: number, by: number, hgt: number, colr: string, lw = 3) => {
  g.strokeStyle = colr; g.lineWidth = lw; const w = hgt * 0.42;
  g.beginPath(); g.moveTo(cx - w, by); g.quadraticCurveTo(cx - w * 0.25, by - hgt * 0.45, cx - 2, by - hgt); g.lineTo(cx + 2, by - hgt); g.quadraticCurveTo(cx + w * 0.25, by - hgt * 0.45, cx + w, by); g.stroke();
  g.beginPath(); g.moveTo(cx - w * 0.62, by); g.quadraticCurveTo(cx, by - hgt * 0.32, cx + w * 0.62, by); g.stroke();
  for (const k of [0.25, 0.5]) { const y = by - hgt * k, ww = w * (1 - k) ** 1.6; g.beginPath(); g.moveTo(cx - ww - 3, y); g.lineTo(cx + ww + 3, y); g.stroke(); }
  for (let i = 0; i < 8; i++) { const y0 = by - hgt * (i / 8), y1 = by - hgt * ((i + 1) / 8), w0 = w * (1 - i / 8) ** 1.6 * 0.8, w1 = w * (1 - (i + 1) / 8) ** 1.6 * 0.8; g.beginPath(); g.moveTo(cx - w0, y0); g.lineTo(cx + w1, y1); g.moveTo(cx + w0, y0); g.lineTo(cx - w1, y1); g.stroke(); }
};
const callingCard = (p: Pen) => { paperBase(p, 360, 210, "#fbf8f0"); p.g.strokeStyle = "#c8a040"; p.g.lineWidth = 3; p.g.strokeRect(22, 22, 316, 166);
  label(p, "COMTE", 180, 70, 30, INKC, "serif", 300); label(p, "Victor Lustig", 180, 118, 44, INKC, "serif", 300); p.g.fillStyle = "#c8a040"; p.g.fillRect(120, 150, 120, 4); };
const coin = (k: number) => (p: Pen) => { const s = Math.abs(Math.cos(k * Math.PI)); p.ell(60, 60, 46 * Math.max(0.12, s), 46, "#e8c040", 6); if (s > 0.4) p.ell(60, 60, 28 * s, 28, null, 4); };
const newspaper = (p: Pen) => { paperBase(p, 600, 440);
  label(p, "LE JOURNAL", 300, 54, 52, INKC, "serif", 520); p.g.fillStyle = INKC; p.g.fillRect(30, 84, 540, 5);
  label(p, "LA TOUR EIFFEL ROUILLE !", 300, 120, 40, "#a8202a", "serif", 540);
  p.g.fillStyle = "#e8e0cc"; p.g.fillRect(40, 150, 220, 260); towerSketch(p.g, 150, 400, 230, "#5a3a2a", 3);
  p.g.fillStyle = "#c86a2a"; for (const [x, y] of [[132, 340], [168, 300], [146, 260], [160, 372], [124, 390]]) { p.g.beginPath(); p.g.arc(x, y, 7, 0, 7); p.g.fill(); }
  p.g.fillStyle = "#8a8478"; for (let i = 0; i < 11; i++) p.g.fillRect(290, 158 + i * 22, 260 - (i % 3) * 30, 8); };
const letterhead = (stamped: number) => (p: Pen) => { paperBase(p, 420, 590, "#fbf8f0");
  label(p, "RÉPUBLIQUE FRANÇAISE", 210, 60, 30, INKC, "serif", 360); label(p, "Ministère des Postes", 210, 100, 30, INKC, "serif", 360); label(p, "et Télégraphes", 210, 134, 30, INKC, "serif", 360);
  p.g.fillStyle = INKC; p.g.fillRect(70, 160, 280, 3); p.g.fillStyle = "#8a8478"; for (let i = 0; i < 9; i++) p.g.fillRect(50, 200 + i * 30, 320 - (i % 3) * 40, 7);
  if (stamped > 0) { p.g.globalAlpha = Math.min(1, stamped); p.g.strokeStyle = "#c8202a"; p.g.lineWidth = 8; p.g.beginPath(); p.g.arc(300, 490, 62, 0, 7); p.g.stroke(); p.g.lineWidth = 3; p.g.beginPath(); p.g.arc(300, 490, 48, 0, 7); p.g.stroke(); label(p, "R F", 300, 492, 40, "#c8202a", "serif", 100); p.g.globalAlpha = 1; } };
const stampTool = (p: Pen) => { p.ell(100, 40, 34, 30, "#7a4a2a", 6); p.poly([[88, 66], [112, 66], [116, 140], [84, 140]], "#8a5a32", 6); p.poly([[40, 140], [160, 140], [160, 176], [40, 176]], "#3a2a1a", 6); p.poly([[44, 176], [156, 176], [156, 190], [44, 190]], "#c8202a", 4); };
const blueprint = (p: Pen) => { p.g.fillStyle = "#2a4a8a"; p.g.fillRect(6, 6, 588, 388); p.g.strokeStyle = "#e8f0ff"; p.g.lineWidth = 4; p.g.strokeRect(20, 20, 560, 360);
  towerSketch(p.g, 300, 360, 310, "#e8f0ff", 3); p.g.fillStyle = "#e8f0ff"; for (let i = 0; i < 5; i++) p.g.fillRect(420, 280 + i * 18, 130, 5); };
const envelope = (p: Pen) => { p.poly([[10, 20], [290, 20], [290, 180], [10, 180]], "#efe4c8", 6); p.poly([[10, 20], [150, 110], [290, 20]], null, 5); p.ell(150, 110, 18, 18, "#c8202a", 4); };
const contract = (sealed: number) => (p: Pen) => { paperBase(p, 420, 560, "#f8f2e2");
  label(p, "CONTRAT DE VENTE", 210, 62, 34, INKC, "serif", 360); p.g.fillStyle = INKC; p.g.fillRect(70, 88, 280, 3);
  towerSketch(p.g, 210, 300, 180, "#5a3a2a", 3); p.g.fillStyle = "#8a8478"; for (let i = 0; i < 4; i++) p.g.fillRect(60, 330 + i * 26, 300 - (i % 2) * 50, 7);
  p.g.strokeStyle = INKC; p.g.lineWidth = 3; p.g.beginPath(); p.g.moveTo(60, 470); p.g.bezierCurveTo(100, 440, 120, 500, 170, 462); p.g.stroke();
  if (sealed > 0) { const r = 40 * Math.min(1, sealed); p.ell(310, 470, r, r * 0.95, "#b8202a", 5); p.ell(310, 470, r * 0.55, r * 0.5, "#d8404a", 0); } };
const sealTool = (p: Pen) => { p.ell(80, 34, 30, 26, "#c8a040", 6); p.poly([[70, 58], [90, 58], [94, 120], [66, 120]], "#c8a040", 6); p.ell(80, 130, 40, 16, "#a8802a", 6); };
const handshake = (p: Pen) => { p.ell(90, 100, 70, 42, "#f2c9a0", 7); p.ell(150, 96, 66, 40, "#ecd0b6", 7); for (let i = 0; i < 3; i++) p.stroke([[120 + i * 22, 70], [116 + i * 22, 122]], 5); };
const shh = (p: Pen) => { p.ell(60, 130, 44, 40, "#ffe2c2", 7); p.poly([[48, 100], [72, 100], [70, 16], [50, 16]], "#ffe2c2", 7); };
const pocket = (p: Pen) => { p.poly([[10, 10], [110, 10], [100, 70], [60, 90], [20, 70]], "#f4f2ec", 6); };
const banknote = (c: string) => (p: Pen) => { p.poly([[6, 6], [194, 6], [194, 106], [6, 106]], c, 6); p.ell(100, 56, 30, 34, null, 4); p.g.fillStyle = "#f4f2ec"; p.g.fillRect(16, 16, 24, 24); p.g.fillRect(160, 72, 24, 24); };
const cashStack = (p: Pen) => { for (let i = 0; i < 5; i++) p.poly([[10 + i * 2, 70 - i * 12], [190 + i * 2, 70 - i * 12], [190 + i * 2, 96 - i * 12], [10 + i * 2, 96 - i * 12]], i % 2 ? "#7a9a6a" : "#8aa878", 5); p.poly([[90, 20], [110, 20], [110, 96], [90, 96]], "#f4ecd8", 4); };
const girder = (k: number) => (p: Pen) => { const g = p.g; g.save(); g.translate(150, 60); g.rotate((k - 0.5) * 0.8); g.translate(-150, -60);
  p.poly([[10, 30], [290, 30], [290, 50], [10, 50]], "#7a5236", 5); p.poly([[10, 74], [290, 74], [290, 94], [10, 94]], "#7a5236", 5); for (let i = 0; i < 7; i++) p.stroke([[20 + i * 40, 50], [60 + i * 40, 74]], 8, "#6a4630"); g.restore(); };
const leaf = (k: number) => (p: Pen) => { const g = p.g; g.save(); g.translate(50, 50); g.rotate(k * Math.PI * 2); g.translate(-50, -50); p.ell(50, 50, 40, 22, ["#e8902a", "#d8602a", "#e8b84a"][Math.floor(k * 3) % 3], 5); p.stroke([[14, 50], [86, 50]], 4); g.restore(); };
const rope = (p: Pen) => { p.stroke([[10, 0], [10, 600]], 8, "#c8a878"); };
const bucket = (p: Pen) => { p.poly([[20, 30], [100, 30], [90, 110], [30, 110]], "#8a8a92", 6); p.arc(60, 30, 42, 30, 180, 360, 5); };
const flake = (p: Pen) => { p.poly([[10, 20], [40, 6], [56, 30], [30, 52]], "#c8642a", 4); };
const sweat = (p: Pen) => { p.poly([[60, 10], [88, 70], [60, 96], [32, 70]], "#9fd4ff", 6); };
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f2ee"); };
const smokeBall = (p: Pen) => { p.ell(150, 160, 120, 110, "#e8e6e2", 0); p.ell(110, 130, 70, 60, "#f6f4f0", 0); p.ell(200, 190, 70, 60, "#d4d2ce", 0); };
const dustBall = (p: Pen) => { p.ell(150, 160, 120, 110, "#d8c8a8", 0); p.ell(110, 130, 70, 60, "#e8dcc0", 0); p.ell(200, 190, 70, 60, "#c4b494", 0); };
const fogBall = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(150, 150, 10, 150, 150, 150); gr.addColorStop(0, "rgba(150,160,190,0.55)"); gr.addColorStop(1, "rgba(150,160,190,0)"); g.fillStyle = gr; g.fillRect(0, 0, 300, 300); };
const sparkle = (k: number) => (p: Pen) => { const r = 120 * (0.6 + 0.4 * Math.sin(k * Math.PI)); p.poly([[150, 150 - r], [168, 132], [150 + r, 150], [168, 168], [150, 150 + r], [132, 168], [150 - r, 150], [132, 132]], "#fffbe0", 6); };
const cheer = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) { const a = -2.4 + i * 0.4; p.stroke([[150 + 40 * Math.cos(a), 150 + 40 * Math.sin(a)], [150 + (80 + 30 * k) * Math.cos(a), 150 + (80 + 30 * k) * Math.sin(a)]], 10, "#fff6c8"); } };
const bird = (flap: number, c = "#8a8e9a") => (p: Pen) => { const w = 34 * Math.sin(flap * 2 * Math.PI); p.ell(100, 70, 40, 22, c, 6); p.ell(140, 58, 16, 15, c, 5); p.poly([[154, 56], [170, 60], [154, 64]], "#e8a040", 3); p.poly([[90, 64], [60, 64 - w], [120, 64]], c, 5); };
const balloon = (c: string) => (p: Pen) => { p.ell(60, 60, 46, 54, c, 6); p.stroke([[60, 114], [64, 300]], 3); };
const soldFly = (p: Pen) => { p.poly([[6, 6], [394, 6], [394, 194], [6, 194]], "#f4ecd8", 8); label(p, "SOLD", 200, 104, 120, "#c8202a", "sans-serif", 340); };
const sigh = (p: Pen) => { p.ell(100, 60, 80, 40, "#f4f2ee", 5); p.ell(170, 96, 30, 18, "#f4f2ee", 4); };
const dollar = (p: Pen) => { p.poly([[6, 6], [234, 6], [234, 106], [6, 106]], "#9ac08a", 6); p.ell(120, 56, 30, 36, "#e8f0d8", 4); label(p, "1", 30, 30, 26, "#2a4a2a", "serif", 40); label(p, "1", 210, 84, 26, "#2a4a2a", "serif", 40); };

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, mode: "march" | "stroll" = "stroll", fo: Partial<FrontOpts> = {}, sc = 1) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, sc));
    else P({ i, o, key, at, fo: { mode, phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false, scale: sc });
    blob(out, x, y, z, sc);
  };
  const profile = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, sc = 1) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "stand", expr, blink: lidAt(t, i) }, sc));
    blob(out, x, y, z, sc);
  };
  const near = (at: V3, up: number, side: number, fwd = 0.08): V3 => {
    const dx = cam.pos.x - at[0], dz = cam.pos.z - at[2], n = Math.hypot(dx, dz) || 1;
    return [at[0] + (dx / n) * fwd + cam.right.x * side, at[1] + up, at[2] + (dz / n) * fwd + cam.right.z * side];
  };
  const sit = (expr: Expr, extra: Partial<FrontOpts> = {}): FrontOpts => ({ mode: "sit", expr, ...extra });
  const puff = (key: string, draw: (p: Pen) => void, at: V3, age: number, life: number, size: number, rise = 0.8) => { if (age < 0 || age > life) return; if (Math.hypot(cam.pos.x - at[0], cam.pos.y - at[1], cam.pos.z - at[2]) < size * 1.6) return; const k = age / life; card(out, `${key}${Math.round(k * 10)}`, 300, 300, draw, [at[0], at[1] + rise * size * k, at[2]], size * (0.4 + 0.8 * k), size * (0.4 + 0.8 * k), { soft: true }); };
  const birds = (cx: number, cy: number, cz: number, n = 3, r = 6, c = "#8a8e9a", sz = 0.5) => { for (let k = 0; k < n; k++) { const a = t * 0.4 + k * 2.1, ph = PH(t + k * 0.3, 2.6, 6);
    card(out, `bd${c}${ph}`, 200, 120, bird(ph, c), [cx + r * Math.cos(a), cy + 0.8 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sz, sz * 0.6); } };
  const leaves = (cx: number, cy: number, cz: number, n: number, spread: number, wind = 1) => { for (let k = 0; k < n; k++) { const u = (t * (0.35 + 0.1 * hh(k, 4)) + hh(k, 5)) % 1, ph = PH(t + k * 0.17, 1.4, 8);
    card(out, `lf${ph}`, 100, 100, leaf(ph), [cx + (hh(k, 6) - 0.5) * spread + wind * 4 * u, cy + 3.5 * (1 - u) - 0.5, cz + (hh(k, 7) - 0.5) * spread * 0.6], 0.22, 0.22); } };
  const bob = (k: number, amp = 0.03, rate = 5) => amp * Math.abs(Math.sin(t * rate + k));
  const sign = (at: V3) => veh("sign", "#ffffff", at, 0);

  switch (id) {
    case 1: {
      // hook: under the north-west leg, Lustig takes the envelope and shakes on it; the SOLD sign on the fence behind
      const L0: V3 = Pa(-12.85, 0, 52.25), P0: V3 = Pa(-11.65, 0, 52.05), shake = t > T_SOLD - 0.25 && t < 2.6;
      P({ i: 1, o: LUSTIG, key: "lus", at: L0, fo: stand(ex<Expr>(t, [0, "smile"], [T_SOLD, "grin"]), { prop: shake ? "point" : "hold", facing: 1, tilt: 0.04 }) });
      P({ i: 2, o: POISSON, key: "poi", at: P0, fo: stand(ex<Expr>(t, [0, "grin"], [T_SOLD, "laugh"]), { prop: shake ? "point" : "paper", facing: -1, tilt: -0.04 }) });
      if (shake) card(out, "shake", 260, 200, handshake, near(Pa(-12.25, 0, 52.15), 1.12 + 0.04 * Math.sin(t * 18), 0, 0.3), 0.3, 0.23);
      sign(Pa(-10.6, 0, 53.4));
      birds(-6, 14, 62, 3, 5);
      break;
    }
    case 2: {
      // close: the wink, the envelope into his coat; a gendarme strolls by behind the fence, none the wiser
      const L0: V3 = Pa(-12.25, 0, 52.15);
      P({ i: 1, o: LUSTIG, key: "lus", at: L0, fo: stand(ex<Expr>(t, [0, "grin"], [T_DIDNT, "smile_closed"], [T_OWN, "grin"]), { prop: t < 3.4 ? "paperUp" : "hold", headTilt: t > T_DIDNT ? 0.08 : 0, tilt: 0.03 }) });
      if (t < 3.5) card(out, "env", 300, 200, envelope, near(L0, lerp(1.5, 1.2, smooth((t - 3.0) / 0.5)), 0.24, 0.16), 0.24, 0.16, { rot: 0.2 });
      walker(3, GEND, "gend", Pa(lerp(-17, -9, clamp01((t - 2.9) / 2.0)), 0, 55.6), 1, 0, "neutral", 1.3);
      sign(Pa(-10.6, 0, 53.4));
      break;
    }
    case 3: {
      // the cafe terrace: Lustig at his table rolling a coin; a lady reads; a waiter passes with a tray
      veh("cafeTable", "#ffffff", Pa(-8.2, 0, -6.75)); veh("cafeTable", "#ffffff", Pa(-11.4, 0, -6.85)); veh("cafeTable", "#ffffff", Pa(-4.9, 0, -6.85));
      P({ i: 1, o: LUSTIG, key: "lus", at: Pa(-8.2, 0, -7.45), fo: sit(ex<Expr>(t, [0, "smile"], [T_CON, "grin"], [T_FAKE, "proud"]), { prop: "coinUp", headTilt: 0.03 * Math.sin(t * 2) }) });
      const k = PH(t, 1.6, 8); card(out, `coin${k}`, 120, 120, coin(k), near(Pa(-8.2, 0, -7.45), 1.42 + 0.12 * Math.abs(Math.sin(t * 5)), 0.36, 0.2), 0.09, 0.09);
      P({ i: 20, o: VIS(1), key: "vis1", at: Pa(-11.4, 0, -7.55), fo: sit("smile", { prop: "paperUp" }) });
      P({ i: 21, o: VIS(2), key: "vis2", at: Pa(-4.9, 0, -7.55), fo: sit(ex<Expr>(t, [0, "neutral"], [6.6, "smile"])) });
      walker(22, WAITER, "waiter", Pa(lerp(-1.0, -6.3, clamp01((t - 4.9) / 2.6)), 0, -5.5), -1, 0, "smile", 1.5, "stroll", { prop: "plate" });
      birds(-6, 4.5, -1, 2, 3);
      break;
    }
    case 4: {
      // macro: his calling card held to us; the coin flips on "real talent"
      veh("cafeTable", "#ffffff", Pa(-8.2, 0, -6.75));
      P({ i: 1, o: LUSTIG, key: "lus", at: Pa(-8.2, 0, -7.45), fo: sit(ex<Expr>(t, [0, "proud"], [T_REAL, "grin"]), { prop: "coinUp" }) });
      card(out, "ccard", 360, 210, callingCard, Pa(-7.85, 0.975 + 0.01 * Math.sin(t * 3), -6.42), 0.22, 0.13, { rot: -0.08 });
      if (t > T_REAL - 0.1) { const u = clamp01((t - T_REAL + 0.1) / 0.6), k = PH(t, 3, 8); card(out, `coin${k}`, 120, 120, coin(k), near(Pa(-8.2, 0, -7.45), 1.42 + 0.5 * Math.sin(u * Math.PI), 0.34, 0.2), 0.08, 0.08);
        if (u > 0.85) card(out, `csp${PH(t, 4, 4)}`, 300, 300, sparkle(PH(t, 4, 4)), near(Pa(-8.2, 0, -7.45), 1.45, 0.34, 0.25), 0.14, 0.14); }
      break;
    }
    case 5: {
      // the newspaper: LA TOUR EIFFEL ROUILLE; it comes down on "upkeep" to show the idea in his face
      veh("cafeTable", "#ffffff", Pa(-8.2, 0, -6.75));
      const L0: V3 = Pa(-8.2, 0, -7.45), dn = smooth((t - T_UPKEEP + 0.25) / 0.45);
      P({ i: 1, o: LUSTIG, key: "lus", at: L0, fo: sit(ex<Expr>(t, [0, "stern"], [T_UPKEEP, "shock"], [T_FORTUNE - 0.3, "grin"]), { prop: "hold", headTilt: t > T_FORTUNE ? -0.06 : 0 }) });
      card(out, "news", 600, 440, newspaper, near(L0, lerp(1.32, 0.86, dn), 0, 0.42), lerp(0.62, 0.5, dn), lerp(0.455, 0.37, dn), { rot: lerp(0, 0.12, dn) });
      if (t > T_FORTUNE - 0.2 && t < T_FORTUNE + 0.6) card(out, `idea${PH(t, 4, 4)}`, 300, 300, sparkle(PH(t, 4, 4)), near(L0, 1.95, 0.25, 0.2), 0.22, 0.22);
      break;
    }
    case 6: {
      // low up the leg: painters dangling on ropes with brushes and buckets; rust flakes drift down
      const face = (y: number) => 80 - towerW(y) - 0.7;
      for (const [k, x, y] of [[0, -15.2, 9.5], [1, -12.2, 13.5], [2, -14.0, 16.8]] as const) {
        const sw = 0.25 * Math.sin(t * 1.6 + k * 1.7), at: V3 = Pa(x + sw, y, face(y));
        P({ i: 30 + k, o: PAINTER, key: "painter", at, fo: stand(ex<Expr>(t, [0, k === 1 ? "whistle" : "tired"], [T_FORTUNE, k === 2 ? "sad" : "tired"]), { prop: "brushUp", tilt: 0.05 * Math.sin(t * 4 + k), facing: k % 2 ? 1 : -1 }), blob: false });
        card(out, "rope", 20, 600, rope, Pa(x + sw * 0.5, y + 2.0 + (19.6 - y - 2.0) / 2, face(y) + 0.02), 0.05, 19.6 - y - 2.0, { rot: sw * 0.03 });
        card(out, "bucket", 120, 120, bucket, near(at, 0.55, k % 2 ? -0.42 : 0.42, 0.1), 0.32, 0.32);
      }
      for (let k = 0; k < 10; k++) { const u = (t * 0.25 + hh(k, 2)) % 1; card(out, "flake", 64, 64, flake, Pa(-16 + 6 * hh(k, 3), 15 - 14 * u, face(8) - 0.5 - 2 * hh(k, 5)), 0.18, 0.18, { rot: t * 3 + k }); }
      birds(-12, 24, 62, 3, 6);
      break;
    }
    case 7: {
      // 1889, golden: the fair crowd under the flags, a balloon seller, a family pointing up
      for (let k = 0; k < 16; k++) {
        const dir = k % 3 === 0 ? -1 : 1, z = 30 + ((k * 3.7) % 18) + dir * 0.7 * (t - 15), x = -6.5 + ((k * 2.9) % 13);
        if (Math.abs(x - 3.0) < 1.0 && z < 36) continue;
        if (k % 4 === 1) P({ i: 40 + k, o: VIS(k), key: `vis${k % 8}`, at: Pa(x, 0, z), fo: stand(ex<Expr>(t, [0, "smile"], [T_1889, "grin"]), { prop: "point", tilt: -0.2, facing: k % 2 ? 1 : -1 }) });
        else walker(40 + k, VIS(k), `vis${k % 8}`, Pa(x, 0, z), 0, dir, k % 2 ? "smile" : "grin", 1.3);
      }
      P({ i: 60, o: VIS(4), key: "vis4", at: Pa(2.6, 0, 38.5), fo: stand("laugh", { prop: "hold" }) });
      for (let k = 0; k < 5; k++) card(out, `bal${k % 3}`, 120, 300, balloon(["#d8323a", "#f2c531", "#3a6ae8"][k % 3]), Pa(2.6 + 0.3 * (k - 2), 3.2 + 0.25 * (k % 2) + 0.05 * Math.sin(t * 2 + k), 38.45), 0.4, 1.0, { rot: 0.1 * (k - 2) });
      birds(0, 26, 60, 4, 8);
      break;
    }
    case 8: {
      // the fair blows away: a gust of leaves and paper, the last visitors hurry off holding their hats
      leaves(-4, 3, 24, 14, 10, 1.2);
      walker(70, VIS(3), "vis3", Pa(lerp(-1, 5, clamp01((t - 18.6) / 1.8)), 0, 20), 1, 0, "shock", 1.8);
      walker(71, VIS(6), "vis6", Pa(lerp(-3, 3.5, clamp01((t - 18.6) / 1.8)), 0, 22), 1, 0, "nervous", 1.8);
      break;
    }
    case 9: {
      // the forged letterhead: the stamp comes down on "forged"; Lustig grins behind the desk lamp
      const u = clamp01((t - T_FORGED + 0.35) / 0.35), up = t < T_FORGED ? 1 - smooth(u) : smooth((t - T_FORGED - 0.15) / 0.4);
      P({ i: 1, o: LUSTIG, key: "lus", at: Rm(0, 0, 2.55), fo: sit(ex<Expr>(t, [0, "smile"], [T_FORGED, "grin"], [T_CALLED, "laugh"]), { headTilt: 0.04 }) });
      card(out, `lh${t > T_FORGED ? 1 : 0}`, 420, 590, letterhead(t > T_FORGED ? 1 : 0), Rm(0.02, 0.815, 1.8), 0.3, 0.42, { flat: true, rot: Math.PI });
      card(out, "stamp", 200, 200, stampTool, Rm(0.08, 0.92 + 0.32 * up, 1.68), 0.2, 0.2, { yaw: Math.PI, rot: 0 });
      if (t > T_FORGED && t < T_FORGED + 0.25) card(out, `stb${Math.round((t - T_FORGED) * 30)}`, 500, 500, (p) => fxBurst(p, clamp01((t - T_FORGED) / 0.25), "#fff3b0", 10, 40, 220), Rm(0.08, 0.9, 1.66), 0.4, 0.4);
      break;
    }
    case 10: {
      // the cheval mirror: in profile he faces it; his reflection faces us and turns into the deputy director
      const dep = t > T_CALLED + 0.3, o = dep ? LUSTIG_D : LUSTIG, okey = dep ? "lusD" : "lus";
      const e = ex<Expr>(t, [0, "grin"], [T_DEPUTY, "stern"], [T_MINISTRY, "proud"], [T_TELEG, "grin"]);
      profile(1, o, okey, Rm(-0.95, 0, -0.6), -1, 0, e);
      P({ i: 101, o, key: okey, at: Rm(-2.42, 0, -0.6), fo: stand(e, { prop: t > T_POSTS ? "point" : null, tilt: -0.1, headTilt: dep ? -0.05 : 0.03 }), scale: 0.92, blob: false });
      if (t > T_CALLED + 0.2 && t < T_CALLED + 0.7) card(out, `msp${PH(t, 4, 4)}`, 300, 300, sparkle(PH(t, 4, 4)), Rm(-2.0, 1.6, -0.3), 0.3, 0.3);
      break;
    }
    case 11: {
      // the grand hotel: the scrap dealers file in past the doorman; taxis at the kerb
      for (let k = 0; k < 5; k++) {
        const x = lerp(-35.5 - 1.5 * k, -46.6, clamp01((t - 27.2 - 0.55 * k) / 3.4)), inDoor = x < -46.4;
        if (inDoor) continue;
        walker(110 + k, DEAL(k), `deal${k}`, Pa(x, 0, -6.6 + 0.2 * (k % 2)), -1, 0, ex<Expr>(t, [0, k % 2 ? "shock" : "smile"], [T_FINEST, "grin"]), 1.5, "stroll", k === 2 ? { prop: "paperUp" } : {});
      }
      P({ i: 120, o: DOORMAN, key: "doorman", at: Pa(-49.4, 0, -7.6), fo: stand(ex<Expr>(t, [0, "proud"], [T_DEALERS, "smile"]), { headTilt: 0.06 * Math.sin(t * 3) }) });
      veh("car", "#8a2a2a", Pa(-38.5, 0, -2.6), -Math.PI / 2); veh("car", "#2a4a6a", Pa(-55, 0, -2.6), -Math.PI / 2);
      birds(-44, 15, -6, 4, 5);
      break;
    }
    case 12: {
      // the salon by lamplight: he leans in and whispers; the dealers lean in too
      P({ i: 1, o: LUSTIG_D, key: "lusD", at: Ho(-3.6, 0, 0.2), fo: stand(ex<Expr>(t, [0, "stern"], [T_WHISPER, "smile_closed"], [T_COMING, "grin"]), { prop: "point", tilt: -0.08, headTilt: 0.1, facing: 1 }) });
      for (const [k, x] of [[0, -2.2], [1, -0.8], [2, 0.6], [3, 2.0]] as const) {
        const o = k === 2 ? POISSON : DEAL(k), key = k === 2 ? "poi" : `deal${k}`;
        P({ i: k === 2 ? 2 : 110 + k, o, key, at: Ho(x, 0, 1.3), fo: sit(ex<Expr>(t, [0, "neutral"], [T_COMING + 0.05 * k, "shock"]), { headTilt: -0.08 - 0.03 * k }) });
      }
      card(out, "blue", 600, 400, blueprint, Ho(-0.6, 0.815, 0.0), 0.9, 0.6, { flat: true, rot: Math.PI });
      break;
    }
    case 13: {
      // the dream: the tower comes down in a heap of girders and a tide of dust
      const k = smooth((t - T_DOWN + 0.2) / 1.1);
      for (let i = 0; i < 9; i++) puff("dust", dustBall, Pa(TOWER[0] - 30 + 7.5 * i, 2, 80 + 10 * Math.sin(i * 1.7)), t - T_DOWN - 0.1 * (i % 3), 1.6, 18, 0.5);
      for (let i = 0; i < 26; i++) { const land = clamp01((k - hh(i, 8) * 0.5) * 2), x = -24 + 48 * hh(i, 9), y = lerp(10 + 50 * hh(i, 10), 1.0 + 3 * hh(i, 11), land);
        if (k > 0.05) card(out, `gd${Math.floor(hh(i, 12) * 4)}`, 300, 120, girder(Math.floor(hh(i, 12) * 4) / 4), Pa(x, y, 80 + 18 * (hh(i, 13) - 0.5)), 9, 3.6, { rot: (1 - land) * (hh(i, 14) - 0.5) * 2 }); }
      birds(20, 30, 50, 5, 12, "#4a4a52", 1.2);
      break;
    }
    case 14: {
      // "top secret": close on him, a finger to his lips, the candles behind
      const L0: V3 = Ho(-3.5, 0, 0.15);
      P({ i: 1, o: LUSTIG_D, key: "lusD", at: L0, fo: stand(ex<Expr>(t, [0, "smile_closed"], [T_SECRET, "smile"]), { headTilt: 0.07 }) });
      card(out, "shh", 120, 160, shh, near(L0, 1.33, 0.03, 0.22), 0.11, 0.15);
      break;
    }
    case 15: {
      // push in on Poisson: he wants it badly
      P({ i: 2, o: POISSON, key: "poi", at: Ho(0.6, 0, 1.3), fo: sit(ex<Expr>(t, [0, "grin"], [T_POISSON, "shock"], [T_WANTED, "lick"], [T_BADLY, "laugh"]), { headTilt: 0.05 * Math.sin(t * 5) }) });
      P({ i: 110, o: DEAL(0), key: "deal0", at: Ho(-0.8, 0, 1.3), fo: sit("neutral", { headTilt: -0.06 }) });
      P({ i: 113, o: DEAL(3), key: "deal3", at: Ho(2.0, 0, 1.3), fo: sit("nervous") });
      card(out, "blue", 600, 400, blueprint, Ho(-0.6, 0.815, 0.0), 0.9, 0.6, { flat: true, rot: Math.PI });
      if (t > T_WANTED) for (let k = 0; k < 2; k++) card(out, `psp${PH(t + k * 0.3, 3, 4)}`, 300, 300, sparkle(PH(t + k * 0.3, 3, 4)), near(Ho(0.6, 0, 1.3), 1.62 + 0.25 * k, k ? -0.32 : 0.34, 0.25), 0.16, 0.16);
      break;
    }
    case 16: {
      // his scrapyard at sunset: he paces among the iron, stops, and looks at the tower far off
      const u = clamp01((t - 38.6) / 1.9), x = u < 0.5 ? lerp(68.6, 71.4, u * 2) : lerp(71.4, 69.8, (u - 0.5) * 2), stop = t > T_DOUBTS - 0.2;
      if (!stop) walker(2, POISSON, "poi", Pa(x, 0, 22.4), u < 0.5 ? 1 : -1, 0, "nervous", 1.4);
      else P({ i: 2, o: POISSON, key: "poi", at: Pa(69.8, 0, 22.4), fo: stand("nervous", { prop: "point", tilt: -0.5, headTilt: -0.08, facing: -1 }) });
      if (t > T_BUT) card(out, `sw${PH(t, 1.5, 3)}`, 120, 120, sweat, near(Pa(stop ? 69.8 : x, 0, 22.4), 1.98 - 0.1 * PH(t, 1.5, 3), 0.2, 0.15), 0.08, 0.08);
      birds(66, 7, 30, 3, 5, "#3a3a44");
      break;
    }
    case 17: {
      // by the fire: the confession: empty pockets, a sigh; Poisson in the foreground listening
      const L0: V3 = Ho(5.55, 0, -1.3);
      P({ i: 1, o: LUSTIG_D, key: "lusD", at: L0, fo: stand(ex<Expr>(t, [0, "nervous"], [T_GOV, "sad"], [T_SIGHED, "tired"]), { headTilt: t > T_TERRIBLE ? -0.08 : 0 }) });
      if (t > T_GOV - 0.1) for (const sd of [-1, 1]) card(out, "pocket", 120, 100, pocket, near(L0, 0.98, sd * 0.3, 0.12), 0.13, 0.11, { rot: sd * 0.3 });
      if (t > T_SIGHED - 0.1) puff("sigh", sigh, near(L0, 1.6, 0.25, 0.3), t - T_SIGHED + 0.1, 1.0, 0.35, 0.4);
      P({ i: 2, o: POISSON, key: "poi", at: Ho(3.5, 0, -2.1), fo: stand(ex<Expr>(t, [0, "neutral"], [T_TERRIBLE, "nervous"]), { headTilt: 0.06 }) });
      break;
    }
    case 18: {
      // close on the open palm and the sly face; the envelope slides in
      const L0: V3 = Ho(5.55, 0, -1.3), k = smooth((t - T_GIFT + 0.3) / 0.5);
      P({ i: 1, o: LUSTIG_D, key: "lusD", at: L0, fo: stand(ex<Expr>(t, [0, "smile_closed"], [T_GIFT, "smile"], [T_HELP, "grin"]), { prop: "coinUp", headTilt: 0.06 }) });
      if (k > 0) card(out, "env", 300, 200, envelope, near(L0, lerp(1.1, 1.5, k), lerp(0.75, 0.3, k), 0.2), 0.22, 0.15, { rot: lerp(0.4, 0.1, k) });
      break;
    }
    case 19: {
      // macro: the wax seal comes down on the contract
      const u = clamp01((t - T_SEALED + 0.3) / 0.3), up = t < T_SEALED ? 1 - smooth(u) : smooth((t - T_SEALED - 0.2) / 0.4);
      card(out, `ct${t > T_SEALED ? 1 : 0}`, 420, 560, contract(t > T_SEALED ? 1 : 0), Ho(0, 0.815, 0.05), 0.42, 0.56, { flat: true, rot: Math.PI });
      card(out, "seal", 160, 160, sealTool, Ho(-0.06, 0.92 + 0.3 * up, -0.1), 0.18, 0.18, { yaw: Math.PI });
      if (t > T_SEALED && t < T_SEALED + 0.25) card(out, `seb${Math.round((t - T_SEALED) * 30)}`, 500, 500, (p) => fxBurst(p, clamp01((t - T_SEALED) / 0.25), "#ffe0a0", 10, 40, 220), Ho(-0.06, 0.9, -0.12), 0.36, 0.36);
      break;
    }
    case 20: {
      // low two-shot: the handshake; Poisson relieved: only a real official would ask for a bribe
      const L0: V3 = Ho(5.6, 0, -1.25), P0: V3 = Ho(4.7, 0, -1.55);
      P({ i: 1, o: LUSTIG_D, key: "lusD", at: L0, fo: stand(ex<Expr>(t, [0, "smile"], [T_OFFICIAL, "grin"]), { prop: "point", facing: -1, tilt: 0.05 }) });
      P({ i: 2, o: POISSON, key: "poi", at: P0, fo: stand(ex<Expr>(t, [0, "relief_open"], [T_REAL2, "relief"], [T_ASK, "laugh"]), { prop: "point", facing: 1, tilt: -0.05, headTilt: 0.05 * Math.sin(t * 6) }) });
      card(out, "shake", 260, 200, handshake, near(Ho(5.15, 0, -1.4), 1.12 + 0.04 * Math.sin(t * 16), 0, 0.3), 0.3, 0.23);
      break;
    }
    case 21: {
      // top-down: the bundles of francs slide into the open suitcase; it snaps shut
      const shut = t > 51.45;
      veh(shut ? "suitcase" : "suitcaseOpen", "#ffffff", Ho(-0.6, 0.8, 0.05));
      for (let k = 0; k < 3; k++) { const u = smooth((t - T_PAID + 0.4 - 0.2 * k) / 0.4); if (u < 0.98 && !shut) card(out, "cash", 200, 100, cashStack, Ho(lerp(0.35 + 0.1 * k, -0.6 + 0.2 * (k - 1), u), 0.83 + 0.01 * k, lerp(-0.15 + 0.1 * k, 0.0, u)), 0.22, 0.11, { flat: true, rot: Math.PI + 0.2 * k }); }
      break;
    }
    case 22: {
      // the platform: he runs for the coach with the case, a franc note flutters off; hop on; the train pulls out
      const tx = trainX(t), x = runX(t), on = t > T_VIENNA + 0.15;
      veh("loco", "#1e4a3a", St(18.4 + tx, -1.0, 3), Math.PI / 2); veh("coach", "#1e2a5a", St(1 + tx, -1.0, 3), Math.PI / 2); veh("coach", "#1e2a5a", St(-17.6 + tx, -1.0, 3), Math.PI / 2);
      if (!on) walker(1, LUSTIG, "lus", St(x, 0, 0.45), 1, 0, ex<Expr>(t, [0, "nervous"], [T_TRAIN, "grin"]), 2.6, "march", { prop: "bag" });
      else P({ i: 1, o: LUSTIG, key: "lus", at: St(1.6 + tx, 0, 1.45), fo: stand("laugh", { wave: q(0.5 + 0.5 * Math.sin(t * 9), 4), prop: "bag" }) });
      for (let k = 0; k < 3; k++) { const u = clamp01((t - 52.0 - 0.5 * k) / 1.6); if (u > 0 && u < 1) card(out, `bn${PH(t + k * 0.2, 3, 6)}`, 200, 112, banknote(k % 2 ? "#7a9a6a" : "#6a7aa8"), St(x - 1.2 - 2.5 * u, 0.9 + 1.4 * Math.sin(u * Math.PI) + 0.3 * k, 0.3 - 0.4 * k), 0.2, 0.11, { rot: t * 4 + k }); }
      P({ i: 130, o: CONDUCT, key: "conduct", at: St(6.2, 0, 0.2), fo: stand(ex<Expr>(t, [0, "stern"], [T_TRAIN, "whistle"]), { prop: "point", tilt: -0.2 }) });
      if (t > T_TRAIN && t < T_TRAIN + 0.7) card(out, `wh${PH(t, 4, 4)}`, 300, 300, cheer(PH(t, 4, 4)), St(6.0, 1.75, 0.1), 0.35, 0.35);
      P({ i: 131, o: VIS(3), key: "vis3", at: St(-4.0, 0, -1.4), fo: stand("teary", { wave: q(0.5 + 0.5 * Math.sin(t * 7), 4) }) });
      for (let k = 0; k < 6; k++) puff("steam", smokeBall, St(23.6 + tx, 3.6, 3), (t - 51.7 + k * 0.45) % 2.7, 2.7, 2.2, 1.4);
      birds(0, 11, 3, 3, 6);
      break;
    }
    case 23: {
      // the police door at dusk: Poisson walks up, raises a hand to knock, can't, pulls his hat down and walks away
      const a = smooth((t - 55.2) / 0.9), away = t > T_POLICE1 - 0.35;
      if (!away && a < 0.98) walker(2, POISSON, "poi", Pa(lerp(11, 15.4, a), 0, lerp(-7.0, -8.6, a)), 1, -0.3, "neutral", 1.4);
      else if (!away) P({ i: 2, o: POISSON, key: "poi", at: Pa(15.4, 0, -8.6), fo: stand(ex<Expr>(t, [0, "neutral"], [T_EMBAR - 0.1, "nervous"], [57.0, "sad"]), { prop: t < T_EMBAR + 0.5 ? "point" : null, tilt: -0.6, headTilt: t > 57.0 ? -0.12 : 0 }) });
      else walker(2, POISSON, "poi", Pa(lerp(15.4, 20, clamp01((t - T_POLICE1 + 0.35) / 1.6)), 0, -8.2), 1, 0, "sad", 1.4);
      if (t > T_EMBAR && !away) card(out, `sw${PH(t, 1.5, 3)}`, 120, 120, sweat, near(Pa(15.4, 0, -8.6), 2.0 - 0.1 * PH(t, 1.5, 3), 0.22, 0.15), 0.08, 0.08);
      walker(140, VIS(5), "vis5", Pa(lerp(6, 11, clamp01((t - 55.2) / 3)), 0, -6.2), 1, 0, "smile", 1.2);
      break;
    }
    case 24: {
      // autumn: leaves blow; the taxi pulls up at the hotel; he steps out, case in hand, tips his hat
      const cx = lerp(-30, -44, smooth((t - 58.33) / 1.0)), out1 = t > T_CAMEBACK - 0.3;
      veh("car", "#8a2a2a", Pa(cx, 0, -2.6), -Math.PI / 2);
      if (out1) P({ i: 1, o: LUSTIG, key: "lus", at: Pa(lerp(-44.0, -45.2, smooth((t - T_CAMEBACK) / 1.0)), 0, -4.0), fo: stand(ex<Expr>(t, [0, "grin"], [T_AGAIN - 0.6, "proud"]), { prop: "bag", wave: t > 59.9 ? q(0.5 + 0.5 * Math.sin(t * 6), 4) : 0 }) });
      P({ i: 120, o: DOORMAN, key: "doorman", at: Pa(-49.4, 0, -7.6), fo: stand(ex<Expr>(t, [0, "neutral"], [T_CAMEBACK, "smile"])) });
      leaves(-45, 2.5, -4, 16, 10, -1);
      break;
    }
    case 25: {
      // the salon again, high: a new set of dealers; he points at the same drawing
      P({ i: 1, o: LUSTIG_D, key: "lusD", at: Ho(-3.6, 0, 0.2), fo: stand(ex<Expr>(t, [0, "grin"], [T_AGAIN, "proud"]), { prop: "point", tilt: 0.35, facing: 1 }) });
      for (const [k, x] of [[4, -2.2], [5, -0.8], [6, 0.6], [7, 2.0]] as const) P({ i: 110 + k, o: DEAL(k), key: `deal${k}`, at: Ho(x, 0, 1.3), fo: sit(ex<Expr>(t, [0, "neutral"], [60.6 + 0.1 * k, k === 7 ? "stern" : "grin"]), { headTilt: -0.05 }) });
      card(out, "blue", 600, 400, blueprint, Ho(-0.6, 0.815, 0.0), 0.9, 0.6, { flat: true, rot: Math.PI });
      break;
    }
    case 26: {
      // the street: the suspicious dealer runs to the police; two gendarmes burst out, one blowing his whistle
      const a = clamp01((t - 61.95) / 1.0), out1 = t > T_POLICE2 - 0.25;
      if (a < 1) walker(117, DEAL(7), "deal7", Pa(lerp(7.5, 15.0, a), 0, lerp(-4.8, -8.4, a)), 1, -0.45, "angry", 2.6, "march");
      else P({ i: 117, o: DEAL(7), key: "deal7", at: Pa(15.0, 0, -8.4), fo: stand("angry", { prop: "point", tilt: 0.3, facing: -1 }) });
      if (out1) for (const [k, dx] of [[0, -1.4], [1, 1.2]] as const) {
        const u = clamp01((t - T_POLICE2 + 0.25) / 0.8);
        walker(150 + k, GEND, "gend", Pa(16 + dx * u, 0, lerp(-9.6, -6.5, u)), dx * 0.3, 1, k ? "angry" : "whistle", 2.6, "march");
        if (k === 0 && t > T_POLICE2) card(out, `wh${PH(t, 4, 4)}`, 300, 300, cheer(PH(t, 4, 4)), Pa(16 + dx * u - 0.1, 1.9, lerp(-9.6, -6.5, u) + 0.2), 0.4, 0.4);
      }
      birds(12, 5, -3, 4, 3);
      break;
    }
    case 27: {
      // the chase: Lustig sprints down the street holding the case; the gendarmes on his heels; pigeons scatter
      const x = chaseX(t);
      walker(1, LUSTIG, "lus", Pa(x, 0, 2.0), -1, 0, ex<Expr>(t, [0, "shock"], [T_ESCAPED, "nervous"]), 3.0, "march", { prop: "bag" });
      walker(150, GEND, "gend", Pa(x + 2.4, 0, 2.3), -1, 0, "angry", 3.0, "march");
      walker(151, GEND, "gend", Pa(x + 3.3, 0, 1.6), -1, 0, "whistle", 3.0, "march");
      card(out, "ml", 300, 200, motionL, Pa(x + 0.8, 1.2, 2.1), 0.6, 0.4);
      puff("dust", dustBall, Pa(x + 0.5, 0.2, 2.0), (t * 3) % 1, 1, 0.5, 0.4);
      P({ i: 152, o: VIS(1), key: "vis1", at: Pa(-6.5, 0, 4.0), fo: stand(t > 64.6 ? "shock" : "smile") });
      for (let k = 0; k < 4; k++) { const u = clamp01((t - 64.3 - 0.08 * k) / 0.8); card(out, `pg${PH(t + k * 0.3, 3, 6)}`, 200, 120, bird(PH(t + k * 0.3, 3, 6)), Pa(-2 + k * 0.8, 0.3 + 3 * u, 3.6 + u * (k - 1.5)), 0.4, 0.24); }
      break;
    }
    case 28: {
      // the liner: Lustig at the rail waving his top hat; gulls; New York ahead
      P({ i: 1, o: LUSTIG, key: "lus", at: Se(4.0, 10.0, -5.35), fo: stand(ex<Expr>(t, [0, "laugh"], [T_AMERICA, "grin"]), { wave: q(0.5 + 0.5 * Math.sin(t * 7), 4) }), blob: false });
      P({ i: 160, o: VIS(5), key: "vis5", at: Se(1.5, 10.0, -5.2), fo: stand("smile"), blob: false });
      birds(6, 15, -9, 3, 5, "#f4f2ec", 0.7);
      for (let k = 0; k < 4; k++) puff("fsmoke", smokeBall, Se(k % 2 ? -12 : 2, 26.5, 0), (t - 65.4 + k * 0.6) % 2.4, 2.4, 5, 1.2);
      break;
    }
    case 29: {
      // Alcatraz at night: fog drifting over the black water; gulls
      for (let k = 0; k < 7; k++) card(out, "fog", 300, 300, fogBall, Al(-60 + 22 * k + 3 * (t - 67), 5 + 3 * (k % 2), -40 + 14 * Math.sin(k)), 40, 18, { soft: true });
      birds(-20, 30, -30, 3, 8, "#c8c8d0", 1.2);
      break;
    }
    case 30: {
      // macro: the press: fake banknotes shoot out under the green lamp
      for (let k = 0; k < 6; k++) { const u = ((t - 68.3) * 1.6 + k / 6) % 1; if (u >= 0) card(out, "dollar", 240, 112, dollar, Rm(2.25 - 0.2 * (k % 3) + 0.1 * u, 0.86 + 0.5 * Math.sin(u * Math.PI) * 0.5, -1.65 + 0.9 * u), 0.2, 0.093, { rot: (k - 2.5) * 0.2 + u }); }
      for (let k = 0; k < 4; k++) card(out, "dollarF", 240, 112, dollar, Rm(2.2 + 0.08 * k - 0.1, 0.835 + 0.004 * k, -1.95 + 0.05 * k), 0.2, 0.093, { flat: true, rot: 0.3 * k });
      if (t > T_PRINTING - 0.05 && t < T_PRINTING + 0.2) card(out, `pf${Math.round((t - T_PRINTING) * 30)}`, 500, 500, (p) => fxBurst(p, clamp01((t - T_PRINTING) / 0.25), "#e8ffe0", 10, 40, 220), Rm(2.25, 1.2, -1.9), 0.5, 0.5);
      break;
    }
    case 31: {
      // today at dusk: tourists take selfies at the fence; the tower lights up; the old SOLD sign blows away
      for (let k = 0; k < 8; k++) {
        const x = -8.5 + k * 1.35 + 0.2 * (k % 2), z = 52.4 - 0.5 * (k % 3);
        P({ i: 170 + k, o: MOD(k), key: `mod${k % 6}`, at: Pa(x, 0, z), fo: stand(ex<Expr>(t, [0, k % 3 ? "smile" : "grin"], [T_STANDING, k % 2 ? "shock" : "laugh"]), { prop: k % 3 === 1 ? null : "phoneUp", headTilt: 0.04 * Math.sin(t * 2 + k) }) });
      }
      const gust = clamp01((t - T_SALE + 0.15) / 1.3);
      if (gust <= 0) sign(Pa(-2.6, 0, 53.4));
      else card(out, "soldF", 400, 200, soldFly, Pa(-2.6 + 7 * gust, 1.35 + 9 * gust * gust, 53.4 - 2 * gust), 1.0, 0.5, { rot: gust * 5 });
      if (t > T_SALE - 0.3) leaves(-2, 2, 50, 10, 6, 1.4);
      birds(0, 40, 70, 4, 14, "#3a3a44", 1.4);
      break;
    }
  }
  return out;
};
export { FPS };
