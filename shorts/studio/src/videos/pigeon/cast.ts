// "Project Pigeon" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, fxSplash, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, Lb, Mi, Se, Co, Rm, Of, T_PIG, T_IDEA, T_BIRD, T_PECK, T_GRAIN, T_LAB, T_PECKED, T_TURNED, T_DIS, T_OUT, T_WORKED, T_NOISE, T_DROPS, T_PERF, T_SERIOUS, T_CANCEL, T_GIGGLE, T_FUNNY, T_WORKS, T_CANCEL2, T_ELEC, T_CAUGHT, T_MISSED, T_EITHER } from "./story";
import { NOINK } from "./ink";
import { fistCard, modern, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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

export type Kind = "ship" | "bomb" | "cone" | "rig" | "elec";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** our lead: B. F. Skinner in a white lab coat over a dark tie, brown side-parted hair */
const SKIN: Outfit = { cut: "suit", tie: "#3a5a8a", jacket: "#f4f0e4", pants: "#4a4a56", boots: "#2a2020", hat: "hair", hair: "#6a4a2e", skin: SK[0], buttons: "#8a8a92" };
const ASSIST: Outfit = { cut: "suit", tie: "#7a3a2a", jacket: "#c8b890", pants: "#3a3a46", boots: "#2a2020", hat: "hair", hair: "#1e1a18", skin: SK[2] };
const NAVY: Outfit = { cut: "uniform", jacket: "#f4f4f0", pants: "#f4f4f0", boots: "#1e1e22", hat: "cap", cap: "#f4f4f0", skin: SK[1], buttons: "#d8a83a", moustache: "#4a3020", hair: "#4a3020", look: { capk: "peak", hk: "crop" } } as Outfit;
const SKINS: Outfit = { ...SKIN, cut: "suit", tie: "#8a2c34", jacket: "#3a3a46", buttons: "#c8a040" };
const SCI: Outfit[] = [
  { jacket: "#2a2a34", pants: "#2a2a34", boots: "#141418", hat: "hair", hair: "#d8d8d8", moustache: "#d8d8d8", skin: SK[0], build: "stout" },
  { jacket: "#4a4a56", pants: "#3a3a46", boots: "#141418", hat: "hair", hair: "#3a2a20", skin: SK[1] },
  { jacket: "#3a3020", pants: "#2a2a30", boots: "#141418", hat: "hair", hair: "#8a8a8a", moustache: "#5a4a3a", skin: SK[2] },
  { jacket: "#2e3a4e", pants: "#2a2a34", boots: "#141418", hat: "hair", hair: "#1e1a18", skin: SK[0], buttons: "#c8a040" },
  { jacket: "#5a4a3a", pants: "#3a3a46", boots: "#141418", hat: "hair", hair: "#b8b0a0", moustache: "#b8b0a0", skin: SK[1], build: "stout" },
];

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

/** THE PIGEON, side view facing right on a 400 x 320 canvas (feet at y 300).
 *  pose: stand | peck (head down at the front) | up (chest out) | tilt (head cocked); eye: open | wink | shock | angry | sad | half;
 *  jacket: the canvas harness Skinner strapped them in; pilot: leather cap + goggles; flap: wing lift 0..1 */
type PigO = { pose?: "stand" | "peck" | "jab" | "up" | "tilt"; eye?: "open" | "wink" | "shock" | "angry" | "sad" | "half"; jacket?: boolean; pilot?: boolean; flap?: number; c?: number };
const PIGC = [["#9aa4b4", "#7a8496", "#5a6476"], ["#b8bcc8", "#9aa0b0", "#6a7080"], ["#8a8a98", "#6e6e7e", "#4e4e5e"], ["#e8e4dc", "#c8c2b8", "#9a948a"]];
const pigeon = (o: PigO) => (p: Pen) => {
  const [body, wing, dark] = PIGC[o.c ?? 0], pose = o.pose ?? "stand";
  const hx = pose === "peck" ? 318 : pose === "jab" ? 326 : pose === "up" ? 262 : 270, hy = pose === "peck" ? 196 : pose === "jab" ? 124 : pose === "up" ? 74 : 92;
  // legs + feet
  for (const x of [178, 206]) { p.stroke([[x, 240], [x + 4, 296]], 9, "#d86a7a"); p.stroke([[x - 14, 298], [x + 24, 298]], 8, "#d86a7a"); }
  // tail
  p.poly([[96, 196], [20, 214], [24, 240], [110, 226]], dark, 9);
  // body
  p.ell(180, 196, 102, 64, body, 10, 0, 360, pose === "peck" ? 14 : pose === "up" ? -12 : -4);
  // neck (iridescent) + head
  const nx = (180 + hx) / 2 + 14, ny = (176 + hy) / 2 + 6;
  p.ell(nx, ny, 40, 52, "#6a9a8a", 0, 0, 360, pose === "peck" ? 50 : 10); p.ell(nx - 6, ny + 16, 26, 22, "#8a6a9a", 0);
  if (o.jacket) { p.poly([[110, 150], [250, 150], [262, 236], [104, 240]], "#c8a46a", 8); for (const y of [172, 210]) p.stroke([[112, y], [258, y]], 6, "#8a6a3a"); }
  // wing
  const fl = o.flap ?? 0;
  if (fl > 0) p.poly([[120, 170], [250, 150 - 120 * fl], [290, 110 - 150 * fl], [170, 186]], wing, 9);
  else { p.ell(168, 194, 74, 40, wing, 8, 0, 360, -8); for (const dx of [0, 26]) p.stroke([[150 + dx, 176], [166 + dx, 214]], 9, dark); }
  p.ell(hx, hy, 40, 36, body, 10, 0, 360, 0);
  // beak + cere
  const bk = pose === "peck" ? [[hx + 30, hy + 4], [hx + 70, hy + 22], [hx + 28, hy + 18]] : [[hx + 34, hy + 2], [hx + 72, hy + 12], [hx + 34, hy + 16]];
  p.poly(bk as [number, number][], "#4a3a3a", 6); p.ell(hx + 34, hy - 2, 9, 6, "#f4f0e8", 4);
  // eye
  const ex2 = hx + 12, ey = hy - 6, e = o.eye ?? "open";
  if (e === "wink" || e === "half") { p.stroke([[ex2 - 10, ey + (e === "half" ? 0 : 2)], [ex2 + 10, ey + (e === "half" ? 0 : -4)]], 7); if (e === "wink") p.stroke([[ex2 - 4, ey - 14], [ex2 + 14, ey - 18]], 5); }
  else { const r = e === "shock" ? 15 : 11; p.ell(ex2, ey, r, r, "#f4a03a", 5); p.ell(ex2 + 2, ey, r * 0.45, r * 0.45, "#241726", 0); p.ell(ex2 - 2, ey - 4, 3, 3, "#ffffff", 0);
    if (e === "angry") p.stroke([[ex2 - 16, ey - 22], [ex2 + 16, ey - 12]], 8); if (e === "sad") p.stroke([[ex2 - 14, ey - 12], [ex2 + 14, ey - 22]], 7); }
  if (o.pilot) { p.ell(hx - 2, hy - 14, 44, 30, "#6a4428", 8, 180, 360); p.stroke([[hx - 40, hy - 6], [hx - 24, hy + 28]], 8, "#6a4428");
    p.ell(hx + 4, hy - 38, 16, 12, "#b8d8e8", 6); p.ell(hx + 30, hy - 36, 16, 12, "#b8d8e8", 6); p.stroke([[hx - 40, hy - 30], [hx - 12, hy - 36]], 6, "#3a2a1a"); }
};
/** a pigeon in flight, 300 x 200, wings up or down */
const flyer = (k: number, c = 0) => (p: Pen) => { const [b, w] = PIGC[c]; const up = k % 2 === 0;
  p.ell(150, 110, 70, 28, b, 7); p.ell(222, 98, 24, 20, b, 7); p.poly([[244, 96], [266, 102], [244, 106]], "#4a3a3a", 4); p.poly([[84, 104], [40, 92], [40, 126], [84, 118]], w, 6);
  p.poly(up ? [[120, 100], [170, 14], [200, 30], [170, 104]] : [[120, 116], [170, 190], [200, 176], [170, 112]], w, 7); };
/** the target picture: a warship silhouette on a glowing screen; aim offset dx (canvas px) and peck marks */
const screenPic = (dx: number, pecks: number, glow = false) => (p: Pen) => {
  p.poly([[10, 10], [490, 10], [490, 310], [10, 310]], glow ? "#cfe8c0" : "#dfe8e0", 10);
  const x = 250 + dx;
  p.poly([[x - 160, 200], [x + 150, 200], [x + 120, 236], [x - 140, 236]], "#3a4450", 6); p.poly([[x - 40, 200], [x + 50, 200], [x + 40, 150], [x - 30, 150]], "#3a4450", 5);
  p.poly([[x - 10, 150], [x + 14, 150], [x + 14, 110], [x - 10, 110]], "#3a4450", 4); p.stroke([[x - 110, 200], [x - 110, 176], [x - 70, 176]], 7, "#3a4450"); p.stroke([[x + 90, 200], [x + 90, 176], [x + 130, 176]], 7, "#3a4450");
  p.stroke([[250, 40], [250, 290]], 3, "rgba(40,60,40,0.5)"); p.stroke([[40, 186], [460, 186]], 3, "rgba(40,60,40,0.5)");
  for (let i = 0; i < pecks; i++) p.ell(x - 30 + ((i * 37) % 70), 170 + ((i * 23) % 40), 7, 6, "#5a3a2a", 0);
};
const splash = (k: number) => (p: Pen) => fxSplash(p, k);
const flak = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) { const a = i * 1.3 + k; p.ell(150 + 50 * Math.cos(a) * (0.6 + 0.5 * k), 150 + 40 * Math.sin(a) * (0.6 + 0.5 * k), 40 + 10 * (i % 2), 34, i % 2 ? "#4a4a52" : "#5e5e66", 0); } };
const flash = (k: number) => (p: Pen) => fxBurst(p, k, "#ffe27a", 10, 30, 200);
const bulb = (p: Pen) => { p.ell(150, 120, 80, 86, "#ffe27a", 10); p.poly([[112, 190], [188, 190], [180, 240], [120, 240]], "#b8bec6", 8); p.stroke([[124, 210], [176, 210]], 6); p.stroke([[128, 226], [172, 226]], 6);
  p.stroke([[130, 130], [150, 100], [170, 130]], 6, "#e89a2a"); for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI; p.stroke([[150 + 110 * Math.cos(a), 120 + 110 * Math.sin(a)], [150 + 140 * Math.cos(a), 120 + 140 * Math.sin(a)]], 9, "#ffe27a"); } };
