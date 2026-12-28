// "The Kettle War" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as TT from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, WY, Rv, Fd, Pa, Ha, LL, louisX, kettleAt, ballAt, DOLF, GUNPORT, LOUIS_Z, marchX, HOOK_FIRE, HOOK_HIT, FIRE, HIT } from "./story";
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

export type Kind = "louis" | "dolfijn" | "merchant" | "kettle" | "kettleHit" | "cannon" | "chest" | "tent" | "fire";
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
/** our lead: Emperor Joseph II, white coat, red sash, gold-trimmed tricorne */
const JOSEPH: Outfit = { cut: "frock", jacket: "#f2eee2", pants: "#e6dfcc", boots: "#1a1a1a", hat: "tricorne", cap: "#e0b040", sash: "#c8323a", buttons: "#e0b040", skin: SK[0] };
const GENERAL: Outfit = { cut: "frock", jacket: "#f0ece0", pants: "#e6dfcc", boots: "#1a1a1a", hat: "tricorne", cap: "#e0b040", buttons: "#e0b040", moustache: "#e8e8e8", skin: SK[1], build: "stout", sword: true };
const COOK: Outfit = { cut: "tunic", jacket: "#f4f0e6", pants: "#4a4a5a", boots: "#3a2a1a", hat: "cap", cap: "#f8f6ee", skin: SK[1], moustache: "#5a3a22", build: "stout", belt: "#c8b090", look: { hat: "cook", hc: "#ffffff" } } as Outfit;
const CAPT: Outfit = { cut: "frock", jacket: "#6a3a2a", pants: "#e8e0cc", boots: "#1a1a1a", hat: "tricorne", skin: SK[2], buttons: "#e0b040", moustache: "#3a2418" };
const SAILOR = (v: number): Outfit => ({ cut: "shirt", jacket: v ? "#3a5a8a" : "#e8e4d8", pants: v ? "#e8e0cc" : "#3a4a6a", boots: "#2a2020", hat: "cap", cap: v ? "#c8323a" : "#2a3a5a", skin: SK[v ? 3 : 0], look: { hat: "knit" } } as Outfit);
const DCAPT: Outfit = { cut: "frock", jacket: "#24305a", pants: "#e8e0cc", boots: "#1a1a1a", hat: "tricorne", cap: "#e0b040", sash: "#e8802a", buttons: "#e0b040", skin: SK[0], moustache: "#8a5a2a", build: "stout" };
const DUTCH: Outfit = { cut: "frock", jacket: "#2a3a6a", pants: "#e8e0cc", boots: "#1a1a1a", hat: "tricorne", belt: "#f1efe6", buttons: "#e8e8e8", rifle: true, skin: SK[0] };
const IMP: Outfit = { cut: "frock", jacket: "#ece8dc", pants: "#d4ccb8", boots: "#1a1a1a", hat: "tricorne", belt: "#2a2a2a", buttons: "#e0b040", rifle: true, skin: SK[1] };
const IMP_D: Outfit = { ...IMP, rifle: false, build: "kid", skin: SK[0] };
const DUTCH_U: Outfit = { ...DUTCH, rifle: false };
const IMP_U: Outfit = { ...IMP, rifle: false };
const FRENCH: Outfit = { cut: "frock", jacket: "#5a7ac8", pants: "#f0ece0", boots: "#1a1a1a", hat: "hair", hair: "#f4f2ec", buttons: "#e0b040", sash: "#f0d060", skin: SK[0] };
const DENVOY: Outfit = { cut: "frock", jacket: "#1e1e26", pants: "#1e1e26", boots: "#1a1a1a", hat: "hair", hair: "#f0eee8", buttons: "#e8e8e8", build: "stout", skin: SK[1] };
const IENVOY: Outfit = { cut: "frock", jacket: "#8a2a3a", pants: "#e8e0cc", boots: "#1a1a1a", hat: "hair", hair: "#f0eee8", buttons: "#e0b040", skin: SK[2] };
const SERVANT: Outfit = { cut: "frock", jacket: "#2a5a4a", pants: "#e8e0cc", boots: "#1a1a1a", hat: "hair", hair: "#f0eee8", buttons: "#e0b040", skin: SK[3] };

