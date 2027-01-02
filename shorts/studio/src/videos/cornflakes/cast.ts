// "Operation Cornflakes" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, h, OFFICE, LAB, TOWN, KITCHEN, Dz, WRECK_X, T_BOMBED, T_DELIVER, T_OSS, T_SPY, T_READ, T_CANT, T_GERMANY, T_ROME, T_ENV, T_BAGS, T_ADDR, T_PHONE, T_STAMPS, T_NORMAL, T_SKULL, T_DEUTSCH, T_FUTSCH, T_RUINED, T_FIGHTER, T_HIT, T_DROP, T_WRECK, T_POSTAL, T_PICKED, T_DELIVERED, T_THEMSELVES, T_CORN, T_BREAKFAST, T_WHY, T_TROJAN, T_MESSAGE, T_WHO, T_TWIST, T_HOMES, T_LETTERS, T_NOWHERE, T_GO } from "./story";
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

export type Kind = "p38" | "loco" | "tender" | "mail";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** our lead: the OSS agent in a tan trench coat and a brown fedora */
const AGENT: Outfit = { cut: "suit", jacket: "#c8a46a", pants: "#4a4a52", boots: "#2a2020", hat: "fedora", cap: "#5a4636", skin: SK[0], belt: "#8a6a3a", buttons: "#5a4a3a" };
const CLERK: Outfit = { cut: "shirt", jacket: "#4a6a8a", dress: "#4a6a8a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#6a3a22", skin: SK[1], sash: "#f4f0e6" };
/** the Rome forgers: a printer in a cap and apron, a heavy-set clerk with dark hair */
const PRINTER: Outfit = { cut: "shirt", jacket: "#f4f0e4", pants: "#3a3a46", boots: "#2a2020", hat: "cap", cap: "#3a3a46", skin: SK[1], moustache: "#2a1a10", sash: "#8a6a4a" };
const CLERK2: Outfit = { cut: "suit", jacket: "#6a4a7a", pants: "#3a3a3a", boots: "#2a2020", hat: "hair", hair: "#2a1a10", skin: SK[1], build: "stout" };
/** the German postmen (Reichspost blue), the breakfast family */
const POSTMAN: Outfit = { cut: "uniform", jacket: "#2a3a5a", pants: "#2a3a5a", boots: "#141418", hat: "cap", cap: "#2a3a5a", skin: SK[0], moustache: "#6a4a2a", buttons: "#c8a040", belt: "#3a2a1a" };
const POSTMAN2: Outfit = { cut: "uniform", jacket: "#2a3a5a", pants: "#2a3a5a", boots: "#141418", hat: "cap", cap: "#2a3a5a", skin: SK[2], buttons: "#c8a040", build: "stout" };
const FATHER: Outfit = { cut: "vest", jacket: "#6a5a4a", pants: "#3a3a3a", boots: "#2a2020", hat: "hair", hair: "#8a6a4a", skin: SK[0], moustache: "#8a6a4a" };
const MOTHER: Outfit = { cut: "shirt", jacket: "#8a3a3a", dress: "#8a3a3a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#d8b060", skin: SK[0], sash: "#f4f0e6" };
const KID: Outfit = { cut: "braces", jacket: "#4a7aa8", pants: "#5a4a3a", boots: "#2a2020", hat: "hair", hair: "#d8b060", skin: SK[1], build: "kid" };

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
/** a Reichspost mail sack, 300 x 360, stencilled */
const sack = (p: Pen) => {
  p.poly([[60, 90], [240, 90], [270, 330], [30, 330]], "#c8b48a", 8); p.poly([[110, 40], [190, 40], [200, 95], [100, 95]], "#b8a47a", 7);
  p.stroke([[95, 92], [205, 92]], 12, "#5a3a22"); p.stroke([[60, 300], [240, 300]], 5, "#a8946a");
  label(p, "REICHS", 150, 190, 46, "#2a2a30", "sans-serif", 190); label(p, "POST", 150, 240, 46, "#2a2a30", "sans-serif", 190);
};
/** an envelope, 300 x 200, with a small red stamp and address lines */
const envelope = (p: Pen) => {
  p.poly([[10, 20], [290, 20], [290, 185], [10, 185]], "#f4ead0", 7); p.stroke([[10, 20], [150, 110], [290, 20]], 5, "#c8b890");
  p.poly([[230, 32], [278, 32], [278, 88], [230, 88]], "#c8323a", 4); for (let k = 0; k < 3; k++) p.stroke([[60, 120 + 20 * k], [200, 120 + 20 * k]], 5, "#5a5a6a");
};
/** the stamp, 600 x 720 design units drawn on a 750 x 900 canvas: a carmine portrait; skull = the right half is a skull;
 *  futsch = the lettering reads FUTSCHES REICH */