const grain = (p: Pen) => { for (let i = 0; i < 9; i++) p.ell(20 + (i * 37) % 120, 20 + (i * 53) % 60, 7, 5, i % 2 ? "#e8c060" : "#d0a040", 3, 0, 360, i * 40); };
const folder = (stamped: boolean) => (p: Pen) => {
  p.poly([[40, 70], [300, 70], [330, 30], [520, 30], [540, 70], [860, 70], [860, 560], [40, 560]], "#e0c088", 10);
  p.poly([[110, 140], [790, 140], [790, 300], [110, 300]], "#f8f4e8", 6);
  label(p, "PROJECT PIGEON", 450, 190, 78, INKC, "monospace", 640); label(p, "GUIDED MISSILE", 450, 262, 46, "#5a4a3a", "monospace", 600);
  if (stamped) { p.g.save(); p.g.translate(450, 430); p.g.rotate(-0.12); p.g.translate(-450, -150); stampMark("CANCELED")(p); p.g.restore(); }
};
const stampTool = (p: Pen) => { p.poly([[190, -190], [330, -190], [212, 60], [120, 40]], "#2a4a8a", 12); p.poly([[60, 220], [240, 220], [240, 270], [60, 270]], "#3a2a1a", 8); p.poly([[120, 120], [180, 120], [186, 220], [114, 220]], "#8a5a32", 8); p.ell(150, 80, 54, 50, "#6a2a22", 8); p.poly([[64, 270], [236, 270], [236, 290], [64, 290]], "#c8323a", 5); p.g.save(); p.g.translate(66, -4); p.g.scale(1.45, 1.45); fistCard(1)(p); p.g.restore(); };
const boxCard = (p: Pen) => { p.poly([[20, 40], [480, 40], [480, 340], [20, 340]], "#c8a070", 10); p.poly([[60, 80], [440, 80], [440, 300], [60, 300]], "#3a3028", 6); p.poly([[200, 10], [300, 10], [300, 40], [200, 40]], "#8a6a4a", 6); };
const laughFaces = (p: Pen) => { for (let k = 0; k < 3; k++) { const x = 120 + k * 130, y = 160 + 20 * (k % 2); p.ell(x, y, 56, 60, SK[k], 8); p.stroke([[x - 26, y - 14], [x - 10, y - 20]], 6); p.stroke([[x + 10, y - 20], [x + 26, y - 14]], 6); p.ell(x, y + 22, 24, 18, "#8a2a2a", 6, 0, 180); } };
const target = (pecks: number) => (p: Pen) => { for (const [r, c] of [[150, "#f4f0e4"], [110, "#c8323a"], [70, "#f4f0e4"], [32, "#c8323a"]] as const) p.ell(160, 160, r, r, c, 6); for (let i = 0; i < pecks; i++) p.ell(150 + (i * 13) % 24, 150 + (i * 17) % 24, 6, 5, "#241726", 0); };
const cage = (k: number) => (p: Pen) => { p.g.translate(0, 34); p.stroke([[150, 40], [150, 0], [250, 0], [250, 40]], 20, INKC); p.stroke([[150, 40], [150, 0], [250, 0], [250, 40]], 9, "#c8ccd8"); p.poly([[20, 40], [380, 40], [380, 300], [20, 300]], "#5a3a22", 8); p.poly([[34, 54], [366, 54], [366, 286], [34, 286]], "#e8dcc0", 0);
  for (let i = 0; i < 3; i++) { p.g.save(); p.g.translate(18 + i * 108, 118 + (i === k % 3 ? -10 : 0)); p.g.scale(0.36, 0.5); pigeon({ c: i, pose: i === k % 3 ? "up" : "stand" })(p); p.g.restore(); }
  for (let x = 40; x < 370; x += 22) p.stroke([[x, 50], [x, 292]], 4, "#8a8a92"); };