// ---- drawings ----
type FlagK = "imp" | "nl" | "white";
const flagSrc = new Map<FlagK, HTMLCanvasElement>();
const flagFace = (k: FlagK) => {
  let c = flagSrc.get(k);
  if (c) return c;
  c = document.createElement("canvas"); c.width = 360; c.height = 240; const g = c.getContext("2d")!;
  if (k === "nl") { for (let i = 0; i < 3; i++) { g.fillStyle = ["#c8283a", "#f4f0e8", "#2a3a8a"][i]; g.fillRect(0, i * 80, 360, 80); } }
  else if (k === "white") { g.fillStyle = "#f8f6f0"; g.fillRect(0, 0, 360, 240); g.fillStyle = "#e4e0d6"; g.fillRect(0, 160, 360, 80); }
  else { g.fillStyle = "#f0c030"; g.fillRect(0, 0, 360, 240); const cx = 180, cy = 120, s = 1.05; g.fillStyle = "#1a1a1e";
    g.beginPath(); g.ellipse(cx, cy + 10 * s, 24 * s, 42 * s, 0, 0, 7); g.fill();
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx + d * 14 * s, cy - 10 * s); g.lineTo(cx + d * 90 * s, cy - 60 * s); g.lineTo(cx + d * 80 * s, cy - 20 * s); g.lineTo(cx + d * 96 * s, cy - 10 * s); g.lineTo(cx + d * 74 * s, cy + 10 * s); g.lineTo(cx + d * 84 * s, cy + 30 * s); g.lineTo(cx + d * 20 * s, cy + 30 * s); g.fill();
      g.beginPath(); g.arc(cx + d * 22 * s, cy - 52 * s, 13 * s, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx + d * 30 * s, cy - 56 * s); g.lineTo(cx + d * 46 * s, cy - 50 * s); g.lineTo(cx + d * 30 * s, cy - 46 * s); g.fill(); g.fillRect(cx + d * 6 * s - 4 * s, cy - 44 * s, 8 * s, 20 * s); }
    g.beginPath(); g.moveTo(cx - 20 * s, cy + 50 * s); g.lineTo(cx, cy + 80 * s); g.lineTo(cx + 20 * s, cy + 50 * s); g.fill(); }
  flagSrc.set(k, c); return c;
};
/** a waving flag on a 400 x 280 canvas (hoist on the left), ph = wave phase 0..1 */
const flag = (k: FlagK, ph: number) => (p: Pen) => {
  const src = flagFace(k), g = p.g, N = 24, top: [number, number][] = [], bot: [number, number][] = [];
  for (let i = 0; i <= N; i++) { const u = i / N, dy = 16 * u * Math.sin(2 * Math.PI * (u * 1.4 - ph)); top.push([20 + u * 360, 20 + dy]); bot.push([20 + u * 360, 260 + dy]); }
  for (let i = 0; i < N; i++) { const u = i / N, dy = 16 * u * Math.sin(2 * Math.PI * (u * 1.4 - ph)), sh = 0.86 + 0.14 * Math.cos(2 * Math.PI * (u * 1.4 - ph));
    g.drawImage(src, (i * 360) / N, 0, 360 / N + 1, 240, 20 + (i * 360) / N, 20 + dy, 360 / N + 1.5, 240);
    g.fillStyle = `rgba(0,0,30,${(1 - sh) * 1.6})`; g.fillRect(20 + (i * 360) / N, 20 + dy, 360 / N + 1.5, 240); }
  p.poly([...top, ...bot.reverse()], null, 7);
};
const cannonBall = (p: Pen) => { p.ell(100, 100, 80, 80, "#2a2a30", 9); p.ell(76, 74, 22, 16, "#6a6a78", 0); };
/** a soup splash: an orange crown and flying carrots, peas and noodles, 800 x 800, t 0..1 */
const soupSplash = (t: number) => (p: Pen) => {
  const c = 400, rise = Math.sin(Math.min(1, t * 1.4) * Math.PI), soup = "#e0802e", deep = "#b85a1e";
  if (rise > 0.02) { const pts: [number, number][] = []; for (let i = 0; i < 19; i++) pts.push([c - 300 + (600 * i) / 18, 650 - (i % 2 ? 320 : 170) * rise * (0.7 + 0.3 * Math.sin(i * 1.7))]);
    p.poly([...pts, [c + 300, 700], [c - 300, 700]], soup, 10); p.ell(c, 690, 320, 50, deep, 9); }
  for (let i = 0; i < 12; i++) { const a = Math.PI * (1.05 + (0.9 * i) / 11), d = 120 + 420 * t, x = c + d * Math.cos(a), y = 600 + d * Math.sin(a) + 600 * t * t, r = 24 * (1 - t) + 8;
    if (y > 760) continue;
    const kind = i % 4; if (kind === 0) p.poly([[x - r, y], [x + r, y - r * 0.4], [x + r * 0.6, y + r * 0.5]], "#f08a2a", 6); else if (kind === 1) p.ell(x, y, r * 0.7, r * 0.7, "#6ab040", 6);
    else if (kind === 2) p.stroke([[x - r * 1.4, y], [x, y - r * 0.5], [x + r * 1.4, y + r * 0.2]], r * 0.45, "#f4e0a0"); else p.ell(x, y, r, r * 1.2, soup, 6); }
};
/** a wisp of steam */
const steam = (k: number) => (p: Pen) => { const pts: [number, number][] = []; for (let j = 0; j < 12; j++) pts.push([100 + 22 * Math.sin(j * 0.9 + k * 6), 280 - j * 22]); p.stroke(pts, 16 - 8 * k, "#f4f2ee"); };
/** a ladle, 120 x 360 (bowl at the bottom) */
const ladle = (p: Pen) => { p.stroke([[60, 20], [60, 290]], 14, "#8a8e96"); p.ell(60, 310, 44, 30, "#9aa0a8", 7); };
/** gull */
const gull = (ph: number) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 12, "#f8f8f4"); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 4, "#3a3a44"); };
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f0e4"); };
/** a parchment: the declaration of war (big WAR) */
const declaration = (p: Pen) => { p.poly([[20, 20], [380, 14], [386, 500], [16, 506]], "#f2e6c4", 8); p.ell(200, 18, 186, 12, "#e0d0a8", 5); p.ell(200, 504, 186, 12, "#e0d0a8", 5);
  p.g.fillStyle = "#2a1e1a"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.font = "bold 40px serif"; p.g.fillText("DECLARATION", 200, 80); p.g.font = "bold 110px serif"; p.g.fillStyle = "#b8282e"; p.g.fillText("WAR", 200, 190);
  for (let i = 0; i < 6; i++) p.stroke([[60, 270 + i * 30], [340, 270 + i * 30]], 4, "#9a8a7a"); p.ell(300, 450, 34, 34, "#c8282a", 4); };
/** the treaty with two signatures (k = how far the second one is written) */
const treaty = (k: number) => (p: Pen) => { p.poly([[10, 10], [590, 10], [590, 420], [10, 420]], "#f4ead0", 8);
  p.g.fillStyle = "#2a1e1a"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.font = "bold 54px serif"; p.g.fillText("TREATY", 300, 60); p.g.font = "italic 28px serif"; p.g.fillText("Fontainebleau, 1785", 300, 104);
  for (let i = 0; i < 5; i++) p.stroke([[60, 150 + i * 30], [540, 150 + i * 30]], 4, "#9a8a7a");
  const sig = (x0: number, kk: number) => { const pts: [number, number][] = []; const n = Math.max(2, Math.round(30 * kk)); for (let i = 0; i < n; i++) { const u = i / 29; pts.push([x0 + u * 200, 350 - 22 * Math.sin(u * 19) - 10 * Math.cos(u * 7)]); } p.stroke(pts, 5, "#1a1a3a"); };
  sig(70, 1); if (k > 0) sig(330, k); };
/** a quill pen, 80 x 360 (nib at the bottom) */
const quill = (p: Pen) => { p.poly([[40, 340], [30, 120], [10, 30], [50, 10], [60, 120], [44, 340]], "#f4f2ec", 5); p.stroke([[40, 30], [42, 345]], 4, "#8a8478"); };
const coinG = (p: Pen) => { p.ell(60, 60, 52, 52, "#f0c030", 7); p.ell(60, 60, 34, 34, "#e0a820", 3); p.stroke([[48, 50], [72, 70]], 5, "#c8901a"); };
/** a hand mirror, 200 x 340 */
const handMirror = (p: Pen) => { p.stroke([[100, 230], [100, 330]], 26, "#c8a040"); p.ell(100, 120, 90, 110, "#d8b040", 9); p.ell(100, 120, 70, 90, "#bcd8ec", 0); p.stroke([[60, 80], [90, 50]], 10, "#ffffff"); p.stroke([[70, 120], [120, 70]], 7, "#ffffff"); };
const sparkle = (k: number) => (p: Pen) => { const r = 120 * (0.6 + 0.4 * Math.sin(k * Math.PI)); p.poly([[150, 150 - r], [168, 132], [150 + r, 150], [168, 168], [150, 150 + r], [132, 168], [150 - r, 150], [132, 132]], "#fff6c0", 6); };
/** a bird, 200 x 160; flap 0..1 */
const bird = (flap: number) => (p: Pen) => { p.ell(100, 100, 46, 36, "#8a5a3a", 7); p.ell(140, 72, 26, 24, "#8a5a3a", 7); p.poly([[162, 70], [192, 78], [162, 84]], "#f0b030", 4); p.dot(146, 66, 5);
  p.poly([[80, 90], [40, 60 - 40 * flap], [100, 84]], "#6a4028", 6); p.ell(100, 112, 26, 14, "#d8b890", 0); };
const nest = (p: Pen) => { p.ell(120, 70, 110, 44, "#8a6a3a", 8); for (let i = 0; i < 8; i++) p.stroke([[20 + i * 26, 60 + (i % 2) * 14], [60 + i * 22, 40 + (i % 3) * 12]], 5, "#5a3a1a"); p.ell(90, 48, 14, 11, "#e8f0f4", 3); p.ell(118, 44, 14, 11, "#e8f0f4", 3); };
/** a camp-fire flame, 200 x 300, k = flicker phase */
const flame = (k: number) => (p: Pen) => { const w = 10 * Math.sin(k * 6.28); p.poly([[40, 290], [60 + w, 150], [90, 210], [100 - w, 30], [120, 190], [150 + w, 110], [165, 290]], "#ff8a2a", 6); p.poly([[70, 290], [95 - w, 170], [110, 220], [130 + w, 160], [140, 290]], "#ffe070", 0); };
/** a padlock, 240 x 300, k 0 open .. 1 shut */
const padlock = (k: number) => (p: Pen) => { const up = 40 * (1 - k); p.g.save(); p.g.lineCap = "round"; p.arc(120, 120 - up, 64, 70, 180, 360, 26, "#2a2a30"); p.stroke([[56, 120 - up], [56, 150 - up * (1 - k)]], 26, "#2a2a30"); p.stroke([[184, 120], [184, 150]], 26, "#2a2a30"); p.g.restore();
  p.poly([[30, 140], [210, 140], [210, 290], [30, 290]], "#c8a040", 9); p.ell(120, 200, 18, 18, "#2a2a30", 0); p.poly([[112, 210], [128, 210], [124, 250], [116, 250]], "#2a2a30", 0); };
