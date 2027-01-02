// "The Arrow Stork" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, h, OFFICE, DMZ, LAB, NEST, Dz, storkPath, T_NECK, T_MYSTERY, T_VANISH, T_GUESSED, T_HID, T_TURNED, T_OTHER, T_UNDER, T_MOON, T_SHOT, T_STUCK, T_GERMAN, T_AFRICA, T_SURVIVED, T_PHYS, T_BEAT, T_ROSTOCK, T_PFEIL, T_WARNING } from "./story";
import { NOINK } from "./ink";
import { trousers, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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

export type Kind = "boat" | "sub" | "lander" | "heli" | "b52" | "truck" | "carrier";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** our lead villager: the farmer in a green cap with a big moustache */
const FARMER: Outfit = { cut: "vest", jacket: "#8a5a2a", pants: "#3a4a5a", boots: "#3a2a1a", hat: "cap", cap: "#3a6a3a", skin: SK[0], moustache: "#6a4a2a", belt: "#3a2a1a" };
const VILLAGER = (v: number): Outfit => v % 2 ? { jacket: ["#c8783a", "#5a7a9a", "#8a5a7a"][v % 3], dress: ["#a84a3a", "#4a6a8a", "#6a8a4a"][v % 3], pants: "#3a3a3a", boots: "#3a2a20", hat: "bonnet", skin: SK[v % 4] }
  : { jacket: ["#6a8a4a", "#7a3a3a", "#4a5a7a"][v % 3], pants: "#4a3a2a", boots: "#3a2a20", hat: v % 4 ? "hair" : "cap", cap: "#5a4a3a", hair: ["#3a2a1a", "#8a6a3a"][v % 2], skin: SK[(v + 1) % 4], moustache: v % 3 === 0 ? "#4a3020" : undefined };
const HUNTER: Outfit = { cut: "coat", jacket: "#3a5a3a", pants: "#5a4a3a", boots: "#2a2020", hat: "tophat", skin: SK[1], moustache: "#3a2a1a", belt: "#6a4a2a", rifle: true };
const ARISTOTLE: Outfit = { cut: "plain", jacket: "#f4f0e6", dress: "#f4f0e6", pants: "#f4f0e6", boots: "#8a6a4a", hat: "hair", hair: "#d8d4cc", skin: SK[1], moustache: "#d8d4cc", sash: "#3a5a8a" };
const FISHER: Outfit = { cut: "sweater", jacket: "#3a5a7a", pants: "#4a4a3a", boots: "#2a2020", hat: "cap", cap: "#2a3a4a", skin: SK[2], moustache: "#5a4a3a" };
const SCHOLAR: Outfit = { cut: "frock", jacket: "#7a2a3a", pants: "#2a2a2a", boots: "#1a1a1a", hat: "long", hair: "#ece8e0", skin: SK[0], buttons: "#e8c45a" };
const PROF: Outfit = { cut: "coat", jacket: "#2a2a34", pants: "#2a2a34", boots: "#141418", hat: "hair", hair: "#b8b4ac", skin: SK[0], moustache: "#b8b4ac", buttons: "#c8a040" };
const VISITOR = (v: number): Outfit => v === 2 ? { cut: "tee", jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", skin: SK[1], build: "kid" }
  : { cut: v ? "tee" : "shirt", jacket: ["#4a7ac8", "#c84a6a"][v % 2], pants: ["#3a3a46", "#2a3a5a"][v % 2], boots: "#2a2a2a", hat: v ? "long" : "hair", hair: ["#3a2a1a", "#6a3a1a"][v % 2], skin: SK[(v + 2) % 4] };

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
const sit = (expr: Expr, tilt = 0): FrontOpts => ({ mode: "sit", expr, tilt });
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
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px, INKC, "sans-serif", 330);
};
const sign = (t1: string, t2: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, t2 ? 115 : 165, 84, INKC, "sans-serif", 700); if (t2) label(p, t2, 400, 225, 62, "#5a3a20", "sans-serif", 700); };
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px, INKC, "sans-serif", 380);
};
const thought = (draw: (p: Pen) => void) => (p: Pen) => {
  p.ell(250, 160, 220, 140, "#ffffff", 10); p.ell(110, 320, 30, 24, "#ffffff", 8); p.ell(70, 360, 16, 13, "#ffffff", 6);
  p.g.save(); p.g.translate(120, 50); p.g.scale(0.52, 0.52); draw(p); p.g.restore();
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 96, "#3a2410", "sans-serif", 820); label(p, text2, 500, 285, 96, "#3a2410", "sans-serif", 820);
};
const question = (p: Pen) => { p.ell(150, 150, 120, 120, "#ffe27a", 10); label(p, "?", 150, 160, 190); };
const stars = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const a = k * 0.7 + i * 2.1, x = 150 + 90 * Math.cos(a), y = 100 + 30 * Math.sin(a); p.poly([[x, y - 26], [x + 8, y - 8], [x + 26, y], [x + 8, y + 8], [x, y + 26], [x - 8, y + 8], [x - 26, y], [x - 8, y - 8]], "#ffe27a", 5); } };
const puff = (k: number) => (p: Pen) => { for (let i = 0; i < 4; i++) p.ell(50 + i * 34, 80 - 20 * ((i + k) % 2), 36 + 6 * ((i + k) % 3), 30, "#e8e4dc", 6); };
const arrowDown = (p: Pen) => p.poly([[70, 20], [130, 20], [130, 120], [180, 120], [100, 200], [20, 120], [70, 120]], "#ffe27a", 10);