const stamp = (skull: boolean, futsch: boolean) => (p: Pen) => {
  const g = p.g; g.save(); g.scale(1.25, 1.25);
  const ink = "#8a1e2e", paper = "#f6e2da";
  g.fillStyle = "#fbf6ee"; g.fillRect(0, 0, 600, 720);
  g.globalCompositeOperation = "destination-out";
  for (let x = 15; x < 600; x += 30) for (const y of [0, 720]) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); }
  for (let y = 15; y < 720; y += 30) for (const x of [0, 600]) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); }
  g.globalCompositeOperation = "source-over";
  p.poly([[38, 38], [562, 38], [562, 682], [38, 682]], ink, 0); p.poly([[56, 104], [544, 104], [544, 592], [56, 592]], paper, 0);
  label(p, "12", 100, 72, 46, "#fbf6ee", "sans-serif", 80); label(p, "12", 500, 72, 46, "#fbf6ee", "sans-serif", 80);
  // shoulders and collar
  p.poly([[110, 592], [140, 500], [230, 470], [370, 470], [460, 500], [490, 592]], ink, 0); p.poly([[255, 470], [300, 540], [345, 470]], paper, 0);
  // the face
  p.ell(300, 320, 125, 160, paper, 8);
  p.poly([[175, 300], [180, 200], [240, 160], [330, 158], [410, 200], [425, 280], [380, 215], [300, 205], [240, 230], [190, 300]], ink, 0); // hair, side part
  p.ell(178, 330, 18, 30, paper, 6); p.ell(422, 330, 18, 30, paper, 6);
  p.ell(250, 305, 18, 11, ink, 0); p.ell(350, 305, 18, 11, ink, 0); p.stroke([[228, 282], [272, 278]], 8, ink); p.stroke([[328, 278], [372, 282]], 8, ink);
  p.stroke([[300, 310], [288, 370], [312, 372]], 6, ink); p.poly([[276, 388], [324, 388], [322, 404], [278, 404]], ink, 0); p.stroke([[268, 428], [332, 428]], 6, ink);
  if (skull) {
    g.save(); g.beginPath(); g.rect(300, 100, 260, 380); g.clip();
    p.ell(300, 320, 125, 160, "#f4ecdc", 8);
    p.ell(352, 300, 42, 40, "#2a0e16", 0); p.poly([[300, 345], [325, 380], [300, 384]], "#2a0e16", 0);
    for (let k = 0; k < 5; k++) p.poly([[302 + k * 18, 400], [316 + k * 18, 400], [316 + k * 18, 436], [302 + k * 18, 436]], "#fbf6ee", 4);
    p.stroke([[330, 360], [410, 352]], 6, ink); p.stroke([[300, 470], [300, 160]], 0.1, ink);
    g.restore();
    p.stroke([[300, 160], [292, 220], [308, 280], [294, 340], [306, 400], [298, 470]], 7, ink);
  }
  p.poly([[38, 600], [562, 600], [562, 682], [38, 682]], ink, 0);
  label(p, futsch ? "FUTSCHES REICH" : "DEUTSCHES REICH", 300, 642, 58, "#fbf6ee", "sans-serif", 480);
  g.restore();
};
/** a sheet of stamps, 600 x 420 */
const sheet = (p: Pen) => { p.poly([[10, 10], [590, 10], [590, 410], [10, 410]], "#fbf6ee", 6); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = 30 + i * 112, y = 30 + j * 128; p.poly([[x, y], [x + 96, y], [x + 96, y + 112], [x, y + 112]], "#b8323a", 3); p.ell(x + 48, y + 52, 26, 32, "#f6e2da", 0); p.poly([[x + 6, y + 92], [x + 90, y + 92], [x + 90, y + 106], [x + 6, y + 106]], "#8a1e2e", 0); } };
/** the wooden horse toy, 700 x 600; open = a hatch in its belly with letters inside */
const horse = (open: boolean) => (p: Pen) => {
  p.poly([[90, 470], [610, 470], [610, 510], [90, 510]], "#7a4a2a", 8);
  for (const x of [150, 550]) { p.ell(x, 535, 40, 40, "#4a2e1e", 7); p.ell(x, 535, 12, 12, "#c8a040", 0); }
  for (const x of [200, 270, 430, 500]) p.poly([[x - 22, 300], [x + 22, 300], [x + 20, 470], [x - 20, 470]], "#b8844a", 7);
  p.ell(350, 290, 210, 95, "#c8945a", 8); p.poly([[470, 250], [540, 110], [600, 120], [560, 270]], "#c8945a", 8);
  p.ell(590, 110, 70, 42, "#c8945a", 8, 0, 360, -25); p.ell(615, 92, 7, 7, "#241726", 0); p.poly([[555, 70], [565, 35], [580, 72]], "#b8844a", 6);
  for (let k = 0; k < 6; k++) p.ell(505 + k * 9, 120 + k * 26, 16, 22, "#6a3a1e", 0);
  p.poly([[140, 260], [80, 330], [100, 345], [150, 290]], "#6a3a1e", 6);
  for (let k = 0; k < 4; k++) p.stroke([[190 + k * 40, 230 + 6 * k], [480 - k * 20, 240 + 6 * k]], 4, "#a8743a");
  if (open) {
    p.poly([[280, 300], [420, 300], [420, 375], [280, 375]], "#2a1a12", 6);
    for (let k = 0; k < 4; k++) p.poly([[292 + k * 30, 312 - (k % 2) * 8], [342 + k * 30, 312 - (k % 2) * 8], [342 + k * 30, 352], [292 + k * 30, 352]], "#f4ead0", 4);
    p.poly([[280, 375], [420, 375], [440, 440], [300, 440]], "#b8844a", 6);
  } else p.poly([[280, 300], [420, 300], [420, 375], [280, 375]], null, 4);
};
/** an explosion, 500 x 500 */
const boom = (k: number) => (p: Pen) => {
  const star = (r0: number, r1: number, n: number, c: string, rot: number) => { const pts: [number, number][] = []; for (let i = 0; i < 2 * n; i++) { const a = rot + (i / (2 * n)) * Math.PI * 2, r = i % 2 ? r0 : r1 * (0.85 + 0.15 * Math.sin(i * 2.3 + k)); pts.push([250 + r * Math.cos(a), 250 + r * Math.sin(a)]); } p.poly(pts, c, 8); };
  for (let i = 0; i < 6; i++) p.ell(250 + 170 * Math.cos(i + k), 250 + 160 * Math.sin(i + k), 60, 52, "#5a5258", 6);
  star(150, 240, 11, "#e8502a", k * 0.2); star(105, 175, 9, "#f4a83a", k * 0.3 + 0.4); star(60, 105, 8, "#ffe27a", k * 0.5); p.ell(250, 250, 40, 40, "#fffbe8", 0);
};
const snowPuff = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) p.ell(150 + 70 * Math.cos(i * 1.3 + k), 120 + 30 * Math.sin(i * 1.9 + k), 50, 40, "#f4f8fc", 5); };
const flash = (k: number) => (p: Pen) => { const pts: [number, number][] = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + k, r = i % 2 ? 30 : 95; pts.push([100 + r * Math.cos(a), 100 + r * Math.sin(a)]); } p.poly(pts, "#ffe27a", 4); };
const flake = (p: Pen) => p.ell(32, 32, 26, 26, "#ffffff", 0);
const plank = (k: number) => (p: Pen) => p.poly([[10, 20 + k * 4], [190, 10], [195, 40], [15, 50 - k * 4]], "#4a2e1e", 5);
/** pictures for the thought bubble: a German family reading a letter */
const family = (p: Pen) => { for (const [x, c] of [[70, "#f5c9a0"], [150, "#fff1dd"], [225, "#f5c9a0"]] as const) { p.ell(x, 90, 34, 38, c, 5); p.poly([[x - 40, 210], [x - 32, 140], [x + 32, 140], [x + 40, 210]], x === 150 ? "#8a3a3a" : "#6a5a4a", 5); } p.poly([[100, 120], [200, 116], [205, 190], [96, 194]], "#f4ead0", 6); for (let k = 0; k < 4; k++) p.stroke([[112, 136 + 14 * k], [190, 134 + 14 * k]], 4, "#5a5a6a"); };
/** the leaflet the family finds, 300 x 400: a red title bar, a picture box, text lines */
const leaflet = (p: Pen) => { p.poly([[10, 10], [290, 10], [290, 390], [10, 390]], "#f4ead0", 7); p.poly([[30, 30], [270, 30], [270, 80], [30, 80]], "#b8323a", 0); p.poly([[30, 100], [140, 100], [140, 200], [30, 200]], "#9a9aa8", 4); for (let k = 0; k < 9; k++) p.stroke([[k < 4 ? 160 : 30, 110 + 28 * k], [270, 110 + 28 * k]], 6, "#5a5a6a"); };
const thoughtPic = (draw: (p: Pen) => void) => (p: Pen) => { p.ell(300, 220, 270, 190, "#ffffff", 10); p.ell(110, 450, 34, 24, "#ffffff", 7); p.ell(60, 510, 18, 14, "#ffffff", 6); p.g.save(); p.g.translate(140, 100); p.g.scale(1.1, 1.1); draw(p); p.g.restore(); };
const smoke2 = (k: number) => (p: Pen) => { for (let i = 0; i < 6; i++) p.ell(150 + 30 * Math.sin(k + i * 1.3), 450 - i * 75, 50 + i * 10, 40 + i * 8, "#d8d4d0", 0); };
const smokeD = (k: number) => (p: Pen) => { for (let i = 0; i < 6; i++) p.ell(150 + 30 * Math.sin(k + i * 1.3), 450 - i * 75, 50 + i * 10, 40 + i * 8, i < 2 ? "#4a4448" : "#6a6468", 0); };
const fire = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) { const x = 60 + i * 45, hh = 120 + 60 * Math.abs(Math.sin(k * 2 + i)); p.poly([[x - 30, 280], [x, 280 - hh], [x + 30, 280]], i % 2 ? "#f4a83a" : "#e8502a", 0); } };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
  const La = (x: number, y: number, z: number) => h(LAB, x, y, z);
  const Kt = (x: number, y: number, z: number) => h(KITCHEN, x, y, z);
  const Tw = (x: number, y: number, z: number) => h(TOWN, x, y, z);
  const W = (x: number, y: number, z: number): V3 => Dz(WRECK_X + x, y, z);
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const fl = (n: number) => Math.floor(t * n);
  const hsh = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const walk = (ph = 1.6) => q((t * ph) % 1, 30);

  // ---- the mail train, the fighters, the blast ----
  const mailX = (tHit: number) => (t < tHit ? WRECK_X - 2.4 - 8 * (tHit - t) : WRECK_X - 2.4 + 2.4 * (1 - Math.exp(-(t - tHit) / 0.3)));
  const train = (tHit: number) => {
    const m = mailX(tHit), hit = clamp01((t - tHit) / 0.45), r1 = -0.38 * smooth(hit);
    out.cars.push({ kind: "loco", color: "#26262c", x: Dz(m + 16.6, 0, 0)[0], y: 0.22, z: 0, yaw: Math.PI / 2 });
    out.cars.push({ kind: "tender", color: "#26262c", x: Dz(m + 10.2, 0, 0)[0], y: 0.22, z: 0, yaw: Math.PI / 2 });
    out.cars.push({ kind: "mail", color: "#2f5a3e", x: Dz(m, 0, 0)[0], y: 0.22 + 0.4 * smooth(hit), z: -0.4 * smooth(hit), yaw: Math.PI / 2 + 0.12 * smooth(hit), roll: r1 });
    out.cars.push({ kind: "mail", color: "#2f5a3e", x: Dz(m - 12.7, 0, 0)[0], y: 0.22 + 0.3 * smooth(hit), z: 0, yaw: Math.PI / 2 - 0.06 * smooth(hit), roll: 0.22 * smooth(hit) });
    if (t < tHit + 0.3) for (let i = 0; i < 5; i++) { const age = ((t * 2.2 + i * 0.2) % 1); card(out, `pf${i % 3}`, 300, 500, smoke2(i), Dz(m + 21.4 - 9 * age, 4.6 + 2.2 * age, 0), 1.2 + 1.6 * age, 2 + 2 * age, { soft: true }); }
  };
  const fighters = (tHit: number) => {
    for (let k = 0; k < 2; k++) {
      const u = (t - (tHit - 1.9) - 0.25 * k) / 3.2; if (u < 0 || u > 1) continue;
      const x = WRECK_X - 75 + 150 * u - 14 * k, y = 6 + 90 * (u - 0.5) ** 2 + 3 * k, z = -1.5 - 9 * k;
      out.cars.push({ kind: "p38", color: "#b8bec6", x: Dz(x, 0, 0)[0], y, z, yaw: Math.PI / 2, pitch: Math.atan((180 * (0.5 - u)) / 150), roll: k ? 0.2 : -0.1 });
      if (u > 0.3 && u < 0.48) { card(out, `mf${fl(20) % 2}`, 200, 200, flash(fl(20) % 2), Dz(x + 3.2, y - 0.4, z + 1.9), 1.1, 1.1); card(out, `mf${fl(20) % 2}`, 200, 200, flash(fl(20) % 2), Dz(x + 3.2, y - 0.4, z - 1.9), 1.1, 1.1); }
    }
    // bullet strikes walking up the snow to the car
    const u2 = (t - (tHit - 0.75)) / 0.75;
    if (u2 > 0 && u2 < 1) for (let i = 0; i < 4; i++) { const xx = mailX(tHit) - 14 + 14 * u2 - i * 1.3; card(out, `sp${(fl(15) + i) % 3}`, 300, 240, snowPuff(i), Dz(xx, 0.5, -2.0 + 0.4 * (i % 2)), 1.1, 0.8); }
  };
  const blast = (tHit: number) => {
    const a = t - tHit; if (a < 0) return;
    if (a < 1.1) { const k = smooth(a / 0.25) * (1 - 0.3 * clamp01((a - 0.6) / 0.5)); card(out, `bm${fl(15) % 3}`, 500, 500, boom(fl(15) % 3), W(0, 2.6 + a, -2.4), 9 * k, 9 * k); }
    if (a < 2.4) for (let i = 0; i < 8; i++) { const v = a * (1 + hsh(i, 2)), x = (hsh(i, 1) - 0.5) * 9 * v, y = 2 + 9 * v - 9 * v * v; if (y > 0) card(out, `pk${i % 3}`, 200, 60, plank(i % 3), W(x, y, -1 + (hsh(i, 3) - 0.5) * 4), 0.9, 0.27, { rot: a * 8 + i }); }
    wreckFire(Math.min(1, a / 0.8));
  };
  const wreckFire = (k = 1) => {
    for (let i = 0; i < 3; i++) card(out, `fr${(fl(10) + i) % 4}`, 300, 300, fire((fl(10) + i) % 4), W(-3 + 3 * i, 2.4, 0.9), 1.5 * k, 1.5 * k);
    for (let i = 0; i < 5; i++) { const age = ((t * 0.25 + i * 0.2) % 1); card(out, `sd${i % 3}`, 300, 500, smokeD(i), W(-1 + 1.2 * Math.sin(i * 2), 4.0 + 7 * age, 1.5), (2.6 + 3 * age) * k, (4.4 + 4 * age) * k, { soft: true }); }
  };
  /** mail sacks: released one after another from tr0 at height top, land on the spots, then stand in the snow */
  const SPOTS: V3[] = [W(0.3, 0, -2.0), W(-1.4, 0, -1.9), W(1.6, 0, -2.3), W(-0.6, 0, -2.9), W(2.6, 0, -1.6)];
  const bags = (tr0: number, top: number, skip: number[] = []) => {
    for (let i = 0; i < SPOTS.length; i++) {
      if (skip.includes(i)) continue;
      const tl = tr0 + i * 0.22, u = clamp01((t - tl) / 1.0); if (t < tl) continue;
      const [x, , z] = SPOTS[i], hh2 = 0.72;
      card(out, "sack", 300, 360, sack, [x - 4 * (1 - u), hh2 / 2 + (top - hh2 / 2) * (1 - u * u), z], 0.6, hh2, { rot: u < 1 ? (1 - u) * 7 + i : 0.08 * (i % 2 ? 1 : -1) });
      if (u >= 1 && t - tl < 1.45) card(out, `sp${i % 3}`, 300, 240, snowPuff(i), [x, 0.35, z - 0.05], 1.2 * smooth((t - tl - 1) / 0.15), 0.8);
    }
  };
  const snowfall = (c: V3, r: number, n: number, top = 6) => { for (let i = 0; i < n; i++) { const ph = (t * 0.12 + hsh(i, 3)) % 1; card(out, "flk", 64, 64, flake, [c[0] + (hsh(i, 1) - 0.5) * 2 * r + 0.3 * Math.sin(t + i), c[1] + top * (1 - ph), c[2] + (hsh(i, 2) - 0.5) * 2 * r], 0.05, 0.05, { soft: true }); } };

  switch (id) {
    case 1: {
      train(T_BOMBED); fighters(T_BOMBED); blast(T_BOMBED);
      break;
    }
    case 2: {
      train(T_BOMBED); wreckFire();
      out.cars.push({ kind: "p38", color: "#b8bec6", x: Dz(WRECK_X - 30 + 40 * (t - 3.33), 0, 0)[0], y: 15, z: -3, yaw: Math.PI / 2, roll: 0.15 });
      bags(3.55, 13);
      { const u = clamp01((t - (T_DELIVER - 0.9)) / 0.9); if (t >= T_DELIVER - 0.9) { card(out, "sack", 300, 360, sack, W(-4.5 - 1.5 * (1 - u), 0.36 + 8 * (1 - u * u), -6.8), 0.6, 0.72, { rot: (1 - u) * 5 });
        if (u >= 1 && t < T_DELIVER + 0.5) card(out, "sp1", 300, 240, snowPuff(1), W(-4.5, 0.12, -6.4), 0.9 * smooth((t - T_DELIVER) / 0.12), 0.4); } }
      break;
    }
    case 3: {
      // the OSS office: the agent strides in and slaps a folder on the desk; a clerk files papers
      const u = clamp01((t - 5.9) / 2.1);
      P({ i: 1, o: AGENT, key: "agent", at: Of(3.4 - 3.0 * u, 0, 0.8 + 3.3 * u), fo: u < 1 ? { mode: "stroll", phase: walk(), expr: "stern" } : { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_SPY, "proud"]), prop: "paper" } });
      P({ i: 2, o: CLERK, key: "clerk", at: Of(4.4, 0, 4.9), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [8.2, "smile"]), prop: "paperUp", tilt: 0.04 * Math.sin(t * 3) } });
      break;
    }
    case 4: {
      // close, low: the agent raises a leaflet; in his thoughts, a German family reading it
      P({ i: 1, o: AGENT, key: "agent", at: Of(-0.1, 0, 4.0), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_READ, "grin"]), prop: "paperUp", tilt: 0.03 * Math.sin(t * 4) }, grab: [Of(-0.49, 1.42, 3.85)] });
      icon("fam", 640, 560, thoughtPic(family), Of(0.1, 2.02, 4.1), T_READ - 0.3, 0.8, 0.7);
      break;
    }
    case 5: {
      // the mailbox gag: in goes the letter ... and out it shoots, into his hat
      P({ i: 1, o: AGENT, key: "agent", at: Of(-3.55, 0, 1.35), fo: { mode: "stand", expr: ex<Expr>(t, [0, "smile"], [T_CANT, "shock"], [14.0, "dazed"], [T_GERMANY, "nervous"]), prop: t < 13.05 ? "point" : null, tilt: t > T_CANT && t < 14 ? -0.1 : 0 } });
      if (t < 13.05) card(out, "env", 300, 200, envelope, Of(-4.25 + 0.55 * clamp01((13.05 - t) / 0.17), 1.06, 1.5), 0.26, 0.17);
      else if (t >= T_CANT) { const u = clamp01((t - T_CANT) / 0.35), d = clamp01((t - T_CANT - 0.35) / 0.6); card(out, "env", 300, 200, envelope, Of(-4.55 + 0.95 * u, 1.06 + 0.85 * Math.sin(u * 2.4) - 2.0 * d * d + (u >= 1 ? 0.3 : 0), 1.5 - 0.1 * u), 0.26, 0.17, { rot: u * 5 + d * 3 }); }
      break;
    }
    case 6: {
      // Rome: the printer at the press, the clerk at the bench, the agent comes in
      const u = clamp01((t - 16.2) / 2.4);
      P({ i: 3, o: PRINTER, key: "printer", at: La(2.0, 0, 2.1), fo: { mode: "stand", expr: "neutral", prop: fl(3) % 2 ? "wrenchUp" : "wrench" } });
      P({ i: 4, o: CLERK2, key: "clerk2", at: La(-3.3, 0, 2.3), fo: { mode: "stand", expr: "neutral", prop: "paper", tilt: 0.04 * Math.sin(t * 3) } });
      P({ i: 1, o: AGENT, key: "agent", at: La(3.6 - 2.8 * u, 0, -1.2 + 1.8 * u), fo: u < 1 ? { mode: "stroll", phase: walk(), expr: "smile" } : { mode: "stand", expr: "proud", prop: "point" } });
      break;
    }
    case 7: {
      // along the bench: the printer stamps envelopes, the clerk holds up a mail bag, then thumbs a phone book
      P({ i: 3, o: PRINTER, key: "printer", at: La(-3.3, 0, 1.3), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_ENV, "grin"]), prop: fl(4) % 2 ? "gavelUp" : "gavelDown" } });
      const cu = clamp01((t - 19) / 5.5), zc = Math.max(2.9, 1.3 + 3.0 * cu * cu * (3 - 2 * cu)), go = zc > 2.95 && zc < 4.2;
      P({ i: 4, o: CLERK2, key: "clerk2", at: La(-3.35, 0, zc), fo: { mode: go ? "stroll" : "stand", ...(go ? { phase: walk(1.2) } : {}), expr: ex<Expr>(t, [0, "neutral"], [T_BAGS, "proud"], [T_PHONE, "grin"]), prop: t < T_ADDR ? null : "paper" }, grab: t >= T_BAGS - 0.2 && t < T_ADDR ? [La(-3.1, 1.3, zc - 0.42)] : undefined });
      if (t >= T_BAGS - 0.2 && t < T_ADDR) card(out, "sack", 300, 360, sack, La(-3.12, 1.06, zc - 0.44), 0.46, 0.55, { rot: 0.05 * Math.sin(t * 5) });
      for (let k = 0; k < 3; k++) card(out, "sack", 300, 360, sack, La(-6.85, 1.3, 2.5 + 0.7 * k), 0.55, 0.66, { yaw: Math.PI / 2 });
      for (let k = 0; k < 4; k++) card(out, "env", 300, 200, envelope, La(-4.7 + 0.1 * k, 0.95 + 0.02 * k, 1.5 + 0.12 * k), 0.24, 0.16, { flat: true, rot: 0.2 * k });
      break;
    }
    case 8: {
      // the press: the printer pulls the bar; a sheet of stamps comes out; the agent holds it up
      P({ i: 3, o: PRINTER, key: "printer", at: La(3.0, 0, 2.9), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_STAMPS, "grin"]), prop: fl(3) % 2 ? "wrenchUp" : "wrench" } });
      P({ i: 1, o: AGENT, key: "agent", at: La(1.75, 0, 1.75), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_STAMPS, "smile"], [T_NORMAL, "proud"]) }, grab: t >= T_STAMPS - 0.1 ? [La(2.02, 1.18, 1.55)] : undefined });
      icon("sheet", 600, 420, sheet, La(2.2, 1.16, 1.5), T_STAMPS - 0.1, 0.56, 0.39, -0.06);
      break;
    }
    case 9: case 10: {
      // the stamp on its easel under the magnifier; half the face turns to a skull; then the lettering changes
      const skull = t >= T_SKULL, fut = t >= T_FUTSCH;
      const k = (skull && t < T_SKULL + 0.25 ? pop(t, T_SKULL) : 1) * (fut && t < T_FUTSCH + 0.25 ? pop(t, T_FUTSCH) : 1);
      card(out, `stamp${skull}${fut}`, 750, 900, stamp(skull, fut), La(-0.3, 1.215, 2.62), 0.233 * k, 0.28 * k, { yaw: Math.PI });
      if (id === 10) {
        P({ i: 3, o: PRINTER, key: "printer", at: La(-1.5, 0, 3.0), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_RUINED, "laugh"]), prop: "point" } });
        if (t > 34.3) P({ i: 4, o: CLERK2, key: "clerk2", at: La(-0.2, 0, 3.75), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_RUINED, "laugh"]), tilt: t > T_RUINED ? 0.06 * Math.sin(t * 12) : 0 } });
        P({ i: 1, o: AGENT, key: "agent", at: La(0.42, 0, 2.3), fo: { mode: "stand", expr: ex<Expr>(t, [0, "grin"], [T_RUINED, "laugh"]), tilt: t > T_RUINED ? 0.06 * Math.sin(t * 11) : 0 } });
      }
      break;
    }
    case 11: {
      train(T_HIT); fighters(T_HIT); blast(T_HIT);
      break;
    }
    case 12: {
      train(T_HIT); wreckFire();
      out.cars.push({ kind: "p38", color: "#b8bec6", x: Dz(WRECK_X - 28 + 26 * (t - 39.8), 0, 0)[0], y: 14, z: 0.5, yaw: Math.PI / 2, roll: -0.12 });
      bags(T_DROP + 0.3, 13);
      break;
    }
    case 13: {
      // the postmen: one shoulders a sack, the other lifts another and looks around
      train(T_HIT); wreckFire(0.7);
      const got1 = t >= T_PICKED - 0.1, got2 = t >= 44.3;
      bags(-10, 13, [...(got1 ? [0] : []), ...(got2 ? [2] : [])]);
      P({ i: 5, o: POSTMAN, key: "post", at: W(-0.3, 0, -2.5), fo: { mode: "stand", expr: ex<Expr>(t, [0, "shock"], [T_PICKED, "neutral"]), prop: got1 ? null : "point", facing: 1 }, grab: got1 ? [W(0.03, 1.12, -2.65)] : undefined });
      P({ i: 6, o: POSTMAN2, key: "post2", at: W(1.4, 0, -2.9), fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [44.3, "smile_closed"]), prop: null, facing: -1 }, grab: got2 ? [W(1.08, 1.12, -3.05)] : undefined });
      if (got1) card(out, "sack", 300, 360, sack, W(0.05, 0.85, -2.6), 0.5, 0.6, { rot: 0.15 });
      if (got2) card(out, "sack", 300, 360, sack, W(1.05, 0.85, -3.0), 0.5, 0.6, { rot: -0.15 });
      break;
    }
    case 14: {
      // morning in town: the postman walks the street and slips a letter through a door
      const zp = t < 45.9 ? -7.2 + 2.5 * ((t - 45) / 0.9) : t < 47.0 ? -4.7 : -4.7 + 1.1 * (t - 47.0);
      const posting = t >= 45.9 && t < 47.0;
      P({ i: 5, o: POSTMAN, key: "post", at: Tw(3.3, 0, zp), fo: posting ? { mode: "stand", expr: ex<Expr>(t, [0, "smile"], [T_THEMSELVES, "whistle"]) } : { mode: "stroll", phase: walk(), expr: "whistle" }, grab: posting ? [Tw(3.2, 1.0, zp - 0.35), Tw(3.4, 1.13, zp + 0.45)] : [Tw(3.2, 1.0, zp - 0.35)] });
      card(out, "sack", 300, 360, sack, Tw(3.3, 0.75 + 0.03 * Math.sin(t * 10), zp - 0.35), 0.45, 0.54);
      if (t >= 46.2 && t < 46.9) card(out, "env", 300, 200, envelope, Tw(3.85 + 0.0 * t, 1.13, -4.15 + 0.35 * clamp01((46.7 - t) / 0.5)), 0.24, 0.16, { yaw: -Math.PI / 2 });
      P({ i: 7, o: KID, key: "kid", at: Tw(-1.0 + 1.2 * (t - 45), 0, -1.0), fo: { mode: "stroll", phase: walk(2.2), expr: "laugh" } });
      for (let i = 0; i < 4; i++) { const age = ((t * 0.3 + i * 0.25) % 1); card(out, `ch${i % 3}`, 300, 500, smoke2(i), Tw(7, 9.5 + 3 * age, -7.2 + 7.2 * i - 1.8), 1.0 + age, 1.6 + 1.6 * age, { soft: true }); }
      break;
    }
    case 15: {
      // breakfast: the letter drops through the slot; the mother brings it to the table; the father takes it
      if (t < 48.95) { const u = clamp01((t - 47.9) / 0.4); if (t >= 47.9) card(out, "env", 300, 200, envelope, Kt(-4.95, 1.14 - 1.1 * u * u, 1.6), 0.26, 0.17, { yaw: Math.PI / 2, rot: 1.2 * u }); }
      const u = clamp01((t - 48.5) / 0.5), v = clamp01((t - 49.3) / 1.2);
      const mx = t < 48.5 ? -3.0 : t < 49.0 ? -3.0 - 1.4 * u : -4.4 + 3.4 * v, mz = t < 48.5 ? 4.2 : t < 49.0 ? 4.2 - 2.6 * u : 1.6 + 0.6 * v;
      const moving = (t >= 48.5 && t < 49.0) || (t >= 49.3 && t < 50.5);
      P({ i: 8, o: MOTHER, key: "mother", at: Kt(mx, 0, mz), fo: moving ? { mode: "stroll", phase: walk(), expr: "neutral", prop: t > 49 ? "paper" : null } : { mode: "stand", expr: ex<Expr>(t, [0, "smile"], [48.0, "nervous"]), prop: t > 49 && t < T_BREAKFAST ? "paperUp" : null } });
      P({ i: 9, o: FATHER, key: "father", at: Kt(-0.4, 0.22, 4.05), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "tired"], [T_CORN, "neutral"], [T_BREAKFAST, "stern"]), prop: t >= T_BREAKFAST ? null : "cup" }, grab: t >= T_BREAKFAST ? [Kt(0.02, 1.12, 3.8)] : undefined });
      if (t >= T_BREAKFAST) card(out, "leaf", 300, 400, leaflet, Kt(0.12, 1.16, 3.72), 0.26, 0.35, { rot: -0.1 });
      P({ i: 10, o: KID, key: "kid", at: Kt(1.4, 0.05, 3.05), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile_closed"], [T_BREAKFAST, "grin"]), prop: "plate" } });
      for (let i = 0; i < 3; i++) { const age = ((t * 0.5 + i / 3) % 1); card(out, `stm${i}`, 300, 500, smoke2(i), Kt(0.55, 0.95 + 0.5 * age, 3.2), 0.08 + 0.1 * age, 0.2 + 0.2 * age, { soft: true }); }
      break;
    }
    case 16: {
      // close: the father reads; suspicious, then hooked
      P({ i: 9, o: FATHER, key: "father", at: Kt(-0.4, 0.22, 4.05), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "stern"], [T_WHY, "nervous"], [53.3, "shock"]), prop: null, tilt: 0.02 * Math.sin(t * 3) }, grab: [Kt(-0.02, 1.13, 3.7)] });
      card(out, "leaf", 300, 400, leaflet, Kt(0.1, 1.17, 3.6), 0.26, 0.35, { rot: -0.12 + 0.03 * Math.sin(t * 2) });
      break;
    }
    case 17: {
      // night office: the wooden horse on the desk opens; letters inside, and a tiny postman steps out
      const open = t >= T_MESSAGE - 0.1;
      card(out, `horse${open}`, 700, 600, horse(open), Of(-0.1, 1.27, 3.1), 0.9 * (open && t < T_MESSAGE + 0.2 ? pop(t, T_MESSAGE - 0.1) : 1), 0.77);
      P({ i: 1, o: AGENT, key: "agent", at: Of(-0.3, 0, 4.5), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_TROJAN, "grin"], [T_WHO, "proud"]) }, grab: [Of(0.1, 1.36, 3.2), Of(-0.36, 1.44, 3.2)] });
      if (t >= T_WHO - 0.1) P({ i: 5, o: POSTMAN, key: "postTiny", at: Of(-0.1 + 0.25 * smooth((t - T_WHO) / 0.6), 0.88, 3.0), scale: 0.18, blob: false, fo: { mode: "stand", expr: "smile", prop: "paperUp" } });
      break;
    }
    case 18: {
      // the twist: the street is broken and burning; a postman walks it with his sack
      for (const [x, z, sc] of [[-7, 0, 1.2], [7, 14, 1.5], [-7, 27, 1.3], [7, -8, 1.0], [7, 34, 1.6]] as const) {
        for (let i = 0; i < 3; i++) { const age = ((t * 0.2 + i / 3) % 1); card(out, `rs${i}`, 300, 500, smokeD(i), Tw(x, 3 + 9 * age * sc, z), (2.2 + 3 * age) * sc, (3.6 + 5 * age) * sc, { soft: true }); }
        card(out, `rf${(fl(10) + z) % 4}`, 300, 300, fire((fl(10) + Math.abs(z)) % 4), Tw(x, 0.9, z), 1.8 * sc, 1.8 * sc);
      }
      P({ i: 5, o: POSTMAN, key: "post", at: Tw(0.6, 0, 1.0 + 0.7 * (t - 58.83)), fo: { mode: "stroll", phase: walk(1.2), expr: ex<Expr>(t, [0, "neutral"], [T_HOMES, "sad"]) }, grab: [Tw(0.9, 1.0, 1.0 + 0.7 * (t - 58.83) - 0.05)] });
      card(out, "sack", 300, 360, sack, Tw(0.95, 0.75, 1.0 + 0.7 * (t - 58.83)), 0.45, 0.54);
      break;
    }
    case 19: {
      // the postman at a doorway with no house behind it; he lowers the letter; it drifts to the step
      P({ i: 5, o: POSTMAN, key: "post", at: Tw(-3.2, 0, 6.6), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_LETTERS, "sad"], [T_NOWHERE, "teary"]), tilt: -0.04 }, grab: t < T_NOWHERE ? [Tw(-2.88, 0.8, 6.4), Tw(-3.5, 1.28, 6.45)] : [Tw(-2.88, 0.8, 6.4)] });
      if (t < T_NOWHERE) card(out, "env", 300, 200, envelope, Tw(-3.55, 1.36, 6.42), 0.3, 0.2);
      card(out, "sack", 300, 360, sack, Tw(-2.85, 0.45, 6.4), 0.5, 0.6, { rot: 0.1 });
      if (t >= T_NOWHERE) { const u = clamp01((t - T_NOWHERE) / 1.6); card(out, "env", 300, 200, envelope, Tw(-3.55 - 0.4 * u + 0.12 * Math.sin(u * 9), 1.36 - 1.1 * u, 6.42 + 0.3 * u), 0.3, 0.2, { rot: Math.sin(u * 7) * 0.6 }); }
      for (let i = 0; i < 2; i++) { const age = ((t * 0.18 + i / 2) % 1); card(out, `rs${i}`, 300, 500, smokeD(i), Tw(-8, 3 + 8 * age, 10), 2.6 + 3 * age, 4 + 5 * age, { soft: true }); }
      snowfall(Tw(-2.5, 0, 6), 5, 60, 5);
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void sign; void stampMark; void arrowDown; void wordBurst; void bubble; void scroll; void thought; void question; void stars; void cap2; void puff;
  void T_OSS; void T_ROME; void T_DEUTSCH; void T_FIGHTER; void T_WRECK; void T_POSTAL; void T_DELIVERED; void T_TWIST; void T_GO; void T_DELIVER;
  return out;
};
export { FPS };
modern(1943);
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