const drum = (p: Pen) => { p.ell(110, 70, 96, 30, "#f4ecd8", 7); p.poly([[14, 70], [206, 70], [206, 190], [14, 190]], "#c8323a", 7); p.ell(110, 190, 96, 30, "#c8323a", 7); for (let i = 0; i < 5; i++) p.stroke([[20 + i * 46, 80], [42 + i * 46, 180]], 5, "#f0d060"); p.ell(110, 70, 96, 30, "#f4ecd8", 7); };
const anger = (k: number) => (p: Pen) => { p.ell(150, 150 - 60 * k, 70 + 40 * k, 60 + 30 * k, "#f4f2ee", 6); p.ell(110, 190 - 40 * k, 40, 34, "#f4f2ee", 5); };
const candle = (p: Pen) => { p.poly([[40, 120], [80, 120], [80, 300], [40, 300]], "#f4f0e4", 5); p.poly([[60, 30], [78, 90], [60, 116], [42, 90]], "#ffd060", 4); };
const smokeBall = (p: Pen) => { p.ell(150, 160, 120, 110, "#e8e6e2", 0); p.ell(110, 130, 70, 60, "#f6f4f0", 0); p.ell(200, 190, 70, 60, "#d4d2ce", 0); };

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
    else P({ i, o, key, at, fo: { mode, phase: q(((t * rate + hh(i, 3)) % 1), 24), expr }, blob: false });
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
  /** a flag card: hoist at `at`, streaming along +x (yaw 0, plane in x-y) or along -z (yaw pi/2); w metres wide */
  const flagAt = (k: FlagK, at: V3, w: number, along: "x" | "-x" | "-z" = "x", rate = 1.3, seed = 0) => {
    const ph = PH(t + seed, rate, 8), c: V3 = along === "x" ? [at[0] + w / 2, at[1] - w * 0.33, at[2]] : along === "-x" ? [at[0] - w / 2, at[1] - w * 0.33, at[2]] : [at[0], at[1] - w * 0.33, at[2] - w / 2];
    card(out, `flag${k}${ph}`, 400, 280, flag(k, ph), c, along === "-x" ? -w : w, w * 0.7, { yaw: along === "-z" ? Math.PI / 2 : 0 });
  };
  const gulls = (cx: number, cy: number, cz: number, n = 3, r = 9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1; card(out, `gull${PH(t + k * 0.3, 2.2, 6)}`, 200, 120, gull(PH(t + k * 0.3, 2.2, 6)), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], 0.7, 0.42); } };
  const puff = (key: string, at: V3, age: number, life: number, size: number) => { if (age < 0 || age > life) return; if (Math.hypot(cam.pos.x - at[0], cam.pos.y - at[1], cam.pos.z - at[2]) < size * 1.6) return; const k = age / life; card(out, `${key}${Math.round(k * 10)}`, 300, 300, smokeBall, [at[0], at[1] + 0.8 * k, at[2]], size * (0.4 + 0.8 * k), size * (0.4 + 0.8 * k), { soft: true }); };
  const louis = (bob = true) => { const x = louisX(id, t); veh("louis", "#e0b040", [x, WY, LOUIS_Z], Math.PI / 2, { roll: bob ? 0.006 * Math.sin(t * 1.3) : 0 });
    flagAt("imp", LL(id, t, 0, 1.4 + 4.4, -9.3), 1.8, "-x"); return x; };
  const dolfijn = (yaw = 0) => { veh("dolfijn", "#2a2a30", DOLF, yaw); flagAt("nl", [DOLF[0], DOLF[1] + 1.9 + 4.7, DOLF[2] - 12.2], 2.4, "-z", 1.1, 0.4); };
  const kettle = (hit: boolean, at: V3, yaw = 0, roll = 0) => veh(hit ? "kettleHit" : "kettle", "#4a4440", at, yaw, { roll, s: 0.85 });
  const steamOn = (at: V3) => { for (let j = 0; j < 2; j++) { const k = ((t * 0.6 + j * 0.5) % 1); card(out, `stm${Math.floor(k * 8)}`, 200, 300, steam(k), [at[0], at[1] + 0.8 + 0.45 * k, at[2]], 0.24, 0.36, { soft: true }); } };
  /** the cook's hand over the pot: the ladle stirs on the kettle's side */
  const stir = (at: V3, k: V3): V3[] => { const sd = (k[0] - at[0]) * cam.right.x + (k[2] - at[2]) * cam.right.z > 0 ? 1 : -1; return [near(at, 1.08 + 0.05 * Math.cos(t * 7), sd * (0.42 + 0.06 * Math.sin(t * 7)), 0.12)]; };
  const ladleAt = (at: V3, side: number) => card(out, "ladle", 120, 360, ladle, near(at, 1.0 + 0.06 * Math.sin(t * 7), side, 0.18), 0.12, 0.36, { rot: 0.4 * Math.sin(t * 3.5) });
  const ball = (t0: number, t1: number) => { if (t < t0 || t > t1) return; const b = ballAt(id, t, t0, t1); card(out, "ball", 200, 200, cannonBall, b, 0.3, 0.3);
    for (let j = 1; j <= 4; j++) { const tt = t - 0.09 * j; if (tt > t0) { const bp = ballAt(id, tt, t0, t1); card(out, `trail${j}`, 300, 300, smokeBall, bp, 0.18 + 0.07 * j, 0.18 + 0.07 * j, { soft: true }); } } };
  const muzzle = (t0: number) => { const at: V3 = [GUNPORT[0] - 1.3, GUNPORT[1], GUNPORT[2]];
    if (t > t0 - 0.02 && t < t0 + 0.22) card(out, `mf${Math.round((t - t0) * 30)}`, 500, 500, (p) => fxBurst(p, clamp01((t - t0) / 0.22), "#ffd060", 12, 40, 240), at, 2.0, 2.0);
    for (let j = 0; j < 4; j++) puff(`gs${j}`, [at[0] - 0.6 * j, at[1] + 0.2 * j, at[2] + 0.4 * (j % 2)], t - t0 - 0.03 * j, 3.2, 2.2 + 0.4 * j); };
  const soupBurst = (at: V3, t0: number, size = 2.0) => { if (t > t0 && t < t0 + 0.9) { const k = (t - t0) / 0.9; card(out, `sp${Math.round(k * 20)}`, 800, 800, soupSplash(k), [at[0], at[1] + 0.25 + size * 0.42, at[2]], size, size); }
    if (t > t0 - 0.03 && t < t0 + 0.2) card(out, `kb${Math.round((t - t0) * 30)}`, 500, 500, (p) => fxBurst(p, clamp01((t - t0) / 0.2), "#fff3b0", 10, 40, 230), [at[0], at[1] + 0.75, at[2]], 1.3, 1.3); };
  const sit = (expr: Expr, extra: Partial<FrontOpts> = {}): FrontOpts => ({ mode: "sit", expr, ...extra });

  switch (id) {
    case 1: {
      // low hero: Joseph behind the map table raises his fist and slams it on "war"; the toy ship hops; two advisers flinch
      const at: V3 = Pa(0, 0, 1.3), slam = TT.T_WAR - 0.05;
      const up = clamp01((t - 1.0) / 0.6);
      P({ i: 1, o: JOSEPH, key: "jo", at, fo: stand(ex<Expr>(t, [0, "stern"], [1.1, "angry"], [TT.T_DUTCH, "stern"]), t < slam ? { wave: q(up, 6), headTilt: -0.04 } : { prop: "point", tilt: 0.05 }) });
      P({ i: 2, o: GENERAL, key: "gen", at: Pa(-1.75, 0, 1.0), fo: stand(ex<Expr>(t, [0, "neutral"], [slam, "shock"]), { tilt: t > slam ? -0.1 : 0 }) });
      P({ i: 3, o: SERVANT, key: "srv", at: Pa(1.8, 0, 1.6), fo: stand(ex<Expr>(t, [0, "nervous"], [slam, "shock"]), { prop: "plate", tilt: t > slam ? 0.12 : 0 }) });
      const hop = t > slam ? Math.max(0, Math.sin(Math.min(1, (t - slam) / 0.35) * Math.PI)) * 0.12 : 0;
      veh("louis", "#e0b040", Pa(1.05, 0.99 + hop, -0.15), -Math.PI / 2 - 0.3, { s: 0.025, roll: hop * 2 });
      if (t > slam - 0.02 && t < slam + 0.3) card(out, `sl${Math.round((t - slam) * 30)}`, 500, 500, (p) => fxBurst(p, clamp01((t - slam) / 0.3), "#fff3b0", 10, 40, 230), Pa(0.35, 1.05, 0.55), 1.0, 1.0);
      if (t > 1.2 && t < 2.07) card(out, `ang${PH(t, 2, 4)}`, 300, 300, anger(PH(t, 2, 4)), near(at, 2.5, -0.3, 0.1), 0.35, 0.35, { soft: true });
      break;
    }
    case 2: {
      // hook: the Dutch gun fires; the ball flies over the water into Le Louis' soup kettle; the cook gets soup
      dolfijn(); const x = louis(false);
      const k = kettleAt(2, t), hit = t > HOOK_HIT;
      kettle(hit, k, hit ? -0.6 : 0, hit ? 0.25 * Math.min(1, (t - HOOK_HIT) * 6) : 0);
      if (!hit) steamOn(k);
      const cook: V3 = LL(2, t, -0.9, 1.4, -5.5);
      P({ i: 4, o: COOK, key: "cook", at: cook, fo: stand(ex<Expr>(t, [0, "whistle"], [HOOK_HIT - 0.3, "shock"], [HOOK_HIT + 0.35, "dazed"]), { prop: "ladle", tilt: hit ? -0.12 : 0.04 * Math.sin(t * 7) }), grab: hit ? undefined : stir(cook, k) });
      muzzle(HOOK_FIRE); ball(HOOK_FIRE, HOOK_HIT); soupBurst(k, HOOK_HIT, 2.4);
      if (t > HOOK_HIT + 0.3) card(out, "soupHat", 300, 200, (p) => { p.ell(150, 120, 120, 50, "#e0802e", 7); p.ell(60, 160, 18, 30, "#e0802e", 5); p.ell(230, 170, 14, 26, "#e0802e", 5); }, near(cook, 2.02, 0, 0.12), 0.42, 0.28);
      P({ i: 5, o: SAILOR(1), key: "sl1", at: LL(2, t, 1.0, 1.4, 2.5), fo: stand(ex<Expr>(t, [0, "smile"], [HOOK_HIT, "shock"])) });
      gulls(x - 4, 9, 6, 2, 6);
      break;
    }
    case 3: {
      // aerial: Antwerp's quay with moored ships; the river winds out to the sea
      veh("merchant", "#3a6a4a", Rv(-150, WY, -9.6), Math.PI / 2); veh("merchant", "#8a3a3a", Rv(-124, WY, -9.4), Math.PI / 2 + 0.05); veh("merchant", "#3a4a7a", Rv(-104, WY, -9.8), Math.PI / 2);
      for (let k = 0; k < 6; k++) walker(10 + k, k % 2 ? SAILOR(k % 2) : CAPT, k % 2 ? `sl${k % 2}` : "capt", Rv(-160 + ((t * 1.4 + k * 9) % 56), 0.05, -16.5 - (k % 3) * 1.2), 1, 0, "smile", 1.5);
      gulls(-120, 14, -6, 4, 12); gulls(-80, 10, 0, 3, 8);
      break;
    }
    case 4: {
      // the river mouth: the boom, the CLOSED board, a Dutch guard on the raft; Antwerp's ships waiting upstream; the fort flag
      veh("merchant", "#3a6a4a", Rv(40, WY, -8), Math.PI / 2 + 0.06); veh("merchant", "#8a3a3a", Rv(46, WY, 12), Math.PI / 2 - 0.04);
      const g: V3 = Rv(66.3, 0.14, 2.4);
      P({ i: 6, o: DUTCH, key: "dg", at: g, fo: stand(ex<Expr>(t, [0, "neutral"], [TT.T_MOUTH, "stern"], [TT.T_CLOSED, "proud"])) });
      for (let k = 0; k < 3; k++) P({ i: 7 + k, o: SAILOR(k % 2), key: `sl${k % 2}`, at: Rv(40 + k * 0.9 - 1, 1.1, -8 + 0.8 * (k - 1)), fo: stand(k === 1 ? "sad" : "tired") });
      flagAt("nl", Rv(72, 11.6, -32), 2.6, "x", 1.0);
      gulls(56, 8, 2, 3, 7);
      break;
    }
    case 5: {
      // the palace hall: Joseph at the window; a servant crosses with a tray; two courtiers talk by a column
      const at: V3 = Pa(2.6, 0, 4.6);
      P({ i: 1, o: JOSEPH, key: "jo", at, fo: stand(ex<Expr>(t, [0, "stern"], [TT.T_JOSEPH, "proud"]), { headTilt: t < TT.T_JOSEPH ? 0.06 : 0 }) });
      walker(3, SERVANT, "srv", Pa(-4 + 1.2 * (t - 14.8), 0, 0.2), 1, 0, "smile", 1.4);
      profile(11, IENVOY, "ien", Pa(-4.6, 0, 2.8), 1, 0, ex<Expr>(t, [0, "smile"], [16.2, "laugh"]));
      profile(12, GENERAL, "gen", Pa(-3.4, 0, 2.8), -1, 0, "grin");
      veh("louis", "#e0b040", Pa(1.05, 0.99, -0.15), -Math.PI / 2 - 0.3, { s: 0.025 });
      break;
    }
    case 6: {
      // close: Joseph's map; the toy ship slides from Antwerp down the river and through the chain on "open"
      // the map path (canvas px) -> world: x = -(u / 1536 - .5) * 3.08, z = (.5 - v / 920) * 1.86
      const bz = (u: number): [number, number] => { const seg = u < 0.5 ? [[220, 520], [420, 640], [560, 360], [760, 420]] : [[760, 420], [960, 480], [1060, 300], [1260, 380]], w = u < 0.5 ? u * 2 : u * 2 - 1, m = 1 - w;
        return [m ** 3 * seg[0][0] + 3 * m * m * w * seg[1][0] + 3 * m * w * w * seg[2][0] + w ** 3 * seg[3][0], m ** 3 * seg[0][1] + 3 * m * m * w * seg[1][1] + 3 * m * w * w * seg[2][1] + w ** 3 * seg[3][1]]; };
      const u = 0.06 + 0.86 * smooth((t - 17.6) / 2.0), [cu, cv] = bz(u), [du, dv] = bz(Math.min(1, u + 0.01));
      const wx = -(cu / 1536 - 0.5) * 3.08, wz = (0.5 - cv / 920) * 1.86, yaw = Math.atan2(-(du - cu) * 3.08 / 1536, -(dv - cv) * 1.86 / 920);
      P({ i: 1, o: JOSEPH, key: "jo", at: Pa(0.1, 0, 1.35), fo: stand(ex<Expr>(t, [0, "stern"], [TT.T_OPEN - 0.2, "grin"]), { tilt: 0.06 }), grab: [Pa(Math.max(-0.42, Math.min(0.62, wx)), 1.2, Math.max(0.35, wz + 0.1))] });
      veh("louis", "#e0b040", Pa(wx, 0.99, wz), yaw, { s: 0.03 });
      if (t > TT.T_OPEN - 0.05 && t < TT.T_OPEN + 0.4) card(out, `op${Math.round((t - TT.T_OPEN) * 20)}`, 500, 500, (p) => fxBurst(p, clamp01((t - TT.T_OPEN + 0.05) / 0.45), "#fff3b0", 10, 40, 230), Pa(-0.7, 1.05, 0.2), 0.5, 0.5);
      break;
    }
    case 7: {
      // Le Louis sails down the Scheldt: the captain points ahead, the cook stirs, the big imperial flag streams
      const x = louis();
      P({ i: 8, o: CAPT, key: "capt", at: LL(7, t, 0.4, 1.4, -7.3), fo: stand(ex<Expr>(t, [0, "grin"], [TT.T_DARING, "proud"]), { prop: t > 21.6 ? "point" : null, tilt: -0.05 }) });
      const ck = kettleAt(7, t); kettle(false, ck); steamOn(ck);
      const cook: V3 = LL(7, t, -0.9, 1.4, -5.5);
      P({ i: 4, o: COOK, key: "cook", at: cook, fo: stand("whistle", { prop: "ladle", tilt: 0.04 * Math.sin(t * 7) }), grab: stir(cook, ck) });
      P({ i: 5, o: SAILOR(1), key: "sl1", at: LL(7, t, 1.1, 1.4, 4.4), fo: stand("grin", { wave: q(0.5 + 0.5 * Math.sin(t * 4), 6) }) });
      P({ i: 9, o: SAILOR(0), key: "sl0", at: LL(7, t, -1.0, 1.4, 1.8), fo: stand("smile") });
      for (let j = 0; j < 3; j++) { const k = ((t * 0.8 + j / 3) % 1); card(out, `wk${Math.floor(k * 6)}`, 300, 300, smokeBall, [x + 8.6 - 2 - 6 * k, WY + 0.15, LOUIS_Z + (j - 1) * (1.4 + 2 * k)], 1.2 + k, 0.5, { soft: true }); }
      gulls(x - 2, 14, 4, 3, 8);
      break;
    }
    case 8: {
      // the Dolfijn swings broadside; her captain points; the gun fires on "one shot"
      const yaw = 0.7 * (1 - smooth((t - 24.6) / 1.0));
      dolfijn(yaw);
      P({ i: 13, o: DCAPT, key: "dc", at: [DOLF[0] - 2.1, DOLF[1] + 1.9, DOLF[2] + 2.8], fo: stand(ex<Expr>(t, [0, "stern"], [TT.T_ONE - 0.1, "angry"]), { prop: "point", tilt: -0.06 }) });
      P({ i: 14, o: DUTCH_U, key: "du", at: [DOLF[0] - 1.6, DOLF[1] + 1.9, DOLF[2] + 0.6], fo: stand(ex<Expr>(t, [0, "neutral"], [FIRE, "shock"]), { wave: 0.6 }) });
      muzzle(FIRE); ball(FIRE, HIT);
      break;
    }
    case 9: {
      // on deck: the cook stirs and whistles, the ball grows out of the smoke behind him; the kettle bursts on "kettle"
      dolfijn(); louis(false);
      const k = kettleAt(9, t), hit = t > HIT;
      kettle(hit, k, hit ? -0.6 : 0, hit ? 0.25 * Math.min(1, (t - HIT) * 6) : 0);
      if (!hit) steamOn(k);
      const cook: V3 = LL(9, t, -0.4, 1.4, -3.5);
      P({ i: 4, o: COOK, key: "cook", at: cook, fo: stand(ex<Expr>(t, [0, "whistle"], [HIT - 0.5, "shock"], [HIT + 0.3, "dazed"]), { prop: "ladle", tilt: hit ? -0.14 : 0.04 * Math.sin(t * 7) }), grab: hit ? undefined : stir(cook, k) });
      if (t > HIT + 0.3) card(out, "soupHat", 300, 200, (p) => { p.ell(150, 120, 120, 50, "#e0802e", 7); p.ell(60, 160, 18, 30, "#e0802e", 5); p.ell(230, 170, 14, 26, "#e0802e", 5); }, near(cook, 2.02, 0, 0.12), 0.42, 0.28);
      P({ i: 8, o: CAPT, key: "capt", at: LL(9, t, 1.2, 1.4, -1.0), fo: stand(ex<Expr>(t, [0, "neutral"], [28.6, "nervous"], [HIT, "shock"])) });
      for (let j = 0; j < 3; j++) puff(`ds${j}`, [GUNPORT[0] - 2 - 1.2 * j, GUNPORT[1] + 0.5 * j, GUNPORT[2] + 0.6 * j], t - FIRE + 0.5, 6, 3 + j);
      ball(FIRE, HIT); soupBurst(k, HIT, 2.0);
      if (t > HIT - 0.4 && t < HIT) card(out, "ml", 300, 200, motionL, ballAt(9, t, FIRE, HIT), 0.9, 0.5);
      break;
    }
    case 10: {
      // low on the quarterdeck: the eagle comes down, the captain hauls a white flag up the stern staff; surrender
      veh("louis", "#e0b040", [louisX(10, t), WY, LOUIS_Z], Math.PI / 2);
      const dn = smooth((t - 29.9) / 0.5), up = smooth((t - 30.5) / 0.9);
      if (dn < 1) flagAt("imp", LL(10, t, 0, 1.4 + 4.4 - 3.0 * dn, -9.3), 1.8, "-x");
      card(out, "staff", 40, 700, (p) => p.stroke([[20, 0], [20, 700]], 14, "#6a4428"), LL(10, t, 0, 1.4 + 2.3, -9.32), 0.09, 4.8);
      if (up > 0) flagAt("white", LL(10, t, 0, 1.4 + 1.6 + 2.8 * up, -9.3), 1.5, "-x", 1.6);
      P({ i: 8, o: CAPT, key: "capt", at: LL(10, t, -0.6, 1.4, -7.4), fo: stand(ex<Expr>(t, [0, "nervous"], [TT.T_SURR, "sad"]), { wave: q(0.5 + 0.5 * Math.sin(t * 9), 4), tilt: -0.05 }) });
      P({ i: 4, o: COOK, key: "cook", at: LL(10, t, 0.9, 1.4, -5.5), fo: stand("dazed", { tilt: -0.1 }) });
      card(out, "soupHat", 300, 200, (p) => { p.ell(150, 120, 120, 50, "#e0802e", 7); p.ell(60, 160, 18, 30, "#e0802e", 5); }, near(LL(10, t, 0.9, 1.4, -5.5), 2.02, 0, 0.12), 0.42, 0.28);
      kettle(true, kettleAt(10, t), -0.6, 0.25);
      break;
    }
    case 11: {
      // candle-lit: Joseph, furious, holds up the declaration of war, then points north; steam from his ears
      const at: V3 = Pa(0.1, 0, 1.45);
      const decl = t > TT.T_DECLARED - 0.15 && t < TT.T_NORTH - 0.1;
      P({ i: 1, o: JOSEPH, key: "jo", at, fo: stand(ex<Expr>(t, [0, "stern"], [TT.T_FURIOUS - 0.1, "angry"], [TT.T_DECLARED, "angry"]), { prop: decl ? "handUp" : t >= TT.T_NORTH - 0.1 ? "point" : null, headTilt: -0.05 }) });
      if (decl) { const k = pop(t, TT.T_DECLARED - 0.15); card(out, "decl", 400, 520, declaration, near(at, 1.85, 0.42, 0.25), 0.46 * k, 0.6 * k, { rot: -0.08 }); }
      if (t > TT.T_FURIOUS - 0.1) for (const sd of [-1, 1]) card(out, `ang${PH(t + sd, 2, 4)}`, 300, 300, anger(PH(t + sd, 2, 4)), near(at, 2.15, sd * 0.32, 0.05), 0.3, 0.3, { soft: true });
      P({ i: 2, o: GENERAL, key: "gen", at: Pa(-1.55, 0, 1.15), fo: stand(ex<Expr>(t, [0, "nervous"], [TT.T_DECLARED, "proud"]), { wave: t > TT.T_DECLARED + 0.3 ? 1 : undefined }) });
      for (const [x, z] of [[-1.1, 0.5], [1.2, 0.4]] as const) card(out, "cndl", 120, 320, candle, Pa(x, 1.1, z), 0.08, 0.22);
      veh("louis", "#e0b040", Pa(1.05, 0.99, -0.15), -Math.PI / 2 - 0.3, { s: 0.025 });
      break;
    }
    case 12: {
      // the emperor's soldiers march north along the road: a drummer boy, the colours, muskets on shoulders
      const x0 = marchX(t);
      for (let k = 0; k < 12; k++) { const row = Math.floor(k / 2), sd = k % 2 ? 0.7 : -0.7; walker(20 + k, IMP, "imp", Fd(x0 - 1.5 - row * 1.3, 0, sd), 1, 0, k % 3 ? "stern" : "proud", 1.8, "march"); }
      walker(40, IMP_D, "impd", Fd(x0 + 0.4, 0, 0), 1, 0, "grin", 1.8, "march");
      card(out, "drum", 220, 220, drum, near(Fd(x0 + 0.4, 0, 0), 0.75, 0.25, 0.2), 0.36, 0.36);
      walker(41, GENERAL, "gen", Fd(x0 - 0.6, 0, -1.6), 1, 0, "proud", 1.8, "march");
      flagAt("imp", Fd(x0 - 1.24, 3.6, 0.62), 1.5, "-x", 1.5);
      card(out, "pole", 40, 400, (p) => p.stroke([[20, 0], [20, 400]], 12, "#6a4428"), Fd(x0 - 1.24, 1.9, 0.62), 0.05, 3.4);
      for (let k = 0; k < 4; k++) { const a = ((t * 1.6 + k / 4) % 1); card(out, `dust${Math.floor(a * 6)}`, 300, 300, (p) => fxPuff(p, a), Fd(x0 - 2 - k * 2.4 - a, 0.2 + 0.3 * a, -0.4 + 0.6 * (k % 2)), 0.6 + a, 0.6 + a, { soft: true }); }
      break;
    }
    case 13: {
      // the Dutch army pours out of the fort gate and forms a line; an officer with an orange sash points
      flagAt("nl", Rv(72, 11.6, -32), 2.6, "x", 1.0);
      for (let k = 0; k < 14; k++) { const d = (t - 36.1 - 0.13 * k) * 2.2, row = Math.floor(k / 7), col2 = k % 7;
        if (d < 0) continue;
        const fx = 63 - Math.min(d, 2.5 + row * 1.4), fz = -30 + (d > 2.5 + row * 1.4 ? (col2 - 3) * 1.15 * clamp01((d - 2.5 - row * 1.4) / 2.5) : 0);
        walker(50 + k, DUTCH, "du", Rv(fx, 0, fz), -1, 0, k % 4 ? "stern" : "proud", 1.8, "march"); }
      P({ i: 70, o: DCAPT, key: "dc", at: Rv(57.4, 0, -33.2), fo: stand(ex<Expr>(t, [0, "stern"], [TT.T_ARMY, "proud"]), { prop: "point" }) });
      P({ i: 71, o: IMP_D, key: "dud", at: Rv(57.8, 0, -27.0), fo: stand("grin") });
      card(out, "drum", 220, 220, drum, near(Rv(57.8, 0, -27.0), 0.75, 0.25, 0.2), 0.36, 0.36);
      break;
    }
    case 14: {
      // France steps in: a diplomat in powder blue walks down between the two lines and spreads his hands: calm down
      for (let k = 0; k < 8; k++) { profile(80 + k, IMP, "imp", Fd(-0.5 + k * 1.3, 0, -3.6), 0, 1, k % 3 ? "stern" : "angry"); profile(90 + k, DUTCH, "du", Fd(-0.2 + k * 1.3, 0, 3.6), 0, -1, k % 3 ? "stern" : "angry"); }
      veh("cannon", "#b08a3a", Fd(8.6, 0, -4.4), 0); veh("cannon", "#8a8a90", Fd(8.6, 0, 4.4), Math.PI);
      flagAt("imp", Fd(10.6, 3.4, -3.8), 1.4, "x"); flagAt("nl", Fd(10.6, 3.4, 3.8), 1.4, "x", 1.3, 0.5);
      for (const z of [-3.8, 3.8]) card(out, "pole", 40, 400, (p) => p.stroke([[20, 0], [20, 400]], 12, "#6a4428"), Fd(10.6, 1.7, z), 0.05, 3.4);
      const x = 8 - 3 * clamp01((t - 38.3) / 1.6), calm = t > TT.T_CALM + 0.4;
      if (!calm) walker(99, FRENCH, "fr", Fd(x, 0, 0), -1, 0, "smile", 1.8);
      else P({ i: 99, o: FRENCH, key: "fr", at: Fd(x, 0, 0), fo: stand(ex<Expr>(t, [0, "smile"], [39.9, "smile_closed"]), { prop: "hug", tilt: 0.04 * Math.sin(t * 4) }) });
      break;
    }
    case 15: {
      // golden: nobody fights. A bird nests in the imperial cannon; soldiers sit, yawn and sleep on both sides
      veh("cannon", "#b08a3a", Fd(0, 0, -3.2), 0);
      card(out, "nest", 240, 140, nest, Fd(0, 1.06, -1.92), 0.34, 0.2);
      const land = clamp01((t - TT.T_NEVER + 0.6) / 0.6), bx2: V3 = [Fd(0, 0, 0)[0] + 1.5 * (1 - land), 1.2 + 1.2 * (1 - land), Fd(0, 0, -1.9)[2]];
      card(out, `bird${land < 1 ? PH(t, 4, 2) : 0}`, 200, 160, bird(land < 1 ? PH(t, 4, 2) : 0), bx2, 0.24, 0.19);
      P({ i: 80, o: IMP_U, key: "impu", at: Fd(1.8, 0, -3.0), fo: sit(ex<Expr>(t, [0, "tired"], [TT.T_NEVER, "yawn"], [43.0, "tired"])) });
      P({ i: 81, o: IMP_U, key: "impu", at: Fd(-1.6, 0, -2.6), fo: sit("sleep") });
      if (t > 41.6) card(out, `zz${PH(t, 1, 3)}`, 300, 300, (p) => { p.g.fillStyle = "#f4f0e4"; p.g.font = "bold 120px sans-serif"; p.g.fillText("z", 60, 200 - 60 * PH(t, 1, 3)); p.g.font = "bold 80px sans-serif"; p.g.fillText("z", 160, 120 - 40 * PH(t, 1, 3)); }, Fd(-1.4, 1.9, -2.5), 0.4, 0.4);
      for (let k = 0; k < 5; k++) P({ i: 82 + k, o: k % 2 ? DUTCH_U : DUTCH, key: k % 2 ? "duu" : "du", at: Fd(-2.4 + k * 1.4, 0, 3.6), fo: k % 2 ? sit(k === 3 ? "sleep" : "tired") : stand(ex<Expr>(t, [0, "tired"], [TT.T_BATTLE + 0.2 * k, "yawn"])) });
      flagAt("nl", Fd(3.6, 3.0, 3.8), 1.2, "x", 0.6);
      break;
    }
    case 16: {
      // Fontainebleau: France in the middle, the two envoys sign; the quill scratches the second signature
      P({ i: 100, o: FRENCH, key: "fr", at: Ha(0, 0, 1.35), fo: stand(ex<Expr>(t, [0, "smile"], [TT.T_TREATY, "proud"]), { prop: "hug" }) });
      P({ i: 101, o: IENVOY, key: "ien", at: Ha(-1.7, 0, 1.3), fo: stand(ex<Expr>(t, [0, "neutral"], [TT.T_SIGNED, "smile"])) });
      P({ i: 102, o: DENVOY, key: "den", at: Ha(1.7, 0, 1.3), fo: stand(ex<Expr>(t, [0, "stern"], [TT.T_SIGNED + 0.3, "smile_closed"]), { prop: "point", tilt: 0.05 }) });
      const k = clamp01((t - TT.T_SIGNED) / 1.2);
      card(out, `tr${Math.round(k * 12)}`, 600, 430, treaty(k), Ha(0.45, 0.815, 0.0), 0.62, 0.44, { flat: true, rot: Math.PI });
      const qx = 0.45 + 0.31 - (0.04 + 0.2 * k) * 0.62 / 0.6 * 1.0, qz = -0.12 + 0.02 * Math.sin(t * 20);
      card(out, "quill", 80, 360, quill, Ha(qx - 0.14, 0.89, qz + 0.06), 0.07, 0.3, { rot: -1.25 });
      card(out, "ink", 120, 120, (p) => { p.ell(60, 70, 44, 40, "#1e1e2a", 6); p.ell(60, 40, 30, 10, "#3a3a4a", 4); }, Ha(1.0, 0.86, -0.15), 0.1, 0.1);
      break;
    }
    case 17: {
      // high over the boom: the river stays shut; Antwerp's ships wait; the warship stands guard
      veh("merchant", "#3a6a4a", Rv(40, WY, -8), Math.PI / 2 + 0.06); veh("merchant", "#8a3a3a", Rv(36, WY, 9.5), Math.PI / 2 - 0.04); veh("merchant", "#3a4a7a", Rv(30, WY, 3), Math.PI / 2);
      dolfijn();
      P({ i: 6, o: DUTCH, key: "dg", at: Rv(66.3, 0.14, 2.4), fo: stand("proud") });
      flagAt("nl", Rv(72, 11.6, -32), 2.6, "x", 1.0);
      gulls(58, 10, 4, 4, 9);
      break;
    }
    case 18: {
      // the Dutch envoy slides a chest of gold across the table to the emperor's man; France smiles
      const k = smooth((t - 48.9) / 1.0), at: V3 = Ha(1.0 - 1.9 * k, 0.8, 0.1);
      veh("chest", "#6a3a20", at, 0, { s: 0.8 });
      P({ i: 101, o: IENVOY, key: "ien", at: Ha(-0.95, 0, 1.1), fo: stand(ex<Expr>(t, [0, "neutral"], [TT.T_PAID + 0.2, "grin"]), { prop: t > TT.T_PAID + 0.3 ? "hug" : null }) });
      P({ i: 102, o: DENVOY, key: "den", at: Ha(1.1, 0, 1.0), fo: stand(ex<Expr>(t, [0, "stern"], [TT.T_PAID, "nervous"], [TT.T_DROP, "sad"]), { prop: t < 49.9 ? "point" : null, tilt: -0.08 * (1 - k) }) });
      P({ i: 100, o: FRENCH, key: "fr", at: Ha(0.52, 0, 1.75), fo: stand("smile_closed") });
      if (t > TT.T_PAID + 0.2) for (let j = 0; j < 3; j++) { const a = ((t * 1.2 + j / 3) % 1); card(out, `cs${Math.floor(a * 6)}`, 300, 300, (p) => fxStars(p, a), [at[0] + 0.2 * (j - 1), 1.2 + 0.2 * a, at[2]], 0.22, 0.22); }
      break;
    }
    case 19: {
      // night: both camps sit by their fires; nobody wants a fight. Across the meadow a Dutch soldier waves; an imperial one waves back
      for (const [x, z] of [[-1.6, -4.4], [3.2, -4.8], [-2.0, 4.6], [2.6, 4.8]] as const) { veh("fire", "#000", Fd(x, 0, z), 0); card(out, `fl${PH(t + x, 3, 6)}`, 200, 300, flame(PH(t + x, 3, 6)), Fd(x, 0.42, z), 0.5, 0.75); }
      for (const [x, z] of [[3, -9], [6, -9.5], [9, -9], [-3, 9], [1, 9.4], [5, 9]] as const) veh("tent", z < 0 ? "#f0ece0" : "#d8dce8", Fd(x, 0, z), 0.2 * Math.sin(x));
      P({ i: 120, o: IMP_U, key: "impu", at: Fd(-2.5, 0, -4.0), fo: sit(ex<Expr>(t, [0, "tired"], [TT.T_NOBODY, "smile"]), { wave: t > TT.T_NOBODY + 0.3 ? q(0.5 + 0.5 * Math.sin(t * 8), 4) : undefined }) });
      P({ i: 121, o: IMP_U, key: "impu", at: Fd(-0.7, 0, -4.2), fo: sit("sleep") });
      P({ i: 122, o: IMP, key: "imp", at: Fd(-1.4, 0, -5.6), fo: sit("tired", { prop: "cup" }) });
      P({ i: 123, o: DUTCH_U, key: "duu", at: Fd(-1.2, 0, 4.2), fo: stand(ex<Expr>(t, [0, "tired"], [TT.T_HOW + 0.4, "smile"]), { wave: t > TT.T_HOW + 0.4 ? q(0.5 + 0.5 * Math.sin(t * 8), 4) : undefined }) });
      P({ i: 124, o: DUTCH_U, key: "duu", at: Fd(2.0, 0, 4.0), fo: sit("yawn") });
      P({ i: 125, o: DUTCH, key: "du", at: Fd(3.6, 0, 4.4), fo: sit("sleep") });
      break;
    }
    case 20: {
      // by candle: Joseph looks into a hand mirror, gloomy, then puts on his proudest face: saving face
      const at: V3 = Pa(4.6, 0, 4.75);
      P({ i: 1, o: JOSEPH, key: "jo", at, fo: stand(ex<Expr>(t, [0, "sad"], [TT.T_SAVING - 0.35, "nervous"], [TT.T_FACE - 0.05, "proud"]), { prop: "mirrorUp", headTilt: t < TT.T_FACE ? 0.05 : -0.04 }) });
      if (t > TT.T_FACE && t < TT.T_FACE + 0.8) card(out, `spk${Math.round((t - TT.T_FACE) * 10)}`, 300, 300, sparkle((t - TT.T_FACE) / 0.8), near(at, 2.2, -0.25, 0.25), 0.3, 0.3);
      break;
    }
    case 21: {
      // golden: the envoys leave by opposite doors, both carrying a "win": a money bag and the rolled river map
      const k = clamp01((t - 56.0) / 2.6);
      walker(101, IENVOY, "ien", Ha(-0.9 - 3.4 * k, 0, 2.25 + 0.2 * k), -1, 0, ex<Expr>(t, [0, "grin"], [TT.T_WIN, "laugh"]), 1.6);
      walker(102, DENVOY, "den", Ha(0.9 + 4.8 * k, 0, 2.3 - 0.3 * k), 1, 0, ex<Expr>(t, [0, "grin"], [TT.T_WIN + 0.1, "laugh"]), 1.6);
      P({ i: 100, o: FRENCH, key: "fr", at: Ha(0, 0, 2.6), fo: stand("proud", { prop: "hug" }) });
      card(out, "bag", 300, 300, (p) => { p.ell(150, 190, 110, 100, "#c8b07a", 8); p.poly([[110, 80], [190, 80], [210, 40], [90, 40]], "#c8b07a", 7); p.g.fillStyle = "#8a6a1a"; p.g.font = "bold 110px serif"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.fillText("ƒ", 150, 200); }, Ha(-0.9 - 3.4 * k - 0.1, 0.95, 2.25 + 0.2 * k + 0.3), 0.4, 0.4);
      card(out, "roll", 300, 120, (p) => { p.poly([[10, 30], [290, 30], [290, 90], [10, 90]], "#f2e6c4", 6); p.ell(14, 60, 12, 30, "#e0d0a8", 4); p.ell(286, 60, 12, 30, "#e0d0a8", 4); p.stroke([[150, 30], [150, 90]], 8, "#c8282a"); }, Ha(0.9 + 4.8 * k + 0.25, 1.0, 2.1 - 0.3 * k), 0.5, 0.2);
      break;
    }
    case 22: {
      // candle-lit: Joseph kneels by his chest of gold and bites a coin
      veh("chest", "#6a3a20", Pa(-3.2, 0, 0.9), 0.35);
      const at: V3 = Pa(-3.7, 0, 1.6);
      P({ i: 1, o: JOSEPH, key: "jo", at, fo: stand(ex<Expr>(t, [0, "grin"], [TT.T_MONEY, "laugh"]), { prop: "coinUp", headTilt: 0.05 }) });
      for (let j = 0; j < 3; j++) { const a = ((t * 1.1 + j / 3) % 1); card(out, `cs${Math.floor(a * 6)}`, 300, 300, (p) => fxStars(p, a), Pa(-3.2 + 0.25 * (j - 1), 0.6 + 0.3 * a, 0.75), 0.22, 0.22); }
      for (const [x, z] of [[-2.4, 0.3], [-4.4, 0.6]] as const) card(out, "cndl", 120, 320, candle, Pa(x, 0.0, z), 0.12, 0.33);
      break;
    }
    case 23: {
      // close: the Dutch guard snaps the big padlock shut on the boom chain and grins
      const k = clamp01((t - TT.T_SHUT + 0.15) / 0.15);
      card(out, `lock${Math.round(k * 4)}`, 240, 300, padlock(k), Rv(65.82, 1.22, 4.0), 0.26, 0.32, { yaw: -Math.PI / 2 });
      P({ i: 6, o: DUTCH_U, key: "duu", at: Rv(66.5, 0.14, 3.15), fo: stand(ex<Expr>(t, [0, "smile"], [TT.T_SHUT, "grin"]), { prop: "point", tilt: -0.06 }) });
      if (t > TT.T_SHUT && t < TT.T_SHUT + 0.4) card(out, `lk${Math.round((t - TT.T_SHUT) * 30)}`, 500, 500, (p) => fxBurst(p, clamp01((t - TT.T_SHUT) / 0.4), "#fff3b0", 8, 30, 200), Rv(65.75, 1.3, 4.0), 0.6, 0.6);
      flagAt("nl", Rv(66.0, 3.2, 1.6), 1.0, "x", 1.0);
      card(out, "pole", 40, 400, (p) => p.stroke([[20, 0], [20, 400]], 12, "#6a4428"), Rv(66.0, 1.7, 1.6), 0.05, 3.2);
      break;
    }
    case 24: {
      // finale at sunset: the dented kettle on Le Louis' deck, a last wisp of steam, the cook with his cap off
      louis(false);
      const k = kettleAt(24, t);
      kettle(true, k, -2.27, 0.12);
      { const j = ((t * 0.4) % 1); card(out, `stm${Math.floor(j * 8)}`, 200, 300, steam(j), [k[0], k[1] + 0.72 + 0.35 * j, k[2]], 0.2, 0.3, { soft: true }); }
      card(out, "drip", 120, 160, (p) => p.ell(60, 60 + 60 * ((t * 0.8) % 1), 16, 22, "#d4782e", 4), [k[0] - 0.1, k[1] + 0.42 - 0.2 * ((t * 0.8) % 1), k[2] + 0.2], 0.05, 0.07);
      P({ i: 4, o: { ...COOK, hat: "hair", hair: "#5a3a22" }, key: "cookh", at: LL(24, t, 0.9, 1.4, -5.6), fo: stand(ex<Expr>(t, [0, "sad"], [TT.T_SOUP2 - 0.4, "teary"]), { headTilt: 0.08 }), grab: [near(LL(24, t, 0.9, 1.4, -5.6), 1.02, -0.17, 0.1), near(LL(24, t, 0.9, 1.4, -5.6), 1.02, 0.17, 0.1)] });
      card(out, "cookcap", 300, 220, (p) => { p.ell(150, 140, 120, 60, "#f8f6ee", 8); p.ell(150, 90, 90, 70, "#f8f6ee", 8); }, near(LL(24, t, 0.9, 1.4, -5.6), 1.05, 0, 0.3), 0.36, 0.26);
      card(out, "puddle", 300, 200, (p) => { p.ell(150, 100, 140, 70, "#c8702a", 0); p.ell(110, 90, 30, 16, "#f08a2a", 0); p.ell(200, 110, 18, 18, "#6ab040", 0); }, [k[0] + 0.1, WY + 1.43, k[2] + 0.45], 0.9, 0.55, { flat: true });
      break;
    }
  }
  void bodySide; void CARD_K; void lerp; void mix; void label; void stampMark; void thought; void TT; void DOLF; void ladleAt;
  return out;
};
export { FPS };
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