// ---- props drawn as cards (text only where it lives on a real object) ----
const cap2 = (c: string) => (p: Pen) => { p.ell(150, 120, 110, 50, c, 9, 180, 360); p.poly([[40, 120], [260, 120], [300, 140], [20, 140]], c, 9); };
// ---- birds and props drawn as cards (text only where it lives on a real object) ----
const RED = "#e0502a";
/** a white stork, side view facing right, 700 x 500. pose: stand | fly0 (wings up) | fly1 (wings down); spear through the neck */
const stork = (pose: "stand" | "fly0" | "fly1", spear: boolean, flip = false, alarm = false) => (p: Pen) => {
  const g = p.g; g.save(); if (flip) { g.translate(700, 0); g.scale(-1, 1); }
  if (pose === "stand") {
    p.stroke([[310, 300], [300, 470]], 10, RED); p.stroke([[350, 300], [362, 470]], 10, RED); p.stroke([[300, 470], [270, 478]], 8, RED); p.stroke([[362, 470], [392, 478]], 8, RED);
    p.poly([[150, 250], [190, 230], [200, 290], [150, 300]], "#2a2a2e", 7);
    p.ell(300, 260, 140, 72, "#fbfaf4", 8);
    p.poly([[190, 250], [380, 236], [420, 290], [230, 318]], "#2a2a2e", 7); p.poly([[200, 250], [370, 240], [380, 262], [210, 272]], "#fbfaf4", 0);
    p.stroke([[400, 236], [455, 190], [500, 140]], 54, "#241726"); p.stroke([[400, 236], [455, 190], [500, 140]], 40, "#fbfaf4");
    p.ell(515, 125, 36, 32, "#fbfaf4", 7); p.ell(527, alarm ? 116 : 118, alarm ? 9 : 6, alarm ? 9 : 6, "#241726", 0);
    p.poly([[540, 112], [688, 150], [545, 142]], RED, 6);
    if (spear) { p.stroke([[330, 30], [640, 350]], 16, "#241726"); p.stroke([[330, 30], [640, 350]], 9, "#8a5a30"); p.poly([[640, 350], [668, 360], [676, 392], [650, 380]], "#7a7a84", 5); }
  } else {
    const up = pose === "fly0";
    p.stroke([[190, 270], [40, 300]], 9, RED); p.stroke([[190, 282], [44, 318]], 9, RED);
    if (!up) p.poly([[250, 270], [430, 270], [380, 470], [230, 450]], "#fbfaf4", 7);
    p.ell(300, 260, 140, 58, "#fbfaf4", 8);
    p.poly(up ? [[240, 240], [430, 240], [350, 40], [200, 30]] : [[250, 280], [430, 280], [380, 470], [230, 450]], "#fbfaf4", 7);
    p.poly(up ? [[200, 30], [350, 40], [330, 90], [210, 80]] : [[230, 450], [380, 470], [370, 420], [240, 405]], "#2a2a2e", 6);
    p.poly([[150, 245], [175, 240], [175, 280], [150, 285]], "#2a2a2e", 6);
    p.stroke([[420, 250], [552, 232]], 46, "#241726"); p.stroke([[420, 250], [552, 232]], 34, "#fbfaf4");
    p.ell(572, 228, 32, 28, "#fbfaf4", 7); p.ell(582, 222, 6, 6, "#241726", 0);
    p.poly([[595, 218], [698, 236], [596, 240]], RED, 6);
    if (spear) { p.stroke([[380, 70], [600, 430]], 16, "#241726"); p.stroke([[380, 70], [600, 430]], 9, "#8a5a30"); p.poly([[600, 430], [624, 444], [628, 478], [604, 462]], "#7a7a84", 5); }
  }
  g.restore();
};
/** a small songbird, 240 x 200: swallow (navy, forked tail) or a round bird of colour c (breast b); asleep = shut eyes */
const songbird = (kind: "swallow" | "round", c: string, b: string, asleep = false) => (p: Pen) => {
  if (kind === "swallow") { p.poly([[40, 100], [10, 70], [30, 110], [10, 140], [60, 115]], "#1f2a4a", 5); p.ell(120, 100, 70, 36, "#1f2a4a", 6); p.ell(130, 115, 50, 18, "#f4f0e6", 0); p.poly([[90, 95], [160, 60], [150, 100]], "#2a3a6a", 5); p.ell(185, 88, 26, 24, "#1f2a4a", 6); p.ell(190, 100, 14, 8, "#c8503a", 0); }
  else { p.poly([[50, 110], [10, 90], [20, 130]], c, 5); p.ell(120, 110, 72, 60, c, 6); p.ell(140, 128, 44, 38, b, 0); p.ell(170, 76, 34, 32, c, 6); p.poly([[198, 72], [228, 80], [198, 88]], "#e8b03a", 4); }
  const ex2 = kind === "swallow" ? 195 : 178, ey = kind === "swallow" ? 82 : 70;
  if (asleep) p.stroke([[ex2 - 7, ey], [ex2 + 7, ey]], 4); else p.ell(ex2, ey, 5, 5, "#241726", 0);
};
/** a flock in V formation, 600 x 300 */
const flock = (k: number) => (p: Pen) => { for (let i = 0; i < 9; i++) { const sx = i % 2 ? 1 : -1, j = Math.ceil(i / 2), x = 300 + sx * j * 60, y = 80 + j * 40, w = 26 + 6 * ((k + i) % 2); p.stroke([[x - w, y - (k + i) % 2 * 10], [x, y + 8], [x + w, y - (k + i) % 2 * 10]], 7, "#241726"); } };
/** the fishing net hauled from the stream, swallows asleep in it, 500 x 420 */
const net = (p: Pen) => {
  p.poly([[40, 60], [460, 60], [400, 380], [100, 380]], null, 0);
  for (let i = 0; i < 6; i++) { p.stroke([[40 + i * 84, 60], [100 + i * 60, 380]], 4, "#8a7a5a"); p.stroke([[40 + i * 8, 60 + i * 64], [460 - i * 12, 60 + i * 64]], 4, "#8a7a5a"); }
  p.stroke([[40, 60], [460, 60]], 10, "#6a4a2a");
  for (const [x, y] of [[150, 180], [280, 200], [200, 290], [330, 300]] as const) { p.g.save(); p.g.translate(x - 90, y - 60); p.g.scale(0.75, 0.75); songbird("swallow", "", "", true)(p); p.g.restore(); }
  label(p, "z", 400, 150, 60, "#f4f0e6"); label(p, "z", 430, 110, 44, "#f4f0e6");
};
/** a brass telescope, 420 x 120 */
const telescope = (p: Pen) => { p.poly([[20, 70], [300, 40], [300, 90], [20, 90]], "#c8a040", 7); p.poly([[300, 30], [410, 18], [410, 100], [300, 96]], "#a8843a", 7); p.ell(410, 59, 10, 40, "#5a7a9a", 4); };
/** a musket shot: flash + smoke, 300 x 220 */
const muzzle = (k: number) => (p: Pen) => { p.poly([[40, 110], [110, 60], [100, 100], [170, 110], [100, 120], [110, 160]], "#ffe27a", 6); for (let i = 0; i < 4; i++) p.ell(160 + i * 30, 110 - 10 * ((i + k) % 2), 40 + 6 * i, 34, "#e8e4dc", 6); };
/** a thrown spear in flight, 700 x 80 (pointing right) */
const spearFly = (p: Pen) => { p.stroke([[20, 40], [600, 40]], 16, "#241726"); p.stroke([[20, 40], [600, 40]], 9, "#8a5a30"); p.poly([[600, 22], [690, 40], [600, 58]], "#7a7a84", 6); };
/** a thought bubble holding a little picture */
const thoughtPic = (draw: (p: Pen) => void) => (p: Pen) => { p.ell(300, 220, 270, 190, "#ffffff", 10); p.ell(110, 450, 34, 24, "#ffffff", 7); p.ell(60, 510, 18, 14, "#ffffff", 6); p.g.save(); p.g.translate(160, 110); p.g.scale(1.1, 1.1); draw(p); p.g.restore(); };
/** a hollow tree with a bird tucked inside (for the bubble), 260 x 220 */
const hollow = (p: Pen) => { p.poly([[70, 220], [190, 220], [175, 0], [85, 0]], "#7a5a3a", 7); p.ell(130, 110, 45, 55, "#2a1a12", 5); p.g.save(); p.g.translate(82, 75); p.g.scale(0.42, 0.42); songbird("round", "#8a6a4a", "#d8c8a8", true)(p); p.g.restore(); };
/** a magnifying glass, 260 x 260 */
const magnifier = (p: Pen) => { p.stroke([[170, 170], [250, 250]], 26, "#5a3a22"); p.ell(110, 110, 90, 90, "#dff0ff", 12); p.ell(80, 80, 20, 12, "#ffffff", 0); };
/** the balance: a pile of books (the guesses) against one spear; tip -1..1 (+ = spear side down); books gone after the topple */
const scale2 = (tip: number, booksOn: boolean) => (p: Pen) => {
  p.poly([[380, 680], [420, 680], [415, 160], [385, 160]], "#c8a040", 7); p.poly([[300, 690], [500, 690], [480, 650], [320, 650]], "#a8843a", 7);
  const a = 0.32 * tip, cx = 400, cy = 160, L = 300, lx = cx - L * Math.cos(a), ly = cy - L * Math.sin(a), rx = cx + L * Math.cos(a), ry = cy + L * Math.sin(a);
  p.stroke([[lx, ly], [rx, ry]], 16, "#241726"); p.stroke([[lx, ly], [rx, ry]], 9, "#c8a040"); p.ell(cx, cy, 16, 16, "#c8a040", 5);
  for (const [x, y, right] of [[lx, ly, false], [rx, ry, true]] as const) {
    p.stroke([[x, y], [x - 70, y + 170]], 4, "#5a4a3a"); p.stroke([[x, y], [x + 70, y + 170]], 4, "#5a4a3a"); p.poly([[x - 95, y + 170], [x + 95, y + 170], [x + 70, y + 195], [x - 70, y + 195]], "#c8a040", 6);
    if (right) { p.stroke([[x - 110, y + 160], [x + 120, y + 150]], 14, "#241726"); p.stroke([[x - 110, y + 160], [x + 120, y + 150]], 8, "#8a5a30"); p.poly([[x + 120, y + 140], [x + 160, y + 150], [x + 120, y + 162]], "#7a7a84", 4); }
    else if (booksOn) for (let i = 0; i < 6; i++) { const bw = 150 - (i % 3) * 18, by = y + 170 - (i + 1) * 30; p.poly([[x - bw / 2 + (i % 2) * 8, by], [x + bw / 2 + (i % 2) * 8, by], [x + bw / 2 + (i % 2) * 8, by + 28], [x - bw / 2 + (i % 2) * 8, by + 28]], ["#8a2a2a", "#2a4a6a", "#5a6a2a", "#a8843a", "#5a3a6a", "#2a6a5a"][i], 5); }
  }
};
const dot = (p: Pen) => { p.ell(32, 32, 22, 22, "#bfe0ff", 5); };
const book = (c: string) => (p: Pen) => { p.poly([[10, 20], [190, 20], [190, 70], [10, 70]], c, 6); p.stroke([[30, 45], [170, 45]], 4, "#f4e6c4"); };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
  const La = (x: number, y: number, z: number) => h(LAB, x, y, z);
  const Nz = (x: number, y: number, z: number): V3 => Dz(NEST[0] + x, NEST[1] + y, NEST[2] + z);
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const dust = (key: string, at: V3, t0: number, life = 0.6, sz = 1) => { const u = (t - t0) / life; if (u >= 0 && u < 1) card(out, `${key}${Math.floor(u * 3)}`, 200, 140, puff(Math.floor(u * 3)), [at[0], at[1] + 0.2 + 0.2 * u, at[2]], (0.6 + 0.5 * u) * sz, (0.42 + 0.35 * u) * sz, { soft: true }); };
  const fl = (n: number) => Math.floor(t * n);
  /** a stork card: pose by flap phase when flying; w = card width in metres */
  const st = (key: string, at: V3, flying: boolean, spear: boolean, w = 1.4, flip = false, rot = 0, alarm = false) => { const pose = flying ? (fl(5) % 2 ? "fly1" : "fly0") : "stand"; card(out, `${key}${pose}${spear}${flip}${alarm}`, 700, 500, stork(pose, spear, flip, alarm), at, w, w * 500 / 700, { rot }); };
  const near = (at: V3, up: number, side: number, fwd = 0.08): V3 => {
    const dx = cam.pos.x - at[0], dz = cam.pos.z - at[2], n = Math.hypot(dx, dz) || 1;
    return [at[0] + (dx / n) * fwd + cam.right.x * side, at[1] + up, at[2] + (dz / n) * fwd + cam.right.z * side];
  };
  switch (id) {
    case 1: {
      // the hook: the stork glides in over the roofs, spear through its neck
      st("sk", storkPath(t), true, true, 1.6);
      break;
    }
    case 2: {
      // it lands in the chimney nest; villagers stare and point up
      const land = smooth((t - 5.0) / 0.8);
      st("sk", t < 5.8 ? [lerp(storkPath(5.0)[0], Nz(0, 0, 0)[0], land), lerp(storkPath(5.0)[1], Nz(0, 0.75, 0)[1], land), lerp(storkPath(5.0)[2], Nz(0, 0, 0)[2], land)] : Nz(0, 0.85, 0), t < 5.8, true, 2.0);
      for (let i = 0; i < 4; i++) P({ i: 10 + i, o: i === 0 ? FARMER : VILLAGER(i), key: `v${i}`, at: Dz(-5.1 + 0.68 * i, 0, 4.8 + 0.5 * (i % 2)), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [5.6, "shock"], [T_MYSTERY, i % 2 ? "nervous" : "shock"]), prop: null }, grab: i % 2 ? undefined : [near(Dz(-5.1 + 0.68 * i, 0, 4.8), 2.0, i ? 0.42 : 0.3, 0.1)] });
      break;
    }
    case 3: {
      // autumn: storks lift off the nests and the flocks fly away into the sunset, then they're gone
      if (t < T_VANISH) for (let k = 0; k < 3; k++) { const u = (t - 8.3 - 0.4 * k) / 2.0; card(out, `fl${fl(4) % 2}`, 600, 300, flock(fl(4) % 2), Dz(-4 + 4 * k + 2 * u, 9 + 4 * u + k, 14 + 18 * u), 5 - 1.5 * u, 2.5 - 0.75 * u); }
      if (t >= T_VANISH && t < T_VANISH + 0.4) dust("van", Dz(2, 16, 46), T_VANISH, 0.4, 4);
      for (let k = 0; k < 6; k++) { const u = ((t * 0.4 + k * 0.17) % 1); card(out, `leaf${k % 2}`, 200, 140, puff(k % 3), Dz(-6 + 2.4 * k, 6 - 6 * u, -6 + 3 * k), 0.25, 0.16, { rot: 6 * u + k }); }
      break;
    }
    case 4: {
      // the farmer looks up at the empty nest, scratching his head; a question on 'guessed'
      P({ i: 10, o: FARMER, key: "farmer", at: Dz(-3.6, 0, 2.6), fo: { mode: "stand", expr: ex<Expr>(t, [0, "sad"], [12.2, "nervous"], [T_GUESSED, "dazed"]), prop: null, tilt: 0.06 * Math.sin(t * 3) }, grab: t >= 12.2 ? [near(Dz(-3.6, 0, 2.6), 1.95, 0.42, 0.1)] : undefined });
      P({ i: 11, o: VILLAGER(1), key: "v1", at: Dz(-3.0, 0, 4.9), fo: { mode: "stand", expr: ex<Expr>(t, [0, "sad"], [T_GUESSED, "nervous"]) } });
      icon("q", 300, 300, question, Dz(-3.5, 2.5, 2.7), T_GUESSED - 0.1, 0.5, 0.5);
      break;
    }
    case 5: {
      // Aristotle at his desk: writes; a bubble of a bird tucked in a tree on 'hid'; a bird that changes colour on 'turned into'
      P({ i: 20, o: ARISTOTLE, key: "ari", at: Of(0, 0.15, 4.35), fo: { mode: "sit", expr: ex<Expr>(t, [0, "neutral"], [T_HID, "smile"], [T_TURNED, "proud"]), prop: "handUp" } });
      icon(t >= T_TURNED - 0.1 ? "empt" : "hol", 640, 560, t >= T_TURNED - 0.1 ? thoughtPic(() => {}) : thoughtPic(hollow), Of(-0.32, 2.12, 3.6), T_HID - 0.1, 1.1, 0.96);
      if (t >= T_TURNED - 0.1) { const red = t >= T_OTHER - 0.15; card(out, red ? "robin" : "redstart", 240, 200, red ? songbird("round", "#8a6a4a", "#e8703a") : songbird("round", "#7a7a84", "#d8803a"), Of(-0.32, 2.22, 3.4), 0.55, 0.46); }
      dust("morph", Of(-0.32, 2.12, 3.35), T_OTHER - 0.2, 0.5, 1.0);
      break;
    }
    case 6: {
      // night at the stream: the fisherman hauls up a net full of sleeping swallows
      const u = smooth((t - 20.4) / 1.0);
      P({ i: 30, o: FISHER, key: "fish", at: Dz(4.8, 0.45, 18.0), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_UNDER, "shock"], [22.8, "grin"]), facing: -1 }, grab: [Dz(4.52, 0.95 + 0.7 * u, 17.6), Dz(4.22, 0.95 + 0.7 * u, 17.6)] });
      card(out, "net", 500, 420, net, Dz(4.18, 0.68 + 0.7 * u, 17.55), 0.9, 0.76);
      if (u > 0.5) for (let k = 0; k < 3; k++) { const v = ((t * 1.2 + k * 0.33) % 1); card(out, `drip`, 64, 64, dot, Dz(3.95 + 0.2 * k, 1.0 - 0.7 * v, 17.5), 0.06, 0.06); }
      break;
    }
    case 7: {
      // the English scholar points his telescope at the Moon; birds fly up toward it
      P({ i: 40, o: SCHOLAR, key: "sch", at: Dz(1.0, 0, 0.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "proud"], [T_MOON, "grin"]), facing: -1 }, grab: [near(Dz(1.0, 0, 0.4), 1.52, 0.3, 0.1), near(Dz(1.0, 0, 0.4), 1.78, 0.52, 0.1)] });
      card(out, "tele", 420, 120, telescope, near(Dz(1.0, 0, 0.4), 1.8 + 0.02 * Math.sin(t * 3), 0.46, 0.25), 0.9, 0.26, { rot: 0.85 });
      for (let k = 0; k < 3; k++) { const u = ((t - 23.8) / 3.4 + k * 0.2) % 1.2; card(out, `fl${fl(4) % 2}`, 600, 300, flock(fl(4) % 2), Dz(-1 - 9 * u - 2 * k, 6 + 22 * u + k, 10 + 60 * u), 4 - 2 * u, 2 - u); }
      break;
    }
    case 8: {
      // Klutz: the hunter aims up; bang on 'shot'; the stork drops
      const HU = Dz(0.4, 0, -5.6), rc = t >= T_SHOT ? 0.12 * Math.exp(-5 * (t - T_SHOT)) : 0;
      P({ i: 50, o: { ...HUNTER, rifle: false }, key: "hunA", at: HU, fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_SHOT, "shock"]), facing: -1 }, grab: [near(HU, 1.3 - rc, -0.1 + rc, 0.1), near(HU, 1.56 - rc, -0.42 + rc, 0.1)] });
      card(out, "musket", 700, 120, (p) => { p.poly([[10, 48], [420, 48], [470, 62], [560, 58], [690, 78], [680, 112], [540, 92], [440, 88], [10, 66]], "#7a4a2a", 7); p.stroke([[8, 46], [430, 46]], 14, "#3a3a44"); p.poly([[430, 34], [470, 26], [478, 50], [440, 54]], "#5c5c68", 5); }, near(HU, 1.52 - rc, -0.36 + rc, 0.25), 1.35, 0.23, { rot: -0.85 });
      const sp: V3 = t < T_SHOT ? Dz(-3 + 1.6 * (t - 27.2), 8.5, 4) : Dz(-3 + 1.6 * (T_SHOT - 27.2), 8.5 - 9 * Math.pow(clamp01((t - T_SHOT) / 0.9), 2), 4);
      if (sp[1] > 0.6) st("sk", sp, t < T_SHOT, true, 2.0, false, t < T_SHOT ? 0 : 3 * (t - T_SHOT));
      if (t >= T_SHOT && t < T_SHOT + 0.6) card(out, `mz${fl(10) % 2}`, 300, 220, muzzle(fl(10) % 2), near(HU, 2.3, -1.08, 0.3), 0.9, 0.66, { rot: 2.29 });
      for (let i = 0; i < 3; i++) P({ i: 11 + i, o: VILLAGER(i + 1), key: `v${i + 1}`, at: Dz(2.6 + 0.9 * i, 0, -3.4 + 0.5 * i), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_SHOT, "shock"]) } });
      break;
    }
    case 9: {
      // the stork in the grass with the spear; villagers lean in, shocked
      st("sk", Dz(0.1, 0.5, -3.2), false, true, 1.45, false, Math.PI + 0.14 + 0.03 * Math.sin(t * 2));
      for (let i = 0; i < 4; i++) P({ i: 10 + i, o: i === 0 ? FARMER : i === 3 ? HUNTER : VILLAGER(i), key: i === 0 ? "farmer" : i === 3 ? "hun" : `v${i}`, at: Dz(-0.87 + 0.58 * i, 0, -2.2 + 0.3 * (i % 2)), fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [T_STUCK, "shock"], [T_GERMAN, i % 2 ? "dazed" : "shock"]), tilt: 0.12 * (i % 2 ? 1 : -1), prop: i === 0 && t >= 31.3 ? "point" : null } });
      break;
    }
    case 10: {
      // Central Africa at sunset: a spear flies up out of the savanna at a passing stork
      const sx = -22.6 + 1.2 * (t - 33.67);
      st("sk", [sx + 4, 7.0 + 0.3 * Math.sin(t * 3), -14], true, t >= 34.75, 1.6);
      if (t >= 34.1 && t < 34.75) { const u = (t - 34.1) / 0.65; card(out, "spr", 700, 80, spearFly, [lerp(-16.5, sx + 4.2, u), lerp(1.2, 7.0, u), -13.8], 1.6, 0.18, { rot: 1.05 }); }
      break;
    }
    case 11: {
      // over the sea with the spear; then it lands on the beach rock and stands tall
      if (t < 39.6) { const x = -10 + 0.08 * (t * 30 - 1100); st("sk", [x, 14 + 0.3 * Math.sin(t * 2.4), 20], true, true, 1.7); }
      else { const u = smooth((t - 39.6) / 0.5); st("sk", [-1.5, lerp(3.0, 1.05, u), 4.4], u < 1, true, 1.25, true); card(out, "rock", 420, 260, (p) => { p.poly([[10, 250], [40, 130], [120, 50], [230, 30], [320, 60], [390, 150], [412, 250]], "#8a8478", 9); p.poly([[120, 62], [230, 42], [300, 70], [210, 100]], "#a8a294", 0); p.stroke([[250, 120], [230, 190]], 6); }, [-1.45, 0.3, 4.5], 1.3, 0.8); }
      if (t >= T_SURVIVED) card(out, `stars${fl(6) % 2}`, 300, 200, stars(fl(6) % 2), [-1.4, 2.35, 4.3], 0.9, 0.6);
      break;
    }
    case 12: {
      // the professor examines the stuffed stork on his desk with a magnifier; points at the spear on 'physical evidence'
      st("stuffed", Of(-0.2, 1.35, 3.15), false, true, 1.0);
      P({ i: 60, o: PROF, key: "prof", at: Of(0.62, 0, 3.95), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_PHYS, "proud"]), facing: -1 }, grab: t >= 41.3 ? [Of(0.24, 1.3, 3.0)] : undefined });
      icon("mag", 260, 260, (p) => { p.g.save(); p.g.translate(260, 0); p.g.scale(-1, 1); p.stroke([[170, 170], [250, 250]], 26, "#5a3a22"); p.ell(110, 110, 90, 90, "rgba(223,240,255,0.45)", 12); p.ell(80, 80, 20, 12, "#ffffff", 0); p.g.restore(); }, Of(0.07 + 0.02 * Math.sin(t * 2), 1.45, 3.0), 41.4, 0.4, 0.4);
      break;
    }
    case 13: {
      // the balance: a pile of books against one spear; it tips on 'beat' and the books fly off
      const tip = t < T_BEAT ? -0.6 : lerp(-0.6, 0.9, smooth((t - T_BEAT) / 0.35));
      card(out, `sc${Math.round(tip * 10)}${t < T_BEAT + 0.25}`, 800, 700, scale2(tip, t < T_BEAT + 0.25), Of(-0.6, 1.4, 3.2), 1.25, 1.09);
      if (t >= T_BEAT + 0.25) for (let i = 0; i < 6; i++) { const u = (t - T_BEAT - 0.25) / 1.0, x = -0.95 + 0.25 * (i - 2.5) * u * 3 - 0.3, y = 1.75 + 0.6 * Math.sin(Math.PI * Math.min(u, 1) * 0.6) - 1.4 * u * u; if (y > 0.9) card(out, `bk${i}`, 200, 90, book(["#8a2a2a", "#2a4a6a", "#5a6a2a", "#a8843a", "#5a3a6a", "#2a6a5a"][i]), Of(x, y, 3.15), 0.32, 0.14, { rot: (i % 2 ? 1 : -1) * 4 * u }); }
      break;
    }
    case 14: {
      // the museum: the stuffed stork in its case; visitors drift in, the kid points
      st("stuffed", La(-0.03, 1.565, 2.6), false, true, 0.95);
      for (let i = 0; i < 3; i++) { const u = clamp01((t - 49.2 - 0.5 * i) / 2.2), walk = u > 0 && u < 1; P({ i: 70 + i, o: VISITOR(i), key: `vis${i}`, at: La([-0.68, 0.66, -0.12][i] - 2.0 * (1 - u), 0, [1.5, 1.7, 1.2][i]), fo: walk ? { mode: "stroll", phase: q(((t * 1.6 + 0.3 * i) % 1), 30), expr: "smile" } : { mode: "stand", expr: ex<Expr>(t, [0, "smile"], [T_ROSTOCK, i === 2 ? "laugh" : "shock"]), prop: null }, grab: i === 2 && !walk && t >= 51.4 ? [near(La(-0.12, 0, 1.2), 1.3, 0.36, 0.1)] : undefined }); }
      break;
    }
    case 15: {
      // the plaque; then a live stork lands on the window sill, reads it, and leaves in a hurry
      st("stuffed", La(-0.03, 1.565, 2.6), false, true, 0.95);
      const land = smooth((t - 56.6) / 0.6), leave = clamp01((t - 61.2) / 2.4);
      if (t >= 56.0) { const pos: V3 = leave > 0 ? La(2.93 + 3 * leave, 2.0 + 2.5 * leave, 5.65) : La(lerp(5.0, 2.93, land), lerp(3.6, 2.0, land), 5.65); st("live", pos, land < 1 || leave > 0, false, 0.75, true, 0, t >= T_WARNING - 0.1); }
      void T_PFEIL;
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void sign; void stampMark; void arrowDown; void wordBurst; void bubble; void scroll; void thought; void T_NECK; void T_AFRICA; void DMZ;
  return out;
};
export { FPS };
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