const ray = (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 0, 1000); gr.addColorStop(0, "rgba(255,236,190,0.42)"); gr.addColorStop(1, "rgba(255,236,190,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(60, 0); g.lineTo(200, 0); g.lineTo(256, 1000); g.lineTo(0, 1000); g.fill(); };
const glowDot = (c: string) => (p: Pen) => { const g = p.g, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, c); gr.addColorStop(0.4, c); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); };
const anger = (p: Pen) => { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; p.stroke([[60 + 18 * Math.cos(a), 60 + 18 * Math.sin(a)], [60 + 44 * Math.cos(a + 0.3), 60 + 44 * Math.sin(a + 0.3)]], 10, "#d8323a"); } };
const motion = (p: Pen) => { for (let i = 0; i < 5; i++) p.stroke([[20 + 10 * (i % 2), 30 + i * 40], [260 - 30 * (i % 2), 30 + i * 40]], 8, "#f4f0e4"); };
const smoke = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) p.ell(150 + 30 * Math.sin(k + i), 420 - i * 80, 50 + i * 14, 40 + i * 10, i % 2 ? "#d8d0c8" : "#c8c0b8", 0); };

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
  /** a pigeon card: sz = height in metres; mirror = faces screen-left; peck = pecking at rate per second */
  /** a pigeon as a lit card: sz = its height in metres; mirror = faces screen-left */
  const bird = (key: string, at: V3, sz: number, o: PigO, mirror = false) => {
    void key;
    const d = cam.pos.distanceTo(tmp.set(at[0], at[1] + sz / 2, at[2])) / sz, k = d < 5 ? 1.2 : d < 12 ? 0.8 : d < 30 ? 0.4 : 0.25;
    out.places.push({ key: `pg|${fkey(o)}`, x: at[0], y: at[1], z: at[2], scale: sz / (480 * SU), mirror, size: [Math.round(600 * k), Math.round(1000 * k), k],
      draw: (p) => { p.g.save(); p.g.translate(0, 525); p.g.scale(1.5, 1.5); pigeon(o)(p); p.g.restore(); } });
  };
  const peckAt = (rate: number, i = 0) => ((t * rate + hsh(i, 2)) % 1) < 0.45;
  const pecker = (key: string, at: V3, sz: number, rate: number, i: number, o: PigO = {}, mirror = false) => bird(key, at, sz, { ...o, pose: peckAt(rate, i) ? "peck" : (o.pose ?? "stand") }, mirror);
  /** pecking at an upright picture: the head darts forward, level with the target */
  const jabber = (key: string, at: V3, sz: number, rate: number, i: number, o: PigO = {}, mirror = false) => bird(key, at, sz, { ...o, pose: peckAt(rate, i) ? "jab" : (o.pose ?? "stand") }, mirror);
  const rays = (xs: number[], base: V3, h = 4.2) => { for (const x of xs) card(out, "ray", 256, 1000, ray, [base[0] + x, base[1] + h / 2, base[2]], 1.6, h, { soft: true, rot: 0.32 }); };
  const flock = (c: V3, n: number, r: number) => { for (let i = 0; i < n; i++) { const a = t * (0.5 + 0.2 * hsh(i, 1)) + i * 2.1; card(out, `fly${Math.floor(t * 8 + i) % 2}${i % 3}`, 300, 200, flyer(Math.floor(t * 8 + i), i % 3), [c[0] + r * Math.cos(a), c[1] + 2 * Math.sin(a * 1.7 + i), c[2] + r * 0.4 * Math.sin(a)], Math.sin(a) > 0 ? -0.9 : 0.9, 0.6); } };

  /** the control box and its cables at the bottom of the nose */
  const panel = () => { card(out, `pan${Math.floor(t * 5) % 4}`, 1200, 420, (p) => { for (let i = 0; i < 5; i++) p.stroke([[90 + i * 250, 10], [130 + i * 240, 70 + 20 * (i % 2)], [150 + i * 230, 120]], 16, ["#c8323a", "#e8b83a", "#4a8ac8"][i % 3]); p.poly([[20, 100], [1180, 100], [1160, 400], [40, 400]], "#5f6a86", 13); p.poly([[20, 100], [1180, 100], [1176, 140], [24, 140]], "#8a96b4", 0);
      for (let i = 0; i < 4; i++) { const x = 160 + i * 230; p.ell(x, 250, 72, 72, "#f4f0e4", 10); const a = -1.2 + 0.7 * ((Math.floor(t * 5) + i * 2) % 4); p.stroke([[x, 250], [x + 52 * Math.sin(a), 250 - 52 * Math.cos(a)]], 9, "#c8323a"); p.ell(x, 250, 9, 9, "#241726", 0); }
      for (let i = 0; i < 6; i++) p.ell(1050 + 50 * (i % 2), 190 + 65 * Math.floor(i / 2), 17, 17, (Math.floor(t * 5) + i) % 3 ? "#ff8a3a" : "#ffe27a", 7); }, Co(0.02, 0.4, 0.95), 1.6, 0.56); };
  /** a small spark where a beak hits the picture */
  const peckHit = (k: number, x: number, rate = 3.2) => { const a = (t * rate + hsh(k, 2)) % 1; if (a < 0.34) card(out, `hit${Math.floor(a * 9)}`, 500, 500, flash(a / 0.34), Co(x - 0.27, 1.0, 2.3), 0.24, 0.24); };
  switch (id) {
    case 1: {
      // the hook: a glide bomb dives on a warship through flak; tracers flash from the deck
      const b = ST.bombAt(t), b2 = ST.bombAt(t + 0.05), dx = b2[0] - b[0], dy = b2[1] - b[1];
      { const an = Math.atan2(dy, dx), L0 = Math.hypot(dx, dy) || 1, wob = 0.05 * Math.sin(t * 9); veh("bomb", "#9aa84e", b, Math.PI / 2, -an, 0.62 + wob);
        bird("ace", [b[0] + (dx / L0) * 0.7 - (dy / L0) * 0.1, b[1] + (dy / L0) * 0.7 + (dx / L0) * 0.02, b[2] + 0.1], 1.25, { pilot: true, pose: peckAt(1.1) ? "tilt" : "up", eye: "open" }, true); }
      veh("ship", "#7a8490", Se(ST.shipX(t), 0, 0), Math.PI / 2);
      for (let i = 0; i < 7; i++) { const t0 = 0.3 + i * 0.45, a = t - t0; if (a > 0 && a < 1.4) card(out, `flak${Math.floor(a * 4)}`, 300, 300, flak(Math.min(1, a)), [b[0] + 6 + 8 * hsh(i, 1), b[1] + 3 - 6 * hsh(i, 2), b[2] - 6 + 12 * hsh(i, 3)], 3 + 2 * a, 3 + 2 * a, { soft: true }); }
      for (let i = 0; i < 4; i++) { const a = (t * 3 + i * 0.25) % 1; if (a < 0.3) card(out, `fl${Math.floor(a * 10)}`, 500, 500, flash(a / 0.3), Se(ST.shipX(t) - 8 + 5 * i, 3.4, (i % 2 ? 1.5 : -1.5)), 2, 2); }
      card(out, "mo", 300, 220, motion, [b[0] - 2.6, b[1] + 0.9, b[2]], 2.2, 1.4, { rot: Math.atan2(-dy, dx) });
      break;
    }
    case 2: {
      // inside the nose: three jacketed pigeons, each pecking its glowing screen
      panel();
      for (let k = 0; k < 3; k++) { const x = -0.9 + 0.9 * k;
        card(out, `scr${k}`, 500, 320, screenPic(10 * Math.sin(t * 2 + k), Math.min(9, Math.floor((t - 3.6) * 6))), Co(x - 0.36, 1.0, 2.5), 0.72, 0.46, { yaw: Math.PI + 0.25 }); peckHit(k, x);
        jabber(`p${k}`, Co(x + 0.04, 0.47, 2.05), 0.62, 3.2, k, { jacket: true, c: k, eye: t > T_PIG && k === 1 ? "open" : "half" }, true); }
      break;
    }
    case 3: {
      // bombs everywhere, all missing: splashes rise all around the ship
      veh("ship", "#7a8490", Se(ST.shipX(t), 0, 0), Math.PI / 2);
      const drops: [number, number, number][] = [[5.3, -9, -12], [5.9, 14, 10], [6.6, -16, 7], [7.2, 6, -15], [7.8, 20, -6], [8.5, -3, 14], [9.0, -22, -4]];
      for (const [i0, [t0, x, z]] of drops.entries()) { const a = t - (t0 - 0.9); const X = Se(ST.shipX(t) + x, 0, z);
        if (a > 0 && a < 0.9) veh("bomb", "#5a6a4a", [X[0] - 6 * (0.9 - a), X[1] + 14 * (0.9 - a), X[2]], Math.PI / 2, 1.0);
        const sa = t - t0; if (sa > 0 && sa < 1.6) card(out, `spl${Math.floor(sa * 10)}`, 800, 800, splash(Math.min(1, sa / 1.6)), [X[0], 3.2, X[2]], 7, 7); void i0; }
      break;
    }
    case 4: {
      // the mill-top lab: sun shafts, an assistant at the bench, Skinner strides in; on "idea" a bulb; holds up a bird
      rays([-4.25, 0, 4.25], Lb(0, 0, 5.4));
      const u = smooth((t - 9.7) / 1.6), x = lerp(-2.6, -0.3, u), z = lerp(-0.4, 0.9, u);
      P({ i: 1, o: SKIN, key: "skin", at: Lb(x, 0, z), fo: t < 11.3 ? { mode: "stroll", phase: walk(1.2), expr: "stern" } : stand(ex<Expr>(t, [0, "neutral"], [T_IDEA, "grin"], [T_BIRD, "proud"]), { prop: t >= T_BIRD - 0.3 ? null : "point" }), grab: t >= T_BIRD - 0.3 ? [Lb(x - 0.32, 1.72, z - 0.05)] : undefined });
      if (t >= T_BIRD - 0.3) bird("held", Lb(x - 0.32, 1.74, z - 0.05), 0.32, { pose: "up", c: 0 });
      icon("bulb", 300, 260, bulb, Lb(x, 2.55, z), T_IDEA, 0.5, 0.43);
      P({ i: 2, o: ASSIST, key: "asst", at: Lb(2.4, 0, 3.4), fo: { mode: "stand", expr: "neutral", prop: "paper" } });
      veh("cone", "#8a9098", Lb(2.6, 0.92, 2.3));
      pecker("tb", Lb(0.25, 0.92, 2.0), 0.3, 2.6, 4, {}, true);
      for (let k = 0; k < 3; k++) if (((t * 0.7 + k * 0.37) % 1) < 0.25) bird(`cg${k}`, Lb(-6.0, 0.4 + k * 0.75, -2 + k * 2.2), 0.42, { flap: ((t * 8) % 1) < 0.5 ? 1 : 0.4, c: k });
      break;
    }
    case 5: {
      // close on the training box: the bird pecks the ship picture; each good peck drops grain into the tray
      const pecks = Math.max(0, Math.floor((t - 14.3) * 3));
      card(out, `tpic${Math.min(12, pecks)}`, 500, 320, screenPic(0, Math.min(12, pecks)), Lb(0.12, 1.23, 2.235), 0.8, 0.5, { yaw: Math.PI });
      jabber("tb", Lb(-0.12, 0.92, 1.95), 0.38, 3, 4, { eye: t > T_GRAIN ? "open" : "half" }, true);
      if (t > T_GRAIN - 0.1) for (let i = 0; i < 6; i++) { const a = ((t - T_GRAIN) * 1.6 + i / 6) % 1; card(out, "grain", 160, 100, grain, Lb(0.88, 1.05 - 0.12 * a, 2.0), 0.12, 0.08, { rot: i }); }
      P({ i: 1, o: SKIN, key: "skin", at: Lb(-2.2, 0, 2.9), fo: stand(ex<Expr>(t, [0, "neutral"], [T_PECK, "grin"]), { prop: "paper" }) });
      break;
    }
    case 6: {
      // golden evening outside the mill: smoke, pigeons wheeling round the elevators, a cart of sacks; Skinner waves at the top
      for (let i = 0; i < 4; i++) { const a = ((t * 0.25 + i / 4) % 1); card(out, `sm${i % 2}`, 300, 500, smoke(i), Mi(-8 + 2 * a, 33 + 9 * a, 10), 3 + 4 * a, 5 + 6 * a, { soft: true }); }
      flock(Mi(14, 31, -2), 9, 7);
      P({ i: 2, o: ASSIST, key: "worker", at: Mi(-5 + 0.6 * (t - 19), 0, -3), fo: { mode: "stroll", phase: walk(1.1), expr: "neutral", prop: "sack" } });
      P({ i: 1, o: SKIN, key: "skin", at: Mi(2, 16.75, -0.85), blob: false, scale: 1.45, fo: stand(t > T_LAB - 0.2 ? "grin" : "smile", { gr: [0.62, 2.1 + 0.12 * Math.sin(t * 6)], gl: [-0.6, 1.62] }) });
      card(out, "dark", 600, 440, (p) => { p.poly([[0, 0], [600, 0], [600, 440], [0, 440]], "#4a3f6a", 0); p.poly([[60, 60], [250, 60], [250, 300], [60, 300]], "#6a5a8c", 8); for (let i = 0; i < 4; i++) p.poly([[72 + i * 44, 90], [104 + i * 44, 90], [104 + i * 44, 170], [72 + i * 44, 170]], ["#c8573a", "#e8b83a", "#4a8ac8", "#5a9a5a"][i], 5); p.ell(470, 90, 60, 40, "#ffe27a", 9); }, Mi(2, 18.5, -0.31), 3.7, 2.7, { yaw: Math.PI });
      bird("wav", Mi(2 - 0.62, 16.75 + 2.15 + 0.12 * Math.sin(t * 6), -1.1), 0.62, { pose: "up", c: 0 });
      card(out, "sill", 900, 1000, (p) => { for (const [a, b] of [[20, 10], [820, 10]] as const) p.poly([[a, b], [a + 60, b], [a + 60, 560], [a, 560]], "#e8c890", 10); p.poly([[20, 10], [880, 10], [880, 70], [20, 70]], "#e8c890", 10); p.poly([[20, 500], [880, 500], [880, 580], [20, 580]], "#e8c890", 10); p.poly([[30, 580], [870, 580], [870, 985], [30, 985]], "#c98a4a", 13); for (let i = 0; i < 5; i++) p.poly([[70 + i * 160, 680], [190 + i * 160, 680], [190 + i * 160, 950], [70 + i * 160, 950]], "#a86a34", 9); p.poly([[0, 560], [900, 560], [900, 650], [0, 650]], "#8a4a1c", 12); }, Mi(2, 17.9, -1.5), 3.15, 3.5, { yaw: Math.PI });
      break;
    }
    case 7: {
      // the bench: the open nose cone; Skinner slots three pigeons in; on "turned" the whole cone swings on its cradle
      const sw = t > T_TURNED - 0.1 ? 0.22 * Math.sin(Math.min(1, (t - T_TURNED) * 2) * Math.PI / 2) : 0;
      const cy = Math.PI / 3 + sw;
      veh("cone", "#8a9098", Lb(2.6, 0.92, 2.3), cy);
      const ins = [27.3, 27.9, 28.5], zs = [-0.25, 0.1, 0.42];
      for (let k = 0; k < 3; k++) if (t >= ins[k]) { const lz = zs[k]; pecker(`c${k}`, Lb(2.6 + 0.05 * Math.cos(cy) + lz * Math.sin(cy), 1.34, 2.3 - 0.05 * Math.sin(cy) + lz * Math.cos(cy)), 0.26, t > T_PECKED ? 3 : 0, k, { jacket: true, c: k }); }
      const holding = t < 28.6;
      P({ i: 1, o: SKIN, key: "skin", at: Lb(1.95, 0.78, 3.35), blob: false, fo: stand(ex<Expr>(t, [0, "smile"], [T_PECKED, "grin"], [T_TURNED, "laugh"]), { prop: holding ? null : "handUp" }), grab: holding ? [Lb(1.6, 2.42, 3.15)] : undefined });
      if (holding) bird("hold", Lb(1.6, 2.44, 3.15), 0.28, { pose: "tilt", c: Math.max(0, Math.min(2, Math.floor((t - 26.7) / 0.6))) });
      rays([0.0, 4.25], Lb(0, 0, 5.4));
      break;
    }
    case 8: {
      // the vote: left and right peck the ship; the middle one pecks off to the side... then the others glare: outvoted
      panel();
      for (let k = 0; k < 3; k++) { const x = -0.9 + 0.9 * k, rebel = k === 1 && t > T_DIS - 0.1 && t < T_OUT + 0.4;
        card(out, `scr${k}${rebel ? "r" : ""}`, 500, 320, screenPic(rebel ? 120 : 0, 4 + Math.floor((t - 31) * 2) % 3), Co(x - 0.36, 1.0, 2.5), 0.72, 0.46, { yaw: Math.PI + 0.25 }); if (!rebel) peckHit(k, x, 3);
        const eye = (k === 1 ? ex<string>(t, [0, "open"], [T_DIS, "shock"], [T_OUT + 0.4, "sad"]) : t > T_OUT ? "angry" : "open") as PigO["eye"];
        bird(`v${k}`, Co(x + 0.04, 0.47, 2.05), 0.62, { jacket: true, c: k, eye, pose: rebel ? (peckAt(4, k) ? "peck" : "tilt") : (k !== 1 && t > T_OUT ? "up" : peckAt(3, k) ? "jab" : "stand") }, !(rebel));
        if (k !== 1 && t > T_OUT) icon("ang", 120, 120, anger, Co(x + 0.25, 1.05, 2.0), T_OUT, 0.16, 0.16); }
      break;
    }
    case 9: {
      // the shake test: the rig rattles, a hammer clangs, then a sudden drop... the bird keeps pecking
      const shk = t > T_NOISE - 0.2 ? 0.03 * Math.sin(t * 70) : 0.006 * Math.sin(t * 40);
      const drop = t > T_DROPS - 0.05 ? -0.22 * Math.max(0, 1 - Math.abs((t - T_DROPS - 0.15) / 0.15)) : 0;
      veh("rig", "#4a4a52", Lb(-2.5 + shk, 0.25 + drop + Math.abs(shk) * 2, 1.9), 0, 0, shk * 3);
      card(out, `rpic${Math.min(9, Math.floor((t - 34.6) * 2.5))}`, 500, 320, screenPic(0, Math.max(0, Math.min(9, Math.floor((t - 34.6) * 2.5)))), Lb(-2.5 + shk, 0.625 + drop, 1.55), 0.6, 0.36, { yaw: Math.PI });
      jabber("rb", Lb(-2.32 + shk, 0.46 + drop, 1.45), 0.3, 3.2, 3, { jacket: true, eye: t > T_DROPS ? "shock" : "open" });
      P({ i: 1, o: SKIN, key: "skin", at: Lb(-2.12, 0, 2.7), fo: stand(ex<Expr>(t, [0, "neutral"], [T_WORKED, "grin"], [T_DROPS, "shock"], [T_DROPS + 0.6, "laugh"]), { prop: "paper" }) });
      P({ i: 2, o: ASSIST, key: "asst", at: Lb(-2.95, 0, 2.75), fo: stand(ex<Expr>(t, [0, "grin"], [T_NOISE, "laugh"]), { prop: ["hammer", t > T_NOISE - 0.3 ? ((t * 6) % 1 < 0.5 ? 1 : 0) : 0] }) });
      if (t > T_NOISE - 0.2) for (let i = 0; i < 2; i++) { const a = (t * 4 + i * 0.5) % 1; card(out, `bang${Math.floor(a * 4)}`, 500, 500, flash(a), Lb(-2.95 + 0.1 * i, 0.9, 1.45), 0.3, 0.3); }
      break;
    }
    case 10: {
      // Washington: five top scientists behind the long table; Skinner walks in carrying the box
      for (let k = 0; k < 5; k++) P({ i: 10 + k, o: SCI[k], key: `sci${k}`, at: Rm(-2.8 + 1.4 * k, 0.1, 4.6), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, k % 2 ? "neutral" : "stern"], [42.6, k === 2 ? "smile" : "stern"]) } });
      const u = smooth((t - 38.9) / 3.4), x = lerp(3.3, 0.95, u), z = lerp(-0.4, 1.4, u);
      P({ i: 1, o: SKINS, key: "skinSuit", at: Rm(x, 0, z), fo: u < 1 ? { mode: "stroll", phase: walk(1.2), expr: "smile" } : stand("proud", { prop: "point" }), grab: u < 1 ? [Rm(x - 0.22, 0.86, z - 0.12), Rm(x + 0.22, 0.86, z - 0.12)] : undefined });
      if (u < 1) card(out, "box", 500, 360, boxCard, Rm(x, 0.95, z - 0.12), 0.5, 0.36); else { card(out, "box", 500, 360, boxCard, Rm(0, 1.13, 1.75), 0.5, 0.36); bird("rbx", Rm(0.05, 1.0, 1.7), 0.18, { c: 1 }); }
      break;
    }
    case 11: {
      // close: the bird hits the target dead centre, peck after peck; then the scientists: smirks... and a laugh
      card(out, `rpic${Math.min(10, Math.max(0, Math.floor((t - 44.2) * 4)))}`, 500, 320, screenPic(0, Math.min(10, Math.max(0, Math.floor((t - 44.2) * 4))), true), Rm(0.0, 1.09, 2.02), 0.5, 0.32, { yaw: Math.PI });
      jabber("rbx", Rm(-0.2, 0.95, 1.85), 0.32, 3.4, 5, { eye: t > T_PERF ? "open" : "half" }, true);
      for (let k = 0; k < 5; k++) P({ i: 10 + k, o: SCI[k], key: `sci${k}`, at: Rm(-2.8 + 1.4 * k, 0.1, 4.6), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "neutral"], [45.6 + 0.1 * k, k % 2 ? "smile_closed" : "grin"], [T_SERIOUS, k === 1 ? "smile_closed" : "laugh"]), tilt: t > T_SERIOUS ? 0.06 * Math.sin(t * 14 + k) : 0 } });
      break;
    }
    case 12: {
      // macro, top-down: the folder... the stamp slams down: CANCELED
      const st2 = t > T_CANCEL - 0.05;
      card(out, `fold${st2 ? 1 : 0}`, 900, 600, folder(st2), Rm(0, 0.815, 3.45), 0.9, 0.6, { flat: true, rot: Math.PI });
      const y = t < T_CANCEL - 0.25 ? 1.45 : t < T_CANCEL - 0.05 ? lerp(1.45, 0.9, (t - (T_CANCEL - 0.25)) / 0.2) : t < T_CANCEL + 0.35 ? 0.9 : lerp(0.9, 1.5, clamp01((t - T_CANCEL - 0.35) / 0.4));
      const off = smooth((t - T_CANCEL - 0.3) / 0.45); card(out, "stamp", 340, 500, (p) => { p.g.translate(10, 200); stampTool(p); }, Rm(0.05 - 0.42 * off, y + 0.25, 3.4 + 0.1 * off), 0.34, 0.5);
      break;
    }
    case 13: {
      // night: Skinner alone at his desk with the bird; he remembers the laughter; the bird pecks a bullseye on the desk
      P({ i: 1, o: SKINS, key: "skinSuit", at: Of(0, 0.45, 4.35), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "sad"], [T_GIGGLE, "tired"], [T_FUNNY, "nervous"], [T_WORKS, "smile_closed"]), tilt: 0.04 } });
      if (t > T_GIGGLE - 0.2 && t < T_FUNNY + 0.3) icon("th", 500, 400, thought(laughFaces), Of(-0.2, 2.45, 4.2), T_GIGGLE - 0.2, 1.15, 0.92);
      card(out, `tg${Math.min(8, Math.max(0, Math.floor((t - 54) * 5)))}`, 320, 320, target(Math.min(8, Math.max(0, Math.floor((t - 54) * 5)))), Of(0.35, 0.875, 3.15), 0.32, 0.32, { flat: true });
      if (t > 54) pecker("desk", Of(-0.3, 0.87, 3.4), 0.26, 3, 6, {}, true); else bird("desk", Of(-0.3, 0.87, 3.4), 0.26, { pose: t > T_FUNNY ? "tilt" : "stand" }, true);
      break;
    }
    case 14: {
      // 1948: a Navy officer marches in with a cage of pigeons; on "canceled" his face falls
      const x = 3.6 - 1.8 * clamp01((t - 56.3) / 1.6);
      P({ i: 5, o: NAVY, key: "navy", at: Lb(x, 0, 1.6), fo: t < 57.9 ? { mode: "march", phase: walk(1.6), expr: "proud", gl: [-0.35, 1.04], gr: [0.35, 1.04] } : stand(ex<Expr>(t, [0, "proud"], [T_CANCEL2, "sad"]), { gl: [-0.35, 1.04], gr: [0.35, 1.04] }) });
      card(out, `cage${Math.floor(t * 3) % 3}`, 400, 352, cage(Math.floor(t * 3)), Lb(x, 1.12, 1.3), 0.68, 0.6);
      rays([0, 4.25], Lb(0, 0, 5.4));
      break;
    }
    case 15: {
      // 1953: a blinking electronic box rolls in; the three pigeons on the table watch it go by, then droop
      const u = smooth((t - 60.4) / 1.4), x = lerp(4.5, 0.95, u);
      veh("elec", "#8a929a", Lb(x, 0, 0.6), 0);
      for (let k = 0; k < 6; k++) if (((t * 3 + k * 0.37) % 1) < 0.55) card(out, `led${k % 3}`, 64, 64, glowDot(["#ff5a4a", "#6aff8a", "#ffd04a"][k % 3]), Lb(x - 0.3 + 0.12 * (k % 6), 1.62, 0.29), 0.09, 0.09, { soft: true });
      for (let k = 0; k < 3; k++) bird(`w${k}`, Lb(-0.7 + 0.5 * k, 0.92, 1.7), 0.32, { c: k, eye: ex<string>(t, [0, "open"], [T_ELEC, "shock"], [T_CAUGHT, "sad"]) as PigO["eye"], pose: t > T_CAUGHT ? "stand" : "up" }, k === 2);
      if (u > 0 && u < 1) card(out, "mo", 300, 220, motion, Lb(x + 0.8, 0.8, 0.6), 0.8, 0.5);
      break;
    }
    case 16: {
      // last light: the pilot pigeon on the nose cone gazes out the window... then turns and winks
      veh("cone", "#8a9098", Lb(2.6, 0.92, 2.3), Math.PI / 3);
      const turned = t > T_MISSED - 0.2;
      bird("pilot", Lb(2.6, 1.85, 2.35), 0.34 * (1 + 0.012 * Math.sin(t * 5)), { pilot: true, pose: turned ? "up" : "tilt", eye: t > T_EITHER ? (t < T_EITHER + 0.8 ? "wink" : "open") : "half" }, !turned);
      rays([0, 4.25], Lb(0, 0, 5.4), 4.6);
      break;
    }
  }
  void bodySide; void CARD_K; void fxStars; void icon; void hsh; void stand; void ST;
  return out;
};
export { FPS };
modern(1943);
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
